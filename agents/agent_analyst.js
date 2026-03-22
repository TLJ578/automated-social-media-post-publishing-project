/**
 * agent_analyst.js  —  A2 内容采集 & 翻译
 *
 * 职责：
 *   - 根据 A1 给出的选题，抓取相关原文（文章、字幕、推文等）
 *   - 如有外语内容，调用翻译 API 转为中文
 *   - 将采集结果按模板写入 content/ 目录（Markdown 格式）
 *   - 返回结构化的原始素材列表
 */

'use strict';

const fs   = require('fs');
const path = require('path');
const subtitleFetch = require('../utils/subtitle_fetch');
const CONTENT_DIR   = path.join(__dirname, '../content');

/**
 * @param {Array<{title: string, source: string, url: string}>} topics
 * @returns {Promise<Array<{topic: string, lang: string, text: string, file: string}>>}
 */
async function run(topics) {
  const results = [];

  for (const topic of topics) {
    try {
      const raw = await collect(topic);
      const translated = needsTranslation(raw.lang) ? await translate(raw.text) : raw.text;

      const filePath = saveToContent(topic.title, translated);
      results.push({ topic: topic.title, lang: raw.lang, text: translated, file: filePath });
    } catch (err) {
      console.warn(`[analyst] 采集失败 "${topic.title}"：`, err.message);
    }
  }

  return results;
}

async function collect(topic) {
  // TODO: 根据 topic.source 分发到对应采集器（YouTube 字幕 / 网页正文 / RSS）
  if (topic.source === 'youtube') {
    const text = await subtitleFetch.fetch(topic.url);
    return { lang: 'en', text };
  }
  return { lang: 'zh', text: '' };
}

function needsTranslation(lang) {
  return lang !== 'zh';
}

async function translate(text) {
  // TODO: 接入 DeepL / 百度翻译 / OpenAI 翻译
  return text;
}

function saveToContent(title, text) {
  if (!fs.existsSync(CONTENT_DIR)) fs.mkdirSync(CONTENT_DIR, { recursive: true });
  const slug = title.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, '_').slice(0, 50);
  const filePath = path.join(CONTENT_DIR, `${Date.now()}_${slug}.md`);
  const template = require('fs').readFileSync(
    path.join(__dirname, '../templates/content.md'), 'utf-8'
  );
  const content = template
    .replace('{{title}}', title)
    .replace('{{date}}', new Date().toISOString())
    .replace('{{body}}', text);
  fs.writeFileSync(filePath, content, 'utf-8');
  return filePath;
}

module.exports = { run };
