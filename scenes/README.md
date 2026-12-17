# 12 套可复用场景母版

这里保存场景源码、机位和动作参数、模型校验值，以及一份共用的 Three.js。实际模型、渲染帧、浏览器缓存和广告成片不会写进这个目录。

![12 个场景各取第 3 秒](overview.jpg)

## 用一个命令准备母版

在仓库根目录执行，使用 Node.js 24。完整初始化已包含这一步。

```powershell
node scripts/install-scenes.mjs
```

只需要一套时可运行 `node scripts/install-scenes.mjs wheatfield`。安装器把工程放入 `work/scene-library/<场景名>`，遇到已有目录会跳过，保留你改过的工程。要更新时先把旧工程移到自己的备份目录，再单独安装。请在工作副本中渲染，不要在本目录直接运行各场景的脚本。

7 套可换模场景会用建模源码生成 14 个 GLB，并按各目录下的 `models.sha256.json` 逐件核对。默认模型合计约 64 MiB，渲染帧和 Chrome 配置还需额外空间。其余 5 套在渲染时用代码直接构造场景和动作。

## 先看一张图

需要支持 WebGL 2 的 Chrome。Windows 默认使用标准安装路径，其他位置请在当前终端设置 `$env:CHROME` 为可执行文件路径。使用无界面模式，不登录账号，不需要 API Key。

```powershell
node work/scene-library/wheatfield/render.mjs test 800 1 3 a
node work/scene-library/racing/render.mjs test 800 1 3 gt
```

打开对应目录的 `tests/t3.jpg`，看第 3 秒的画面。参数依次是模式、画面高度、采样数、时间点和主体。多个时间点可用 `"0,2,4,6"`。同一场景不要同时启动两个渲染进程。

## 7 套可换模场景

| 场景目录 | a | b | 其他可用选项 |
|---|---|---|---|
| [wheatfield](wheatfield/) | 稻草人 | 拖拉机 | 麦田、风车和田埂 |
| [forest](forest/) | 露营帐篷 | 越野车 | 林间空地与溪流 |
| [beach](beach/) | 遮阳伞 | 帆船 | 海滩和浅湾 |
| [alpine-meadow](alpine-meadow/) | 木屋 | 绵羊 | 高山草地 |
| [garden](garden/) | 绿头鸭 | 莲花水钵 | swim 为水面游动 |
| [studio-room](studio-room/) | 相机 | 皮椅 | seat 为落地摆放 |
| [warehouse](warehouse/) | 搬运机器人 | 防护箱 | bay、dock 为其他位置 |

这些场景也支持 `empty` 空场。调用 [3D 批量工具](../skills/aigei-video/references/model-tools.md)时，在 `job.json` 指定场景名和主体。工具将两段序列分别缓存，墙面、光照、机位和动作可以重复利用。

```json
{
  "scene": {
    "master": "wheatfield",
    "take": "a"
  }
}
```

想放自己的模型，在 scene 里增加 `model`，填写项目内 `work/` 开头的 GLB 路径。参考各自的 `layout.json` 调整 `placement`。先核对朝向、尺寸、落地、车轮或吃水位置，再做完整广告。替换模型的许可需要另外核实。

## 5 套带动作的独立场景

| 场景目录 | 内容 | 渲染参数 |
|---|---|---|
| [racing](racing/) | 跨海赛道与跑车 | gt 或 rs，可继续指定六位车漆色值和 edit、crane、follow 机位 |
| [canal](canal/) | 水巷与乌篷船 | main 或 alt |
| [orbit](orbit/) | 太空航行 | main 或 alt |
| [pond](pond/) | 荷塘兔子跳跃 | main 或 alt |
| [spell](spell/) | 魔法对决 | main 或 alt |

这五套有独立的运动逻辑，不能直接使用上面的 GLB 换模参数。可把单帧命令中的 `test 800 1 3` 改成 `movie 1280 2 0`，得到 30 fps、8 秒的 240 张序列帧。输出在工作副本的 `frames/000.jpg` 至 `239.jpg`，不是 MP4。重复导出会覆盖同名帧，请先保存需要的版本。可将已核验的序列用于游戏音效、配乐或 MCP 示例。制作 3D 应用广告时还需要对应的空场、实搜记录和授权凭证。

## 素材和依赖

场景与示例模型由本项目的程序生成。运行时依赖 [Three.js r174](https://github.com/mrdoob/three.js/tree/r174)，本地模块路径已调整，保留 [Three.js 的 MIT 许可](vendor/LICENSE)。该许可针对第三方依赖。广告中的音频、字体、录屏、模型替换及最终分发请按各自授权核实。
