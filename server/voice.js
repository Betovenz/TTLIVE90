// Read-aloud: turns game events into short Thai lines (themes/voice-lines.json) and sends
// them to the page that plays sound. Engine order (setting "engine"):
//   auto       Google Gemini first, every line; if there is no key, the quota is out or it fails
//              -> Microsoft Azure neural voice (female Premwadee) -> the computer's own voice
//   microsoft  Microsoft first, then the computer's voice
//   browser    only the computer's voice (free, instant)
// Keys live in .env: GOOGLE_API_KEY, AZURE_SPEECH_KEY + AZURE_SPEECH_REGION.
import fs from 'node:fs';
import { geminiLiveSpeak } from './gemini-live-tts.js';

const GEMINI_VOICES = ['Kore', 'Aoede', 'Leda', 'Zephyr', 'Puck', 'Charon', 'Fenrir', 'Orus'];
const MS_VOICES = { 'th-TH-PremwadeeNeural': 'Premwadee (หญิง)', 'th-TH-AcharaNeural': 'Achara (หญิง)', 'th-TH-NiwatNeural': 'Niwat (ชาย)' };
const ENGINES = ['auto', 'microsoft', 'browser'];
const xmlEscape = (t) => t.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));
// Short reason for the control page, e.g. "เกินโควต้า (429)".
function reason(e) {
  const m = /^(\d{3})/.exec(e.message);
  if (m && m[1] === '429') return 'เกินโควต้า (429)';
  if (m && (m[1] === '401' || m[1] === '403')) return `key ใช้ไม่ได้ (${m[1]})`;
  return e.message.slice(0, 80);
}
const KINDS = ['chat', 'gift', 'rank', 'game', 'join'];
// Higher plays first and is dropped last when the queue is full.
// "host" = a line typed by the streamer on the control page: always read first.
const PRIORITY = { host: 4, gift: 3, rank: 3, game: 2, chat: 1, join: 0 };

const EMOJI = /\p{Extended_Pictographic}|️|‍/gu;
// Comments: no links or emoji, "5555555" read as laughter, long letter runs shortened.
function cleanChat(text) {
  // Comments arrive already cut to 28 characters, so a link may be only "https:/".
  let s = text.replace(/(https?:\S*|www\.\S+)/gi, '').replace(EMOJI, '');
  s = s.replace(/5{3,}/g, ' ฮ่าๆๆ ').replace(/(.)\1{3,}/gu, '$1$1$1');
  s = s.replace(/\s+/g, ' ').trim();
  return [...s].slice(0, 60).join('');
}
const cleanName = (name) => [...String(name).replace(EMOJI, '').trim()].slice(0, 20).join('') || 'คุณผู้ชม';

export class Voice {
  constructor({ linesFile, broadcast, getTheme, getPlayerName }) {
    this.linesFile = linesFile;
    this.broadcast = broadcast;
    this.getTheme = getTheme;
    this.getPlayerName = getPlayerName;
    this.apiKey = (process.env.GOOGLE_API_KEY || '').trim();
    this.azureKey = (process.env.AZURE_SPEECH_KEY || '').trim();
    this.azureRegion = (process.env.AZURE_SPEECH_REGION || 'southeastasia').trim();
    this.settings = {
      on: true,
      engine: 'auto', // auto | microsoft | browser
      output: 'scene', // scene | control: which page plays the sound
      rate: 1.0, // speaking speed (computer and Microsoft voices)
      volume: 1.0, // AI voice loudness, separate from the music volume
      voice: 'Kore', // Gemini voice
      msVoice: 'th-TH-PremwadeeNeural', // Microsoft voice
      read: Object.fromEntries(KINDS.map((k) => [k, true])),
    };
    this.via = ''; // which engine spoke the last line: google | microsoft | computer
    this.googleError = '';
    this.msError = '';
    this.queue = [];
    this.busy = false;
    this.recent = new Map(); // line -> time, to avoid repeating the same sentence
    this.lastAt = { chat: 0, join: 0 };
    this.giftAt = new Map(); // viewer -> last small-gift thanks
    // Same Live model as TestVoice; its quota is far larger than the TTS model's 10 lines a day.
    this.model = (process.env.GEMINI_LIVE_MODEL || 'gemini-3.1-flash-live-preview').trim();
    this.error = '';
    this.loadLines();
  }

  // Re-read on each change of the file, so edits to the lines apply without a restart.
  loadLines() {
    try {
      const stat = fs.statSync(this.linesFile);
      if (stat.mtimeMs !== this.linesMtime) {
        this.lines = JSON.parse(fs.readFileSync(this.linesFile, 'utf8'));
        this.linesMtime = stat.mtimeMs;
      }
    } catch (e) {
      this.error = `อ่านไฟล์บทพูดไม่ได้: ${e.message}`;
      this.lines = this.lines || {};
    }
  }

