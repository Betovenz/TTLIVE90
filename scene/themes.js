// Theme previews: 10 scenes drawn in code, with simulated viewers.
// Standalone (no server needed). Selection is kept in the URL hash: #themeId/style
(() => {
  const W = 1080, H = 1920;
  const FONT = 'Kanit, Tahoma, sans-serif';
  const EMOJI_FONT = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  const cv = document.getElementById('c');
  let ctx = cv.getContext('2d');
  let t = 0;

  // ---------- helpers ----------
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const ch = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt));
    return '#' + ch.map((v) => v.toString(16).padStart(2, '0')).join('');
  }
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
    ctx.textBaseline = 'middle';
    if (o.stroke) { ctx.lineWidth = o.strokeW || size / 5; ctx.strokeStyle = o.stroke; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
  function fitText(str, size, maxW, weight = 600) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    if (ctx.measureText(str).width <= maxW) return str;
    const cs = [...str];
    while (cs.length && ctx.measureText(cs.join('') + '…').width > maxW) cs.pop();
    return cs.join('') + '…';
  }
  // Twemoji images (CC-BY 4.0) so icons look the same on Windows 10; system font while loading.
  const emojiCache = new Map();
  function emoji(e, x, y, size) {
    let img = emojiCache.get(e);
    if (!img) {
      img = new Image();
      const code = [...e].map((c) => c.codePointAt(0).toString(16)).filter((h) => h !== 'fe0f').join('-');
      img.src = `https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/72x72/${code}.png`;
      emojiCache.set(e, img);
    }
    if (img.complete && img.naturalWidth) { ctx.drawImage(img, x - size / 2, y - size / 2, size, size); return; }
    ctx.font = `${size}px ${EMOJI_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.fillText(e, x, y);
  }
  const glowCache = new Map();
  function glow(x, y, r, hex, a) {
    if (a <= 0) return;
    let s = glowCache.get(hex);
    if (!s) {
      s = document.createElement('canvas'); s.width = s.height = 128;
      const g2 = s.getContext('2d');
      const g = g2.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, hexA(hex, 1)); g.addColorStop(1, hexA(hex, 0));
      g2.fillStyle = g; g2.fillRect(0, 0, 128, 128);
      glowCache.set(hex, s);
    }
    ctx.globalAlpha = Math.min(1, a);
    ctx.drawImage(s, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }
  function heart(x, y, s, color, alpha = 1) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.scale(s / 32, s / 32);
    ctx.beginPath(); ctx.moveTo(0, 12); ctx.bezierCurveTo(-28, -8, -14, -30, 0, -15); ctx.bezierCurveTo(14, -30, 28, -8, 0, 12);
    ctx.fillStyle = color; ctx.fill(); ctx.restore();
  }
  function coin(x, y, r) {
    ctx.fillStyle = '#e09b00'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, 7); ctx.fill();
  }
  function sky(stops, yEnd = 1000) {
    const g = ctx.createLinearGradient(0, 0, 0, yEnd);
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, yEnd);
  }
  function ground(c1, c2, y0 = 1000, y1 = 1645) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, c1); g.addColorStop(1, c2);
    ctx.fillStyle = g; ctx.fillRect(0, y0, W, y1 - y0);
  }
  const STARS = Array.from({ length: 120 }, () => ({ x: rand(0, W), y: rand(0, 900), r: rand(0.8, 2.4), p: rand(0, 6) }));
  function stars(maxY = 900, alpha = 1) {
    for (const s of STARS) {
      if (s.y > maxY) continue;
      ctx.globalAlpha = alpha * (0.4 + 0.6 * Math.abs(Math.sin(t * 1.3 + s.p)));
      ctx.fillStyle = '#fff8e1'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const CLOUDS = Array.from({ length: 6 }, (_, i) => ({ x: i * 220, y: rand(570, 720), s: rand(0.7, 1.3) }));
  function clouds(color = '#ffffff', speed = 12, alpha = 0.9) {
    ctx.globalAlpha = alpha; ctx.fillStyle = color;
    for (const c of CLOUDS) {
      const x = ((c.x + t * speed * c.s) % (W + 300)) - 150;
      for (const [dx, dy, r] of [[0, 0, 34], [36, -14, 40], [76, 0, 32], [38, 10, 30]]) { ctx.beginPath(); ctx.arc(x + dx * c.s, c.y + dy * c.s, r * c.s, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  }
  function ridge(yBase, amp, period, speed, color, seed, yEnd = 1000) {
    const off = t * speed;
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, yEnd);
    for (let x = 0; x <= W; x += 12) {
      const u = (x + off) / period;
      ctx.lineTo(x, yBase - amp * (0.55 + 0.45 * Math.sin(u)) * (0.6 + 0.4 * Math.sin(u * 0.37 + seed)));
    }
    ctx.lineTo(W, yEnd); ctx.closePath(); ctx.fill();
  }
  function bulbs(y0, colors, sag = 40, spacing = 34, count = 5) {
    const seg = W / count;
    let n = 0;
    for (let s = 0; s < count; s++) {
      const x1 = s * seg, x2 = x1 + seg;
      ctx.strokeStyle = 'rgba(30,20,40,0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x1, y0); ctx.quadraticCurveTo((x1 + x2) / 2, y0 + sag * 2, x2, y0); ctx.stroke();
      for (let k = 1; k < seg / spacing; k++) {
        const u = (k * spacing) / seg, x = x1 + seg * u, y = y0 + sag * 4 * u * (1 - u);
        const c = colors[n++ % colors.length];
        glow(x, y + 5, 16, c, 0.3 + 0.25 * Math.sin(t * 2.4 + n));
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y + 5, 4.5, 0, 7); ctx.fill();
      }
    }
  }

  // Four zones across the scene, as in the night market.
  const ZW = (W - 60 - 45) / 4;
  const zx = (i) => 30 + i * (ZW + 15);
  const zc = (i) => zx(i) + ZW / 2;

  // Figures that belong to the set (singers, chefs, boxers…) use the chosen character style.
  let charStyle = 'C';
  const STYLE_SCALE = { A: 1, B: 1, C: 1.15, D: 1, E: 0.96, F: 0.98 };
  const figLooks = new Map();
  function figure(key, seed, top, x, y, s, pose, facing = 1) {
    const id = `${charStyle}:${key}`;
    if (!figLooks.has(id)) {
      const look = Characters.makeLook(charStyle, seed);
      if (top) { look.top = top; look.topStyle = 'tee'; }
      figLooks.set(id, look);
    }
    return Characters.draw(ctx, charStyle, figLooks.get(id), x, y, s * STYLE_SCALE[charStyle], { pose, t: t + seed, facing });
  }

  // Viewers' profile pictures: loaded once per link (TikTok links go through the server's
  // /api/avatar proxy), returned only when ready so callers fall back to the letter badge.
  const avatarCache = new Map();
  function avatarImage(url) {
    if (!url || live.avatarsOn === false) return null;
    let img = avatarCache.get(url);
    if (!img) {
      img = new Image();
      img.src = /^https?:/i.test(url) ? `/api/avatar?u=${encodeURIComponent(url)}` : url;
      avatarCache.set(url, img);
      if (avatarCache.size > 500) avatarCache.delete(avatarCache.keys().next().value);
    }
    return img.complete && img.naturalWidth ? img : null;
  }
  function circleImage(c, img, x, y, r) {
    c.save();
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
    c.drawImage(img, x - r, y - r, r * 2, r * 2);
    c.restore();
  }

  // Fancam on the K-pop giant screen: the sender's own character close up, with a REC tag and hearts.
  function drawFancam(fc, sx, sy, sw, sh) {
    ctx.save();
    ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
    const g = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    g.addColorStop(0, '#2a0f3f'); g.addColorStop(1, '#0d0618');
    ctx.fillStyle = g; ctx.fillRect(sx, sy, sw, sh);
    glow(sx + sw / 2, sy + sh * 0.55, 190, '#ff5fb7', 0.45);
    const age = fc.dur - (fc.until - t);
    const zoom = 2.15 + Math.min(0.25, age * 0.06);
    figure(`fancam_${fc.seed}`, fc.seed, null, sx + sw / 2 + Math.sin(t * 2) * 6, sy + sh + 95, zoom, Math.floor(t * 2.2) % 2 ? 'cheer' : 'hold');
    for (let k = 0; k < 7; k++) {
      const hy = sy + sh - ((t * 70 + k * 37) % (sh + 20));
      heart(sx + 70 + k * 78 + Math.sin(t * 3 + k) * 10, hy, 22, ['#ff4d8d', '#ffb3c7', '#ff7aa8'][k % 3], 0.8);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = sy; y < sy + sh; y += 6) ctx.fillRect(sx, y, sw, 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
    for (const [cx, cy, dx, dy] of [[sx + 14, sy + 14, 1, 1], [sx + sw - 14, sy + 14, -1, 1], [sx + 14, sy + sh - 14, 1, -1], [sx + sw - 14, sy + sh - 14, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(cx, cy + dy * 26); ctx.lineTo(cx, cy); ctx.lineTo(cx + dx * 26, cy); ctx.stroke();
    }
    if (Math.floor(t * 2) % 2) { ctx.fillStyle = '#ff3b3b'; ctx.beginPath(); ctx.arc(sx + 42, sy + 38, 8, 0, 7); ctx.fill(); }
    text('REC · FANCAM', sx + 58, sy + 38, 20, '#fff', { align: 'left', weight: 800 });
    const fname = fitText(fc.name, 34, sw / 2 - 90, 800);
    text(fname, sx + sw - 28, sy + sh - 34, 34, '#fff', { align: 'right', weight: 800, stroke: 'rgba(0,0,0,0.6)', strokeW: 6 });
    const fimg = avatarImage(fc.avatar);
    if (fimg) {
      ctx.font = `800 34px ${FONT}`;
      const ax = sx + sw - 28 - ctx.measureText(fname).width - 34, ay = sy + sh - 36;
      circleImage(ctx, fimg, ax, ay, 24);
      ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(ax, ay, 24, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // ---------- simulated game state ----------
  // In the preview this is made up; in the live scene, scene.js fills it from the server each frame.
  const sim = { scores: [0, 0, 0, 0], prog: [0, 0, 0, 0], tug: 0.5, level: 4, decor: 0.4, hype: 120, hypeGoal: 500, sold: 1200 };
  // Live overrides for HUD text (phase timer etc.); empty in the preview.
  const live = {};
  function stepSim(dt, theme) {
    const n = theme.teams.length;
    for (let i = 0; i < n; i++) {
      const gain = Math.random() < 0.08 ? rand(20, 120) : rand(0, 6);
      sim.scores[i] += gain * dt * 10;
      sim.prog[i] = Math.min(1, sim.prog[i] + gain * dt * 0.0016 * (theme.mode === 'race' ? 1 : 0));
    }
    if (Math.max(...sim.prog) >= 1) sim.prog = sim.prog.map(() => 0);
    sim.tug = clamp(0.5 + 0.22 * Math.sin(t * 0.35) + 0.06 * Math.sin(t * 1.7), 0.08, 0.92);
    sim.decor += dt * 0.02;
    if (sim.decor >= 1) { sim.decor = 0; sim.level++; }
    sim.hype = (sim.hype + dt * 25) % 500;
    sim.sold += dt * 3;
  }
  const share = (i) => { const m = Math.max(1, ...sim.scores); return sim.scores[i] / m; };

  // ---------- themes ----------
  const TIERS = [1, 5, 10, 30, 100, 299];
  const THEMES = [
    {
      id: 'sports', title: 'กีฬาสีโรงเรียน', desc: '4 สีแข่งเชียร์บนอัฒจันทร์', phase: 'ศึกกีฬาสี', hype: 'พลังเชียร์', mode: 'zones',
      titleColors: ['#ffffff', '#ffe066'], titleStroke: '#1d3557',
      teams: [{ name: 'สีแดง', icon: '🔴', color: '#e63946' }, { name: 'สีเหลือง', icon: '🟡', color: '#f4c430' }, { name: 'สีเขียว', icon: '🟢', color: '#2a9d8f' }, { name: 'สีฟ้า', icon: '🔵', color: '#3a86ff' }],
      gifts: ['ตีกลองเชียร์', 'ชูป้ายเชียร์', 'พลุสีทีม', 'ขึ้นแท่นรับเหรียญ', 'ขบวนพาเหรด ×2', 'พลุทั้งสนาม'],
      how: ['พิมพ์ 1–4 เลือกสี', 'พิมพ์ "เชียร์" โบกธง', 'ส่งของขวัญ = คะแนนให้สี', 'กดหัวใจเติมพลังเชียร์'],
      chat: ['สีแดงสู้ๆ', 'เหลืองมาแล้ว', 'เชียร์', 'คิดถึงโรงเรียน', 'ฟ้าชนะแน่', 'เขียวๆๆ'],
      crowd: [1110, 1600],
      back() {
        sky(['#4fb3e8', '#9fd8f0', '#ffd9a0']);
        glow(860, 620, 140, '#fff4c2', 0.6);
        ctx.fillStyle = '#fff6d8'; ctx.beginPath(); ctx.arc(860, 620, 44, 0, 7); ctx.fill();
        clouds('#ffffff', 10, 0.85);
        // school building
        ctx.fillStyle = '#f3e6c8'; ctx.fillRect(150, 580, 780, 110);
        ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(120, 585); ctx.lineTo(540, 520); ctx.lineTo(960, 585); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#7aa6c2';
        for (let x = 180; x < 910; x += 62) { ctx.fillRect(x, 600, 34, 26); ctx.fillRect(x, 640, 34, 26); }
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(540, 560, 18, 0, 7); ctx.fill();
        ctx.strokeStyle = '#333'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(540, 560); ctx.lineTo(540, 549); ctx.moveTo(540, 560); ctx.lineTo(548, 563); ctx.stroke();
        // bleachers
        this.teams.forEach((tm, i) => {
          const x = zx(i);
          // flag
          const px = x + ZW - 26;
          ctx.fillStyle = '#ddd'; ctx.fillRect(px, 640, 4, 70);
          ctx.fillStyle = tm.color; ctx.beginPath(); ctx.moveTo(px + 4, 642);
          for (let k = 0; k <= 10; k++) ctx.lineTo(px + 4 + k * 5, 642 + Math.sin(t * 5 + k * 0.6 + i) * 4);
          for (let k = 10; k >= 0; k--) ctx.lineTo(px + 4 + k * 5, 672 + Math.sin(t * 5 + k * 0.6 + i) * 4);
          ctx.fill();
          for (let r = 0; r < 6; r++) {
            const y = 706 + r * 44, inset = (5 - r) * 6;
            ctx.fillStyle = shade(tm.color, r % 2 ? -0.12 : 0.05);
            ctx.fillRect(x + inset, y, ZW - inset * 2, 44);
            for (let k = 0; k < 7; k++) {
              const hx = x + inset + 16 + k * ((ZW - inset * 2 - 32) / 6);
              const bob = Math.abs(Math.sin(t * 6 + k + r * 1.3 + i)) * 5 * share(i);
              ctx.fillStyle = ['#f1c39b', '#e3ab80', '#c98a5a'][(k + r) % 3];
              ctx.beginPath(); ctx.arc(hx, y + 4 - bob, 8, 0, 7); ctx.fill();
              ctx.fillStyle = '#fff'; ctx.fillRect(hx - 7, y + 12 - bob, 14, 10);
            }
          }
          rr(x + 16, 958, ZW - 32, 40, 10); ctx.fillStyle = '#fff'; ctx.fill();
          text(`เชียร์${tm.name}!`, zc(i), 979, 24, tm.color, { weight: 800 });
        });
      },
      ground() {
        ctx.fillStyle = '#d9663b'; ctx.fillRect(0, 1000, W, 80);
        ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
        for (const y of [1020, 1040, 1060]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        ground('#5cb85c', '#2e7d32', 1080);
        ctx.fillStyle = 'rgba(255,255,255,0.05)';
        for (let k = 0; k < 6; k++) ctx.fillRect(0, 1080 + k * 100, W, 50);
      },
    },
    {
      id: 'train', title: 'รถไฟเที่ยว 4 ภาค', desc: 'เชียร์ภาคบ้านเกิดบนขบวนรถไฟ', phase: 'ศึกตู้ไหนดังสุด', hype: 'แรงถ่านหิน', mode: 'zones',
      titleColors: ['#fff3b0', '#ff9f43'], titleStroke: '#3d1f0a',
      teams: [{ name: 'ภาคเหนือ', icon: '⛰️', color: '#8e6fd8' }, { name: 'ภาคอีสาน', icon: '🌾', color: '#f4a259' }, { name: 'ภาคกลาง', icon: '🛕', color: '#e85d75' }, { name: 'ภาคใต้', icon: '🏝️', color: '#2bb5c9' }],
      gifts: ['ส่งของฝาก', 'เป่าหวูด', 'เปิดไฟตู้', 'นั่งหัวรถจักร', 'ตู้ด่วนพิเศษ ×2', 'พลุทุกสถานี'],
      how: ['พิมพ์ 1–4 เลือกภาคบ้านเกิด', 'พิมพ์ "ปู๊น" เป่าหวูด', 'ส่งของขวัญ = ตู้ภาคคุณดังขึ้น', 'กดหัวใจเติมถ่านหิน'],
      chat: ['คนเหนือมาแล้วเจ้า', 'อีสานบ้านเฮา', 'ใต้แรงๆ', 'ปู๊นๆ', 'คิดถึงบ้าน', 'กรุงเทพฯ ครับ'],
      crowd: [1080, 1600],
      back() {
        sky(['#1e2a55', '#7a4c8c', '#f6a25c']);
        glow(540, 790, 260, '#ffb15c', 0.55);
        ctx.fillStyle = '#ffcf7a'; ctx.beginPath(); ctx.arc(540, 790, 70, 0, 7); ctx.fill();
        ridge(760, 170, 170, 10, '#4b3a6b', 1);
        ridge(820, 80, 90, 28, '#3d5b45', 2);
        // palms passing by
        for (let k = 0; k < 8; k++) {
          const x = ((k * 170 - t * 90) % (W + 200) + W + 200) % (W + 200) - 100;
          ctx.strokeStyle = '#26382c'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x, 880); ctx.quadraticCurveTo(x + 6, 820, x - 4, 790); ctx.stroke();
          ctx.fillStyle = '#26382c';
          for (let a = 0; a < 5; a++) { ctx.beginPath(); ctx.ellipse(x - 4 + Math.cos(a * 1.25) * 18, 790 + Math.sin(a * 1.25) * 6, 22, 6, a * 1.25, 0, 7); ctx.fill(); }
        }
        ctx.fillStyle = '#4a3a34'; ctx.fillRect(0, 955, W, 45);
        ctx.fillStyle = '#9a8f8a'; ctx.fillRect(0, 975, W, 5);
        this.teams.forEach((tm, i) => {
          const x = zx(i) - 4, w = ZW + 8, bob = Math.sin(t * 8 + i) * 1.5, y = 800 + bob;
          ctx.fillStyle = '#2a2a33'; ctx.fillRect(x + w - 2, y + 120, 14, 8);
          rr(x, y - 14, w, 18, 8); ctx.fillStyle = '#3a3a46'; ctx.fill();
          rr(x, y, w, 150, 10); ctx.fillStyle = tm.color; ctx.fill();
          ctx.fillStyle = shade(tm.color, -0.25); ctx.fillRect(x, y + 112, w, 16);
          const lit = 0.55 + 0.45 * share(i);
          for (let k = 0; k < 3; k++) {
            const wx = x + 18 + k * ((w - 36) / 3), ww = (w - 36) / 3 - 10;
            rr(wx, y + 20, ww, 56, 8); ctx.fillStyle = `rgba(255,233,168,${lit})`; ctx.fill();
            ctx.fillStyle = 'rgba(60,30,40,0.55)'; ctx.beginPath(); ctx.arc(wx + ww / 2, y + 62, 11, Math.PI, 0); ctx.fill();
            ctx.beginPath(); ctx.arc(wx + ww / 2, y + 46, 8, 0, 7); ctx.fill();
          }
          rr(x + w / 2 - 70, y + 86, 140, 26, 8); ctx.fillStyle = '#fff'; ctx.fill();
          text(tm.name, x + w / 2, y + 100, 20, shade(tm.color, -0.3), { weight: 800 });
          for (const wx of [x + 40, x + w - 40]) {
            ctx.fillStyle = '#1e1e26'; ctx.beginPath(); ctx.arc(wx, 966, 15, 0, 7); ctx.fill();
            ctx.strokeStyle = '#8a8a99'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(wx, 966); ctx.lineTo(wx + Math.cos(t * 12) * 12, 966 + Math.sin(t * 12) * 12); ctx.stroke();
          }
          emoji(tm.icon, x + w - 26, y + 98, 30);
        });
      },
      ground() {
        ground('#a3a3ae', '#4f4f5e');
        ctx.fillStyle = '#ffd166';
        for (let x = 0; x < W; x += 50) ctx.fillRect(x, 1012, 30, 7);
        ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 2;
        for (let x = 0; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, 1030); ctx.lineTo(x - 60, 1645); ctx.stroke(); }
      },
    },
    {
      id: 'molam', title: 'เวทีหมอลำซิ่ง', desc: '4 วงแข่งกันมันทั้งทุ่ง', phase: 'ศึกวงไหนม่วนสุด', hype: 'ความม่วน', mode: 'zones',
      titleColors: ['#ffe8f5', '#ff5fa2'], titleStroke: '#3a0a2a',
      teams: [{ name: 'วงพิณซิ่ง', icon: '🎸', color: '#ff5fa2' }, { name: 'วงแคนทอง', icon: '🎷', color: '#ffc43d' }, { name: 'วงโปงลาง', icon: '🥁', color: '#3ddcff' }, { name: 'วงกลองยาว', icon: '🎺', color: '#8bff6a' }],
      gifts: ['คล้องพวงมาลัย', 'ขอเพลง', 'ไฟเวทีเต็ม', 'ขึ้นเต้นหน้าเวที', 'เหมาวง ×2', 'พลุคอนเสิร์ต'],
      how: ['พิมพ์ 1–4 เลือกวง', 'พิมพ์ "ม่วน" เต้นตาม', 'ส่งของขวัญ = แต้มให้วง', 'กดหัวใจเติมความม่วน'],
      chat: ['ม่วนหลาย', 'ขอเพลงช้าๆ', 'ซิ่งๆๆ', 'มาจากโคราช', 'เต้นอยู่บ้าน', 'วงแคนทองงง'],
      crowd: [1060, 1600],
      back() {
        sky(['#07040f', '#22093a', '#4d1446']);
        stars(700, 0.7);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 6; k++) {
          const x = 90 + k * 180, a = Math.sin(t * 0.9 + k * 1.3) * 0.45, c = this.teams[k % 4].color;
          ctx.fillStyle = hexA(c, 0.07);
          ctx.beginPath(); ctx.moveTo(x, 560); ctx.lineTo(x + Math.sin(a) * 900 - 90, 1500); ctx.lineTo(x + Math.sin(a) * 900 + 90, 1500); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        this.teams.forEach((tm, i) => {
          const x = zx(i);
          ctx.strokeStyle = '#9aa0ad'; ctx.lineWidth = 4;
          ctx.strokeRect(x + 6, 600, ZW - 12, 345);
          ctx.beginPath(); for (let k = 0; k < 8; k++) { ctx.moveTo(x + 6 + k * (ZW - 12) / 8, 600); ctx.lineTo(x + 6 + (k + 1) * (ZW - 12) / 8, 612); } ctx.stroke();
          rr(x + 18, 622, ZW - 36, 160, 8); ctx.fillStyle = '#0c0814'; ctx.fill();
          for (let b = 0; b < 10; b++) {
            const h = 20 + Math.abs(Math.sin(t * 6 + b * 0.7 + i * 2)) * 110 * (0.4 + 0.6 * share(i));
            const bx = x + 28 + b * ((ZW - 56) / 10);
            const g = ctx.createLinearGradient(0, 772 - h, 0, 772);
            g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, tm.color); g.addColorStop(1, shade(tm.color, -0.5));
            ctx.fillStyle = g; ctx.fillRect(bx, 772 - h, (ZW - 56) / 10 - 4, h);
          }
          text(tm.name, zc(i), 642, 22, '#fff', { weight: 800, stroke: '#000', strokeW: 4 });
          for (const sx of [x + 10, x + ZW - 44]) {
            ctx.fillStyle = '#18141f'; ctx.fillRect(sx, 800, 34, 145);
            ctx.fillStyle = '#2c2638'; for (const cy of [830, 880, 925]) { ctx.beginPath(); ctx.arc(sx + 17, cy, 12, 0, 7); ctx.fill(); }
          }
          rr(x, 935, ZW, 60, 6); ctx.fillStyle = '#2b1f33'; ctx.fill();
          ctx.fillStyle = tm.color; ctx.fillRect(x, 935, ZW, 5);
          glow(zc(i), 900, 110, tm.color, 0.25 + 0.3 * share(i));
          figure(`singer${i}`, 300 + i * 17, tm.color, zc(i), 938, 1.05, 'cheer');
        });
      },
      ground() {
        ground('#4a3226', '#1f140e');
        this.teams.forEach((tm, i) => { ctx.save(); ctx.translate(zc(i), 1080); ctx.scale(1, 0.3); glow(0, 0, 260, tm.color, 0.22); ctx.restore(); });
      },
    },
    {
      id: 'chef', title: 'ครัวเชฟประชัน', desc: '4 เชฟแข่งทำอาหาร จานโตตามยอด', phase: 'ศึกเชฟกระทะเหล็ก', hype: 'ไฟเตา', mode: 'zones',
      titleColors: ['#ffffff', '#ffd27a'], titleStroke: '#5a2300',
      teams: [{ name: 'เชฟต้มยำ', icon: '🍲', color: '#ef6c35' }, { name: 'เชฟกะเพรา', icon: '🍳', color: '#43a047' }, { name: 'เชฟส้มตำ', icon: '🥗', color: '#f9a825' }, { name: 'เชฟขนมไทย', icon: '🍡', color: '#ec407a' }],
      gifts: ['ส่งวัตถุดิบ', 'ไฟเตาแรง', 'จานใหญ่ขึ้น', 'ได้ชิมคนแรก', 'ผู้ช่วยเชฟ ×2', 'ดอกไม้ไฟในครัว'],
      how: ['พิมพ์ 1–4 เลือกเชฟ', 'พิมพ์ "หิว" ทำท่าชิม', 'ส่งของขวัญ = วัตถุดิบให้เชฟ', 'กดหัวใจเติมไฟเตา'],
      chat: ['หิวมาก', 'ต้มยำน้ำข้น', 'กะเพราไข่ดาว', 'เผ็ดๆ', 'ขอสูตรหน่อย', 'น่ากินจัง'],
      crowd: [1060, 1600],
      back() {
        ctx.fillStyle = '#efe6d8'; ctx.fillRect(0, 0, W, 1000);
        ctx.strokeStyle = '#d9cdb9'; ctx.lineWidth = 2;
        for (let y = 560; y < 1000; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 560); ctx.lineTo(x, 1000); ctx.stroke(); }
        ctx.fillStyle = '#e2d6c2'; ctx.fillRect(0, 0, W, 560);
        ctx.fillStyle = '#7a5a44'; ctx.fillRect(0, 560, W, 64);
        ctx.fillStyle = '#5c4232'; for (let x = 20; x < W; x += 135) ctx.fillRect(x + 50, 586, 30, 6);
        this.teams.forEach((tm, i) => {
          const x = zx(i);
          ctx.fillStyle = '#b8bec7';
          ctx.beginPath(); ctx.moveTo(x + 40, 640); ctx.lineTo(x + ZW - 40, 640); ctx.lineTo(x + ZW - 8, 712); ctx.lineTo(x + 8, 712); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#9aa1ab'; ctx.fillRect(x + 8, 706, ZW - 16, 10);
          rr(x + 30, 735, ZW - 60, 40, 10); ctx.fillStyle = tm.color; ctx.fill();
          text(tm.name, zc(i), 756, 22, '#fff', { weight: 800 });
          const r = figure(`chef${i}`, 500 + i * 23, '#ffffff', zc(i) + 40, 928, 1.05, share(i) > 0.95 ? 'cheer' : 'idle');
          ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#cfc6ba'; ctx.lineWidth = 2;
          for (const [dx, dy, rad] of [[-10, -6, 11], [0, -12, 13], [10, -6, 11]]) { ctx.beginPath(); ctx.arc(r.top !== undefined ? zc(i) + 40 + dx : 0, r.top + dy, rad, 0, 7); ctx.fill(); ctx.stroke(); }
          ctx.fillRect(zc(i) + 40 - 13, r.top - 4, 26, 10);
          const g = ctx.createLinearGradient(0, 900, 0, 995);
          g.addColorStop(0, '#d5dae1'); g.addColorStop(1, '#8d949e');
          rr(x, 900, ZW, 95, 6); ctx.fillStyle = g; ctx.fill();
          ctx.fillStyle = tm.color; ctx.fillRect(x, 950, ZW, 8);
          const fx = zc(i) - 50, heat = 0.6 + 0.6 * share(i);
          for (let k = 0; k < 5; k++) {
            const fh = (14 + Math.abs(Math.sin(t * 14 + k * 2)) * 16) * heat;
            ctx.fillStyle = k % 2 ? '#ffb703' : '#fb5607';
            ctx.beginPath(); ctx.moveTo(fx - 20 + k * 10, 896); ctx.lineTo(fx - 15 + k * 10, 896 - fh); ctx.lineTo(fx - 10 + k * 10, 896); ctx.fill();
          }
          rr(fx - 30, 866, 60, 26, 6); ctx.fillStyle = '#3d3d45'; ctx.fill();
          for (let k = 0; k < 3; k++) {
            const sy = 860 - ((t * 30 + k * 25) % 75);
            ctx.fillStyle = `rgba(255,255,255,${0.35 * (1 - (860 - sy) / 75)})`; ctx.beginPath(); ctx.arc(fx + Math.sin(t * 2 + k) * 8, sy, 9 + (860 - sy) / 8, 0, 7); ctx.fill();
          }
          emoji(tm.icon, zc(i) + 60, 870, 38 + 34 * share(i));
        });
      },
      ground() {
        ground('#3d3442', '#231d28');
        for (let y = 1000; y < 1645; y += 64) for (let x = (y / 64) % 2 ? 0 : 64; x < W; x += 128) { ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(x, y, 64, 64); }
      },
    },
    {
      id: 'himmaphan', title: 'ป่าหิมพานต์', desc: 'สัตว์ในตำนาน 4 ตัวในป่าเรืองแสง', phase: 'ศึกปลุกพลังป่า', hype: 'แสงป่า', mode: 'zones',
      titleColors: ['#f4fff2', '#7dffcf'], titleStroke: '#04241c',
      teams: [{ name: 'กินรี', icon: '🧚', color: '#ff8fd0' }, { name: 'คชสีห์', icon: '🦁', color: '#ffb347' }, { name: 'พญานาค', icon: '🐉', color: '#4dffa6' }, { name: 'หงส์ทอง', icon: '🦢', color: '#ffe680' }],
      gifts: ['ดอกไม้เรืองแสง', 'เรียกหิ่งห้อย', 'ปลุกพลังสัตว์', 'ขี่สัตว์ในตำนาน', 'พรแห่งป่า ×2', 'ทางช้างเผือก'],
      how: ['พิมพ์ 1–4 เลือกสัตว์ในตำนาน', 'พิมพ์ "เรียก" ปลุกพลัง', 'ส่งของขวัญ = พลังให้สัตว์', 'กดหัวใจเติมแสงป่า'],
      chat: ['สวยมาก', 'ทีมนาค', 'หงส์ทองงาม', 'เรียก', 'ขนลุก', 'กินรีน่ารัก'],
      crowd: [1060, 1600],
      back() {
        sky(['#020d14', '#082a30', '#0f4a40']);
        stars(650, 0.6);
        glow(540, 620, 220, '#7dffcf', 0.18);
        ctx.fillStyle = '#05201b';
        for (let k = 0; k < 7; k++) {
          const x = k * 170 + 30;
          ctx.beginPath(); ctx.moveTo(x - 18, 1000); ctx.bezierCurveTo(x - 30, 820, x + 20, 760, x - 4, 640); ctx.lineTo(x + 14, 640); ctx.bezierCurveTo(x + 40, 760, x - 6, 820, x + 18, 1000); ctx.fill();
          for (const [dx, dy, r] of [[-40, 640, 60], [30, 610, 70], [0, 570, 55]]) { ctx.beginPath(); ctx.arc(x + dx, dy, r, 0, 7); ctx.fill(); }
        }
        for (let k = 0; k < 40; k++) {
          const x = (k * 97 + Math.sin(t * 0.6 + k) * 40 + W) % W, y = 620 + ((k * 53) % 360) + Math.sin(t * 1.1 + k * 2) * 20;
          glow(x, y, 12, '#d7ff7a', 0.5 + 0.5 * Math.sin(t * 3 + k));
        }
        this.teams.forEach((tm, i) => {
          const p = share(i);
          glow(zc(i), 790, 150, tm.color, 0.25 + 0.4 * p);
          ctx.strokeStyle = hexA(tm.color, 0.6); ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(zc(i), 905, 80, 18, 0, 0, 7); ctx.stroke();
          emoji(tm.icon, zc(i), 790 + Math.sin(t * 2 + i) * 10, 110 + 30 * p);
          rr(zx(i) + 40, 905, ZW - 80, 85, 8); ctx.fillStyle = '#4f5f5a'; ctx.fill();
          ctx.fillStyle = '#d4af37'; ctx.fillRect(zx(i) + 36, 902, ZW - 72, 10);
          text(tm.name, zc(i), 950, 24, '#fff3c4', { weight: 800, stroke: '#1d2a26', strokeW: 4 });
          for (let k = 0; k < 4; k++) glow(zx(i) + 30 + k * 60, 995, 14, k % 2 ? '#ff8fd0' : '#7dffcf', 0.6);
        });
      },
      ground() { ground('#173a2c', '#08160f'); },
    },
    {
      id: 'boat', title: 'แข่งเรือยาวประเพณี', desc: 'ส่งของขวัญให้ฝีพายพุ่งถึงเส้นชัย', phase: 'แข่งเรือยาว', hype: 'แรงพาย', mode: 'race', unit: 'ม.',
      titleColors: ['#ffffff', '#ffd166'], titleStroke: '#0b3a5a',
      teams: [{ name: 'เรือมังกรแดง', icon: '🚣', color: '#e63946' }, { name: 'เรือสายฟ้า', icon: '🚣', color: '#f4c430' }, { name: 'เรือนาคเขียว', icon: '🚣', color: '#2a9d8f' }, { name: 'เรือฟ้าคราม', icon: '🚣', color: '#3a86ff' }],
      gifts: ['ตีฆ้องจังหวะ', 'ฝีพายฮึด', 'สาดน้ำเชียร์', 'ขึ้นหัวเรือ', 'เรือเทอร์โบ ×2', 'พลุเส้นชัย'],
      how: ['พิมพ์ 1–4 เลือกเรือ', 'พิมพ์ "ฮุยเล" เป็นฝีพาย', 'ส่งของขวัญ = เรือพุ่งไปข้างหน้า', 'กดหัวใจเติมแรงพาย'],
      chat: ['ฮุยเลฮุย', 'มังกรแดงนำ', 'พายๆๆ', 'เส้นชัยอยู่แล้ว', 'สายฟ้าแซง', 'สนุกมาก'],
      crowd: [1170, 1600],
      back() {
        sky(['#6cc3e8', '#bfe6f2', '#ffe6b8'], 660);
        clouds('#ffffff', 8, 0.9);
        ctx.fillStyle = '#2f6b3a'; ctx.fillRect(0, 620, W, 40);
        for (let x = 0; x < W; x += 46) { ctx.beginPath(); ctx.arc(x, 622, 26 + (x % 3) * 6, Math.PI, 0); ctx.fill(); }
        // temple roof
        ctx.fillStyle = '#b5332d'; ctx.beginPath(); ctx.moveTo(740, 620); ctx.lineTo(820, 560); ctx.lineTo(900, 620); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#d98b2b'; ctx.beginPath(); ctx.moveTo(760, 600); ctx.lineTo(820, 545); ctx.lineTo(880, 600); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(820, 545); ctx.lineTo(820, 525); ctx.stroke();
        const g = ctx.createLinearGradient(0, 655, 0, 1130);
        g.addColorStop(0, '#4aa3c9'); g.addColorStop(1, '#1d5a80');
        ctx.fillStyle = g; ctx.fillRect(0, 655, W, 475);
        ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2;
        for (let k = 0; k < 30; k++) {
          const x = ((k * 137 - t * 40) % W + W) % W, y = 680 + (k * 71) % 430;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 30, y); ctx.stroke();
        }
        for (let i = 1; i < 4; i++) {
          const y = 655 + i * 118;
          for (let x = 20; x < W; x += 40) { ctx.fillStyle = (x / 40) % 2 ? '#ffffff' : '#e63946'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); }
        }
        for (let y = 655; y < 1130; y += 24) { ctx.fillStyle = (y / 24) % 2 ? '#000' : '#fff'; ctx.fillRect(990, y, 14, 24); ctx.fillStyle = (y / 24) % 2 ? '#fff' : '#000'; ctx.fillRect(1004, y, 14, 24); }
        this.teams.forEach((tm, i) => {
          const y = 655 + i * 118 + 70, x = 175 + sim.prog[i] * 700;
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(x - 150 - k * 18 - (t * 60 % 18), y + 4 + Math.sin(k + t * 8) * 3, 6 - k, 0, 7); ctx.fill(); }
          ctx.fillStyle = tm.color;
          ctx.beginPath(); ctx.moveTo(x - 150, y - 8); ctx.quadraticCurveTo(x, y + 26, x + 130, y - 8); ctx.quadraticCurveTo(x + 150, y - 26, x + 140, y - 40); ctx.quadraticCurveTo(x + 125, y - 30, x + 128, y - 14); ctx.lineTo(x - 150, y - 14); ctx.closePath(); ctx.fill();
          ctx.fillStyle = shade(tm.color, -0.3); ctx.fillRect(x - 150, y - 14, 270, 5);
          ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(x + 140, y - 40, 6, 0, 7); ctx.fill();
          for (let k = 0; k < 9; k++) {
            const rx = x - 125 + k * 27, a = Math.sin(t * 10 + k * 0.2) * 0.7;
            ctx.strokeStyle = '#7a4b2a'; ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(rx, y - 20); ctx.lineTo(rx - 20 * Math.cos(a), y + 10 + 6 * Math.sin(a)); ctx.stroke();
            ctx.fillStyle = shade(tm.color, 0.4); ctx.fillRect(rx - 6, y - 32, 12, 14);
            ctx.fillStyle = '#e3ab80'; ctx.beginPath(); ctx.arc(rx, y - 38, 7, 0, 7); ctx.fill();
          }
          rr(x - 150, y - 76, 150, 28, 10); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
          text(tm.name, x - 75, y - 62, 18, '#fff', { weight: 600 });
        });
      },
      ground() { ground('#6ab04c', '#3d7a2b', 1130); ctx.fillStyle = '#8bc86a'; ctx.fillRect(0, 1130, W, 10); },
    },
    {
      id: 'rocket', title: 'ภารกิจจรวดสู่ดวงจันทร์', desc: '4 จรวดแข่งพุ่งขึ้นฟ้า + บอสอุกกาบาต', phase: 'แข่งปล่อยจรวด', hype: 'พลังงาน', mode: 'race', unit: 'กม.',
      titleColors: ['#e8f4ff', '#7ab8ff'], titleStroke: '#0b1440',
      teams: [{ name: 'ฟีนิกซ์', icon: '🚀', color: '#ff6b6b' }, { name: 'ดาวหาง', icon: '🚀', color: '#ffd166' }, { name: 'เนบิวลา', icon: '🚀', color: '#b388ff' }, { name: 'ออโรรา', icon: '🚀', color: '#4dd0e1' }],
      gifts: ['เติมเชื้อเพลิง', 'บูสเตอร์', 'ยิงเลเซอร์', 'นั่งห้องนักบิน', 'ไฮเปอร์ไดรฟ์ ×2', 'ซูเปอร์โนวา'],
      how: ['พิมพ์ 1–4 เลือกจรวด', 'พิมพ์ "ยิง" ช่วยยิงอุกกาบาต', 'ส่งของขวัญ = จรวดพุ่งขึ้น', 'กดหัวใจเติมพลังงาน'],
      chat: ['ยิงๆ', 'ฟีนิกซ์ขึ้นแล้ว', 'ไปดวงจันทร์', 'ว้าว', 'อุกกาบาตมา', 'ทีมออโรรา'],
      crowd: [1080, 1600],
      back() {
        sky(['#030209', '#0b0a28', '#1f1850']);
        stars(1000, 1);
        glow(300, 760, 200, '#b04bd8', 0.18); glow(760, 700, 220, '#3a5bd8', 0.16);
        ctx.fillStyle = '#d9d6e6'; ctx.beginPath(); ctx.arc(900, 650, 72, 0, 7); ctx.fill();
        ctx.fillStyle = '#b9b5cc'; for (const [x, y, r] of [[880, 630, 14], [925, 670, 10], [895, 685, 7]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#e8a55a'; ctx.beginPath(); ctx.arc(150, 640, 34, 0, 7); ctx.fill();
        ctx.strokeStyle = '#f6d7a8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(150, 640, 58, 12, -0.3, 0, 7); ctx.stroke();
        const ax = 540 + Math.sin(t * 0.5) * 120, ay = 700;
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(t * 0.3);
        ctx.fillStyle = '#6b5446'; ctx.beginPath();
        for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, r = 52 + ((k * 37) % 13); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#4e3c32'; for (const [x, y, r] of [[-14, -10, 12], [18, 8, 9], [4, 24, 7]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
        ctx.restore();
        rr(ax - 90, ay - 92, 180, 16, 8); ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fill();
        rr(ax - 88, ay - 90, 176 * (0.35 + 0.3 * Math.sin(t * 0.2)), 12, 6); ctx.fillStyle = '#ff4d6d'; ctx.fill();
        text('บอสอุกกาบาต', ax, ay - 112, 20, '#ffb3c1', { weight: 600 });
        this.teams.forEach((tm, i) => {
          const cx = zc(i), base = 990, ry = base - sim.prog[i] * 190;
          ctx.strokeStyle = '#596079'; ctx.lineWidth = 3;
          ctx.strokeRect(zx(i) + 14, 760, 26, 230);
          for (let y = 760; y < 990; y += 26) { ctx.beginPath(); ctx.moveTo(zx(i) + 14, y); ctx.lineTo(zx(i) + 40, y + 26); ctx.stroke(); }
          for (let k = 0; k < 6; k++) {
            const sy = ry + 10 + k * ((base - ry) / 6 + 6);
            ctx.fillStyle = `rgba(220,220,235,${0.25 - k * 0.03})`; ctx.beginPath(); ctx.arc(cx + Math.sin(t * 3 + k) * 6, sy, 16 + k * 4, 0, 7); ctx.fill();
          }
          for (let k = 0; k < 3; k++) {
            const fh = 34 + Math.abs(Math.sin(t * 20 + k * 2)) * 30;
            ctx.fillStyle = ['#fff3b0', '#ffb703', '#fb5607'][k];
            ctx.beginPath(); ctx.moveTo(cx - 16 + k * 4, ry); ctx.lineTo(cx, ry + fh - k * 8); ctx.lineTo(cx + 16 - k * 4, ry); ctx.fill();
          }
          ctx.fillStyle = tm.color;
          ctx.beginPath(); ctx.moveTo(cx - 22, ry - 40); ctx.lineTo(cx - 42, ry + 2); ctx.lineTo(cx - 22, ry - 6); ctx.fill();
          ctx.beginPath(); ctx.moveTo(cx + 22, ry - 40); ctx.lineTo(cx + 42, ry + 2); ctx.lineTo(cx + 22, ry - 6); ctx.fill();
          rr(cx - 24, ry - 150, 48, 148, 18); ctx.fillStyle = '#f4f4fa'; ctx.fill();
          ctx.fillStyle = tm.color; ctx.beginPath(); ctx.moveTo(cx - 24, ry - 136); ctx.quadraticCurveTo(cx, ry - 200, cx + 24, ry - 136); ctx.closePath(); ctx.fill();
          ctx.fillRect(cx - 24, ry - 50, 48, 10);
          ctx.fillStyle = '#4dd0e1'; ctx.beginPath(); ctx.arc(cx, ry - 100, 12, 0, 7); ctx.fill();
          ctx.strokeStyle = '#596079'; ctx.lineWidth = 3; ctx.stroke();
          text(tm.name, cx, ry + 90 > 975 ? 975 : ry + 90, 20, '#fff', { weight: 600, stroke: '#000', strokeW: 4 });
        });
      },
      ground() {
        ground('#2c3148', '#151826');
        for (let k = 0; k < 4; k++) {
          ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(zc(k), 1010, 90, 14, 0, 0, 7); ctx.stroke();
          ctx.fillStyle = Math.sin(t * 4 + k) > 0 ? '#ff4d6d' : '#55304a';
          ctx.beginPath(); ctx.arc(zc(k) - 90, 1010, 5, 0, 7); ctx.arc(zc(k) + 90, 1010, 5, 0, 7); ctx.fill();
        }
      },
    },
    {
      id: 'muay', title: 'มุมเชียร์มวยไทย', desc: '2 มุมชักเย่อ แดง vs น้ำเงิน', phase: 'ยกที่ 3', hype: 'เสียงเชียร์', mode: 'tug',
      titleColors: ['#ffffff', '#ffd166'], titleStroke: '#3a0000',
      teams: [{ name: 'มุมแดง', icon: '🥊', color: '#e53935' }, { name: 'มุมน้ำเงิน', icon: '🥊', color: '#1e63d6' }],
      gifts: ['ปรบมือเชียร์', 'หมัดตรง', 'เตะก้านคอ', 'ขึ้นมุมเวที', 'ศอกกลับ ×2', 'เข็มขัดแชมป์'],
      how: ['พิมพ์ 1 มุมแดง / 2 มุมน้ำเงิน', 'พิมพ์ "ฮึ้ย" ส่งเสียงเชียร์', 'ส่งของขวัญ = ดันแถบไปฝั่งเรา', 'เชียร์เพื่อความสนุก ไม่มีการพนัน'],
      chat: ['ฮึ้ยยย', 'แดงสู้ๆ', 'น้ำเงินเตะสวย', 'ศอกๆ', 'มันส์มาก', 'เชียร์แดง'],
      crowd: [1080, 1600],
      back() {
        sky(['#06050c', '#120e1e', '#1d1430']);
        for (let r = 0; r < 4; r++) for (let k = 0; k < 30; k++) {
          const x = k * 37 + (r % 2) * 18, y = 600 + r * 40;
          ctx.fillStyle = `rgba(${40 + r * 10},${30 + r * 8},${50 + r * 10},1)`; ctx.beginPath(); ctx.arc(x, y + Math.abs(Math.sin(t * 5 + k + r)) * -4, 13, 0, 7); ctx.fill();
          ctx.fillRect(x - 13, y + 8, 26, 30);
          if (Math.random() < 0.004) glow(x, y, 30, '#ffffff', 0.9);
        }
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(0, 560, 0, 980); g.addColorStop(0, 'rgba(255,240,200,0)'); g.addColorStop(1, 'rgba(255,240,200,0.16)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(470, 560); ctx.lineTo(610, 560); ctx.lineTo(990, 980); ctx.lineTo(90, 980); ctx.closePath(); ctx.fill();
        ctx.restore();
        const TL = [250, 720], TR = [830, 720], BL = [120, 960], BR = [960, 960];
        ctx.fillStyle = '#e4e4ea'; ctx.beginPath(); ctx.moveTo(...TL); ctx.lineTo(...TR); ctx.lineTo(...BR); ctx.lineTo(...BL); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#1f3a93'; ctx.beginPath(); ctx.moveTo(...BL); ctx.lineTo(...BR); ctx.lineTo(960, 1010); ctx.lineTo(120, 1010); ctx.closePath(); ctx.fill();
        text('เวทีมวยไทย', 540, 986, 26, '#fff', { weight: 800 });
        const ropes = ['#e53935', '#ffffff', '#1e63d6'];
        const post = (p, c, h) => { ctx.fillStyle = c; ctx.fillRect(p[0] - 7, p[1] - h, 14, h); };
        post(TL, '#e53935', 90); post(TR, '#1e63d6', 90);
        ropes.forEach((c, k) => { ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(TL[0], TL[1] - 80 + k * 26); ctx.lineTo(TR[0], TR[1] - 80 + k * 26); ctx.stroke(); });
        ropes.forEach((c, k) => { ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(TL[0], TL[1] - 80 + k * 26); ctx.lineTo(BL[0], BL[1] - 100 + k * 30); ctx.moveTo(TR[0], TR[1] - 80 + k * 26); ctx.lineTo(BR[0], BR[1] - 100 + k * 30); ctx.stroke(); });
        const push = (sim.tug - 0.5) * 120;
        const punchL = Math.sin(t * 6) > 0.6, punchR = Math.sin(t * 6 + 2) > 0.6;
        const a = figure('boxerR', 811, '#e53935', 440 + push, 900, 1.7, punchL ? 'hold' : 'idle', 1);
        const b = figure('boxerB', 977, '#1e63d6', 640 + push, 900, 1.7, punchR ? 'hold' : 'idle', -1);
        for (const [r, c] of [[a, '#e53935'], [b, '#1e63d6']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(r.hand[0], r.hand[1], 12, 0, 7); ctx.fill(); ctx.strokeStyle = '#2b1d2c'; ctx.lineWidth = 2.5; ctx.stroke(); }
        post(BL, '#e53935', 130); post(BR, '#1e63d6', 130);
        ropes.forEach((c, k) => { ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(BL[0], BL[1] - 100 + k * 30); ctx.lineTo(BR[0], BR[1] - 100 + k * 30); ctx.stroke(); });
      },
      ground() { ground('#1d1626', '#0e0a14', 1010); },
    },
    {
      id: 'farm', title: 'ฟาร์มสุขใจ', desc: '4 แปลงผักโตตามยอด เก็บเกี่ยวตอนจบรอบ', phase: 'ฤดูเพาะปลูก', hype: 'เมฆฝน', mode: 'zones',
      titleColors: ['#ffffff', '#c6f68d'], titleStroke: '#2d5a1a',
      teams: [{ name: 'แปลงแครอท', icon: '🥕', color: '#ff8a3d' }, { name: 'แปลงข้าวโพด', icon: '🌽', color: '#f6c344' }, { name: 'แปลงมะเขือเทศ', icon: '🍅', color: '#e94b3c' }, { name: 'แปลงแตงโม', icon: '🍉', color: '#4caf50' }],
      gifts: ['รดน้ำ', 'ใส่ปุ๋ย', 'ไล่กา', 'ขับรถไถ', 'ฝนทิพย์ ×2', 'เก็บเกี่ยวใหญ่'],
      how: ['พิมพ์ 1–4 เลือกแปลง', 'พิมพ์ "รดน้ำ" ช่วยรดน้ำ', 'ส่งของขวัญ = ผักโตเร็วขึ้น', 'กดหัวใจเรียกฝน'],
      chat: ['รดน้ำ', 'แตงโมหวานๆ', 'ข้าวโพดโตแล้ว', 'ชอบธีมนี้', 'ฟาร์มน่ารัก', 'แครอทสู้'],
      crowd: [1060, 1600],
      back() {
        sky(['#7fcbff', '#c9ecff', '#f2fbff']);
        ctx.save(); ctx.translate(170, 640); ctx.rotate(t * 0.2);
        ctx.fillStyle = 'rgba(255,214,90,0.5)'; for (let k = 0; k < 12; k++) { ctx.rotate(Math.PI / 6); ctx.fillRect(56, -5, 30, 10); }
        ctx.restore();
        ctx.fillStyle = '#ffd65a'; ctx.beginPath(); ctx.arc(170, 640, 48, 0, 7); ctx.fill();
        clouds('#ffffff', 9, 0.95);
        ctx.fillStyle = '#8fd18a'; ctx.beginPath(); ctx.ellipse(300, 840, 420, 150, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#6fbf6a'; ctx.beginPath(); ctx.ellipse(820, 850, 460, 130, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#c0392b'; ctx.fillRect(760, 690, 170, 140);
        ctx.fillStyle = '#8e2a20'; ctx.beginPath(); ctx.moveTo(740, 695); ctx.lineTo(845, 630); ctx.lineTo(950, 695); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.strokeRect(810, 750, 70, 80); ctx.beginPath(); ctx.moveTo(810, 750); ctx.lineTo(880, 830); ctx.moveTo(880, 750); ctx.lineTo(810, 830); ctx.stroke();
        ctx.fillStyle = '#c49a6c';
        for (let x = 10; x < W; x += 60) ctx.fillRect(x, 830, 10, 50);
        ctx.fillRect(0, 842, W, 8); ctx.fillRect(0, 862, W, 8);
        this.teams.forEach((tm, i) => {
          const x = zx(i), g = 0.35 + 0.65 * share(i);
          rr(x + 6, 890, ZW - 12, 100, 14); ctx.fillStyle = '#7a4b2e'; ctx.fill();
          ctx.strokeStyle = '#5c3720'; ctx.lineWidth = 3;
          for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(x + 16, 890 + k * 25); ctx.lineTo(x + ZW - 16, 890 + k * 25); ctx.stroke(); }
          for (let k = 0; k < 4; k++) {
            const px = x + 36 + k * ((ZW - 72) / 3), py = 925 + (k % 2) * 34;
            ctx.save(); ctx.translate(px, py); ctx.rotate(Math.sin(t * 2 + k + i) * 0.08);
            ctx.strokeStyle = '#3f8f3a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -24 * g); ctx.stroke();
            ctx.fillStyle = '#58b84f'; ctx.beginPath(); ctx.ellipse(-8, -18 * g, 9 * g + 3, 4, -0.5, 0, 7); ctx.ellipse(8, -22 * g, 9 * g + 3, 4, 0.5, 0, 7); ctx.fill();
            if (g > 0.5) emoji(tm.icon, 0, -30 * g - 10, 18 + 30 * g);
            ctx.restore();
          }
          rr(zc(i) - 80, 960, 160, 30, 6); ctx.fillStyle = '#e8c89a'; ctx.fill();
          text(tm.name, zc(i), 975, 18, '#5c3720', { weight: 800 });
        });
      },
      ground() {
        ground('#86cf6a', '#4b9a3e');
        for (let k = 0; k < 60; k++) { ctx.fillStyle = ['#fff', '#ffd6e0', '#fff3a0'][k % 3]; ctx.beginPath(); ctx.arc((k * 173) % W, 1010 + (k * 97) % 630, 3, 0, 7); ctx.fill(); }
      },
    },
    {
      id: 'cafe', title: 'คาเฟ่วันฝนตก', desc: 'ไม่แข่ง ช่วยกันแต่งร้าน เหมาะไลฟ์คุยเล่น', phase: 'ร้านเปิดอยู่', hype: 'ความอบอุ่น', mode: 'coop',
      titleColors: ['#fff6e8', '#f2c28b'], titleStroke: '#3a2214',
      teams: [],
      gifts: ['สั่งอเมริกาโน่', 'สั่งเค้ก', 'เปิดเพลงแจ๊ส', 'นั่งริมหน้าต่าง', 'ขยายร้าน ×2', 'ไฟประดับทั้งร้าน'],
      how: ['พิมพ์ "สั่ง" ขอเมนูจากบาริสต้า', 'พิมพ์ "ฝน" ทำท่ากางร่ม', 'ส่งของขวัญ = ร้านแต่งสวยขึ้น', 'กดหัวใจเติมความอบอุ่น'],
      chat: ['ฝนตกพอดี', 'ขอลาเต้ร้อน', 'ฟังเพลงเพลินๆ', 'อบอุ่นจัง', 'ขอเค้กส้ม', 'คุยอะไรดี'],
      crowd: [1080, 1600],
      back() {
        ctx.fillStyle = '#4a2f22'; ctx.fillRect(0, 0, W, 1000);
        ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
        for (let x = 0; x < W; x += 54) { ctx.beginPath(); ctx.moveTo(x, 550); ctx.lineTo(x, 1000); ctx.stroke(); }
        const wx = 90, wy = 580, ww = 900, wh = 290;
        const g = ctx.createLinearGradient(0, wy, 0, wy + wh);
        g.addColorStop(0, '#0d1630'); g.addColorStop(1, '#2a2f5a');
        ctx.fillStyle = g; ctx.fillRect(wx, wy, ww, wh);
        ctx.fillStyle = '#141a33';
        for (let k = 0; k < 12; k++) { const bh = 80 + (k * 53) % 130; ctx.fillRect(wx + k * 76, wy + wh - bh, 64, bh); }
        for (let k = 0; k < 26; k++) glow(wx + 30 + (k * 151) % (ww - 60), wy + 120 + (k * 67) % 150, 26, ['#ffb15c', '#ff6b9a', '#ffe08a', '#7ad7ff'][k % 4], 0.5);
        ctx.strokeStyle = 'rgba(200,220,255,0.35)'; ctx.lineWidth = 1.5;
        for (let k = 0; k < 70; k++) {
          const x = wx + (k * 131) % ww, y = wy + ((k * 89 + t * 420) % wh);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 22); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(220,235,255,0.25)';
        for (let k = 0; k < 30; k++) { ctx.beginPath(); ctx.arc(wx + (k * 211) % ww, wy + (k * 97 + t * 8) % wh, 3 + (k % 3), 0, 7); ctx.fill(); }
        ctx.strokeStyle = '#2a1a12'; ctx.lineWidth = 16; ctx.strokeRect(wx, wy, ww, wh);
        ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.moveTo(wx, wy + wh / 2); ctx.lineTo(wx + ww, wy + wh / 2); ctx.stroke();
        for (const lx of [220, 540, 860]) {
          ctx.strokeStyle = '#1a100b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx, 550); ctx.lineTo(lx, 600); ctx.stroke();
          glow(lx, 640, 120, '#ffcf8a', 0.35 + 0.15 * sim.decor);
          ctx.fillStyle = '#2f5d50'; ctx.beginPath(); ctx.moveTo(lx - 30, 625); ctx.lineTo(lx - 12, 600); ctx.lineTo(lx + 12, 600); ctx.lineTo(lx + 30, 625); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#ffe2a8'; ctx.beginPath(); ctx.arc(lx, 628, 8, 0, 7); ctx.fill();
        }
        figure('barista', 1234, '#2b2b2b', 330, 918, 1.1, 'idle');
        const cg = ctx.createLinearGradient(0, 890, 0, 995); cg.addColorStop(0, '#a06a44'); cg.addColorStop(1, '#6b4228');
        rr(60, 890, 540, 105, 8); ctx.fillStyle = cg; ctx.fill();
        ctx.fillStyle = '#b8bec7'; ctx.fillRect(110, 840, 90, 52); ctx.fillStyle = '#7a828c'; ctx.fillRect(122, 876, 66, 8);
        emoji('☕', 250, 870, 34); emoji('🍰', 460, 870, 38); emoji('🥐', 530, 872, 34);
        ctx.fillStyle = '#6b4a35'; ctx.fillRect(700, 880, 300, 115);
        for (let k = 0; k < 9; k++) { ctx.fillStyle = ['#e07a5f', '#81b29a', '#f2cc8f', '#3d5a80'][k % 4]; ctx.fillRect(712 + k * 31, 900, 22, 34); }
        emoji('🪴', 760, 862, 44); emoji('🪴', 950, 862, 44);
        if (sim.decor > 0.3) for (let k = 0; k < 18; k++) { const x = 40 + k * 60; glow(x, 560 + Math.sin(k) * 6, 14, '#ffd27a', 0.5 + 0.3 * Math.sin(t * 2 + k)); }
        ctx.save(); ctx.shadowColor = '#ff6b9a'; ctx.shadowBlur = 18;
        text('เปิดแล้ว', 920, 610, 30, '#ffb3c9', { weight: 800 });
        ctx.restore();
      },
      ground() {
        ground('#6b4630', '#3b2418');
        ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
        for (let y = 1000; y < 1645; y += 46) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        for (const [x, y] of [[200, 1200], [540, 1150], [880, 1210], [330, 1450], [760, 1460]]) {
          ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x, y + 60, 70, 14, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#2a1a12'; ctx.fillRect(x - 5, y, 10, 60);
          ctx.fillStyle = '#c08a5a'; ctx.beginPath(); ctx.ellipse(x, y, 66, 20, 0, 0, 7); ctx.fill();
          emoji('☕', x - 16, y - 12, 28);
        }
      },
    },
    {
      // Group names are made up; never use real idol groups, logos or songs.
      // Center battle: each viewer collects their own points; Top N on stage, #1 = center.
      // The 4 groups are only lightstick / outfit colors, not teams.
      id: 'kpop', title: 'คอนเสิร์ต K-POP', desc: 'แข่งรายคนชิงเซ็นเตอร์บนเวที', phase: 'ศึกชิงเซ็นเตอร์', hype: 'แฟนแชนท์', mode: 'center', hideTeams: true,
      titleColors: ['#fff0fb', '#ff4fd8'], titleStroke: '#2a0640',
      teams: [{ name: 'STARLIT', icon: '⭐', color: '#ff5fb7' }, { name: 'MOONVEIL', icon: '🌙', color: '#43f0c8' }, { name: 'PRISM9', icon: '💎', color: '#a77bff' }, { name: 'AURORA X', icon: '✨', color: '#ffc93d' }],
      gifts: ['ชูแท่งไฟ', 'ป้ายไฟชื่อตัวเอง', 'ตะโกนชื่อ', 'แฟนแคม', 'บูสต์แต้ม ×2', 'ไลท์โชว์ทั้งฮอลล์'],
      how: ['ส่งของขวัญ = แต้มของตัวเอง', 'ติด Top ได้ขึ้นเวที · ที่ 1 = เซ็นเตอร์', 'พิมพ์ 1–4 เลือกสีแท่งไฟ', 'พิมพ์ "แชนท์" ชูแท่งไฟ'],
      chat: ['ฟินมากกก', 'ขอเป็นเซ็นเตอร์', 'แชนท์', 'แซงแล้ว!', 'ร้องตามอยู่', 'เซ็นเตอร์ต้องเป็นเรา'],
      crowd: [1040, 1610],
      // Every viewer in the crowd holds a lightstick in their fandom's color.
      crowdProp(c, r, s) {
        const col = this.teams[c.id % 4].color;
        const [hx, hy] = r.hand;
        const sw = Math.sin(t * 6 + c.id) * 0.35;
        const tx = hx + Math.sin(sw) * 28 * s, ty = hy - Math.cos(sw) * 28 * s;
        ctx.strokeStyle = '#e8e8f0'; ctx.lineWidth = 3.5 * s; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
        glow(tx, ty, 22 * s, col, 0.65);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(tx, ty, 6 * s, 0, 7); ctx.fill();
        ctx.strokeStyle = col; ctx.lineWidth = 2.5 * s; ctx.stroke();
      },
      back() {
        const scores = sim.scores, lead = scores.indexOf(Math.max(...scores));
        const tm = this.teams[lead];
        sky(['#04010a', '#110524', '#240a3d']);

        // grand stadium dome roof ribs & radial arches
        ctx.save();
        ctx.strokeStyle = 'rgba(150,120,220,0.18)'; ctx.lineWidth = 3;
        for (let k = 0; k < 3; k++) {
          ctx.beginPath(); ctx.moveTo(-20, 620 + k * 22); ctx.quadraticCurveTo(W / 2, 500 + k * 18, W + 20, 620 + k * 22); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(150,120,220,0.12)'; ctx.lineWidth = 2;
        for (let k = -4; k <= 4; k++) {
          ctx.beginPath(); ctx.moveTo(W / 2 + k * 90, 540); ctx.lineTo(W / 2 + k * 210, 860); ctx.stroke();
        }
        ctx.restore();

        // curved 3-tier sold-out stadium stands on left & right + glowing ribbon LED boards
        for (let side = 0; side < 2; side++) {
          const dir = side === 0 ? 1 : -1;
          const xEdge = side === 0 ? 0 : W;
          for (let tier = 0; tier < 6; tier++) {
            const ty = 602 + tier * 43;
            const depth = 255 - tier * 14;
            const xInner = xEdge + dir * depth;
            ctx.fillStyle = tier % 2 ? '#120a24' : '#1b1036';
            ctx.beginPath();
            ctx.moveTo(xEdge, ty - 8);
            ctx.quadraticCurveTo(xEdge + dir * depth * 0.55, ty - 2, xInner, ty + 6);
            ctx.lineTo(xInner, ty + 46);
            ctx.quadraticCurveTo(xEdge + dir * depth * 0.55, ty + 38, xEdge, ty + 32);
            ctx.closePath(); ctx.fill();
            // glowing stadium ribbon LED between tiers 2 & 4
            if (tier === 2 || tier === 4) {
              ctx.strokeStyle = hexA(this.teams[(tier + lead) % 4].color, 0.75);
              ctx.lineWidth = 3.5;
              ctx.beginPath(); ctx.moveTo(xEdge, ty - 7); ctx.quadraticCurveTo(xEdge + dir * depth * 0.55, ty - 1, xInner, ty + 7); ctx.stroke();
            } else {
              ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1.5;
              ctx.beginPath(); ctx.moveTo(xEdge, ty - 7); ctx.quadraticCurveTo(xEdge + dir * depth * 0.55, ty - 1, xInner, ty + 7); ctx.stroke();
            }
            // dense ocean of tiny swaying fandom lightsticks on the stands
            for (let k = 0; k < 18; k++) {
              const u = (k + 0.4) / 18;
              const lx = xEdge + dir * (10 + u * (depth - 20));
              const ly = ty + 8 + ((k * 11 + tier * 7) % 24) + u * 6;
              const col = this.teams[(k + tier + side) % 4].color;
              const sway = Math.sin(t * 4.5 + k + tier) * 2.5;
              glow(lx + sway, ly, 7.5, col, 0.5 + 0.4 * Math.sin(t * 5 + k * 1.4 + tier));
            }
          }
        }

        // double-deck overhead steel truss + glowing light halo rings
        ctx.strokeStyle = '#474066'; ctx.lineWidth = 4;
        ctx.strokeRect(-10, 554, W + 20, 26);
        ctx.beginPath(); for (let x = 0; x < W; x += 28) { ctx.moveTo(x, 554); ctx.lineTo(x + 28, 580); ctx.moveTo(x + 28, 554); ctx.lineTo(x, 580); } ctx.stroke();
        // floating neon light halos hanging in the dome
        for (const [hx, col] of [[155, this.teams[lead].color], [W - 155, this.teams[(lead + 1) % 4].color]]) {
          ctx.save(); ctx.strokeStyle = hexA(col, 0.7); ctx.lineWidth = 4;
          ctx.beginPath(); ctx.ellipse(hx, 602, 56, 13, 0, 0, 7); ctx.stroke();
          glow(hx, 602, 50, col, 0.22);
          ctx.restore();
        }

        // sweeping volumetric spotlights + sharp concert laser beams
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 10; k++) {
          const x = 45 + k * 110, a = Math.sin(t * 1.15 + k * 0.85) * 0.58;
          const c = this.teams[(k + lead) % 4].color;
          ctx.fillStyle = hexA(c, 0.085);
          ctx.beginPath(); ctx.moveTo(x - 6, 580); ctx.lineTo(x + Math.sin(a) * 1150 - 85, 1580); ctx.lineTo(x + Math.sin(a) * 1150 + 85, 1580); ctx.lineTo(x + 6, 580); ctx.closePath(); ctx.fill();
          glow(x, 585, 22, c, 0.95);
        }
        // crisscrossing razor laser beams from stage truss
        for (let k = 0; k < 6; k++) {
          const x0 = 160 + k * 152;
          const a = Math.sin(t * 2.2 + k * 1.4) * 0.75;
          const c = this.teams[(k + lead) % 4].color;
          ctx.strokeStyle = hexA(c, 0.42); ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(x0, 580); ctx.lineTo(x0 + Math.sin(a) * 1100, 1480); ctx.stroke();
        }
        ctx.restore();

        // hanging line-array speakers & glowing vertical LED light pillars flanking the main stage
        for (const [sx, px] of [[204, 186], [852, 882]]) {
          // glowing vertical LED pillar
          const pg = ctx.createLinearGradient(0, 586, 0, 855);
          pg.addColorStop(0, tm.color); pg.addColorStop(0.5, this.teams[(lead + 2) % 4].color); pg.addColorStop(1, '#ffffff');
          ctx.fillStyle = pg; ctx.fillRect(px, 592, 8, 258);
          glow(px + 4, 710, 32, tm.color, 0.25);
          // line-array speaker stack
          ctx.fillStyle = '#120f1e';
          for (let k = 0; k < 6; k++) {
            const w = 26 - k * 1.4;
            rr(sx + (26 - w) / 2, 590 + k * 22, w, 18, 4); ctx.fill();
            ctx.fillStyle = '#332c4d'; ctx.fillRect(sx + (26 - w) / 2 + 3, 594 + k * 22, w - 6, 4);
            ctx.fillStyle = '#120f1e';
          }
        }

        // giant curved-bezel central MEGA LED screen
        const sx = 236, sy = 588, sw = 608, sh = 208;
        rr(sx - 12, sy - 10, sw + 24, sh + 20, 16); ctx.fillStyle = '#181426'; ctx.fill();
        ctx.strokeStyle = hexA(tm.color, 0.75); ctx.lineWidth = 3; ctx.stroke();
        const g = ctx.createLinearGradient(sx, sy, sx + sw, sy + sh);
        g.addColorStop(0, shade(tm.color, -0.6)); g.addColorStop(0.5 + 0.28 * Math.sin(t * 1.4), tm.color); g.addColorStop(1, '#120724');
        ctx.fillStyle = g; ctx.fillRect(sx, sy, sw, sh);
        // animated sunburst / equalizer backdrop inside the mega LED
        ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 3;
        for (let k = 0; k < 12; k++) {
          const ang = (k / 12) * Math.PI * 2 + t * 0.4;
          ctx.beginPath(); ctx.moveTo(sx + sw / 2, sy + sh / 2); ctx.lineTo(sx + sw / 2 + Math.cos(ang) * 420, sy + sh / 2 + Math.sin(ang) * 420); ctx.stroke();
        }
        for (let b = 0; b < 24; b++) {
          const bh = 12 + Math.abs(Math.sin(t * 6 + b * 0.55)) * 42;
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          ctx.fillRect(sx + 10 + b * 24.5, sy + sh - bh, 18, bh);
        }
        ctx.fillStyle = 'rgba(0,0,0,0.2)'; for (let y = sy; y < sy + sh; y += 6) ctx.fillRect(sx, y, sw, 2);
        // scrolling live ticker ribbon along bottom of mega LED
        ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(sx, sy + sh - 26, sw, 26);
        const hall = (live.hall || []).map((h, k) => `${k + 1}. ${h.name} (${fmt(h.pts)})`).join('   ');
        const ticker = (TOP[0]
          ? `★ LIVE CONCERT ★   CENTER: ${TOP[0][0]} ${fmt(TOP[0][1])} แต้ม   ★`
          : '★ LIVE CONCERT ★   ส่งของขวัญเพื่อขึ้นเวที   ★')
          + (hall ? `   HALL OF FAME เซ็นเตอร์ที่ผ่านมา: ${hall}   ★` : '   ENCORE STAGE ★');
        const tickX = sx + sw - ((t * 95) % (sw + 760));
        text(ticker, tickX, sy + sh - 13, 15, '#ffe8a3', { align: 'left', weight: 600 });
        ctx.restore();
        // The giant screen shows a fancam while one is running (30-coin gift), otherwise the current center.
        const fc = live.fancam && live.fancam.until > t ? live.fancam : null;
        if (fc) {
          drawFancam(fc, sx, sy, sw, sh);
        } else if (TOP[0]) {
          text('👑 NOW CENTER', sx + sw / 2, sy + 42, 24, '#ffd166', { weight: 800 });
          text(fitText(TOP[0][0], 66, sw - 180, 800), sx + sw / 2, sy + 108, 66, '#fff', { weight: 800, stroke: 'rgba(0,0,0,0.45)', strokeW: 8 });
          emoji('🎤', sx + 68, sy + 104, 56); emoji('👑', sx + sw - 68, sy + 104, 56);
        } else {
          text('★ ใครจะได้เป็นเซ็นเตอร์? ★', sx + sw / 2, sy + 42, 24, 'rgba(255,255,255,0.92)', { weight: 600 });
          const msg = 'ส่งของขวัญเพื่อขึ้นเวที';
          ctx.font = `800 52px ${FONT}`;
          const size = Math.min(52, Math.floor(52 * (sw - 170) / ctx.measureText(msg).width));
          text(msg, sx + sw / 2, sy + 108, size, '#fff', { weight: 800, stroke: 'rgba(0,0,0,0.45)', strokeW: 8 });
          emoji(tm.icon, sx + 60, sy + 104, 50); emoji(tm.icon, sx + sw - 60, sy + 104, 50);
        }

        // angled wing LED screens on left & right
        for (const [side, x] of [[0, 26], [1, 916]]) {
          const tilt = side === 0 ? 14 : -14;
          ctx.fillStyle = 'rgba(18,14,32,0.94)';
          ctx.beginPath();
          ctx.moveTo(x, 614); ctx.lineTo(x + 138, 614 + tilt); ctx.lineTo(x + 138, 788 - tilt); ctx.lineTo(x, 788);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = hexA(this.teams[(side + lead) % 4].color, 0.55); ctx.lineWidth = 2.5; ctx.stroke();
          for (let b = 0; b < 6; b++) {
            const h = 24 + Math.abs(Math.sin(t * 7 + b + x)) * 112;
            ctx.fillStyle = this.teams[b % 4].color; ctx.fillRect(x + 12 + b * 20, 770 - h, 13, h);
          }
        }

        // upper stage riser & illuminated center staircase
        ctx.fillStyle = '#140c28'; ctx.fillRect(0, 804, W, 56);
        for (let st = 0; st < 4; st++) {
          const sy2 = 812 + st * 11, sw2 = 220 + st * 44;
          ctx.fillStyle = '#251a44'; ctx.fillRect(W / 2 - sw2 / 2, sy2, sw2, 9);
          ctx.fillStyle = hexA(tm.color, 0.65); ctx.fillRect(W / 2 - sw2 / 2, sy2 + 7, sw2, 2.5);
        }

        // periodic stage pyrotechnics / spark fountains shooting up behind stage!
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const fx of [110, 310, 770, 970]) {
          const pulse = (t * 0.9 + fx * 0.01) % 3.2;
          if (pulse < 1.1) {
            const h = Math.sin((pulse / 1.1) * Math.PI) * 145;
            const fg = ctx.createLinearGradient(fx, 862, fx, 862 - h);
            fg.addColorStop(0, 'rgba(255,245,200,0.95)'); fg.addColorStop(0.45, hexA('#ffb84d', 0.65)); fg.addColorStop(1, 'rgba(255,100,180,0)');
            ctx.fillStyle = fg;
            ctx.beginPath(); ctx.moveTo(fx - 12, 862); ctx.quadraticCurveTo(fx, 862 - h * 1.15, fx + 12, 862); ctx.closePath(); ctx.fill();
            for (let sp = 0; sp < 7; sp++) {
              const u = ((t * 5 + sp * 0.23) % 1);
              const sx2 = fx + Math.sin(sp * 2.7 + t * 8) * (10 + u * 26);
              const sy2 = 860 - u * h * 1.1;
              glow(sx2, sy2, 6, '#ffe082', (1 - u) * 0.9);
            }
          }
        }
        ctx.restore();

        // wide grand concert main stage (polished perspective deck)
        const sg = ctx.createLinearGradient(0, 858, 0, 996);
        sg.addColorStop(0, '#44336e'); sg.addColorStop(0.65, '#1e1538'); sg.addColorStop(1, '#0e091c');
        ctx.fillStyle = sg;
        ctx.beginPath(); ctx.moveTo(42, 858); ctx.lineTo(1038, 858); ctx.lineTo(1078, 994); ctx.lineTo(2, 994); ctx.closePath(); ctx.fill();
        // glowing neon perspective grid on main stage
        ctx.strokeStyle = hexA(tm.color, 0.22); ctx.lineWidth = 2;
        for (let k = 1; k < 8; k++) {
          const u = k / 8;
          ctx.beginPath(); ctx.moveTo(42 + u * 996, 858); ctx.lineTo(2 + u * 1076, 994); ctx.stroke();
        }
        ctx.beginPath(); ctx.moveTo(26, 916); ctx.lineTo(1054, 916); ctx.stroke();
        // glowing front LED fascia of main stage
        ctx.fillStyle = '#0c0818'; ctx.fillRect(0, 994, W, 14);
        ctx.fillStyle = hexA(tm.color, 0.35); ctx.fillRect(0, 994, W, 3);
        for (let k = 0; k < 30; k++) {
          const x = 18 + k * 36;
          const c = this.teams[(k + Math.floor(t * 5)) % 4].color;
          glow(x, 1001, 10, c, 0.7);
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x, 1001, 3, 0, 7); ctx.fill();
        }

        // Top N donors on stage in K-POP choreography formation (4 2 1 3 5, 7, 10, or 16)
        const slots = getStageSlots(stageFormation);
        // 1) Spotlight beams from overhead truss: #1 strong golden hero beam, #2 & #3 softer beams
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const sl of slots) {
          if (sl.rank === 1) {
            const g1 = ctx.createLinearGradient(sl.x, 580, sl.x, sl.y + 18);
            g1.addColorStop(0, 'rgba(255,244,195,0.42)');
            g1.addColorStop(0.55, 'rgba(255,214,102,0.22)');
            g1.addColorStop(1, 'rgba(255,209,102,0.06)');
            ctx.fillStyle = g1;
            ctx.beginPath(); ctx.moveTo(sl.x - 16, 580); ctx.lineTo(sl.x - 86, sl.y + 16); ctx.lineTo(sl.x + 86, sl.y + 16); ctx.lineTo(sl.x + 16, 580); ctx.closePath(); ctx.fill();
            // bright inner core beam for #1
            ctx.fillStyle = 'rgba(255,255,240,0.16)';
            ctx.beginPath(); ctx.moveTo(sl.x - 6, 580); ctx.lineTo(sl.x - 36, sl.y + 12); ctx.lineTo(sl.x + 36, sl.y + 12); ctx.lineTo(sl.x + 6, 580); ctx.closePath(); ctx.fill();
            glow(sl.x, 584, 34, '#fff6cc', 0.95);
          } else if (sl.rank === 2 || sl.rank === 3) {
            const beamCol = sl.rank === 2 ? '#e6f2ff' : '#ffe6f5';
            const g2 = ctx.createLinearGradient(sl.x, 580, sl.x, sl.y + 14);
            g2.addColorStop(0, hexA(beamCol, 0.17));
            g2.addColorStop(0.6, hexA(beamCol, 0.08));
            g2.addColorStop(1, hexA(beamCol, 0.02));
            ctx.fillStyle = g2;
            ctx.beginPath(); ctx.moveTo(sl.x - 10, 580); ctx.lineTo(sl.x - 52, sl.y + 12); ctx.lineTo(sl.x + 52, sl.y + 12); ctx.lineTo(sl.x + 10, 580); ctx.closePath(); ctx.fill();
            glow(sl.x, 584, 20, beamCol, 0.55);
          }
        }
        ctx.restore();

        // 2) Draw performers back-to-front with synchronized + ripple wave K-POP choreography
        const syncBeat = Math.floor(t * 2.2) % 4;
        const waveMode = Math.floor(t / 6) % 2 === 1;
        const syncSway = Math.sin(t * 3.6) * 8;
        const compact = stageFormation >= 10;
        for (const sl of slots) {
          const donor = TOP[sl.rank - 1];
          if (!donor) continue; // fewer supporters than stage spots: leave the spot empty
          const cObj = crowdByName.get(donor[0]);
          const px = sl.x + syncSway * (sl.rank === 1 ? 0.55 : 0.85);
          const lift = sl.rank === 1 ? 10 : 0;
          const py = sl.y - lift;
          const s = sl.scale;
          const beatIdx = waveMode ? Math.floor(t * 3.2 - Math.abs(sl.x - W / 2) / 140) % 4 : syncBeat;
          const pose = beatIdx === 0 ? 'cheer' : beatIdx === 2 ? 'hold' : 'walk';
          const jump = pose === 'cheer' ? Math.abs(Math.sin(t * 9 + sl.rank * 0.4)) * 10 * s : 0;
          const teamCol = this.teams[(sl.rank - 1) % 4].color;

          // Center hydraulic lift riser for #1
          if (sl.rank === 1) {
            ctx.fillStyle = '#251a48';
            ctx.beginPath(); ctx.ellipse(px, sl.y + 4, 58 * s, 15 * s, 0, 0, 7); ctx.fill();
            ctx.fillStyle = '#150e2e';
            ctx.fillRect(px - 58 * s, py + 2, 116 * s, lift + 2);
            ctx.fillStyle = '#3c2a70';
            ctx.beginPath(); ctx.ellipse(px, py + 2, 58 * s, 15 * s, 0, 0, 7); ctx.fill();
          }

          // Floor spotlight halo & podium ring (#1 brightest gold, #2-#3 soft glow)
          if (sl.rank === 1) {
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            glow(px, py - 24, 96, '#ffd166', 0.55 + 0.12 * Math.sin(t * 5));
            ctx.strokeStyle = 'rgba(255,224,120,0.95)'; ctx.lineWidth = 4;
            ctx.beginPath(); ctx.ellipse(px, py + 2, 58 * s, 15 * s, 0, 0, 7); ctx.stroke();
            ctx.restore();
          } else if (sl.rank === 2 || sl.rank === 3) {
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            glow(px, py - 20, 62, sl.rank === 2 ? '#cce8ff' : '#ffd1ec', 0.24);
            ctx.strokeStyle = sl.rank === 2 ? 'rgba(204,232,255,0.5)' : 'rgba(255,209,236,0.5)'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.ellipse(px, py + 2, 42 * s, 11 * s, 0, 0, 7); ctx.stroke();
            ctx.restore();
          }

          // shadow + character
          ctx.fillStyle = 'rgba(0,0,0,0.42)'; ctx.beginPath(); ctx.ellipse(px, py + 2, 22 * s, 6.5 * s, 0, 0, 7); ctx.fill();
          // Live entries carry the viewer's own look seed so they look the same on stage as in the crowd.
          const seed = donor[2] ?? (cObj ? 1000 + cObj.id * 7919 : 4100 + sl.rank * 59);
          const lookId = `stage_${seed}`;
          const facing = sl.rank === 1 ? 1 : (sl.x < W / 2 ? 1 : -1);
          const res = figure(lookId, seed, null, px, py - jump, s, pose, facing);

          // every performer on stage holds a handheld concert microphone; crown sits above #1
          emoji('🎤', res.hand[0] + 4 * s * facing, res.hand[1] - 6 * s, 24 * s);
          if (sl.rank === 1) emoji('👑', px, res.top - 18 * s, 30 * s);

          // rank + donor name badge
          const fs = compact ? (sl.rank <= 3 ? 16 : 13) : (sl.rank === 1 ? 19 : 16);
          const label = compact && sl.rank > 5 ? `#${sl.rank}` : `#${sl.rank} ${donor[0]}`;
          ctx.font = `800 ${fs}px ${FONT}`;
          const bw = Math.min(compact ? 116 : 146, ctx.measureText(label).width + 16);
          const bh = fs + 8;
          const by = sl.y + 5;
          rr(px - bw / 2, by, bw, bh, bh / 2);
          ctx.fillStyle = sl.rank === 1 ? '#ffd166' : sl.rank <= 3 ? 'rgba(245,242,255,0.92)' : 'rgba(14,10,28,0.78)';
          ctx.fill();
          if (sl.rank > 3) { ctx.strokeStyle = hexA(teamCol, 0.6); ctx.lineWidth = 1.4; ctx.stroke(); }
          text(fitText(label, fs, bw - 10, 800), px, by + bh / 2 + 1, fs, sl.rank <= 3 ? '#241438' : '#f4f0ff', { weight: 800 });
        }

        // 3) Front-of-stage CO2 Cryo Jets shooting angled mist plumes on beat
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const [jx, dir] of [[85, -0.32], [275, -0.15], [805, 0.15], [995, 0.32]]) {
          const jetCycle = (t * 0.65 + (jx > 540 ? 0.5 : 0)) % 2.6;
          if (jetCycle < 0.85) {
            const p = Math.sin((jetCycle / 0.85) * Math.PI);
            const len = 105 * p;
            const ex = jx + Math.sin(dir) * len, ey = 994 - Math.cos(dir) * len;
            const jg = ctx.createLinearGradient(jx, 994, ex, ey);
            jg.addColorStop(0, `rgba(235,248,255,${0.55 * p})`);
            jg.addColorStop(0.55, `rgba(200,230,255,${0.25 * p})`);
            jg.addColorStop(1, 'rgba(200,230,255,0)');
            ctx.fillStyle = jg;
            ctx.beginPath();
            ctx.moveTo(jx - 6, 994); ctx.lineTo(ex - 26 * p, ey); ctx.lineTo(ex + 26 * p, ey); ctx.lineTo(jx + 6, 994);
            ctx.closePath(); ctx.fill();
          }
        }
        // subtle paparazzi / fan camera flashes in the upper stands
        for (let k = 0; k < 6; k++) {
          const fl = (t * 3.7 + k * 1.91) % 3.1;
          if (fl < 0.12) {
            const fx = k < 3 ? 25 + (k * 63) % 165 : W - 190 + (k * 57) % 165;
            const fy = 635 + ((k * 43) % 180);
            glow(fx, fy, 26, '#ffffff', 0.85);
          }
        }
        ctx.restore();

        // drifting concert confetti sparkles in the dome air
        for (let k = 0; k < 28; k++) {
          const cx = ((k * 97 + Math.sin(t * 1.2 + k) * 40) % W + W) % W;
          const cy = 585 + ((t * (28 + (k % 5) * 8) + k * 41) % 390);
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 3 + k);
          ctx.fillStyle = hexA(this.teams[k % 4].color, 0.75);
          ctx.fillRect(-4, -2, 8, 4);
          ctx.restore();
        }
      },
      ground() {
        const scores = sim.scores, lead = scores.indexOf(Math.max(...scores));
        const leadCol = this.teams[lead].color;
        // massive wide-open stadium arena floor (plenty of room for huge crowd)
        ground('#1c1138', '#060310', 1008);

        // 1) Glossy concert floor reflections & 4 subtle fandom zone washes
        ctx.save();
        this.teams.forEach((tm, i) => {
          const xTopL = i * (W / 4), xTopR = (i + 1) * (W / 4);
          const xBotL = W / 2 + (i - 2) * 320, xBotR = W / 2 + (i - 1) * 320;
          const zg = ctx.createLinearGradient(0, 1008, 0, 1645);
          zg.addColorStop(0, hexA(tm.color, 0.14 + 0.1 * share(i)));
          zg.addColorStop(0.5, hexA(tm.color, 0.05));
          zg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = zg;
          ctx.beginPath();
          ctx.moveTo(xTopL, 1008); ctx.lineTo(xTopR, 1008);
          ctx.lineTo(xBotR, 1645); ctx.lineTo(xBotL, 1645);
          ctx.closePath(); ctx.fill();
        });

        // perspective arena floor grid
        ctx.strokeStyle = 'rgba(200,175,255,0.08)'; ctx.lineWidth = 2;
        for (let k = -4; k <= 4; k++) {
          ctx.beginPath(); ctx.moveTo(W / 2 + k * 125, 1008); ctx.lineTo(W / 2 + k * 255, 1645); ctx.stroke();
        }
        for (const y of [1075, 1165, 1275, 1410, 1565]) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        }
        ctx.restore();

        // 4) Moving concert spotlight pools sweeping across the arena floor
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 5; k++) {
          const sx = W / 2 + Math.sin(t * (0.7 + k * 0.13) + k * 1.4) * 390;
          const sy = 1220 + Math.cos(t * (0.55 + k * 0.11) + k * 2.1) * 230;
          const col = this.teams[(k + lead) % 4].color;
          ctx.save(); ctx.translate(sx, sy); ctx.scale(1, 0.42);
          glow(0, 0, 145, col, 0.24);
          ctx.restore();
        }
        // vivid colored stage wash spotlights along the front pit
        this.teams.forEach((tm, i) => {
          ctx.save(); ctx.translate(zc(i), 1075); ctx.scale(1, 0.36);
          glow(0, 0, 230, tm.color, 0.22 + 0.14 * share(i));
          ctx.restore();
        });
        // low-lying concert stage mist / haze along the front edge
        for (let k = 0; k < 9; k++) {
          const mx = 60 + k * 120 + Math.sin(t * 0.7 + k) * 24;
          glow(mx, 1018, 95, leadCol, 0.13);
        }
        ctx.restore();

        // 5) Stage monitor wedges + illuminated front-of-stage barricade rail
        for (let x = 90; x < W - 60; x += 150) {
          ctx.fillStyle = '#151024';
          ctx.beginPath(); ctx.moveTo(x - 18, 1012); ctx.lineTo(x + 18, 1012); ctx.lineTo(x + 22, 1022); ctx.lineTo(x - 22, 1022); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(x - 14, 1013, 28, 2);
        }
        ctx.strokeStyle = 'rgba(225,215,255,0.38)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(8, 1024); ctx.lineTo(W - 8, 1024); ctx.stroke();
        ctx.lineWidth = 2;
        for (let x = 28; x < W; x += 48) {
          ctx.beginPath(); ctx.moveTo(x, 1024); ctx.lineTo(x, 1036); ctx.stroke();
        }

        // 6) Packed concert atmosphere: subtle background lightstick sea along front barricade & side edges
        for (let k = 0; k < 44; k++) {
          const x = 18 + k * 24 + Math.sin(t * 4 + k) * 3;
          const y = 1034 + (k % 3) * 6;
          const col = this.teams[k % 4].color;
          glow(x, y, 8, col, 0.4 + 0.3 * Math.sin(t * 5 + k * 1.3));
        }

        // 7) Stadium perimeter neon aisle lights + side floor spotlights on left & right edges
        for (let y = 1055; y < 1620; y += 56) {
          const col = this.teams[Math.floor(t * 2.5 + y / 56) % 4].color;
          glow(14, y, 18, col, 0.6);
          glow(W - 14, y, 18, col, 0.6);
        }
      },
    },
    {
      id: 'loy-krathong', title: 'ลอยกระทงคืนเพ็ญ', desc: 'ไม่แข่งกัน ปล่อยกระทง-โคมยี่เป็ง คำอธิษฐานลอยจากน้ำ', phase: 'ค่ำคืนลอยกระทง', hype: 'แสงคืนเพ็ญ', mode: 'coop', hideTop: true,
      titleColors: ['#fff6cc', '#ffb84d'], titleStroke: '#1a1033',
      teams: [
        { name: 'กระทงใบตอง', icon: '🌸', color: '#ff7eb6' },
        { name: 'กระทงสายทอง', icon: '✨', color: '#ffd166' },
        { name: 'บัวคริสตัล', icon: '🪷', color: '#70d6ff' },
        { name: 'โคมยี่เป็ง', icon: '🏮', color: '#ff9f43' },
      ],
      gifts: ['กระทงดอกบัว', 'กระทงเทียนทอง', 'โคมลอยชื่อคุณ', 'กระทงสาย 5 ดวง', 'เรือหงส์ทอง', 'กระทงใหญ่'],
      how: ['พิมพ์ "ลอย" / "โคม" ปล่อยกระทงและโคมชื่อคุณ', 'พิมพ์ "อธิษฐาน ..." คำขอพรลอยจากน้ำ', 'กดติดตาม = จุดพลุริมน้ำฉลอง!', 'ส่งของขวัญ = กระทง & โคมพิเศษ + แสงคืนเพ็ญ'],
      chat: ['ขอให้รวยๆ สุขภาพแข็งแรง', 'ลอย', 'โคม', 'อธิษฐาน ขอให้สมหวังทุกประการ', 'กระทงสวยมาก', 'สุขสันต์วันลอยกระทง'],
      crowd: [1300, 1640],
      roam: true, // no team zones: everyone wanders the whole plaza
      // Varied Thai temple fair hand props: krathong, balloon, cotton candy, lantern, goldfish bag, sparkler.
      crowdProp(c, r, s) {
        const [hx, hy] = r.hand;
        const kind = c.kneeling ? 0 : (c.id % 6);
        const col = this.teams[c.id % 4].color;
        if (kind === 0) {
          glow(hx, hy - 4 * s, 18 * s, col, 0.45);
          ctx.fillStyle = '#2d7a47'; ctx.beginPath(); ctx.ellipse(hx, hy + 2 * s, 10 * s, 4.5 * s, 0, 0, 7); ctx.fill();
          ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(hx, hy - 1 * s, 8 * s, 3.5 * s, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#ffe999'; ctx.beginPath(); ctx.arc(hx, hy - 6 * s, 2.5 * s, 0, 7); ctx.fill();
        } else if (kind === 1) {
          // Floating colorful balloon on a string
          const bx = hx + Math.sin(t * 2.4 + c.id) * 6 * s, by = hy - 48 * s;
          ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.6 * s;
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx + 4 * s, hy - 22 * s, bx, by + 13 * s); ctx.stroke();
          ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(bx, by, 11 * s, 13.5 * s, 0, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(bx - 3.5 * s, by - 4 * s, 2.8 * s, 4.5 * s, -0.3, 0, 7); ctx.fill();
        } else if (kind === 2) {
          // Fluffy pastel cotton candy (สายไหม) on a wooden stick
          const cc = ['#ff9ec7', '#8ce9ff', '#ffe28a', '#d4aaff'][c.id % 4];
          ctx.strokeStyle = '#e5cba0'; ctx.lineWidth = 2.6 * s;
          ctx.beginPath(); ctx.moveTo(hx, hy + 2 * s); ctx.lineTo(hx + 2 * s, hy - 16 * s); ctx.stroke();
          ctx.fillStyle = cc;
          ctx.beginPath();
          ctx.arc(hx + 2 * s, hy - 22 * s, 9 * s, 0, 7);
          ctx.arc(hx - 4 * s, hy - 19 * s, 6.5 * s, 0, 7);
          ctx.arc(hx + 8 * s, hy - 19 * s, 6.5 * s, 0, 7);
          ctx.fill();
        } else if (kind === 3) {
          // Handheld glowing paper lantern on a stick
          const lx = hx + 10 * s, ly = hy - 12 * s + Math.sin(t * 4 + c.id) * 2 * s;
          ctx.strokeStyle = '#c9a675'; ctx.lineWidth = 2.2 * s;
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(lx, ly - 10 * s); ctx.stroke();
          glow(lx, ly, 20 * s, '#ffb84d', 0.5);
          ctx.fillStyle = '#ff9f43'; ctx.beginPath(); ctx.ellipse(lx, ly, 7.5 * s, 9.5 * s, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#fff5cc'; ctx.beginPath(); ctx.arc(lx, ly, 3 * s, 0, 7); ctx.fill();
        } else if (kind === 4) {
          // Clear temple-fair goldfish bag (ถุงปลาทอง)
          const by = hy + 10 * s;
          ctx.strokeStyle = 'rgba(210,245,255,0.85)'; ctx.lineWidth = 1.6 * s;
          ctx.fillStyle = 'rgba(120,210,255,0.35)';
          ctx.beginPath(); ctx.moveTo(hx - 3 * s, hy); ctx.lineTo(hx + 3 * s, hy); ctx.lineTo(hx + 9 * s, by + 6 * s); ctx.quadraticCurveTo(hx, by + 11 * s, hx - 9 * s, by + 6 * s); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ff7b29'; ctx.beginPath(); ctx.ellipse(hx + Math.sin(t * 4 + c.id) * 2 * s, by + 3 * s, 4 * s, 2.2 * s, 0, 0, 7); ctx.fill();
        } else {
          // Sparkling golden sparkler stick (ไฟเย็น)
          const sx = hx + 8 * s, sy = hy - 22 * s;
          ctx.strokeStyle = '#bbb'; ctx.lineWidth = 2 * s;
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(sx, sy); ctx.stroke();
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          glow(sx, sy, (14 + Math.sin(t * 25 + c.id) * 5) * s, '#ffe082', 0.85);
          ctx.strokeStyle = '#fff8c4'; ctx.lineWidth = 1.5 * s;
          for (let k = 0; k < 5; k++) {
            const a = t * 8 + c.id + k * 1.25;
            ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a) * 9 * s, sy + Math.sin(a) * 9 * s); ctx.stroke();
          }
          ctx.restore();
        }
      },
      back() {
        sky(['#142456', '#2b4486', '#5d6aa8'], 910);
        stars(700, 0.55);
        // Full moon with a soft halo
        const mx = 800, my = 560;
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(mx, my, 420, '#ffe9a8', 0.38); glow(mx, my, 190, '#fff6d8', 0.62);
        ctx.restore();
        const mg = ctx.createLinearGradient(0, my - 70, 0, my + 70); mg.addColorStop(0, '#fffbe8'); mg.addColorStop(1, '#ffe7a0');
        ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 80, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(214,190,120,0.35)';
        ctx.beginPath(); ctx.arc(mx - 21, my - 14, 12.6, 0, 7); ctx.arc(mx + 17, my + 10, 9, 0, 7); ctx.arc(mx - 3, my + 28, 7, 0, 7); ctx.fill();

        // Floating Yi Peng sky lanterns (ambient + live-spawned from gifts/hype)
        const drawLantern = (lx, ly, sc, col, label) => {
          const sway = Math.sin(t * 2 + lx * 0.03) * 0.08;
          ctx.save(); ctx.translate(lx, ly); ctx.rotate(sway); ctx.scale(sc, sc);
          glow(0, 8, 38, col, 0.35);
          const lg = ctx.createLinearGradient(0, -24, 0, 18);
          lg.addColorStop(0, shade(col, -0.25)); lg.addColorStop(0.65, col); lg.addColorStop(1, '#fff2b2');
          ctx.fillStyle = lg;
          ctx.beginPath(); ctx.moveTo(-14, -22); ctx.quadraticCurveTo(0, -28, 14, -22); ctx.lineTo(10, 16); ctx.lineTo(-10, 16); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#fff8dc'; ctx.beginPath(); ctx.arc(0, 14, 4.5, 0, 7); ctx.fill();
          ctx.restore();
          if (label) text(fitText(label, 16, 120, 600), lx, ly + 26 * sc, 16, '#ffe8a3', { weight: 600, stroke: 'rgba(10,12,30,0.85)', strokeW: 3 });
        };
        const activeLanterns = live.lanterns ? (live.lanterns = live.lanterns.filter((l) => t < l.until)) : [];
        for (let k = 0; k < 14; k++) {
          const speed = 18 + (k % 4) * 6;
          const ly = 875 - ((t * speed + k * 57) % 330);
          const lx = ((k * 137 + Math.sin(t * 0.6 + k) * 28) % (W - 80)) + 40;
          const sc = 0.58 + (k % 3) * 0.16;
          const previewName = !activeLanterns.length && k < 5 && document.getElementById('themes') ? crowd[(k + 6) % crowd.length].name : '';
          drawLantern(lx, ly, sc, this.teams[k % 4].color, previewName);
        }
        for (const l of activeLanterns) {
          const p = (t - l.start) / (l.until - l.start);
          const lx = l.x + Math.sin(t * 1.6 + l.seed) * 22;
          const ly = 910 - p * 360;
          drawLantern(lx, ly, 1.05, l.color, l.name);
        }

        // Far bank: Grand Royal Riverside Temple Complex (Prangs, Ubosot, Golden Chedis, Pavilions & Wall)
        const rnd = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
        const tree = (x, y, h, lights) => {
          ctx.fillStyle = '#192a50'; ctx.fillRect(x - h * 0.04, y - h * 0.45, h * 0.08, h * 0.45);
          for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x + (rnd(i, x) - 0.5) * h * 0.55, y - h * (0.55 + rnd(i, x + 1) * 0.38), h * (0.16 + rnd(i, x + 2) * 0.1), 0, 7); ctx.fill(); }
          for (let i = 0; i < lights; i++) {
            const lx = x + (rnd(i, x + 7) - 0.5) * h * 0.6, ly = y - h * (0.5 + rnd(i, x + 8) * 0.42);
            glow(lx, ly, 9, '#ffe08a', 0.35 + 0.35 * Math.sin(t * 2.6 + i));
            ctx.fillStyle = '#fff3c0'; ctx.fillRect(lx - 1.5, ly - 1.5, 3, 3);
          }
        };
        const lightsLine = (x1, y1, x2, y2, sag, n) => {
          const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2 + sag * 2;
          ctx.strokeStyle = 'rgba(30,20,20,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cx, cy, x2, y2); ctx.stroke();
          for (let i = 1; i < n; i++) {
            const p = i / n, x = (1 - p) ** 2 * x1 + 2 * (1 - p) * p * cx + p * p * x2, y = (1 - p) ** 2 * y1 + 2 * (1 - p) * p * cy + p * p * y2 + 4;
            const col = this.teams[i % 4].color;
            glow(x, y, 14, col, 0.3 + 0.2 * Math.sin(t * 3 + i));
            ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 7); ctx.fill();
          }
        };
        const drawChedi = (cx, cy, h, glowA = 0.26) => {
          glow(cx, cy - h * 0.45, h * 0.85, '#ffcf66', glowA);
          const cg = ctx.createLinearGradient(0, cy - h, 0, cy);
          cg.addColorStop(0, '#fff7cc'); cg.addColorStop(0.45, '#f4bf42'); cg.addColorStop(1, '#9c6010');
          ctx.fillStyle = cg;
          // 3-step lotus pedestal
          ctx.fillRect(cx - h * 0.31, cy - h * 0.11, h * 0.62, h * 0.11);
          ctx.fillRect(cx - h * 0.25, cy - h * 0.19, h * 0.5, h * 0.09);
          ctx.fillRect(cx - h * 0.2, cy - h * 0.25, h * 0.4, h * 0.07);
          // Bell dome (องค์ระฆัง)
          ctx.beginPath(); ctx.ellipse(cx, cy - h * 0.34, h * 0.19, h * 0.16, 0, Math.PI, 0);
          ctx.lineTo(cx + h * 0.19, cy - h * 0.24); ctx.lineTo(cx - h * 0.19, cy - h * 0.24); ctx.fill();
          // Banlang + ringed spire (ปล้องไฉน)
          ctx.fillRect(cx - h * 0.09, cy - h * 0.52, h * 0.18, h * 0.06);
          ctx.beginPath(); ctx.moveTo(cx - h * 0.07, cy - h * 0.52); ctx.lineTo(cx, cy - h); ctx.lineTo(cx + h * 0.07, cy - h * 0.52); ctx.fill();
          ctx.strokeStyle = 'rgba(255,248,210,0.45)'; ctx.lineWidth = 1.5;
          for (let r = 0; r < 5; r++) {
            const ry = cy - h * (0.56 + r * 0.065), rw = h * (0.055 - r * 0.008);
            ctx.beginPath(); ctx.moveTo(cx - rw, ry); ctx.lineTo(cx + rw, ry); ctx.stroke();
          }
        };
        const drawPrang = (px, py, h, glowA = 0.28) => {
          glow(px, py - h * 0.5, h * 0.9, '#ffd77a', glowA);
          const pg2 = ctx.createLinearGradient(0, py - h, 0, py);
          pg2.addColorStop(0, '#fff4d4'); pg2.addColorStop(0.5, '#e8c47a'); pg2.addColorStop(1, '#7a5c3e');
          ctx.fillStyle = pg2;
          // Stepped indented base
          ctx.fillRect(px - h * 0.28, py - h * 0.16, h * 0.56, h * 0.16);
          ctx.fillRect(px - h * 0.22, py - h * 0.28, h * 0.44, h * 0.13);
          // 5 sculpted Wat Arun tiers tapering up
          for (let k = 0; k < 5; k++) {
            const u = k / 5;
            const ty = py - h * (0.3 + u * 0.52);
            const tw = h * (0.18 * (1 - u * 0.62));
            const th = h * 0.115;
            ctx.fillStyle = pg2;
            rr(px - tw, ty - th, tw * 2, th + 3, 5); ctx.fill();
            ctx.strokeStyle = 'rgba(255,235,175,0.55)'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(px - tw - 2, ty - th + 3); ctx.lineTo(px + tw + 2, ty - th + 3); ctx.stroke();
          }
          // Glowing central niche & golden trident spire (นภศูล)
          ctx.fillStyle = 'rgba(255,215,120,0.85)';
          rr(px - h * 0.045, py - h * 0.25, h * 0.09, h * 0.12, 4); ctx.fill();
          ctx.strokeStyle = '#ffe58f'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(px, py - h * 0.82); ctx.lineTo(px, py - h); ctx.stroke();
          glow(px, py - h, 18, '#fff4c2', 0.85);
        };
        const drawRoof = (w, h, yy, col) => {
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.moveTo(-w, yy); ctx.quadraticCurveTo(-w * 0.35, yy - h * 0.45, 0, yy - h);
          ctx.quadraticCurveTo(w * 0.35, yy - h * 0.45, w, yy); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#f0b844'; ctx.lineWidth = 3; ctx.stroke();
          // Golden Naga finials (หางหงส์)
          ctx.beginPath(); ctx.moveTo(w, yy); ctx.quadraticCurveTo(w + 15, yy - 4, w + 12, yy - 19); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-w, yy); ctx.quadraticCurveTo(-w - 15, yy - 4, -w - 12, yy - 19); ctx.stroke();
        };
        const drawSala = (sx, sy, sc) => {
          ctx.save(); ctx.translate(sx, sy); ctx.scale(sc, sc);
          ctx.fillStyle = '#2d2448'; ctx.fillRect(-52, -46, 104, 46);
          ctx.fillStyle = 'rgba(255,205,115,0.85)'; ctx.fillRect(-34, -36, 68, 30);
          glow(0, -22, 42, '#ffbe5c', 0.3);
          ctx.fillStyle = '#e8dcc8';
          for (const px of [-44, -22, 22, 44]) ctx.fillRect(px - 3, -46, 6, 46);
          drawRoof(72, 34, -44, '#6e2c3e'); drawRoof(52, 36, -64, '#88384c');
          ctx.strokeStyle = '#f0b844'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(0, -100); ctx.quadraticCurveTo(4, -112, 11, -110); ctx.stroke();
          ctx.restore();
        };

        // Soft temple uplight beams into the night sky
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const [bx, bw, bh] of [[225, 130, 320], [525, 220, 340], [835, 140, 300]]) {
          const ug = ctx.createLinearGradient(bx, 905, bx, 905 - bh);
          ug.addColorStop(0, 'rgba(255,208,110,0.22)'); ug.addColorStop(1, 'rgba(255,208,110,0)');
          ctx.fillStyle = ug;
          ctx.beginPath(); ctx.moveTo(bx - bw * 0.45, 905); ctx.lineTo(bx - bw, 905 - bh); ctx.lineTo(bx + bw, 905 - bh); ctx.lineTo(bx + bw * 0.45, 905); ctx.closePath(); ctx.fill();
        }
        ctx.restore();

        // Background trees framing the temple complex
        tree(32, 905, 210, 5); tree(355, 905, 155, 4); tree(695, 905, 160, 4); tree(1045, 905, 225, 6);

        // Left: Grand Wat Arun-style Prang + twin subsidiary prangs
        drawPrang(132, 905, 175, 0.18);
        drawPrang(318, 905, 165, 0.18);
        drawPrang(225, 905, 295, 0.32);

        // Right: Grand Golden Chedi + twin flanking chedis
        drawChedi(742, 905, 168, 0.18);
        drawChedi(932, 905, 182, 0.2);
        drawChedi(836, 905, 275, 0.32);

        // Center: Grand Royal Ordination Hall (พระอุโบสถใหญ่) with white pillars & ornate golden gable
        ctx.save(); ctx.translate(525, 905); ctx.scale(1.22, 1.22);
        ctx.fillStyle = '#31264f'; ctx.fillRect(-132, -76, 264, 76);
        // Ivory colonnade pillars + glowing arched temple windows
        for (let i = -4; i <= 4; i++) {
          ctx.fillStyle = '#d9ccb8'; ctx.fillRect(i * 30 - 3, -74, 6, 74);
          if (i < 4) {
            const wx = i * 30 + 15;
            ctx.fillStyle = 'rgba(255,208,115,0.9)';
            ctx.beginPath(); ctx.arc(wx, -48, 7, Math.PI, 0); ctx.lineTo(wx + 7, -20); ctx.lineTo(wx - 7, -20); ctx.closePath(); ctx.fill();
            glow(wx, -36, 24, '#ffbe5c', 0.22);
          }
        }
        // Grand lit front sanctuary doorway
        ctx.fillStyle = '#fff0b8'; rr(-18, -54, 36, 54, 8); ctx.fill();
        ctx.strokeStyle = '#f0b844'; ctx.lineWidth = 3; ctx.stroke();
        glow(0, -30, 52, '#ffd166', 0.4);
        // Three sweeping tiered roofs + golden gable (หน้าบัน) + Chofa
        drawRoof(164, 62, -72, '#682a3b');
        drawRoof(132, 72, -102, '#7e3446');
        drawRoof(94, 70, -138, '#963e52');
        // Golden gable triangle ornament
        ctx.fillStyle = '#e8b343';
        ctx.beginPath(); ctx.moveTo(-42, -72); ctx.lineTo(0, -114); ctx.lineTo(42, -72); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#fff2b2'; ctx.lineWidth = 2; ctx.stroke();
        // Tall Chofa finial at the peak
        ctx.strokeStyle = '#f6c854'; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.moveTo(0, -208); ctx.quadraticCurveTo(6, -228, 18, -224); ctx.stroke();
        ctx.restore();

        // Flanking riverside Thai Sala pavilions on far left & far right
        drawSala(62, 905, 0.95);
        drawSala(1018, 905, 0.95);

        // White-and-gold temple perimeter wall (กำแพงแก้ว) with glowing riverside lanterns
        ctx.fillStyle = '#252d54'; ctx.fillRect(0, 886, W, 20);
        ctx.fillStyle = '#d8ccb8'; ctx.fillRect(0, 884, W, 5);
        for (let x = 22; x < W; x += 48) {
          // Wall pillar + lotus finial + warm lantern
          ctx.fillStyle = '#e6dbc8'; ctx.fillRect(x - 3, 876, 6, 28);
          glow(x, 874, 16, '#ffd166', 0.45 + 0.2 * Math.sin(t * 3 + x));
          ctx.fillStyle = '#fff5cc'; ctx.beginPath(); ctx.arc(x, 874, 3, 0, 7); ctx.fill();
        }
        lightsLine(0, 760, 225, 790, 20, 9);
        lightsLine(225, 790, 525, 760, 22, 11);
        lightsLine(525, 760, 836, 790, 22, 11);
        lightsLine(836, 790, 1080, 750, 18, 9);
        ctx.fillStyle = '#18244a'; ctx.fillRect(0, 900, W, 12);
      },
      ground() {
        // River (y = 905..1275)
        ground('#2d4a8e', '#16306a', 905, 1275);
        ctx.strokeStyle = 'rgba(190,215,255,0.16)';
        for (let k = 0; k < 30; k++) {
          const p = k / 30, y = 915 + p * p * 350, len = 30 + p * 140, x = ((k * 173 + t * (8 + p * 20)) % (W + 200)) - 100;
          ctx.lineWidth = 1 + p * 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
        }
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        // moonlight path from the far bank toward the plaza
        const mp = ctx.createLinearGradient(0, 905, 0, 1275); mp.addColorStop(0, 'rgba(255,235,165,0.55)'); mp.addColorStop(1, 'rgba(255,235,165,0.14)');
        ctx.fillStyle = mp; ctx.beginPath(); ctx.moveTo(755, 905); ctx.lineTo(845, 905); ctx.lineTo(1010, 1275); ctx.lineTo(590, 1275); ctx.fill();
        for (let k = 0; k < 28; k++) {
          const p = ((k * 0.618) % 1), y = 912 + p * 355, w = 20 + p * 110, off = Math.sin(t * 2 + k) * (10 + p * 45);
          ctx.fillStyle = `rgba(255,240,190,${0.35 + 0.4 * Math.abs(Math.sin(t * 2.4 + k * 1.7))})`; ctx.fillRect(800 + off - w / 2, y, w, 2 + p * 3);
        }
        // temple complex (prangs, ubosot, chedis, wall lanterns) reflected in the water
        for (const [rx, rw, rh] of [[62, 40, 62], [225, 76, 115], [525, 160, 105], [836, 72, 110], [1018, 40, 62]]) {
          const rg = ctx.createLinearGradient(0, 912, 0, 912 + rh);
          rg.addColorStop(0, `rgba(255,205,110,${0.22 + 0.06 * Math.sin(t * 2.5 + rx)})`);
          rg.addColorStop(1, 'rgba(255,205,110,0)');
          ctx.fillStyle = rg;
          ctx.fillRect(rx - rw / 2, 912, rw, rh);
        }
        for (let i = -4; i <= 4; i++) { ctx.fillStyle = `rgba(255,195,105,${0.12 + 0.07 * Math.sin(t * 3 + i)})`; ctx.fillRect(525 + i * 32 - 5, 916 + Math.abs(i) * 2, 10, 76); }
        ctx.restore();

        // Rare majestic Emerald-and-Gold Naga (พญานาค) rising in the river and spraying water every ~34s
        const nagaCycle = (t + 2) % 34;
        if (nagaCycle < 9) {
          const vis = nagaCycle < 1.5 ? nagaCycle / 1.5 : nagaCycle > 7.5 ? (9 - nagaCycle) / 1.5 : 1;
          const nx = 260 + (nagaCycle / 9) * 340, ny = 1095;
          const rise = (1 - vis) * 95;
          // Water ripples around Naga
          ctx.save();
          ctx.strokeStyle = `rgba(160,235,255,${0.45 * vis})`; ctx.lineWidth = 2.5;
          for (let r = 0; r < 3; r++) {
            const rp = ((t * 0.9 + r / 3) % 1);
            ctx.beginPath(); ctx.ellipse(nx - 30, ny + 4, 45 + rp * 110, 9 + rp * 18, 0, 0, 7); ctx.stroke();
          }
          // Clip above the waterline so Naga emerges cleanly from the river
          ctx.beginPath(); ctx.rect(0, 900, W, ny + 8 - 900); ctx.clip();
          ctx.save(); ctx.translate(nx, ny + rise);
          // 2 sinuous emerald-gold coils arching behind the head
          for (const [cx2, rx, ry, ph] of [[-125, 38, 34, 0], [-62, 42, 44, 1.2]]) {
            const bob = Math.sin(t * 3.5 + ph) * 6;
            ctx.strokeStyle = '#0d6b4e'; ctx.lineWidth = 20; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.arc(cx2, 10 + bob, rx, Math.PI, 0); ctx.stroke();
            ctx.strokeStyle = '#26b380'; ctx.lineWidth = 12;
            ctx.beginPath(); ctx.arc(cx2, 10 + bob, rx, Math.PI, 0); ctx.stroke();
            // Golden dorsal fin crest along each coil
            ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.5;
            ctx.beginPath(); ctx.arc(cx2, 8 + bob, rx + 9, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
          }
          // Neck + majestic Naga head facing right
          const hBob = Math.sin(t * 3.5 + 2.2) * 5;
          ctx.strokeStyle = '#0d6b4e'; ctx.lineWidth = 22; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-12, 16); ctx.bezierCurveTo(-18, -32, 12, -62 + hBob, 24, -64 + hBob); ctx.stroke();
          ctx.strokeStyle = '#26b380'; ctx.lineWidth = 13;
          ctx.beginPath(); ctx.moveTo(-12, 16); ctx.bezierCurveTo(-18, -32, 12, -62 + hBob, 24, -64 + hBob); ctx.stroke();
          // Golden crown / flame crest (หงอนพญานาค)
          ctx.fillStyle = '#ffd166';
          ctx.beginPath();
          ctx.moveTo(4, -68 + hBob); ctx.lineTo(-10, -96 + hBob); ctx.lineTo(6, -80 + hBob);
          ctx.lineTo(12, -104 + hBob); ctx.lineTo(22, -78 + hBob); ctx.lineTo(30, -88 + hBob); ctx.lineTo(26, -64 + hBob);
          ctx.closePath(); ctx.fill();
          // Naga snout & glowing golden eye
          ctx.fillStyle = '#148562';
          ctx.beginPath(); ctx.ellipse(26, -62 + hBob, 18, 11, -0.15, 0, 7); ctx.fill();
          ctx.fillStyle = '#fff59d'; ctx.beginPath(); ctx.arc(24, -65 + hBob, 3.2, 0, 7); ctx.fill();
          glow(20, -78 + hBob, 45, '#ffd166', 0.45 * vis);
          ctx.restore();
          ctx.restore();

          // Sparkling water fountain spray (พ่นน้ำ) during middle of appearance
          if (nagaCycle > 2.2 && nagaCycle < 6.8) {
            const spVis = nagaCycle < 2.8 ? (nagaCycle - 2.2) / 0.6 : nagaCycle > 6.2 ? (6.8 - nagaCycle) / 0.6 : 1;
            const mx = nx + 42, my = ny + rise - 60 + Math.sin(t * 3.5 + 2.2) * 5;
            ctx.save(); ctx.globalCompositeOperation = 'lighter';
            for (let d = 0; d < 24; d++) {
              const p = ((t * 1.35 + d / 24) % 1);
              const dx = mx + p * 165 + Math.sin(d * 2.1) * 14 * p;
              const dy = my - Math.sin(p * Math.PI) * 95 + p * p * 75;
              const r = 3 + (1 - p) * 4;
              glow(dx, dy, r * 3.2, d % 3 === 0 ? '#ffe999' : '#9eeeff', (1 - p * 0.7) * 0.75 * spVis);
              ctx.fillStyle = `rgba(235,252,255,${(1 - p * 0.6) * spVis})`;
              ctx.beginPath(); ctx.arc(dx, dy, r, 0, 7); ctx.fill();
            }
            // Splash glow where the water arc hits the river
            glow(mx + 165, ny + 8, 42, '#9eeeff', 0.5 * spVis);
            ctx.restore();
          }
        }

        // Stone plaza by the water (y = 1275..1645), viewers walk around here freely
        const pg = ctx.createLinearGradient(0, 1275, 0, 1645);
        pg.addColorStop(0, '#8e7f78'); pg.addColorStop(0.5, '#6f6260'); pg.addColorStop(1, '#4e4448');
        ctx.fillStyle = pg; ctx.fillRect(0, 1275, W, 370);
        ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 2;
        for (let y = 1300, gap = 26; y < 1645; y += gap, gap *= 1.16) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        for (let k = -8; k <= 8; k++) { ctx.beginPath(); ctx.moveTo(540 + k * 70, 1280); ctx.lineTo(540 + k * 70 * 2.6, 1645); ctx.stroke(); }
        // warm light pooled on the stones from candles and lanterns
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(800, 1330, 320, '#ffcf66', 0.1); glow(150, 1520, 220, '#ff9f43', 0.08); glow(930, 1540, 220, '#ff9f43', 0.08);
        ctx.restore();
        // stone edge at the water with candles in small cups
        ctx.fillStyle = '#ab978a'; ctx.fillRect(0, 1270, W, 12); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(0, 1282, W, 6);
        for (let i = 0; i < 10; i++) {
          const x = 54 + i * 108, fl = 1 + Math.sin(t * 13 + i) * 0.15;
          glow(x, 1258, 26, '#ffcf66', 0.55);
          ctx.fillStyle = '#c98a4a'; ctx.fillRect(x - 6, 1262, 12, 8);
          ctx.fillStyle = '#fffbe6'; ctx.beginPath(); ctx.ellipse(x, 1256, 3 * fl, 6 * fl, 0, 0, 7); ctx.fill();
        }
        // Overhead colorful temple-fair triangular bunting flags draping across the upper plaza
        const flagColors = ['#ff595e', '#ffca3a', '#8ac926', '#1982c4', '#ff7eb6', '#ff9f1c'];
        ctx.strokeStyle = 'rgba(255,230,180,0.45)'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(160, 1304); ctx.quadraticCurveTo(W / 2, 1344, W - 160, 1304); ctx.stroke();
        for (let i = 1; i < 16; i++) {
          const p = i / 16;
          const fx = (1 - p) ** 2 * 160 + 2 * (1 - p) * p * (W / 2) + p * p * (W - 160);
          const fy = (1 - p) ** 2 * 1304 + 2 * (1 - p) * p * 1344 + p * p * 1304;
          const sway = Math.sin(t * 3 + i * 0.7) * 2.5;
          ctx.fillStyle = flagColors[i % flagColors.length];
          ctx.beginPath(); ctx.moveTo(fx - 11, fy); ctx.lineTo(fx + 11, fy); ctx.lineTo(fx + sway, fy + 20); ctx.closePath(); ctx.fill();
        }

        // Krathongs come from KrathongArt: 4 design sets mixed, 7 tiers (0 = free … 6 = 299 coins).
        const art = window.KrathongArt;
        const drawKrathong = (kx, ky, sc, set, tier, label) => {
          const y = ky + Math.sin(t * 2.5 + kx * 0.02) * 3;
          if (art) art.draw(ctx, set, tier, kx, y, sc, t);
          if (!label) return;
          const big = tier >= 5;
          const size = big ? Math.round(15 + Math.min(sc, 2.6) * 4) : 15;
          ctx.font = `600 ${size}px ${FONT}`;
          const txt = fitText(label, size, big ? 260 : 120, 600);
          const bw = ctx.measureText(txt).width + 16, bh = size + 9;
          const ly = y + (tier >= 5 ? 24 : 16) * sc;
          rr(kx - bw / 2, ly, bw, bh, bh / 2);
          ctx.fillStyle = big ? 'rgba(255,209,102,0.95)' : 'rgba(6,12,32,0.75)'; ctx.fill();
          text(txt, kx, ly + bh / 2 + 0.5, size, big ? '#1b102c' : '#fff', { weight: 600 });
        };
        // Tier from an older entry that only knew "giant".
        const tierOf = (k) => (k.tier !== undefined ? k.tier : k.giant === 'mega' ? 6 : k.giant ? 5 : 1);

        // Ambient river krathongs (and live-spawned krathongs from viewers/gifts)
        const activeLive = live.krathongs ? (live.krathongs = live.krathongs.filter((k) => t < k.until)) : [];
        // Sample krathongs and wishes with made-up names only on the preview page; the live scene
        // shows only what viewers really sent.
        const preview = !!document.getElementById('themes');
        const baseCount = preview ? (activeLive.length ? 6 : 12) : 0;
        const SETS = ['A', 'B', 'C', 'D'];
        for (let k = 0; k < baseCount; k++) {
          const row = k % 4;
          const ky = 945 + row * 78 + ((k * 29) % 30);
          const sc = 0.55 + ((ky - 940) / 320) * 0.5;
          const kx = ((k * 185 + t * (16 + row * 4)) % (W + 140)) - 70;
          const label = !activeLive.length && k < 10 ? crowd[k % crowd.length].name : '';
          drawKrathong(kx, ky, sc, SETS[(k * 3) % 4], [0, 1, 0, 2, 0, 3, 1, 0, 4, 0, 2, 0][k], label);
        }
        // Each krathong moves from (x, y) by (drift, dy) over its life; further away = smaller.
        const placed = activeLive.map((k) => {
          const p = (t - k.start) / (k.until - k.start);
          const y = k.y + p * (k.dy || 0);
          return { k, x: k.x + p * k.drift, y, sc: (0.6 + ((y - 940) / 320) * 0.5) * (art ? art.TIER_SCALE[tierOf(k)] || 1 : 1) };
        });
        for (const d of placed.sort((a, b) => a.y - b.y)) drawKrathong(d.x, d.y, d.sc, d.k.set || 'A', tierOf(d.k), d.k.name); // nearer (lower) on top

        // Glowing wishes rising gently up from the river surface
        const SAMPLE_WISHES = ['ขอให้รวยๆ ✨', 'สมหวังทุกประการ 🙏', 'สุขภาพแข็งแรง 🌸', 'มีแต่ความสุข 💖', 'ปังๆ ตลอดปี 🌟'];
        const activeWishes = live.wishes ? (live.wishes = live.wishes.filter((w) => t < w.until)) : [];
        const drawWish = (wx, wy, txt, alpha) => {
          ctx.save();
          ctx.globalAlpha = alpha;
          const sTxt = fitText(txt, 20, 280, 600);
          ctx.font = `600 20px ${FONT}`;
          const bw = ctx.measureText(sTxt).width + 24;
          glow(wx, wy, 32, '#ffd166', 0.35 * alpha);
          rr(wx - bw / 2, wy - 16, bw, 32, 16);
          ctx.fillStyle = 'rgba(10,16,42,0.78)'; ctx.fill();
          ctx.strokeStyle = 'rgba(255,216,120,0.65)'; ctx.lineWidth = 1.5; ctx.stroke();
          text(sTxt, wx, wy + 1, 20, '#fff4cc', { weight: 600 });
          ctx.restore();
        };
        if (!activeWishes.length && preview) {
          for (let k = 0; k < 4; k++) {
            const p = ((t * 0.14 + k * 0.25) % 1);
            const wx = 170 + ((k * 240) % 760) + Math.sin(t * 1.4 + k) * 18;
            const wy = 1230 - p * 300;
            const alpha = Math.sin(p * Math.PI) * 0.9;
            drawWish(wx, wy, `${crowd[k].name}: ${SAMPLE_WISHES[k % SAMPLE_WISHES.length]}`, alpha);
          }
        } else {
          for (const w of activeWishes) {
            const p = (t - w.start) / (w.until - w.start);
            const wx = w.x + Math.sin(t * 1.8 + w.seed) * 20;
            const wy = w.y - p * 280;
            const alpha = Math.sin(Math.min(1, Math.max(0, p)) * Math.PI);
            drawWish(wx, wy, w.text, alpha);
          }
        }

        // Golden fireflies dancing over the water
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 18; k++) {
          const fx = ((k * 97 + Math.sin(t * 0.9 + k * 2.1) * 45) % W + W) % W;
          const fy = 930 + ((k * 61 + Math.cos(t * 1.1 + k) * 24) % 330);
          const a = 0.35 + 0.55 * Math.max(0, Math.sin(t * 3.5 + k * 1.7));
          glow(fx, fy, 10, '#ffe484', a);
        }
        ctx.restore();
      },
      // Y-sorted temple fair booths so characters behind a booth are properly occluded,
      // while characters shopping in front of a booth stand cleanly in front of the counter.
      depthItems() {
        const drawBooth = (x, y, w, h, awning1, awning2, title, drawItems) => {
          ctx.fillStyle = 'rgba(0,0,0,0.32)'; rr(x - 4, y + h - 8, w + 8, 16, 8); ctx.fill();
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          glow(x + w / 2, y + h * 0.55, w * 0.85, '#ffbe5c', 0.22);
          ctx.restore();
          ctx.fillStyle = '#2a1b24'; rr(x + 6, y + 26, w - 12, h - 30, 6); ctx.fill();
          ctx.fillStyle = '#5c3a24';
          ctx.fillRect(x + 6, y + 26, 8, h - 26);
          ctx.fillRect(x + w - 14, y + 26, 8, h - 26);
          drawItems(x + 14, y + 36, w - 28, h - 78);
          ctx.fillStyle = '#7c4d2d'; rr(x + 2, y + h - 42, w - 4, 42, 6); ctx.fill();
          ctx.fillStyle = '#a46b3e'; ctx.fillRect(x, y + h - 44, w, 8);
          ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(x + 8, y + h - 24); ctx.lineTo(x + w - 8, y + h - 24); ctx.stroke();
          const stripes = 6, sw = (w + 10) / stripes;
          for (let i = 0; i < stripes; i++) {
            ctx.fillStyle = i % 2 ? awning1 : awning2;
            ctx.beginPath();
            ctx.moveTo(x - 5 + i * sw, y + 28);
            ctx.lineTo(x - 2 + i * sw + sw * 0.1, y + 4);
            ctx.lineTo(x - 2 + (i + 1) * sw - sw * 0.1, y + 4);
            ctx.lineTo(x - 5 + (i + 1) * sw, y + 28);
            ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.arc(x - 5 + (i + 0.5) * sw, y + 28, sw * 0.5, 0, Math.PI); ctx.fill();
          }
          for (let i = 0; i < 4; i++) {
            const bx = x + 20 + i * ((w - 40) / 3);
            glow(bx, y + 34, 14, '#ffe082', 0.55 + 0.2 * Math.sin(t * 4 + i + y));
            ctx.fillStyle = '#fff9d6'; ctx.beginPath(); ctx.arc(bx, y + 34, 3.2, 0, 7); ctx.fill();
          }
          rr(x + 14, y + h - 32, w - 28, 22, 8); ctx.fillStyle = 'rgba(24,12,26,0.86)'; ctx.fill();
          ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.4; ctx.stroke();
          text(title, x + w / 2, y + h - 20.5, 14, '#ffe8a3', { weight: 800 });
        };
        return [
          {
            y: 1432,
            draw: () => drawBooth(10, 1296, 156, 136, '#d94862', '#fff3dc', 'ขายกระทง', (ix, iy, iw) => {
              const cols = ['#ff7eb6', '#ffd166', '#70d6ff', '#ff9f43'];
              for (let r = 0; r < 2; r++) {
                ctx.fillStyle = '#4e3120'; ctx.fillRect(ix, iy + 22 + r * 26, iw, 4);
                for (let k = 0; k < 4; k++) {
                  const kx = ix + 16 + k * 31, ky = iy + 18 + r * 26;
                  ctx.fillStyle = '#2d7a47'; ctx.beginPath(); ctx.ellipse(kx, ky + 3, 10, 4, 0, 0, 7); ctx.fill();
                  ctx.fillStyle = cols[(k + r) % 4]; ctx.beginPath(); ctx.ellipse(kx, ky, 8, 3.5, 0, 0, 7); ctx.fill();
                  ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(kx, ky - 4, 2, 0, 7); ctx.fill();
                }
              }
            }),
          },
          {
            y: 1432,
            draw: () => drawBooth(W - 166, 1296, 156, 136, '#3a86ff', '#fff3dc', 'ปาโป่ง', (ix, iy) => {
              const cols = ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#b388ff', '#ff9f1c'];
              for (let r = 0; r < 3; r++) {
                for (let c2 = 0; c2 < 6; c2++) {
                  const bx = ix + 11 + c2 * 21, by = iy + 12 + r * 17;
                  ctx.fillStyle = cols[(c2 + r * 2) % cols.length];
                  ctx.beginPath(); ctx.ellipse(bx, by, 7.5, 8.5, 0, 0, 7); ctx.fill();
                  ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.arc(bx - 2, by - 3, 2, 0, 7); ctx.fill();
                }
              }
            }),
          },
          {
            y: 1608,
            draw: () => drawBooth(10, 1468, 156, 140, '#e87a24', '#fff3dc', 'ขนมงานวัด', (ix, iy, iw) => {
              const cols = ['#ff8fab', '#72efdd', '#ffd166', '#c77dff', '#ff9f43'];
              for (let k = 0; k < 5; k++) {
                const cx2 = ix + 14 + k * 25;
                ctx.strokeStyle = '#ddd'; ctx.lineWidth = 1.5;
                ctx.beginPath(); ctx.moveTo(cx2, iy + 2); ctx.lineTo(cx2, iy + 14); ctx.stroke();
                ctx.fillStyle = cols[k]; ctx.beginPath(); ctx.ellipse(cx2, iy + 24, 9, 12, 0, 0, 7); ctx.fill();
              }
              rr(ix + 8, iy + 42, iw - 16, 18, 4); ctx.fillStyle = 'rgba(255,215,120,0.35)'; ctx.fill();
            }),
          },
          {
            y: 1608,
            draw: () => drawBooth(W - 166, 1468, 156, 140, '#2a9d8f', '#fff3dc', 'ตักปลา', (ix, iy, iw) => {
              rr(ix + 4, iy + 16, iw - 8, 44, 10); ctx.fillStyle = '#1b6ca8'; ctx.fill();
              ctx.strokeStyle = '#70d6ff'; ctx.lineWidth = 2; ctx.stroke();
              glow(ix + iw / 2, iy + 38, 48, '#70d6ff', 0.25);
              for (let f = 0; f < 5; f++) {
                const fx = ix + 20 + ((f * 24 + Math.sin(t * 2.2 + f * 1.7) * 14) % (iw - 36));
                const fy = iy + 26 + (f % 3) * 11 + Math.cos(t * 2.5 + f) * 3;
                ctx.fillStyle = f % 2 ? '#ff7b29' : '#ffd166';
                ctx.beginPath(); ctx.ellipse(fx, fy, 5.5, 2.8, 0, 0, 7); ctx.fill();
              }
            }),
          },
        ];
      },
    },
  ];

  // ---------- stage formations (K-POP choreography) ----------
  const FORMATIONS = [
    { n: 5, label: '5 คน (4-2-1-3-5)' },
    { n: 7, label: '7 คน (V-Line)' },
    { n: 10, label: '10 คน (2 แถว)' },
    { n: 16, label: '16 คน (5-6-5)' },
  ];
  let stageFormation = 5;
  function getStageSlots(n) {
    let list;
    if (n === 5) {
      // 4  2  1  3  5
      list = [
        { rank: 4, x: 185, y: 928, scale: 0.96 },
        { rank: 2, x: 360, y: 946, scale: 1.05 },
        { rank: 1, x: 540, y: 960, scale: 1.16 },
        { rank: 3, x: 720, y: 946, scale: 1.05 },
        { rank: 5, x: 895, y: 928, scale: 0.96 },
      ];
    } else if (n === 7) {
      // 6  4  2  1  3  5  7
      list = [
        { rank: 6, x: 135, y: 908, scale: 0.88 },
        { rank: 4, x: 270, y: 928, scale: 0.94 },
        { rank: 2, x: 405, y: 948, scale: 1.03 },
        { rank: 1, x: 540, y: 962, scale: 1.14 },
        { rank: 3, x: 675, y: 948, scale: 1.03 },
        { rank: 5, x: 810, y: 928, scale: 0.94 },
        { rank: 7, x: 945, y: 908, scale: 0.88 },
      ];
    } else if (n === 10) {
      // Back row: 9 7 6 8 10 | Front row: 4 2 1 3 5
      list = [
        { rank: 9, x: 245, y: 888, scale: 0.80 },
        { rank: 7, x: 392, y: 894, scale: 0.82 },
        { rank: 6, x: 540, y: 898, scale: 0.84 },
        { rank: 8, x: 688, y: 894, scale: 0.82 },
        { rank: 10, x: 835, y: 888, scale: 0.80 },
        { rank: 4, x: 205, y: 942, scale: 0.92 },
        { rank: 2, x: 372, y: 954, scale: 1.00 },
        { rank: 1, x: 540, y: 964, scale: 1.10 },
        { rank: 3, x: 708, y: 954, scale: 1.00 },
        { rank: 5, x: 875, y: 942, scale: 0.92 },
      ];
    } else {
      // 16 (5 - 6 - 5 staggered): Back 5 (15 13 12 14 16) | Mid 6 (10 8 6 7 9 11) | Front 5 (4 2 1 3 5)
      list = [
        { rank: 15, x: 240, y: 868, scale: 0.72 },
        { rank: 13, x: 390, y: 872, scale: 0.73 },
        { rank: 12, x: 540, y: 874, scale: 0.74 },
        { rank: 14, x: 690, y: 872, scale: 0.73 },
        { rank: 16, x: 840, y: 868, scale: 0.72 },
        { rank: 10, x: 165, y: 908, scale: 0.79 },
        { rank: 8,  x: 315, y: 913, scale: 0.81 },
        { rank: 6,  x: 465, y: 916, scale: 0.83 },
        { rank: 7,  x: 615, y: 916, scale: 0.83 },
        { rank: 9,  x: 765, y: 913, scale: 0.81 },
        { rank: 11, x: 915, y: 908, scale: 0.79 },
        { rank: 4,  x: 210, y: 948, scale: 0.90 },
        { rank: 2,  x: 375, y: 958, scale: 0.98 },
        { rank: 1,  x: 540, y: 968, scale: 1.08 },
        { rank: 3,  x: 705, y: 958, scale: 0.98 },
        { rank: 5,  x: 870, y: 948, scale: 0.90 },
      ];
    }
    return list.sort((a, b) => a.y - b.y);
  }

  // ---------- crowd ----------
  const NAMES = ['มะปราง', 'ต้นข้าว', 'พลอย', 'ภูผา', 'น้ำหวาน', 'แบงค์', 'ฟ้าใส', 'กัปตัน', 'ปลายฟ้า', 'จูน', 'แพรวา', 'เอิร์ธ', 'ส้มโอ', 'นะโม', 'กิ๊ฟ', 'เฟิร์น', 'ไข่มุก', 'ตาล', 'Mint', 'Ploy', 'Nine', 'Beam', 'Fluke', 'Pim', 'Toey', 'Ice', 'มีน', 'บีม', 'ข้าวฟ่าง', 'อิงฟ้า', 'เจเจ', 'มิลิน', 'ปันปัน', 'ซันนี่', 'ยูริ', 'ไนท์'];
  const COLORS = ['#ff6b6b', '#ffd166', '#06d6a0', '#4cc9f0', '#b388ff', '#ff8fab', '#f4a261', '#90be6d'];
  const seg = new Intl.Segmenter('th', { granularity: 'grapheme' });
  const initialOf = (n) => { const g = [...seg.segment(n)].map((s) => s.segment); return /^[เแโใไ]$/.test(g[0]) ? g[1] : g[0].toUpperCase(); };
  const crowd = NAMES.map((name, i) => ({ id: i, name, initial: initialOf(name), color: COLORS[i % COLORS.length], x: rand(60, W - 60), y: rand(1100, 1600), tx: 0, ty: 0, next: 0, moving: false, facing: 1, say: null, cheerUntil: 0, looks: {} }));
  const crowdByName = new Map(crowd.map((c) => [c.name, c]));
  let hearts = [];

  function updateCrowd(dt, theme) {
    const [y0, y1] = theme.crowd;
    for (const c of crowd) {
      const rank = TOP.findIndex(([n]) => n === c.name);
      c.vip = theme.vip && rank >= 0 && rank < theme.vip.length ? rank : -1;
      if (c.vip >= 0) {
        [c.tx, c.ty] = theme.vip[c.vip];
      } else if (theme.id === 'loy-krathong' && c.kneelUntil && c.kneelUntil > t) {
        // Stay seated at the water's edge for 5 seconds while floating a krathong
      } else {
        if (t >= c.next) {
          if (theme.id === 'loy-krathong') {
            const r = Math.random();
            if (r < 0.22) {
              // Walk to water's edge to kneel & release a krathong
              c.tx = rand(195, W - 195); c.ty = 1292; c.goKneel = true; c.next = t + 10;
            } else if (r < 0.48) {
              // Walk to shop right in front of one of the 4 temple fair booths
              const spots = [[90, 1444], [90, 1618], [W - 90, 1444], [W - 90, 1618]];
              const [sx, sy] = spots[Math.floor(rand(0, spots.length))];
              c.goKneel = false; c.tx = sx + rand(-28, 28); c.ty = sy; c.next = t + rand(4, 8);
            } else {
              c.goKneel = false; c.tx = rand(195, W - 195); c.ty = rand(y0, y1); c.next = t + rand(3, 9);
            }
          } else {
            c.goKneel = false;
            c.tx = rand(60, W - 60);
            c.ty = rand(y0, y1); c.next = t + rand(3, 9);
          }
        }
        c.ty = clamp(c.ty, y0, y1);
      }
      const dx = c.tx - c.x, dy = c.ty - c.y, d = Math.hypot(dx, dy);
      const speed = c.vip >= 0 ? 260 : c.goKneel ? 130 : 70;
      if (d > 3) { const m = Math.min(d, speed * dt); c.x += (dx / d) * m; c.y += (dy / d) * m; c.moving = true; if (Math.abs(dx) > 2) c.facing = dx > 0 ? 1 : -1; }
      else {
        c.moving = false;
        if (c.goKneel) { c.goKneel = false; c.kneelUntil = t + 5; c.next = t + 5.2; }
      }
      if (c.vip < 0) c.y = clamp(c.y, y0, y1);
    }
    const pool = shown(theme);
    const any = () => pool[Math.floor(rand(0, pool.length))];
    if (Math.random() < dt * (theme.vipOnly ? 0.6 : 1.2)) { const c = any(); c.say = { text: theme.chat[Math.floor(rand(0, theme.chat.length))], until: t + 3.5 }; }
    if (Math.random() < dt * 0.5) any().cheerUntil = t + 2;
    if (Math.random() < dt * (theme.vipOnly ? 3 : 6)) { const c = any(); hearts.push({ x: c.x, y: c.y - 120, vx: rand(-30, 30), vy: rand(-170, -110), life: 2, c: ['#ff4d8d', '#ff7aa8', '#ffb3c7'][Math.floor(rand(0, 3))] }); }
    hearts = hearts.filter((h) => { h.life -= dt; h.x += h.vx * dt; h.y += h.vy * dt; return h.life > 0; });
  }
  // Themes with vipOnly show just the Top 5; in kpop, donors on stage leave the floor to the rest of the fans.
  const shown = (theme) => {
    if (theme.vipOnly) return crowd.filter((c) => c.vip >= 0);
    if (theme.id === 'kpop') {
      const onStage = new Set(TOP.slice(0, stageFormation).map(([n]) => n));
      return crowd.filter((c) => !onStage.has(c.name));
    }
    return crowd;
  };
  function drawCrowd(theme) {
    const [y0, y1] = theme.crowd;
    const items = shown(theme).map((c) => ({ y: c.y, c }));
    if (theme.depthItems) for (const it of theme.depthItems()) items.push(it);
    items.sort((a, b) => a.y - b.y);
    for (const item of items) {
      if (item.draw) { item.draw(); continue; }
      const c = item.c;
      const onStage = c.vip >= 0 && !c.moving;
      const s = c.vip >= 0 ? theme.vipScale || 1.05 : 0.85 + clamp((c.y - y0) / (y1 - y0), 0, 1) * 0.3;
      const cheer = c.cheerUntil > t || (onStage && Math.floor(t * 2 + c.vip) % 3 === 0);
      if (onStage) {
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        glow(c.x, c.y - 60, 90, c.vip === 0 ? '#ffd166' : '#ffffff', 0.35);
        ctx.restore();
      }
      const kneeling = c.kneelUntil && c.kneelUntil > t && !c.moving;
      c.kneeling = kneeling;
      const j = !kneeling && cheer ? Math.abs(Math.sin(t * 9 + c.id)) * 14 * s : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(c.x, c.y, (kneeling ? 24 : 20) * s, 7 * s, 0, 0, 7); ctx.fill();
      if (!c.looks[charStyle]) c.looks[charStyle] = Characters.makeLook(charStyle, 1000 + c.id * 7919);
      let r;
      if (kneeling) {
        ctx.save(); ctx.translate(c.x, c.y + 8 * s); ctx.scale(1, 0.78);
        const r0 = Characters.draw(ctx, charStyle, c.looks[charStyle], 0, 0, s * STYLE_SCALE[charStyle], { pose: 'hold', t: t + c.id, facing: c.facing });
        ctx.restore();
        r = { top: c.y + 8 * s + r0.top * 0.78, hand: [c.x + r0.hand[0], c.y + 8 * s + r0.hand[1] * 0.78] };
        emoji('🙏', c.x + 24 * s, r.top + 8 * s, 22 * s);
      } else {
        r = Characters.draw(ctx, charStyle, c.looks[charStyle], c.x, c.y - j, s * STYLE_SCALE[charStyle], { pose: cheer ? 'cheer' : c.moving ? 'walk' : 'idle', t: t + c.id, facing: c.facing });
      }
      if (theme.crowdProp) theme.crowdProp(c, r, s);
      c.top = r.top - 26 * s;
      ctx.save(); ctx.translate(c.x, c.top); ctx.scale(s, s);
      ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke();
      text(c.initial, 0, 2, 24, '#fff', { weight: 800 });
      ctx.restore();
      if (onStage) {
        // Rank tag instead of the plain name: gold for #1.
        const label = `#${c.vip + 1} ${c.name}`, fs = Math.round(20 * Math.max(1, s * 0.85));
        ctx.font = `800 ${fs}px ${FONT}`;
        const w = ctx.measureText(label).width + 24;
        rr(c.x - w / 2, c.y + 6, w, fs + 10, (fs + 10) / 2); ctx.fillStyle = c.vip === 0 ? '#ffd166' : 'rgba(255,255,255,0.92)'; ctx.fill();
        text(label, c.x, c.y + 11 + fs / 2, fs, '#2a1838', { weight: 800 });
        if (c.vip === 0) emoji('👑', c.x, c.top - 34 * s, 30 * s);
      } else {
        text(c.name, c.x, c.y + 16 * s, 19 * s, '#fff', { weight: 400, stroke: 'rgba(20,10,30,0.85)', strokeW: 4 });
      }
    }
    for (const h of hearts) heart(h.x, h.y, 28, h.c, clamp(h.life / 0.8, 0, 1));
    for (const c of crowd) {
      if (!c.say || c.say.until < t) continue;
      const str = fitText(c.say.text, 22, 260, 400);
      ctx.font = `400 22px ${FONT}`;
      const bw = ctx.measureText(str).width + 26, bx = clamp(c.x - bw / 2, 6, W - bw - 6), by = c.top - 74;
      ctx.globalAlpha = clamp((c.say.until - t) / 0.4, 0, 1);
      rr(bx, by, bw, 40, 16); ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(c.x - 8, by + 40); ctx.lineTo(c.x + 8, by + 40); ctx.lineTo(c.x, by + 50); ctx.fill();
      text(str, bx + bw / 2, by + 21, 22, '#2a1838', { weight: 400 });
      ctx.globalAlpha = 1;
    }
  }

  // ---------- HUD ----------
  const titleCache = new Map();
  function drawTitle(theme, y = 92, max = 86) {
    const key = `${theme.id}:${y}:${max}`;
    let c = titleCache.get(key);
    if (!c) {
      c = document.createElement('canvas'); c.width = W; c.height = 180;
      const main = ctx; ctx = c.getContext('2d');
      ctx.shadowColor = theme.titleColors[1]; ctx.shadowBlur = 28;
      const g = ctx.createLinearGradient(0, 50, 0, 130);
      g.addColorStop(0, theme.titleColors[0]); g.addColorStop(1, theme.titleColors[1]);
      const size = Math.min(max, Math.floor(max * 980 / Math.max(980, (ctx.font = `800 ${max}px ${FONT}`, ctx.measureText(theme.title).width))));
      text(theme.title, W / 2, y, size, g, { weight: 800, stroke: theme.titleStroke, strokeW: 10 });
      ctx = main;
      titleCache.set(key, c);
    }
    ctx.drawImage(c, 0, 0);
  }
  // [name, coins, lookSeed?] — sample data in the preview, replaced by the live Top list in the scene.
  let TOP = [
    ['มะปราง', 320], ['Beam', 214], ['ต้นข้าว', 130], ['ฟ้าใส', 75], ['Ice', 41],
    ['พลอย', 38], ['Mint', 34], ['ภูผา', 30], ['แพรวา', 27], ['Nine', 24],
    ['น้ำหวาน', 21], ['จูน', 19], ['กัปตัน', 16], ['Fluke', 14], ['ไข่มุก', 12], ['Pim', 10],
  ];
  // ---------- podium top section (center battle) ----------
  const PODIUM_COLORS = ['#ff5fb7', '#43f0c8', '#a77bff', '#ffc93d', '#4cc9f0', '#ff8a5b', '#7bd88f'];
  const PODIUM_HOW = [['🎁', '1 เหรียญ = 10 แต้ม'], ['❤️', 'หัวใจ 100 ครั้ง = 1 แต้ม'], ['🎤', 'ติด Top ขึ้นเวที · ที่ 1 = เซ็นเตอร์'], ['🔦', 'พิมพ์ 1–4 เลือกสีแท่งไฟ']];
  const colorOf = (name) => { let h = 0; for (const ch of name) h = (h * 31 + ch.codePointAt(0)) >>> 0; return PODIUM_COLORS[h % PODIUM_COLORS.length]; };
  const firstLetter = (n) => { const g = [...seg.segment(n)].map((x) => x.segment); return ((/^[เแโใไ]$/.test(g[0]) ? g[1] : g[0]) || '?').toUpperCase(); };
  function avatarBadge(x, y, r, name, ring, avatar) {
    const img = avatarImage(avatar);
    ctx.fillStyle = name ? colorOf(name) : 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    if (img) circleImage(ctx, img, x, y, r);
    else text(name ? firstLetter(name) : '?', x, y + r * 0.06, r * 1.05, name ? '#fff' : 'rgba(255,255,255,0.45)', { weight: 800, stroke: 'rgba(0,0,0,0.25)', strokeW: 3 });
    ctx.lineWidth = Math.max(3, r / 7); ctx.strokeStyle = ring; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  }
  function drawPodiumHUD(theme) {
    drawTitle(theme, 70, 74);
    const label = live.phaseLabel ?? theme.phase;
    rr(W / 2 - 200, 122, 400, 48, 24); ctx.fillStyle = live.hot ? '#d62857' : 'rgba(20,12,40,0.85)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = live.hot ? '#ffd166' : 'rgba(255,209,102,0.6)'; ctx.stroke();
    text(fitText(label, 26, 380), W / 2, 147, 26, '#fff');
    // Podium 2 · 1 · 3; an empty step waits for someone to claim it.
    const base = 470;
    for (const [idx, x, ph] of [[1, 300, 120], [0, 540, 160], [2, 780, 95]]) {
      const p = TOP[idx], w = 210;
      const g = ctx.createLinearGradient(0, base - ph, 0, base);
      g.addColorStop(0, hexA(idx === 0 ? '#ffd166' : idx === 1 ? '#d9e2ff' : '#ffb38a', p ? 0.9 : 0.35)); g.addColorStop(1, 'rgba(40,20,70,0.9)');
      rr(x - w / 2, base - ph, w, ph, 14); ctx.fillStyle = g; ctx.fill();
      text(String(idx + 1), x, base - ph / 2 + 10, 64, 'rgba(26,12,46,0.55)', { weight: 800 });
      const ay = base - ph - 62, ar = idx === 0 ? 46 : 38;
      if (idx === 0 && p) { glow(x, ay, 110, '#ffd166', 0.35); emoji('👑', x, ay - ar - 14, 44); }
      avatarBadge(x, ay, ar, p && p[0], idx === 0 ? '#ffd166' : '#fff', p && p[3]);
      text(fitText(p ? p[0] : 'ว่าง', 26, w - 20, 800), x, base - ph + 22, 26, '#1a0f2e', { weight: 800 });
      text(p ? `${fmt(p[1])} แต้ม` : 'ส่งของขวัญเลย!', x, base - ph + 52, 20, '#1a0f2e', { weight: 600 });
      if (idx === 0 && p) text('CENTER', x, ay + ar + 2, 16, '#1a0f2e', { weight: 800 });
    }
    // #4 and #5 at the sides, with how far they are from the one above
    [[3, 70], [4, W - 70]].forEach(([idx, x]) => {
      const p = TOP[idx];
      text(`#${idx + 1}`, x, 284, 20, '#d8d0f0', { weight: 800 });
      avatarBadge(x, 330, 28, p && p[0], '#fff', p && p[3]);
      text(fitText(p ? p[0] : 'ว่าง', 20, 130), x, 378, 20, p ? '#fff' : 'rgba(255,255,255,0.45)', { weight: 600 });
      if (!p) return;
      text(fmt(p[1]), x, 404, 18, '#ffd166', { weight: 600 });
      text(`อีก ${fmt(TOP[idx - 1][1] - p[1] + 1)} แซง`, x, 428, 16, '#ff8fb3', { weight: 600 });
    });
    // how to play: one row of 4 chips
    const cw = (W - 60 - 24) / 4;
    PODIUM_HOW.forEach(([ic, str], i) => {
      const x = 30 + i * (cw + 8);
      rr(x, 492, cw, 40, 20); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
      emoji(ic, x + 22, 512, 22);
      ctx.font = `400 18px ${FONT}`;
      const size = Math.min(18, Math.floor(18 * (cw - 46) / ctx.measureText(str).width));
      text(str, x + 38, 513, size, '#ece6ff', { align: 'left', weight: 400 });
    });
  }

  function drawHUD(theme) {
    if (theme.mode === 'center') { drawPodiumHUD(theme); return; }
    drawTitle(theme);
    const remain = 300 - (t % 300);
    const label = live.phaseLabel ?? `${theme.phase} ${Math.floor(remain / 60)}:${String(Math.floor(remain % 60)).padStart(2, '0')}`;
    rr(W / 2 - 250, 148, 500, 58, 29); ctx.fillStyle = live.hot ? '#d62857' : 'rgba(20,12,40,0.85)'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = live.hot ? '#ffd166' : 'rgba(255,209,102,0.6)'; ctx.stroke();
    text(fitText(label, 30, 480), W / 2, 178, 30, '#fff');

    const y = 224;
    // Themes with hideTeams skip the score cards; the panels below move up into that space.
    const py = theme.hideTeams ? 224 : 334;
    if (theme.hideTeams) {
      // no team score row
    } else if (theme.mode === 'tug') {
      const [a, b] = theme.teams;
      rr(20, y, W - 40, 92, 16); ctx.fillStyle = 'rgba(20,12,40,0.85)'; ctx.fill();
      const bx = 40, bw = W - 80, split = bx + bw * sim.tug;
      rr(bx, y + 50, bw, 28, 14); ctx.fillStyle = b.color; ctx.fill();
      ctx.save(); rr(bx, y + 50, bw, 28, 14); ctx.clip(); ctx.fillStyle = a.color; ctx.fillRect(bx, y + 50, split - bx, 28); ctx.restore();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(split, y + 64, 18, 0, 7); ctx.fill();
      emoji('🥊', split, y + 64, 26);
      text(`${a.name} ${Math.round(sim.tug * 100)}%`, 44, y + 26, 26, '#ff8a80', { align: 'left', weight: 800 });
      text(`${Math.round((1 - sim.tug) * 100)}% ${b.name}`, W - 44, y + 26, 26, '#82b1ff', { align: 'right', weight: 800 });
    } else if (theme.mode === 'coop') {
      const isLoy = theme.id === 'loy-krathong';
      rr(20, y, W - 40, 92, 16); ctx.fillStyle = 'rgba(20,12,40,0.85)'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = isLoy ? 'rgba(255,209,102,0.75)' : 'rgba(242,194,139,0.7)'; ctx.stroke();
      text(isLoy ? `คืนเพ็ญเลเวล ${sim.level}` : `ร้านเลเวล ${sim.level}`, 44, y + 30, 30, isLoy ? '#ffd166' : '#f2c28b', { align: 'left', weight: 800 });
      text(isLoy ? `สว่างไสว ${Math.round(sim.decor * 100)}% · ลอยไปแล้ว ${fmt(sim.sold)} ดวง` : `ตกแต่งแล้ว ${Math.round(sim.decor * 100)}% · ขายไปแล้ว ${fmt(sim.sold)} แก้ว`, W - 44, y + 30, 22, '#fff', { align: 'right', weight: 400 });
      rr(44, y + 56, W - 88, 20, 10); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
      rr(44, y + 56, Math.max(20, (W - 88) * sim.decor), 20, 10); ctx.fillStyle = isLoy ? '#ffd166' : '#f2c28b'; ctx.fill();
    } else {
      const n = theme.teams.length, cw = (W - 40 - (n - 1) * 12) / n;
      const vals = theme.mode === 'race' ? sim.prog.map((p) => p * (theme.unit === 'กม.' ? 384 : 1000)) : sim.scores;
      const max = Math.max(1, ...vals), lead = vals.indexOf(Math.max(...vals));
      theme.teams.forEach((tm, i) => {
        const x = 20 + i * (cw + 12);
        rr(x, y, cw, 92, 16); ctx.fillStyle = 'rgba(20,12,40,0.82)'; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = i === lead ? '#ffd166' : hexA(tm.color, 0.6); ctx.stroke();
        emoji(tm.icon, x + 28, y + 30, 28);
        text(fitText(`${i + 1} ${tm.name}`, 21, cw - 60), x + 50, y + 30, 21, '#fff', { align: 'left' });
        if (i === lead) emoji('👑', x + cw - 22, y + 4, 26);
        text(theme.mode === 'race' ? `${fmt(vals[i])} ${theme.unit}` : fmt(vals[i]), x + cw / 2, y + 62, 28, tm.color, { weight: 800, stroke: 'rgba(0,0,0,0.35)', strokeW: 3 });
        rr(x + 14, y + 80, cw - 28, 6, 3); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
        rr(x + 14, y + 80, (cw - 28) * (vals[i] / max), 6, 3); ctx.fillStyle = tm.color; ctx.fill();
      });
    }
    if (theme.hideTop) {
      rr(20, py, W - 40, 144, 18); ctx.fillStyle = 'rgba(20,12,40,0.72)'; ctx.fill();
      text('วิธีเล่น', 44, py + 28, 24, '#ffd166', { align: 'left' });
      theme.how.forEach((h, k) => {
        const col = k % 2, row = Math.floor(k / 2);
        text(fitText(`• ${h}`, 21, 480, 400), 44 + col * 510, py + 68 + row * 38, 21, '#ece6ff', { align: 'left', weight: 400 });
      });
    } else {
      rr(20, py, 500, 214, 18); ctx.fillStyle = 'rgba(20,12,40,0.78)'; ctx.fill();
      text(theme.mode === 'coop' ? 'Top 5 ลูกค้าประจำ' : (theme.vip || theme.id === 'kpop') ? `Top ${theme.id === 'kpop' ? stageFormation : 5} · ได้ขึ้นเวทีคอนเสิร์ต` : `Top 5 ผู้สนับสนุน · ${live.topLabel || 'รอบนี้'}`, 40, py + 28, 24, '#ffd166', { align: 'left' });
      if (!TOP.length) text('ยังไม่มีคนส่งของขวัญ', 270, py + 114, 22, 'rgba(255,255,255,0.5)', { weight: 400 });
      const center = theme.mode === 'center';
      TOP.slice(0, 5).forEach(([name, coins], k) => {
        const yy = py + 66 + k * 33;
        text(`${k + 1}.`, 44, yy, 22, k === 0 ? '#ffd166' : '#d8d0f0', { align: 'left' });
        text(fitText(name, 22, center ? 170 : 300, 400), 78, yy, 22, '#fff', { align: 'left', weight: 400 });
        if (center) {
          // How many more points to overtake the one above: the reason to send one more gift.
          if (k > 0) text(`อีก ${fmt(TOP[k - 1][1] - coins + 1)} แซง`, 352, yy, 18, '#ff8fb3', { align: 'right', weight: 600 });
          text(fmt(coins), 456, yy, 22, '#ffd166', { align: 'right' });
          text('แต้ม', 464, yy, 16, '#c9bde8', { align: 'left', weight: 400 });
        } else {
          text(fmt(coins), 476, yy, 22, '#ffd166', { align: 'right' });
          coin(492, yy, 9);
        }
      });
      rr(540, py, 520, 214, 18); ctx.fillStyle = 'rgba(20,12,40,0.78)'; ctx.fill();
      text('วิธีเล่น', 560, py + 28, 24, '#ffd166', { align: 'left' });
      theme.how.forEach((h, k) => text(fitText(`• ${h}`, 21, 480, 400), 560, py + 68 + k * 36, 21, '#ece6ff', { align: 'left', weight: 400 }));
    }
  }
  // Bottom bar (design 3 "gauge + glass cards"): round hype gauge on the left, the 6 gift tiers
  // as 2 rows of cards with an icon each. Icons per theme; colors rise with the tier.
  const TIER_COLORS = ['#9fb4ff', '#6ee7d8', '#c4a1ff', '#ff7ac6', '#ffb84d', '#ffd166'];
  const GIFT_ICONS = {
    'night-market': ['🛍️', '📢', '💡', '🎤', '👑', '🎆'],
    sports: ['🥁', '🪧', '🎆', '🥇', '🎺', '🎇'],
    train: ['🎁', '📯', '💡', '🚂', '🚄', '🎆'],
    molam: ['🌸', '🎵', '💡', '💃', '🎤', '🎆'],
    chef: ['🥕', '🔥', '🍽️', '😋', '👨‍🍳', '🎆'],
    himmaphan: ['🌺', '✨', '💫', '🐉', '🌟', '🌌'],
    boat: ['🥁', '💪', '💦', '🚣', '🚤', '🎆'],
    rocket: ['⛽', '🚀', '💥', '👨‍🚀', '🌀', '🌟'],
    muay: ['👏', '👊', '🦵', '🥊', '💥', '🏆'],
    farm: ['💧', '🌱', '🐦', '🚜', '🌧️', '🧺'],
    cafe: ['☕', '🍰', '🎷', '🪟', '🏠', '💡'],
    kpop: ['✨', '🪧', '📣', '🎥', '⚡', '🎆'],
    'loy-krathong': ['🪷', '🕯️', '🏮', '✨', '👑', '🪷'],
  };
  const DEFAULT_ICONS = ['💝', '🎈', '🔥', '⭐', '👑', '🎆'];
  const TIPS = {
    center: 'ส่งของขวัญเก็บแต้ม · ติด Top ได้ขึ้นเวที ที่ 1 ได้เป็นเซ็นเตอร์',
    coop: 'ส่งของขวัญเพื่อแต่งร้าน · พิมพ์ "สั่ง" ขอเมนู',
    tug: 'ส่งของขวัญเพื่อดันแถบ · พิมพ์ 1 หรือ 2 เลือกมุม',
    zones: 'ส่งของขวัญเพื่อเชียร์ · พิมพ์ 1–4 เลือกฝั่ง',
  };
  function drawBottom(theme) {
    const g = ctx.createLinearGradient(0, 1625, 0, H);
    g.addColorStop(0, 'rgba(12,8,24,0)'); g.addColorStop(0.15, '#120c22'); g.addColorStop(1, '#0a0716');
    ctx.fillStyle = g; ctx.fillRect(0, 1625, W, H - 1625);

    // round hype gauge
    const p = Math.min(1, sim.hype / sim.hypeGoal);
    const gx = 120, gy = 1745, r = 82;
    ctx.lineWidth = 16; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath(); ctx.arc(gx, gy, r, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
    const gg = ctx.createLinearGradient(gx - r, 0, gx + r, 0);
    gg.addColorStop(0, '#ff5fb7'); gg.addColorStop(1, '#ffd166');
    ctx.strokeStyle = gg;
    ctx.beginPath(); ctx.arc(gx, gy, r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * Math.max(0.01, p))); ctx.stroke();
    ctx.lineCap = 'butt';
    heart(gx, gy - 18, 34, '#ff4d8d');
    text(`${Math.round(p * 100)}%`, gx, gy + 18, 34, '#fff', { weight: 800 });
    text(fitText(theme.hype, 20, 210), gx, gy + 70, 20, '#ff8fb3');

    // 2 × 3 glass cards
    const icons = GIFT_ICONS[theme.id] || DEFAULT_ICONS;
    const cx0 = 240, cols = 3, gap = 12, cw = (W - cx0 - 20 - gap * (cols - 1)) / cols, ch = 100;
    theme.gifts.forEach((label, i) => {
      const col = i % cols, row = Math.floor(i / cols);
      const x = cx0 + col * (cw + gap), y = 1643 + row * (ch + gap);
      const color = TIER_COLORS[i] || '#ffd166';
      rr(x, y, cw, ch, 18);
      ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill();
      const bg = ctx.createLinearGradient(x, y, x + cw, y + ch);
      bg.addColorStop(0, hexA(color, 0.9)); bg.addColorStop(1, 'rgba(255,255,255,0.15)');
      ctx.lineWidth = 2; ctx.strokeStyle = bg; ctx.stroke();
      glow(x + 46, y + ch / 2, 50, color, 0.35);
      emoji(icons[i] || '🎁', x + 46, y + ch / 2, 50);
      coin(x + 98, y + 32, 12);
      text(String(TIERS[i]), x + 116, y + 33, 30, '#ffd166', { align: 'left', weight: 800 });
      text(fitText(label, 22, cw - 100), x + 88, y + 72, 22, '#fff', { align: 'left' });
    });
    text(theme.tip || TIPS[theme.mode] || TIPS.zones, W / 2, 1898, 22, 'rgba(236,230,255,0.75)', { weight: 400 });
  }

  // ---------- selection + loop ----------
  const STYLE_NAMES = { A: 'ชิบิการ์ตูน', C: 'สติกเกอร์โมจิ', D: 'สัตว์มาสคอต', E: 'คนสไตล์เคป็อบ', F: 'ชุดไทยลอยกระทง' };
  let theme = THEMES[0];
  function readHash() {
    const [id, st, fm] = location.hash.slice(1).split('/');
    theme = THEMES.find((x) => x.id === id) || theme;
    if (STYLE_NAMES[st]) charStyle = st;
    if (FORMATIONS.some((f) => f.n === Number(fm))) stageFormation = Number(fm);
  }
  function writeHash() {
    history.replaceState(null, '', theme.id === 'kpop' ? `#${theme.id}/${charStyle}/${stageFormation}` : `#${theme.id}/${charStyle}`);
  }
  function renderPickers() {
    const tBox = document.getElementById('themes'); tBox.innerHTML = '';
    THEMES.forEach((th, i) => {
      const b = document.createElement('button');
      b.className = 'opt'; b.setAttribute('aria-pressed', th === theme);
      b.innerHTML = `<b>${i + 1}. ${th.title}</b><small>${th.desc}</small>`;
      b.onclick = () => { theme = th; sim.scores = [0, 0, 0, 0]; sim.prog = [0, 0, 0, 0]; writeHash(); renderPickers(); };
      tBox.append(b);
    });
    const sBox = document.getElementById('styles'); sBox.innerHTML = '';
    for (const [k, name] of Object.entries(STYLE_NAMES)) {
      const b = document.createElement('button');
      b.className = 'opt'; b.setAttribute('aria-pressed', k === charStyle);
      b.innerHTML = `<b>${k} · ${name}</b>`;
      b.onclick = () => { charStyle = k; writeHash(); renderPickers(); };
      sBox.append(b);
    }
    const fWrap = document.getElementById('formWrap');
    const fBox = document.getElementById('formations');
    if (fWrap && fBox) {
      fWrap.style.display = theme.id === 'kpop' ? '' : 'none';
      fBox.innerHTML = '';
      for (const f of FORMATIONS) {
        const b = document.createElement('button');
        b.className = 'opt'; b.setAttribute('aria-pressed', f.n === stageFormation);
        b.innerHTML = `<b>${f.label}</b>`;
        b.onclick = () => { stageFormation = f.n; writeHash(); renderPickers(); };
        fBox.append(b);
      }
    }
  }

  let last = performance.now();
  function frame(now) {
    if (now - last < 1000 / 30 - 2) { requestAnimationFrame(frame); return; }
    const dt = Math.min(0.07, (now - last) / 1000);
    last = now; t += dt;
    stepSim(dt, theme);
    // Preview only: show a fancam every 20 s so it can be seen without the server.
    if (theme.id === 'kpop' && t % 20 < dt && TOP[3]) {
      const c = crowdByName.get(TOP[3][0]);
      live.fancam = { name: TOP[3][0], seed: c ? 1000 + c.id * 7919 : 77, until: t + 8, dur: 8 };
    }
    updateCrowd(dt, theme);
    ctx.clearRect(0, 0, W, H);
    theme.back();
    theme.ground();
    drawCrowd(theme);
    drawBottom(theme);
    drawHUD(theme);
    requestAnimationFrame(frame);
  }

  // The live scene (scene.js) reuses the theme drawings and HUD through this object.
  window.ThemeKit = {
    THEMES, FORMATIONS, sim, live, drawHUD, drawBottom, avatarImage, circleImage,
    setTime(v) { t = v; },
    setStyle(s) { charStyle = s; },
    setFormation(n) { stageFormation = n; },
    setTop(list) { TOP = list; },
  };

  // Preview page only: it has the theme pickers; the live scene does not.
  if (document.getElementById('themes')) {
    readHash();
    renderPickers();
    window.addEventListener('hashchange', () => { readHash(); renderPickers(); });
    Promise.race([document.fonts.load(`800 40px Kanit`), new Promise((r) => setTimeout(r, 2500))]).finally(() => requestAnimationFrame(frame));
  }
})();
