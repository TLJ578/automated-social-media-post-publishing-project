/**
 * subtitle_fetch.js
 * 从 YouTube（或其他平台）抓取字幕/文字稿，返回纯文本字符串。
 *
 * 依赖：
 *   npm install youtube-transcript   （YouTube 字幕）
 *   或自行对接其他字幕源
 */

'use strict';

/**
 * 抓取指定 URL 的字幕文本
 * @param {string} url  视频 URL 或视频 ID
 * @returns {Promise<string>}
 */
async function fetch(url) {
  const videoId = extractVideoId(url);

  if (videoId) {
    return fetchYouTubeTranscript(videoId);
  }

  throw new Error(`[subtitle_fetch] 不支持的 URL 格式：${url}`);
}

/**
 * 从 YouTube URL 提取 video ID
 */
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

/**
 * 调用 youtube-transcript 获取字幕（占位实现）
 */
async function fetchYouTubeTranscript(videoId) {
  // TODO: 取消注释并安装依赖后启用
  // const { YoutubeTranscript } = require('youtube-transcript');
  // const items = await YoutubeTranscript.fetchTranscript(videoId, { lang: 'en' });
  // return items.map(i => i.text).join(' ');

  console.log(`[subtitle_fetch] [占位] 抓取 YouTube 字幕 videoId=${videoId}`);
  return '';
}

module.exports = { fetch };
