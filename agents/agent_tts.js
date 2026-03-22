/**
 * agent_tts.js  —  A4 Audio
 *
 * Providers (configured via config/voices.json default_voice.provider):
 *
 *   avatar_audio  — Extract audio tracks from video files in assets/avatar/.
 *                   No API key required. Use this when your avatar videos
 *                   already contain the recorded voiceover.
 *
 *   openai_tts    — OpenAI TTS API  (requires OPENAI_API_KEY)
 *   elevenlabs    — ElevenLabs API  (requires ELEVENLABS_API_KEY)
 */

'use strict';

const fs     = require('fs');
const path   = require('path');
const { execSync } = require('child_process');
const voices = require('../config/voices.json');

const AUDIO_DIR  = path.join(__dirname, '../audio');
const AVATAR_DIR = path.join(__dirname, '../assets/avatar');
const MAX_CHARS  = 4096;
const MAX_RETRIES= 3;

/**
 * @param {string} script  Full voiceover script text
 * @returns {Promise<string[]>}  Paths to audio files
 */
async function run(script) {
  if (!fs.existsSync(AUDIO_DIR)) fs.mkdirSync(AUDIO_DIR, { recursive: true });

  const voice = selectVoice();

  if (voice.provider === 'avatar_audio') {
    return extractAvatarAudio();
  }

  // TTS path (openai_tts / elevenlabs)
  const segments = splitIntoSegments(script, MAX_CHARS);
  const date     = new Date().toISOString().slice(0, 10);
  const files    = [];

  for (let i = 0; i < segments.length; i++) {
    const outPath = path.join(AUDIO_DIR, `${date}_seg${String(i).padStart(3, '0')}.mp3`);
    await synthesizeWithRetry(segments[i], voice, outPath);
    files.push(outPath);
    console.log(`[tts] 片段 ${i + 1}/${segments.length} -> ${outPath}`);
  }

  return files;
}

// ── Avatar audio extraction ───────────────────────────────────────────────────

/**
 * Extract audio track from every video file in assets/avatar/ using FFmpeg.
 * Returns the list of extracted mp3 paths.
 */
function extractAvatarAudio() {
  if (!fs.existsSync(AVATAR_DIR)) {
    throw new Error('[tts] assets/avatar/ 目录不存在，请先放入头像视频文件');
  }

  const videoFiles = fs.readdirSync(AVATAR_DIR)
    .filter(f => /\.(mp4|mov|webm|mkv)$/i.test(f))
    .sort(); // consistent ordering

  if (videoFiles.length === 0) {
    throw new Error('[tts] assets/avatar/ 中未找到视频文件（支持 mp4/mov/webm/mkv）');
  }

  const date  = new Date().toISOString().slice(0, 10);
  const files = [];

  for (let i = 0; i < videoFiles.length; i++) {
    const videoPath = path.join(AVATAR_DIR, videoFiles[i]);
    const outPath   = path.join(AUDIO_DIR, `${date}_avatar${String(i).padStart(3, '0')}.mp3`);

    console.log(`[tts] 提取音轨：${videoFiles[i]} -> ${path.basename(outPath)}`);
    execSync(
      `ffmpeg -y -i "${videoPath}" -vn -acodec libmp3lame -q:a 2 "${outPath}"`,
      { stdio: 'inherit' }
    );

    files.push(outPath);
  }

  console.log(`[tts] 共提取 ${files.length} 个音轨`);
  return files;
}

// ── Voice selection ───────────────────────────────────────────────────────────

function selectVoice() {
  return voices.default_voice ?? { id: 'avatar_audio', provider: 'avatar_audio' };
}

// ── Text segmentation (used only for TTS providers) ───────────────────────────

function splitIntoSegments(text, maxChars) {
  const cleaned = text.replace(/!\[.*?\]\(.*?\)/g, '').replace(/\[([^\]]+)\]\(.*?\)/g, '$1');
  const paras   = cleaned.split(/\n{2,}/);
  const segments= [];
  let buffer    = '';

  for (const para of paras) {
    const candidate = buffer ? `${buffer}\n\n${para}` : para;
    if (candidate.length > maxChars) {
      if (buffer) segments.push(buffer.trim());
      if (para.length > maxChars) {
        segments.push(...chunkBySentence(para, maxChars));
        buffer = '';
      } else {
        buffer = para;
      }
    } else {
      buffer = candidate;
    }
  }
  if (buffer.trim()) segments.push(buffer.trim());
  return segments.filter(Boolean);
}

function chunkBySentence(text, maxChars) {
  const sentences = text.match(/[^。！？.!?]+[。！？.!?]?/g) ?? [text];
  const chunks = [];
  let buf = '';
  for (const s of sentences) {
    if ((buf + s).length > maxChars) {
      if (buf) chunks.push(buf.trim());
      buf = s;
    } else {
      buf += s;
    }
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks;
}

// ── TTS synthesis (openai_tts / elevenlabs) ───────────────────────────────────

async function synthesizeWithRetry(text, voice, outPath) {
  let lastError;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      await synthesize(text, voice, outPath);
      return;
    } catch (err) {
      lastError = err;
      console.warn(`[tts] attempt ${attempt}/${MAX_RETRIES} failed: ${err.message}`);
      if (attempt < MAX_RETRIES) await sleep(2000 * attempt);
    }
  }
  throw lastError;
}

async function synthesize(text, voice, outPath) {
  switch (voice.provider) {
    case 'openai_tts':   return synthesizeOpenAI(text, voice, outPath);
    case 'elevenlabs':   return synthesizeElevenLabs(text, voice, outPath);
    default:
      throw new Error(`[tts] unknown provider: ${voice.provider}`);
  }
}

async function synthesizeOpenAI(text, voice, outPath) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('[tts] OPENAI_API_KEY not set in environment');
  const { OpenAI } = require('openai');
  const client   = new OpenAI({ apiKey, timeout: 60_000 });
  const response = await client.audio.speech.create({
    model: 'tts-1-hd',
    voice: voice.id ?? 'alloy',
    input: text,
    speed: voice.speed ?? 1.0,
  });
  fs.writeFileSync(outPath, Buffer.from(await response.arrayBuffer()));
}

async function synthesizeElevenLabs(text, voice, outPath) {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) throw new Error('[tts] ELEVENLABS_API_KEY not set in environment');
  const axios = require('axios');
  const { data } = await axios.post(
    `https://api.elevenlabs.io/v1/text-to-speech/${voice.id}`,
    { text, model_id: 'eleven_multilingual_v2', voice_settings: { stability: 0.5, similarity_boost: 0.75 } },
    { headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' }, responseType: 'arraybuffer', timeout: 60_000 }
  );
  fs.writeFileSync(outPath, Buffer.from(data));
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { run };