  status() {
    return {
      ...this.settings,
      geminiReady: !!this.apiKey, azureReady: !!this.azureKey, model: this.model,
      voices: GEMINI_VOICES, msVoices: MS_VOICES,
      via: this.via, googleError: this.googleError, msError: this.msError, error: this.error,
    };
  }

  update(patch) {
    const s = this.settings;
    if (typeof patch.on === 'boolean') s.on = patch.on;
    if (ENGINES.includes(patch.engine)) s.engine = patch.engine;
    if (patch.engine === 'gemini') s.engine = 'auto';
    if (MS_VOICES[patch.msVoice]) s.msVoice = patch.msVoice;
    if (patch.output === 'scene' || patch.output === 'control') s.output = patch.output;
    if (typeof patch.rate === 'number') s.rate = Math.min(1.6, Math.max(0.6, Math.round(patch.rate * 10) / 10));
    if (typeof patch.volume === 'number') s.volume = Math.min(1, Math.max(0, Math.round(patch.volume * 100) / 100));
    if (GEMINI_VOICES.includes(patch.voice)) s.voice = patch.voice;
    if (patch.read && typeof patch.read === 'object') {
      for (const k of KINDS) if (typeof patch.read[k] === 'boolean') s.read[k] = patch.read[k];
    }
    this.broadcast({ type: 'voice', voice: this.status() });
  }

