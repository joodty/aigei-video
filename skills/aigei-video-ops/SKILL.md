---
name: aigei-video-ops
description: 爱给营销视频的历史查重、模板和选题管理、按平台与 D1/D3/D7 复盘、周报、安排下一批制作及改版对照。按需要衔接 aigei-video 制片。单独上线和加权交给 aigei-publish。
---

# 爱给选题与复盘

以包含 skills、scripts 和 library 的仓库为工作根目录。按用户要求停在分析、草案、排产或制片的相应阶段。排产只写本地计划。正式制作、投放和对外发送按各自授权执行。

首次接手先用 `node skills/aigei-video-ops/ops.mjs demo` 演练，全部为虚构数据。没有独立的本机报表服务时可用 build、topics 和 serve 浏览片库与选题。真实复盘与排产需要对接报表，演练数据不能用作投放依据。

## 查数据与复盘

在项目根目录用 PowerShell。以下命令按需使用。

```powershell
$ops = 'skills/aigei-video-ops/ops.mjs'
node $ops sync
node $ops review all D3
node $ops brief   # 输出当前范围的全平台复盘草稿，包含五条候选建议
node $ops review douyin D7
node $ops topics
node $ops suggest all D3 5
```

- sync 只读本机 8768 的现有报表，默认从 2026-12-14 至最近采集时间，排除内部测试。可给起点与不含在内的终点，如 sync 2026-12-14 2026-12-21。会更新当前工作台快照。只要看现有记录就用 review。数据来源不可用时标明上次快照日期，不触发补采。需要本地页面时用 127.0.0.1:8779/library/ops.html，未运行则用 serve。重建离线快照用 build。
- 复盘按报表主分类与素材 ID 对齐。平台代号见 library/data/ops-report.json 的 platforms。current 为累计，D1、D3、D7 按通过后的北京时间自然日。站内预览、下载不按平台拆分。未到期、缺采、无读数和读数为零分开。互动不等于播放。平台能力不一致时分别列出，缺播放量不推算。覆盖缺口、样本量、独立素材数和发布者集中度影响决策。
- 日常看新增、异常和待观察。周报用相同自然周范围，统计制作、上线登记、站外通过链接与不同素材数、各平台同阶段读数和均值、可复核的作品、改版结果与下一批计划。用制片日期与真实上线时间各自统计，只有创建时间时标注缺失。未提供回站或转化归因时单列未知。用 work/ops-*/plan.json 的 sourceItem 和新片 item 对照，排除技术返工。一次只验证一个改变，把推测与证据分开。
- suggest 给出不落盘的候选，先考虑有读数支撑的可比原片，再覆盖不同形式。少样本只能试验。D7 建议参考同平台其他组，不直接凭排名放量。需要结合内容和用户目标复核数量与选题，候选不足说明缺口，再补符合场景的新题。

## 选题与派工

- 查看 library/data/topics.json 及 library/data/catalog.js。按片名、场景、推广对象、操作和镜头等核对重复。文件哈希无法判断语义相似。原片对照填 source 制片编号并写明变量。scene 或 product 历史补录只在 library/data/topic-history.json。模板指南沿用制片 Skill，试拍和历史参考不自动转常规。
- 网页支持新增、修改、暂停。命令行用 node $ops topic <单条JSON路径>，字段沿用已有选题。新增时省略 id，修改必须用原 id 并提供完整选题。选题只能从已收录形式中选。
- 预览示例为 node $ops preview all D3 "保留画面，只改第一句" T-001。仅在用户要求排产或实际生产时把 preview 换成 plan，末尾可列多个候选编号。每题一片，不额外凑数。计划保留生成时的读数与观察阶段。可重读 work/ops-*/plan.json，不重复派同一任务。
- 准备制作时用 node $ops prepare ops-批次号。只生成待填写的 batch.json 与 story.json，专用 APP、游戏前后对比、配乐及漫剧生成 brief.json。检查是否已存在作业，保留原有修改。按片号、目录、任务说明和指南交给 [制片 Skill](../aigei-video/SKILL.md)，复用授权、盲审、首条放行、验收与交付。交付沿用计划 delivery.id。新版营销实验另立选题，技术返工沿用原片版本关系。
- 看板直接读取当前片库和任务目录。广告投放核验后用 sync 取新数据。发布需要单独授权和内部工具，公开仓库仅负责本地交付。
