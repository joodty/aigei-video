# 批量制片与断点续作

同一版式优先集中生产。若是 02 搜索词讲故事的本地审片实验，按 [series.md](series.md) 用短文案展开分镜、凭证和抽样记录。普通批次按下文操作。要求不走 hosts 时只用已留证的本地素材与实搜页，缺词换词，切勿回退到在线抓取或改系统配置。

在项目根目录运行。DeepSeek 用现成命令，只写本批配置、素材凭证和复核记录。没有需要的镜头能力时，回报片号、输入和命令，由 Codex 维护公共脚本。禁止为每批复制或改写 render、mix、capture、package、质检工具。工作目录和派工权限按本次任务确定。

## 建清单，按版式先做一条

```powershell
$b = 'skills/aigei-video/batch.mjs'
$f = 'work/sound-week1/batch.json'
node $b init $f 03=5 04=5
```

用新的英文批次目录，命名可含数字、短横线和下划线。示例会写出两组共十份待填 story.json 和一个清单，不覆盖已有文件。01 至 09 对应[创意备选表](creative-backlog.md)的编号，是否制作仍按启用状态或本次明确指定。编号决定分组和创意名，拍法由材料与分镜配置实现。共用一个竖屏排版引擎，不保证复刻旧批次的特效。

[内容教程](content-tutorial.md)手填清单。每片在 jobs 和 story 中都使用 content-tutorial，依次写 hook、step、source、apply、result、cta。init 的数字编号只适用于九种创意。

也可以手填清单接入已有 [story.json](story.md)。清单中的 story 路径从项目根开始。一个片号一个目录。下面的两条属于同一版式。

```json
{
  "jobs": [
    {"id":"sound-week1-03-01","template":"creative-03","layout":"door","story":"work/sound-week1/03-01/story.json","at":[5.4,16]},
    {"id":"sound-week1-03-02","template":"creative-03","layout":"door","story":"work/sound-week1/03-02/story.json"}
  ],
  "pages": [{"keyword":"钥匙开锁","kind":"cc_sound"}],
  "sessions": []
}
```

- 按 template 和 layout 分组，未填 layout 采用 default。同组第一条固定为首条，首条缺料不跳号。作业中写明 id 和 template 能在 story 缺失时隔离错误。at 为需额外检查的秒点。
- 先完成各组首条。创意组按 hook、step、result、cta 填场景问题、做法、连续效果、创作邀请。中间两段允许多镜头。产品名放 delivery.product，例如“音效”，片头自带爱给网。口播写 text，画面短句写 line。无旁白时删除该段 voice 和 text，给 seconds。结果段安排不被旁白盖住的真实试听。按所用模板把 sounds、show、events 和实际资产填完整，去掉未用占位资产。字体、素材、旁白、证据路径相对 story.json。
- 旧 3D 和 MCP 的五种 story 模板保留原镜头顺序。独立 APP 录屏、配乐三曲、旧漫剧和其他专用生成器仍走各自工具，不把历史脚本直接当作本命令参数。可共用采集、额度信号与交付复核。
- 只在明确试用新拍法时用创意编号。普通批次先确认拍法已启用。新模板首条还需负责人确认。不要通过调整清单顺序、删记录或换版式名绕过复核。

## 查素材和留画面

先查 materials.mjs find 和 verify。真实搜索画面按需填 pages。运行以下两条之一。

```powershell
node $b offline $f
node $b pages $f
```

offline 仅使用缓存和显式指定的历史记录。pages 未命中才打开制片 Chrome 9223。一次复用同一标签，最后关闭。每个关键词同时存整页图、搜索地址、时间和卡片坐标。失败先做其他词，重跑时保留成功项。离线未命中也会返回非零退出码。

