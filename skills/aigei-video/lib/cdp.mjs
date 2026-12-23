import { PipelineError } from './env.mjs';

export class CdpClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('CDP websocket connect timeout')), 10000);
      this.ws.addEventListener('open', () => { clearTimeout(timer); resolve(); });
      this.ws.addEventListener('error', (err) => { clearTimeout(timer); reject(err); });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(typeof ev.data === 'string' ? ev.data : Buffer.from(ev.data).toString('utf8'));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
        else resolve(msg.result);
      } else if (msg.method && this.listeners.has(msg.method)) {
        for (const fn of this.listeners.get(msg.method)) {
          try { fn(msg.params); } catch {}
        }
      }
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(fn);
    return () => this.listeners.get(method)?.delete(fn);
  }

  send(method, params = {}, timeoutMs = 20000) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout on ${method}`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async eval(expression, awaitPromise = true) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'JS eval error');
    }
    return res.result?.value;
  }

  close() {
    try { this.ws?.close(); } catch {}
  }
}

export async function openCdpTab(debugUrl, initialUrl = 'about:blank') {
  const base = debugUrl.replace(/\/+$/, '');
  let target;
  try {
    const res = await fetch(`${base}/json/new?${encodeURIComponent(initialUrl)}`, { method: 'PUT' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    target = await res.json();
  } catch (err) {
    throw new PipelineError(10, 'cdp', 'CHROME_UNAVAILABLE', `无法连接专用 Chrome (${base})，请先启动 start-agent-chrome.ps1: ${err.message}`);
  }
  const client = new CdpClient(target.webSocketDebuggerUrl);
  const tab = {
    client,
    targetId: target.id,
    async dispose() {
      client.close();
      try { await fetch(`${base}/json/close/${target.id}`); } catch {}
    },
  };
  try {
    await client.connect();
    await client.send('Page.enable');
    await client.send('Runtime.enable');
    return tab;
  } catch (error) {
    await tab.dispose();
    throw error;
  }
}
