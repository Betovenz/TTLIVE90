// HTTP + WebSocket server.
//   http://localhost:3939/         scene (add to TikTok LIVE Studio as a Link source, 1080×1920)
//   http://localhost:3939/control  control page (simulator, test buttons)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Game } from './game.js';
import { Simulator } from './simulator.js';
import { Voice } from './voice.js';
import { Music, MAX_BYTES } from './music.js';
import { KrathongStore } from './krathongs.js';
import { LiveConnector } from './connector.js';
import { serveAvatar, sampleAvatarSvg } from './avatars.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Secrets (GOOGLE_API_KEY for the Gemini voice) live in .env next to package.json; it is optional.
try { process.loadEnvFile(path.join(root, '.env')); } catch { /* no .env: Gemini voice stays off */ }
const PORT = Number(process.env.PORT) || 3939;

// Every folder in themes/ with a theme.json is a theme. Shared settings (timing, limits,
// character styles…) come from themes/settings.json; a theme file can override any of them.
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const settings = readJson(path.join(root, 'themes', 'settings.json'));
const THEMES = new Map();
for (const dir of fs.readdirSync(path.join(root, 'themes'), { withFileTypes: true })) {
  const file = path.join(root, 'themes', dir.name, 'theme.json');
  if (dir.isDirectory() && fs.existsSync(file)) {
    const t = { ...settings, ...readJson(file) };
    delete t.defaultTheme;
    THEMES.set(t.id, t);
  }
}
// Choices made on the control page that should survive a restart (e.g. the default scene).
const PREFS_FILE = path.join(root, 'data', 'prefs.json');
let prefs = {};
try { prefs = readJson(PREFS_FILE); } catch { /* first run: no file yet */ }
function savePrefs() {
  fs.mkdirSync(path.dirname(PREFS_FILE), { recursive: true });
  fs.writeFileSync(PREFS_FILE, JSON.stringify(prefs, null, 2) + '\n');
}
const defaultThemeId = () => (THEMES.has(prefs.defaultTheme) ? prefs.defaultTheme : settings.defaultTheme);
let theme = THEMES.get(process.env.THEME) || THEMES.get(defaultThemeId()) || [...THEMES.values()][0];
// Night market first, then the others in folder order.
const themeList = () => [...THEMES.values()]
  .sort((a, b) => (a.id === 'night-market' ? -1 : b.id === 'night-market' ? 1 : 0))
  .map((t) => ({ id: t.id, title: t.title, mode: t.mode }));

const ROUTES = { '/': 'scene/index.html', '/control': 'control/index.html' };
const PUBLIC_DIRS = ['scene', 'control', 'themes', 'music', 'sim-avatars'].map((d) => path.join(root, d) + path.sep);
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.webm': 'audio/webm',
  '.flac': 'audio/flac',
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://local');
  if (req.method === 'GET' && url.pathname === '/api/avatar') { serveAvatar(req, res, url); return; }
  const sample = /^\/sim-avatar\/(\d+)\.svg$/.exec(url.pathname);
  if (sample) {
    res.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'max-age=86400' });
    res.end(sampleAvatarSvg(Number(sample[1])));
    return;
  }
  // A YouTube link in the playlist, streamed live (nothing saved).
  if (req.method === 'GET' && url.pathname === '/api/music/yt') { music.streamLink(url.searchParams.get('v') || '', req, res); return; }
  // Music upload from the control page: raw file body, name in ?name=
  if (req.method === 'POST' && url.pathname === '/api/music/upload') {
    const chunks = [];
    let size = 0, tooBig = false;
    req.on('data', (d) => { size += d.length; if (size > MAX_BYTES) tooBig = true; else chunks.push(d); });
    req.on('end', () => {
      const error = tooBig ? 'ไฟล์ใหญ่เกิน 60 MB' : music.saveUpload(url.searchParams.get('name') || 'track', Buffer.concat(chunks));
      res.writeHead(error ? 400 : 200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: !error, error }));
    });
    return;
  }
  let rel;
  try {
    rel = ROUTES[url.pathname] ?? decodeURIComponent(url.pathname).replace(/^\/+/, '');
  } catch {
    res.writeHead(400).end();
    return;
  }
  const file = path.resolve(root, rel);
  if (!PUBLIC_DIRS.some((d) => file.startsWith(d))) {
    res.writeHead(404).end('not found');
    return;
  }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      res.writeHead(404).end('not found');
      return;
    }
    const type = MIME[path.extname(file)] || 'application/octet-stream';
    // Range requests let audio players start fast and seek (some embedded browsers need it).
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (range) {
      let start = range[1] === '' ? Math.max(0, st.size - Number(range[2])) : Number(range[1]);
      let end = range[1] !== '' && range[2] !== '' ? Number(range[2]) : st.size - 1;
      end = Math.min(end, st.size - 1);
      if (start > end || start >= st.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }).end();
        return;
      }
      res.writeHead(206, { 'Content-Type': type, 'Content-Length': end - start + 1, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' });
      fs.createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': st.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
});

