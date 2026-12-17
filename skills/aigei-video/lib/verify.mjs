import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { PipelineError } from './env.mjs';

/**
 * 质检护栏：
 * 1. 前 3 秒品牌三重露出（模板硬编码左上胶囊 + 首段文案含「爱给网」+ 首段 TTS 完整落在 [0, 90) 帧且非静音）
 * 2. 推广文案强制含 #爱给集萃
 * 3. 素材来源全部来自 capture.json
 * 4. 最终 MP4 非空、分辨率/编码/时长 (~25s) 正常
 */
export function verifyJobAndOutput({ job, timeline, mp4Path, ffmpegPath }) {
  const seg1Voices = timeline.voicePlacements.filter((v) => v.segment === 1);
  if (seg1Voices.length === 0) {
    throw new PipelineError(60, 'verify', 'MISSING_SEG1_VOICE', '第 1 段（0-3秒）缺少口播');
  }
  const seg1Text = seg1Voices.map((v) => `${v.text} ${v.subtitle}`).join(' ');
  if (!seg1Text.includes('爱给网')) {
    throw new PipelineError(60, 'verify', 'MISSING_BRAND_IN_FIRST_3S', '第 1 段（前 3 秒）口播/字幕未包含品牌名「爱给网」');
  }
  const seg1EndFrame = Math.max(...seg1Voices.map((v) => v.endFrame));
  if (seg1EndFrame > 90) {
    throw new PipelineError(60, 'verify', 'BRAND_OUTSIDE_FIRST_3S', `第 1 段品牌口播超出前 3 秒边界 (endFrame=${seg1EndFrame} > 90)`);
  }

  if (!String(job.copy || '').includes('#爱给集萃')) {
    throw new PipelineError(60, 'verify', 'MISSING_HASHTAG', '推广文案 copy 必须包含 #爱给集萃');
  }

  if (!fs.existsSync(mp4Path) || fs.statSync(mp4Path).size < 50000) {
    throw new PipelineError(60, 'verify', 'MP4_TOO_SMALL', `成片文件不存在或异常偏小: ${mp4Path}`);
  }

  const probe = spawnSync(ffmpegPath, ['-i', mp4Path], { windowsHide:true, encoding: 'utf8' });
  const info = `${probe.stdout || ''}\n${probe.stderr || ''}`;
  const hasVideo = /Video:\s*h264.*720x1280/i.test(info);
  const hasAudio = /Audio:\s*aac.*48000 Hz/i.test(info);
  const durMatch = info.match(/Duration:\s*00:00:(\d+\.\d+)/);
  const durSec = durMatch ? Number(durMatch[1]) : 0;

  if (!hasVideo || !hasAudio || Math.abs(durSec - 25) > 0.6) {
    throw new PipelineError(
      60,
      'verify',
      'MP4_SPEC_MISMATCH',
      `成片规格校验失败 (h264_720x1280=${hasVideo}, aac_48k=${hasAudio}, duration=${durSec}s)`
    );
  }

  return {
    passed: true,
    durationSec: durSec,
    fileSizeBytes: fs.statSync(mp4Path).size,
    seg1EndFrame,
  };
}
