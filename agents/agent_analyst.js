/**
 * agent_analyst.js  —  A2 Content Collection & Translation
 *
 * Responsibilities:
 *   - Fetch raw content (subtitles, web articles) for each scouted topic
 *   - Translate non-Chinese content to Chinese via Claude API
 *   - Save results as Markdown to content/ using YYYY-MM-DD_{slug}.md filenames
 *   - Return structured raw material list
 */

'use strict';

const fs        = require('fs');
const path      = require('path');
const Anthropic = require('@anthropic-ai/sdk');
const subtitleFetch = require('../utils/subtitle_fetch');

const CONTENT_DIR  = path.join(__dirname, '../content');
const TEMPLATE_PATH= path.join(__dirname, '../templates/content.md');

const MODEL      = 'claude-sonnet-4-6';
const TIMEOUT_MS = 60_000;
const MAX_RETRIES= 3;

/**
 * @param {Array<{title: string, source: string, url: string}>} topics
 * @returns {Promise<Array<{topic: string, lang: string, text: string, file: string}>>}
 */
async function run(topics) {
  if (!fs.existsSync(CONTENT_DIR)) fs.mkdirSync(CONTENT_DIR, { recursive: true });

  const results = [];

  for (const topic of topics) {
    try {
      const raw        = await collect(topic);
      const translated = needsTranslation(raw.lang) ? await translate(raw.text) : raw.text;
      const filePath   = saveToContent(topic.title, translated, topic.url, topic.source);

      results.push({ topic: topic.title, lang: raw.lang, text: translated, file: filePath });
      console.log(`[analyst] 采集完成：${topic.title}`);
    } catch (err) {
      console.warn(`[analyst] 采集失败 "${topic.title}"：${err.message}`);
    }
  }

  return results;
}

// ── Collection ────────────────────────────────────────────────────────────────

async function collect(topic) {
  switch (topic.source) {
    case 'youtube':
      return { lang: 'en', text: await subtitleFetch.fetch(topic.url) };

    case 'rss':
    case 'weibo':
      // For RSS/Weibo, title is the primary content; full-text fetch is a future enhancement
      return { lang: topic.source === 'weibo' ? 'zh' : 'en', text: topic.title };

    default:
      return { lang: 'zh', text: topic.title };
  }
}

// ── Translation ───────────────────────────────────────────────────────────────

function needsTranslation(lang) {
  return lang !== 'zh';
}

/**
 * Translate text to Chinese using Claude.
 */
async function translate(text) {
  if (!text || !text.trim()) return text;

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.warn('[analyst] ANTHROPIC_API_KEY not set, skipping translation');
    return text;
  }

  const client = new Anthropic({ apiKey, timeout: TIMEOUT_MS });

  let lastError;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const msg = await client.messages.create({
        model:      MODEL,
        max_tokens: 4096,
        system:     '你是专业翻译。将用户提供的英文内容忠实翻译为中文，保留原文结构，不添加任何解释或额外内容。',
        messages:   [{ role: 'user', content: text }],
      });
      return msg.content[0].text;
    } catch (err) {
      lastError = err;
      console.warn(`[analyst] 翻译 attempt ${attempt}/${MAX_RETRIES} failed: ${err.message}`);
      if (attempt < MAX_RETRIES) await sleep(2000 * attempt);
    }
  }
  console.warn('[analyst] 翻译失败，使用原文');
  return text;
}

// ── File saving ───────────────────────────────────────────────────────────────

function saveToContent(title, text, url = '', source = '') {
  const date   = new Date().toISOString().slice(0, 10);
  const slug   = slugify(title);
  const filePath = path.join(CONTENT_DIR, `${date}_${slug}.md`);

  let template;
  try {
    template = fs.readFileSync(TEMPLATE_PATH, 'utf-8');
  } catch {
    template = '# {{title}}\n\n> 采集日期：{{date}}\n> 来源：{{source}}\n> URL：{{url}}\n\n{{body}}';
  }

  const content = template
    .replace('{{title}}',  title)
    .replace('{{date}}',   new Date().toISOString())
    .replace('{{source}}', source)
    .replace('{{url}}',    url)
    .replace('{{body}}',   text);

  fs.writeFileSync(filePath, content, 'utf-8');
  return filePath;
}

function slugify(str) {
  return str
    .replace(/[^\w\u4e00-\u9fa5\s-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 50);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { run };