- kind 支持 cc_sound、sound、music。首次没选定时只写 keyword 和 kind。查看同批 batch.batch/pages.json 的 cards，选好后在原清单该查询加 target，传完整的条目 URL，再跑 offline。同词可列多个目标。错目标不替代，截图变化或结果过期时按需在该词写 refresh 为 true，跑 pages 后移除。复用前看日期、页面、条目和授权是否适用于本次。旧截图不代表当前库存或许可。
- 历史整页截图可以用 source 指向项目 work 下原有的 JSON，它应包含 keyword、url、finalUrl、cleanShot、cleanShotSha256、cleanWidth、cleanHeight、cards 和 rect。来源和缓存均校验画面与目标。缺少证据、位置不对、包含个人信息时不得入片。缓存位于 work/page-cache-v2，不上传。
- 选中后 localCandidates 给出按 URL 命中、原件及证明已核对的历史音频。仍须按本片用途核验。image 是根目录相对路径，使用时转成作业相对路径或复制到本片。将 view 的 crop、scrollTo、click 三个字段与 key 放在 **同一个 show 元素**，镜头会先看整屏再下移到目标。用实际截图在手机尺寸核对搜索词和选中项。要演示点进详情，下一镜接真实详情页。

## 配音、核验、生成

1. 填好 delivery 以及镜头内容。先做独立文案盲审、预估时长，已确认后按需执行 `node $b voice $f`。只有 voice 会调用豆包，按句缓存。未放行的版式仅配首条。将各片 voiced.json 核对后合入该片 story.json，补齐语音许可与凭证。若已有匹配录音可跳过。生图仍使用 cli.mjs 的 image 命令。
2. 按 [story 说明](story.md)执行 `node skills/aigei-video/story.mjs prepare work/sound-week1/03-01/story.json` 生成素材草案。按[授权要求](rights.md)逐项核实并保存 rights.json，填写声明的 review.md，记录真实完成范围及待复核项。草案不代表通过。
3. 运行清单。plan 只校验当前可以制作的输入，run 生成每种版式的首片、混音、封面、视频、交付单、质检报告和抽样。缺料的片号单独报错。默认串行，空闲时用 --conc=2，最多 3。运行结束有 hold 表示仍待首条放行。

```powershell
node $b plan $f
node $b run $f --conc=2
node $b status $f
```

4. 按[逐条复核](delivery.md#成片切片与自检)真实静音看画面、开声听、检查封面、版权、字幕、节奏和关键动作。填本版 observations.json 的逐段观察、复核者和结论。听不到就写待听审，不能用波形、脚本或他人旧结论代签。经理核对后，按打印的片号和完整视频 SHA-256 执行放行。先完善后续各片配置、配音与核验，再继续 run。没有人会因为执行 run 自动获得登记、发布、充值或开启余额权限。

```powershell
$sha = Read-Host '输入已复核的首条完整 SHA256'
node $b approve $f sound-week1-03-01 $sha
node $b run $f --conc=2
```

5. 已有产物用 plan 对账。变化的分镜、原件、授权、凭证或渲染实现会使对应片号重做，首条变化会重新锁住同组。只增补 at、缺技术报告或抽样时复用成片；抽样损坏会把旧记录另存并等待重审。脚本快照、成片路径、哈希、用时和失败原因放清单旁的同名 .batch 目录。status 是上次记录，plan 会查实际文件。不同批次用各自的目录。确认每条实际通过后，另用 deliver.mjs --check --reviewed 及正式交付流程。

## 经理监控与恢复

派工后把本次 DSH 返回的 sessionId、requestId、afterSeq 三个字段按任务填入清单 sessions 数组。在独立终端启动 `node $b watch $f`，与制片并行。它使用本机已安装的只读桥接客户端，约 30 秒轮询一次。运行中超时继续等，拿到终止事件才结束。只读本批回执，不写对话内容，不自动派新任务。跨机器可在受信任的本机配置 AIGEI_DSH_CLIENT 和 DSH_BRIDGE_CONNECTION_FILE 指向本机客户端和连接文件，不把凭据写进作业清单。

无法启动 watch 时，经理用 dsh_wait 跟进同一 requestId，把精简的终止回执 JSON 从标准输入传给 `node $b signal $f`，或追加 work 下的回执文件。保留 status 和 terminalEvents 中的 reason.error.message，去除个人信息和链接。普通运行中超时不判失败。

额度不足、429、配音故障或派工异常会写 pause.json，退出码 30。已运行的渲染允许完成，后面不再取新片。独立于该清单的进程不会被强杀。监控命令需要经理接收退出结果，立即告知负责人影响、已完成片号与平台提示的恢复时间。它不查询剩余额度，也不自动充值。确认服务恢复后更换 sessions 为新回执，运行 `node $b resume $f` 解除暂停并继续本地渲染。缺配音或截图时再单独运行 voice 或 pages，保留原批次目录与已通过成果。
