# 效果前后对比

第一句按[共用文案](../../SKILL.md)点名品牌，例如“用爱给网的音效，怎么让这辆赛车听起来更有冲劲？”放没有游戏音效的原始画面。接着说具体搜索词并展示真实搜索截图或操作，再用同一段回放加上音效。开头的旁白结束后留一段无声对照，效果段不要口播。按题材调整时长。此模板不继承漫剧前三秒的口播限制。

## 花园连消的离线复现

从项目根目录执行。已备齐的样例目录是 `work/compare-bloom`。独立复现时把该目录中的 job.json、frames.json、rights.json、review.json 原样复制到 work 下新的**同级目录**，其他文件由渲染生成。保留相对路径，先检查来源与范围。只需 Node、FFmpeg 和已安装的 canvas，不调用 API 或浏览器。

```powershell
node skills/aigei-video/templates/before-after/render.mjs work/compare-bloom/job.json
node skills/aigei-video/deliver.mjs --check work/compare-bloom/delivery.json
```

命令中的目录替换为实际副本。输出 mix.wav、final.mp4、delivery.json。成功时检查 750 帧，前 186 帧复用后段起始的相同回放，搜索 192 帧，纯效果 294 帧，结尾 78 帧。核对三处截图和两种音效，未加音效段尾 quiet 明显低于加声段 active。独立重复验收只做 --check，不重复入片库。

## 换题材

生活场景音效片可用[场景动图](../../references/gif-scene.md)准备同一段动作，按模板画幅检查裁切，再做无声和加声对照。

仅将样例当数据格式。新作业重建素材清单与证据。若只有新的游戏画面，先看[场景说明](../../scenes/game.md)。本渲染器支持已有竖屏帧、事件与搜索截图，其他素材类型按上述叙事设计新样片。

- job.frames 按未加声、实搜、加声、收尾给四段帧数，前段不长于效果段。frames.json 从零开始记录每帧相对文件 file 和 sha256。events.json 包含 events 数组，每项为 t 秒与 name。
- files 按 key 关联实际文件和 rights.json。question、how、cta 用三句 Tina 配音，另备 font、frames、events、截图和音效。缓存只用于原文完全一致的台词。预览素材严禁包含账号信息。
- steps 按搜索段内起始帧 frame 排序，top 和 body 是实际截图裁区，四个值为 x、y、宽、高分别除以原图宽度。按截图校准并抽帧。cues 按事件名指定音效 key、响度 db、源文件偏移 offset 与截取秒数 len、变调倍率数组 rates、可选试听起点 preview（搜索段内秒数）。
- delivery 中改为新片的编号、场景、推广对象、题材、文案和审片凭证。片子成功后按[交付规范](../../references/delivery.md)登记。旧批次已核验的素材范围不能直接推广到新用途。
