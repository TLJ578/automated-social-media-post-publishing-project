/**
 * agent_visual.js  —  A5 视觉生成
 *
 * 职责：
 *   - 根据创作内容提取关键视觉描述（封面 / 分镜）
 *   - 调用图像生成 API（DALL-E / Midjourney / Stable Diffusion）生成图片
 *   - 结合 config/brand_style.json 保持品牌视觉一致性
 *   - 输出到 images/ 目录，返回图片路径列表
 */

'use strict';

const fs         = require('fs');
const path       = require('path');
const brandStyle = require('../config/brand_style.json');

const IMAGES_DIR = path.join(__dirname, '../images');

/**
 * @param {{ script: string, article: string, scriptFile: string }} created
 * @returns {Promise<string[]>}  生成的图片路径列表
 */
async function run(created) {
  if (!fs.existsSync(IMAGES_DIR)) fs.mkdirSync(IMAGES_DIR, { recursive: true });

  const prompts = extractVisualPrompts(created.script, brandStyle);
  const files   = [];

  for (let i = 0; i < prompts.length; i++) {
    const outPath = path.join(IMAGES_DIR, `${Date.now()}_img${i}.png`);
    await generateImage(prompts[i], outPath);
    files.push(outPath);
    console.log(`[visual] 已生成图片 ${i + 1}/${prompts.length}：${outPath}`);
  }

  return files;
}

/**
 * 从口播稿中提取视觉提示词（简化策略：取前 N 段标题作为场景描述）
 */
function extractVisualPrompts(script, style) {
  const lines = script.split('\n').filter(l => l.startsWith('#') || l.startsWith('【'));
  const scenes = lines.slice(0, 5).map(l => l.replace(/^#+\s*/, '').trim());
  if (!scenes.length) scenes.push('科技媒体封面图，现代简约风格');

  return scenes.map(scene =>
    `${scene}, ${style.image_style ?? 'modern, clean, tech'}, ${style.color_palette ?? 'blue and white'}, high quality`
  );
}

/**
 * @param {string} prompt
 * @param {string} outPath
 */
async function generateImage(prompt, outPath) {
  // TODO: 接入真实图像生成 API
  // 示例（OpenAI DALL-E 3）:
  // const { OpenAI } = require('openai');
  // const client = new OpenAI();
  // const res = await client.images.generate({ model: 'dall-e-3', prompt, size: '1792x1024', quality: 'hd' });
  // const imgBuffer = await fetch(res.data[0].url).then(r => r.buffer());
  // fs.writeFileSync(outPath, imgBuffer);
  console.log(`[visual] [占位] prompt="${prompt.slice(0, 60)}..." -> ${outPath}`);
}

module.exports = { run };
