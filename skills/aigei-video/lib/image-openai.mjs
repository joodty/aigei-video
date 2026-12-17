import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { PipelineError, setting } from './env.mjs';

const model = setting('OPENAI_IMAGE_MODEL') || 'gpt-image-2.6-sunburst';
const endpoint = 'https://api.openai.com/v1/images/generations';
const layout = 'Create ONE 9:16 portrait image with exactly four equal 9:16 illustrated panels in a 2 by 2 grid. No margins, lines or gutters. Split precisely at 50% width and height. Each quadrant is independent, no overlaps. Order: top left, top right, bottom left, bottom right. Original cinematic Chinese manhua, consistent characters, vivid lighting, crisp details. Center each focal point. No words, letters or logos.';

function getImageKey() {
  if (setting('OPENAI_API_KEY')?.trim()) return setting('OPENAI_API_KEY').trim();
  if (process.platform === 'win32' && process.env.LOCALAPPDATA &&
      fs.existsSync(path.join(process.env.LOCALAPPDATA, 'aigei-manju', 'openai.dpapi'))) {
    const script = `$ErrorActionPreference='Stop'
      $s=Get-Content -LiteralPath (Join-Path $env:LOCALAPPDATA 'aigei-manju/openai.dpapi') -Raw | ConvertTo-SecureString
      try { [Console]::Write(([Net.NetworkCredential]::new('', $s)).Password) } finally { $s.Dispose() }`;
    const shell = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0');
    const result = spawnSync(path.join(shell, 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', script],
      { encoding: 'utf8', windowsHide: true, timeout: 15000, env: { ...process.env, PSModulePath: path.join(shell, 'Modules') } });
    if (result.status === 0 && result.stdout.trim()) return result.stdout.trim();
  }
  throw new PipelineError(10, 'image', 'MISSING_OPENAI_KEY', '请配置 OPENAI_API_KEY 或当前 Windows 用户的加密凭据。');
}

async function requestImage(body) {
  const apiKey = getImageKey();
  let response, payload;
  try {
    response = await fetch(endpoint, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(300000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + apiKey },
      body: JSON.stringify(body),
    });
    if (response.ok) payload = await response.json();
  } catch {
    throw new PipelineError(21, 'image', 'IMAGE_NETWORK_ERROR', '生图请求或响应读取失败，未自动重试，请先核实请求状态。');
  }
  if (!response.ok) {
    throw new PipelineError(21, 'image', 'IMAGE_HTTP_ERROR', 'OpenAI 生图失败 HTTP ' + response.status,
      { model, requestId: response.headers.get('x-request-id') });
  }
  return {
    bytes: Buffer.from(payload?.data?.[0]?.b64_json || '', 'base64'),
    requestId: response.headers.get('x-request-id'), usage: payload?.usage,
  };
}

export function gifRequest(prompt) {
  return { model, size:'512x512', quality:'medium', output_format:'gif', n:1,
    frame_count:16, frame_duration_ms:150, prompt };
}

export async function requestGif(prompt) {
  const result = await requestImage(gifRequest(prompt));
  const b = result.bytes;
  if (b.length < 13 || !/^GIF8[79]a$/.test(b.toString('ascii',0,6)) ||
      b.readUInt16LE(6) !== 512 || b.readUInt16LE(8) !== 512 || b.at(-1) !== 0x3b) {
    throw new PipelineError(21, 'image', 'INVALID_GIF', '返回内容不是完整的 512×512 GIF。');
  }
  return result;
}

async function requestPng(body) {
  const { bytes: png } = await requestImage(body);
  if (png.length < 32 || png.subarray(0,8).toString('hex') !== '89504e470d0a1a0a' ||
      png.readUInt32BE(16) !== 1440 || png.readUInt32BE(20) !== 2560 ||
      png.subarray(-8).toString('hex') !== '49454e44ae426082') {
    throw new PipelineError(21, 'image', 'INVALID_IMAGE', '返回内容不是完整的 1440×2560 PNG。');
  }
  return png;
}

export async function generateStoryboard({ imagePrompt, workDir, ffmpegPath }) {
  if (typeof imagePrompt !== 'string' || !imagePrompt.trim()) {
    throw new PipelineError(10, 'image', 'MISSING_PROMPT', '请按左上、右上、左下、右下提供四格场景描述。');
  }
  const body = { model, size: '1440x2560', quality: 'medium', output_format: 'png', n: 1,
    prompt: layout + '\n' + imagePrompt.trim() };
  const hash = createHash('sha256').update(JSON.stringify(body)).digest('hex').slice(0,20);
  const dir = path.resolve(workDir, 'images', hash);
  fs.mkdirSync(dir, { recursive: true });
  const gridPath = path.join(dir, 'quad.png');
  const panelPaths = [1,2,3,4].map(n => path.join(dir, 'panel-' + n + '.jpg'));
  const cached = fs.existsSync(gridPath);
  if (!cached) {
    const temp = gridPath + '.' + randomUUID();
    fs.writeFileSync(temp, await requestPng(body), { flag: 'wx' });
    fs.renameSync(temp, gridPath);
  }
  for (const [i, panel] of panelPaths.entries()) {
    if (cached && fs.existsSync(panel) && fs.statSync(panel).size > 512) continue;
    const crop = 'crop=702:1248:' + (i % 2 * 720 + 9) + ':' + (Math.floor(i / 2) * 1280 + 16);
    const result = spawnSync(ffmpegPath, ['-nostdin','-v','error','-i',gridPath,
      '-vf',crop + ',scale=720:1280:flags=lanczos','-frames:v','1','-q:v','2','-f','mjpeg','pipe:1'],
      { windowsHide:true, maxBuffer:8*1024*1024 });
    if (result.status !== 0 || result.stdout.length < 512) {
      throw new PipelineError(21, 'image', 'IMAGE_CROP_FAILED', '分镜裁切失败，原图已保留，重跑可复用。');
    }
    fs.writeFileSync(panel, result.stdout);
  }
  return { model, cached, gridPath, panelPaths, heroPath: panelPaths[3] };
}
