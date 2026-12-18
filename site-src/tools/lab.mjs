// Headless Chrome on the GPU plus a small static server for the repo root. Used for stills, tests and recordings.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, writeFileSync, createReadStream, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.mp4': 'video/mp4', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.vtt': 'text/vtt' };

export async function serve(port = 8801) {
  const srv = createServer((req, res) => {
    if (req.url === '/lab') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<!doctype html><title>lab</title>'); }
    let p = normalize(decodeURIComponent(req.url.split('?')[0]));
    if (p === '/') p = '/index.html';
    const file = join(ROOT, p);
    try {
      const st = statSync(file);
      if (!st.isFile()) throw 0;
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Content-Length': st.size });
      createReadStream(file).pipe(res);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => srv.listen(port, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${port}`, close: () => srv.close() };
}

export async function chrome(port = 9380, flags = []) {
  const proc = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'lab-'))}`, ...flags, 'about:blank'], { stdio: 'ignore' });
  let ws, id = 0;
  const pending = new Map(), errors = [], listeners = {};
  for (let i = 0; i < 80 && !ws; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const page = list.find((x) => x.type === 'page');
      if (page) { ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; }); }
    } catch {}
    if (!ws) await sleep(250);
  }
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); return; }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description?.slice(0, 300) || d.params.exceptionDetails.text);
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(`${d.params.entry.text} ${d.params.entry.url || ''}`);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.value || a.description).join(' ').slice(0, 300));
    listeners[d.method]?.(d.params);
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.result?.exceptionDetails) errors.push(r.result.exceptionDetails.exception?.description?.slice(0, 300));
    return r.result?.result?.value;
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  /* Nothing a test does reaches Whop: the pixel's requests and any whop.com page are caught here, recorded in
     `net`, and answered locally. With realPixel on, the pixel's own script (s.js) is loaded for real so its
     page-view request can be inspected, but even then the request itself is only recorded. */
  const net = [];
  let realPixel = false;
  listeners['Fetch.requestPaused'] = (p) => {
    const u = p.request.url;
    net.push({ url: u, method: p.request.method, body: p.request.postData || '', type: p.resourceType });
    if (realPixel && /^https:\/\/t\.whop\.tw\/s\.js/.test(u)) return send('Fetch.continueRequest', { requestId: p.requestId });
    const pixel = /\/\/t\.whop\.tw\//.test(u);
    return send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: pixel ? (/\/s\.js/.test(u) ? 200 : 204) : 200,
      responseHeaders: [{ name: 'Content-Type', value: pixel ? 'text/javascript' : 'text/html' }, { name: 'Access-Control-Allow-Origin', value: '*' }],
      body: pixel ? '' : Buffer.from('<!doctype html><title>stub</title>whop checkout stub').toString('base64') });
  };
  await send('Fetch.enable', { patterns: [{ urlPattern: '*://t.whop.tw/*' }, { urlPattern: '*://whop.com/*' }, { urlPattern: '*://*.whop.com/*' }] });
  const size = async (width, height, { dpr = 1, mobile = width < 800 } = {}) => {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: dpr, mobile });
    await send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
  };
  const go = async (url, wait = 2500) => { await send('Page.navigate', { url }); await sleep(wait); };
  const shot = async (file, clip) => {
    const r = await send('Page.captureScreenshot', clip ? { format: 'jpeg', quality: 82, captureBeyondViewport: true, clip: { scale: 1, ...clip } } : { format: 'jpeg', quality: 82 });
    writeFileSync(file, Buffer.from(r.result.data, 'base64'));
  };
  return { send, ev, size, go, shot, errors, net, realPixel: (on) => { realPixel = on; }, on: (m, f) => (listeners[m] = f), close: () => { try { ws.close(); } catch {} proc.kill(); } };
}
