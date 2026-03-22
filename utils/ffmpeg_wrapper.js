/**
 * ffmpeg_wrapper.js
 * 封装常用 FFmpeg 命令，供 agent_composer 调用。
 *
 * 前置条件：系统中已安装 FFmpeg 并可在 PATH 中访问。
 * 依赖：npm install fluent-ffmpeg   （可选，提供链式 API）
 */

'use strict';

const { execSync } = require('child_process');
const path = require('path');
const fs   = require('fs');

/**
 * 图文幻灯模式：将图片列表 + 音频列表合成为一段视频
 * 策略：每张图片配一段音频，图片展示时长 = 对应音频时长
 *
 * @param {string[]} imageFiles
 * @param {string[]} audioFiles
 * @param {string}   outPath
 */
async function buildSlideshow(imageFiles, audioFiles, outPath) {
  if (imageFiles.length === 0 || audioFiles.length === 0) {
    throw new Error('[ffmpeg] 图片或音频列表为空，无法合成幻灯视频');
  }

  // 生成 FFmpeg concat 输入文件（图片列表）
  const tmpDir    = path.dirname(outPath);
  const imgList   = path.join(tmpDir, '_imglist.txt');
  const audioList = path.join(tmpDir, '_audiolist.txt');

  // 简化策略：循环配对，数量不足时复用最后一项
  const count = Math.max(imageFiles.length, audioFiles.length);
  const imgLines   = [];
  const audioLines = [];

  for (let i = 0; i < count; i++) {
    imgLines.push(`file '${imageFiles[i % imageFiles.length]}'`);
    imgLines.push(`duration 5`); // 每张默认 5s，TODO: 读取音频实际时长
    audioLines.push(`file '${audioFiles[i % audioFiles.length]}'`);
  }

  fs.writeFileSync(imgList,   imgLines.join('\n'),   'utf-8');
  fs.writeFileSync(audioList, audioLines.join('\n'), 'utf-8');

  const mergedAudio = path.join(tmpDir, '_merged_audio.mp3');
  run(`ffmpeg -y -f concat -safe 0 -i "${audioList}" -c copy "${mergedAudio}"`);
  run(`ffmpeg -y -f concat -safe 0 -i "${imgList}" -i "${mergedAudio}" -vf "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:-1:-1" -c:v libx264 -c:a aac -shortest "${outPath}"`);

  console.log(`[ffmpeg] 幻灯视频已输出：${outPath}`);
}

/**
 * 数字人模式：将头像视频 + 音频合成（音频替换原声）
 *
 * @param {string}   avatarVideo  头像视频路径
 * @param {string[]} audioFiles   配音文件列表
 * @param {string}   outPath
 */
async function mergeAvatarWithAudio(avatarVideo, audioFiles, outPath) {
  const tmpDir      = path.dirname(outPath);
  const audioList   = path.join(tmpDir, '_audiolist.txt');
  const mergedAudio = path.join(tmpDir, '_merged_audio.mp3');

  const lines = audioFiles.map(f => `file '${f}'`).join('\n');
  fs.writeFileSync(audioList, lines, 'utf-8');

  run(`ffmpeg -y -f concat -safe 0 -i "${audioList}" -c copy "${mergedAudio}"`);
  run(`ffmpeg -y -stream_loop -1 -i "${avatarVideo}" -i "${mergedAudio}" -map 0:v -map 1:a -c:v copy -c:a aac -shortest "${outPath}"`);

  console.log(`[ffmpeg] 数字人视频已输出：${outPath}`);
}

/**
 * 执行 shell 命令（同步）
 */
function run(cmd) {
  console.log(`[ffmpeg] 执行：${cmd}`);
  execSync(cmd, { stdio: 'inherit' });
}

module.exports = { buildSlideshow, mergeAvatarWithAudio };
