import { candidateCodes } from './rights.mjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { PipelineError } from './env.mjs';
import { openCdpTab } from './cdp.mjs';
import { decodeAudioToFloat32Stereo } from './audio-util.mjs';

function sha256File(filePath) {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * 驱动专用 Chrome（127.0.0.1:9223）真实检索爱给网音效/配乐：
 * - 截取干净的搜索结果竖版截图
 * - 串行点击每个候选卡片的 .audio-player-btn，强绑定真实音频 URL 并下载校验
 * - 产出 workDir/capture.json（单一事实来源）
 */
export async function captureAigeiAssets({ queries, workDir, env }) {
  if (!Array.isArray(queries) || queries.length === 0) {
    throw new PipelineError(10, 'capture', 'INVALID_QUERIES', 'queries 必须为非空数组');
  }
  const assetsDir = path.join(workDir, 'captured');
  fs.mkdirSync(assetsDir, { recursive: true });

  const tab = await openCdpTab(env.chromeDebugUrl, 'about:blank');
  const { client } = tab;
  const captured = [];
  const searchShots = [];

  try {
    await client.send('Network.enable');
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 1120,
      height: 1180,
      deviceScaleFactor: 1,
      mobile: false,
    });

    for (let qi = 0; qi < queries.length; qi++) {
      const q = queries[qi];
      const kind = q.kind === 'music' ? 'music' : 'sound';
      const keyword = String(q.query || '').trim();
      const limit = Math.max(1, Math.min(Number(q.limit || 2), 5));
      if (!keyword) continue;

      const searchUrl = `https://www.aigei.com/s?type=${kind}&q=${encodeURIComponent(keyword)}`;
      console.error(`[capture] 搜索 (${kind}): ${keyword} -> ${searchUrl}`);
      await client.send('Page.navigate', { url: searchUrl });

      // 等待结果卡片渲染
      let ready = false;
      for (let i = 0; i < 30; i++) {
        const count = await client.eval(`document.querySelectorAll('.unit-container-audio-item').length`);
        if (count > 0) { ready = true; break; }
        await sleep(350);
      }
      if (!ready) {
        throw new PipelineError(20, 'capture', 'NO_SEARCH_RESULTS', `爱给网搜索无结果: kind=${kind}, q=${keyword}`);
      }
      await sleep(700);

      // 隐藏可能遮挡的浮层/弹窗并截取搜索结果区域（供第 2 段竖版卡片展示）
      await client.eval(`(() => {
        document.querySelectorAll('.modal, .popup, [class*="ad-float"], [class*="guide-pop"]').forEach(el => {
          if (el.offsetHeight > 0 && el.style) el.style.display = 'none';
        });
        window.scrollTo(0, 0);
        return true;
      })()`);
      await sleep(250);

      const shotFile = path.join(assetsDir, `search_${qi}_${kind}.png`);
      const shotRes = await client.send('Page.captureScreenshot', {
        format: 'png',
        clip: { x: 0, y: 0, width: 1120, height: 1140, scale: 1 },
      });
      fs.writeFileSync(shotFile, Buffer.from(shotRes.data, 'base64'));
      const shotSha = sha256File(shotFile);
      searchShots.push({
        index: qi,
        kind,
        query: keyword,
        heading: q.heading || (kind === 'music' ? `搜${keyword}配乐` : `搜${keyword}音效`),
        screenshotPath: shotFile,
        sha256: shotSha,
      });

      // 先按作品本身的许可筛选，保留原始卡片下标用于点击
      const cardMetaList = await client.eval(`(() => {
        const cards = Array.from(document.querySelectorAll('.unit-container-audio-item'));
        return cards.map((card, idx) => {
          const a = card.querySelector('.item-view-url a');
          const license = card.querySelector('.license[unitlicensewin]');
          const authorEl = card.querySelector('[class*="author"], [class*="user"], [class*="creator"], a[href*="/u/"], a[href*="/user/"]');
          let author = authorEl ? authorEl.innerText.trim() : null;
          if (author) author = author.replace(/^授权方[：:]\\s*/, '').trim();
          return {
            idx,
            licenseCode: license?.getAttribute('unitlicensewin'),
            licenseLabel: license?.innerText.trim(),
            title: a ? a.innerText.trim() : '',
            detailUrl: a ? a.href : '',
            author: author || null,
          };
        }).filter(m => m.title && m.detailUrl && m.licenseLabel && ${JSON.stringify(candidateCodes)}.includes(m.licenseCode)).slice(0, ${limit});
      })()`);

      // 串行点击试听按钮，强绑定每次点击产生的真实音频网络请求
      for (const meta of cardMetaList) {
        if (!meta.title || !meta.detailUrl) continue;
        let audioUrl = null;
        const off = client.on('Network.requestWillBeSent', (params) => {
          const url = params?.request?.url || '';
          if (/\.(mp3|wav|m4a|ogg)(\?|$)/i.test(url) && url.includes('aigei.com')) {
            audioUrl = url;
          }
        });

        try {
          await client.eval(`(() => {
            const cards = document.querySelectorAll('.unit-container-audio-item');
            const card = cards[${meta.idx}];
            if (!card || card.querySelector('.item-view-url a')?.href !== ${JSON.stringify(meta.detailUrl)} ||
                card.querySelector('.license[unitlicensewin]')?.getAttribute('unitlicensewin') !== ${JSON.stringify(meta.licenseCode)}) return false;
            card.scrollIntoView({ block: 'center' });
            const btn = card.querySelector('.audio-player-btn');
            if (!btn) return false;
            btn.click();
            return true;
          })()`);

          for (let w = 0; w < 25 && !audioUrl; w++) {
            await sleep(200);
          }
          // 再次点击暂停，避免干扰下一条采集
          await client.eval(`(() => {
            const card = document.querySelectorAll('.unit-container-audio-item')[${meta.idx}];
            const btn = card?.querySelector('.audio-player-btn');
            if (btn) btn.click();
          })()`).catch(() => {});
        } finally {
          off();
        }

        if (!audioUrl) {
          console.error(`[capture] 警告: 未捕获到试听音频 URL，跳过 -> ${meta.title}`);
          continue;
        }

        const resp = await fetch(audioUrl, {
          headers: {
            Referer: searchUrl,
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          },
        });
        if (!resp.ok) {
          console.error(`[capture] 警告: 音频下载失败 HTTP ${resp.status} -> ${meta.title}`);
          continue;
        }
        const audioBuf = Buffer.from(await resp.arrayBuffer());
        const assetId = `${kind}_${qi}_${meta.idx}`;
        const audioPath = path.join(assetsDir, `${assetId}.mp3`);
        fs.writeFileSync(audioPath, audioBuf);

        // 立刻用 FFmpeg 真实解码校验音频完整性与时长
        const decoded = decodeAudioToFloat32Stereo(env.ffmpegPath, audioPath);
        if (decoded.durationMs < 500) {
          console.error(`[capture] 警告: 音频过短 (${decoded.durationMs}ms)，跳过 -> ${meta.title}`);
          continue;
        }

        captured.push({
          assetId,
          kind,
          query: keyword,
          title: meta.title,
          licenseCode: meta.licenseCode,
          licenseLabel: meta.licenseLabel,
          author: meta.author,
          detailUrl: meta.detailUrl,
          capturedAt: new Date().toISOString(),
          screenshotPath: shotFile,
          audioPath,
          durationMs: decoded.durationMs,
          sha256: sha256File(audioPath),
        });
        console.error(`[capture] 已捕获 ${assetId}: ${meta.title} (${(decoded.durationMs / 1000).toFixed(1)}s, author=${meta.author || '爱给网'})`);
      }
    }
  } finally {
    await tab.dispose();
  }

  if (captured.length === 0) {
    throw new PipelineError(20, 'capture', 'EMPTY_CAPTURE', '未找到带免费商用候选标签且可解码的音频，请换关键词或核对页面');
  }

  const captureData = {
    schemaVersion: '1.0',
    capturedAt: new Date().toISOString(),
    searchShots,
    assets: captured,
  };
  const captureJsonPath = path.join(workDir, 'capture.json');
  fs.writeFileSync(captureJsonPath, JSON.stringify(captureData, null, 2), 'utf8');
  return { captureJsonPath, captureData };
}
