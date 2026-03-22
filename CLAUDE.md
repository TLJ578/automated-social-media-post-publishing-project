# 自媒体内容自动化生成平台

## 项目概述

这是一个面向个人内容创作者的多 Agent 协作平台，核心工作流：
**热门视频采集 → 字幕翻译整理 → AI 内容创作 → 配音 → 视觉生成 → 视频合成 → 人工审核发布**

目标平台：微信视频号（口播视频）+ 微信公众号（图文）
内容方向：AI 工具使用 + AI 行业发展动态
创作风格：结合创作者个人 AI 工具实战体验，差异化输出

---

## 项目结构

```
media-platform/
├── CLAUDE.md                  # 本文件，所有 Agent 自动读取
├── orchestrator.js            # 主调度器
├── agents/
│   ├── agent_scout.js         # A1 选题侦察（YouTube/Bilibili/抖音搜索）
│   ├── agent_analyst.js       # A2 内容采集（字幕抓取+翻译+Markdown保存）
│   ├── agent_writer.js        # A3 内容创作（口播稿+公众号文章，核心）
│   ├── agent_tts.js           # A4 配音（讯飞/ElevenLabs TTS）
│   ├── agent_visual.js        # A5 视觉生成（AI 生图 prompt + 图像 API）
│   ├── agent_composer.js      # A6 视频合成（FFmpeg 合成最终视频）
│   └── agent_review.js        # A7 审核输出（本地 Web UI 人工审核）
├── prompts/
│   ├── script_prompt.txt      # 口播稿创作 System Prompt
│   ├── article_prompt.txt     # 公众号文章 System Prompt
│   └── image_prompt.txt       # 图片生成 Prompt 模板
├── utils/
│   ├── subtitle_fetch.js      # 字幕/转录获取工具
│   ├── notion_save.js         # Notion MCP 存储工具
│   ├── ffmpeg_wrapper.js      # FFmpeg 封装
│   ├── audio_merge.js         # 音频合并
│   └── dedup.js               # URL 去重（SQLite）
├── config/
│   ├── platforms.json         # 平台搜索配置（关键词/时间范围）
│   ├── voices.json            # TTS 音色配置
│   ├── brand_style.json       # 品牌视觉风格配置
│   └── video_spec.json        # 各平台视频规格（分辨率/比例/时长）
├── templates/
│   └── content.md             # 采集内容的 Markdown 模板
├── prompts/
│   └── personal_insights.md   # 创作者个人 AI 工具体会（创作差异化核心）
├── assets/
│   └── avatar/                # 头像视频素材库（本地）
├── content/                   # 采集的原始 Markdown（A2 输出）
├── scripts/                   # 口播稿（A3 输出）
├── articles/                  # 公众号文章（A3 输出）
├── audio/                     # 配音文件（A4 输出）
├── images/                    # 生成图片（A5 输出）
├── output/                    # 最终视频（A6 输出）
├── confirmed/                 # 审核通过的内容（A7 输出）
└── logs/                      # 运行日志
```

---

## Agent 职责边界（开发时严格遵守）

| Agent | 文件所有权 | 输入来源 | 输出目标 |
|-------|-----------|---------|---------|
| A1 选题侦察 | agents/agent_scout.js | config/platforms.json | content/todo_list.json |
| A2 内容采集 | agents/agent_analyst.js | content/todo_list.json | content/{date}_{title}.md |
| A3 内容创作 | agents/agent_writer.js | content/*.md + prompts/personal_insights.md | scripts/*.md + articles/*.md |
| A4 配音 | agents/agent_tts.js | scripts/*.md | audio/*.mp3 |
| A5 视觉生成 | agents/agent_visual.js | articles/*.md | images/*.png |
| A6 视频合成 | agents/agent_composer.js | audio/* + images/* + assets/avatar/* | output/*.mp4 |
| A7 审核 | agents/agent_review.js | output/* + scripts/* + articles/* | confirmed/* |

**规则：Agent 只读写自己负责的目录，不直接修改其他 Agent 的输出文件。**

---

## 技术栈

- **运行时**：Node.js 20+
- **主要 AI API**：Anthropic Claude API（claude-sonnet-4-20250514 / claude-opus-4-20250514）
- **TTS**：讯飞开放平台（中文）/ ElevenLabs（英文内容）
- **视频合成**：FFmpeg + MoviePy
- **字幕获取**：yt-dlp + YouTube Transcript API + Bilibili 字幕接口
- **存储**：Notion MCP（选题库）+ 本地文件系统（生产内容）+ SQLite（去重）
- **测试**：Jest
- **包管理**：npm

---

## 编码规范

- 所有 Agent 模块导出一个 `run(input, config)` 异步函数，返回标准化结果对象
- 错误处理：每个 Agent 内部 try/catch，失败时写 logs/error.log 并返回 `{ success: false, error }`
- 日志格式：`[timestamp] [AgentName] message`，写入 logs/run.log
- 环境变量：所有 API Key 从 `.env` 读取，不硬编码，不提交到 git
- 并行执行：A4/A5 可以与 A6 准备阶段并行，用 Promise.all() 实现
- 文件命名：`{YYYY-MM-DD}_{slugified-title}.{ext}`

---

## 当前开发状态

- [ ] orchestrator.js — 未开始
- [ ] A1 agent_scout.js — 已有原型（ai_content_agent.html）
- [ ] A2 agent_analyst.js — 未开始
- [ ] A3 agent_writer.js — 未开始（优先级最高）
- [ ] A4 agent_tts.js — 未开始
- [ ] A5 agent_visual.js — 未开始
- [ ] A6 agent_composer.js — 未开始
- [ ] A7 agent_review.js — 未开始

---

## 关键设计决策（已确认）

1. **A3 是核心竞争力**：必须融合外部热门素材 + 创作者个人体会，缺一不可
2. **Orchestrator 是状态机**：维护 JSON 状态文件，不做 LLM 推理，只做流程调度
3. **A4/A5 并行**：创作完成后，配音和图片生成同时跑，节省时间
4. **人工审核不可省略**：A7 是唯一的人在回路环节，UI 要好用
5. **后端 API 化预留**：所有 Agent 的 run() 接口设计时考虑未来包一层 REST API

---

## 禁止事项

- 不要在 agents/ 目录之外硬编码业务逻辑
- 不要直接调用 `process.exit()`，用抛异常代替
- 不要在代码里写中文注释（用英文，保持 git log 整洁）
- 不要跳过错误处理，每个外部 API 调用都要有 timeout 和 retry
- 不要修改 confirmed/ 目录下已审核通过的文件
