#!/usr/bin/env node
// Rebuilds the sample report and captures the six images used in the README, into docs/images:
//   card.png             the summary card, 380 CSS px wide
//   report-dates.png     the interactive report with the Dates tab open, 380 CSS px wide
//   report-options.png   the interactive report with the Options tab open, 380 CSS px wide
//   page-deal.png        the full page on a 390 CSS px phone screen, at the Deal section
//   page-dates.png       the same, at the Dates section
//   page-fuel.png        the same, at the Fuel section
//
//   npm run screenshots
//   node tools/make-screenshots.mjs --no-build    capture docs/demo as it is
//
// Needs Chrome, Chromium or Edge. Set BROWSER_PATH to choose the browser yourself.
// Everything shown comes from assets/report-sample.json, which uses invented companies.
//
// One subject per image, and no text of the tooling's own: captions live in the README.
// Every image shares one frame (tools/frame.css): the subject on the brand charcoal with a one-pixel
// edge, the same padding and corner radius, and transparent corners. A chat image is 400 CSS px wide
// (380 plus the frame), so at width="400" in the README the report is shown at its real size.
// The images are dark only. The browser is told to report a dark color scheme, which is how a dark
// chat gets the fragments' own dark colors, and the full page is given its own data-theme="dark".
// Each page checks that it came out dark and reports its size; nothing here guesses a height.
// The three phone screens share one height, chosen so that the pinned bottom bar never cuts a row;
// to get there a few px of a section's empty top padding may slide under the pinned header.
//
// The browser is driven over its debugging pipe (no port, no packages), captured at 2x, and always closed.

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const demo = path.join(root, 'docs', 'demo');
const images = path.join(root, 'docs', 'images');
const TYPES = { '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.css': 'text/css', '.js': 'text/javascript' };
const SCALE = 2;
const SCREEN = 760;      // the phone screen height to aim for, in CSS px
const LIMIT = 120000;    // the whole capture must finish within this many ms

// width is the image's width in CSS px: the subject plus 9 px of padding and a 1 px edge on each side
// (the phone adds a 6 px bezel on each side).
const SHOTS = [
  { file: 'card.png', page: 'frame-chat.html?f=summary', width: 400 },
  { file: 'report-dates.png', page: 'frame-chat.html?f=widget&tab=dates', width: 400 },
  { file: 'report-options.png', page: 'frame-chat.html?f=widget&tab=opts', width: 400 },
  { file: 'page-deal.png', page: 'frame-phone.html?s=deal', width: 422, phone: true },
  { file: 'page-dates.png', page: 'frame-phone.html?s=dates', width: 422, phone: true },
  { file: 'page-fuel.png', page: 'frame-phone.html?s=fuel', width: 422, phone: true },
];
// Images from the earlier README layout. They are removed once the six new ones are in place.
const RETIRED = ['inline-summary.png', 'inline-app.png', 'showcase.png'];

// How a phone's bottom edge can land (see grade in tools/frame-phone.html), and what each costs when a height is chosen.
const EDGES = { clear: { cost: 0, words: 'in a gap' }, tight: { cost: 10, words: 'in a narrow gap' }, row: { cost: 30, words: 'between two rows of a card' } };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function findBrowser() {
  const candidates = [
    process.env.BROWSER_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/microsoft-edge',
  ].filter(Boolean);
  return candidates.find((candidate) => fs.existsSync(candidate));
}

// Serves the repo on a loopback port the system picks, so nothing already running is disturbed.
function serve() {
  const server = http.createServer((req, res) => {
    let rel = '';
    try { rel = decodeURIComponent(req.url.split('?')[0].split('#')[0]); } catch (error) { rel = ''; }
    const file = path.resolve(root, '.' + path.posix.normalize('/' + rel));
    const inside = file === root || file.startsWith(root + path.sep);
    if (!inside || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', () => resolve(server)); });
}

// Starts the browser with its debugging pipe on file descriptors 3 and 4. Messages are JSON, each ended by a NUL.
function launch(browser, profile) {
  const child = spawn(browser, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--disable-lcd-text', '--force-color-profile=srgb', `--force-device-scale-factor=${SCALE}`, '--remote-debugging-pipe', `--user-data-dir=${profile}`, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
  const [, , , toBrowser, fromBrowser] = child.stdio;
  const pending = new Map();
  let last = 0;
  let text = '';
  const drop = (error) => { for (const call of pending.values()) { clearTimeout(call.timer); call.reject(error); } pending.clear(); };
  fromBrowser.setEncoding('utf8');
  fromBrowser.on('data', (chunk) => {
    text += chunk;
    for (let end = text.indexOf('\0'); end >= 0; end = text.indexOf('\0')) {
      const message = JSON.parse(text.slice(0, end));
      text = text.slice(end + 1);
      const call = message.id && pending.get(message.id);
      if (!call) continue;
      pending.delete(message.id);
      clearTimeout(call.timer);
      if (message.error) call.reject(new Error(`${call.method}: ${message.error.message}`)); else call.resolve(message.result);
    }
  });
  toBrowser.on('error', () => {});
  fromBrowser.on('error', () => {});
  child.on('error', (error) => drop(new Error(`the browser did not start: ${error.message}`)));
  child.on('exit', () => drop(new Error('the browser closed before it answered')));
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    if (child.exitCode !== null || child.signalCode !== null) { reject(new Error('the browser is not running')); return; }
    const id = ++last;
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`${method} got no answer in 30 s`)); }, 30000);
    pending.set(id, { resolve, reject, timer, method });
    toBrowser.write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });
  return { child, send };
}

