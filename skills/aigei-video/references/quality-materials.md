# 通用自动质检与统一素材库

从项目根目录执行。PC、APP、漫剧、配乐、MCP、游戏和 3D 视频都走相同入口。只做本地检查和查找，不发布。

## 开工先找可复用的素材

```powershell
node skills/aigei-video/materials.mjs stats
node skills/aigei-video/materials.mjs find 手冲咖啡 --kind=音效 --limit=5
node skills/aigei-video/materials.mjs find 雨 --kind=配乐
node skills/aigei-video/materials.mjs find --kind=动图
node skills/aigei-video/materials.mjs verify ad15218d584ab7ea
```

用 find 当前返回的 hash 替换示例值。关键词按空格拆分，优先匹配素材标题，其次匹配场景和标签。类型可选音效、配乐、音频、图片、视频、动图、模型。分类用于找候选，选中前要看、听实际内容。找不到先去掉类型或缩短关键词。references 是索引中出现次数，包含旧版和修订版。

1. verify 重算文件、交付清单、权利清单和对应证据哈希。查看每个来源的 file、url、evidence、scope、projectScope、checkedAt、attribution 和 credit。路径相对项目根目录。只采用 integrity 一致、非 pending、与本次实际用途匹配的那份，禁止将不同来源的权利拼在一起。无完整来源时退出码 2。
2. 待核 GIF 只能当候选，检查生成记录和原始输出。核实品牌、人物、平台要求与用途。即使素材有旧凭证，仍要按[授权核验](rights.md)核对当前主体、渠道、转发和投放。变更范围、文件或署名要求后重新核实。原先仅限内部试片的记录不能直接外发。
3. 复用时引用该文件，在**新作业**中按新清单所在目录重新计算相对路径，保留对应的来源、许可和证据，填写本次 scope，执行 check-sources.mjs。不得自动复制通过标记。证据失效另找合规候选，原文件保留。
4. APP 先确认当前页面确实能找到、播放或操作，再确定文案和配音。库中存在音频不代表 APP 当前搜索可见。用真实录屏演示，避免重复追找旧标题。

## 首片与批量检查

每个新模板或共用时序改动先渲染 1 条完整的代表片，先查告警、看切片、实际听声音。发现模板级问题先修，再扩批。各条仍须独立自检。无法听音就明确留给能听的复核者。检查用最终成片对应的真实交付单。

```powershell
node skills/aigei-video/quality.mjs work/<任务>/delivery.json
node skills/aigei-video/deliver.mjs --review work/<任务>/delivery.json
```

第一条可单独快速排查，支持多个交付单。第二条会自动做同一检查并切片，正常制片只需第二条。story 作业用实际的 delivery-render-*.json 路径。输出在交付单旁 self-review/<编号>/<成片哈希前16位>/quality.json，同一版本完成检测后可复用。技术失败退出非零。issues 是待判断的风险点，有提示时命令仍可成功，不能按退出码自动签发。

- 全片解码检查分辨率、编码、帧率、音轨、时长与成片哈希。音量用 FFmpeg 平均电平与峰值，单位 dBFS。连续约 2 秒低于 −50 dB、平均低于 −32 或高于 −12 dB、峰值达到 −0.1 dB 时提示复听。前后对照刻意静音可以保留，核实后说明意图。搜索切到试听时特别检查是否意外断声。
- 约 98% 画面接近黑色，持续至少 0.35 秒时提示检查。暗场转场由制片者判断。
- Windows OCR 每秒抽一帧，在 450×800 画面查文字疑似贴边。坐标为抽样图像素，时间为近似秒数。未识别、短暂闪字、框内截字、遮挡和字幕语义仍要目检。OCR 失败会提示补看。
- 核实告警可用 deliver.mjs --review --at=时间点 补切，按[交付与质检](delivery.md)在观察文件记录问题、判断、处理。需要修订的片子重新输出并复检。禁用程序代写通过结论。

## 入库与维护

通过 deliver.mjs --reviewed 正常登记时会尝试更新本地素材索引。试跑和 --check 不登记。需要单独入库或补建时使用以下命令，允许一次传多份清单。

```powershell
node skills/aigei-video/materials.mjs add work/<任务>/delivery.json
node skills/aigei-video/materials.mjs add work/<任务>/sources.json
node skills/aigei-video/materials.mjs add work/<任务>/gif-scene-编号/scene.json
```

交付单或 sources.json 必须包含 files 数组，文件旁放 rights.json 并说明 scope。只收录项目 work 目录内有有效记录、可复用的素材类型。排除旁白、账号录屏、界面截图等。动图的 scene.json 仅以待核候选收录，正式凭证另走交付单。查到失效记录时先核对原因，补齐后用原清单重新 add。

索引存放于 assets/video-materials，每个来源一份记录，按 SHA-256 合并查询，原素材和证据仍在原目录，清理工作目录会影响复用。重复添加同一清单只更新它自己的记录。素材库与看片库分开，入素材库不代表成片验收或获准发布。
