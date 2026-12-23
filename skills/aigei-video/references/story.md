# 3D、MCP 与创意分镜制作

多条生产优先用[批次清单](batch.md)管理首条放行、重试和复核。本页的单片命令用于准备输入和调试。creative-01 到 creative-09 采用 hook、step、result、cta 顺序。step 和 result 可连续多镜，shot.show 可直接使用整页缓存给出的视口、滚动和点击位置。

用项目根目录 作工作目录。统一入口 `node skills/aigei-video/story.mjs`。每片独立文件夹，一份 story.json。脚本只读本片声明的输入，不推断作品编号和主题，不调用旧批次程序。依赖 Node、FFmpeg、canvas（缺失时在 skills/aigei-video 内 npm ci）。所有阶段都支持在命令后追加任意数量的任务路径。

复用者使用已获许可的外部录音时，填实际的 delivery.voice 并跳过语音合成。爱给项目仍默认使用 Tina 老师，不自动更换配音。

## 先分配看和听的时间

按[主流程时长要求](../SKILL.md)选择节奏。下面是约 30 秒的起稿示例，可按实测配音和动作调整，勿照搬旧例的长时间轴。

- 3D 找模型可给 3 秒提问、4 秒库规模与种类、4 秒搜索、3 秒选中、2 秒打开预览、5 秒转动、5 秒放大、4 秒结论。教程和应用围绕一个难点，只保留能回答问题的操作。
- MCP 可给 3 秒痛点、3 秒接入、5 秒完整指令、3 秒素材、12 秒前后试听、4 秒收尾。接入过渡与指令要连贯，示范中至少留足 8 秒有声纯试听。

先跑 check 看总秒数，再调台词或镜头。长版只在额外展示确有必要时采用，不能为适配旧例随意标成精品。

## 选一个最接近的配置起步

新环境可用 work/examples/model-application/story.json 做结构检查。下表历史样例仅存在于原制片电脑，实际路径为 `work/story-examples/<目录>/story.json`。目录只是示范，可以自行取名。每一类按表中顺序组织 shots。3D 相邻同类镜头可重复，MCP 每个阶段一个镜头，可用 show 细分。

| template | 已验证样例目录 | role 顺序 |
|---|---|---|
| content-tutorial | [内容教程](content-tutorial.md) | hook → step → source → apply → result → cta |
| model-find | violin、robot-dog | hook → library → search → select → preview → turn → detail → cta |
| model-tutorial | town | hook → source → step → result → cta |
| model-application | 稻草人模型库收尾版（见下文） | before → source → apply → after → cta × 3 |
| mcp-game | bloom、beat | hook → connect → prompt → selection → demo → cta |
| mcp-manju | rain、lighthouse | hook → connect → prompt → selection → demo → cta |

新片把选中的 story.json 复制到新建的 work/<批次>/<新编号>/，与样例保持相同深度。不要复制旧授权结论、旧清单或成片。改 delivery 的 id、片名、批次、题材、检索词、发布文案和实际范围，按[选材规范](rights.md)留存本次使用依据并写 review.md。不要改 .mjs。只做同一素材的离线回归时，可在相同深度的独立目录中复制原 story.json、review.md、rights.json、frames-*.json，限相同范围和同一组输入。换素材、主体或用途时必须重新核对。

### 3D 项目应用如何安排四段

按 [3D C 项目应用](model3d.md)派工、写稿和验收。本机参考 `work/model-ads-1217/manager-review/scarecrow-library/story.json` 和同目录的 `cut.cjs`。按新片所在目录解析并更新素材相对路径，不照搬旧审批。只有 `before` 展示未加模型的项目。`source` 实搜，`apply` 与 `after` 合起来只展示一次应用。样片把同一段动作按 0–126 帧和 127–239 帧顺接，后半段留白。按实际帧长设置切点。最后连续三个 `cta` 依次展示模型库规模、品类和探索引导。旧 racing 样例中的二次对比不要复制。

配音前逐镜展开 `shots[].show`，按实际 `key` 与 `from/to` 检查画面。比如原来 `after` 先放空手帧、再放举杖帧，应删掉空手部分及对应台词，让举杖镜头接上法杖特写。相同序列可以含多个阶段，不能只检查角色名或文件名。批量作业同时核对生成器和最终 story.json，重做时更新配音、时间轴和自检记录。

