/**
 * notion_save.js
 * 将内容（选题、文章、审核结果等）写入 Notion 数据库，方便团队协作与存档。
 *
 * 依赖：
 *   npm install @notionhq/client
 *
 * 环境变量：
 *   NOTION_TOKEN        — Notion Integration Token
 *   NOTION_DATABASE_ID  — 目标数据库 ID
 */

'use strict';

const NOTION_TOKEN       = process.env.NOTION_TOKEN;
const NOTION_DATABASE_ID = process.env.NOTION_DATABASE_ID;

/**
 * 保存一条内容记录到 Notion
 * @param {{
 *   title: string,
 *   status: string,
 *   source?: string,
 *   scriptFile?: string,
 *   articleFile?: string,
 *   videoFile?: string,
 *   notes?: string
 * }} record
 */
async function save(record) {
  if (!NOTION_TOKEN || !NOTION_DATABASE_ID) {
    console.warn('[notion_save] 未配置 NOTION_TOKEN / NOTION_DATABASE_ID，跳过保存');
    return null;
  }

  // TODO: 取消注释并安装 @notionhq/client 后启用
  // const { Client } = require('@notionhq/client');
  // const notion = new Client({ auth: NOTION_TOKEN });
  //
  // const response = await notion.pages.create({
  //   parent: { database_id: NOTION_DATABASE_ID },
  //   properties: {
  //     Name:   { title:  [{ text: { content: record.title } }] },
  //     Status: { select: { name: record.status } },
  //     Source: { rich_text: [{ text: { content: record.source ?? '' } }] },
  //     Notes:  { rich_text: [{ text: { content: record.notes ?? '' } }] },
  //   },
  // });
  // return response.id;

  console.log(`[notion_save] [占位] 保存到 Notion：${record.title} [${record.status}]`);
  return null;
}

/**
 * 更新已有 Notion 页面的状态
 * @param {string} pageId
 * @param {string} status
 */
async function updateStatus(pageId, status) {
  if (!NOTION_TOKEN) return;
  // TODO: 接入真实 Notion API
  console.log(`[notion_save] [占位] 更新页面 ${pageId} 状态为 ${status}`);
}

module.exports = { save, updateStatus };
