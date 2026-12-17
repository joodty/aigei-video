import { PipelineError } from './env.mjs';
import { FPS, TOTAL_FRAMES } from './mixer.mjs';

export const SEGMENTS = [
  { id: 1, name: 'opening', startFrame: 0, endFrame: 90 },    // 0-3s
  { id: 2, name: 'search', startFrame: 90, endFrame: 330 },   // 3-11s
  { id: 3, name: 'listen', startFrame: 330, endFrame: 630 },  // 11-21s
  { id: 4, name: 'cta', startFrame: 630, endFrame: 750 },     // 21-25s
];

/**
 * 基于真实豆包 TTS 解码时长自动排布 4 段 750 帧时间轴
 */
export function buildTimeline({ job, synthesizedLines, captureMap }) {
  const voicePlacements = [];
  const subtitleCues = [];

  for (const seg of SEGMENTS) {
    const lines = synthesizedLines.filter((l) => l.segment === seg.id);
    if (!lines.length) continue;

    // 段 3（声音实听）：预留前 2.2s 先听纯环境/音效层，末尾至少留 2.2s 纯实听
    const leadFrames = seg.id === 3 ? 66 : 2;
    const tailFrames = seg.id === 3 ? 66 : 4;
    const gapFrames = 3; // 100ms 句间停顿

    const usableStart = seg.startFrame + leadFrames;
    const usableEnd = seg.endFrame - tailFrames;
    const availFrames = usableEnd - usableStart;

    let totalNeed = 0;
    for (let i = 0; i < lines.length; i++) {
      const fCount = Math.ceil((lines[i].durationMs / 1000) * FPS);
      totalNeed += fCount + (i > 0 ? gapFrames : 0);
    }

    if (totalNeed > availFrames) {
      const overMs = Math.round(((totalNeed - availFrames) / FPS) * 1000);
      throw new PipelineError(
        40,
        'timeline',
        'VOICE_OVERFLOW',
        `第 ${seg.id} 段 (${seg.name}) 口播总时长超出可用窗口 ${overMs}ms（可用 ${Math.round((availFrames / FPS) * 1000)}ms，实际 ${Math.round((totalNeed / FPS) * 1000)}ms），请精简文案`,
        {
          segment: seg.id,
          availMs: Math.round((availFrames / FPS) * 1000),
          actualMs: Math.round((totalNeed / FPS) * 1000),
          overMs,
          texts: lines.map((l) => l.text),
        }
      );
    }

    let cursor = usableStart;
    for (const line of lines) {
      const fCount = Math.ceil((line.durationMs / 1000) * FPS);
      const startFrame = cursor;
      const endFrame = Math.min(usableEnd, startFrame + fCount);
      voicePlacements.push({
        segment: seg.id,
        text: line.text,
        subtitle: line.subtitle || line.text,
        startFrame,
        endFrame,
        durationMs: line.durationMs,
        samples: line.samples,
      });

      // 支持把单句口播按字幕切分点拆成 1~2 条字幕，视觉更贴近样片
      const subParts = Array.isArray(line.subtitles) && line.subtitles.length > 0 ? line.subtitles : [line.subtitle || line.text];
      const totalChars = subParts.reduce((acc, s) => acc + s.replace(/\s+/g, '').length, 0) || 1;
      let subCursor = startFrame;
      subParts.forEach((part, idx) => {
        const isLast = idx === subParts.length - 1;
        const partFrames = isLast
          ? endFrame - subCursor
          : Math.max(8, Math.round((endFrame - startFrame) * (part.replace(/\s+/g, '').length / totalChars)));
        subtitleCues.push({
          segment: seg.id,
          text: part,
          startFrame: subCursor,
          endFrame: Math.min(endFrame, subCursor + partFrames),
        });
        subCursor += partFrames;
      });
      cursor = endFrame + gapFrames;
    }
  }

  // 编排第 3 段实听音轨（同时允许第 1 段轻铺环境底噪，但第 3 段为完整逐层实听）
  const clipPlacements = [];
  const defaultEntryFrames = [330, 385, 435]; // 11.0s, 12.83s, 14.5s（紧凑三层叠加，15s 前全部到位）
  job.clips.forEach((clip, idx) => {
    const asset = captureMap.get(clip.assetId);
    if (!asset) {
      throw new PipelineError(60, 'timeline', 'UNKNOWN_ASSET_ID', `job.clips 引用了未在 capture.json 中登记的 assetId: ${clip.assetId}`);
    }
    const startFrame = clip.startFrame ?? defaultEntryFrames[idx] ?? 330;
    const endFrame = clip.endFrame ?? (clip.role === 'action' ? Math.min(630, startFrame + 120) : 630);
    clipPlacements.push({
      assetId: clip.assetId,
      label: clip.label || asset.title,
      role: clip.role || 'ambience',
      offsetSec: clip.offsetSec || 0,
      startFrame,
      endFrame,
      asset,
    });
  });

  // 生成所有关键视觉状态切点（去重排序）
  const changePoints = new Set([0, 90, 210, 330, 560, 630, TOTAL_FRAMES]);
  for (const cue of subtitleCues) {
    changePoints.add(cue.startFrame);
    changePoints.add(cue.endFrame);
  }
  for (const cp of clipPlacements) {
    changePoints.add(cp.startFrame);
  }
  const sortedPoints = Array.from(changePoints).filter((f) => f >= 0 && f <= TOTAL_FRAMES).sort((a, b) => a - b);

  const spans = [];
  for (let i = 0; i < sortedPoints.length - 1; i++) {
    const f0 = sortedPoints[i];
    const f1 = sortedPoints[i + 1];
    if (f1 <= f0) continue;
    const seg = SEGMENTS.find((s) => f0 >= s.startFrame && f0 < s.endFrame) || SEGMENTS[3];
    const activeSub = subtitleCues.find((c) => f0 >= c.startFrame && f0 < c.endFrame);
    const activeLayers = seg.id === 3
      ? clipPlacements.filter((c) => f0 >= c.startFrame).map((c) => c.label)
      : [];
    const showCredit = seg.id === 3 && f0 >= 560; // 最后 2.3 秒展示真实素材来源
    const searchScreenIdx = seg.id === 2 ? (f0 < 210 ? 0 : 1) : 0;

    spans.push({
      startFrame: f0,
      endFrame: f1,
      segment: seg.id,
      segmentName: seg.name,
      subtitle: showCredit ? '' : (activeSub?.text || ''),
      activeLayers,
      showCredit,
      searchScreenIdx,
    });
  }

  return { voicePlacements, subtitleCues, clipPlacements, spans };
}
