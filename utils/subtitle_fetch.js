/**
 * subtitle_fetch.js
 * Fetch subtitle / transcript text from YouTube videos.
 *
 * Primary:  youtube-transcript npm package (no API key needed)
 * Fallback: YouTube Data API v3 captions list (requires YOUTUBE_API_KEY,
 *           and the video owner must have made captions downloadable)
 *
 * Returns plain text with timestamps stripped.
 */

'use strict';

const axios = require('axios');

/**
 * Fetch transcript for a YouTube URL or video ID.
 * @param {string} url  Full YouTube URL or bare 11-char video ID
 * @returns {Promise<string>}  Plain transcript text
 */
async function fetch(url) {
  const videoId = extractVideoId(url);
  if (!videoId) {
    throw new Error(`[subtitle_fetch] Cannot parse video ID from: ${url}`);
  }

  // Try primary method first
  try {
    const text = await fetchViaPackage(videoId);
    if (text && text.trim().length > 50) return text;
    console.warn(`[subtitle_fetch] youtube-transcript returned thin content for ${videoId}, trying fallback`);
  } catch (err) {
    console.warn(`[subtitle_fetch] youtube-transcript failed (${err.message}), trying fallback`);
  }

  // Fallback: scrape auto-generated captions via timedtext API (no key needed)
  try {
    const text = await fetchViaTimedText(videoId);
    if (text && text.trim().length > 50) return text;
  } catch (err) {
    console.warn(`[subtitle_fetch] timedtext fallback failed: ${err.message}`);
  }

  console.warn(`[subtitle_fetch] No transcript found for ${videoId}, returning empty`);
  return '';
}

// ── Method 1: youtube-transcript package ──────────────────────────────────────

async function fetchViaPackage(videoId) {
  const { YoutubeTranscript } = require('youtube-transcript');

  // Try English first, then any available language
  let items;
  try {
    items = await YoutubeTranscript.fetchTranscript(videoId, { lang: 'en' });
  } catch {
    items = await YoutubeTranscript.fetchTranscript(videoId);
  }

  return items
    .map(i => i.text.trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// ── Method 2: YouTube timedtext scrape (no API key) ───────────────────────────

async function fetchViaTimedText(videoId) {
  // Step 1: fetch the watch page to find the caption track URL
  const pageUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const { data: html } = await axios.get(pageUrl, {
    timeout: 15_000,
    headers: { 'Accept-Language': 'en-US,en;q=0.9', 'User-Agent': 'Mozilla/5.0' },
  });

  // Extract captionTracks JSON from the page's ytInitialPlayerResponse
  const match = html.match(/"captionTracks":(\[.*?\])/);
  if (!match) throw new Error('No captionTracks found in page');

  const tracks = JSON.parse(match[1]);
  if (!tracks.length) throw new Error('captionTracks array is empty');

  // Prefer English (asr = auto-generated), else take the first track
  const track =
    tracks.find(t => t.languageCode === 'en' && t.kind === 'asr') ||
    tracks.find(t => t.languageCode === 'en') ||
    tracks[0];

  const captionUrl = track.baseUrl;

  // Step 2: fetch the XML caption file
  const { data: xml } = await axios.get(captionUrl, { timeout: 10_000 });

  // Step 3: strip XML tags and HTML entities, join into plain text
  return xml
    .replace(/<[^>]+>/g, ' ')          // strip tags
    .replace(/&amp;/g,  '&')
    .replace(/&lt;/g,   '<')
    .replace(/&gt;/g,   '>')
    .replace(/&#39;/g,  "'")
    .replace(/&quot;/g, '"')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function extractVideoId(url) {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/,
    /^([A-Za-z0-9_-]{11})$/,
  ];
  for (const re of patterns) {
    const m = url.match(re);
    if (m) return m[1];
  }
  return null;
}

module.exports = { fetch };
