# 3D 项目应用批量工具

在项目根目录执行，Node 24，按仓库 README 配置 FFmpeg。由 Codex 维护工具，DeepSeek 只填每片配置、使用工具、核实来源、逐片看和听。广告创意按 [C 项目应用](model3d.md)。不影响其他广告模板。

仓库附带 [12 套可复用场景](../../../scenes/README.md)。从项目根运行 node scripts/install-scenes.mjs 可在 work/scene-library 中准备工作副本。主目录按场景名直接引用，旧制片电脑的精修版本若存放在 model-v2 子目录，则按实际相对路径指定。

## 先找能复用的实搜和场景

```powershell
$tool = 'skills/aigei-video/model3d.mjs'
$sample = 'work/model-ads-1217/manager-review/scarecrow-library/story.json'
if (Test-Path work/model-ads-1217) { node $tool inventory work/model-ads-1217 }
if (!(Test-Path $sample)) { $sample = 'work/examples/model-application/story.json' }
node $tool init $sample work/my-batch/my-01
```

新环境运行 node scripts/setup.mjs 安装的示例只含结构，不含媒体。先替换样例素材路径、字幕与对应凭证，实际批次编号按本机修改。下文的旧批次命令只适用于保留了相应文件的工作区。

inventory 读取指定批次各组 ads 子目录，列出关键词、原 story 和可复用的空场、加模素材键。检查候选的实搜结果、模型、授权和时效。init 在新作业目录内生成 job.json。返工使用新目录，末级为作品编号，可换批次目录保留原编号。样片只提供排版、字体、底乐、片尾和口播参考，使用前核实授权和当前模型库数字。数字不再适用时由 Codex 调整共用样片。不要改动样片或旧片。

1. 填 delivery 中的片名、批次、主题、标签、发布文案和使用范围等，保留 review.md。核实当批模型库后填 catalogChecked 为当日 YYYY-MM-DD，在 review.md 记下依据。
2. 填 keyword 和 lines 中的三组 title、line、text。依次是具体问题、爱给网实搜、一次应用亮点。逐句盲审。动作余下的时间留白，片尾沿用已确认的三组镜头。
3. 选择一种场景输入。已出帧的可填下例 footage，按原 story 的素材键引用。全新场景用 scene。模型和已有搜索可分别选择。
4. 需要复用同词搜索时，用 footage.search 或单独填 searchStory，脚本会核对原网址里的站点、类型、关键词。否则 prepare 在无界面 Chrome 里实搜并采集输入和首排结果的关键帧。用后关闭专用进程。页面返回空列表、卡片不全时停止该条，优先改用同词实搜凭证。不能用假结果、连续刷新、另开前台浏览器。检查输入取景、缩略图、隐私与授权。缓存只在本批同级 model-cache 复用。

已有镜头示例，合并进 job.json。

```json
{
  "footage": {
    "story": "work/model-ads-1217/nature/ads/m3d1217-wheatfield-tractor/story.json",
    "empty": "emptyView",
    "action": "subjV2",
    "search": true
  }
}
```

新版母版示例，机位默认为主机位。可从 layout.json 的 takes、views 中选择 take 和 view。可指定 scene.model 为 work/ 下有凭证的 GLB、scene.placement 为 height、yaw、offset 等摆放参数。更换模型先看方向、大小和接地，移动物体还要核对路径与车轮。不要默认新模型继承原主体的许可或评分。

```json
{
  "scene": {"master": "wheatfield", "take": "a"}
}
```

有 layout.json 的母版直接按机位出两段各 240 帧，缓存校验通过则跳过。无标准换模接口的场景用 footage。需要新模型动画或底层接口时交给 Codex，先做其他片。

## 先跑首片，再把其他目录追加在同一条命令后

```powershell
$job = 'work/my-batch/my-01'
node $tool voice $job
node $tool prepare $job
# 核对 rights-draft.json、origins.json、来源证明和许可，填写 rights.json、review.md
node $tool check $job
node $tool render $job
```

仅需新增配音且在额度授权内才运行 voice。已有同文配音直接复用，其他模式不调用豆包。prepare 不签授权，采集记录不能代替许可。核对每项的 license、实际证据和哈希，按[选材规范](rights.md)办理。render 输出独立成片并自动质检和切片，已写 render-result.json 的作业重跑可接续质检，不覆盖旧片。新输入用新版本目录。命令逐条报告错误，语音报错先停止以免继续耗费额度。

## 已有作业可独立运行

```powershell
node $tool audit $sample
node $tool review work/model-ads-1217/manager-review/scarecrow-library/delivery-render-6D9OtK.json
```

audit 检查实际镜头顺序、原状重播、口播完全重复和应用帧衔接。review 用成片核对时长、画面、声音并复用常规自检结果。查看 self-review 中的 quality.json、inspect-帧号.jpg、action-6fps.jpg、分段 JPG 与带声 MP4。提示文字贴边时直接看对应原图，不用整条转 PNG。检查倒车、黑面、遮挡、穿模、镜头切换、画面和台词是否相符。自动检测不会判断语义、动作方向或听感，不能代签。按[交付规范](delivery.md)写真实观察，未听保留待听审。工具不登记、不发布。