// Reads a PNG held in memory: its size, and the alpha of its top-left pixel (0 when the corner is transparent).
function readPng(data) {
  if (data.length < 64 || data.readUInt32BE(0) !== 0x89504e47 || data.readUInt32BE(4) !== 0x0d0a1a0a) return null;
  const info = { width: data.readUInt32BE(16), height: data.readUInt32BE(20), cornerAlpha: 255 };
  const rgba = data[24] === 8 && data[25] === 6;
  const parts = [];
  for (let at = 8; at + 12 <= data.length;) {
    const size = data.readUInt32BE(at);
    const type = data.toString('latin1', at + 4, at + 8);
    if (type === 'IDAT') parts.push(data.subarray(at + 8, at + 8 + size));
    at += 12 + size;
  }
  // In the first row every filter leaves the first pixel as it is, so byte 4 of the stream is its alpha.
  if (rgba && parts.length) { try { info.cornerAlpha = zlib.inflateSync(Buffer.concat(parts))[4]; } catch (error) { /* an unreadable stream fails the size check instead */ } }
  return info;
}

const browser = findBrowser();
if (!browser) { console.error('No Chrome, Chromium or Edge found. Set BROWSER_PATH.'); process.exit(1); }

if (!process.argv.includes('--no-build')) {
  const build = spawnSync(process.execPath, [path.join(root, 'skills', 'rental-finder', 'scripts', 'build-report.mjs'), path.join(root, 'skills', 'rental-finder', 'assets', 'report-sample.json'), '--out', demo], { encoding: 'utf8' });
  if (build.status !== 0) { console.error(build.stderr || 'The sample report did not build.'); process.exit(1); }
}
for (const file of ['summary.html', 'widget.html', 'index.html']) {
  if (!fs.existsSync(path.join(demo, file))) { console.error(`docs/demo/${file} is missing. Run "npm run sample".`); process.exit(1); }
}

let server = null;
let chrome = null;
let profile = '';
let failed = 0;
const fail = (file, why) => { failed++; console.log(`FAIL ${file}  ${why}`); };

