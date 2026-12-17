import { SAMPLE_RATE, CHANNELS, analyzeLoudness } from './audio-util.mjs';

export const FPS = 30;
export const TOTAL_FRAMES = 750;
export const TOTAL_AUDIO_FRAMES = (SAMPLE_RATE / FPS) * TOTAL_FRAMES; // 1,200,000 samples per channel

function dbToGain(db) {
  return Math.pow(10, db / 20);
}

/**
 * 归一化单条音频到目标活跃 RMS 或峰值，并写入目标缓冲的指定帧位置（支持淡入淡出）
 */
function addScaledClip(dest, srcSamples, {
  startFrame,
  endFrame,
  srcOffsetSec = 0,
  targetRmsDb = null,
  targetPeakDb = null,
  fadeInMs = 30,
  fadeOutMs = 120,
  loop = false,
}) {
  const loud = analyzeLoudness(srcSamples);
  let gain = 1.0;
  if (targetRmsDb !== null && loud.activeRmsDb > -80) {
    gain = dbToGain(targetRmsDb - loud.activeRmsDb);
    // 防止过度放大静音或极小音频导致爆音
    if (loud.peak * gain > 0.92) gain = 0.92 / Math.max(loud.peak, 1e-6);
  } else if (targetPeakDb !== null && loud.peakDb > -80) {
    gain = dbToGain(targetPeakDb - loud.peakDb);
  }

  const destStartSample = Math.max(0, Math.floor(startFrame * (SAMPLE_RATE / FPS)));
  const destEndSample = Math.min(TOTAL_AUDIO_FRAMES, Math.floor(endFrame * (SAMPLE_RATE / FPS)));
  const destLen = destEndSample - destStartSample;
  if (destLen <= 0) return;

  const srcFramesTotal = Math.floor(srcSamples.length / CHANNELS);
  const srcStart = Math.min(Math.max(0, Math.floor(srcOffsetSec * SAMPLE_RATE)), Math.max(0, srcFramesTotal - 1));
  const fadeInSamples = Math.floor((fadeInMs / 1000) * SAMPLE_RATE);
  const fadeOutSamples = Math.floor((fadeOutMs / 1000) * SAMPLE_RATE);

  const availSrc = srcFramesTotal - srcStart;
  const playLen = loop ? destLen : Math.min(destLen, availSrc);

  for (let i = 0; i < playLen; i++) {
    const srcIdx = (srcStart + (loop ? (i % availSrc) : i)) * CHANNELS;
    const dstIdx = (destStartSample + i) * CHANNELS;
    let env = 1.0;
    if (fadeInSamples > 0 && i < fadeInSamples) env *= i / fadeInSamples;
    if (fadeOutSamples > 0 && i > playLen - fadeOutSamples) env *= Math.max(0, (playLen - i) / fadeOutSamples);
    dest[dstIdx] += srcSamples[srcIdx] * gain * env;
    dest[dstIdx + 1] += srcSamples[srcIdx + 1] * gain * env;
  }
}

/**
 * 执行完整 25 秒（750 帧）浮点 PCM 混音：
 * 1. 人声总线（活跃 RMS -18 dBFS）
 * 2. 音效/配乐实听总线（支持人声触发 ducking 压低配乐 8 dB）
 * 3. 提取第 3 段每帧 28 根波形柱高度（0..1），由真实实听混音总线驱动
 */