const wss = new WebSocketServer({ noServer: true });
const streamWss = new WebSocketServer({ noServer: true });
let streamController = null;

server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url, 'http://local');
  if (url.pathname === '/ws') {
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  } else if (url.pathname === '/stream-in') {
    streamWss.handleUpgrade(req, socket, head, (ws) => streamWss.emit('connection', ws, url));
  } else {
    socket.destroy();
  }
});

streamWss.on('connection', (ws, url) => {
  const id = url.searchParams.get('id') || 'default';
  if (streamController?.attachSocket) streamController.attachSocket(id, ws);
  else ws.close();
});

function broadcast(msg) {
  const data = JSON.stringify(msg);
  for (const c of wss.clients) if (c.readyState === 1) c.send(data);
}
// How many real (not muted) scene pages are open. With none, the control page plays the sound.
function sendScenes() {
  let scenes = 0;
  const sizes = []; // window size of each open scene page, to help pick the right scene size
  for (const c of wss.clients) {
    if (c.readyState !== 1 || c.role !== 'scene' || c.muted) continue;
    scenes++;
    if (c.vp) sizes.push(c.vp);
  }
  broadcast({ type: 'clients', scenes, sizes });
}
// Scene size on screen: null = fill the window, or { w, h } in px. Kept across restarts.
const cleanView = (v) => {
  const w = Math.round(Number(v && v.w)), h = Math.round(Number(v && v.h));
  return w >= 100 && w <= 7680 && h >= 100 && h <= 7680 ? { w, h } : null;
};
let view = cleanView(prefs.view);

// Every game message also goes to the voice, which decides what to read aloud.
// Krathongs from real viewers float on the river for 24 hours (kept in data/krathongs.json).
const krathongs = new KrathongStore({ file: path.join(root, 'data', 'krathongs.json'), broadcast: (msg) => broadcast(msg) });
const game = new Game(theme, (msg) => {
  broadcast(msg);
  voice.onMessage(msg);
  krathongs.onGameMessage(msg, theme.id, (id) => game.players.get(id)?.name || '');
});
// Your TikTok LIVE: viewers' comments, likes, gifts and joins go into the game like simulated ones.
const live = new LiveConnector({
  sink: (ev) => game.handle(ev),
  onStatus: (st) => broadcast({ type: 'live', live: st }),
  // Real-time list on the control page of what came in from the live.
  onFeed: (item) => broadcast({ type: 'liveFeed', item }),
});
// Show viewers' profile pictures in the scene (on by default; can be turned off on the control page).
let avatarsOn = true;
const music = new Music({
  dir: path.join(root, 'music'),
  ytdlp: path.join(root, 'tools', 'yt-dlp.exe'),
  broadcast: (msg) => broadcast(msg),
});
const voice = new Voice({
  linesFile: path.join(root, 'themes', 'voice-lines.json'),
  broadcast,
  getTheme: () => theme,
  getPlayerName: (id) => game.players.get(id)?.name || 'คุณผู้ชม',
});
const sim = new Simulator(theme, (ev) => game.handle(ev), path.join(root, 'sim-avatars'));

// Events typed on the control page get the same checks a live event would.
function cleanEvent(ev) {
  if (!ev || typeof ev !== 'object' || !ev.user) return null;
  const name = String(ev.user.name || '').trim().slice(0, 30);
  if (!name) return null;
  const user = { id: String(ev.user.id || `manual:${name}`).slice(0, 60), name };
  if (ev.type === 'chat') return { type: 'chat', user, text: String(ev.text || '').slice(0, 100) };
  if (ev.type === 'like') return { type: 'like', user, count: Math.min(1000, Math.max(1, Math.floor(Number(ev.count) || 1))) };
  if (ev.type === 'gift') return { type: 'gift', user, coins: Math.min(100000, Math.max(1, Math.floor(Number(ev.coins) || 1))) };
  if (ev.type === 'follow') return { type: 'follow', user };
  return null;
}

// Theme, character style and K-pop stage formation can all be switched live from the control page.
let charStyle = settings.characterStyle || Object.keys(settings.characterStyles)[0];
const FORMATIONS = [5, 7, 10, 16];
let formation = 5;
// Round length in minutes, chosen on the control page; kept when the theme changes.
// 0 = no rounds: one long round with no timer.
const ROUND_MINUTES = [5, 10, 15, 20, 30, 0];
let roundMin = Math.round(settings.timing.battle / 60);
game.setBattleSeconds(roundMin * 60);
const hello = () => ({
  type: 'hello',
  defaultTheme: defaultThemeId(),
  view,
  theme,
  themes: themeList(),
  sim: sim.status(),
  charStyle,
  formation,
  roundMin,
  roundMinutes: ROUND_MINUTES,
  voice: voice.status(),
  music: music.status(),
  live: live.status,
  avatarsOn,
  broadcastReady: !!streamController,
  accounts: streamController ? streamController.accounts() : [],
  broadcast: streamController ? streamController.status() : { state: 'idle' },
});

