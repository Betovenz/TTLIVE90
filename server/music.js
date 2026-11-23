// Background music for the live: up to 10 tracks in the music/ folder, added from the
// control page (upload) or from a YouTube link (tools/yt-dlp.exe). The server only keeps
// the playlist state; the page chosen as sound output plays the files.
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

export const MAX_TRACKS = 10;
export const MAX_BYTES = 60 * 1024 * 1024;
const AUDIO_EXT = ['.mp3', '.wav', '.m4a', '.ogg', '.opus', '.webm', '.aac', '.flac'];
const MODES = ['loop', 'one', 'shuffle'];
const YT_HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'];

// Keep Thai and other letters; drop characters Windows does not allow in file names.
function safeName(name) {
  const base = path.basename(String(name)).replace(/[\\/:*?"<>|\x00-\x1f]/g, '').replace(/\s+/g, ' ').trim();
  return base.slice(0, 120) || 'track';
}

export class Music {
  constructor({ dir, ytdlp, broadcast }) {
    this.dir = dir;
    this.ytdlp = ytdlp;
    this.broadcast = broadcast;
    fs.mkdirSync(dir, { recursive: true });
    this.state = { current: -1, playing: false, volume: 0.6, mode: 'loop', seq: 0 };
    this.download = null; // { state: 'running'|'done'|'error', pct, title, error }
    this.scan();
  }

  scan() {
    this.tracks = fs.readdirSync(this.dir)
      .filter((f) => AUDIO_EXT.includes(path.extname(f).toLowerCase()))
      .map((f) => ({ file: f, name: path.basename(f, path.extname(f)), at: fs.statSync(path.join(this.dir, f)).mtimeMs }))
      .sort((a, b) => a.at - b.at)
      .map(({ file, name }) => ({ id: file, file, name }));
    if (this.state.current >= this.tracks.length) this.state.current = this.tracks.length - 1;
  }

  status() {
    return { ...this.state, tracks: this.tracks, max: MAX_TRACKS, ytReady: fs.existsSync(this.ytdlp), download: this.download };
  }

  send() {
    this.broadcast({ type: 'music', music: this.status() });
  }

  // Each new start gets a new seq, so every page restarts the track exactly once.
  start(i) {
    if (!this.tracks.length) return;
    this.state.current = ((i % this.tracks.length) + this.tracks.length) % this.tracks.length;
    this.state.playing = true;
    this.state.seq++;
    this.send();
  }

  command(m) {
    const s = this.state;
    switch (m.action) {
      case 'play': if (Number.isInteger(m.index)) this.start(m.index); break;
      case 'toggle':
        if (s.current < 0) this.start(0);
        else { s.playing = !s.playing; this.send(); }
        break;
      case 'next': this.start(this.pickNext()); break;
      case 'prev': this.start(s.current - 1); break;
      case 'stop': s.playing = false; this.send(); break;
      case 'volume':
        if (typeof m.value === 'number') { s.volume = Math.min(1, Math.max(0, m.value)); this.send(); }
        break;
      case 'mode': if (MODES.includes(m.value)) { s.mode = m.value; this.send(); } break;
      case 'ended':
        // Several pages may report the same ending; only the first one for this seq counts.
        if (m.seq === s.seq) this.start(s.mode === 'one' ? s.current : this.pickNext());
        break;
      case 'remove': this.remove(m.id); break;
    }
  }

  pickNext() {
    const n = this.tracks.length, s = this.state;
    if (s.mode === 'shuffle' && n > 1) {
      let k;
      do { k = Math.floor(Math.random() * n); } while (k === s.current);
      return k;
    }
    return s.current + 1;
  }

  remove(id) {
    const t = this.tracks.find((x) => x.id === id);
    if (!t) return;
    const wasCurrent = this.tracks[this.state.current]?.id === id;
    try { fs.unlinkSync(path.join(this.dir, t.file)); } catch { /* already gone */ }
    this.scan();
    if (wasCurrent) { this.state.playing = false; this.state.current = -1; this.state.seq++; }
    this.send();
  }

  // Upload from the control page. Returns an error message, or '' when saved.
  saveUpload(name, data) {
    const ext = path.extname(name).toLowerCase();
    if (!AUDIO_EXT.includes(ext)) return `ไฟล์ ${ext || '(ไม่มีนามสกุล)'} ใช้ไม่ได้ รองรับ ${AUDIO_EXT.join(' ')}`;
    if (this.tracks.length >= MAX_TRACKS) return `ใส่ได้สูงสุด ${MAX_TRACKS} เพลง ลบเพลงเก่าก่อน`;
    if (data.length > MAX_BYTES) return 'ไฟล์ใหญ่เกิน 60 MB';
    let file = safeName(name);
    while (fs.existsSync(path.join(this.dir, file))) file = file.replace(/(\.\w+)$/, ' (2)$1');
    fs.writeFileSync(path.join(this.dir, file), data);
    this.scan();
    this.send();
    return '';
  }

  // Download the audio of one YouTube video with yt-dlp (no playlists, max 20 minutes).
  youtube(url) {
    const fail = (error) => { this.download = { state: 'error', pct: 0, title: '', error }; this.send(); };
    if (this.download && this.download.state === 'running') return fail('กำลังดาวน์โหลดเพลงอื่นอยู่ รอให้เสร็จก่อน');
    if (!fs.existsSync(this.ytdlp)) return fail('ไม่พบ tools/yt-dlp.exe');
    if (this.tracks.length >= MAX_TRACKS) return fail(`ใส่ได้สูงสุด ${MAX_TRACKS} เพลง ลบเพลงเก่าก่อน`);
    let u;
    try { u = new URL(String(url).trim()); } catch { return fail('ลิงก์ไม่ถูกต้อง'); }
    if (u.protocol !== 'https:' || !YT_HOSTS.includes(u.hostname)) return fail('ใส่ได้เฉพาะลิงก์ YouTube');

    this.download = { state: 'running', pct: 0, title: '', error: '' };
    this.send();
    const args = [
      // --print makes yt-dlp quiet; --progress keeps the percentage lines coming.
      '--no-playlist', '--newline', '--progress',
      '-f', 'bestaudio[ext=m4a]/bestaudio',
      '--max-filesize', '60M',
      '--match-filter', 'duration < 1200',
      '-o', path.join(this.dir, '%(title).80s.%(ext)s'),
      '--print', 'before_dl:TITLE %(title)s',
      '--print', 'after_move:FILE %(filepath)s',
      u.href,
    ];
    // execFile-style spawn: no shell, the URL is a single argument.
    const p = spawn(this.ytdlp, args, { windowsHide: true });
    let lastSent = 0, errText = '', file = '';
    const onLine = (line) => {
      const pct = /\[download\]\s+([\d.]+)%/.exec(line);
      if (pct) {
        this.download.pct = Number(pct[1]);
        if (Date.now() - lastSent > 400) { lastSent = Date.now(); this.send(); }
      }
      if (line.startsWith('TITLE ')) { this.download.title = line.slice(6).trim(); this.send(); }
      if (line.startsWith('FILE ')) file = line.slice(5).trim();
      if (/does not pass filter/.test(line)) errText = 'เพลงยาวเกิน 20 นาที';
    };
    let buf = '';
    p.stdout.on('data', (d) => { buf += d; const lines = buf.split(/\r?\n/); buf = lines.pop(); lines.forEach(onLine); });
    p.stderr.on('data', (d) => { const s = String(d); if (/ERROR/.test(s)) errText = s.replace(/^.*ERROR:\s*/s, '').trim().slice(0, 160); });
    p.on('close', (code) => {
      if (buf) onLine(buf);
      this.scan();
      if (code === 0 && file && fs.existsSync(file)) {
        this.download = { state: 'done', pct: 100, title: this.download.title, error: '' };
      } else {
        this.download = { state: 'error', pct: 0, title: this.download.title, error: errText || 'ดาวน์โหลดไม่สำเร็จ' };
      }
      this.send();
    });
    p.on('error', (e) => fail(`เปิด yt-dlp ไม่ได้: ${e.message}`));
  }
}
