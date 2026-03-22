/**
 * agent_tts.js  —  A4 配音
 *
 * 职责：
 *   - 读取 config/voices.json 选择音色
 *   - 调用 TTS API 将口播稿转为音频文件
 *   - 输出到 audio/ 目录，返回文件路径列表
 *
 * 支持的 TTS 后端（在 voices.json 中配置 provider）：
 *   - elevenlabs
 *   - azure_tts
 *   - openai_tts
 */

'use strict';

const fs     = require('fs');
const path   = require('path');
const voices = require('../config/voices.json');

const AUDIO_DIR = path.join(__dirname, '../audio');

/**
 * @param {string} script  口播稿全文
 * @returns {Promise<string[]>}  生成的音频文件路径列表
 */
async function run(script) {
  if (!fs.existsSync(AUDIO_DIR)) fs.mkdirSync(AUDIO_DIR, { recursive: true });

  const voice    = selectVoice();
  const segments = splitIntoSegments(script);
  const files    = [];

  for (let i = 0; i < segments.length; i++) {
    const outPath = path.join(AUDIO_DIR, `${Date.now()}_seg${i}.mp3`);
    await synthesize(segments[i], voice, outPath);
    files.push(outPath);
    console.log(`[tts] 已生成片段 ${i + 1}/${segments.length}：${outPath}`);
  }

  return files;
}

function selectVoice() {
  return voices.default_voice ?? voices.voices?.[0] ?? { id: 'default', provider: 'openai_tts' };
}

/**
 * 按段落拆分，避免超出 TTS 单次字数限制
 */
function splitIntoSegments(text, maxChars = 500) {
  const paras = text.split(/\n{2,}/);
  const segments = [];
  let buffer = '';
  for (const para of paras) {
    if ((buffer + para).length > maxChars) {
      if (buffer) segments.push(buffer.trim());
      buffer = para;
    } else {
      buffer += (buffer ? '\n\n' : '') + para;
    }
  }
  if (buffer) segments.push(buffer.trim());
  return segments;
}

/**
 * @param {string} text
 * @param {{ id: string, provider: string }} voice
 * @param {string} outPath
 */
async function synthesize(text, voice, outPath) {
  // TODO: 接入真实 TTS API
  // 示例（OpenAI TTS）:
  // const { OpenAI } = require('openai');
  // const client = new OpenAI();
  // const mp3 = await client.audio.speech.create({ model: 'tts-1-hd', voice: voice.id, input: text });
  // fs.writeFileSync(outPath, Buffer.from(await mp3.arrayBuffer()));
  console.log(`[tts] [占位] provider=${voice.provider} voice=${voice.id} -> ${outPath}`);
}

module.exports = { run };