async function capture() {
  server = await serve();
  const base = `http://127.0.0.1:${server.address().port}/tools/`;
  profile = fs.mkdtempSync(path.join(os.tmpdir(), 'rental-finder-shots-'));
  chrome = launch(browser, profile);
  const { send } = chrome;
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const page = (method, params) => send(method, params, sessionId);
  await page('Page.enable');
  await page('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await page('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  const resize = (width, height) => page('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 0, mobile: false });
  const evaluate = async (expression) => {
    const answer = await page('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (answer.exceptionDetails) throw new Error(answer.exceptionDetails.text || 'the page threw an error');
    return answer.result.value;
  };
  // Opens a tools page and waits for what it reports once it has laid out (see window.shotReady in the pages).
  const open = async (url) => {
    await resize(600, 1000);
    const gone = await page('Page.navigate', { url });
    if (gone.errorText) throw new Error(`${url}: ${gone.errorText}`);
    const until = Date.now() + 20000;
    for (;;) {
      let report = null;
      try { report = await evaluate(`location.href === ${JSON.stringify(url)} && window.shotReady ? window.shotReady : null`); } catch (error) { /* the page was still changing; ask again */ }
      if (report) return report;
      if (Date.now() > until) throw new Error(`${url} did not report that it was ready`);
      await sleep(100);
    }
  };

  // The phone screens share one height. Each page lists the heights at which its pinned bottom bar falls in a gap,
  // as [height, trim, grade]: "trim" is how many px of the section's empty top padding go under the header for
  // that height to work, and the grade is "clear" (the edge is in a gap with room to spare), "tight" (in a gap,
  // nothing sliced) or "row" (between two rows inside a card). The height taken is the one closest to SCREEN,
  // counting each trimmed px as one, a "tight" edge as ten and a "row" edge as thirty. If no height suits every
  // phone, each takes its own, as close together as they can be, and a note says so: three images of unequal
  // height sit unevenly in a row.
  const plan = new Map();
  const phones = [];
  for (const shot of SHOTS.filter((entry) => entry.phone)) {
    const report = await open(base + shot.page);
    if (report.error) fail(shot.file, report.error);
    else if (!report.fits.length) fail(shot.file, 'no screen height gives this phone a clean bottom edge');
    else phones.push({ shot, fits: report.fits });
  }
  if (phones.length) {
    const weigh = (fit, aim) => Math.abs(fit[0] - aim) + fit[1] + (EDGES[fit[2]] || EDGES.row).cost;
    let least = Infinity;
    for (const [height] of phones[0].fits) {
      const fits = phones.map((phone) => phone.fits.find((fit) => fit[0] === height));
      if (fits.includes(undefined)) continue;
      const cost = Math.max(...fits.map((fit) => weigh(fit, SCREEN)));
      if (cost < least) { least = cost; phones.forEach((phone, index) => plan.set(phone.shot.file, fits[index])); }
    }
    if (!plan.size) {
      const all = phones.flatMap((phone) => phone.fits.map((fit) => fit[0]));
      for (let aim = Math.min(...all); aim <= Math.max(...all); aim++) {
        const fits = phones.map((phone) => phone.fits.reduce((best, fit) => (weigh(fit, aim) < weigh(best, aim) ? fit : best)));
        const heights = fits.map((fit) => fit[0]);
        const cost = 100 * (Math.max(...heights) - Math.min(...heights)) + Math.abs(aim - SCREEN);
        if (cost < least) { least = cost; phones.forEach((phone, index) => plan.set(phone.shot.file, fits[index])); }
      }
      console.log(`note the phone screens could not share one height; they are ${phones.map((phone) => plan.get(phone.shot.file)[0]).join(', ')} px tall`);
    }
  }

  fs.mkdirSync(images, { recursive: true });
  for (const shot of SHOTS) {
    const fit = plan.get(shot.file);
    if (shot.phone && !fit) continue;
    const out = path.join(images, shot.file);
    try {
      const report = await open(base + shot.page + (fit ? `&h=${fit[0]}&trim=${fit[1]}` : ''));
      if (report.error) { fail(shot.file, report.error); continue; }
      if (report.note) console.log(`note ${shot.file}  ${report.note}`);
      const { width, height } = report;
      if (width !== shot.width || !Number.isInteger(height) || height < 100) { fail(shot.file, `the page laid out at ${width} x ${height} CSS px, expected ${shot.width} wide and a whole number tall`); continue; }
      // Size the browser to the frame, make sure the frame did not move, then capture exactly that box.
      await resize(width, height);
      const again = await evaluate('new Promise((resolve) => setTimeout(() => resolve(window.shotSize()), 120))');
      if (again.width !== width || again.height !== height) { fail(shot.file, `the page changed size while it was being captured (${again.width} x ${again.height})`); continue; }
      const { data } = await page('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height, scale: 1 }, captureBeyondViewport: false });
      const png = Buffer.from(data, 'base64');
      const info = readPng(png);
      if (!info || info.width !== width * SCALE || info.height !== height * SCALE) { fail(shot.file, `the capture is ${info ? `${info.width} x ${info.height}` : 'not a PNG'}, expected ${width * SCALE} x ${height * SCALE}`); continue; }
      if (info.cornerAlpha !== 0) { fail(shot.file, 'the corner of the capture is not transparent'); continue; }
      fs.writeFileSync(out, png);
      const saved = fs.existsSync(out) && fs.statSync(out).size === png.length && png.length > 1000 ? readPng(fs.readFileSync(out)) : null;
      if (!saved || saved.width !== shot.width * SCALE) { fail(shot.file, 'the file was not written whole'); continue; }
      console.log(`ok   ${shot.file}  ${saved.width} x ${saved.height} px, ${png.length} bytes${fit ? `, ${fit[0]} px screen${fit[1] ? `, ${fit[1]} px of top padding under the header` : ''}, bottom edge ${(EDGES[report.edge] || EDGES.row).words}` : ''}`);
    } catch (error) {
      fail(shot.file, error.message);
    }
  }
  if (!failed) for (const file of RETIRED) fs.rmSync(path.join(images, file), { force: true });
}

// Closes the browser this script started, the server and the temporary profile, whatever happened above.
async function stop() {
  if (chrome) {
    const { child, send } = chrome;
    const exited = new Promise((resolve) => { if (child.exitCode !== null || child.signalCode !== null) resolve(); else child.once('exit', resolve); });
    send('Browser.close').catch(() => {});
    await Promise.race([exited, sleep(5000)]);
    if (child.exitCode === null && child.signalCode === null) { child.kill(); await Promise.race([exited, sleep(3000)]); }
  }
  if (server) { if (server.closeAllConnections) server.closeAllConnections(); await new Promise((resolve) => server.close(resolve)); }
  if (profile) { try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }); } catch (error) { /* the system clears its temp folder later */ } }
}

const guard = setTimeout(() => {
  console.error(`The capture did not finish in ${LIMIT / 1000} s.`);
  if (chrome) chrome.child.kill();
  process.exit(1);
}, LIMIT);
try {
  await capture();
} catch (error) {
  failed++;
  console.error(`The capture stopped: ${error.message}`);
} finally {
  await stop();
  clearTimeout(guard);
}
process.exit(failed ? 1 : 0);
