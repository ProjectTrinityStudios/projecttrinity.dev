// A full-page screenshot of one page at a set width, through Chrome's DevTools protocol.
// Usage (from the site folder, with the site served locally):
//   node tools/shoot.mjs <url> <out.png> [width]
// Width defaults to 390 (a phone, drawn as a mobile viewport); 1440 is the desktop width. A plain headless
// --screenshot cannot make a window narrower than about 500 px, so phone shots go through here.
// Exits 1 and names each file that did not load: a shot with a missing picture, font or script is taken again.
// CHROME sets the browser's path; PORT the debugging port (by default one of its own, so
// several shots can be taken at once without photographing each other's pages).
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [url, out, widthArg = '390'] = process.argv.slice(2);
if (!url || !out) { console.error('usage: node tools/shoot.mjs <url> <out.png> [width]'); process.exit(2); }
const width = Number(widthArg);
const port = Number(process.env.PORT || 20000 + process.pid % 20000);
const chrome = process.env.CHROME || (process.platform === 'win32'
  ? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
  : process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const profile = mkdtempSync(join(tmpdir(), 'shoot-'));
const browser = spawn(chrome, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, 'about:blank']);
const sleep = ms => new Promise(r => setTimeout(r, ms));

try {
  let tabs;
  for (let i = 0; i < 50 && !tabs; i++) {
    try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); } catch { await sleep(200); }
  }
  if (!tabs) throw new Error(`Chrome did not open its debugging port ${port}`);
  const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
  let next = 0; const waiting = {};
  const asked = {}, failed = [];  // every request of the page, and the ones that did not arrive
  ws.onmessage = e => { const m = JSON.parse(e.data);
    if (m.method === 'Network.requestWillBeSent') asked[m.params.requestId] = m.params.request.url;
    if (m.method === 'Network.loadingFailed' && !m.params.canceled) failed.push(`${m.params.errorText} ${asked[m.params.requestId]}`);
    if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) failed.push(`${m.params.response.status} ${m.params.response.url}`);
    if (m.id && waiting[m.id]) { waiting[m.id](m.result); delete waiting[m.id]; } };
  const send = (method, params = {}) => new Promise(r => { const id = ++next; waiting[id] = r; ws.send(JSON.stringify({ id, method, params })); });
  const run = async expression => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;

  const mobile = width <= 600;
  await send('Emulation.setDeviceMetricsOverride', { width, height: mobile ? 844 : 900, deviceScaleFactor: 1, mobile });
  await send('Page.enable');
  await send('Network.enable');
  await send('Page.navigate', { url });
  await sleep(3000);
  // Scroll to the bottom so lazy pictures load, reading the height at each step: the page can grow as they arrive.
  const pageHeight = () => run('document.documentElement.scrollHeight');
  for (let y = 0; y < await pageHeight(); y += 600) { await run(`window.scrollTo({ top: ${y}, behavior: 'instant' })`); await sleep(150); }
  for (let i = 0; i < 50 && !await run('[...document.images].every(i => i.complete)'); i++) await sleep(200);
  await run("window.scrollTo({ top: 0, behavior: 'instant' })");
  await sleep(1500);
  // Measured last, once everything has loaded, so the shot reaches the footer.
  const height = await pageHeight();
  const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height, scale: 1 } });
  writeFileSync(out, Buffer.from(shot.data, 'base64'));
  ws.close();
  console.log(`${out}: ${width} x ${height}`);
  if (failed.length) { console.error(`${failed.length} request(s) failed, so the shot is not the whole page; take it again:\n  ${failed.join('\n  ')}`); process.exitCode = 1; }
} finally {
  browser.kill();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome may still hold a file */ }
}
