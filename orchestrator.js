/**
 * orchestrator.js
 * State-machine pipeline scheduler for all agents A1~A7.
 *
 * State file: logs/pipeline_state.json
 * Stages: idle → scouting → collecting → writing → producing → composing → reviewing → done
 *
 * Resume behaviour: on startup, if a non-"done" state file exists for today's run,
 * execution resumes from the last completed stage.
 */

'use strict';

require('dotenv').config();

const fs      = require('fs');
const path    = require('path');
const scout   = require('./agents/agent_scout');
const analyst = require('./agents/agent_analyst');
const writer  = require('./agents/agent_writer');
const tts     = require('./agents/agent_tts');
const visual  = require('./agents/agent_visual');
const composer= require('./agents/agent_composer');
const review  = require('./agents/agent_review');

const LOGS_DIR    = path.join(__dirname, 'logs');
const STATE_FILE  = path.join(LOGS_DIR, 'pipeline_state.json');

// ── Stage definitions ────────────────────────────────────────────────────────

const STAGES = ['idle', 'scouting', 'collecting', 'writing', 'producing', 'composing', 'reviewing', 'done'];

function stageIndex(stage) {
  return STAGES.indexOf(stage);
}

// ── State persistence ────────────────────────────────────────────────────────

function loadState() {
  if (!fs.existsSync(STATE_FILE)) return null;
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'));
  } catch {
    return null;
  }
}

function saveState(state) {
  if (!fs.existsSync(LOGS_DIR)) fs.mkdirSync(LOGS_DIR, { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
}

function initState() {
  const today  = new Date().toISOString().slice(0, 10);
  const runId  = `${today}_${Date.now()}`;
  return { run_id: runId, started_at: new Date().toISOString(), stage: 'idle', topics: [], rawContent: [], created: null, audioFiles: [], imageFiles: [], videoFile: null, reviewResult: null };
}

// ── Logger ───────────────────────────────────────────────────────────────────

function log(agentTag, msg) {
  const line = `[${new Date().toISOString()}] [${agentTag}] ${msg}`;
  console.log(line);
  try {
    fs.appendFileSync(path.join(LOGS_DIR, 'run.log'), line + '\n');
  } catch { /* non-fatal */ }
}

function logError(agentTag, err) {
  const line = `[${new Date().toISOString()}] [${agentTag}] ERROR: ${err.message ?? err}`;
  console.error(line);
  try {
    fs.appendFileSync(path.join(LOGS_DIR, 'error.log'), line + '\n');
  } catch { /* non-fatal */ }
}

// ── Pipeline runner ───────────────────────────────────────────────────────────

async function run() {
  if (!fs.existsSync(LOGS_DIR)) fs.mkdirSync(LOGS_DIR, { recursive: true });

  // Load or create state
  let state = loadState();
  if (!state || state.stage === 'done') {
    state = initState();
    log('orchestrator', `新流水线启动，run_id=${state.run_id}`);
  } else {
    log('orchestrator', `从断点恢复，run_id=${state.run_id}，当前阶段=${state.stage}`);
  }

  // ── A1 选题侦察 ──────────────────────────────────────────────────────────
  if (stageIndex(state.stage) <= stageIndex('idle')) {
    state.stage = 'scouting';
    saveState(state);
    log('A1', '选题侦察开始...');
    try {
      state.topics = await scout.run();
      log('A1', `发现选题 ${state.topics.length} 条`);
    } catch (err) {
      logError('A1', err);
      throw err;
    }
  }

  // ── A2 内容采集 & 翻译 ────────────────────────────────────────────────────
  if (stageIndex(state.stage) <= stageIndex('scouting')) {
    state.stage = 'collecting';
    saveState(state);
    log('A2', '内容采集与翻译开始...');
    try {
      state.rawContent = await analyst.run(state.topics);
      log('A2', `采集完成，共 ${state.rawContent.length} 条素材`);
    } catch (err) {
      logError('A2', err);
      throw err;
    }
  }

  // ── A3 内容创作 ───────────────────────────────────────────────────────────
  if (stageIndex(state.stage) <= stageIndex('collecting')) {
    state.stage = 'writing';
    saveState(state);
    log('A3', '内容创作开始...');
    try {
      state.created = await writer.run(state.rawContent);
      log('A3', `口播稿 -> ${state.created.scriptFile}`);
      log('A3', `公众号文章 -> ${state.created.articleFile}`);
    } catch (err) {
      logError('A3', err);
      throw err;
    }
  }

  // ── A4 + A5 并行：配音 & 视觉生成 ─────────────────────────────────────────
  if (stageIndex(state.stage) <= stageIndex('writing')) {
    state.stage = 'producing';
    saveState(state);
    log('A4+A5', '配音与视觉生成并行开始...');
    try {
      const [audioFiles, imageFiles] = await Promise.all([
        tts.run(state.created.script),
        visual.run(state.created),
      ]);
      state.audioFiles = audioFiles;
      state.imageFiles = imageFiles;
      log('A4', `配音完成，${audioFiles.length} 个片段`);
      log('A5', `视觉生成完成，${imageFiles.length} 张图片`);
    } catch (err) {
      logError('A4+A5', err);
      throw err;
    }
  }

  // ── A6 视频合成 ───────────────────────────────────────────────────────────
  if (stageIndex(state.stage) <= stageIndex('producing')) {
    state.stage = 'composing';
    saveState(state);
    log('A6', '视频合成开始...');
    try {
      state.videoFile = await composer.run({
        audioFiles: state.audioFiles,
        imageFiles: state.imageFiles,
        script:     state.created.script,
      });
      log('A6', `视频输出：${state.videoFile}`);
    } catch (err) {
      logError('A6', err);
      throw err;
    }
  }

  // ── A7 审核输出 ───────────────────────────────────────────────────────────
  if (stageIndex(state.stage) <= stageIndex('composing')) {
    state.stage = 'reviewing';
    saveState(state);
    log('A7', '审核开始...');
    try {
      state.reviewResult = await review.run({
        videoFile:   state.videoFile,
        article:     state.created.article,
        articleFile: state.created.articleFile,
      });
      log('A7', `审核结果：${state.reviewResult.status}`);
      if (state.reviewResult.issues.length) {
        log('A7', `问题：${state.reviewResult.issues.join('; ')}`);
      }
    } catch (err) {
      logError('A7', err);
      throw err;
    }
  }

  state.stage = 'done';
  state.finished_at = new Date().toISOString();
  saveState(state);
  log('orchestrator', '=== 流水线完成 ===');
  return state.reviewResult;
}

run().catch(err => {
  console.error('[orchestrator] 流水线异常终止：', err.message ?? err);
  // Let Node exit naturally with non-zero code via uncaught rejection
  throw err;
});