wss.on('connection', (ws) => {
  ws.send(JSON.stringify(hello()));
  ws.send(JSON.stringify({ type: 'state', state: game.snapshot() }));
  sendScenes();
  ws.on('close', sendScenes);
  ws.on('message', (raw) => {
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (m.cmd === 'iam') {
      ws.role = m.role === 'scene' ? 'scene' : 'control';
      ws.muted = !!m.muted;
      sendScenes();
      if (ws.role === 'scene') ws.send(JSON.stringify({ type: 'krathongs', items: krathongs.list() }));
    } else if (m.cmd === 'viewport') {
      const w = Math.round(Number(m.w)), h = Math.round(Number(m.h));
      if (w > 0 && h > 0 && w < 20000 && h < 20000) { ws.vp = { w, h }; sendScenes(); }
    } else if (m.cmd === 'view') {
      view = m.auto ? null : cleanView(m);
      prefs.view = view;
      savePrefs();
      broadcast({ type: 'view', view });
    } else if (m.cmd === 'sim') {
      sim.set(m);
      broadcast({ type: 'sim', sim: sim.status() });
    } else if (m.cmd === 'event') {
      const ev = cleanEvent(m.event);
      if (ev) game.handle(ev);
    } else if (m.cmd === 'charStyle') {
      if (Object.hasOwn(settings.characterStyles, m.style)) {
        charStyle = m.style;
        broadcast({ type: 'charStyle', style: charStyle });
      }
    } else if (m.cmd === 'theme') {
      // Switching resets scores and teams; viewers stay in the scene and pick again.
      const next = THEMES.get(m.id);
      if (next && next !== theme) {
        theme = next;
        game.setTheme(theme);
        sim.setTheme(theme);
        broadcast(hello());
        broadcast({ type: 'state', state: game.snapshot() });
      }
    } else if (m.cmd === 'defaultTheme') {
      if (THEMES.has(m.id)) {
        prefs.defaultTheme = m.id;
        savePrefs();
        broadcast({ type: 'defaultTheme', id: m.id });
      }
    } else if (m.cmd === 'formation') {
      if (FORMATIONS.includes(m.n)) {
        formation = m.n;
        broadcast({ type: 'formation', n: formation });
      }
    } else if (m.cmd === 'roundMin') {
      if (ROUND_MINUTES.includes(m.m)) {
        roundMin = m.m;
        game.setBattleSeconds(roundMin * 60);
        broadcast({ type: 'roundMin', m: roundMin });
      }
    } else if (m.cmd === 'addViewers') {
      const n = Math.floor(Number(m.n));
      if (n >= 1 && n <= 60) sim.addViewers(n);
    } else if (m.cmd === 'fillHype') {
      // Test: top the hype meter up to full so its effects play (fireworks, banner, voice).
      game.addHype(Math.max(1, theme.hypeGoal - game.hype));
    } else if (m.cmd === 'clearViewers') {
      game.clearPlayers();
    } else if (m.cmd === 'clearKrathongs') {
      krathongs.clear();
    } else if (m.cmd === 'voice') {
      voice.update(m.voice || {});
    } else if (m.cmd === 'liveConnect') {
      live.connect(m.username);
    } else if (m.cmd === 'liveDisconnect') {
      live.disconnect();
    } else if (m.cmd === 'avatars') {
      avatarsOn = !!m.on;
      broadcast({ type: 'avatars', on: avatarsOn });
    } else if (m.cmd === 'music') {
      music.command(m);
    } else if (m.cmd === 'musicYoutube') {
      music.youtube(m.url);
    } else if (m.cmd === 'musicLink') {
      music.addLink(m.url);
    } else if (m.cmd === 'hostSay') {
      voice.hostSay(m.text);
    } else if (m.cmd === 'voiceTest') {
      voice.test();
    } else if (m.cmd === 'skip') {
      game.skipPhase();
    } else if (m.cmd === 'reset') {
      game.reset();
    } else if (m.cmd === 'ttAuthLogin' && streamController) {
      streamController.login(m.accountId || 'default').then(() => {
        broadcast({ type: 'accounts', accounts: streamController.accounts() });
      });
    } else if (m.cmd === 'ttAuthLogout' && streamController) {
      streamController.logout(m.accountId || 'default').then(() => {
        broadcast({ type: 'accounts', accounts: streamController.accounts() });
      });
    } else if (m.cmd === 'broadcastStart' && streamController) {
      streamController.start(m);
    } else if (m.cmd === 'broadcastStop' && streamController) {
      streamController.stop(m.id || 'default');
    }
  });
});

export function startServer(controller = null) {
  streamController = controller;
  return new Promise((resolve) => {
    // Local only: the control commands have no login.
    server.listen(PORT, '127.0.0.1', () => {
      console.log(`Scene:   http://localhost:${PORT}/`);
      console.log(`Control: http://localhost:${PORT}/control`);
      resolve({
        port: PORT,
        broadcast,
        connectLive: (username) => live.connect(username),
      });
    });
  });
}

// Start automatically when run directly with `node server/index.js`.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startServer();
}