export function mixTimelineAudio({ voicePlacements, clipPlacements }) {
  const voiceBus = new Float32Array(TOTAL_AUDIO_FRAMES * CHANNELS);
  const bgmBus = new Float32Array(TOTAL_AUDIO_FRAMES * CHANNELS);
  const sfxBus = new Float32Array(TOTAL_AUDIO_FRAMES * CHANNELS);

  for (const vp of voicePlacements) {
    addScaledClip(voiceBus, vp.samples, {
      startFrame: vp.startFrame,
      endFrame: vp.endFrame + 2,
      targetRmsDb: -18,
      fadeInMs: 10,
      fadeOutMs: 20,
      loop: false,
    });
  }

  for (const cp of clipPlacements) {
    if (cp.role === 'music') {
      addScaledClip(bgmBus, cp.samples, {
        startFrame: cp.startFrame,
        endFrame: cp.endFrame,
        srcOffsetSec: cp.offsetSec || 0,
        targetRmsDb: -22,
        fadeInMs: 220,
        fadeOutMs: 450,
        loop: true,
      });
    } else if (cp.role === 'ambience') {
      addScaledClip(sfxBus, cp.samples, {
        startFrame: cp.startFrame,
        endFrame: cp.endFrame,
        srcOffsetSec: cp.offsetSec || 0,
        targetRmsDb: -26,
        fadeInMs: 180,
        fadeOutMs: 350,
        loop: true,
      });
    } else {
      // action / foley 瞬态音效
      addScaledClip(sfxBus, cp.samples, {
        startFrame: cp.startFrame,
        endFrame: cp.endFrame,
        srcOffsetSec: cp.offsetSec || 0,
        targetPeakDb: -9,
        fadeInMs: 15,
        fadeOutMs: 120,
        loop: false,
      });
    }
  }

  // 每 10ms 检测人声能量，超过 -38 dBFS 时压低配乐与环境音（ducking 8dB）
  const hop = Math.floor(SAMPLE_RATE * 0.01); // 480 samples
  const duckGainTarget = dbToGain(-8);
  const voiceThresh = dbToGain(-38);
  const attackCoef = 1 - Math.exp(-hop / (SAMPLE_RATE * 0.02));
  const releaseCoef = 1 - Math.exp(-hop / (SAMPLE_RATE * 0.25));
  const holdSteps = 12; // 120ms

  let curGain = 1.0;
  let holdCounter = 0;

  const master = new Float32Array(TOTAL_AUDIO_FRAMES * CHANNELS);
  const listenBus = new Float32Array(TOTAL_AUDIO_FRAMES * CHANNELS);

  for (let frameIdx = 0; frameIdx < TOTAL_AUDIO_FRAMES; frameIdx += hop) {
    const end = Math.min(frameIdx + hop, TOTAL_AUDIO_FRAMES);
    let sumSq = 0;
    for (let i = frameIdx; i < end; i++) {
      const l = voiceBus[i * 2];
      const r = voiceBus[i * 2 + 1];
      sumSq += (l * l + r * r) * 0.5;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, end - frameIdx));
    let target = 1.0;
    if (rms > voiceThresh) {
      holdCounter = holdSteps;
      target = duckGainTarget;
    } else if (holdCounter > 0) {
      holdCounter--;
      target = duckGainTarget;
    }
    const coef = target < curGain ? attackCoef : releaseCoef;
    curGain += (target - curGain) * coef;

    for (let i = frameIdx; i < end; i++) {
      const li = i * 2;
      const ri = li + 1;
      const bedL = bgmBus[li] * curGain + sfxBus[li] * (0.45 + 0.55 * curGain);
      const bedR = bgmBus[ri] * curGain + sfxBus[ri] * (0.45 + 0.55 * curGain);
      listenBus[li] = bedL;
      listenBus[ri] = bedR;
      master[li] = voiceBus[li] + bedL;
      master[ri] = voiceBus[ri] + bedR;
    }
  }

  // 软限幅，峰值不超过 -1 dBFS (~0.89)
  const ceiling = dbToGain(-1);
  let maxPeak = 0;
  for (let i = 0; i < master.length; i++) {
    const a = Math.abs(master[i]);
    if (a > maxPeak) maxPeak = a;
  }
  if (maxPeak > ceiling) {
    const scale = ceiling / maxPeak;
    for (let i = 0; i < master.length; i++) master[i] *= scale;
  }

  // 提取每帧（30fps）波形包络，用于第 3 段动态波形条绘制
  const samplesPerVideoFrame = SAMPLE_RATE / FPS; // 1600
  const waveLevels = new Float32Array(TOTAL_FRAMES);
  for (let f = 0; f < TOTAL_FRAMES; f++) {
    const s0 = f * samplesPerVideoFrame;
    const s1 = s0 + samplesPerVideoFrame;
    let sumSq = 0;
    for (let i = s0; i < s1; i++) {
      const l = listenBus[i * 2];
      const r = listenBus[i * 2 + 1];
      sumSq += (l * l + r * r) * 0.5;
    }
    const rms = Math.sqrt(sumSq / samplesPerVideoFrame);
    // 映射到 0.08 ~ 1.0 视觉区间
    waveLevels[f] = Math.min(1.0, Math.max(0.08, Math.pow(rms * 5.2, 0.72)));
  }

  return { master, waveLevels };
}
