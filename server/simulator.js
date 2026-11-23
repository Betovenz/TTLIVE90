// Simulated viewers: produces the same standard events as the real TikTok connector,
// so the scene can be tested and demoed without going live.

const NAMES = [
  'มะปราง', 'ต้นข้าว', 'พลอย', 'ภูผา', 'น้ำหวาน', 'แบงค์', 'ฟ้าใส', 'กัปตัน', 'ปลายฟ้า', 'จูน',
  'แพรวา', 'เอิร์ธ', 'ส้มโอ', 'นะโม', 'กิ๊ฟ', 'เฟิร์น', 'ไข่มุก', 'ตาล', 'โบ๊ท', 'อุ้ม',
  'Mint', 'Ploy', 'Nine', 'Beam', 'Fluke', 'Pim', 'Toey', 'Jaa', 'Kao', 'Ice',
  'เจ๊หน่อย', 'ลุงชัย', 'พี่ต่าย', 'น้องแป้ง', 'คุณบี', 'เสือ', 'หมีพูห์', 'ข้าวตัง', 'ขนมชั้น', 'ทองหยิบ',
];
// Greetings for any theme; each theme adds its own lines and command words.
const COMMON = ['สวัสดีค่า', 'มาแล้วจ้า', 'สู้ๆ ค่ะ', '555', 'สนุกมาก'];
const GIFTS = [
  [1, 50], [5, 20], [10, 13], [30, 9], [100, 6], [299, 2],
];

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
function pickGift() {
  let r = Math.random() * GIFTS.reduce((s, g) => s + g[1], 0);
  for (const [coins, w] of GIFTS) if ((r -= w) < 0) return coins;
  return 1;
}

export class Simulator {
  constructor(theme, sink) {
    this.sink = sink;
    this.setTheme(theme);
    this.users = [];
    this.running = false;
    this.rate = 4; // activity 1–10
    this.next = 0;
  }

  setTheme(theme) {
    this.shopCount = theme.shops.length;
    this.lines = [...COMMON, ...(theme.chat || []), ...(theme.actions || []).map((a) => a.word)];
  }

  status() {
    return { running: this.running, rate: this.rate };
  }

  set({ running, rate }) {
    if (typeof rate === 'number') this.rate = Math.min(10, Math.max(1, Math.round(rate)));
    if (typeof running === 'boolean' && running !== this.running) {
      this.running = running;
      clearInterval(this.timer);
      if (running) this.timer = setInterval(() => this.step(), 500);
    }
  }

  newUser() {
    const n = this.next++;
    const base = NAMES[n % NAMES.length];
    // Sample face pictures so profile pictures can be tested without going live.
    const user = { id: `sim:${n}`, name: n < NAMES.length ? base : `${base}${Math.floor(n / NAMES.length) + 1}`, avatar: `/sim-avatar/${n}.svg` };
    this.users.push(user);
    return user;
  }

  // Test helper: n viewers walk in at once, say hi and pick a random team.
  addViewers(n) {
    for (let k = 0; k < n; k++) {
      const u = this.newUser();
      setTimeout(() => {
        this.sink({ type: 'chat', user: u, text: pick(COMMON) });
        this.sink({ type: 'chat', user: u, text: String(1 + Math.floor(Math.random() * this.shopCount)) });
      }, k * 60);
    }
  }

  step() {
    const r = this.rate;
    const cap = 12 + r * 6;
    // New viewers arrive and say hi; most pick a shop soon after.
    if (this.users.length < cap && Math.random() < 0.12 * r) {
      const u = this.newUser();
      this.sink({ type: 'chat', user: u, text: pick(this.lines) });
      if (Math.random() < 0.7) {
        setTimeout(() => this.sink({ type: 'chat', user: u, text: String(1 + Math.floor(Math.random() * this.shopCount)) }), 800 + Math.random() * 3000);
      }
    }
    if (!this.users.length) return;
    if (Math.random() < 0.1 * r) {
      const text = Math.random() < 0.15 ? String(1 + Math.floor(Math.random() * this.shopCount)) : pick(this.lines);
      this.sink({ type: 'chat', user: pick(this.users), text });
    }
    if (Math.random() < 0.15 * r) this.sink({ type: 'like', user: pick(this.users), count: 1 + Math.floor(Math.random() * 15) });
    if (Math.random() < 0.025 * r) this.sink({ type: 'gift', user: pick(this.users), coins: pickGift() });
  }
}
