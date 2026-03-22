# API Contracts

## Agent Interface Specification

All Agents export an async `run(input, config)` function and return a standardized result object.

### Standard Return Format

```js
// Success
{ success: true, data: <output data>, meta: { agentName, duration, timestamp } }
// Failure
{ success: false, error: <error message>, meta: { agentName, duration, timestamp } }
```

### meta Fields

| Field | Type | Description |
|-------|------|-------------|
| agentName | string | Agent identifier, e.g. `"agent_scout"` |
| duration | number | Execution time in milliseconds |
| timestamp | string | ISO 8601 completion time |

---

## Agent Signatures

### A1 agent_scout

- **input**: `{ keywords: string[], days: number, maxResults: number }`
- **config**: `{ platforms: object }` (from `config/platforms.json`)
- **output data**: `{ topics: Array<{ title, url, platform, publishedAt, score }> }`
- **writes to**: `content/todo_list.json`

### A2 agent_analyst

- **input**: `{ topics: Array<{ title, url, platform }> }`
- **config**: `{ notionToken: string }`
- **output data**: `{ articles: Array<{ filePath, title, wordCount }> }`
- **writes to**: `content/{date}_{slug}.md`

### A3 agent_writer

- **input**: `{ contentPath: string, mode: 'script'|'article' }`
- **config**: `{ model: string, maxTokens: number }`
- **output data**: `{ scriptPath: string, articlePath: string }`
- **writes to**: `scripts/{slug}.md`, `articles/{slug}.md`

### A4 agent_tts

- **input**: `{ scriptPath: string }`
- **config**: `{ voice: string, provider: string }` (from `config/voices.json`)
- **output data**: `{ audioPath: string, durationSeconds: number }`
- **writes to**: `audio/{slug}.mp3`

### A5 agent_visual

- **input**: `{ articlePath: string, title: string }`
- **config**: `{ style: object }` (from `config/brand_style.json`)
- **output data**: `{ coverPath: string, figPaths: string[] }`
- **writes to**: `images/{slug}_cover.png`, `images/{slug}_fig_N.png`

### A6 agent_composer

- **input**: `{ audioPath: string, imagePaths: string[], scriptPath: string }`
- **config**: `{ videoSpec: object }` (from `config/video_spec.json`)
- **output data**: `{ videoPath: string, durationSeconds: number }`
- **writes to**: `output/{slug}_final.mp4`

### A7 agent_review

- **input**: `{ videoPath: string, articlePath: string, scriptPath: string }`
- **config**: `{ port: number }`
- **output data**: `{ status: 'approved'|'rejected'|'regenerate', confirmedPaths: string[] }`
- **writes to**: `confirmed/` (after review approval)

---

## Inter-Agent Data Flow

```
A1 ──topics──► A2 ──contentPath──► A3 ──scriptPath──► A4 ──audioPath──┐
                                      │                                │
                                      └──articlePath──► A5 ──imgPaths──┤
                                                                       ▼
                                                              A6 ──videoPath──► A7
```

Note: A4 and A5 run in parallel via `Promise.all()` as specified in CLAUDE.md.

---

## Orchestrator State File Format (state.json)

Location: project root (`./state.json`). This file is excluded from version control via `.gitignore`.

```json
{
  "version": "1.0",
  "runId": "uuid",
  "startedAt": "ISO8601",
  "topic": { "title": "", "url": "", "platform": "" },
  "steps": {
    "A1": { "status": "pending", "output": null, "completedAt": null },
    "A2": { "status": "pending", "output": null, "completedAt": null },
    "A3": { "status": "pending", "output": null, "completedAt": null },
    "A4": { "status": "pending", "output": null, "completedAt": null },
    "A5": { "status": "pending", "output": null, "completedAt": null },
    "A6": { "status": "pending", "output": null, "completedAt": null },
    "A7": { "status": "pending", "output": null, "completedAt": null }
  }
}
```

### State Transitions

- `pending` -> `running` (when Agent starts execution)
- `running` -> `done` (on success; `output` populated with result data)
- `running` -> `failed` (on error; `output` populated with error message)

### Checkpoint Resume Rules

- Orchestrator reads `state.json` on startup
- Steps with `status: "done"` are skipped; their `output` is fed to downstream steps
- Steps with `status: "failed"` or `"running"` (stale) are re-executed from that point
- A4 and A5 share the same dependency (A3) and transition independently in parallel
- A new `runId` is generated only for fresh runs; resumed runs keep the original `runId`

### Error Field in Failed Steps

When a step fails, `output` contains:

```json
{
  "error": "error message string",
  "failedAt": "ISO8601",
  "retryCount": 0
}
```
