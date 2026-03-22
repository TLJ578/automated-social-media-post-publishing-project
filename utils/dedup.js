/**
 * dedup.js
 * 选题去重工具：记录已处理过的内容标识，避免重复生产。
 * 使用本地 JSON 文件作为持久化存储（轻量方案，可替换为 Redis / 数据库）。
 */

'use strict';

const fs   = require('fs');
const path = require('path');

const STORE_PATH = path.join(__dirname, '../.dedup_store.json');

function loadStore() {
  if (!fs.existsSync(STORE_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8'));
  } catch {
    return {};
  }
}

function saveStore(store) {
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf-8');
}

/**
 * 从候选列表中过滤出未处理过的条目
 * @param {Array<{title: string, url?: string}>} items
 * @param {string} namespace  命名空间，区分不同场景（如 'scout', 'article'）
 * @returns {Promise<Array>}
 */
async function filterNew(items, namespace = 'default') {
  const store = loadStore();
  const seen  = new Set(store[namespace] ?? []);
  const fresh = items.filter(item => {
    const key = item.url ?? item.title;
    return !seen.has(key);
  });
  return fresh;
}

/**
 * 将已处理的条目标记为已见
 * @param {Array<{title: string, url?: string}>} items
 * @param {string} namespace
 */
async function markSeen(items, namespace = 'default') {
  const store = loadStore();
  if (!store[namespace]) store[namespace] = [];
  const seen = new Set(store[namespace]);
  for (const item of items) {
    seen.add(item.url ?? item.title);
  }
  // 保留最近 1000 条，防止文件无限增长
  store[namespace] = [...seen].slice(-1000);
  saveStore(store);
}

/**
 * 清空指定命名空间的去重记录
 * @param {string} namespace
 */
async function clear(namespace = 'default') {
  const store = loadStore();
  delete store[namespace];
  saveStore(store);
}

module.exports = { filterNew, markSeen, clear };
