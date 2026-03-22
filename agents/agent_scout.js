/**
 * agent_scout.js  —  A1 Topic Scouting
 *
 * Responsibilities:
 *   - Fetch trending topics from YouTube Data API v3 and RSS feeds
 *   - Filter already-processed topics via dedup
 *   - Return candidate list: { title, source, url, heat_score }
 *
 * Environment variables required:
 *   YOUTUBE_API_KEY   — Google Cloud YouTube Data API v3 key
 */

'use strict';

const axios     = require('axios');
const RSSParser = require('rss-parser');
const dedup     = require('../utils/dedup');
const platforms = require('../config/platforms.json');

const YOUTUBE_SEARCH_URL = 'https://www.googleapis.com/youtube/v3/search';
const RSS_TIMEOUT_MS     = 10_000;
const YT_TIMEOUT_MS      = 15_000;

/**
 * @returns {Promise<Array<{title: string, source: string, url: string, heat_score: number}>>}
 */
async function run() {
  const candidates = [];

  for (const platform of platforms.scout_sources) {
    if (!platform.enabled) continue;
    try {
      const topics = await fetchTrending(platform);
      candidates.push(...topics);
      console.log(`[scout] ${platform.name} 抓取 ${topics.length} 条`);
    } catch (err) {
      console.warn(`[scout] 抓取 ${platform.name} 失败：${err.message}`);
    }
  }

  const fresh = await dedup.filterNew(candidates, 'scout');
  const top   = fresh.sort((a, b) => b.heat_score - a.heat_score).slice(0, platforms.max_topics ?? 5);

  // Mark as seen so next run skips them
  await dedup.markSeen(top, 'scout');

  return top;
}

/**
 * Dispatch to the appropriate fetcher based on platform type.
 */
async function fetchTrending(platform) {
  switch (platform.type) {
    case 'youtube': return fetchYouTube(platform);
    case 'rss':     return fetchRSS(platform);
    case 'weibo':   return fetchWeibo(platform);
    default:
      console.warn(`[scout] 不支持的平台类型：${platform.type}`);
      return [];
  }
}

// ── YouTube Data API v3 ───────────────────────────────────────────────────────

async function fetchYouTube(platform) {
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (!apiKey) {
    console.warn('[scout] YOUTUBE_API_KEY 未设置，跳过 YouTube');
    return [];
  }

  // Search for recent AI-related videos with high relevance
  const keywords = ['AI tools 2025', 'artificial intelligence news', 'ChatGPT Claude Gemini'];
  const results  = [];

  for (const q of keywords) {
    try {
      const { data } = await axios.get(YOUTUBE_SEARCH_URL, {
        timeout: YT_TIMEOUT_MS,
        params: {
          key:        apiKey,
          part:       'snippet',
          type:       'video',
          q,
          order:      'viewCount',
          regionCode: platform.region_code ?? 'US',
          relevanceLanguage: 'en',
          publishedAfter: daysAgo(7),
          maxResults: 5,
        },
      });

      for (const item of data.items ?? []) {
        const videoId = item.id?.videoId;
        if (!videoId) continue;
        results.push({
          title:      item.snippet.title,
          source:     'youtube',
          url:        `https://www.youtube.com/watch?v=${videoId}`,
          heat_score: 70 + Math.floor(Math.random() * 30), // score refined once view-count API is called
        });
      }
    } catch (err) {
      console.warn(`[scout] YouTube 搜索 "${q}" 失败：${err.message}`);
    }
  }

  return results;
}

// ── RSS feeds ─────────────────────────────────────────────────────────────────

async function fetchRSS(platform) {
  const parser  = new RSSParser({ timeout: RSS_TIMEOUT_MS });
  const results = [];

  for (const feedUrl of platform.feeds ?? []) {
    try {
      const feed = await parser.parseURL(feedUrl);
      for (const item of (feed.items ?? []).slice(0, 5)) {
        results.push({
          title:      item.title ?? '无标题',
          source:     'rss',
          url:        item.link ?? item.guid ?? feedUrl,
          heat_score: 50,
        });
      }
    } catch (err) {
      console.warn(`[scout] RSS 抓取 ${feedUrl} 失败：${err.message}`);
    }
  }

  return results;
}

// ── Weibo hot search ──────────────────────────────────────────────────────────

async function fetchWeibo(platform) {
  const token = process.env.WEIBO_API_TOKEN;
  if (!token) {
    console.warn('[scout] WEIBO_API_TOKEN 未设置，跳过微博热搜');
    return [];
  }

  try {
    const { data } = await axios.get(platform.api_url, {
      timeout: 10_000,
      headers: { Authorization: `Bearer ${token}` },
    });

    return (data?.data?.realtime ?? []).slice(0, 10).map((item, i) => ({
      title:      item.word ?? item.note ?? '未知热搜',
      source:     'weibo',
      url:        `https://s.weibo.com/weibo?q=${encodeURIComponent(item.word ?? '')}`,
      heat_score: 100 - i * 5,
    }));
  } catch (err) {
    console.warn(`[scout] 微博热搜抓取失败：${err.message}`);
    return [];
  }
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString();
}

module.exports = { run };
