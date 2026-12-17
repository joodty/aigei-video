#!/usr/bin/env node
import { verifyRights } from './lib/rights.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { loadEnv, PipelineError } from './lib/env.mjs';
import { generateStoryboard } from './lib/image-openai.mjs';
import { captureAigeiAssets } from './lib/capture.mjs';
import { manjuVoice, synthesizeDoubaoLine } from './lib/tts-doubao.mjs';
import { decodeAudioToFloat32Stereo, writeWav16Stereo } from './lib/audio-util.mjs';
import { buildTimeline } from './lib/timeline.mjs';
import { mixTimelineAudio } from './lib/mixer.mjs';
import { renderVideoMp4 } from './lib/render.mjs';
import { verifyJobAndOutput } from './lib/verify.mjs';

function parseArgs(argv) {
  const cmd = argv[0];
  const flags = {};
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) flags[k] = true;
      else { flags[k] = next; i++; }
    }
  }
  return { cmd, flags };
}

function csvEscape(v) {
  const s = String(v ?? '');
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function writeImportManifest(outDir, records, format = 'csv') {
  fs.mkdirSync(outDir, { recursive: true });
  const jsonPath = path.join(outDir, 'import.json');
  fs.writeFileSync(jsonPath, JSON.stringify(records, null, 2), 'utf8');

  const csvPath = path.join(outDir, 'import.csv');
  const headers = ['jobId', 'videoPath', 'title', 'copy', 'tags', 'templateType', 'sources'];
  const lines = [headers.join(',')];
  for (const r of records) {
    lines.push([
      csvEscape(r.jobId),
      csvEscape(r.videoPath),
      csvEscape(r.title),
      csvEscape(r.copy),
      csvEscape(JSON.stringify(r.tags || [])),
      csvEscape(r.templateType || 'ai_manju'),
      csvEscape(JSON.stringify(r.sources || [])),
    ].join(','));
  }
  // UTF-8 BOM 方便 Excel 直接打开不乱码
  fs.writeFileSync(csvPath, '\uFEFF' + lines.join('\r\n'), 'utf8');
  return format === 'json' ? { jsonPath, csvPath } : { csvPath, jsonPath };
}

async function runSingleJob(jobPath, workRoot, outRoot, env) {
  if (!fs.existsSync(jobPath)) {
    throw new PipelineError(10, 'init', 'JOB_NOT_FOUND', `任务文件不存在: ${jobPath}`);
  }
  const job = JSON.parse(fs.readFileSync(jobPath, 'utf8'));
  const jobId = job.jobId;
  if (!jobId) throw new PipelineError(10, 'init', 'MISSING_JOB_ID', 'job.json 缺少 jobId');
  if (job.imagePrompt === undefined && (!job.heroPath || !fs.existsSync(job.heroPath))) {
    throw new PipelineError(10, 'init', 'HERO_NOT_FOUND', `主视觉图不存在: ${job.heroPath}`);
  }
  const capturePath = job.capturePath;
  if (!capturePath || !fs.existsSync(capturePath)) {
    throw new PipelineError(20, 'init', 'CAPTURE_NOT_FOUND', `采集文件 capture.json 不存在: ${capturePath}`);
  }
  const captureData = JSON.parse(fs.readFileSync(capturePath, 'utf8'));
  const captureMap = new Map((captureData.assets || []).map((a) => [a.assetId, a]));

  const selected = job.clips.map(clip => {
    const audio = captureMap.get(clip.assetId);
    if (!audio) throw new PipelineError(60, 'timeline', 'UNKNOWN_ASSET_ID', '找不到素材 ' + clip.assetId);
    return { file: audio.audioPath, url: audio.detailUrl, sha256: audio.sha256, audio };
  });
  if (job.imagePrompt === undefined) {
    for (const file of new Set([job.heroPath, ...(job.panelPaths || [])])) selected.push({ file });
  }
  const credit = verifyRights(jobPath, selected);

  const jobWorkDir = path.resolve(workRoot, jobId);
  const jobOutDir = path.resolve(outRoot, jobId);
  fs.mkdirSync(jobWorkDir, { recursive: true });
  fs.mkdirSync(jobOutDir, { recursive: true });

  if (job.imagePrompt !== undefined) {
    const images = await generateStoryboard({ imagePrompt: job.imagePrompt, workDir: jobWorkDir, ffmpegPath: env.ffmpegPath });
    job.heroPath = images.heroPath;
    job.panelPaths = images.panelPaths;
  }

  const cacheDir = path.join(jobWorkDir, 'tts_cache');

  // 1. 唯一走豆包 TTS 3.0 合成每句口播
  const synthesizedLines = [];
  for (const vl of job.voiceLines || []) {
    console.error(`[tts] (${jobId}) seg=${vl.segment} -> ${vl.text}`);
    const synth = await synthesizeDoubaoLine({
      text: vl.text,
      ...manjuVoice(vl.segment),
      modelId: env.doubaoModelId,
      apiKey: env.doubaoApiKey,
      cacheDir,
      ffmpegPath: env.ffmpegPath,
    });
    synthesizedLines.push({ ...vl, ...synth });
  }

  // 2. 排布 750 帧时间轴（若口播超时，此处抛退出码 40）
  const timeline = buildTimeline({ job, synthesizedLines, captureMap });

  // 3. 解码选中的真实爱给网试听音频并执行 48kHz 浮点 PCM 混音（含 ducking + 波形包络）
  const clipPlacementsWithPcm = timeline.clipPlacements.map((cp) => ({
    ...cp,
    ...decodeAudioToFloat32Stereo(env.ffmpegPath, cp.asset.audioPath),
  }));
  const { master, waveLevels } = mixTimelineAudio({
    voicePlacements: timeline.voicePlacements,
    clipPlacements: clipPlacementsWithPcm,
  });
  const wavPath = path.join(jobWorkDir, 'mixed_48k.wav');
  writeWav16Stereo(wavPath, master);

  // 4. HTML+Chrome 截底帧 + Node 波形叠加 + FFmpeg 一次性编码 MP4
  const outMp4Path = path.join(jobOutDir, 'video.mp4');
  console.error(`[render] (${jobId}) 开始渲染 ${timeline.spans.length} 个关键画面状态 -> ${outMp4Path}`);
  const renderRes = await renderVideoMp4({
    job,
    captureData,
    timeline,
    wavPath,
    waveLevels,
    workDir: jobWorkDir,
    outMp4Path,
    env,
  });

  // 5. 品牌前 3 秒、反幻觉与成片规格质检
  const verifyRes = verifyJobAndOutput({
    job,
    timeline,
    mp4Path: outMp4Path,
    ffmpegPath: env.ffmpegPath,
  });

  // 6. 输出单条 manifest.json（素材来源严格从 capture.json 派生）
  const sources = timeline.clipPlacements.map((cp) => ({
    assetId: cp.assetId,
    label: cp.label,
    title: cp.asset.title,
    author: cp.asset.author || '爱给网',
    detailUrl: cp.asset.detailUrl,
  }));
  const record = {
    schemaVersion: '1.0',
    jobId,
    videoPath: outMp4Path,
    title: job.title,
    copy: job.copy + credit,
    tags: job.tags || ['AI漫剧', '音效', '配乐', '爱给网', '爱给集萃'],
    templateType: job.templateType || 'ai_manju',
    voiceType: manjuVoice(1).voiceType,
    durationSec: verifyRes.durationSec,
    fileSizeBytes: verifyRes.fileSizeBytes,
    sources,
  };
  const manifestPath = path.join(jobOutDir, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(record, null, 2), 'utf8');

  return { record, manifestPath, renderRes, verifyRes };
}

async function main() {
  const env = loadEnv();
  const { cmd, flags } = parseArgs(process.argv.slice(2));

  try {
    if (cmd === 'image') {
      if (typeof flags.prompt !== 'string' || !fs.existsSync(flags.prompt) || typeof flags.work !== 'string') {
        throw new PipelineError(10, 'image', 'BAD_IMAGE_ARGS', '用法: image --prompt 分镜.txt --work 工作目录');
      }
      const artifacts = await generateStoryboard({
        imagePrompt: fs.readFileSync(flags.prompt, 'utf8'), workDir: flags.work, ffmpegPath: env.ffmpegPath,
      });
      console.log(JSON.stringify({ schemaVersion: '1.0', status: 'ok', stage: 'image', artifacts }));
      return;
    }
    if (cmd === 'capture') {
      const queriesPath = flags.queries;
      const workDir = path.resolve(flags.work || 'work/capture');
      if (!queriesPath || !fs.existsSync(queriesPath)) {
        throw new PipelineError(10, 'capture', 'QUERIES_NOT_FOUND', `缺少 --queries 文件: ${queriesPath}`);
      }
      const queries = JSON.parse(fs.readFileSync(queriesPath, 'utf8'));
      const res = await captureAigeiAssets({ queries, workDir, env });
      console.log(JSON.stringify({
        schemaVersion: '1.0',
        status: 'ok',
        stage: 'capture',
        code: 'OK',
        artifacts: {
          captureJson: res.captureJsonPath,
          assetCount: res.captureData.assets.length,
          searchShotCount: res.captureData.searchShots.length,
        },
      }));
      process.exit(0);
    }

    if (cmd === 'run') {
      const jobPath = path.resolve(flags.job || '');
      const workRoot = path.resolve(flags.work || 'work');
      const outRoot = path.resolve(flags.out || 'out');
      const res = await runSingleJob(jobPath, workRoot, outRoot, env);
      console.log(JSON.stringify({
        schemaVersion: '1.0',
        jobId: res.record.jobId,
        status: 'ok',
        stage: 'done',
        code: 'OK',
        artifacts: {
          videoPath: res.record.videoPath,
          manifestPath: res.manifestPath,
          durationSec: res.verifyRes.durationSec,
          fileSizeBytes: res.verifyRes.fileSizeBytes,
        },
      }));
      process.exit(0);
    }

    if (cmd === 'batch') {
      const jobsFile = path.resolve(flags.jobs || '');
      const workRoot = path.resolve(flags.work || 'work');
      const outRoot = path.resolve(flags.out || 'out');
      const batchId = flags.batchId || `batch-${Date.now()}`;
      const format = flags.format || 'csv';
      if (!fs.existsSync(jobsFile)) {
        throw new PipelineError(10, 'batch', 'JOBS_FILE_NOT_FOUND', `批量任务文件不存在: ${jobsFile}`);
      }
      const lines = fs.readFileSync(jobsFile, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const completed = [];
      for (const jobPathLine of lines) {
        const res = await runSingleJob(path.resolve(jobPathLine), workRoot, outRoot, env);
        completed.push(res.record);
      }
      const batchDir = path.join(outRoot, batchId);
      const manifestFiles = writeImportManifest(batchDir, completed, format);
      console.log(JSON.stringify({
        schemaVersion: '1.0',
        batchId,
        status: 'ok',
        stage: 'batch',
        code: 'OK',
        artifacts: {
          count: completed.length,
          ...manifestFiles,
          videos: completed.map((c) => c.videoPath),
        },
      }));
      process.exit(0);
    }

    throw new PipelineError(10, 'cli', 'INVALID_COMMAND', '用法: node cli.mjs <image|capture|run|batch> [flags]');
  } catch (err) {
    const exitCode = err instanceof PipelineError ? err.exitCode : 50;
    const payload = {
      schemaVersion: '1.0',
      status: 'error',
      stage: err instanceof PipelineError ? err.stage : 'unknown',
      code: err instanceof PipelineError ? err.code : 'UNHANDLED_ERROR',
      message: err.message,
      detail: err instanceof PipelineError ? err.detail : null,
    };
    console.log(JSON.stringify(payload));
    console.error(`[ERROR exit=${exitCode}] ${err.message}`);
    process.exit(exitCode);
  }
}

main();
