# Claude Code Agent Teams 安装与使用指南

## 前置条件

| 要求 | 说明 |
|------|------|
| **Claude 订阅** | Pro（$20/月）或 Max（$100/月），普通账号不支持 |
| **Claude Code 版本** | v2.1.32 或更高（`claude --version` 查看）|
| **模型** | Opus 4.6（Agent Teams 的最低要求）|
| **Node.js** | 20 或更高（`node --version` 查看）|
| **操作系统** | macOS / Linux（Windows 用 WSL2）|

---

## 第一步：安装 Claude Code

```bash
# 安装（需要 Node.js 20+）
npm install -g @anthropic-ai/claude-code

# 验证安装
claude --version

# 登录（会打开浏览器完成 OAuth）
claude login
```

---

## 第二步：启用 Agent Teams

在 settings.json 里加一行 env flag：

```bash
# 找到配置文件位置
# macOS/Linux：~/.claude/settings.json
# 如果文件不存在，手动创建

mkdir -p ~/.claude
cat > ~/.claude/settings.json << 'EOF'
{
  "env": {
    "CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS": "1"
  },
  "model": "claude-opus-4-20250514"
}
EOF
```

> **注意**：Agent Teams 目前只支持 Opus 4.6，settings.json 里要指定模型。

---

## 第三步：安装 tmux（强烈推荐）

tmux 让你同时看到所有 Agent 的实时输出，非常有助于监控和调试。

```bash
# macOS
brew install tmux

# Ubuntu / Debian
sudo apt-get install tmux

# 验证
tmux -V
```

没有 tmux 也能用，但所有 Agent 的输出会混在一个终端里，难以区分。

---

## 第四步：初始化项目

```bash
# 1. 新建项目目录
mkdir media-platform && cd media-platform

# 2. 把本文档里的三个 MD 文件放进来
cp /path/to/CLAUDE.md .
cp /path/to/personal_insights.md prompts/
# （AGENT_TEAMS_PROMPTS.md 放在任意顺手的地方，不需要在项目根目录）

# 3. 初始化 npm
npm init -y

# 4. 创建 .env 文件
cat > .env.example << 'EOF'
ANTHROPIC_API_KEY=sk-ant-...
XFYUN_APP_ID=
XFYUN_API_KEY=
XFYUN_API_SECRET=
ELEVENLABS_API_KEY=
NOTION_TOKEN=
IMAGEN_API_KEY=
EOF

cp .env.example .env
# 然后用编辑器填入真实的 API Key

# 5. 在项目目录里启动 Claude Code
claude
```

---

## 第五步：使用 Agent Teams

### 方式 A：in-process 模式（默认，不需要 tmux）

直接在 Claude Code 对话框粘贴 AGENT_TEAMS_PROMPTS.md 里的 prompt：

```
# 粘贴"第一波：搭架子"的 prompt，按回车
# Claude 会自动创建 Team、分配任务、开始工作
# 所有 Agent 的输出混合显示在当前终端
# 用 Shift + Down 切换查看不同 Agent
```

### 方式 B：tmux 分屏模式（推荐，可同时看所有 Agent）

```bash
# 新建 tmux session
tmux new-session -s media-platform

# 启动 Claude Code，粘贴带有 tmux 分屏要求的 prompt
claude

# 在 prompt 里加上这句：
# "使用 tmux split-pane 模式，每个 teammate 在独立窗格显示"
```

---

## 日常使用流程

```
每次开发新功能的工作流：

1. cd media-platform
2. claude                          ← 启动 Claude Code
3. 粘贴对应的 Agent Teams prompt   ← 从 AGENT_TEAMS_PROMPTS.md 选一个
4. 等待 / 观察 / 必要时介入纠正
5. 完成后 review 生成的代码
6. git commit
```

---

## 介入和控制 Agent

运行中你可以随时打断和重定向某个 Agent：

```
# 对所有 Agent 说
所有 teammate 暂停，等我确认架构方向

# 对某个特定 Teammate 说
@架构师 把状态文件格式从 JSON 改成 SQLite

# 终止某个方向
@测试工程师 不用写 integration tests 了，只写 unit tests
```

---

## 费用控制建议

| 场景 | 建议 |
|------|------|
| 日常小功能开发 | 单 Agent 模式（不开 Teams）|
| 搭架子 / 整体设计 | 3 个 Teammate，一次跑完 |
| 多模块并行开发 | 3-4 个 Teammate，按模块边界划分 |
| 全量 code review | 3 个审查维度，一次跑完 |
| **不适合用 Teams** | 改 bug、小修改、写文档 |

> Pro 计划约可支撑每天 2-3 次 Agent Teams 任务。
> 开发初期用 Pro 够了，平台上线后考虑升 Max。

---

## 常见问题

**Q: 提示 Agent Teams 未启用**
检查 settings.json 是否保存成功：`cat ~/.claude/settings.json`

**Q: Agent 一直卡着不动**
Claude Code 偶尔有 session 挂起的 bug（已知问题）。Ctrl+C 重启，Agent Teams 断点续跑暂不稳定，需要重新描述任务。

**Q: 多个 Agent 编辑了同一个文件导致冲突**
在 prompt 里明确写清楚文件所有权（参考 CLAUDE.md 的职责边界表格），Claude 会遵守。

**Q: Token 用得太快**
减少 Teammate 数量（3 个通常比 5 个更高效），或把任务拆小，用普通 subagent 模式而非 Teams。

**Q: 想看某个 Teammate 的完整上下文**
Teams 目前不支持直接导出单个 Teammate 的 context，是已知限制。

---

## 更多资源

- 官方文档：https://code.claude.com/docs/en/agent-teams
- 安装 Claude Code：https://docs.claude.com/en/docs/claude-code/getting-started