  // A random line for the event, not one said in the last few minutes; placeholders filled in.
  line(key, vars, sub) {
    this.loadLines();
    let list = this.lines[key];
    if (sub !== undefined && list && !Array.isArray(list)) list = list[sub];
    if (!Array.isArray(list) || !list.length) return null;
    const now = Date.now();
    const fresh = list.filter((l) => !(now - (this.recent.get(l) || 0) < 180000));
    const pick = (fresh.length ? fresh : list)[Math.floor(Math.random() * (fresh.length || list.length))];
    this.recent.set(pick, now);
    return pick.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : ''));
  }

  // Called with every message the game sends to the scene.
  onMessage(msg) {
    if (msg.type !== 'fx' || !this.settings.on) return;
    const f = msg.fx, th = this.getTheme(), now = Date.now();
    const team = (i) => (i !== null && i !== undefined && th.shops[i] ? th.shops[i].name : '');
    const base = { theme: th.title, phase: th.phaseName || 'รอบใหม่', hype: th.hypeName || 'มิเตอร์' };
    const say = (kind, key, vars, sub) => {
      if (!this.settings.read[kind]) return;
      const text = this.line(key, { ...base, ...vars }, sub);
      if (text) this.speak(text, kind);
    };
    switch (f.kind) {
      case 'say': {
        // At most one comment every 2.5 s, so reading never falls far behind the chat.
        if (now - this.lastAt.chat < 2500) return;
        const text = cleanChat(f.text);
        if (!text || /^\d+$/.test(text)) return;
        this.lastAt.chat = now;
        say('chat', 'chat', { name: cleanName(this.getPlayerName(f.id)), text });
        break;
      }
      case 'join':
        if (now - this.lastAt.join < 6000) return;
        this.lastAt.join = now;
        say('join', 'join', { name: cleanName(f.name) });
        break;
      case 'gift': {
        // Small gifts sent in a burst: thank each person once every 5 s.
        if (f.tier === 0 && now - (this.giftAt.get(f.id) || 0) < 5000) return;
        this.giftAt.set(f.id, now);
        const gift = th.giftTiers[f.tier] ? th.giftTiers[f.tier].label : 'ของขวัญ';
        say('gift', 'gift', { name: cleanName(f.name), gift, coins: f.coins, team: team(f.shop) }, String(f.tier));
        break;
      }
      case 'rank': {
        const vars = { name: cleanName(f.name), rank: f.rank, prev: f.prev ? cleanName(f.prev) : 'คนเก่า' };
        if (f.rank === 1) say('rank', 'topOne', vars);
        else say('rank', f.entered ? 'enterTop' : 'rankUp', vars);
        break;
      }
      case 'center':
        say('rank', f.first ? 'centerFirst' : 'centerChange', { name: cleanName(f.name), prev: f.prev ? cleanName(f.prev) : 'คนเก่า' });
        break;
      case 'winner':
        if (f.center) say('rank', 'roundWinnerCenter', { name: cleanName(f.center.name), pts: f.center.pts });
        else if (th.mode === 'coop') say('game', 'roundWinnerCoop', {});
        else if (f.shop !== null && f.shop !== undefined) say('rank', 'roundWinnerTeam', { team: team(f.shop) });
        else say('game', 'noWinner', {});
        break;
      case 'phase':
        if (f.phase === 'battle') say('game', th.mode === 'center' ? 'roundStartCenter' : 'roundStart', {});
        break;
      case 'double':
        say('game', 'double', {});
        break;
      case 'fireworks':
        if (f.reason === 'hype') say('game', 'hypeFull', {});
        break;
    }
  }

  // Test button on the control page.
  test() {
    this.speak('ทดสอบเสียงอ่านค่ะ สวัสดีทุกคน ขอบคุณที่มาดูไลฟ์นะคะ', 'game');
  }

  // Text typed by the streamer: read even if the comment/gift toggles are off (but not if
  // read-aloud is switched off), and ahead of everything waiting.
  hostSay(raw) {
    const text = String(raw || '').replace(EMOJI, '').replace(/\s+/g, ' ').trim().slice(0, 200);
    if (!text || !this.settings.on) return false;
    this.speak(text, 'host');
    return true;
  }

  speak(text, kind) {
    const prio = PRIORITY[kind] ?? 1;
    if (this.settings.engine === 'browser') {
      this.setVia('computer');
      this.broadcast({ type: 'speak', text, kind, prio });
      return;
    }
    // Online voices take a second or two per line: keep a short queue, drop the least important.
    this.queue.push({ text, kind, prio });
    this.queue.sort((a, b) => b.prio - a.prio);
    if (this.queue.length > 4) this.queue.length = 4;
    this.pump();
  }

  setVia(via) {
    if (via === this.via) return;
    this.via = via;
    this.broadcast({ type: 'voice', voice: this.status() });
  }

  async pump() {
    if (this.busy) return;
    const item = this.queue.shift();
    if (!item) return;
    this.busy = true;
    try {
      const { audio, via } = await this.produce(item.text);
      this.setVia(via);
      this.broadcast({ type: 'speak', text: item.text, kind: item.kind, prio: item.prio, audio });
    } finally {
      this.busy = false;
      this.pump();
    }
  }

  // Google first on every line (in auto); any failure falls to Microsoft, then the computer voice.
  async produce(text) {
    const before = [this.googleError, this.msError];
    let result = { audio: null, via: 'computer' };
    if (this.settings.engine === 'auto') {
      if (!this.apiKey) this.googleError = 'ไม่มี GOOGLE_API_KEY';
      else {
        try {
          result = { audio: await this.synthLive(text), via: 'google' };
          this.googleError = '';
        } catch (e) {
          this.googleError = reason(e);
          console.warn(`Google voice failed: ${e.message.slice(0, 120)}`);
        }
      }
    }
    if (result.via !== 'google') {
      if (!this.azureKey) this.msError = 'ไม่มี AZURE_SPEECH_KEY';
      else {
        try {
          result = { audio: await this.synthAzure(text), via: 'microsoft' };
          this.msError = '';
        } catch (e) {
          this.msError = reason(e);
          console.warn(`Microsoft voice failed: ${e.message.slice(0, 120)}`);
        }
      }
    }
    if (before[0] !== this.googleError || before[1] !== this.msError) this.broadcast({ type: 'voice', voice: this.status() });
    return result;
  }

  // Microsoft Azure AI Speech (official). Free tier: Azure portal -> create a "Speech" resource.
  async synthAzure(text) {
    const r = this.settings.rate;
    const pct = `${r >= 1 ? '+' : ''}${Math.round((r - 1) * 100)}%`;
    const ssml = `<speak version='1.0' xml:lang='th-TH'><voice name='${this.settings.msVoice}'><prosody rate='${pct}'>${xmlEscape(text)}</prosody></voice></speak>`;
    const res = await fetch(`https://${this.azureRegion}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        'Ocp-Apim-Subscription-Key': this.azureKey,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'raw-24khz-16bit-mono-pcm',
        'User-Agent': 'live-scene',
      },
      body: ssml,
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 120)}`);
    const pcm = Buffer.from(await res.arrayBuffer()).toString('base64');
    return { pcm16: trimSilence(pcm, 24000), rate: 24000 };
  }

  async synthLive(text) {
    const r = await geminiLiveSpeak(text, { apiKey: this.apiKey, model: this.model, voice: this.settings.voice });
    return { pcm16: trimSilence(r.pcm16, r.rate), rate: r.rate };
  }
}

// Gemini pads short lines with seconds of near-silence; cut it so lines follow each other quickly.
function trimSilence(b64, rate) {
  const buf = Buffer.from(b64, 'base64');
  const s = new Int16Array(buf.buffer, buf.byteOffset, Math.floor(buf.length / 2));
  const loud = 600;
  let a = 0, b = s.length - 1;
  while (a < s.length && Math.abs(s[a]) < loud) a++;
  while (b > a && Math.abs(s[b]) < loud) b--;
  if (a >= b) return b64;
  const pad = Math.round(rate * 0.12);
  a = Math.max(0, a - pad);
  b = Math.min(s.length - 1, b + pad);
  return Buffer.from(s.buffer, s.byteOffset + a * 2, (b - a + 1) * 2).toString('base64');
}
