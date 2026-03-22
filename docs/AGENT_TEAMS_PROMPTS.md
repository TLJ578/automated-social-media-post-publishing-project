# Agent Teams 提示词模板库

> 将以下 prompt 直接粘贴到 Claude Code 对话框，
> Claude 会自动创建团队、分配任务、协调工作。

---

## 第一波：搭架子（推荐第一次运行）

```
我正在构建自媒体内容自动化生成平台（见 CLAUDE.md）。

创建 Agent Team 完成项目脚手架搭建：

- Teammate 架构师：
  根据 CLAUDE.md 的结构，创建所有目录和空文件占位符
  生成 package.json（包含所需依赖：axios, dotenv, better-sqlite3, jest）
  生成 .env.example（列出所有需要的 API Key 变量名）
  生成 .gitignore

- Teammate 接口设计师：
  设计并写入 docs/api_contracts.md
  定义每个 Agent 的 run(input, config) 函数签名和返回值结构
  设计 orchestrator 的状态文件格式（state.json）

两人完成后，架构师 review 接口设计师的输出，检查是否与 CLAUDE.md 的职责边界一致。
```

---

## 第二波：开发核心 Agent

### A3 内容创作 Agent（最优先）

```
创建 Agent Team 开发 A3 内容创作模块：

- Teammate 开发者：
  实现 agents/agent_writer.js
  支持两种模式：
    mode="script" → 生成视频号口播稿，800-1200字，分段，带停顿标记 <pause>
    mode="article" → 生成公众号文章，1500-2500字，带标题/小标题/emoji
  读取 prompts/script_prompt.txt 和 prompts/article_prompt.txt 作为 System Prompt
  读取 prompts/personal_insights.md 作为创作者个人视角注入
  调用 Claude API（claude-opus-4-20250514）
  输出到 scripts/ 和 articles/ 目录

- Teammate Prompt 工程师：
  编写 prompts/script_prompt.txt（口播稿风格：口语化、有节奏感、适合视频号）
  编写 prompts/article_prompt.txt（公众号风格：有深度、有观点、适合传播）
  在 prompts/personal_insights.md 写入创作者人设模板和示例体会

- Teammate 测试工程师：
  为 agent_writer.js 写 Jest 单元测试
  测试两种 mode 的输出格式
  测试 Claude API 调用失败时的错误处理

三人并行，完成后开发者 review prompt，测试工程师验证开发者的实现。
```

---

### A1 选题侦察 + A2 内容采集（同步开发）

```
创建 Agent Team 开发数据采集模块：

- Teammate A1开发者：
  实现 agents/agent_scout.js
  调用 Web Search API 搜索 YouTube/Bilibili/抖音
  读取 config/platforms.json 的关键词和时间范围配置
  使用 utils/dedup.js 过滤已采集 URL（SQLite 存储）
  输出结构化 JSON 到 content/todo_list.json

- Teammate A2开发者：
  实现 agents/agent_analyst.js
  使用 yt-dlp 抓取字幕（优先官方字幕，fallback 到自动生成）
  调用 Claude API 翻译和摘要
  按 templates/content.md 格式写入 content/ 目录
  实现 utils/notion_save.js 通过 Notion MCP 存选题库

- Teammate 审查员：
  Review 两人的代码
  重点检查：API 超时处理、字幕获取失败的 fallback 方案、
  Notion 写入失败时的本地备份机制
```

---

### A4/A5/A6 媒体生产 Agent（并行开发）

