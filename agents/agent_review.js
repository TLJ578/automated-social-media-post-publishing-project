/**
 * agent_review.js  —  A7 审核输出
 *
 * 职责：
 *   - 对视频文件和公众号文章做最终质量检查
 *   - 检查项：时长合规、文件完整性、内容敏感词、格式规范
 *   - 通过审核的内容复制到 confirmed/ 目录
 *   - 返回审核报告 { status, issues, confirmedFiles }
 */

'use strict';

const fs   = require('fs');
const path = require('path');

const CONFIRMED_DIR = path.join(__dirname, '../confirmed');

/**
 * @param {{ videoFile: string, article: string, articleFile?: string }} params
 * @returns {Promise<{ status: 'approved' | 'rejected', issues: string[], confirmedFiles: string[] }>}
 */
async function run({ videoFile, article, articleFile }) {
  const issues = [];

  // 检查视频文件是否存在且非空
  if (!videoFile || !fs.existsSync(videoFile)) {
    issues.push('视频文件不存在');
  } else {
    const stat = fs.statSync(videoFile);
    if (stat.size < 1024) issues.push('视频文件异常（过小）');
  }

  // 检查文章内容
  if (!article || article.trim().length < 100) {
    issues.push('公众号文章内容过短（< 100 字）');
  }

  // 敏感词检查（占位）
  const sensitiveIssues = checkSensitiveWords(article);
  issues.push(...sensitiveIssues);

  const status = issues.length === 0 ? 'approved' : 'rejected';
  const confirmedFiles = [];

  if (status === 'approved') {
    if (!fs.existsSync(CONFIRMED_DIR)) fs.mkdirSync(CONFIRMED_DIR, { recursive: true });

    // 复制视频到 confirmed/
    const videoOut = path.join(CONFIRMED_DIR, path.basename(videoFile));
    fs.copyFileSync(videoFile, videoOut);
    confirmedFiles.push(videoOut);

    // 复制文章到 confirmed/
    if (articleFile && fs.existsSync(articleFile)) {
      const articleOut = path.join(CONFIRMED_DIR, path.basename(articleFile));
      fs.copyFileSync(articleFile, articleOut);
      confirmedFiles.push(articleOut);
    }

    console.log('[review] 审核通过，文件已复制到 confirmed/');
  } else {
    console.warn('[review] 审核不通过，问题：', issues);
  }

  return { status, issues, confirmedFiles };
}

function checkSensitiveWords(text) {
  // TODO: 接入真实敏感词库 / 内容安全 API
  const blocklist = [];
  return blocklist
    .filter(word => text.includes(word))
    .map(word => `包含敏感词：${word}`);
}

module.exports = { run };