## 换题材的工作量

- **先准备真实素材**。3D A 需要实搜或分类、卡片、按钮、转动和放大画面。B、C 需要真实的操作与项目回放。MCP 用有依据的接入页和原始游戏帧或分镜。通用程序不替你搭建 3D 场景或录制网页。录制时保留同一后台标签页，按[3D 操作规范](model3d.md)复用。不能把旧模型数量和旧授权当成新查询结果。
- **assets** 为素材名到输入记录的映射。file、evidence 相对 story.json，也可用本机绝对路径。每项填写真实 url、license、evidence、适用的 author、title，若有来源 sha256 则核对。连续帧用 pattern、first、count 代替 file。例如 `raw/r{3}.jpg` 从 first=4 起读 r004.jpg，{1} 表示不补零。跳过网页实录造成的有意中断时，把连续片段分成两个输入。不要遗漏字体、界面、配音、音乐和音效。
- **shots** 逐镜给 role、title、line、可选 note。show 数组的 key 指向素材，先后播放，weight 决定镜头内时长比例。from/to 为从零开始、包含末帧的序列相对编号。crop 为原图像素 [左,上,宽,高]，box 为 720×1280 目标框，click 是框内点击位置的宽高比例 [x,y]，仅用于标出真实操作。必须看预览校准裁切。会暴露账号的原图先选安全裁区。accent 为六位十六进制色。
- **配音与时间**。voice 指向缓存文件，text 与对应配音记录文字完全一致。无 seconds 时按口播实长加 lead、tail 秒自动排布，指定时长按累计帧边界计算，超时不会加速硬塞。无旁白的段落给 seconds。改台词后需新配音时，显式运行 voice 模式（会使用豆包额度，需符合本次授权），检查 voiced.json 新文件和配音授权字段，用它替换本片草稿或传给后续命令。其他命令不生成配音。
- **声音**。3D 的 bed 可指定全片底乐。shots[].sounds 中用 key、at（本镜头秒点）、offset（原曲起点秒）、len（秒）、db（目标活跃响度）、fadeIn、fadeOut；未指定 len 则延伸至本镜结束。禁止用旧合成片预混音代替本次选材。
- **MCP**。prompt 的 text 同时生成指令卡。selection.cards 填 1–5 个实际声音 key，必须与 demo 用料一致。demo 设 dry（无声对照秒数）和 seconds，留至少 8 秒纯试听，全段无旁白。游戏用单组 realtime=true 的 show，帧数必须匹配。events.key 指向有 events 数组的 JSON，每条有 t 秒和 name。events.map 以事件名关联 key、len、可选 delay、rates 数组及相同音频参数。默认按帧序列 first+from 折算回放起点，非时间编号时显式给 events.origin 秒数。漫剧用多个不同分镜和 sounds 精确卡点。

## 跑一批

```powershell
# 示例为已有已核验素材，离线检查可直接运行
node skills/aigei-video/story.mjs check work/story-examples/violin/story.json work/story-examples/bloom/story.json
# 新片先整理，再逐项核验
node skills/aigei-video/story.mjs prepare work/<批次>/<新编号>/story.json
# 完成 rights.json 后预览和制作
node skills/aigei-video/story.mjs preview work/<批次>/<新编号>/story.json
node skills/aigei-video/story.mjs render work/<批次>/<新编号>/story.json
```

prepare 写 sources.json、逐帧哈希和 rights-draft.json，**不批准任何授权**。逐件核实、补充 checkedAt、attribution 等字段后保存 rights.json，严禁批量填 true。已有原始帧变更会在正式制作前拦下，重新核验后才能使用。check 校验输入、授权和时间轴。preview 在新目录生成 preview.jpg 镜头表、cover.jpg、mix.wav、qc.json。检查所有操作、遮挡、口播与节奏。render 每次生成新目录并全片解码，成功时打印独立 delivery-render-*.json 的确切路径，失败禁止捡旧输出。按[交付说明](delivery.md)对该清单运行 `deliver.mjs --review`，制片模型实际看完自检，再用 `--check --reviewed` 核验并按规范登记。技术回归不登记、不发布，真实交付要更新看片库。
