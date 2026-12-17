import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const SKILL_ROOT = path.resolve(__dirname, '..');

function readSettings() {
  const values = Object.create(null);
  const local = path.join(SKILL_ROOT, '.env');
  const envPath = fs.existsSync(local) ? local : path.resolve(SKILL_ROOT, '../aigei-manju/.env');
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const idx = line.indexOf('=');
      if (idx <= 0) continue;
      const k = line.slice(0, idx).trim();
      const v = line.slice(idx + 1).trim().replace(/^["']|["']$/g, '');
      values[k] = v;
    }
  }
  return values;
}

const settings = readSettings();
export const setting = key => process.env[key] || settings[key];
const bundled = path.resolve(SKILL_ROOT, '../../work/video-tools/ffmpeg-7.1/ffmpeg.exe');
export const ffmpeg = setting('AIGEI_FFMPEG') || (fs.existsSync(bundled) ? bundled : setting('FFMPEG_PATH') || 'ffmpeg');
export const androidHome = setting('AIGEI_ANDROID_HOME') || 'D:/Programs/AigeiAndroid';

export function loadEnv() {
  // Keep legacy scripts that explicitly load their environment working.
  for (const [key, value] of Object.entries(settings)) {
    if (!process.env[key]) process.env[key] = value;
  }
  return {
    doubaoApiKey: setting('DOUBAO_API_KEY') || '',
    doubaoModelId: setting('DOUBAO_MODEL_ID') || 'doubao-seed-tts-3.0',
    ffmpegPath: ffmpeg,
    chromeDebugUrl: setting('CHROME_DEBUG_URL') || 'http://127.0.0.1:9223',
  };
}

export class PipelineError extends Error {
  constructor(exitCode, stage, code, message, detail = null) {
    super(message);
    this.exitCode = exitCode;
    this.stage = stage;
    this.code = code;
    this.detail = detail;
  }
}
