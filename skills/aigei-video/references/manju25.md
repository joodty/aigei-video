# AI 漫剧（音效与配乐）

## 适用场景
- 批量制作 9:16 竖屏 25 秒（720×1280, 30fps）AI 漫剧音效/配乐干货推广短视频；
- 直接交付 **MP4 成片 + `import.csv / import.json` 导入清单**，不经过老在线剪辑器；
- 配音唯一锁定 **字节豆包 TTS 3.0**（无兜底，余额不足或 API 报错立即 fail-fast 退出）。

## 核心硬规则（违反即拦截）
1. **前 3 秒品牌三重露出**：第 1 段（0–3s，90 帧内）口播与字幕**必须包含「爱给网」**，且整段口播完整落在 3.0 秒内；左上角亮绿「爱给网」胶囊由模板硬编码常驻。
2. **素材零幻觉**：禁止编造任何素材名或作者；`job.json` 中的 `clips[].assetId` **只能**引用 `cli.mjs capture` 生成的 `capture.json` 中的真实条目。
3. **推广文案规范**：`copy` 必须包含 `#爱给集萃`。
4. **统一配音**。后续 AI 漫剧只用豆包 Tina 老师 3.0 极简版，暂停男声和其他音色轮换，直到用户另行指定。
   - 单条、批量和独立制片脚本统一调用 `lib/tts-doubao.mjs` 的 `manjuVoice(segment)`。音高 -1，开场语速 1.31，其余口播 1.28。
   - 固定提示词「用干练自信的短视频推荐语气，吐字清晰，语速略快，重读动作，催人马上去试。」仅用作表达指令，不能读出或写入字幕。

## 4 段式文案字数参考（以实际合成时长为准，超时请精简台词）
- **第 1 段（0–3s，≤ 2.8s）**　12～14 字，例如 `赛博漫剧没配音？上爱给网找！`
- **第 2 段（3–11s，≤ 7.8s）**　22～32 字，例如 `在爱给网搜警笛音效和赛博朋克配乐，分类全还能直接下载`
- **第 3 段（11–21s，前后各留 2.2s 纯实听，口播窗口 ≤ 5.6s）**　16～22 字，例如 `加上警笛和赛博电音，漫剧电影感瞬间拉满`
- **第 4 段（21–25s，≤ 3.8s）**　14～18 字，例如 `做漫剧缺音效配乐，搜爱给网收藏备用！`

## 标准执行步骤

### Step 1：通过 OpenAI 图片 API 制作四格分镜，并准备检索词 `queries.json`
- 新制片任务一律使用 `gpt-image-2.6-sunburst`，调用本 Skill 的 Images API 流程。不要调用内置生图工具，失败时停止并报告错误。优先读取环境变量 `OPENAI_API_KEY`，本机也支持当前 Windows 用户的加密文件 `%LOCALAPPDATA%\aigei-manju\openai.dpapi`。不要在任务、提示词或日志中写入密钥。
- 在 job 的 `imagePrompt` 中按左上、右上、左下、右下写出环境、关键声源、人物反应、全景收束。每次请求一张 1440×2560 PNG，自动裁出 4 张 720×1280 分镜。相同工作目录、同提示词及参数复用原图。仅在复用现有成图的旧任务中保留原有 `heroPath` 且不提供 `imagePrompt`。
- 需要先看图或对接独立批次渲染时，将同一段场景描述保存为 UTF-8 文本，执行下面的命令。用返回的 `artifacts.panelPaths` 顺序取图，第四张默认作封面。检查分格边缘及角色一致性，避免把四格总图直接用作竖屏封面。
```powershell
node skills/aigei-video/cli.mjs image --prompt work/<jobId>/prompt.txt --work work/<jobId>
```
- 编写 `work/<jobId>/queries.json`（通常 2 组：1 组 `sound` 音效 + 1 组 `music` 配乐）：
```json
[
  { "kind": "sound", "query": "警笛", "heading": "搜警笛音效", "limit": 2 },
  { "kind": "music", "query": "赛博朋克", "heading": "搜赛博配乐", "limit": 2 }
]
```

### Step 2  [真实采集](capture.md)

### Step 3：从 `capture.json` 挑选真实 `assetId` 并编写 `job.json`
```json
{
  "schemaVersion": "1.0",
  "jobId": "cyber-chase-001",
  "templateType": "ai_manju",
  "sceneTitle": "赛博雨巷追逃",
  "title": "做AI漫剧《赛博雨巷追逃》没配音？上爱给网直接找音效配乐",
  "copy": "做AI漫剧《赛博雨巷追逃》缺氛围音效和赛博配乐？上爱给网直接搜，分类全还能直接下载，电影感瞬间拉满！#AI漫剧 #音效素材 #爱给集萃",
  "tags": ["AI漫剧", "赛博朋克", "音效素材", "配乐", "爱给网", "爱给集萃"],
  "imagePrompt": "霓虹雨巷，冷蓝和玫红。1 雨落路面水花。2 警灯映在积水里。3 黄雨衣银短发女信使回头，神情紧张。4 同一个女信使抱着包裹奔跑，巷口灯光逼近。",
  "capturePath": "work/cyber-chase-001/capture.json",
  "clips": [
    { "assetId": "sound_0_0", "label": "警笛音效", "role": "ambience", "startFrame": 330 },
    { "assetId": "music_1_0", "label": "赛博配乐", "role": "music", "startFrame": 395 }
  ],
  "voiceLines": [
    { "segment": 1, "text": "漫剧缺音效？上爱给网找！", "subtitles": ["漫剧缺音效？", "上爱给网找！"] },
    { "segment": 2, "text": "在爱给网搜警笛音效和赛博配乐，分类全还能直接下载", "subtitles": ["在爱给网搜警笛音效", "和赛博配乐", "分类全还能直接下载"] },
    { "segment": 3, "text": "加上警笛和赛博电音，漫剧电影感瞬间拉满", "subtitles": ["加上警笛和赛博电音", "漫剧电影感瞬间拉满"] },
    { "segment": 4, "text": "做漫剧缺音效，搜爱给网，收藏备用！", "subtitles": ["做漫剧缺音效", "搜爱给网", "收藏备用！"] }
  ]
}
```

新任务只填写台词、分段和字幕。正式制片忽略旧任务与旧环境中的音色、音高、语速及语气设置。

### Step 4：执行单条合成或批量合成
```powershell
# 单条合成
node skills/aigei-video/cli.mjs run --job work/<jobId>/job.json --work work --out work/<jobId>/render

# 批量合成（每行一个 job.json 路径，全成功输出 import.csv / import.json）
node skills/aigei-video/cli.mjs batch --jobs work/batch-01/jobs.ndjson --work work --out work/batch-01/render --batchId batch-01 --format csv
```

按[交付规范](delivery.md)登记。制作脚本输出的导入清单仅供核对。

## 退出码约定
- `0`：成功（MP4 + 清单通过全部质检）
- `10`：入参、环境变量缺失或 Chrome 不可连
- `20`：免费商用核验未通过、爱给网采集失败或试听音频不可解码
- `21`：OpenAI 生图或裁切失败，检查错误码及请求状态后再决定是否重跑
- `30`：豆包 TTS 余额不足/欠费（立即停批）
- `31`：豆包 TTS 其他错误（立即停批）
- `40`：某段口播超时（读取 stdout JSON 的 `detail.segment` / `overMs`，精简该段文案后重跑，其余句子自动命中缓存）
- `50`：渲染或 FFmpeg 编码失败
- `60`：前 3 秒品牌露出、`#爱给集萃` 或成片规格质检失败