```
创建 Agent Team 开发媒体生产流水线：

- Teammate A4开发者：
  实现 agents/agent_tts.js
  主通道：讯飞 WebSocket TTS API（中文，音色从 config/voices.json 读取）
  备用通道：Edge TTS（免费，用于开发测试）
  处理 <pause> 标记，生成对应的静音片段
  实现 utils/audio_merge.js 合并音频段
  输出 audio/{title}.mp3

- Teammate A5开发者：
  实现 agents/agent_visual.js
  调用 Claude API 根据文章内容生成图片 Prompt
  调用图像 API（即梦 AI 或 DALL-E 3，配置在 config/brand_style.json）
  使用 Sharp 库裁剪为平台规格（视频号封面 1080x1350，公众号 900x383）
  输出 images/{title}_cover.png 和 images/{title}_fig_{n}.png

- Teammate A6开发者：
  实现 agents/agent_composer.js
  实现 utils/ffmpeg_wrapper.js 封装 FFmpeg 命令
  按 config/video_spec.json 的规格合成视频
  从 assets/avatar/ 随机选取头像视频素材
  输出 output/{title}_final.mp4

三人完全并行。每人完成后独立自测，不等待其他人。
```

---

### Orchestrator + A7 审核（最后整合）

```
创建 Agent Team 完成整合层：

- Teammate 整合工程师：
  实现 orchestrator.js
  管理流水线状态（读写 state.json）
  顺序调用 A1→A2→A3，然后 Promise.all([A4, A5])，再 A6→A7
  实现断点续跑：检测 state.json 中已完成的步骤，跳过重新执行
  命令行接口：node orchestrator.js --topic "AI工具" --days 7

- Teammate UI开发者：
  实现 agents/agent_review.js
  用 Express + 原生 HTML 搭建本地审核界面（端口 3099）
  并排展示：左侧原始素材，右侧生成内容
  支持：口播稿预览/编辑、文章预览、音频播放、视频预览、封面图展示
  按钮：「通过」（复制到 confirmed/）、「重新生成」（触发对应 Agent 重跑）

- Teammate 集成测试员：
  写端到端测试，mock A1-A6 的输出，验证 orchestrator 的状态流转
  验证 A7 审核界面在不同 state.json 状态下的展示是否正确
```

---

## 代码审查专用 Team

```
对当前 agents/ 目录下所有文件进行全面 code review：

创建 Agent Team，每人负责一个审查维度：

- Teammate 安全审查员：
  检查所有 API Key 是否通过 .env 读取，无硬编码
  检查用户输入（关键词、URL）是否有注入风险
  检查 FFmpeg 命令拼接是否有命令注入漏洞

- Teammate 性能审查员：
  识别所有串行可改并行的地方
  检查大文件读写是否使用 stream 而非一次性 readFileSync
  检查 Claude API 调用是否有合理的 max_tokens 和 timeout 设置

- Teammate 可靠性审查员：
  检查每个外部 API 调用是否有 try/catch 和 retry 机制
  验证 agent 接口的入参校验是否完整
  确认日志写入是否覆盖所有关键路径

三人各自 review，最后汇总生成 docs/review_report.md。
```

---

## 实用配置片段

### config/platforms.json

```json
{
  "keywords": ["AI工具", "大模型", "AI发展", "Claude", "ChatGPT", "Cursor", "AI Agent"],
  "defaultDays": 30,
  "maxResultsPerPlatform": 5,
  "platforms": {
    "YouTube": { "enabled": true, "language": ["en", "zh"] },
    "Bilibili": { "enabled": true, "language": ["zh"] },
    "Douyin":   { "enabled": true, "language": ["zh"] }
  }
}
```

### config/video_spec.json

```json
{
  "wechat_video": {
    "resolution": "1080x1920",
    "aspect_ratio": "9:16",
    "fps": 30,
    "max_duration_seconds": 180,
    "cover_size": "1080x1350"
  },
  "bilibili": {
    "resolution": "1920x1080",
    "aspect_ratio": "16:9",
    "fps": 30,
    "max_duration_seconds": 600
  }
}
```

### config/voices.json

```json
{
  "default": "xiaoyan",
  "options": {
    "xiaoyan":  { "provider": "xfyun", "lang": "zh", "style": "calm" },
    "aisjiuxu": { "provider": "xfyun", "lang": "zh", "style": "energetic" },
    "rachel":   { "provider": "elevenlabs", "lang": "en", "voice_id": "21m00Tcm4TlvDq8ikWAM" }
  }
}
```
