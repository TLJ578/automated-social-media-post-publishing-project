/**
 * agent_writer.js  —  A3 内容创作（最核心）
 *
 * 职责：
 *   - 读取 notes/ 下的个人体会笔记，作为创作视角输入
 *   - 结合采集素材，调用 LLM 生成：
 *       1. 口播稿（script）— 存入 scripts/
 *       2. 公众号文章（article）— 存入 articles/
 *   - 提示词分别来自 prompts/script_prompt.txt 和 prompts/article_prompt.txt
 */

'use strict';

const fs      = require('fs');
const path    = require('path');

const SCRIPTS_DIR  = path.join(__dirname, '../scripts');
const ARTICLES_DIR = path.join(__dirname, '../articles');
const NOTES_DIR    = path.join(__dirname, '../notes');
const PROMPTS_DIR  = path.join(__dirname, '../prompts');

/**
 * @param {Array<{topic: string, text: string, file: string}>} rawContentList
 * @returns {Promise<{script: string, scriptFile: string, article: string, articleFile: string}>}
 */
async function run(rawContentList) {
  const notes        = loadNotes();
  const scriptPrompt = fs.readFileSync(path.join(PROMPTS_DIR, 'script_prompt.txt'), 'utf-8');
  const articlePrompt= fs.readFileSync(path.join(PROMPTS_DIR, 'article_prompt.txt'), 'utf-8');

  // 拼接所有采集素材正文
  const combinedText = rawContentList.map(c => `## ${c.topic}\n${c.text}`).join('\n\n---\n\n');

  const script  = await generateWithLLM(scriptPrompt,  { notes, content: combinedText });
  const article = await generateWithLLM(articlePrompt, { notes, content: combinedText });

  const ts = Date.now();
  [SCRIPTS_DIR, ARTICLES_DIR].forEach(d => { if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true }); });

  const scriptFile  = path.join(SCRIPTS_DIR,  `${ts}_script.md`);
  const articleFile = path.join(ARTICLES_DIR, `${ts}_article.md`);
  fs.writeFileSync(scriptFile,  script,  'utf-8');
  fs.writeFileSync(articleFile, article, 'utf-8');

  return { script, scriptFile, article, articleFile };
}

function loadNotes() {
  if (!fs.existsSync(NOTES_DIR)) return '';
  return fs.readdirSync(NOTES_DIR)
    .filter(f => f.endsWith('.md') || f.endsWith('.txt'))
    .map(f => fs.readFileSync(path.join(NOTES_DIR, f), 'utf-8'))
    .join('\n\n');
}

/**
 * 调用 LLM 生成内容（占位实现）
 * @param {string} systemPrompt
 * @param {{ notes: string, content: string }} context
 * @returns {Promise<string>}
 */
async function generateWithLLM(systemPrompt, { notes, content }) {
  // TODO: 替换为真实 LLM 调用（OpenAI / Claude API）
  //
  // 示例（Claude）:
  // const Anthropic = require('@anthropic-ai/sdk');
  // const client = new Anthropic();
  // const msg = await client.messages.create({
  //   model: 'claude-sonnet-4-6',
  //   max_tokens: 4096,
  //   system: systemPrompt,
  //   messages: [{ role: 'user', content: `个人笔记：\n${notes}\n\n素材：\n${content}` }]
  // });
  // return msg.content[0].text;

  return `<!-- 待 LLM 生成 -->\n\n${systemPrompt.slice(0, 100)}...\n\n素材摘要：${content.slice(0, 200)}...`;
}

module.exports = { run };
