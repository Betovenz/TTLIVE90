// Night market scene, 1080×1920, drawn with Canvas 2D.
// Placeholder art drawn in code; swap in painted images later without changing the game.
(() => {
  const cv = document.getElementById('c');
  let ctx = cv.getContext('2d');
  let titleCanvas = null;
  const W = 1080, H = 1920;
  const FONT = 'Kanit, Tahoma, sans-serif';
  const EMOJI = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  const PHASE_NAME = { idle: 'รอบใหม่เริ่มใน', battle: 'ศึกร้านขายดี', result: 'ประกาศผล' };

  const L = { stallTop: 600, counterY: 900, groundTop: 1000, groundBot: 1645, stage: { x: 540, y: 1150, rx: 175, ry: 44 } };
  // Character style (A/C/D) comes from the server and can change live. C is drawn a bit
  // larger because its body is shorter than the others.
  const STYLE_SCALE = { A: 1, B: 1, C: 1.15, D: 1, E: 0.96, F: 0.98 };
  let charStyle = 'C';
  function hashId(str) {
    let h = 2166136261;
    for (const ch of str) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
    return h >>> 0;
  }
  const POSE_FRAMES = { idle: 1, hold: 1, walk: 4, cheer: 3 };
  const POSE_PERIOD = { walk: (2 * Math.PI) / 9, cheer: (2 * Math.PI) / 12 };
  const vendorLooks = new Map();
  function vendorLook(i) {
    const key = `${charStyle}:${i}`;
    if (!vendorLooks.has(key)) {
      const look = Characters.makeLook(charStyle, 7001 + i * 131);
      look.top = theme.shops[i].color; // apron in the shop's color
      look.topStyle = 'overall';
      vendorLooks.set(key, look);
    }
    return vendorLooks.get(key);
  }

  let theme = null, state = null, stateAt = 0, connected = false;
  // Every theme except the night market is drawn by themes.js (shared with the preview page).
  const kit = window.ThemeKit;
  // Read-aloud. "?mute" = silent copy (the preview inside the control page).
  const muted = new URLSearchParams(location.search).has('mute');
  const voice = window.VoicePlayer.create({ role: 'scene', muted });
  // Background music plays on the same page as the voice and dips while a line is read.
  let sock = null;
  const music = window.MusicPlayer.create({ role: 'scene', muted, send: (o) => sock && sock.readyState === 1 && sock.send(JSON.stringify(o)), voiceState: voice.state });
  let visual = null, formation = 5;
  let t = 0, last = performance.now();
  const chars = new Map();
  let effects = [], toasts = [], banner = null, bigSign = null, megaShow = null, fanchantUntil = 0, heartFeverUntil = 0, heartFeverAcc = 0;
  let shopFx = [];
  let stallW = 240, stallX0 = 37;

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const stallX = (i) => stallX0 + i * (stallW + 15);
  const stallCX = (i) => stallX(i) + stallW / 2;
  // Where team i lives on screen: 4 zones like the stalls, 2 corners, or one shared spot.
  const teamX = (i) => {
    const n = theme.shops.length;
    return n === 2 ? [300, 780][i] ?? 540 : n === 1 ? 540 : stallCX(i);
  };
  const crowdRange = () => (visual ? visual.crowd : [1040, 1600]);
  const fmt = (n) => n.toLocaleString('en-US');
  const mmss = (ms) => { const s = Math.ceil(Math.max(0, ms) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

  // ---------- drawing helpers ----------
  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function text(str, x, y, size, color, o = {}) {
    ctx.font = `${o.weight || 600} ${size}px ${FONT}`;
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = o.base || 'middle';
    if (o.stroke) { ctx.lineWidth = o.strokeW || size / 5; ctx.strokeStyle = o.stroke; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
  // Emoji are drawn from Twemoji images (CC-BY 4.0) so they look the same on every PC;
  // Windows 10 fonts lack newer ones such as 🧋. Falls back to the system font while loading.
  const emojiCache = new Map();
  function emojiImg(e) {
    let img = emojiCache.get(e);
    if (!img) {
      img = new Image();
      const code = [...e].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== 'fe0f').join('-');
      img.src = `https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/72x72/${code}.png`;
      emojiCache.set(e, img);
    }
    return img;
  }
  function emoji(e, x, y, size) {
    const img = emojiImg(e);
    if (img.complete && img.naturalWidth) {
      ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
      return;
    }
    ctx.font = `${size}px ${EMOJI}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(e, x, y);
  }
  function fitText(str, size, maxW, weight = 600) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    if (ctx.measureText(str).width <= maxW) return str;
    const chars = [...str];
    while (chars.length && ctx.measureText(chars.join('') + '…').width > maxW) chars.pop();
    return chars.join('') + '…';
  }
  // Draw into a small canvas at SPR× resolution using the normal helpers.
  const SPR = 1.5;
  function offscreen(w, h, fn) {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * SPR); c.height = Math.ceil(h * SPR);
    const main = ctx;
    ctx = c.getContext('2d');
    ctx.scale(SPR, SPR);
    fn();
    ctx = main;
    return c;
  }
  function coin(x, y, r) {
    ctx.fillStyle = '#e09b00';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, Math.PI * 2); ctx.fill();
  }
  function heart(x, y, s, color, alpha = 1) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.scale(s / 32, s / 32);
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.bezierCurveTo(-28, -8, -14, -30, 0, -15);
    ctx.bezierCurveTo(14, -30, 28, -8, 0, 12);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }
  // Glows are pre-rendered sprites per color: much cheaper than a new gradient every frame.
  const glowCache = new Map();
  function glow(x, y, r, color, a) {
    if (a <= 0) return;
    let s = glowCache.get(color);
    if (!s) {
      s = document.createElement('canvas');
      s.width = s.height = 128;
      const g2 = s.getContext('2d');
      const g = g2.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, color.replace('A', 1));
      g.addColorStop(1, color.replace('A', 0));
      g2.fillStyle = g;
      g2.fillRect(0, 0, 128, 128);
      glowCache.set(color, s);
    }
    ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(s, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }

  // ---------- static background (built once) ----------
  const stars = Array.from({ length: 90 }, () => ({ x: rand(0, W), y: rand(0, 620), r: rand(0.8, 2.4), p: rand(0, 6) }));
  const buildings = [];
  for (let x = -20; x < W + 20;) {
    const w = rand(70, 150), h = rand(90, 220);
    const windows = [];
    for (let wy = 600 - h + 16; wy < 580; wy += 26) for (let wx = x + 12; wx < x + w - 18; wx += 24) if (Math.random() < 0.35) windows.push([wx, wy]);
    buildings.push({ x, w, h, windows });
    x += w + rand(4, 20);
  }

  function drawSky() {
    const g = ctx.createLinearGradient(0, 0, 0, L.groundTop);
    g.addColorStop(0, '#080720');
    g.addColorStop(0.55, '#24134a');
    g.addColorStop(1, '#5a2350');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, L.groundTop);
    for (const s of stars) {
      ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 1.3 + s.p));
      ctx.fillStyle = '#fff8e1';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    glow(880, 470, 120, 'rgba(255,236,190,A)', 0.25);
    ctx.fillStyle = '#fff3d1';
    ctx.beginPath(); ctx.arc(880, 470, 42, 0, Math.PI * 2); ctx.fill();
    for (const b of buildings) {
      ctx.fillStyle = '#170f2b';
      ctx.fillRect(b.x, 600 - b.h, b.w, b.h + 20);
      ctx.fillStyle = 'rgba(255,200,120,0.55)';
      for (const [wx, wy] of b.windows) ctx.fillRect(wx, wy, 10, 12);
    }
  }

  function drawGround() {
    const g = ctx.createLinearGradient(0, L.groundTop, 0, L.groundBot);
    g.addColorStop(0, '#3a2a3e');
    g.addColorStop(1, '#1b1422');
    ctx.fillStyle = g;
    ctx.fillRect(0, L.groundTop - 10, W, L.groundBot - L.groundTop + 10);
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const y = L.groundTop + Math.pow(i / 8, 1.6) * (L.groundBot - L.groundTop);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    theme.shops.forEach((s, i) => {
      const lit = shopLight(i);
      ctx.save();
      ctx.translate(stallCX(i), L.groundTop + 40);
      ctx.scale(1, 0.35);
      glow(0, 0, 230, hexA(s.color, 'A'), 0.18 + 0.3 * lit);
      ctx.restore();
    });
  }

  function drawStage() {
    const S = L.stage;
    const busy = [...chars.values()].some((c) => c.slot >= 0);
    if (busy) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(0, 700, 0, S.y);
      g.addColorStop(0, 'rgba(255,230,150,0)');
      g.addColorStop(1, 'rgba(255,230,150,0.22)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(S.x - 40, 700); ctx.lineTo(S.x + 40, 700); ctx.lineTo(S.x + S.rx, S.y); ctx.lineTo(S.x - S.rx, S.y); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#4a2a1c';
    ctx.beginPath(); ctx.ellipse(S.x, S.y + 14, S.rx, S.ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5a3a';
    ctx.beginPath(); ctx.ellipse(S.x, S.y, S.rx, S.ry, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const on = Math.sin(t * 5 + i) > 0 || busy;
      ctx.fillStyle = on ? '#ffe08a' : '#7a5a2a';
      ctx.beginPath(); ctx.arc(S.x + Math.cos(a) * (S.rx - 8), S.y + Math.sin(a) * (S.ry - 4), 4, 0, Math.PI * 2); ctx.fill();
    }
    text('เวทีกลางตลาด', S.x, S.y + 2, 24, 'rgba(255,240,210,0.85)');
  }

  // ---------- stalls ----------
  function shopLight(i) {
    const scores = state ? state.shops : [];
    const max = Math.max(1, ...scores);
    const share = scores[i] ? scores[i] / max : 0;
    return clamp(0.25 + 0.45 * share + (shopFx[i]?.lights || 0) * 0.6, 0, 1.2);
  }

  function drawLights() {
    // One string of bulbs hung between the stall poles.
    const anchors = [[0, 540]];
    theme.shops.forEach((_, i) => anchors.push([stallX(i) + 4, L.stallTop - 4]));
    anchors.push([stallX(theme.shops.length - 1) + stallW - 4, L.stallTop - 4], [W, 540]);
    const colors = ['#ffd166', '#ff8fab', '#80ffdb', '#ffb703', '#c77dff'];
    let n = 0;
    ctx.strokeStyle = '#2b2238';
    ctx.lineWidth = 2;
    for (let a = 0; a < anchors.length - 1; a++) {
      const [x1, y1] = anchors[a], [x2, y2] = anchors[a + 1];
      const sag = 38;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag * 2, x2, y2); ctx.stroke();
      const count = Math.max(2, Math.floor((x2 - x1) / 30));
      for (let k = 1; k < count; k++) {
        const u = k / count;
        const x = x1 + (x2 - x1) * u;
        const y = y1 + (y2 - y1) * u + sag * 4 * u * (1 - u);
        const shop = theme.shops.findIndex((_, i) => x >= stallX(i) && x <= stallX(i) + stallW);
        const boost = shop >= 0 ? shopFx[shop]?.lights || 0 : 0;
        const tw = 0.55 + 0.45 * Math.sin(t * (boost ? 9 : 2.2) + n * 1.7);
        const col = boost ? theme.shops[shop].color : colors[n % colors.length];
        glow(x, y + 6, 18 + boost * 16, hexA(col, 'A'), 0.35 * tw + boost * 0.4);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x, y + 6, 5 + boost * 2, 0, Math.PI * 2); ctx.fill();
        n++;
      }
    }
  }

  function drawStall(i) {
    const s = theme.shops[i];
    const x = stallX(i), w = stallW, cx = stallCX(i), top = L.stallTop;
    const lit = shopLight(i);
    const f = shopFx[i];
    const isWinner = state && state.phase === 'result' && state.winner === i;
    const boosted = state && state.boost && state.boost.shop === i;

    glow(cx, 800, 240, hexA(s.color, 'A'), 0.12 + 0.3 * lit);
    // back wall and shelf
    ctx.fillStyle = '#2b1f30';
    ctx.fillRect(x + 12, top + 120, w - 24, L.counterY - top - 120);
    ctx.fillStyle = '#4a3340';
    ctx.fillRect(x + 12, top + 205, w - 24, 8);
    for (let k = 0; k < 3; k++) emoji(s.icon, x + w * (0.25 + k * 0.25), top + 182, 34);
    // lamp under the awning
    glow(cx, top + 150, 120, 'rgba(255,214,140,A)', 0.25 + 0.5 * lit);
    ctx.fillStyle = '#ffe2a8';
    ctx.beginPath(); ctx.arc(cx, top + 140, 8, 0, Math.PI * 2); ctx.fill();
    // poles
    ctx.fillStyle = '#6b4a2e';
    ctx.fillRect(x + 4, top + 40, 10, L.groundTop - top - 40);
    ctx.fillRect(x + w - 14, top + 40, 10, L.groundTop - top - 40);
    // vendor
    const bob = Math.sin(t * 2 + i) * 2;
    Characters.draw(ctx, charStyle, vendorLook(i), cx + 30, L.counterY + 22 + bob, 1.05 * STYLE_SCALE[charStyle], { pose: 'idle', t: t + i });
    // awning with stripes and scallops
    const aTop = top + 44, aBot = top + 122, stripes = 8, sw = (w + 20) / stripes;
    for (let k = 0; k < stripes; k++) {
      ctx.fillStyle = k % 2 ? '#fff4e0' : s.color;
      ctx.beginPath();
      ctx.moveTo(x - 10 + k * sw + 6, aTop);
      ctx.lineTo(x - 10 + (k + 1) * sw - 6 + 6, aTop);
      ctx.lineTo(x - 10 + (k + 1) * sw, aBot);
      ctx.lineTo(x - 10 + k * sw, aBot);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(x - 10 + k * sw + sw / 2, aBot, sw / 2, 0, Math.PI); ctx.fill();
    }
    // counter
    const cg = ctx.createLinearGradient(0, L.counterY, 0, L.counterY + 95);
    cg.addColorStop(0, '#9a6a44'); cg.addColorStop(1, '#5d3b24');
    ctx.fillStyle = cg;
    rr(x + 2, L.counterY, w - 4, 95, 8); ctx.fill();
    ctx.fillStyle = s.color;
    ctx.fillRect(x + 2, L.counterY + 52, w - 4, 10);
    for (let k = 0; k < 4; k++) emoji(s.icon, x + w * (0.16 + k * 0.22), L.counterY - 4, 38);
    // sign
    ctx.save();
    if (lit > 0.7 || isWinner) { ctx.shadowColor = isWinner ? '#ffd700' : s.color; ctx.shadowBlur = 25 + (f?.flash || 0) * 30; }
    ctx.fillStyle = '#1a1325';
    rr(x + 14, top - 14, w - 28, 60, 14); ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = isWinner ? '#ffd700' : s.color;
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = s.color;
    ctx.beginPath(); ctx.arc(x + 44, top + 16, 19, 0, Math.PI * 2); ctx.fill();
    text(String(i + 1), x + 44, top + 17, 26, '#1a1325', { weight: 800 });
    text(fitText(s.name, 28, w - 90), x + 70 + (w - 84) / 2 - 6, top + 17, 28, '#fff', { weight: 600 });
    if (isWinner) emoji('🏆', x + w - 18, top - 16, 40);
    if (boosted) {
      const p = 1 + Math.sin(t * 10) * 0.08;
      ctx.save(); ctx.translate(x + w - 26, top - 18); ctx.scale(p, p);
      ctx.fillStyle = '#ff3d71'; rr(-36, -20, 72, 40, 20); ctx.fill();
      text('×2', 0, 1, 28, '#fff', { weight: 800 });
      ctx.restore();
    }
    // smoke from the grill
    if (s.smoke && Math.random() < 0.25) effects.push(new Smoke(cx - 40 + rand(-20, 20), L.counterY - 20));
    if (f?.flash) { ctx.fillStyle = `rgba(255,255,255,${f.flash * 0.25})`; ctx.fillRect(x, top - 14, w, L.counterY - top + 110); }
  }

  function drawShout(i) {
    const f = shopFx[i];
    if (!f?.shout || f.shout.until < t) return;
    const cx = teamX(i);
    const a = clamp((f.shout.until - t) / 0.4, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    const str = fitText(f.shout.text, 24, 300);
    ctx.font = `600 24px ${FONT}`;
    const bw = Math.min(320, ctx.measureText(str).width + 30);
    const bx = clamp(cx - bw / 2, 8, W - bw - 8), by = 770;
    ctx.fillStyle = '#fff';
    rr(bx, by, bw, 46, 18); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx + 10, by + 46); ctx.lineTo(cx + 30, by + 46); ctx.lineTo(cx + 30, by + 62); ctx.fill();
    text(str, bx + bw / 2, by + 24, 24, '#3a1d2e');
    ctx.restore();
  }

  // ---------- characters ----------
  class Char {
    constructor(p) {
      Object.assign(this, p);
      const left = Math.random() < 0.5;
      if (theme && theme.id === 'loy-krathong') {
        this.x = rand(230, W - 230);
        this.y = 1650;
      } else {
        this.x = left ? -50 : W + 50;
        this.y = rand(1250, 1600);
      }
      this.tx = this.x; this.ty = this.y;
      this.next = 0; this.walk = rand(0, 6); this.facing = 1; this.moving = false;
      this.phaseOff = Math.floor(rand(0, 12));
      this.slot = -1; this.say = null; this.hold = null; this.jumpUntil = 0; this.leaving = false;
      this.kneelUntil = 0; this.floatTask = null;
    }
    goFloatKrathong(onArrive) {
      const targetX = clamp(this.x < 190 || this.x > W - 190 ? rand(210, W - 210) : this.x, 190, W - 190);
      this.floatTask = { x: targetX, y: 1292, onArrive };
      this.tx = targetX; this.ty = 1292;
      this.next = t + 14;
    }
    pickTarget() {
      if (visual) {
        // Other themes: "on stage" means the front row, centered; teams gather in their zone.
        const [y0, y1] = crowdRange();
        if (this.slot >= 0) {
          this.tx = 540 + (this.slot - (this.stageCount - 1) / 2) * 120;
          this.ty = y0 + 40;
        } else if (this.shop !== null && this.shop !== undefined && !visual.roam) {
          const spread = theme.shops.length === 4 ? stallW / 2 - 20 : 180;
          this.tx = clamp(teamX(this.shop) + rand(-spread, spread), 50, W - 50);
          this.ty = rand(y0 + 90, y1);
        } else {
          if (theme && theme.id === 'loy-krathong' && Math.random() < 0.3) {
            const spots = [[90, 1444], [90, 1618], [W - 90, 1444], [W - 90, 1618]];
            const [sx, sy] = spots[Math.floor(rand(0, spots.length))];
            this.tx = sx + rand(-28, 28);
            this.ty = sy;
          } else {
            const pad = theme && theme.id === 'loy-krathong' ? 195 : 60;
            this.tx = rand(pad, W - pad);
            this.ty = rand(y0 + 90, y1);
          }
        }
        return;
      }
      const S = L.stage;
      if (this.slot >= 0) {
        this.tx = S.x + (this.slot - (this.stageCount - 1) / 2) * 110;
        this.ty = S.y + 4;
        return;
      }
      let x, y;
      if (this.shop !== null && this.shop !== undefined) {
        x = stallCX(this.shop) + rand(-stallW / 2 + 20, stallW / 2 - 20);
        y = rand(1040, 1600);
      } else {
        x = rand(60, W - 60);
        y = rand(1230, 1600);
      }
      const inStage = ((x - S.x) / (S.rx + 50)) ** 2 + ((y - S.y) / (S.ry + 70)) ** 2 < 1;
      if (inStage) y = clamp(S.y + S.ry + 80 + rand(0, 300), 1040, 1600);
      this.tx = x; this.ty = y;
    }
    update(dt) {
      if (this.floatTask) {
        this.tx = this.floatTask.x; this.ty = this.floatTask.y;
      } else if (this.kneelUntil > t) {
        // Stay seated at the water's edge for 5 seconds while releasing the krathong
      } else if (!this.leaving && t >= this.next) {
        this.pickTarget();
        this.next = t + (this.slot >= 0 ? 9999 : rand(3, 9));
      }
      const dx = this.tx - this.x, dy = this.ty - this.y, d = Math.hypot(dx, dy);
      const speed = this.slot >= 0 || this.leaving ? 240 : this.floatTask ? 175 : 75;
      if (d > 3) {
        const m = Math.min(d, speed * dt);
        this.x += (dx / d) * m; this.y += (dy / d) * m;
        this.moving = true; this.walk += dt * 11;
        if (Math.abs(dx) > 2) this.facing = dx > 0 ? 1 : -1;
      } else {
        this.moving = false;
        if (this.floatTask) {
          const cb = this.floatTask.onArrive;
          this.floatTask = null;
          this.kneelUntil = t + 5;
          this.next = t + 5.2;
          if (cb) cb(this.x);
        }
      }
      return !(this.leaving && (this.x < -45 || this.x > W + 45));
    }
    get jumping() {
      return this.jumpUntil > t || (state && state.phase === 'result' && state.winner !== null && state.winner === this.shop) || this.slot >= 0;
    }
    get scale() {
      if (visual) { const [y0, y1] = crowdRange(); return 0.82 + clamp((this.y - y0) / (y1 - y0), 0, 1) * 0.33; }
      return 0.82 + ((this.y - L.groundTop) / (L.groundBot - L.groundTop)) * 0.33;
    }
    draw() {
      const s = this.scale;
      const kneeling = this.kneelUntil > t && !this.moving;
      const j = !kneeling && this.jumping ? Math.abs(Math.sin(t * 9 + this.walk)) * 16 * s : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(this.x, this.y, (kneeling ? 24 : 20) * s, 7 * s, 0, 0, Math.PI * 2); ctx.fill();
      const holding = this.hold && this.hold.until > t;
      const pose = kneeling || holding ? 'hold' : this.jumping ? 'cheer' : this.moving ? 'walk' : 'idle';
      const f = this.frameFor(pose);
      const q = (s * STYLE_SCALE[charStyle]) / f.rs;
      const fy = this.y - j + (kneeling ? 8 * s : 0);
      const sy = kneeling ? 0.78 : 1;
      ctx.save();
      ctx.translate(this.x, fy);
      ctx.scale(this.facing < 0 ? -1 : 1, sy);
      ctx.drawImage(f.c, -f.ox * q, -f.oy * q, f.c.width * q, f.c.height * q);
      ctx.restore();
      const r = { top: fy + f.top * q * sy, hand: [this.x + f.hand[0] * q * this.facing, fy + f.hand[1] * q * sy] };
      if (kneeling) emoji('🙏', this.x + 24 * s, r.top + 8 * s, 22 * s);
      // Theme props, e.g. K-pop lightsticks or Loy Krathong festival hand props.
      if (visual && visual.crowdProp) visual.crowdProp({ id: hashId(this.id), kneeling }, r, s);
      const hy = r.top - 26 * s;
      this.badgeY = hy;
      const sp = this.sprites();
      ctx.drawImage(sp.badge, this.x - 26 * s, hy - 26 * s, 52 * s, 52 * s);
      if (this.crown) emoji('👑', this.x, hy - 36 * s, 30 * s);
      if (holding) emoji(this.hold.e, r.hand[0], r.hand[1] - 12 * s, 30 * s);
      ctx.drawImage(sp.name, this.x - (sp.name.width / SPR) * s / 2, this.y + 2 * s, (sp.name.width / SPR) * s, (sp.name.height / SPR) * s);
    }
    // Each pose is cut into a few frames, drawn once into a small canvas and reused.
    // Drawing every outlined shape for 60 viewers each frame is too slow for LIVE Studio.
    frameFor(pose) {
      const n = POSE_FRAMES[pose];
      const k = n === 1 ? 0 : (Math.floor((t / POSE_PERIOD[pose]) * n) + this.phaseOff) % n;
      if (this._framesStyle !== charStyle) { this._frames = new Map(); this._framesStyle = charStyle; }
      const key = `${pose}${k}`;
      let f = this._frames.get(key);
      if (!f) {
        const rs = 1.15 * STYLE_SCALE[charStyle];
        const c = document.createElement('canvas');
        c.width = Math.ceil(100 * rs); c.height = Math.ceil(162 * rs);
        const ox = c.width / 2, oy = Math.ceil(148 * rs);
        const look = this.look();
        // 43 = 10 blink cycles of 4.3 s; this offset keeps the eyes open in cached frames.
        const base = 43 - (look.seed % 97) / 10 + 0.3;
        const tt = base + (n === 1 ? 0 : (k / n) * POSE_PERIOD[pose]);
        const res = Characters.draw(c.getContext('2d'), charStyle, look, ox, oy, rs, { pose, t: tt });
        f = { c, ox, oy, rs, top: res.top - oy, hand: [res.hand[0] - ox, res.hand[1] - oy] };
        this._frames.set(key, f);
      }
      return f;
    }
    look() {
      if (this._lookStyle !== charStyle) {
        this._look = Characters.makeLook(charStyle, hashId(this.id));
        this._lookStyle = charStyle;
      }
      return this._look;
    }
    // Badge and name are rendered once into small canvases; redrawing stroked text for every viewer each frame is slow.
    sprites() {
      // The viewer's profile picture once it has loaded; the letter badge until then.
      const img = kit ? kit.avatarImage(this.avatar) : null;
      const key = `${this.name}|${this.initial}|${this.color}|${img ? this.avatar : ''}`;
      if (this._key !== key) {
        this._key = key;
        const badge = offscreen(52, 52, () => {
          ctx.fillStyle = this.color;
          ctx.beginPath(); ctx.arc(26, 26, 22, 0, Math.PI * 2); ctx.fill();
          if (img) {
            kit.circleImage(ctx, img, 26, 26, 22);
            // Ring in the viewer's own color, so people can still be told apart at a glance.
            ctx.lineWidth = 4; ctx.strokeStyle = this.color;
            ctx.beginPath(); ctx.arc(26, 26, 22, 0, Math.PI * 2); ctx.stroke();
          } else {
            ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke();
            text(this.initial, 26, 28, 24, '#fff', { weight: 800, stroke: 'rgba(0,0,0,0.25)', strokeW: 3 });
          }
        });
        const str = fitText(this.name, 19, 140, 400);
        ctx.font = `400 19px ${FONT}`;
        const w = Math.ceil(ctx.measureText(str).width) + 12;
        const name = offscreen(w, 30, () => text(str, w / 2, 15, 19, '#fff', { weight: 400, stroke: 'rgba(20,10,30,0.85)', strokeW: 4 }));
        this._sp = { badge, name };
      }
      return this._sp;
    }
    drawBubble() {
      if (!this.say || this.say.until < t) return;
      const s = this.scale;
      const str = fitText(this.say.text, 22, 280, 400);
      ctx.font = `400 22px ${FONT}`;
      const bw = ctx.measureText(str).width + 26, bh = 40;
      const bx = clamp(this.x - bw / 2, 6, W - bw - 6), by = (this.badgeY ?? this.y - 132 * s) - 30 * s - bh - 8;
      ctx.globalAlpha = clamp((this.say.until - t) / 0.4, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      rr(bx, by, bw, bh, 16); ctx.fill();
      ctx.beginPath(); ctx.moveTo(this.x - 8, by + bh); ctx.lineTo(this.x + 8, by + bh); ctx.lineTo(this.x, by + bh + 10); ctx.fill();
      text(str, bx + bw / 2, by + bh / 2 + 1, 22, '#2a1838', { weight: 400 });
      ctx.globalAlpha = 1;
    }
  }

  // ---------- effects ----------
  class Smoke {
    constructor(x, y) { this.x = x; this.y = y; this.life = 1.6; this.r = rand(8, 14); }
    update(dt) { this.life -= dt; this.y -= 40 * dt; this.x += Math.sin(t * 2 + this.y) * 10 * dt; this.r += 10 * dt; return this.life > 0; }
    draw() { ctx.fillStyle = `rgba(230,220,240,${0.12 * (this.life / 1.6)})`; ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2); ctx.fill(); }
  }
  class Heart {
    constructor(x, y) { this.x = x; this.y = y; this.vx = rand(-30, 30); this.vy = rand(-170, -110); this.life = 2.2; this.size = rand(22, 38); this.c = ['#ff4d8d', '#ff7aa8', '#ff2e63', '#ffb3c7'][Math.floor(rand(0, 4))]; }
    update(dt) { this.life -= dt; this.x += this.vx * dt + Math.sin(this.life * 5) * 0.6; this.y += this.vy * dt; return this.life > 0; }
    draw() { heart(this.x, this.y, this.size, this.c, clamp(this.life / 0.8, 0, 1)); }
  }
  class FlyIcon {
    constructor(shop, target, e, delay) { this.sx = teamX(shop) + rand(-50, 50); this.sy = L.counterY - 10; this.c = target; this.e = e; this.p = -delay; }
    update(dt) { this.p += dt / 0.9; return this.p < 1.15; }
    draw() {
      if (this.p < 0) return;
      const u = Math.min(1, this.p), tx = this.c.x, ty = this.c.y - 70 * this.c.scale;
      const x = this.sx + (tx - this.sx) * u, y = this.sy + (ty - this.sy) * u - Math.sin(u * Math.PI) * 160;
      ctx.globalAlpha = this.p > 1 ? clamp((1.15 - this.p) / 0.15, 0, 1) : 1;
      emoji(this.e, x, y, 42 + Math.sin(u * Math.PI) * 14);
      ctx.globalAlpha = 1;
    }
  }
  class Spark {
    constructor(x, y, color, speed, life) { const a = rand(0, Math.PI * 2), v = rand(speed * 0.4, speed); this.x = x; this.y = y; this.vx = Math.cos(a) * v; this.vy = Math.sin(a) * v; this.c = color; this.life = life; this.max = life; }
    update(dt) { this.life -= dt; this.vy += 120 * dt; this.vx *= 0.985; this.vy *= 0.985; this.x += this.vx * dt; this.y += this.vy * dt; return this.life > 0; }
    draw() { const a = this.life / this.max; ctx.fillStyle = this.c; ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(this.x, this.y, 2 + 3 * a, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
  }
  class Confetti {
    constructor(x) { this.x = x; this.y = rand(-40, 0) + 560; this.vy = rand(120, 220); this.vx = rand(-40, 40); this.r = rand(0, 6); this.c = ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#c77dff'][Math.floor(rand(0, 5))]; this.life = 4; }
    update(dt) { this.life -= dt; this.y += this.vy * dt; this.x += this.vx * dt; this.r += dt * 6; return this.life > 0 && this.y < L.groundBot; }
    draw() { ctx.save(); ctx.translate(this.x, this.y); ctx.rotate(this.r); ctx.fillStyle = this.c; ctx.fillRect(-6, -3, 12, 6); ctx.restore(); }
  }

  class BurstFlash {
    constructor(x, y, color, r = 130) { this.x = x; this.y = y; this.c = color; this.r = r; this.life = 0.45; this.max = 0.45; }
    update(dt) { this.life -= dt; return this.life > 0; }
    draw() {
      const a = this.life / this.max;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      glow(this.x, this.y, this.r * (1.3 - 0.3 * a), this.c, a * 0.85);
      glow(this.x, this.y, this.r * 0.45, '#ffffff', a * 0.9);
      ctx.restore();
    }
  }

  function firework(x, y, big = false) {
    const c = ['#ffd166', '#ff4d8d', '#80ffdb', '#c77dff', '#ffffff', '#ff9f1c'][Math.floor(rand(0, 6))];
    const n = big ? 88 : 46;
    const spd = big ? 460 : 340;
    for (let k = 0; k < n; k++) effects.push(new Spark(x, y, c, spd, rand(big ? 1.2 : 1.0, big ? 2.2 : 1.7)));
    if (big) effects.push(new BurstFlash(x, y, c, 150));
  }
  function fireworks(count, big = false) {
    for (let k = 0; k < count; k++) setTimeout(() => firework(rand(110, W - 110), rand(380, 840), big || k % 2 === 0), k * 240);
  }
  function confetti(xFrom, xTo, n) {
    for (let k = 0; k < n; k++) effects.push(new Confetti(rand(xFrom, xTo)));
  }
  function triggerMegaShow(name, label, color) {
    const dur = theme.effects.bigSignSec || 15;
    bigSign = { name, label, color, start: t, dur, until: t + dur };
    megaShow = { color: color || '#ffd166', start: t, until: t + dur };
    fireworks(18, true);
    confetti(20, W - 20, 65);
    setTimeout(() => confetti(20, W - 20, 50), 1800);
    setTimeout(() => confetti(20, W - 20, 45), 3600);
    for (const ch of chars.values()) {
      ch.jumpUntil = Math.max(ch.jumpUntil, t + 3);
      if (Math.random() < 0.6) effects.push(new Heart(ch.x + rand(-16, 16), ch.y - 110 * ch.scale));
    }
  }
  function toast(str, color) {
    toasts.unshift({ str, color, until: t + 3.2 });
    toasts = toasts.slice(0, 3);
  }
  function showBanner(title, sub, color, dur = 3) {
    banner = { title, sub, color, start: t, until: t + dur };
  }

  // Neon sign with the sender's name rising from their head (K-pop, 5 coins).
  class NameSign {
    constructor(c, name, color) { this.c = c; this.name = name; this.color = color; this.life = 2.6; }
    update(dt) { this.life -= dt; return this.life > 0; }
    draw() {
      const u = 1 - this.life / 2.6, x = this.c.x, y = (this.c.badgeY ?? this.c.y - 130) - 50 - u * 90;
      ctx.save();
      ctx.globalAlpha = clamp(this.life / 0.5, 0, 1);
      ctx.font = `800 26px ${FONT}`;
      const w = ctx.measureText(this.name).width + 36;
      ctx.shadowColor = this.color; ctx.shadowBlur = 22;
      ctx.fillStyle = 'rgba(20,8,36,0.9)'; rr(x - w / 2, y - 22, w, 44, 12); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = this.color; ctx.stroke();
      ctx.shadowBlur = 0;
      text(this.name, x, y + 1, 26, '#fff', { weight: 800 });
      ctx.restore();
    }
  }
  // Shout from the stage (K-pop, 10 coins): a big bubble from the center of the stage.
  let stageShout = null;
  function drawStageShout() {
    if (!stageShout || stageShout.until < t) return;
    const a = clamp((stageShout.until - t) / 0.4, 0, 1), pop = 1 + Math.max(0, 0.25 - (3 - (stageShout.until - t))) * 0.8;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(W / 2, 840); ctx.scale(pop, pop);
    const str = fitText(stageShout.text, 34, 760, 800);
    ctx.font = `800 34px ${FONT}`;
    const w = ctx.measureText(str).width + 50;
    ctx.fillStyle = '#ffffff'; rr(-w / 2, -32, w, 64, 26); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-14, 30); ctx.lineTo(14, 30); ctx.lineTo(0, 54); ctx.fill();
    text(str, 0, 1, 34, '#c2185b', { weight: 800 });
    ctx.restore();
  }

  // K-pop center battle: each gift tier has its own moment; points go to the sender, not a team.
  function centerGift(f, c) {
    const color = c && c.shop !== null ? theme.shops[c.shop].color : '#ff5fb7';
    const label = theme.giftTiers[f.tier]?.label || '';
    if (c) { c.jumpUntil = t + 1.4; c.hold = { e: '📣', until: t + 1.4 }; }
    if (c) for (let k = 0; k < 3 + f.tier; k++) effects.push(new Heart(c.x + rand(-20, 20), c.y - 120 * c.scale));
    if (f.tier === 1 && c) effects.push(new NameSign(c, f.name, color));
    if (f.tier >= 2) stageShout = { text: `ขอบคุณ ${f.name}!!`, until: t + 3 };
    if (f.tier >= 3 && kit) kit.live.fancam = { name: f.name, seed: hashId(f.id), avatar: c ? c.avatar : '', until: t + 8, dur: 8 };
    if (f.tier >= 4) showBanner(`${f.name}: ${label}!`, state && state.phase === 'battle' ? 'แต้มของตัวเอง ×2 นาน 20 วินาที' : 'ได้มงกุฎ 10 นาที', '#ff5fb7');
    if (f.tier >= 5) triggerMegaShow(f.name, label, color);
    toast(f.pts ? `${f.name} +${fmt(f.pts)} แต้ม · ${label}` : `${f.name} ส่งของขวัญ ${f.coins} เหรียญ`, color);
  }

  // tier: 0 = free (typed "ลอย"), 1..6 = gifts of 1 · 5 · 10 · 30 · 100 · 299 coins.
  // The design set (A–D) is picked at random so the river shows all 4 styles mixed.
  // x = null: float in from a random edge; otherwise start there (a viewer launching it from the plaza).
  // Either way it floats across and leaves off the other edge; big ones float slower.
  // y1: where it ends up (near the plaza = low, far bank = high); it drifts there as it crosses.
  function spawnKrathong(name, tier = 0, x = null, y = rand(940, 1240), y1 = null) {
    if (!kit) return;
    if (!kit.live.krathongs) kit.live.krathongs = [];
    const margin = tier >= 6 ? 230 : tier >= 5 ? 170 : 90;
    const dir = x === null ? (Math.random() < 0.5 ? 1 : -1) : (x < W / 2 ? 1 : -1);
    const x0 = x === null ? (dir > 0 ? -margin : W + margin) : x;
    const x1 = dir > 0 ? W + margin : -margin;
    const speed = tier >= 6 ? 30 : tier >= 5 ? 36 : rand(42, 58);
    const k = {
      x: x0, y,
      tier,
      set: 'ABCD'[Math.floor(Math.random() * 4)],
      name: name || '',
      drift: x1 - x0,
      dy: (y1 === null ? clamp(y + rand(-90, 90), 935, 1245) : y1) - y,
      start: t,
      until: t + Math.abs(x1 - x0) / speed,
    };
    kit.live.krathongs.push(k);
    if (kit.live.krathongs.length > 45) kit.live.krathongs.shift();
    krAttach(k);
    return k;
  }

  // ---------- krathongs kept for 24 h ----------
  // The server keeps every krathong a real viewer released today (data/krathongs.json).
  // A new one stays on screen for its first 5 minutes: each time it floats out of one side
  // it floats straight back in. After that it comes and goes at random: it floats out, is
  // away for a random while, then floats in again, until it is 24 hours old.
  const KR_TTL = 24 * 60 * 60 * 1000;
  const KR_FRESH_SEC = 5 * 60;   // new krathongs stay on screen this long
  const KR_MAX_OLDER = 18;       // older ones on the river at the same time (new ones always fit)
  const KR_AWAY = [20, 120];     // older ones are away this many seconds between visits
  const krPool = new Map(); // id -> { rec, k (on the river now), shown, addedAt, freshUntil, backAt }
  function krAdd(rec, fresh) {
    if (!rec || Date.now() - rec.at > KR_TTL || krPool.has(rec.id)) return;
    const ageSec = fresh ? 0 : (Date.now() - rec.at) / 1000;
    krPool.set(rec.id, {
      rec, k: null, shown: !fresh, addedAt: t,
      freshUntil: t + Math.max(0, KR_FRESH_SEC - ageSec),
      backAt: t + rand(0, KR_AWAY[1]),
    });
  }
  // A krathong just released on screen (viewer walked to the water, or a gift) is the
  // pool's newest matching one: link them so it is not shown twice.
  function krAttach(k) {
    if (k.pid) return;
    let best = null;
    for (const e of krPool.values()) if (!e.shown && e.rec.tier === k.tier && e.rec.name === k.name && (!best || e.rec.at > best.rec.at)) best = e;
    if (!best) return;
    best.shown = true; best.k = k; k.pid = best.rec.id; k.set = best.rec.set;
  }
  // Float one pool krathong in from a random edge; ahead > 0 starts it partway across.
  function krSpawn(e, ahead = 0) {
    const rec = e.rec;
    e.shown = true;
    const k = spawnKrathong(rec.name, rec.tier, null, rand(940, 1240));
    if (!k) return;
    k.pid = rec.id; k.set = rec.set;
    if (ahead) { const d = (k.until - k.start) * ahead; k.start -= d; k.until -= d; }
    e.k = k;
  }
  let krNext = 0;
  function krTick() {
    if (!kit || !theme || theme.id !== 'loy-krathong' || t < krNext) return;
    krNext = t + 0.5;
    const river = kit.live.krathongs || [];
    const now = Date.now();
    let older = 0;
    for (const [id, e] of krPool) {
      if (now - e.rec.at > KR_TTL) {
        krPool.delete(id);
        if (e.k) { const i = river.indexOf(e.k); if (i >= 0) river.splice(i, 1); }
        continue;
      }
      // Floated out: a new one comes straight back; an older one is away for a while.
      if (e.k && (t >= e.k.until || !river.includes(e.k))) {
        e.k = null;
        e.backAt = t < e.freshUntil ? t : t + rand(KR_AWAY[0], KR_AWAY[1]);
      }
      if (e.k && t >= e.freshUntil) older++;
    }
    for (const e of krPool.values()) {
      if (e.k) continue;
      // Released but never shown (e.g. the viewer's character was off screen): float it in.
      if (!e.shown) { if (t - e.addedAt > 12) krSpawn(e); continue; }
      if (t < e.freshUntil) { krSpawn(e); continue; }
    }
    // Older ones whose time away is over, in random order, while there is room.
    const ready = [...krPool.values()].filter((e) => e.shown && !e.k && t >= e.freshUntil && t >= e.backAt);
    while (older < KR_MAX_OLDER && ready.length) {
      const e = ready.splice(Math.floor(Math.random() * ready.length), 1)[0];
      krSpawn(e);
      older++;
    }
  }
  // Page opened / reloaded: take today's krathongs from the server; put some of them already
  // partway across so the river is not empty, the rest come in later at random.
  function krLoad(items, clear) {
    krPool.clear();
    // "Clear krathongs" on the control page: empty the river right away.
    if (clear && kit && kit.live.krathongs) kit.live.krathongs.length = 0;
    for (const rec of items || []) krAdd(rec, false);
    if (!kit || !theme || theme.id !== 'loy-krathong') return;
    const all = [...krPool.values()];
    const fresh = all.filter((e) => t < e.freshUntil);
    const rest = all.filter((e) => t >= e.freshUntil).sort(() => Math.random() - 0.5).slice(0, Math.ceil(KR_MAX_OLDER / 2));
    for (const e of [...fresh, ...rest]) krSpawn(e, Math.random() * 0.85);
  }

  function spawnLantern(name, color = '#ff9f43', x = rand(100, W - 100)) {
    if (!kit) return;
    if (!kit.live.lanterns) kit.live.lanterns = [];
    kit.live.lanterns.push({ x, color, name: name || '', seed: rand(0, 10), start: t, until: t + 14 });
    if (kit.live.lanterns.length > 30) kit.live.lanterns.shift();
  }
  function spawnWish(textStr, x = rand(150, W - 150), y = rand(1120, 1240)) {
    if (!kit) return;
    if (!kit.live.wishes) kit.live.wishes = [];
    kit.live.wishes.push({ text: textStr, x, y, seed: rand(0, 10), start: t, until: t + 7.5 });
    if (kit.live.wishes.length > 16) kit.live.wishes.shift();
  }

  // ---------- server events ----------
  function onFx(f) {
    const c = f.id ? chars.get(f.id) : null;
    const shop = theme.shops[f.shop];
    switch (f.kind) {
      case 'say':
        if (c) c.say = { text: f.text, until: t + 4 };
        if (theme.id === 'loy-krathong' && c && /อธิษฐาน|ขอพร|สาธุ/.test(f.text)) {
          const clean = f.text.replace(/^(อธิษฐาน|ขอพร|สาธุ)\s*/i, '').trim() || 'สมหวังทุกประการ 🙏';
          spawnWish(`${c.name}: ${clean}`);
        }
        break;
      case 'pick':
        if (c) { c.shop = f.shop; c.next = 0; c.say = { text: `${theme.pickVerb || 'เชียร์'}${shop.name}`, until: t + 2.2 }; }
        break;
      case 'act': {
        // "shop" means: hold the icon of the viewer's own team (e.g. the food they eat).
        const e = f.emoji === 'shop' ? (c && c.shop !== null ? theme.shops[c.shop].icon : '🍡') : f.emoji || '✨';
        if (c) { c.hold = { e, until: t + 3.5 }; c.jumpUntil = t + 0.8; }
        if (theme.id === 'loy-krathong' && c) {
          const colors = ['#ff7eb6', '#ffd166', '#70d6ff', '#ff9f43'];
          const teamIdx = hashId(c.id) % 4;
          if (e === '🏮') {
            spawnLantern(c.name, colors[teamIdx], clamp(c.x + rand(-50, 50), 90, W - 90));
          } else if (e === '🙏' || e === '✨') {
            c.goFloatKrathong((rx) => {
              spawnWish(`${c.name}: ขอให้สมหวัง ✨`, rx);
              spawnKrathong(c.name, 0, rx, rand(1215, 1250), rand(940, 1120));
            });
          } else {
            c.goFloatKrathong((rx) => {
              spawnKrathong(c.name, 0, rx, rand(1215, 1250), rand(940, 1120));
            });
          }
        }
        break;
      }
      case 'hearts': {
        for (let k = 0; k < f.count; k++) {
          const x = c ? c.x + rand(-15, 15) : rand(80, W - 80);
          const y = c ? c.y - 120 * c.scale : rand(1300, 1600);
          effects.push(new Heart(x, y));
        }
        break;
      }
      case 'gift': {
        if (theme.mode === 'center') { centerGift(f, c); break; }
        const fx = shopFx[f.shop];
        if (c) {
          c.shop = f.shop;
          c.jumpUntil = t + 1.2;
          for (let k = 0; k < Math.min(1 + f.tier, 5); k++) effects.push(new FlyIcon(f.shop, c, shop.icon, k * 0.12));
        }
        const tierLabel = theme.giftTiers[f.tier]?.label || '';
        const shopWord = visual ? shop.name : `ร้าน${shop.name}`;
        if (f.tier >= 1) { fx.shout = { text: `${shop.vendor || shop.name}: ขอบคุณ ${f.name}!`, until: t + 3 }; fx.flash = 1; }
        if (f.tier >= 2) fx.lights = 1;
        if (f.tier >= 4) {
          const title = visual ? `${f.name}: ${tierLabel}!` : `${f.name} เหมาร้าน${shop.name}!`;
          showBanner(title, state && state.phase === 'battle' ? `คะแนน${shopWord} ×2 นาน 20 วินาที` : 'ได้มงกุฎ 10 นาที', shop.color);
        }
        if (f.tier >= 5) triggerMegaShow(f.name, tierLabel, shop.color);
        if (theme.id === 'loy-krathong') {
          const release = (fn) => (c ? c.goFloatKrathong(fn) : fn(null));
          // Gift tier 0..5 -> krathong tier 1..6; 100 and 299 coins float in the middle, big.
          if (f.tier <= 3) release((rx) => spawnKrathong(f.name, f.tier + 1, rx, rand(1215, 1250), rand(940, 1180)));
          if (f.tier === 2) spawnLantern(f.name, shop.color);
          if (f.tier === 4) { release((rx) => spawnKrathong(f.name, 5, rx, rand(1180, 1230), rand(990, 1140))); spawnLantern(f.name, '#ffd166'); }
          else if (f.tier >= 5) {
            release((rx) => spawnKrathong(f.name, 6, rx, rand(1170, 1220), rand(1020, 1130)));
            for (let k = 0; k < 10; k++) setTimeout(() => spawnLantern(k < 2 ? f.name : '', ['#ff7eb6', '#ffd166', '#70d6ff', '#ff9f43'][k % 4]), k * 250);
          }
        }
        const verb = visual ? 'เชียร์' : 'อุดหนุน';
        toast(f.pts ? `${f.name} ${verb}${shopWord} +${fmt(f.pts)}` : `${f.name} ส่งของขวัญ ${f.coins} เหรียญ`, shop.color);
        break;
      }
      case 'follow':
        fireworks(5, true);
        if (c) {
          c.jumpUntil = t + 2.5;
          c.say = { text: 'กดติดตามแล้ว! 🎆', until: t + 3 };
        }
        if (theme.id === 'loy-krathong') spawnLantern(f.name, '#ffd166');
        toast(`🎆 ${f.name} กดติดตาม! จุดพลุฉลอง!`, '#ffd166');
        break;
      case 'fireworks': {
        fireworks(6);
        const isFanchant = theme.mode === 'center';
        const dur = isFanchant ? 4.5 : 2.5;
        heartFeverUntil = t + 90;
        if (isFanchant) {
          fanchantUntil = t + dur;
          stageShout = { text: 'FANCHANT TIME!! กรี๊ดดด!', until: t + 4 };
          confetti(40, W - 40, 35);
        }
        if (theme.id === 'loy-krathong') {
          for (let k = 0; k < 12; k++) setTimeout(() => spawnLantern('', ['#ff7eb6', '#ffd166', '#70d6ff', '#ff9f43'][k % 4]), k * 200);
        }
        const chants = ['แชนท์!! 💖', 'กรี๊ดดด! 🎶', 'สู้ๆ!! ✨'];
        for (const ch of chars.values()) {
          ch.jumpUntil = Math.max(ch.jumpUntil, t + dur);
          if (Math.random() < (isFanchant ? 0.75 : 0.4)) {
            effects.push(new Heart(ch.x + rand(-18, 18), ch.y - 110 * ch.scale));
          }
          if (isFanchant && !ch.say && Math.random() < 0.25) {
            ch.say = { text: chants[Math.floor(rand(0, chants.length))], until: t + 2.5 };
          }
        }
        // A big gift fills the meter in the same moment; keep its banner instead.
        if (!banner || banner.until < t) {
          showBanner(
            isFanchant ? 'แฟนแชนท์เต็มแล้ว! (FANCHANT!)' : `${theme.hypeName || 'ตลาดคึกคัก'}เต็มแล้ว!`,
            isFanchant ? 'ทั้งฮอลล์ชูแท่งไฟร้องเชียร์พร้อมกัน!' : 'ขอบคุณทุกหัวใจ',
            '#ff4d8d',
            isFanchant ? 3.5 : 2.5
          );
        }
        break;
      }
      case 'center':
        // Someone new took #1.
        if (f.first) showBanner(`${f.name} คือเซ็นเตอร์คนแรก!`, 'ใครจะแซงได้?', '#ffd166', 3);
        else showBanner('CENTER CHANGE!', `${f.name} แซงขึ้นเป็นเซ็นเตอร์!`, '#ffd166', 3.5);
        fireworks(3);
        break;
      case 'phase': {
        if (theme.mode === 'center') {
          if (f.phase === 'battle') showBanner('เริ่มศึกชิงเซ็นเตอร์!', 'แต้มเริ่มใหม่ ส่งของขวัญเก็บแต้ม ติด Top ได้ขึ้นเวที', '#ff5fb7', 3.5);
          break;
        }
        const n = theme.shops.length;
        const pick = theme.mode === 'coop' ? 'ส่งของขวัญช่วยกันแต่งร้าน' : `พิมพ์ ${n === 2 ? '1 หรือ 2' : `1–${n}`} เลือกฝั่ง แล้วส่งของขวัญเชียร์`;
        if (f.phase === 'battle') showBanner(`เริ่ม${theme.phaseName || 'รอบใหม่'}!`, visual ? pick : 'พิมพ์ 1–4 เลือกร้าน แล้วส่งของขวัญอุดหนุน', '#ffb84d', 3);
        break;
      }
      case 'winner':
        if (theme.mode === 'center') {
          if (f.center) {
            showBanner(`${f.center.name} คือเซ็นเตอร์ประจำรอบ!`, `${fmt(f.center.pts)} แต้ม · ได้มงกุฎ 10 นาที · เข้า Hall of Fame`, '#ffd166', 6);
            confetti(0, W, 120);
            fireworks(6);
          } else showBanner('รอบนี้ยังไม่มีเซ็นเตอร์', 'รอบหน้าเริ่มเร็วๆ นี้', '#a39fbd', 3);
        } else if (theme.mode === 'coop') {
          showBanner('จบรอบแล้ว ขอบคุณทุกคน!', 'ร้านสวยขึ้นอีกขั้น', '#f2c28b', 4);
          confetti(0, W, 60);
        } else if (f.shop === null) showBanner(visual ? 'รอบนี้ยังไม่มีใครได้คะแนน' : 'รอบนี้ยังไม่มีร้านไหนขายได้', 'รอบหน้าเริ่มเร็วๆ นี้', '#a39fbd', 3);
        else {
          showBanner(visual ? `${shop.name} ชนะรอบนี้!` : `ร้าน${shop.name} ขายดีที่สุด!`, visual ? 'แฟนๆ ฝั่งนี้เฮ!' : 'ลูกค้าประจำร้านนี้เฮ!', shop.color, 5);
          confetti(teamX(f.shop) - 180, teamX(f.shop) + 180, 80);
          fireworks(4);
        }
        break;
    }
  }

  function sync(s) {
    state = s; stateAt = performance.now();
    const ids = new Set();
    const stagers = s.players.filter((p) => p.stage).map((p) => p.id);
    for (const p of s.players) {
      ids.add(p.id);
      let c = chars.get(p.id);
      if (!c) { c = new Char(p); chars.set(p.id, c); }
      const slot = stagers.indexOf(p.id);
      if (c.shop !== p.shop || c.slot !== slot || c.stageCount !== stagers.length || c.leaving) c.next = 0;
      Object.assign(c, { name: p.name, initial: p.initial, color: p.color, avatar: p.avatar || '', shop: p.shop, crown: p.crown, slot, stageCount: stagers.length, leaving: false });
    }
    for (const c of chars.values()) {
      if (!ids.has(c.id) && !c.leaving) { c.leaving = true; c.slot = -1; c.tx = c.x < W / 2 ? -60 : W + 60; c.ty = c.y; }
    }
  }

  // ---------- HUD ----------
  function drawHUD() {
    // title: blurred glow is costly, so it is drawn once into its own canvas
    if (!titleCanvas) {
      titleCanvas = document.createElement('canvas');
      titleCanvas.width = W; titleCanvas.height = 180;
      const main = ctx;
      ctx = titleCanvas.getContext('2d');
      ctx.shadowColor = '#ff8a00'; ctx.shadowBlur = 30;
      const g = ctx.createLinearGradient(0, 50, 0, 130);
      g.addColorStop(0, '#fff3b0'); g.addColorStop(1, '#ffb703');
      text(theme.title, W / 2, 92, 86, g, { weight: 800, stroke: '#4a1a00', strokeW: 10 });
      ctx = main;
    }
    ctx.drawImage(titleCanvas, 0, 0);

    if (!state) return;
    // phase pill
    const remain = state.remainingMs - (performance.now() - stateAt);
    const hot = state.multiplier > 1;
    const label = state.phase === 'result' ? 'ประกาศผล' : state.endless ? `${PHASE_NAME.battle} · รอบยาว` : `${PHASE_NAME[state.phase]} ${mmss(remain)}`;
    ctx.fillStyle = hot ? '#d62857' : 'rgba(20,12,40,0.85)';
    rr(W / 2 - 250, 148, 500, 58, 29); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = hot ? '#ffd166' : 'rgba(255,209,102,0.6)'; ctx.stroke();
    text(hot ? `${label} · ×2 ช่วงสุดท้าย!` : label, W / 2, 178, 30, '#fff', { weight: 600 });

    // shop score cards
    const n = theme.shops.length, cw = (W - 40 - (n - 1) * 12) / n;
    const max = Math.max(1, ...state.shops);
    const leader = state.shops.some((v) => v > 0) ? state.shops.indexOf(Math.max(...state.shops)) : -1;
    theme.shops.forEach((s, i) => {
      const x = 20 + i * (cw + 12), y = 224;
      ctx.fillStyle = 'rgba(20,12,40,0.82)';
      rr(x, y, cw, 92, 16); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = i === leader ? '#ffd166' : hexA(s.color, 0.6); ctx.stroke();
      emoji(s.icon, x + 30, y + 30, 30);
      text(fitText(`${i + 1} ${s.name}`, 22, cw - 64), x + 54, y + 30, 22, '#fff', { align: 'left', weight: 600 });
      if (i === leader) emoji('👑', x + cw - 22, y + 4, 26);
      text(fmt(state.shops[i]), x + cw / 2, y + 62, 28, s.color, { weight: 800 });
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      rr(x + 14, y + 80, cw - 28, 6, 3); ctx.fill();
      ctx.fillStyle = s.color;
      rr(x + 14, y + 80, (cw - 28) * (state.shops[i] / max), 6, 3); ctx.fill();
    });

    // top 5 + how to play
    if (bigSign && bigSign.until > t) { drawBigSign(); return; }
    ctx.fillStyle = 'rgba(20,12,40,0.78)';
    rr(20, 334, 500, 214, 18); ctx.fill();
    text(`Top 5 ผู้อุดหนุน · ${state.topLabel}`, 40, 362, 24, '#ffd166', { align: 'left' });
    if (!state.top.length) text('ยังไม่มีคนส่งของขวัญ', 270, 448, 22, 'rgba(255,255,255,0.5)', { weight: 400 });
    state.top.slice(0, 5).forEach((p, k) => {
      const y = 400 + k * 33;
      text(`${k + 1}.`, 44, y, 22, k === 0 ? '#ffd166' : '#d8d0f0', { align: 'left' });
      text(fitText(p.name, 22, 300, 400), 78, y, 22, '#fff', { align: 'left', weight: 400 });
      text(fmt(p.coins), 476, y, 22, '#ffd166', { align: 'right' });
      coin(492, y, 9);
    });
    ctx.fillStyle = 'rgba(20,12,40,0.78)';
    rr(540, 334, 520, 214, 18); ctx.fill();
    text('วิธีเล่น', 560, 362, 24, '#ffd166', { align: 'left' });
    theme.how.forEach((h, k) => text(`• ${h}`, 560, 402 + k * 36, 21, '#ece6ff', { align: 'left', weight: 400 }));
  }

  function drawFanchantWave() {
    if (fanchantUntil <= t) return;
    const fade = clamp((fanchantUntil - t) / 0.8, 0, 1);
    const waveY = 1040 + ((t * 360) % 600);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(0, waveY - 90, 0, waveY + 90);
    g.addColorStop(0, 'rgba(255,95,183,0)');
    g.addColorStop(0.5, `rgba(255,95,183,${0.28 * fade})`);
    g.addColorStop(1, 'rgba(255,209,102,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, waveY - 90, W, 180);
    // rhythmic lightstick pulses across the floor
    for (let k = 0; k < 10; k++) {
      const lx = 70 + k * 104;
      const ly = 1120 + Math.sin(t * 5 + k * 0.7) * 180 + (k % 2) * 160;
      glow(lx, ly, 46, k % 2 ? '#ff5fb7' : '#ffd166', 0.35 * fade);
    }
    ctx.restore();
  }

  function drawMegaShow() {
    if (!megaShow || megaShow.until < t) return;
    const elapsed = t - megaShow.start;
    const fadeOut = clamp((megaShow.until - t) / 1.2, 0, 1);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1) Opening golden-white impact flash
    if (elapsed < 0.45) {
      const fa = (1 - elapsed / 0.45) * 0.45;
      ctx.fillStyle = `rgba(255,244,205,${fa})`;
      ctx.fillRect(0, 0, W, H);
    }

    // 2) Expanding shockwave rings from center stage
    for (let r = 0; r < 2; r++) {
      const p = (elapsed - r * 0.25) / 1.0;
      if (p > 0 && p < 1) {
        ctx.strokeStyle = `rgba(255,220,120,${(1 - p) * 0.7})`;
        ctx.lineWidth = 8 * (1 - p);
        ctx.beginPath();
        ctx.ellipse(W / 2, 860, 80 + p * 760, 40 + p * 420, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 3) Sweeping grand finale rainbow-gold spotlight beams
    for (let k = 0; k < 8; k++) {
      const bx = 70 + k * 134;
      const ang = Math.sin(t * 2.1 + k * 0.9) * 0.65;
      const hue = (t * 90 + k * 45) % 360;
      ctx.fillStyle = `hsla(${hue}, 95%, 68%, ${0.09 * fadeOut})`;
      ctx.beginPath();
      ctx.moveTo(bx - 10, 0);
      ctx.lineTo(bx + Math.sin(ang) * 1400 - 110, H);
      ctx.lineTo(bx + Math.sin(ang) * 1400 + 110, H);
      ctx.lineTo(bx + 10, 0);
      ctx.closePath();
      ctx.fill();
    }

    // 4) Sparkling celebration glints around the hall
    for (let k = 0; k < 18; k++) {
      const sx = (k * 173 + 60) % W;
      const sy = 480 + ((k * 211 + Math.floor(t * 2) * 97) % 1080);
      const pulse = Math.max(0, Math.sin(t * 7 + k * 1.7));
      if (pulse > 0.65) glow(sx, sy, 22 * pulse, k % 2 ? '#ffd166' : '#ff8fab', pulse * 0.65 * fadeOut);
    }

    ctx.restore();
  }

  function drawBigSign() {
    const p = 1 + Math.sin(t * 6) * 0.025;
    const hue = (t * 140) % 360;
    const remain = clamp((bigSign.until - t) / (bigSign.dur || 15), 0, 1);
    ctx.save();
    ctx.translate(W / 2, 441); ctx.scale(p, p);
    ctx.shadowColor = `hsl(${hue},95%,65%)`; ctx.shadowBlur = 46;
    ctx.fillStyle = '#180924';
    rr(-514, -110, 1028, 220, 28); ctx.fill();
    ctx.lineWidth = 7; ctx.strokeStyle = `hsl(${hue},95%,68%)`; ctx.stroke();
    ctx.shadowBlur = 0;
    // inner gold trim
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,224,130,0.45)';
    rr(-502, -98, 1004, 196, 22); ctx.stroke();
    // orbiting sparkles around the border
    for (let k = 0; k < 6; k++) {
      const a = t * 2.2 + (k * Math.PI * 2) / 6;
      const ox = Math.cos(a) * 485, oy = Math.sin(a) * 96;
      glow(ox, oy, 16, '#ffd166', 0.85);
    }
    ctx.restore();
    text(visual ? '💎 MEGA SPONSOR · รางวัลใหญ่สุด 💎' : '💎 สปอนเซอร์ใหญ่ที่สุดของตลาด 💎', W / 2, 374, 28, '#ffd166', { weight: 800 });
    text(fitText(bigSign.name, 76, 880, 800), W / 2, 446, 76, '#fff', { weight: 800, stroke: '#ff2e63', strokeW: 8 });
    text(`${bigSign.label || 'พลุทั้งตลาด'}!`, W / 2, 506, 26, '#ffb3c7', { weight: 600 });
    emoji('👑', W / 2 - 420, 444, 48);
    emoji('👑', W / 2 + 420, 444, 48);
    emoji('🎆', W / 2 - 145, 504, 34);
    emoji('🎆', W / 2 + 145, 504, 34);
    // countdown bar along bottom of big sign
    rr(W / 2 - 260, 530, 520, 7, 3.5); ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fill();
    rr(W / 2 - 260, 530, 520 * remain, 7, 3.5); ctx.fillStyle = `hsl(${hue},95%,68%)`; ctx.fill();
  }

  // Night market uses the same bottom bar (gauge + gift cards) as every other theme.
  function drawBottom() {
    if (!state) return;
    kit.sim.hype = state.hype;
    kit.sim.hypeGoal = state.hypeGoal;
    kit.drawBottom({
      id: theme.id,
      hype: theme.hypeName || 'ตลาดคึกคัก',
      gifts: theme.giftTiers.map((tr) => tr.label),
      mode: theme.mode,
      tip: 'ส่งของขวัญเพื่ออุดหนุนร้าน · พิมพ์ 1–4 เลือกร้าน',
    });
    if (!connected) text('กำลังเชื่อมต่อเซิร์ฟเวอร์…', W / 2, 1912, 16, '#f87171', { weight: 400 });
  }

  function drawToasts() {
    toasts = toasts.filter((x) => x.until > t);
    toasts.forEach((x, k) => {
      const a = clamp((x.until - t) / 0.4, 0, 1);
      ctx.globalAlpha = a;
      const str = fitText(x.str, 24, 620);
      ctx.font = `600 24px ${FONT}`;
      const w = ctx.measureText(str).width + 40;
      ctx.fillStyle = 'rgba(20,12,40,0.85)';
      rr(20, 1018 + k * 52, w, 44, 22); ctx.fill();
      ctx.fillStyle = x.color;
      ctx.beginPath(); ctx.arc(40, 1040 + k * 52, 7, 0, Math.PI * 2); ctx.fill();
      text(str, 56, 1041 + k * 52, 24, '#fff', { align: 'left' });
      ctx.globalAlpha = 1;
    });
  }

  function drawBanner() {
    if (!banner || banner.until < t) return;
    const age = t - banner.start, left = banner.until - t;
    const s = age < 0.25 ? 0.6 + (age / 0.25) * 0.4 : 1;
    ctx.save();
    ctx.globalAlpha = clamp(left / 0.4, 0, 1);
    ctx.translate(W / 2, 1290); ctx.scale(s, s);
    ctx.shadowColor = banner.color; ctx.shadowBlur = 30;
    ctx.fillStyle = 'rgba(20,10,36,0.92)';
    rr(-480, -78, 960, 156, 30); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = banner.color; ctx.stroke();
    ctx.shadowBlur = 0;
    text(fitText(banner.title, 50, 900, 800), 0, -18, 50, '#fff', { weight: 800 });
    text(fitText(banner.sub, 26, 900, 400), 0, 40, 26, banner.color, { weight: 400 });
    ctx.restore();
  }

  // Feed the server's live state into themes.js, which draws the scene and HUD from it.
  function syncKit() {
    kit.setTime(t);
    kit.setStyle(charStyle);
    kit.setFormation(formation);
    let sc = state ? state.shops : [];
    // Center mode has no team scores; light the stage in the color of the group whose fans have the most points.
    if (state && state.centerMode) {
      sc = [0, 0, 0, 0];
      const shopOf = new Map(state.players.map((p) => [p.id, p.shop]));
      for (const p of state.top) { const s = shopOf.get(p.id); if (s !== null && s !== undefined) sc[s] += p.coins; }
    }
    kit.live.hall = state ? state.hall : [];
    const s4 = [0, 1, 2, 3].map((i) => sc[i] || 0);
    kit.sim.scores = s4;
    kit.sim.prog = s4.map((v) => Math.min(1, v / (theme.raceGoal || 6000)));
    const a = sc[0] || 0, b = sc[1] || 0;
    kit.sim.tug = a + b > 0 ? clamp(a / (a + b), 0.05, 0.95) : 0.5;
    // Co-op (café): the shop levels up from everything gifted during the live.
    const total = state ? state.totalCoins || 0 : 0, pts = total * (theme.pointsPerCoin || 10), lp = theme.levelPoints || 3000;
    kit.sim.level = 1 + Math.floor(pts / lp);
    kit.sim.decor = (pts % lp) / lp;
    kit.sim.sold = total;
    kit.sim.hype = state ? state.hype : 0;
    kit.sim.hypeGoal = state ? state.hypeGoal : 500;
    kit.setTop((state ? state.top : []).map((p) => [p.name, p.coins, hashId(p.id), p.avatar || '']));
    if (state) {
      const remain = state.remainingMs - (performance.now() - stateAt);
      kit.live.phaseLabel = state.phase === 'result' ? 'ประกาศผล'
        : state.endless ? `${theme.phaseName} · รอบยาว`
        : state.phase === 'idle' ? `รอบใหม่เริ่มใน ${mmss(remain)}`
        : `${theme.phaseName} ${mmss(remain)}${state.multiplier > 1 ? ' · ×2!' : ''}`;
      kit.live.hot = state.multiplier > 1;
      kit.live.topLabel = state.topLabel;
    }
  }

  // ---------- main loop ----------
  // TikTok LIVE streams at 30 fps, so drawing faster only burns CPU the encoder needs.
  const FRAME_MS = 1000 / 30;
  function frame(now) {
    if (now - last < FRAME_MS - 2) { requestAnimationFrame(frame); return; }
    const dt = Math.min(0.07, (now - last) / 1000);
    last = now; t += dt;
    ctx.clearRect(0, 0, W, H);
    if (!theme) {
      ctx.fillStyle = '#07060f'; ctx.fillRect(0, 0, W, H);
      text('กำลังเชื่อมต่อเซิร์ฟเวอร์…', W / 2, H / 2, 36, '#fff');
      requestAnimationFrame(frame);
      return;
    }
    for (const f of shopFx) { f.flash = Math.max(0, f.flash - dt * 2); f.lights = Math.max(0, f.lights - dt / 8); }
    krTick();
    if (state && state.phase === 'result' && state.winner !== null && theme.mode !== 'coop' && Math.random() < 0.3) confetti(teamX(state.winner) - 120, teamX(state.winner) + 120, 1);

    const sec = (name, fn) => {
      if (!DEBUG) return fn();
      const a = performance.now(); fn();
      perf.sec[name] = (perf.sec[name] || 0) * 0.95 + (performance.now() - a) * 0.05;
    };
    // K-pop puts its Top N on the stage itself, so those viewers leave the floor.
    const onStage = visual && visual.id === 'kpop' && state ? new Set(state.top.slice(0, formation).map((p) => p.id)) : null;
    if (visual) {
      syncKit();
      sec('theme', () => { visual.back(); visual.ground(); });
    } else {
      sec('sky', drawSky);
      sec('lights', drawLights);
      sec('ground', drawGround);
      sec('stalls', () => { theme.shops.forEach((_, i) => drawStall(i)); drawStage(); });
    }
    sec('chars', () => {
      for (const [id, c] of chars) if (!c.update(dt)) chars.delete(id);
      const list = [...chars.values()].filter((c) => !onStage || !onStage.has(c.id)).map((c) => ({ y: c.y, draw: () => c.draw() }));
      if (visual && visual.depthItems) for (const it of visual.depthItems()) list.push(it);
      list.sort((a, b) => a.y - b.y).forEach((it) => it.draw());
    });
    sec('effects', () => {
      if (heartFeverUntil > t) {
        heartFeverAcc += dt * 8;
        while (heartFeverAcc >= 1) {
          heartFeverAcc -= 1;
          effects.push(new Heart(rand(50, W - 50), rand(1080, 1620)));
        }
      }
      effects = effects.filter((e) => e.update(dt));
      effects.forEach((e) => e.draw());
      drawFanchantWave();
      drawMegaShow();
    });
    sec('bubbles', () => {
      theme.shops.forEach((_, i) => drawShout(i));
      chars.forEach((c) => { if (!onStage || !onStage.has(c.id)) c.drawBubble(); });
      drawStageShout();
      drawToasts();
    });
    sec('hud', () => {
      if (visual) {
        kit.drawBottom(visual);
        kit.drawHUD(visual);
        if (bigSign && bigSign.until > t) drawBigSign();
        if (!connected) text('กำลังเชื่อมต่อเซิร์ฟเวอร์…', W / 2, 1902, 18, '#f87171', { weight: 400 });
      } else {
        drawBottom(); drawHUD();
      }
      drawBanner();
      // The browser blocked sound until someone clicks the page (LIVE Studio usually allows it).
      if (voice.state.blocked || music.state.blocked) text('คลิกที่ฉากหนึ่งครั้งเพื่อเปิดเสียง', W / 2, 1902, 20, '#ffd166', { weight: 600 });
    });
    if (DEBUG) {
      const ms = performance.now() - now;
      perf.ms = perf.ms * 0.95 + ms * 0.05;
      perf.fps = perf.fps * 0.95 + (1 / Math.max(dt, 0.001)) * 0.05;
      window.__perf = perf;
      text(`${perf.fps.toFixed(0)} fps · ${perf.ms.toFixed(1)} ms/frame · ${chars.size} คน`, 20, 20, 22, '#0f0', { align: 'left', weight: 400 });
    }
    requestAnimationFrame(frame);
  }
  const DEBUG = new URLSearchParams(location.search).has('debug');
  const perf = { ms: 0, fps: 60, sec: {} };

  // Scene size set on the control page: the 9:16 scene is fitted (not stretched) inside a
  // w x h box at the top-left of the window; null = fill the window. The muted preview on the
  // control page keeps its own size.
  let viewBox = null;
  function applyView(v) {
    if (muted) return;
    viewBox = v && v.w > 0 && v.h > 0 ? v : null;
    const cv = document.getElementById('c');
    if (!viewBox) {
      document.body.style.cssText = '';
      cv.style.cssText = '';
      return;
    }
    // The w x h box sits in the middle of the window (shrunk to fit if the window is smaller,
    // e.g. a phone size like 1080x2340 on a PC); the 9:16 scene is centered inside the box.
    const k = Math.min(1, innerWidth / viewBox.w, innerHeight / viewBox.h);
    const w = viewBox.w * k, h = viewBox.h * k;
    const cw = Math.min(w, (h * W) / H), ch = (cw * H) / W;
    document.body.style.cssText = 'display:block;position:relative';
    cv.style.cssText = `position:absolute;left:${(innerWidth - cw) / 2}px;top:${(innerHeight - ch) / 2}px;width:${cw}px;height:${ch}px;max-width:none;max-height:none;aspect-ratio:auto`;
  }
  function reportViewport() {
    if (!muted && sock && sock.readyState === 1) sock.send(JSON.stringify({ cmd: 'viewport', w: innerWidth, h: innerHeight }));
  }
  let vpTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(vpTimer); vpTimer = setTimeout(reportViewport, 300); if (viewBox) applyView(viewBox); });

  // LIVE Studio's Link source has no refresh button, so the scene reconnects by itself.
  function connect() {
    const ws = new WebSocket(`ws://${location.host}/ws`);
    sock = ws;
    // Tell the server this is a scene page (a muted preview does not count as a sound output).
    ws.onopen = () => { connected = true; ws.send(JSON.stringify({ cmd: 'iam', role: 'scene', muted })); reportViewport(); };
    ws.onclose = () => { connected = false; setTimeout(connect, 1500); };
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.type === 'view') applyView(m.view);
      else if (m.type === 'krathongs') krLoad(m.items, m.clear);
      else if (m.type === 'krathong') krAdd(m.item, true);
      if (m.type === 'hello') {
        if ('view' in m) applyView(m.view);
        // Also sent when the theme is switched from the control page.
        theme = m.theme;
        document.title = theme.title;
        if (m.voice) { voice.setSettings(m.voice); music.setOutput(m.voice.output); }
        if (m.music) music.setMusic(m.music);
        if (kit && m.avatarsOn !== undefined) kit.live.avatarsOn = m.avatarsOn;
        visual = theme.id !== 'night-market' && kit ? kit.THEMES.find((x) => x.id === theme.id) || null : null;
        if (m.charStyle) charStyle = m.charStyle;
        if (m.formation) formation = m.formation;
        const n = theme.shops.length;
        stallW = (W - 60 - (n - 1) * 15) / n;
        stallX0 = (W - (n * stallW + (n - 1) * 15)) / 2;
        shopFx = theme.shops.map(() => ({ flash: 0, lights: 0, shout: null }));
        titleCanvas = null;
        vendorLooks.clear();
        effects = []; toasts = []; banner = null; bigSign = null; megaShow = null; fanchantUntil = 0; heartFeverUntil = 0; heartFeverAcc = 0; stageShout = null;
        if (kit) { kit.live.fancam = null; kit.live.krathongs = null; kit.live.lanterns = null; kit.live.wishes = null; }
        for (const c of chars.values()) c.next = 0;
      } else if (m.type === 'charStyle') charStyle = m.style;
      else if (m.type === 'formation') formation = m.n;
      else if (m.type === 'voice') { voice.setSettings(m.voice); music.setOutput(m.voice.output); }
      else if (m.type === 'music') music.setMusic(m.music);
      else if (m.type === 'avatars') { if (kit) kit.live.avatarsOn = m.on; }
      else if (m.type === 'speak') voice.onSpeak(m);
      else if (m.type === 'state') sync(m.state);
      else if (m.type === 'fx' && theme) onFx(m.fx);
    };
  }

  Promise.race([document.fonts.load(`800 40px Kanit`), new Promise((r) => setTimeout(r, 2500))]).finally(() => {
    connect();
    requestAnimationFrame(frame);
  });
})();
