/**
 * orchestrator.js
 * 主调度器 — 按顺序串联 A1~A7 所有 Agent，驱动一次完整的内容生产流水线。
 *
 * 流程：
 *   A1 选题侦察 → A2 内容采集翻译 → A3 内容创作 →
 *   A4 配音     → A5 视觉生成    → A6 视频合成 → A7 审核输出
 */

'use strict';

const scout    = require('./agents/agent_scout');
const analyst  = require('./agents/agent_analyst');
const writer   = require('./agents/agent_writer');
const tts      = require('./agents/agent_tts');
const visual   = require('./agents/agent_visual');
const composer = require('./agents/agent_composer');
const review   = require('./agents/agent_review');

async function run() {
  console.log('=== 媒体平台内容流水线启动 ===\n');

  // A1 — 选题侦察
  console.log('[A1] 选题侦察...');
  const topics = await scout.run();
  console.log(`[A1] 发现选题 ${topics.length} 条\n`);

  // A2 — 内容采集 & 翻译
  console.log('[A2] 内容采集与翻译...');
  const rawContent = await analyst.run(topics);
  console.log('[A2] 采集完成\n');

  // A3 — 内容创作（口播稿 + 公众号文章）
  console.log('[A3] 内容创作...');
  const created = await writer.run(rawContent);
  console.log('[A3] 创作完成\n');

  // A4 — 配音
  console.log('[A4] 生成配音...');
  const audioFiles = await tts.run(created.script);
  console.log('[A4] 配音完成\n');

  // A5 — 视觉生成
  console.log('[A5] 生成视觉素材...');
  const imageFiles = await visual.run(created);
  console.log('[A5] 视觉素材生成完成\n');

  // A6 — 视频合成
  console.log('[A6] 合成视频...');
  const videoFile = await composer.run({ audioFiles, imageFiles, script: created.script });
  console.log(`[A6] 视频输出：${videoFile}\n`);

  // A7 — 审核输出
  console.log('[A7] 审核内容...');
  const result = await review.run({ videoFile, article: created.article });
  console.log('[A7] 审核完成\n');

  console.log('=== 流水线结束 ===');
  console.log('审核结果：', result.status);
  return result;
}

run().catch(err => {
  console.error('流水线异常：', err);
  process.exit(1);
});
