# automated-social-media-post-publishing-project
media-platform/
├── orchestrator.js          # 主调度器，串联所有 Agent
├── agents/
│   ├── agent_scout.js       # A1 选题侦察
│   ├── agent_analyst.js     # A2 内容采集翻译
│   ├── agent_writer.js      # A3 内容创作（最核心）
│   ├── agent_tts.js         # A4 配音
│   ├── agent_visual.js      # A5 视觉生成
│   ├── agent_composer.js    # A6 视频合成
│   └── agent_review.js      # A7 审核输出
├── prompts/
│   ├── script_prompt.txt    # 口播稿风格提示词
│   └── article_prompt.txt   # 公众号文章提示词
├── utils/
│   ├── subtitle_fetch.js
│   ├── notion_save.js
│   ├── ffmpeg_wrapper.js
│   └── dedup.js
├── config/
│   ├── platforms.json
│   ├── voices.json
│   └── brand_style.json
├── templates/
│   └── content.md           # 采集结果模板
├── assets/
│   └── avatar/              # 你的头像视频素材
├── notes/                   # 你的个人体会笔记（作为创作输入）
├── content/                 # 采集的原始 Markdown
├── scripts/                 # 生成的口播稿
├── articles/                # 生成的公众号文章
├── audio/                   # 配音文件
├── images/                  # 生成的图片
├── output/                  # 最终视频
└── confirmed/               # 审核通过的内容