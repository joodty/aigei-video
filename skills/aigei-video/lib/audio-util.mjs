import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { PipelineError } from './env.mjs';

export const SAMPLE_RATE = 48000;
export const CHANNELS = 2;

/**
 * 使用 FFmpeg 将任意音频解码为 48kHz 立体声 32-bit float PCM（Buffer -> Float32Array）
 */
export function decodeAudioToFloat32Stereo(ffmpegPath, filePath) {
  if (!fs.existsSync(filePath)) {
    throw new PipelineError(20, 'audio', 'AUDIO_MISSING', `音频文件不存在: ${filePath}`);
  }
  const proc = spawnSync(
    ffmpegPath,
    ['-v', 'error', '-i', filePath, '-f', 'f32le', '-acodec', 'pcm_f32le', '-ac', String(CHANNELS), '-ar', String(SAMPLE_RATE), 'pipe:1'],
    { windowsHide: true, maxBuffer: 256 * 1024 * 1024 }
  );
  if (proc.status !== 0 || !proc.stdout || proc.stdout.length < 16) {
    throw new PipelineError(20, 'audio', 'AUDIO_DECODE_FAILED', `音频解码失败: ${filePath} (${proc.stderr?.toString('utf8').slice(0, 300)})`);
  }
  const buf = proc.stdout;
  const alignedLen = buf.length - (buf.length % 8);
  const floats = new Float32Array(buf.buffer, buf.byteOffset, alignedLen / 4);
  const frames = floats.length / CHANNELS;
  const durationSec = frames / SAMPLE_RATE;
  return { samples: floats, frames, durationSec, durationMs: Math.round(durationSec * 1000) };
}

/**
 * 计算音频活跃 RMS（跳过静音帧）与峰值 dBFS
 */
export function analyzeLoudness(samples) {
  let peak = 0;
  const winSize = Math.floor(SAMPLE_RATE * 0.02) * CHANNELS; // 20ms window
  let activeEnergy = 0;
  let activeCount = 0;
  for (let i = 0; i < samples.length; i += winSize) {
    const end = Math.min(i + winSize, samples.length);
    let sumSq = 0;
    for (let j = i; j < end; j++) {
      const s = samples[j];
      const a = Math.abs(s);
      if (a > peak) peak = a;
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / (end - i));
    if (rms > 0.005) { // > -46 dBFS considered active
      activeEnergy += sumSq;
      activeCount += (end - i);
    }
  }
  const activeRms = activeCount > 0 ? Math.sqrt(activeEnergy / activeCount) : 0;
  const activeRmsDb = activeRms > 1e-8 ? 20 * Math.log10(activeRms) : -120;
  const peakDb = peak > 1e-8 ? 20 * Math.log10(peak) : -120;
  return { activeRms, activeRmsDb, peak, peakDb };
}

/**
 * 写入 48kHz 立体声 16-bit PCM WAV 文件
 */
export function writeWav16Stereo(outPath, floatSamples) {
  const numSamples = floatSamples.length;
  const dataBytes = numSamples * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // PCM chunk size
  buf.writeUInt16LE(1, 20);  // PCM format
  buf.writeUInt16LE(CHANNELS, 22);
  buf.writeUInt32LE(SAMPLE_RATE, 24);
  buf.writeUInt32LE(SAMPLE_RATE * CHANNELS * 2, 28);
  buf.writeUInt16LE(CHANNELS * 2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, floatSamples[i]));
    buf.writeInt16LE(Math.round(clamped * 32767), 44 + i * 2);
  }
  fs.writeFileSync(outPath, buf);
}
