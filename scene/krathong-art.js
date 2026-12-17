// Krathong drawings shared by the live scene (Loy Krathong theme) and scene/krathong-ui.html.
// 4 sets (A lotus tiers, B materials, C Himmaphan animals, D neon light), 7 tiers each:
// 0 = free (typed "ลอย"), 1..6 = gifts of 1 · 5 · 10 · 30 · 100 · 299 coins.
// Each drawing is centred on (0, 0) at the waterline, about 60 px wide at tier 0 and scale 1.
window.KrathongArt = (() => {
  const FONT = 'Kanit, Tahoma, sans-serif';
  let ctx, t = 0;
  const TAU = Math.PI * 2;
  const glow = (x, y, r, col, a = 0.6) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, hexA(col, a)); g.addColorStop(1, hexA(col, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  };
  function hexA(h, a) {
    const n = parseInt(h.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  }
  const ell = (x, y, rx, ry, rot, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fill(); };
  function candle(x, y, s = 1, seed = 0) {
    ctx.fillStyle = '#fff5d6'; ctx.fillRect(x - 2 * s, y - 10 * s, 4 * s, 10 * s);
    const fl = 1 + Math.sin(t * 14 + seed * 3.1) * 0.18;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y - 13 * s, 15 * s * fl, '#ffcf66', 0.8); ctx.restore();
    ell(x, y - 13 * s, 2.6 * s * fl, 4.6 * s * fl, 0, '#fffbe6');
  }
  function lotus(x, y, n, rx, ry, spread, cols, tilt = 0.2) {
    for (let i = 0; i < n; i++) {
      const k = i - (n - 1) / 2;
      ell(x + k * spread, y, rx, ry, k * tilt, cols[i % cols.length]);
    }
  }
  function ripple(x, y, rx, col = 'rgba(200,230,255,0.25)') {
    ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.22, 0, 0, TAU); ctx.stroke();
  }
  function sparkle(x, y, r, col) {
    ctx.fillStyle = col; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8, rr = i % 2 ? r * 0.3 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.fill();
  }
  function lantern(x, y, s, col) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y, 30 * s, col, 0.4); ctx.restore();
    const g = ctx.createLinearGradient(0, y - 18 * s, 0, y + 14 * s);
    g.addColorStop(0, '#c0582a'); g.addColorStop(0.6, col); g.addColorStop(1, '#fff2b2');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(x - 11 * s, y - 16 * s); ctx.quadraticCurveTo(x, y - 21 * s, x + 11 * s, y - 16 * s);
    ctx.lineTo(x + 8 * s, y + 12 * s); ctx.lineTo(x - 8 * s, y + 12 * s); ctx.closePath(); ctx.fill();
    ell(x, y + 10 * s, 3.5 * s, 3.5 * s, 0, '#fff8dc');
  }
  // Banana-leaf base with pointed folds (บายศรี) around the rim.
  function leafBase(x, y, rx, col = '#2f7d4a', dark = '#1d5733', points = 9) {
    for (let i = 0; i < points; i++) {
      const k = i - (points - 1) / 2;
      ctx.fillStyle = i % 2 ? dark : col;
      ctx.beginPath(); ctx.moveTo(x + k * (rx / points) * 2 - 6, y); ctx.lineTo(x + k * (rx / points) * 2, y - 12 - (1 - Math.abs(k) / points) * 6); ctx.lineTo(x + k * (rx / points) * 2 + 6, y); ctx.fill();
    }
    ell(x, y + 2, rx, rx * 0.3, 0, col);
  }
  function swan(x, y, s, body = '#d99a1e', neck = '#ffd166', flip = false) {
    ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -s : s, s);
    ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(-48, 0); ctx.quadraticCurveTo(0, 20, 48, 0); ctx.lineTo(38, -10); ctx.lineTo(-40, -10); ctx.closePath(); ctx.fill();
    // tail feathers
    ctx.fillStyle = neck; ctx.beginPath(); ctx.moveTo(-40, -8); ctx.quadraticCurveTo(-62, -30, -50, -44); ctx.quadraticCurveTo(-46, -24, -30, -10); ctx.fill();
    ctx.strokeStyle = neck; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(34, -6); ctx.bezierCurveTo(52, -22, 38, -40, 52, -48); ctx.stroke();
    ell(54, -48, 6, 5, 0, '#ffe699');
    ctx.fillStyle = '#ff9f43'; ctx.beginPath(); ctx.moveTo(59, -49); ctx.lineTo(67, -46); ctx.lineTo(59, -45); ctx.fill();
    ctx.restore();
  }
  function label(x, y, txt, gold) {
    ctx.font = `600 15px ${FONT}`;
    const w = ctx.measureText(txt).width + 18;
    ctx.fillStyle = gold ? 'rgba(255,209,102,0.95)' : 'rgba(6,12,32,0.8)';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2, y, w, 24, 12) : ctx.rect(x - w / 2, y, w, 24); ctx.fill();
    ctx.fillStyle = gold ? '#1b102c' : '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(txt, x, y + 12.5);
  }

  // ---------- Set A: lotus ladder ----------
  const A = [
    (x, y) => { ripple(x, y + 8, 26); leafBase(x, y + 4, 22, '#4c8a5c', '#3a6e48', 7); lotus(x, y - 4, 3, 5, 8, 7, ['#e8f3e0']); candle(x, y - 6, 0.9); },
    (x, y) => { ripple(x, y + 8, 30); leafBase(x, y + 4, 26); lotus(x, y - 5, 5, 6, 10, 7, ['#ff7eb6', '#ff9fc9']); candle(x, y - 8, 1); },
    (x, y) => { ripple(x, y + 10, 38, 'rgba(255,220,130,0.35)'); leafBase(x, y + 6, 32); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, y + 8, 32, 9, 0, 0, TAU); ctx.stroke();
      lotus(x, y - 3, 7, 6, 11, 7.5, ['#ffd166', '#ffb347']); lotus(x, y - 14, 3, 6, 10, 8, ['#fff0b3']); [-12, 0, 12].forEach((d, i) => candle(x + d, y - 20 - (i === 1 ? 5 : 0), 0.9, i)); },
    (x, y) => { ripple(x, y + 10, 36); leafBase(x, y + 6, 30); lotus(x, y - 4, 7, 6, 11, 7.5, ['#ff7eb6', '#ffd166']); candle(x, y - 10, 1);
      ctx.strokeStyle = 'rgba(255,230,160,0.6)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 25); ctx.quadraticCurveTo(x + 14, y - 60, x + 6, y - 88); ctx.stroke(); lantern(x + 6, y - 100, 1, '#ff9f43'); },
    (x, y) => { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k < 5; k++) { const kx = x - 64 + k * 32, ky = y + (k % 2) * 14; k ? ctx.lineTo(kx, ky + 4) : ctx.moveTo(kx, ky + 4); } ctx.stroke();
      for (let k = 0; k < 5; k++) { const kx = x - 64 + k * 32, ky = y + (k % 2) * 14; ripple(kx, ky + 7, 16); ell(kx, ky + 3, 13, 5, 0, '#2f7d4a'); lotus(kx, ky - 2, 3, 4, 7, 5, ['#ff7eb6', '#ffd166', '#70d6ff', '#ff9f43', '#b892ff'].slice(k, k + 1)); candle(kx, ky - 4, 0.7, k); } },
    (x, y) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y, 85, '#ffd166', 0.35); ctx.restore(); ripple(x, y + 12, 62, 'rgba(255,225,130,0.4)'); swan(x - 4, y + 2, 1);
      lotus(x - 6, y - 14, 5, 7, 12, 9, ['#ff7eb6', '#ffd166']); candle(x - 6, y - 20, 1.1); },
    (x, y) => { const pulse = 0.85 + Math.sin(t * 2) * 0.15; ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y - 10, 110, '#ffd166', 0.45 * pulse);
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + t * 0.3; ctx.strokeStyle = 'rgba(255,220,140,0.18)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * 40, y - 20 + Math.sin(a) * 40); ctx.lineTo(x + Math.cos(a) * 95, y - 20 + Math.sin(a) * 95); ctx.stroke(); } ctx.restore();
      ripple(x, y + 14, 80, 'rgba(255,225,130,0.45)'); ell(x, y + 6, 70, 17, 0, '#1f5e36'); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, y + 6, 70, 17, 0, 0, TAU); ctx.stroke();
      lotus(x, y - 4, 9, 11, 15, 12, ['#ffd166', '#ff7eb6']); lotus(x, y - 18, 5, 9, 14, 11, ['#fff4b8', '#ff99c8']); lotus(x, y - 30, 3, 7, 11, 9, ['#ffffff']);
      [-2, -1, 0, 1, 2].forEach((c) => candle(x + c * 15, y - 32 - (2 - Math.abs(c)) * 5, 1, c)); },
  ];

  // ---------- Set B: materials ----------
  const B = [
    (x, y) => { ripple(x, y + 8, 26); ell(x, y + 3, 22, 8, 0, '#d9b27c'); ell(x, y, 18, 6, 0, '#e8c995'); for (let i = 0; i < 6; i++) ell(x - 12 + i * 5, y + 1 + (i % 2), 1.2, 1, 0, '#a8804e'); candle(x, y - 2, 0.85); },
    (x, y) => { ripple(x, y + 8, 30); leafBase(x, y + 4, 26, '#2f7d4a', '#1d5733', 11); lotus(x, y - 5, 5, 5.5, 9, 7, ['#ffffff', '#ffe0ef']); candle(x, y - 8, 1); },
    (x, y) => { ripple(x, y + 10, 36, 'rgba(255,220,130,0.3)'); const g = ctx.createLinearGradient(0, y - 6, 0, y + 14); g.addColorStop(0, '#8a5a32'); g.addColorStop(1, '#4a2c16');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y + 2, 30, 13, 0, 0, Math.PI); ctx.fill(); ell(x, y + 2, 30, 6, 0, '#6b4424'); ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, y + 2, 30, 6, 0, 0, TAU); ctx.stroke();
      lotus(x, y - 6, 5, 6, 10, 8, ['#ffd166', '#ffb347']); [-10, 10].forEach((d, i) => candle(x + d, y - 10, 0.9, i)); candle(x, y - 14, 1, 2); },
    (x, y) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y, 55, '#70d6ff', 0.4); ctx.restore(); ripple(x, y + 10, 40, 'rgba(140,220,255,0.45)');
      ell(x, y + 4, 30, 9, 0, 'rgba(110,200,255,0.55)'); for (let i = 0; i < 7; i++) { const k = i - 3; ctx.fillStyle = `rgba(${170 + k * 8},${230},255,0.75)`; ctx.beginPath(); ctx.moveTo(x + k * 8 - 6, y + 2); ctx.lineTo(x + k * 8, y - 20 - (3 - Math.abs(k)) * 3); ctx.lineTo(x + k * 8 + 6, y + 2); ctx.fill(); }
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; for (let i = 0; i < 7; i++) { const k = i - 3; ctx.beginPath(); ctx.moveTo(x + k * 8, y - 18 - (3 - Math.abs(k)) * 3); ctx.lineTo(x + k * 8, y); ctx.stroke(); }
      sparkle(x - 18 + Math.sin(t * 3) * 3, y - 26, 5, '#ffffff'); sparkle(x + 20, y - 14 + Math.cos(t * 2.5) * 3, 4, '#e0f6ff'); candle(x, y - 26, 1); },
    (x, y) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y, 60, '#dfe7f2', 0.3); ctx.restore(); ripple(x, y + 12, 52, 'rgba(230,240,255,0.4)');
      const g = ctx.createLinearGradient(0, y - 4, 0, y + 14); g.addColorStop(0, '#f4f7fb'); g.addColorStop(1, '#8a97a8'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y + 4, 48, 13, 0, 0, Math.PI); ctx.fill(); ell(x, y + 4, 48, 8, 0, '#c9d3df');
      for (let k = -2; k <= 2; k++) { lotus(x + k * 18, y - 2, 3, 4.5, 8, 5, [['#ff7eb6', '#ffd166', '#70d6ff', '#ff9f43', '#b892ff'][k + 2]]); candle(x + k * 18, y - 6, 0.8, k); } },
    (x, y) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y, 85, '#ffd166', 0.35); ctx.restore(); ripple(x, y + 12, 64, 'rgba(255,225,130,0.45)');
      ctx.fillStyle = '#c9861a'; ctx.beginPath(); ctx.moveTo(x - 58, y - 6); ctx.quadraticCurveTo(x, y + 22, x + 50, y - 4); ctx.lineTo(x + 40, y - 12); ctx.lineTo(x - 46, y - 12); ctx.closePath(); ctx.fill();
      // naga head and tail with scales
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x + 42, y - 8); ctx.bezierCurveTo(x + 60, y - 30, x + 44, y - 46, x + 62, y - 56); ctx.stroke();
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.moveTo(x + 56, y - 62); ctx.lineTo(x + 76, y - 58); ctx.lineTo(x + 62, y - 50); ctx.fill(); [[-8, -10], [-2, -14], [4, -12]].forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(x + 58, y - 60); ctx.lineTo(x + 58 + a, y - 60 + b); ctx.lineTo(x + 62, y - 58); ctx.fill(); });
      ctx.beginPath(); ctx.moveTo(x - 46, y - 10); ctx.bezierCurveTo(x - 66, y - 26, x - 56, y - 40, x - 70, y - 50); ctx.stroke(); ell(x + 64, y - 58, 2, 2, 0, '#c0392b');
      lotus(x - 4, y - 18, 5, 7, 12, 9, ['#ff7eb6', '#ffd166']); candle(x - 4, y - 24, 1.1); },
    (x, y) => { const pulse = 0.85 + Math.sin(t * 2) * 0.15; ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y - 10, 110, '#b8ecff', 0.4 * pulse); ctx.restore(); ripple(x, y + 14, 80, 'rgba(200,240,255,0.5)');
      ell(x, y + 6, 70, 16, 0, 'rgba(150,220,255,0.5)'); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y + 6, 70, 16, 0, 0, TAU); ctx.stroke();
      const ring = (n, r, h, yy, a) => { for (let i = 0; i < n; i++) { const k = i - (n - 1) / 2; const hue = (i * 40 + t * 60) % 360; ctx.fillStyle = `hsla(${hue},90%,82%,${a})`; ctx.beginPath(); ctx.moveTo(x + k * r - r * 0.55, yy); ctx.lineTo(x + k * r, yy - h); ctx.lineTo(x + k * r + r * 0.55, yy); ctx.fill(); } };
      ring(9, 13, 26, y + 4, 0.85); ring(5, 13, 30, y - 10, 0.9); ring(3, 12, 26, y - 24, 0.95);
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + t; sparkle(x + Math.cos(a) * 80, y - 20 + Math.sin(a) * 34, 4 + (i % 3), '#ffffff'); }
      [-1, 0, 1].forEach((c) => candle(x + c * 14, y - 44 + Math.abs(c) * 6, 1.1, c)); },
  ];

  // ---------- Set C: Himmaphan animals ----------
  const C = [
    (x, y) => { ripple(x, y + 8, 26); leafBase(x, y + 4, 22, '#4c8a5c', '#3a6e48', 7); candle(x, y - 4, 0.9); },
    (x, y) => { ripple(x, y + 8, 34); const wig = Math.sin(t * 5) * 0.2; ell(x, y, 24, 11, 0, '#ff9f43'); ctx.fillStyle = '#ff7f2a';
      ctx.save(); ctx.translate(x - 22, y); ctx.rotate(wig); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-16, -11); ctx.lineTo(-16, 11); ctx.fill(); ctx.restore();
      ell(x + 13, y - 2, 3, 3, 0, '#fff'); ell(x + 14, y - 2, 1.5, 1.5, 0, '#222'); for (let i = 0; i < 3; i++) { ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x - 6 + i * 7, y, 5, -1, 1); ctx.stroke(); }
      lotus(x - 2, y - 10, 3, 4, 7, 5, ['#ff7eb6']); candle(x - 2, y - 13, 0.8); },
    (x, y) => { ripple(x, y + 10, 38); [[-24, 8], [24, 8], [-20, -6], [20, -6]].forEach(([a, b]) => ell(x + a, y + b * 0.6, 7, 4, 0, '#5f9e62'));
      ell(x + 32, y, 8, 7, 0, '#6db36f'); ell(x + 35, y - 2, 1.5, 1.5, 0, '#222'); ell(x, y, 26, 14, 0, '#3e7a45');
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y - 2, 20, 9, 0, Math.PI, 0); ctx.stroke(); for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(x + k * 10, y - 10); ctx.lineTo(x + k * 10, y + 4); ctx.stroke(); }
      lotus(x, y - 14, 5, 5, 8, 6, ['#ffd166', '#ff7eb6']); [-9, 9].forEach((d, i) => candle(x + d, y - 16, 0.8, i)); candle(x, y - 20, 0.9, 3); },
    (x, y) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x + 14, y - 34, 40, '#fff2b2', 0.4); ctx.restore(); ripple(x, y + 10, 40);
      ell(x + 16, y - 34, 26, 26, 0, '#fff3c4'); ell(x + 22, y - 40, 5, 4, 0, '#f0dc9a'); ell(x + 8, y - 28, 4, 3, 0, '#f0dc9a');
      leafBase(x, y + 6, 32); lotus(x, y - 2, 7, 6, 10, 7.5, ['#ffd166', '#ff7eb6']);
      ell(x - 10, y - 14, 10, 11, 0, '#ffffff'); ell(x - 10, y - 28, 8, 8, 0, '#ffffff'); ell(x - 14, y - 44, 2.6, 10, -0.15, '#ffffff'); ell(x - 6, y - 44, 2.6, 10, 0.15, '#ffffff');
      ell(x - 14, y - 44, 1.2, 7, -0.15, '#ffc0d8'); ell(x - 6, y - 44, 1.2, 7, 0.15, '#ffc0d8'); ell(x - 7, y - 29, 1.4, 1.4, 0, '#222'); ell(x - 13, y - 29, 1.4, 1.4, 0, '#222');
      candle(x + 12, y - 8, 0.9); },
    (x, y) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y, 60, '#4fd1a5', 0.3); ctx.restore(); ripple(x, y + 12, 58, 'rgba(120,255,200,0.35)');
      ctx.strokeStyle = '#2bb38a'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath();
      for (let i = 0; i <= 30; i++) { const px = x - 60 + i * 3.6, py = y + Math.sin(i * 0.5 + t * 2) * 7; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.stroke();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2; ctx.setLineDash([3, 5]); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = '#2bb38a'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(x + 48, y); ctx.quadraticCurveTo(x + 62, y - 20, x + 52, y - 40); ctx.stroke();
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.moveTo(x + 40, y - 46); ctx.lineTo(x + 52, y - 66); ctx.lineTo(x + 64, y - 46); ctx.fill(); ell(x + 52, y - 42, 10, 8, 0, '#2bb38a'); ell(x + 56, y - 44, 1.8, 1.8, 0, '#c0392b');
      for (let k = -2; k <= 1; k++) { lotus(x + k * 24, y - 8, 3, 4, 7, 5, [(k + 4) % 2 ? '#ffd166' : '#ff7eb6']); candle(x + k * 24, y - 10, 0.75, k); } },
    (x, y) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y, 85, '#ffd166', 0.35); ctx.restore(); ripple(x, y + 12, 62, 'rgba(255,225,130,0.4)'); swan(x - 4, y + 2, 1);
      lotus(x - 6, y - 14, 5, 7, 12, 9, ['#ff7eb6', '#ffd166']); candle(x - 6, y - 20, 1.1); },
    (x, y) => { const pulse = 0.85 + Math.sin(t * 2) * 0.15; ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y - 10, 110, '#ffd166', 0.45 * pulse); ctx.restore(); ripple(x, y + 14, 82, 'rgba(255,225,130,0.45)');
      swan(x - 30, y + 4, 0.85, '#d99a1e', '#ffd166', true); swan(x + 30, y + 4, 0.85);
      ell(x, y + 2, 40, 11, 0, '#1f5e36'); lotus(x, y - 6, 7, 8, 13, 9, ['#ffd166', '#ff7eb6']); lotus(x, y - 20, 3, 7, 12, 9, ['#fff4b8']);
      [-1, 0, 1].forEach((c) => candle(x + c * 13, y - 26 - (c ? 0 : 6), 1, c)); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + t * 0.8; sparkle(x + Math.cos(a) * 70, y - 30 + Math.sin(a) * 26, 4, '#fff2b2'); } },
  ];

  // ---------- Set D: neon light ----------
  const base = (x, y, cols, s = 1) => { ell(x, y + 3 * s, 22 * s, 8 * s, 0, '#1d3b2c'); lotus(x, y - 3 * s, 5, 5.5 * s, 9 * s, 6.5 * s, cols); candle(x, y - 6 * s, s); };
  const D = [
    (x, y) => { ripple(x, y + 8, 26); base(x, y, ['#9aa3b5']); },
    (x, y) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y, 44, '#ff5fb7', 0.55); ctx.restore(); ripple(x, y + 8, 30, 'rgba(255,120,190,0.6)'); base(x, y, ['#ff5fb7', '#ff9fd4']); },
    (x, y) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y, 50, '#ffd166', 0.55); ctx.restore(); ripple(x, y + 8, 34, 'rgba(255,220,120,0.6)'); base(x, y, ['#ffd166', '#ffe7a3'], 1.1);
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + t * 1.6; sparkle(x + Math.cos(a) * 34, y - 8 + Math.sin(a) * 14, 3 + (i % 2) * 2, '#fff2b2'); } },
    (x, y) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y, 56, '#b892ff', 0.5); ctx.restore(); ripple(x, y + 10, 38, 'rgba(190,150,255,0.6)');
      ell(x, y + 4, 26, 9, 0, '#1d3b2c'); for (let i = 0; i < 7; i++) { const k = i - 3; ell(x + k * 7, y - 4, 6, 11, k * 0.22, `hsl(${(i * 50 + t * 80) % 360},90%,70%)`); } candle(x, y - 9, 1.1); },
    (x, y) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; glow(x, y, 62, '#70d6ff', 0.45);
      for (let r = 0; r < 3; r++) { const p = (t * 0.6 + r / 3) % 1; ctx.strokeStyle = `rgba(112,214,255,${0.7 * (1 - p)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y + 8, 20 + p * 60, (20 + p * 60) * 0.25, 0, 0, TAU); ctx.stroke(); } ctx.restore();
      for (let k = -2; k <= 2; k++) base(x + k * 22, y + Math.abs(k) * 3, [['#70d6ff', '#a8e9ff'][Math.abs(k) % 2]], 0.6); },
    (x, y) => { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(0, y - 150, 0, y); g.addColorStop(0, 'rgba(255,209,102,0)'); g.addColorStop(1, 'rgba(255,209,102,0.45)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 10, y - 10); ctx.lineTo(x - 34, y - 150); ctx.lineTo(x + 34, y - 150); ctx.lineTo(x + 10, y - 10); ctx.fill(); glow(x, y, 70, '#ffd166', 0.55); ctx.restore();
      for (let i = 0; i < 5; i++) { const p = (t * 0.5 + i / 5) % 1; sparkle(x + Math.sin(i * 7) * 18, y - 20 - p * 130, 5 * (1 - p) + 1, '#fff6cc'); }
      ripple(x, y + 12, 50, 'rgba(255,220,130,0.6)'); base(x, y, ['#ffd166', '#ff9f43'], 1.6); },
    (x, y) => { ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (let b = 0; b < 3; b++) { const g = ctx.createLinearGradient(x - 90, 0, x + 90, 0); const h = (t * 40 + b * 70) % 360;
        g.addColorStop(0, `hsla(${h},90%,60%,0)`); g.addColorStop(0.5, `hsla(${h},90%,65%,0.35)`); g.addColorStop(1, `hsla(${h + 60},90%,60%,0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 90, y - 60 - b * 22); for (let i = 0; i <= 18; i++) ctx.lineTo(x - 90 + i * 10, y - 70 - b * 22 + Math.sin(i * 0.7 + t * 2 + b) * 10); ctx.lineTo(x + 90, y - 50 - b * 22); ctx.lineTo(x - 90, y - 50 - b * 22); ctx.fill(); }
      const p = (t * 0.7) % 1; for (let i = 0; i < 14; i++) { const a = i * TAU / 14; ctx.fillStyle = `hsla(${i * 26},95%,70%,${1 - p})`; ctx.beginPath(); ctx.arc(x + Math.cos(a) * p * 70, y - 120 + Math.sin(a) * p * 50, 3, 0, TAU); ctx.fill(); }
      glow(x, y, 90, '#ff7eb6', 0.45); ctx.restore();
      ripple(x, y + 14, 70, 'rgba(255,160,220,0.6)'); base(x, y, ['#ff7eb6', '#ffd166', '#70d6ff', '#b892ff'], 2); },
  ];

  const DRAW = { A, B, C, D };

  // Bigger gifts are drawn bigger: 100 coins clearly large, 299 very large.
  const TIER_SCALE = [1, 1.05, 1.15, 1.25, 1.3, 1.45, 1.85];
  return {
    SETS: ['A', 'B', 'C', 'D'],
    TIER_SCALE,
    draw(c, set, tier, x, y, scale = 1, time = 0) {
      const fns = DRAW[set] || DRAW.A;
      const fn = fns[Math.max(0, Math.min(fns.length - 1, tier | 0))];
      ctx = c; t = time;
      c.save(); c.translate(x, y); c.scale(scale, scale);
      fn(0, 0);
      c.restore();
    },
    // Raw drawing at (x, y) without scaling, for the design page grid.
    drawAt(c, set, tier, x, y, time = 0) { ctx = c; t = time; c.save(); DRAW[set][tier](x, y); c.restore(); },
    label(c, x, y, txt, gold) { ctx = c; label(x, y, txt, gold); },
  };
})();
