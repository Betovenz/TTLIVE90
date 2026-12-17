// Krathongs released by real viewers (typed "ลอย"/"อธิษฐาน"/… or sent as a gift) in the
// Loy Krathong theme. Each one is kept for 24 hours in data/krathongs.json so it keeps
// floating on the river (also after a restart), then it is deleted.
import fs from 'node:fs';
import path from 'node:path';

export const KRATHONG_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_KEPT = 3000;
const KRATHONG_EMOJI = ['🪷', '🙏', '✨']; // chat actions that release a krathong (ลอย, อธิษฐาน, ขอพร, สาธุ)

export class KrathongStore {
  constructor({ file, broadcast }) {
    this.file = file;
    this.broadcast = broadcast;
    try { this.items = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { this.items = []; }
    if (!Array.isArray(this.items)) this.items = [];
    this.nextId = this.items.reduce((m, k) => Math.max(m, k.id || 0), 0) + 1;
    this.prune();
    setInterval(() => this.prune(), 10 * 60 * 1000).unref();
  }

  list() { return this.items; }

  // Watch the game's effects; only the Loy Krathong theme releases krathongs.
  onGameMessage(msg, themeId, nameOf) {
    if (themeId !== 'loy-krathong' || msg.type !== 'fx') return;
    const f = msg.fx;
    if (f.kind === 'act' && KRATHONG_EMOJI.includes(f.emoji)) this.add(nameOf(f.id), 0);
    else if (f.kind === 'gift' && Number.isInteger(f.tier)) this.add(f.name, Math.min(6, f.tier + 1));
  }

  add(name, tier) {
    const item = { id: this.nextId++, name: String(name || '').slice(0, 30), tier, set: 'ABCD'[Math.floor(Math.random() * 4)], at: Date.now() };
    this.items.push(item);
    if (this.items.length > MAX_KEPT) this.items.splice(0, this.items.length - MAX_KEPT);
    this.save();
    this.broadcast({ type: 'krathong', item });
  }

  // Remove every kept krathong (button on the control page); scenes clear their river too.
  clear() {
    this.items = [];
    this.save();
    this.broadcast({ type: 'krathongs', items: [], clear: true });
  }

  prune() {
    const cut = Date.now() - KRATHONG_TTL_MS;
    const before = this.items.length;
    this.items = this.items.filter((k) => k.at > cut);
    if (this.items.length !== before) this.save();
  }

  // Written a moment later so a burst of gifts is one write.
  save() {
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      try {
        fs.mkdirSync(path.dirname(this.file), { recursive: true });
        fs.writeFileSync(this.file, JSON.stringify(this.items));
      } catch (e) { console.warn('krathongs: could not save', e.message); }
    }, 1500);
  }
}
