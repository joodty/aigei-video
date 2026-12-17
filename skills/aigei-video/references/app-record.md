# 爱给网安卓 APP 录屏

在项目根目录执行。先按 [授权核验](rights.md) 选可演示素材。APP 的免费筛选只帮助找条目，广告配音、音效、画面及投放授权还要另行核准。脚本只录制爱给网 APP 公开功能界面，不下载、不付费、不发布、不写库。

音效搜索和以声搜声的开场及效果回放可用[场景动图](gif-scene.md)，真实 APP 操作按本文录制。

## 准备一批

将 [四类示例](app-record.example.json) 复制到 work/本批目录/record.json。示例取自已有试拍，用于校准流程。换题要改作业编号、关键词、目标及对应字段。项目根目录运行以下命令，先检查计划，再录制。

```powershell
node skills/aigei-video/app-record.mjs work/本批目录/record.json
node skills/aigei-video/app-record.mjs work/本批目录/record.json --run
node skills/aigei-video/app-record.mjs work/本批目录/record.json --only=try-sfx,try-pack --run
node skills/aigei-video/app-record.mjs work/本批目录/record.json --only=try-pack --run --redo
```

- 同一台模拟器（默认 emulator-5560，可用 AIGEI_ADB_SERIAL 指定） 只交给一人。先确认上一位已停止 ADB 操作。不要一边跑旧脚本一边跑录制器。复用当前已配置的实例，保持爱给 APP 在前台，竖屏 720×1280，使用现有 Fcitx 中文输入法。设备锁只拦截同一录制器的其他进程。
- 只传 JSON 的命令不连接设备。带 --run 才会操作。按类型分组串行，默认跳过参数相同且文件哈希完整的成功录屏。已知某条有问题用 --only 配 --redo，保留历史版本。
- id 为唯一英文数字、横线或下划线编号。keyword 填真实搜索词，target 填目标卡片的完整标题。优先使用同一搜索结果或准确匹配的历史词。新词填 pinyin 数组，每一项用空格键提交一次。如输入框里全是原拼音，先用 Fcitx 的 Ctrl+空格切到中文再试一次。提交搜索前检查实际汉字，候选不匹配则保留问题，避免录错。只有同屏同名且已确定哪一条才填 occurrence，从 1 开始。scrolls 限制找卡片的滑动次数。
- 音效搜索 sfx 和以声搜声 similar 可选 category 为音效或配乐。录制从带关键词的搜索结果开始，展示选中的条目，后者再点以声搜声并等待实际相似结果。若旁白专门介绍输入或点击搜索按钮，应另录对应的搜索动作，画面没有的步骤不写入口播。
- 压缩包 pack 填 video 为包内真实视频文件名。提前找好目标，录制从详情预览和压缩包按钮同屏开始，点击压缩包、视频分类及指定文件，等播放器打开。成片需亲自对照预览和实际播放。
- 在线设计 design 使用可改字模板，填 from、to、toPinyin。定位原文所在行，改字后核对输入框再点完成。检查新预览与成片画面，避开含简历、个人信息等不适合入镜的模板。

## 交付与失败恢复

检查批次下 app-captures/progress.jsonl，按编号与时间进入各次目录。raw.mp4 是静音原始画面。在线设计优先用 preview.mp4，末尾额外保留 2.4 秒真实更新帧，result.jpg 供核对。events.json 为按操作记录的毫秒时间点，剪辑需逐帧确认。record.json 包含输入摘要、录制状态、耗时及结果。录屏失败可能保留不完整视频，只有“待看画面”可以进入人工或模型复核，不等于已通过。异常退出留下设备锁时，先确认记录的 PID 已结束且设备确实无人使用。不得停止其他进程或删除别人的素材。

原片可能含顶部状态栏、账号余额和无关缩略图。按已有剪辑流程遮挡个人信息、删去等待、保留真实操作结果与原水印。原片不对外发。进入成片环节按 [交付自检](delivery.md) 逐段看画面、听声音。不要用脚本自动填写审片通过结论。

## 操作中断

如果 APP 要求登录，脚本会退出批次，丢弃触及登录界面的该次原片。先等录屏停止，再由负责人在模拟器里登录。不要代填或读取登录凭据。登录后重跑同一命令即可，前三类的成功录屏会跳过。特殊弹窗、输入不符或同名歧义按记录检查。若一批任务中同一流程耗时成倍增加，先查网络、模拟器负载与录屏进程，再按本机授权处理。不要在有人使用、仍在录屏或有未保存内容时重启。

压缩包列表使用 Windows 自带中文 OCR，识别在本机进行，处理结束删除临时截图。当前按屏幕可见的文件名精确匹配，长文件名被截断或识别不准时可能需要换短文件名的样例。补录前若已停在对应模板详情页，会核对标题后从这里开始。检查 raw.mp4 结尾的播放画面和计时器是否前进，不能只看播放器文件名。

## 本机加速

编译产物位于 AIGEI_ANDROID_HOME 下的 bin/ag-reader.jar。每批使用系统 UIAutomator 运行临时页面读取器，正常结束清理设备临时文件。没有 jar 时可直接走系统 dump，页面变化剧烈时会较慢。设备使用 Android 13 API 33，换系统后先单条验证。重新编译可运行 node skills/aigei-video/lib/app-ui/build.mjs。需要 JDK 8 的 javac，打包使用新版 Java，可用 AG_BUILD_JAVA 指定 java.exe，dx 来自 Maven Central 的 com.jakewharton.android.repackaged:dalvik-dx:14.0.0_r21，脚本核对本机编译依赖的 SHA-256。
