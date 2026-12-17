import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PipelineError } from './env.mjs';
import { decodeAudioToFloat32Stereo, analyzeLoudness } from './audio-util.mjs';

// 正式制片统一使用用户选定的 Tina 极简版，旧任务的音色、语速和指令不参与轮换。
export function manjuVoice(segment) {
  return {
    voiceType: 'multi_female_yingyujiaoxue_v3_uranus_bigtts',
    speed: Number(segment) === 1 ? 1.31 : 1.28,
    pitch: -1,
    instructions: ['用干练自信的短视频推荐语气，吐字清晰，语速略快，重读动作，催人马上去试。'],
  };
}

const QUOTA_KEYWORDS = ['quota', 'insufficient', 'balance', 'arrears', 'overdue', '欠费', '余额不足', '额度不足', 'out of credit'];

function isQuotaError(httpStatus, code, message) {
  if (httpStatus === 402) return true;
  const text = `${code || ''} ${message || ''}`.toLowerCase();
  return QUOTA_KEYWORDS.some((kw) => text.includes(kw));
}

/**
 * 唯一配音入口：字节豆包 TTS 3.0 REST 流式接口（无任何兜底，报错/欠费立即 fail-fast）
 */
export async function synthesizeDoubaoLine({
  text,
  voiceType,
  modelId,
  speed = 1.08,
  instructions,
  pitch,
  apiKey,
  cacheDir,
  ffmpegPath,
}) {
  if (!apiKey) {
    throw new PipelineError(10, 'tts', 'MISSING_DOUBAO_KEY', '缺少环境变量 DOUBAO_API_KEY');
  }
  const cleanText = String(text || '').trim();
  if (!cleanText) {
    throw new PipelineError(10, 'tts', 'EMPTY_TEXT', '待合成口播文本不能为空');
  }

  if (instructions !== undefined && (!Array.isArray(instructions) ||
      instructions.some(value => typeof value !== 'string' || !value.trim()))) {
    throw new PipelineError(10, 'tts', 'BAD_INSTRUCTIONS', 'instructions 需要使用非空字符串数组');
  }
  const direction = { instructions: instructions?.length ? instructions : undefined, pitch };
  fs.mkdirSync(cacheDir, { recursive: true });
  const hash = crypto
    .createHash('sha256')
    .update(JSON.stringify({ modelId, voiceType, speed, text: cleanText, ...direction }))
    .digest('hex')
    .slice(0, 16);
  const outPath = path.join(cacheDir, `${hash}.mp3`);

  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 256) {
    const decoded = decodeAudioToFloat32Stereo(ffmpegPath, outPath);
    const loud = analyzeLoudness(decoded.samples);
    if (decoded.durationMs > 150 && loud.activeRmsDb > -55) {
      return { path: outPath, cached: true, ...decoded, loudness: loud };
    }
  }

  const endpoint = `https://openspeech.bytedance.com/api/v3/text-to-speech/${encodeURIComponent(voiceType)}/streaming`;
  const reqId = `aigei-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  let res;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Api-Key': apiKey,
        'X-Request-Id': reqId,
      },
      body: JSON.stringify({
        model_id: modelId,
        text: cleanText,
        output_format: { format: 'mp3', sample_rate: 24000 },
        voice_settings: { speed, ...direction },
      }),
    });
  } catch (err) {
    throw new PipelineError(31, 'tts', 'DOUBAO_NETWORK_ERROR', `豆包 TTS 网络请求失败: ${err.message}`, { reqId });
  }

  const rawBody = await res.text();
  if (!res.ok) {
    let errObj = null;
    try { errObj = JSON.parse(rawBody); } catch {}
    const providerCode = errObj?.error?.code || errObj?.code || res.status;
    const providerMsg = errObj?.error?.message || errObj?.message || rawBody.slice(0, 300);
    const exitCode = isQuotaError(res.status, providerCode, providerMsg) ? 30 : 31;
    throw new PipelineError(
      exitCode,
      'tts',
      exitCode === 30 ? 'DOUBAO_QUOTA_EXCEEDED' : 'DOUBAO_API_ERROR',
      `豆包 TTS 调用失败 (HTTP ${res.status}, code=${providerCode}): ${providerMsg}`,
      { reqId, providerCode, providerMsg, httpStatus: res.status }
    );
  }

  const audioChunks = [];
  let finished = false;
  let lastError = null;
  for (const line of rawBody.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let obj;
    try {
      obj = JSON.parse(trimmed);
    } catch {
      continue;
    }
    if (obj.event === 'error' || obj.error) {
      lastError = obj.error || obj;
      break;
    }
    if (obj.audio) {
      audioChunks.push(Buffer.from(obj.audio, 'base64'));
    }
    if (obj.event === 'final' || obj.event === 'done' || obj.code === 20000000) {
      finished = true;
    }
  }

  if (lastError) {
    const pCode = lastError.code || 'STREAM_ERROR';
    const pMsg = lastError.message || JSON.stringify(lastError);
    const exitCode = isQuotaError(200, pCode, pMsg) ? 30 : 31;
    throw new PipelineError(exitCode, 'tts', exitCode === 30 ? 'DOUBAO_QUOTA_EXCEEDED' : 'DOUBAO_STREAM_ERROR', `豆包 TTS 流式返回错误: ${pMsg}`, { reqId, pCode, pMsg });
  }

  const mp3Buf = Buffer.concat(audioChunks);
  if (!finished || mp3Buf.length < 256) {
    throw new PipelineError(31, 'tts', 'DOUBAO_INCOMPLETE_AUDIO', `豆包 TTS 返回音频不完整 (finished=${finished}, bytes=${mp3Buf.length})`, { reqId });
  }

  const tmpPath = `${outPath}.tmp`;
  fs.writeFileSync(tmpPath, mp3Buf);
  const decoded = decodeAudioToFloat32Stereo(ffmpegPath, tmpPath);
  const loud = analyzeLoudness(decoded.samples);
  if (decoded.durationMs < 150 || loud.activeRmsDb <= -55) {
    try { fs.unlinkSync(tmpPath); } catch {}
    throw new PipelineError(31, 'tts', 'DOUBAO_SILENT_AUDIO', `豆包 TTS 返回静音或异常音频 (durationMs=${decoded.durationMs}, rmsDb=${loud.activeRmsDb.toFixed(1)})`, { reqId });
  }
  fs.renameSync(tmpPath, outPath);
  return { path: outPath, cached: false, ...decoded, loudness: loud };
}
