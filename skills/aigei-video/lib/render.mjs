import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PipelineError, SKILL_ROOT } from './env.mjs';
import { openCdpTab } from './cdp.mjs';
import { FPS, TOTAL_FRAMES } from './mixer.mjs';

const WIDTH = 720;
const HEIGHT = 1280;
const FRAME_BYTES = WIDTH * HEIGHT * 3; // rgb24

function fileToDataUrl(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : ext === '.webp' ? 'image/webp' : 'image/png';
  const b64 = fs.readFileSync(filePath).toString('base64');
  return `data:${mime};base64,${b64}`;
}

/**
 * 用 FFmpeg 将单张 720x1280 PNG 底帧解码为原始 rgb24 Buffer
 */
function pngToRgb24(ffmpegPath, pngPath) {
  const proc = spawnSync(
    ffmpegPath,
    ['-v', 'error', '-i', pngPath, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${WIDTH}x${HEIGHT}`, 'pipe:1'],
    { windowsHide:true, maxBuffer: FRAME_BYTES + 1024 * 1024 }
  );
  if (proc.status !== 0 || !proc.stdout || proc.stdout.length !== FRAME_BYTES) {
    throw new PipelineError(50, 'render', 'PNG_DECODE_FAILED', `底帧 RGB 解码失败: ${pngPath}`);
  }
  return proc.stdout;
}

/**
 * 在第 3 段预留波形槽 (x=44..420, y=184..248) 实时叠加 28 根圆角风音频波形柱
 */
function drawWaveformOverlay(rgbBuf, frameIndex, level) {
  const barCount = 28;
  const startX = 46;
  const centerY = 216;
  const barW = 7;
  const gap = 6;
  const maxHalfH = 26;

  for (let b = 0; b < barCount; b++) {
    // 结合真实混音能量与多频相位，制造自然跳动的频谱柱
    const phase = Math.sin(frameIndex * 0.38 + b * 0.65) * 0.42 + Math.cos(frameIndex * 0.21 - b * 0.92) * 0.28 + 0.55;
    const envelope = Math.sin(((b + 0.5) / barCount) * Math.PI); // 中间高两边略低
    const norm = Math.min(1, Math.max(0.14, level * phase * (0.45 + 0.65 * envelope)));
    const halfH = Math.max(3, Math.round(norm * maxHalfH));

    const x0 = startX + b * (barW + gap);
    const y0 = centerY - halfH;
    const y1 = centerY + halfH;

    // 左半段偏亮白、高能柱带爱给网亮绿黄 (#d9ff63)
    const isAccent = norm > 0.58 || b % 5 === 0;
    const r = isAccent ? 217 : 240;
    const g = isAccent ? 255 : 246;
    const bl = isAccent ? 99 : 255;

    for (let y = y0; y <= y1; y++) {
      if (y < 0 || y >= HEIGHT) continue;
      for (let x = x0; x < x0 + barW; x++) {
        if (x < 0 || x >= WIDTH) continue;
        const idx = (y * WIDTH + x) * 3;
        rgbBuf[idx] = r;
        rgbBuf[idx + 1] = g;
        rgbBuf[idx + 2] = bl;
      }
    }
  }
}

/**
 * 渲染完整 750 帧视频并与 WAV 音轨一次性编码为 H.264 + AAC MP4
 */
export async function renderVideoMp4({
  job,
  captureData,
  timeline,
  wavPath,
  waveLevels,
  workDir,
  outMp4Path,
  env,
}) {
  const framesDir = path.join(workDir, 'key_frames');
  fs.mkdirSync(framesDir, { recursive: true });

  const heroDataUrl = fileToDataUrl(job.heroPath);
  const panels = job.panelPaths?.map(fileToDataUrl);
  const searchShots = captureData.searchShots || [];
  const searchShotUrls = searchShots.map((s) => ({
    heading: s.heading,
    dataUrl: fileToDataUrl(s.screenshotPath),
  }));
  if (searchShotUrls.length === 0) {
    throw new PipelineError(50, 'render', 'NO_SEARCH_SCREENSHOTS', 'capture.json 中缺少搜索页截图');
  }

  // 真实素材来源标注（仅从 capture.json 取值）
  const creditText = timeline.clipPlacements
    .map((cp) => `${cp.label}｜${cp.asset.author || '爱给网'}《${cp.asset.title.slice(0, 14)}》`)
    .slice(0, 2)
    .join('　');

  // 1. 通过 CDP 打开本地 templates/manju.html，仅截取状态变化关键底帧（~10-15 张）
  const tplUrl = pathToFileURL(path.join(SKILL_ROOT, 'templates', 'manju.html')).href;
  const tab = await openCdpTab(env.chromeDebugUrl, tplUrl);
  const { client } = tab;
  const spanRgbBuffers = [];

  try {
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: WIDTH,
      height: HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    });
    // 等待页面函数就绪
    for (let i = 0; i < 30; i++) {
      const ok = await client.eval(`typeof window.renderState === 'function'`);
      if (ok) break;
      await new Promise((r) => setTimeout(r, 100));
    }

    for (let si = 0; si < timeline.spans.length; si++) {
      const sp = timeline.spans[si];
      const shotObj = searchShotUrls[Math.min(sp.searchScreenIdx, searchShotUrls.length - 1)];
      const state = {
        segment: sp.segment,
        sceneTitle: job.sceneTitle || job.title,
        heroDataUrl: sp.segment === 3 && panels
          ? panels[sp.showCredit ? 3 : Math.max(0, Math.min(sp.activeLayers.length - 1, 2))]
          : heroDataUrl,
        searchHeading: shotObj.heading,
        searchShotDataUrl: shotObj.dataUrl,
        activeLayers: sp.activeLayers,
        subtitle: sp.subtitle,
        showCredit: sp.showCredit,
        creditText,
      };
      await client.eval(`window.renderState(${JSON.stringify(state)})`);
      const pngRes = await client.send('Page.captureScreenshot', {
        format: 'png',
        clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT, scale: 1 },
      });
      const pngPath = path.join(framesDir, `span_${String(si).padStart(2, '0')}_seg${sp.segment}_f${sp.startFrame}.png`);
      fs.writeFileSync(pngPath, Buffer.from(pngRes.data, 'base64'));
      spanRgbBuffers.push({ span: sp, rgb: pngToRgb24(env.ffmpegPath, pngPath) });
    }
  } finally {
    await tab.dispose();
  }

  // 2. 启动 FFmpeg 一次编码：stdin 接收 750 帧 rawvideo(rgb24)，第二路输入为 48kHz 混音 WAV
  const tmpMp4 = `${outMp4Path}.tmp.mp4`;
  const ffArgs = [
    '-y', '-v', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${WIDTH}x${HEIGHT}`, '-r', String(FPS), '-i', 'pipe:0',
    '-i', wavPath,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
    '-movflags', '+faststart',
    '-t', '25',
    tmpMp4,
  ];

  const ff = spawn(env.ffmpegPath, ffArgs, { windowsHide:true, stdio: ['pipe', 'ignore', 'pipe'] });
  let stderrChunks = '';
  ff.stderr.on('data', (d) => { stderrChunks += d.toString('utf8'); });

  const ffExit = new Promise((resolve, reject) => {
    ff.on('error', reject);
    ff.on('close', (code) => resolve(code));
  });

  const frameScratch = Buffer.allocUnsafe(FRAME_BYTES);
  let curSpanIdx = 0;

  for (let f = 0; f < TOTAL_FRAMES; f++) {
    while (curSpanIdx < spanRgbBuffers.length - 1 && f >= spanRgbBuffers[curSpanIdx].span.endFrame) {
      curSpanIdx++;
    }
    const { span, rgb } = spanRgbBuffers[curSpanIdx];
    let outBuf = rgb;
    if (span.segment === 3) {
      rgb.copy(frameScratch);
      drawWaveformOverlay(frameScratch, f, waveLevels[f] || 0.2);
      outBuf = frameScratch;
    }
    if (!ff.stdin.write(outBuf)) {
      await new Promise((r) => ff.stdin.once('drain', r));
    }
  }
  ff.stdin.end();

  const exitCode = await ffExit;
  if (exitCode !== 0 || !fs.existsSync(tmpMp4) || fs.statSync(tmpMp4).size < 10000) {
    throw new PipelineError(50, 'render', 'FFMPEG_ENCODE_FAILED', `FFmpeg 编码失败 (code=${exitCode}): ${stderrChunks.slice(0, 400)}`);
  }

  fs.renameSync(tmpMp4, outMp4Path);
  return { outMp4Path, keyFrameCount: spanRgbBuffers.length };
}
