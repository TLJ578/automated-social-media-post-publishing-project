/**
 * agent_scout.js  —  A1 选题侦察
 *
 * 职责：
 *   - 抓取微博热搜、Twitter Trending、YouTube 热门等平台的趋势话题
 *   - 过滤掉已处理过的选题（调用 dedup）
 *   - 返回候选选题列表，每条包含：title, source, url, heat_score
 */

'use strict';

const dedup = require('../utils/dedup');
const platforms = require('../config/platforms.json');

/**
 * @returns {Promise<Array<{title: string, source: string, url: string, heat_score: number}>>}
 */
async function run() {
  const candidates = [];

  for (const platform of platforms.scout_sources) {
    try {
      const topics = await fetchTrending(platform);
      candidates.push(...topics);
    } catch (err) {
      console.warn(`[scout] 抓取 ${platform.name} 失败：`, err.message);
    }
  }

  // 去重过滤
  const fresh = await dedup.filterNew(candidates, 'scout');
  // 按热度降序，取前 N 条
  return fresh.sort((a, b) => b.heat_score - a.heat_score).slice(0, platforms.max_topics ?? 5);
}

/**
 * 从指定平台抓取热门话题（占位实现，替换为真实 API）
 * @param {{ name: string, type: string, api_url?: string }} platform
 */
async function fetchTrending(platform) {
  // TODO: 接入真实 API（微博、Twitter v2、YouTube Data API 等）
  console.log(`[scout] 正在抓取 ${platform.name}...`);
  return [];
}

module.exports = { run };
