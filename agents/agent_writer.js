/**
 * agent_writer.js  —  A3 Content Creation (highest priority agent)
 *
 * Responsibilities:
 *   - Load creator personal insights from prompts/personal_insights.md
 *   - Combine with collected source material
 *   - Call Claude API to generate:
 *       1. Voiceover script  -> scripts/
 *       2. WeChat article    -> articles/
 *   - Prompts loaded from prompts/script_prompt.txt and prompts/article_prompt.txt
 */

'use strict';

const fs        = require('fs');
const path      = require('path');
const Anthropic = require('@anthropic-ai/sdk');

const SCRIPTS_DIR   = path.join(__dirname, '../scripts');
const ARTICLES_DIR  = path.join(__dirname, '../articles');
const PROMPTS_DIR   = path.join(__dirname, '../prompts');
const INSIGHTS_FILE = path.join(PROMPTS_DIR, 'personal_insights.md');

const MODEL      = 'claude-sonnet-4-6';
const MAX_TOKENS = 4096;
const TIMEOUT_MS = 120_000;

// Retry config
const MAX_RETRIES = 3;
const RETRY_DELAY = 2000;

/**
 * @param {Array<{topic: string, text: string, file: string}>} rawContentList
 * @returns {Promise<{script: string, scriptFile: string, article: string, articleFile: string}>}
 */
async function run(rawContentList) {
  const insights     = loadInsights();
  const scriptPrompt = fs.readFileSync(path.join(PROMPTS_DIR, 'script_prompt.txt'), 'utf-8');
  const articlePrompt= fs.readFileSync(path.join(PROMPTS_DIR, 'article_prompt.txt'), 'utf-8');

  const combinedText = rawContentList
    .map(c => `## ${c.topic}\n\n${c.text}`)
    .join('\n\n---\n\n');

  const userMessage = `个人笔记与体会：\n${insights}\n\n---\n\n采集素材：\n${combinedText}`;

  const [script, article] = await Promise.all([
    generateWithClaude(scriptPrompt,  userMessage),
    generateWithClaude(articlePrompt, userMessage),
  ]);

  [SCRIPTS_DIR, ARTICLES_DIR].forEach(d => {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
  });

  const dateSlug   = new Date().toISOString().slice(0, 10);
  const scriptFile = path.join(SCRIPTS_DIR,  `${dateSlug}_script.md`);
  const articleFile= path.join(ARTICLES_DIR, `${dateSlug}_article.md`);
  fs.writeFileSync(scriptFile,  script,  'utf-8');
  fs.writeFileSync(articleFile, article, 'utf-8');

  return { script, scriptFile, article, articleFile };
}

/**
 * Load creator personal insights. Returns empty string if file missing.
 */
function loadInsights() {
  if (!fs.existsSync(INSIGHTS_FILE)) {
    console.warn('[writer] personal_insights.md not found, proceeding without personal context');
    return '';
  }
  return fs.readFileSync(INSIGHTS_FILE, 'utf-8');
}

/**
 * Call Claude API with retry.
 * @param {string} systemPrompt
 * @param {string} userMessage
 * @returns {Promise<string>}
 */
async function generateWithClaude(systemPrompt, userMessage) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('[writer] ANTHROPIC_API_KEY not set in environment');

  const client = new Anthropic({ apiKey, timeout: TIMEOUT_MS });

  let lastError;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const msg = await client.messages.create({
        model:      MODEL,
        max_tokens: MAX_TOKENS,
        system:     systemPrompt,
        messages:   [{ role: 'user', content: userMessage }],
      });
      return msg.content[0].text;
    } catch (err) {
      lastError = err;
      console.warn(`[writer] Claude API attempt ${attempt}/${MAX_RETRIES} failed: ${err.message}`);
      if (attempt < MAX_RETRIES) await sleep(RETRY_DELAY * attempt);
    }
  }
  throw lastError;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

module.exports = { run };
