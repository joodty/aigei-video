# 爱给网短视频制片工具

**接手项目请先读 [交接指南](HANDOFF.md)。** 里面有从零试跑、首条样片、改稿经验、批量生产和复盘的步骤，以及需要向原团队单独申请的资料。

把「遇到什么问题、在哪里找、用了有什么变化」拍成一条短视频。包含制片 Skill、批量脚本、素材核验、自动质检和本地看片库。可以只用 Node.js 运行脚本，也可以把 [aigei-video](skills/aigei-video/SKILL.md) 交给 Codex 或 DeepSeek 使用。

**第一次试跑可以不配任何 API Key。** 先按下面的命令检查环境和样例。需要新配音或新画面时，再开通对应服务。

### [12 套可复用场景母版](scenes/README.md)

![场景总览，按目录名排列](scenes/overview.jpg)

7 套可换模场景，5 套独立动作场景。运行初始化命令即可在本机生成并核对 14 个示例 GLB。也可以仅运行 `node scripts/install-scenes.mjs wheatfield` 安装麦田。无需 API Key，试渲染需要 Chrome 和 WebGL 2。

## 1. 我需要哪些 API Key？

| 要做的事 | 配置项 | 去哪里申请、什么时候会用 |
|---|---|---|
| 自动合成中文旁白 | `DOUBAO_API_KEY` | [火山引擎豆包语音控制台指南](https://docs.volcengine.com/docs/doubao-voice/quick-start-new-console?lang=zh) · [语音合成接口](https://docs.volcengine.com/docs/doubao-voice/audio-generation-http?lang=zh)。开通语音合成，在「API Key 管理」创建密钥。使用语音服务的 Key，脚本通过 X-Api-Key 发送。默认音色 Tina 老师。 |
| 生成四格分镜、请求生成 GIF | `OPENAI_API_KEY` | [OpenAI 项目密钥](https://platform.openai.com/api-keys) · [API 开通与计费](https://developers.openai.com/api/docs/quickstart)。使用图像生成接口，需确认项目模型权限和 API 余额。 |
| 本地素材检索、镜头结构检查、剪辑已备齐的素材、切片质检、看片库 | 无 | 可在本地完成。完整制片仍需准备媒体文件、字体、配音、素材授权和审片记录。 |
| 录制 APP、浏览器实搜、渲染已有 3D 母版 | 无生成服务密钥 | 各自需要设备、Chrome 或母版工程。站点访问和账号权限另计。 |
| 使用 DeepSeek 或 Codex 派工 | 脚本无需对应模型 Key | 智能体客户端独立登录与计费。本仓库不包含模型账号、派工服务或生产发布权限。 |

**哪些命令可能花钱？** 漫剧 `cli.mjs run/batch` 和三曲对比 `music40.mjs` 会调用豆包，预览也要先确认是否合成新口播。漫剧使用 `imagePrompt` 或运行 `cli.mjs image` 会请求 OpenAI。已有主图可省略 `imagePrompt`，改填 `heroPath`。通用剧本与 3D 工具只有显式运行 `voice` 才合成配音。GIF 默认读取已有文件，生成选项见[动图指南](skills/aigei-video/references/gif-scene.md)。

## 2. 在 Windows 上第一次运行

安装 Node.js 24 或更高版本、Git 和 FFmpeg。已在 Windows 下使用 FFmpeg 7.1 验证。文字体检依赖 Windows PowerShell 与系统 OCR。以下命令在 PowerShell 中运行。

```powershell
git clone https://github.com/joodty/aigei-video.git
Set-Location aigei-video
npm.cmd --prefix skills/aigei-video ci
node scripts/setup.mjs
npm.cmd --prefix skills/aigei-video test
node --test skills/aigei-video-ops/ops.test.mjs
node skills/aigei-video-ops/ops.mjs demo
node skills/aigei-video/materials.mjs stats
```

仓库可公开克隆，首次试跑无需 GitHub 账号。初始化会创建本机的工作目录、空看片库和[稻草人结构示例](examples/model-application/story.json)，再次运行保留已有数据。用浏览器打开 `library/index.html`。首次运行素材数为 0 属于正常情况。

### 配置密钥和工具路径

在仓库根目录运行以下命令，仅首次复制配置。在本地编辑 `skills/aigei-video/.env`，不需要的项目留空。也可直接设置进程环境变量。

```powershell
if (!(Test-Path skills/aigei-video/.env)) {
  Copy-Item skills/aigei-video/.env.example skills/aigei-video/.env
}
```

```dotenv
DOUBAO_API_KEY=
DOUBAO_MODEL_ID=doubao-seed-tts-3.0
OPENAI_API_KEY=
OPENAI_IMAGE_MODEL=
AIGEI_FFMPEG=
```

- 同名进程环境变量优先。本机旧入口 `skills/aigei-manju/.env` 仅在主配置文件不存在时读取。旧安装还支持当前 Windows 用户保管的 OpenAI 加密凭据。不要把真实密钥写进任务文件、聊天、日志或 Git。泄露后立即撤销并换新。
- `DOUBAO_MODEL_ID` 与 `OPENAI_IMAGE_MODEL` 是模型标识。生图脚本保留原项目默认值，不保证每个账号都有该模型或支持相同尺寸、GIF 参数。先核对项目权限和输出格式，无法调用时用本地素材。
- FFmpeg 按 `AIGEI_FFMPEG` → 项目内 `work/video-tools/ffmpeg-7.1/ffmpeg.exe` → 旧配置 `FFMPEG_PATH` → 系统 PATH 查找。建议明确填可执行文件绝对路径，避免误用其他软件附带的旧版。
- [完整配置模板](skills/aigei-video/.env.example)还可指定 Chrome、专用调试端口、字体、ADB 和安卓设备。只有录 APP 时才需要安卓环境，准备好 720×1280 模拟器、爱给 APP 和 Fcitx 输入法。涉及个人登录请本人操作。

## 3. 没有 Key，怎样免费试做？

| 用途 | 可选工具 | 实际用法 |
|---|---|---|
| 快速听中文台词 | [edge-tts](https://github.com/rany2/edge-tts) | 第三方命令行工具，调用 Edge 在线语音，无需自己申请语音 API Key。适合内部试听，文本会发送到在线服务，勿输入机密。 |
| 离线合成 | [sherpa-onnx](https://k2-fsa.github.io/sherpa/onnx/tts/index.html) 和 [预训练模型](https://k2-fsa.github.io/sherpa/onnx/tts/pretrained_models/index.html) | 下载中文语音模型后在本地合成。每个模型、音色和训练数据的许可需单独核实。 |
| 自己录旁白 | [Audacity](https://www.audacityteam.org/download/) | 用自己的声音或已获授权的配音录制 WAV，按句导出。无需上传台词。[软件使用说明](https://manual.audacityteam.org/man/faq_about_audacity.html) |
| 自制插图、分镜 | [Krita](https://krita.org/en/download/) | 自绘并导出 PNG，或准备已有许可的 GIF。[Krita 许可](https://krita.org/en/about/license/) |
| 想试云端声音 | [Azure 免费服务](https://azure.microsoft.com/en-gb/pricing/free-services/) | 有限额的试用方式，需要另开 Azure 资源。微软对预置神经音色的商业输出权另有付费层要求，见[产品条款](https://www.microsoft.com/licensing/terms/productoffering/MicrosoftAzure/EAEAS)。 |

### 用 Edge 先听一句

安装 Python 后，在仓库根目录用独立环境试听。先从列表里选择当前可用的中文音色。

```powershell
py -m venv work/edge-preview
& .\work\edge-preview\Scripts\python.exe -m pip install edge-tts
& .\work\edge-preview\Scripts\edge-tts.exe --list-voices | Select-String zh-CN
& .\work\edge-preview\Scripts\edge-tts.exe --voice zh-CN-XiaoxiaoNeural --text "麦田里缺个稻草人，去哪儿找合适的模型？" --write-media work/preview.mp3
```

**这些替代工具需要单独运行。** Edge 试听不会替代正式的 Tina 配音。免费试听不代表获得商用、下载分发或二次剪辑许可。无法确认许可时不要用在广告里。正式项目按[素材授权核验](skills/aigei-video/references/rights.md)处理。

已有获准使用的配音时，可走 [story.mjs](skills/aigei-video/references/story.md)。在 `story.json` 的 `assets` 中为每句填入实际文件、台词、来源、许可和凭证，镜头的 `voice` 指向该素材键，`text` 与台词一致。在 `delivery.voice` 写实际配音来源，例如「本人录制」，以免交付单沿用默认的 Tina 标签。跳过 `voice`，先运行 `prepare` 再核对 `rights-draft.json`，按实际范围准备 `rights.json`。不要伪造签字。漫剧和三曲专用生成器仍使用豆包。

## 4. 做第一条 3D 项目应用广告

```powershell
$tool = 'skills/aigei-video/model3d.mjs'
$sample = 'work/examples/model-application/story.json'
node $tool audit $sample
node $tool init $sample work/my-batch/my-01
```

这两条命令不产生 API 费用。样例用于验证「问题 → 实搜 → 一次应用 → 模型库收尾」的顺序。仓库提供母版源码和模型生成器，广告中的搜索录屏、配音、底乐、字体与授权记录需要自行准备。先将示例复制到自己的批次，按文件实际位置准备素材并调整帧范围，在初始化新作业前确认样片配置。填写作业后按[批量工具说明](skills/aigei-video/references/model-tools.md)运行。旧批次路径仅是本机参考，不能直接在新电脑上渲染。

## 5. 按任务选入口

| 任务 | 指南 |
|---|---|
| 选题与复盘 | [运营 Skill](skills/aigei-video-ops/SKILL.md) · [选题工作台](library/ops.html)（初始化后在本机打开） |
| 创意、改稿和跨品牌策划 | [导演 Skill](skills/ad-director/SKILL.md) · [创意库](creative-library/README.md) · [爱给网品牌资料](brands/aigei.md) |
| 内容教程、连续制作与断点续作 | [内容教程](skills/aigei-video/references/content-tutorial.md) · [批量工具](skills/aigei-video/references/batch.md) · [短配置试验](skills/aigei-video/references/series.md) |
| 文案、盲审、时长和派工 | [主 Skill](skills/aigei-video/SKILL.md) · [历史文案](skills/aigei-video/references/copy-examples.md) |
| 手机录制和场景画面 | [APP](skills/aigei-video/references/app-record.md) · [GIF](skills/aigei-video/references/gif-scene.md) |
| 声音与配乐 | [游戏](skills/aigei-video/scenes/game.md) · [AI 漫剧](skills/aigei-video/references/manju25.md) · [三曲对比](skills/aigei-video/references/music40.md) |
| 3D 与 MCP | [模型创意](skills/aigei-video/references/model3d.md) · [MCP](skills/aigei-video/references/mcp.md) |
| 检查与交付 | [素材库和自动质检](skills/aigei-video/references/quality-materials.md) · [逐条自检与看片库](skills/aigei-video/references/delivery.md) |

要交给智能体，先让它读取仓库中的主 Skill，并从项目根目录运行命令。保留整个目录结构。历史 `aigei-manju` 入口转到同一套实现。工作区里的 `work/`、`assets/`、`out/`、看片记录和私有发布工具均留在本地。换电脑时需要另外迁移有权使用的素材和对应授权记录。
