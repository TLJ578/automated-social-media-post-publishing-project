/**
 * agent_composer.js  —  A6 视频合成
 *
 * 职责：
 *   - 将音频片段、图片、头像视频（assets/avatar/）合成为最终视频
 *   - 自动添加字幕（基于音频时间轴）
 *   - 使用 ffmpeg_wrapper 执行合成命令
 *   - 输出到 output/ 目录，返回视频文件路径
 *
 * 合成策略（可在 brand_style.json 中调整）：
 *   - 图文模式：图片 + 配音 + 字幕
 *   - 数字人模式：头像视频 + 配音 + 字幕
 */

'use strict';

const fs      = require('fs');
const path    = require('path');
const ffmpeg  = require('../utils/ffmpeg_wrapper');
const brandStyle = require('../config/brand_style.json');

const OUTPUT_DIR = path.join(__dirname, '../output');
const AVATAR_DIR = path.join(__dirname, '../assets/avatar');

/**
 * @param {{ audioFiles: string[], imageFiles: string[], script: string }} params
 * @returns {Promise<string>}  最终视频文件路径
 */
async function run({ audioFiles, imageFiles, script }) {
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const outPath  = path.join(OUTPUT_DIR, `${Date.now()}_video.mp4`);
  const mode     = brandStyle.compose_mode ?? 'slideshow'; // 'slideshow' | 'avatar'

  if (mode === 'avatar') {
    const avatarVideo = findAvatarVideo();
    if (!avatarVideo) throw new Error('未找到头像视频素材，请在 assets/avatar/ 中放置视频文件');
    await ffmpeg.mergeAvatarWithAudio(avatarVideo, audioFiles, outPath);
  } else {
    // 图文幻灯模式：每张图片配对一段音频
    await ffmpeg.buildSlideshow(imageFiles, audioFiles, outPath);
  }

  return outPath;
}

function findAvatarVideo() {
  if (!fs.existsSync(AVATAR_DIR)) return null;
  const videos = fs.readdirSync(AVATAR_DIR).filter(f => /\.(mp4|mov|webm)$/i.test(f));
  return videos.length ? path.join(AVATAR_DIR, videos[0]) : null;
}

module.exports = { run };
