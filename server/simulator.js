// Simulated viewers: produces the same standard events as the real TikTok connector,
// so the scene can be tested and demoed without going live.
import fs from 'node:fs';

// Simulated viewers get names shaped like real accounts, about half Thai and half English:
// มี่เหมืองไหน, ต้นรักษ์, กฤษ_2g, น้องแป้งบางนา, azuio81, hizard_too, mint.ploy_, ...
const NICK = [
  'mint', 'ploy', 'nine', 'beam', 'fluke', 'pim', 'toey', 'jaa', 'kao', 'ice', 'praew', 'fern', 'earth',
  'tonkhao', 'namwan', 'bank', 'fahsai', 'june', 'somo', 'gift', 'boat', 'aum', 'tarn', 'kaimook', 'nong',
  'pang', 'bee', 'tiger', 'mook', 'nan', 'ploypailin', 'tew', 'oat', 'mild', 'film', 'mew', 'jay', 'kwan',
];
const WORD = [
  'azuio', 'hizard', 'moonie', 'kitty', 'zenzo', 'lalisa', 'yuki', 'nemo', 'pixel', 'cloudy', 'mochi',
  'boba', 'kuro', 'luna', 'sora', 'riku', 'noir', 'peachy', 'honey', 'sunny', 'velvet', 'ghost', 'nova',
  'drift', 'oreo', 'ramen', 'kimchi', 'latte', 'cookie', 'bunny', 'neko', 'zeal', 'vibe', 'aeri', 'jelly',
];
const TAIL = ['too', 'zz', 'xd', 'th', 'bkk', 'official', 'ja', 'naja', 'kub', 'ka', 'eiei', 'jung', 'mak', 'ii', 'x'];
// Thai nicknames (ชื่อเล่น) and short given names (ชื่อจริงแบบย่อ).
const TH_NICK = [
  'มี่', 'แป้ง', 'ฝน', 'เบล', 'มายด์', 'ปุ้ย', 'แนน', 'จูน', 'ต่าย', 'อ้อย', 'หนิง', 'ปลา', 'แอน', 'บี', 'กิ๊ก',
  'ตาล', 'ฟ้า', 'พลอย', 'น้ำ', 'แตงโม', 'ส้ม', 'ขิม', 'เมย์', 'ปอ', 'โอ๊ต', 'บอส', 'เต้', 'ต้น', 'ก้อง', 'เอก',
  'โจ้', 'บอย', 'ปั๊ม', 'นัท', 'อาร์ม', 'เจมส์', 'ภูมิ', 'ไอซ์', 'มิ้นท์', 'แบม', 'ข้าวหอม', 'ใบเตย', 'น้ำหวาน',
  'ขนุน', 'ส้มโอ', 'กุ้ง', 'ปู', 'หมู', 'ไก่', 'หมิว', 'แพท', 'เฟิร์น', 'ดาว', 'ตูน', 'เอิร์ธ', 'แจน', 'แอ๋ม',
];
const TH_GIVEN = [
  'ต้นรักษ์', 'กฤษ', 'ณัฐ', 'ธนา', 'ภูริ', 'ปิยะ', 'วรรณ', 'สุดา', 'กมล', 'ชัยวัฒน์', 'ศิริพร', 'อัญชลี', 'นภา',
  'ธีระ', 'พงศ์', 'กิตติ', 'อรอุมา', 'จิราพร', 'สมชาย', 'สมศรี', 'วิภา', 'ปวีณา', 'ณัฐวุฒิ', 'ธิดา', 'รัตนา',
  'ประภา', 'ชนิดา', 'พิมพ์ชนก', 'ศุภชัย', 'อนันต์', 'เกศินี', 'ภัทรา', 'ธนพล', 'วีรยุทธ', 'กัญญา', 'สุนิสา',
];
// Places and funny endings: มี่เหมืองไหน, แป้งบางนา, ต้นสายไหม, ...
const TH_PLACE = [
  'เหมืองไหน', 'บางนา', 'สายไหม', 'โคราช', 'ขอนแก่น', 'เชียงใหม่', 'อุดร', 'หาดใหญ่', 'บางบัวทอง', 'รังสิต',
  'ลาดพร้าว', 'นครปฐม', 'บุรีรัมย์', 'สุพรรณ', 'ระยอง', 'ภูเก็ต', 'อยุธยา', 'ปากช่อง', 'ชลบุรี', 'บ้านนา',
  'ริมโขง', 'ท่าพระ', 'สามพราน', 'เมืองเลย', 'บางแสน',
];
const TH_FUN = [
  'ใจดี', 'ตัวจริง', 'สายเปย์', 'ขี้เซา', 'อ้วนกลม', 'จอมซน', 'สายบุญ', 'ไม่นอน', 'คนสวย', 'ขาประจำ',
  'มาแล้ว', 'แค่ผ่านมา', 'น่ารักจัง', 'สายฮา', 'ใจบาง', 'รักแมว', 'ตาหวาน', 'ตัวตึง',
];
const TH_PREFIX = ['น้อง', 'พี่', 'เจ๊', 'ลุง', 'ป้า', 'อา', 'แม่', 'คุณ', 'ยาย'];
const TH_EMOJI = ['🌸', '✨', '💗', '🍑', ' ♡', '🌷', '🐰', '💫', '🦋', '☁️', '🌙', '🍓'];
const num = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
const pickOf = (arr) => arr[Math.floor(Math.random() * arr.length)];
const year = () => String(pickOf([num(2530, 2552), num(1990, 2010), num(0, 99)]));
const shortTag = () => pickOf([`${num(1, 9)}${pickOf('abcdgkmxz')}`, String(num(1, 99)), pickOf(['x', 'zz', 'th', 'cc', 'jr', 'ii']), String(num(2530, 2552))]);
const ENGLISH = [
  [14, () => `${pickOf(WORD)}${num(1, 99)}`], // azuio81
  [12, () => `${pickOf(WORD)}_${pickOf(TAIL)}`], // hizard_too
  [12, () => `${pickOf(NICK)}.${pickOf(NICK)}${Math.random() < 0.4 ? '_' : ''}`], // mint.ploy_
  [10, () => `${pickOf(NICK)}${year()}`], // praew2541
  [7, () => `_${pickOf(NICK)}.${pickOf(TAIL)}`], // _beam.zz
  [10, () => `${pickOf(NICK)}_${pickOf(WORD)}${Math.random() < 0.5 ? num(1, 9) : ''}`], // kao_mochi7
  [8, () => `${pickOf(WORD)}.${pickOf(WORD)}`], // luna.boba
  [7, () => `${pickOf(NICK)}${pickOf(NICK)}${pickOf(['', '_', '__'])}`], // toeyice_
  [4, () => `user${num(10000000, 99999999)}${num(100, 999)}`], // default account name
];
const THAI = [
  [16, () => `${pickOf(TH_NICK)}${pickOf(TH_PLACE)}`], // มี่เหมืองไหน
  [14, () => pickOf(TH_GIVEN)], // ต้นรักษ์
  [16, () => `${pickOf([...TH_NICK, ...TH_GIVEN])}_${shortTag()}`], // กฤษ_2g
  [12, () => `${pickOf(TH_PREFIX)}${pickOf(TH_NICK)}`], // น้องแป้ง
  [8, () => `${pickOf(TH_PREFIX)}${pickOf(TH_NICK)}${pickOf(TH_PLACE)}`], // พี่ต่ายโคราช
  [12, () => `${pickOf(TH_NICK)}${pickOf(TH_FUN)}`], // ปุ้ยสายเปย์
  [10, () => `${pickOf(TH_NICK)}${pickOf(TH_EMOJI)}`], // แป้ง🌸
  [6, () => `${pickOf(TH_GIVEN)} ${pickOf(TH_NICK)}`], // ณัฐ ปอ
  [6, () => `${pickOf(TH_NICK)}.${pickOf(NICK)}`], // ฝน.mint
];
const pickWeighted = (list) => {
  let r = Math.random() * list.reduce((s, [w]) => s + w, 0);
  for (const [w, f] of list) if ((r -= w) < 0) return f;
  return list[0][1];
};
function randomName(taken) {
  for (let tries = 0; tries < 20; tries++) {
    const thai = Math.random() < 0.55;
    let name = pickWeighted(thai ? THAI : ENGLISH)();
    if (!thai && Math.random() < 0.15) name = name.charAt(0).toUpperCase() + name.slice(1);
    if (!taken.has(name)) return name;
  }
  return `user${num(10000000, 99999999)}`;
}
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
  constructor(theme, sink, avatarDir = '') {
    this.sink = sink;
    this.avatarDir = avatarDir;
    this.avatarPool = [];
    this.avatarScanAt = 0;
    this.setTheme(theme);
    this.users = [];
    this.running = false;
    this.rate = 4; // activity 1–10
    this.next = 0;
  }

  pickAvatar(n) {
    if (this.avatarDir && Date.now() - this.avatarScanAt > 5000) {
      this.avatarScanAt = Date.now();
      try {
        this.avatarPool = fs.readdirSync(this.avatarDir)
          .filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f));
      } catch {
        this.avatarPool = [];
      }
    }
    if (this.avatarPool.length) {
      const f = this.avatarPool[Math.floor(Math.random() * this.avatarPool.length)];
      return `/sim-avatars/${encodeURIComponent(f)}`;
    }
    return `/sim-avatar/${n}.svg`;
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
    // Drawn profile pictures so pictures can be tested without going live.
    const name = randomName(new Set(this.users.map((u) => u.name)));
    const user = { id: `sim:${n}`, name, avatar: this.pickAvatar(n) };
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
