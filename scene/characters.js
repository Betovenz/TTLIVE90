// Character styles for the scene. Each viewer gets a look from a seed (their id),
// and draw() renders that look in a pose. Feet are at (x, y); s = scale.
//   Characters.makeLook(style, seed) -> look
//   Characters.draw(ctx, style, look, x, y, s, {pose, t}) -> {hand:[x,y], top}
// Styles: A chibi cartoon · B flat minimal · C mochi sticker · D animal mascots
(() => {
  const TAU = Math.PI * 2;
  const OL = '#2b1d2c';

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const ch = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt));
    return `rgb(${ch[0]},${ch[1]},${ch[2]})`;
  }
  function rng(seed) {
    let s = seed >>> 0 || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  const pick = (r, a) => a[Math.floor(r() * a.length)];

  // Capsule limb with a dark outline (outline = null for none).
  function limb(ctx, x1, y1, x2, y2, w, color, outline = OL) {
    ctx.lineCap = 'round';
    const seg = () => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
    if (outline) { ctx.strokeStyle = outline; ctx.lineWidth = w + 5; seg(); }
    ctx.strokeStyle = color; ctx.lineWidth = w; seg();
  }
  function ell(ctx, x, y, rx, ry, fill, stroke, rot = 0, lw = 2.6) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }
  // Rounded-rect path without ctx.roundRect, which older embedded browsers lack.
  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  const blinking = (t, seed) => (t + (seed % 97) / 10) % 4.3 < 0.13;

  // ---------- shared chibi rig (styles A and D) ----------
  function chibiRig(pose, t, seed) {
    const sw = pose === 'walk' ? Math.sin(t * 9 + seed) : 0;
    const sway = Math.sin(t * 2 + seed) * 1.2;
    const rig = {
      footL: -7 + sw * 3, footR: 7 - sw * 3,
      liftL: Math.max(0, sw) * 4, liftR: Math.max(0, -sw) * 4,
      handL: [-20, -30 + sway], handR: [20, -30 - sway], mouth: 'smile',
    };
    if (pose === 'walk') { rig.handL = [-20 + sw * 4, -31]; rig.handR = [20 + sw * 4, -31]; }
    if (pose === 'cheer') { const w = Math.sin(t * 12) * 3; rig.handL = [-27, -76 + w]; rig.handR = [27, -76 - w]; rig.mouth = 'open'; }
    if (pose === 'hold') rig.handR = [19, -44];
    return rig;
  }

  function chibiTorso(ctx, L) {
    ctx.beginPath();
    ctx.moveTo(-13, -54);
    ctx.quadraticCurveTo(0, -57, 13, -54);
    ctx.lineTo(16, -23);
    ctx.quadraticCurveTo(0, -19, -16, -23);
    ctx.closePath();
    ctx.fillStyle = L.top;
    ctx.fill();
    ctx.save();
    ctx.clip();
    if (L.topStyle === 'stripe') { ctx.fillStyle = 'rgba(255,255,255,0.55)'; for (let y = -50; y < -22; y += 8) ctx.fillRect(-20, y, 40, 3.5); }
    if (L.topStyle === 'overall') { ctx.fillStyle = L.bottom; ctx.fillRect(-20, -39, 40, 20); ctx.fillRect(-9, -56, 4, 18); ctx.fillRect(5, -56, 4, 18); }
    ctx.fillStyle = 'rgba(40,20,50,0.18)';
    ctx.fillRect(7, -60, 14, 42);
    ctx.restore();
    ctx.strokeStyle = OL; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-5, -55); ctx.quadraticCurveTo(0, -50, 5, -55); ctx.stroke();
  }

  function chibiBody(ctx, L, r, paw) {
    limb(ctx, -7, -25, r.footL, -4 - r.liftL, 8, L.bottom);
    limb(ctx, 7, -25, r.footR, -4 - r.liftR, 8, L.bottom);
    ell(ctx, r.footL - 1, -3 - r.liftL, 6.5, 4.2, paw || L.shoe, OL);
    ell(ctx, r.footR + 1, -3 - r.liftR, 6.5, 4.2, paw || L.shoe, OL);
    chibiTorso(ctx, L);
    limb(ctx, -13, -49, r.handL[0], r.handL[1], 7, L.top);
    limb(ctx, 13, -49, r.handR[0], r.handR[1], 7, L.top);
    ell(ctx, r.handL[0], r.handL[1], 4.6, 4.6, paw || L.skin, OL, 0, 2.2);
    ell(ctx, r.handR[0], r.handR[1], 4.6, 4.6, paw || L.skin, OL, 0, 2.2);
  }

  function chibiEyes(ctx, o, L, hy, dx = 8) {
    if (blinking(o.t, L.seed)) {
      ctx.strokeStyle = OL; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * dx, hy, 3.4, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
      return;
    }
    for (const sx of [-1, 1]) {
      ell(ctx, sx * dx, hy, 3.3, 4.3, OL);
      ell(ctx, sx * dx + 1, hy - 1.7, 1.3, 1.3, '#fff');
    }
  }
  function chibiMouth(ctx, kind, x, y) {
    ctx.strokeStyle = OL; ctx.lineWidth = 2; ctx.lineCap = 'round';
    if (kind === 'open') {
      ctx.beginPath(); ctx.moveTo(x - 4.5, y - 1); ctx.quadraticCurveTo(x, y + 9, x + 4.5, y - 1); ctx.closePath();
      ctx.fillStyle = '#8a2b3d'; ctx.fill(); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.arc(x, y - 2, 3.6, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
    }
  }
  const blush = (ctx, hy, dx = 14) => { for (const sx of [-1, 1]) ell(ctx, sx * dx, hy, 4.2, 2.6, 'rgba(255,110,140,0.42)'); };

  // ---------- A: chibi cartoon ----------
  function hairBackA(ctx, L, hy) {
    const c = L.hairColor;
    ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
    if (L.hair === 'bob') { rrect(ctx, -28, hy - 18, 56, 38, 14); ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = OL; ctx.stroke(); }
    if (L.hair === 'long') {
      ctx.beginPath();
      ctx.moveTo(-27, hy - 4); ctx.lineTo(-27, -44); ctx.quadraticCurveTo(0, -36, 27, -44); ctx.lineTo(27, hy - 4); ctx.closePath();
      ctx.fillStyle = c; ctx.fill(); ctx.strokeStyle = OL; ctx.stroke();
    }
    if (L.hair === 'pony') ell(ctx, 27, hy - 4, 8, 17, c, OL, 0.5);
    if (L.hair === 'bun') ell(ctx, 0, hy - 27, 10, 9, c, OL);
  }
  function hairFrontA(ctx, L, hy) {
    const fr = {
      short: [[22, -6], [16, -11], [10, -5], [4, -12], [-3, -6], [-9, -12], [-15, -5], [-21, -9]],
      spiky: [[22, -6], [15, -10], [8, -5], [1, -11], [-7, -5], [-14, -11], [-21, -6]],
      bob: [[24, 6], [22, -7], [-22, -7], [-24, 6]],
      long: [[21, -2], [9, -12], [0, -16], [-9, -12], [-21, -2]],
      pony: [[22, -6], [12, -9], [2, -6], [-8, -10], [-18, -5]],
      bun: [[21, -4], [8, -11], [-6, -9], [-20, -4]],
    }[L.hair];
    const side = L.hair === 'bob' || L.hair === 'long' ? 14 : 4;
    ctx.beginPath();
    ctx.moveTo(-25, hy + side);
    ctx.bezierCurveTo(-29, hy - 31, 29, hy - 31, 25, hy + side);
    for (const [x, y] of fr) ctx.lineTo(x, hy + y);
    ctx.closePath();
    ctx.fillStyle = L.hairColor; ctx.fill();
    ctx.strokeStyle = OL; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke();
    if (L.hair === 'spiky') {
      for (const [x, h] of [[-12, 10], [0, 13], [12, 10]]) {
        ctx.beginPath(); ctx.moveTo(x - 7, hy - 19); ctx.lineTo(x, hy - 19 - h); ctx.lineTo(x + 7, hy - 19); ctx.closePath();
        ctx.fillStyle = L.hairColor; ctx.fill(); ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, hy - 2, 18, 1.2 * Math.PI, 1.45 * Math.PI); ctx.stroke();
  }
  function drawA(ctx, L, o) {
    const r = chibiRig(o.pose, o.t, L.seed);
    const hy = -80;
    hairBackA(ctx, L, hy);
    chibiBody(ctx, L, r);
    ell(ctx, -23, hy + 3, 4, 5, L.skin, OL);
    ell(ctx, 23, hy + 3, 4, 5, L.skin, OL);
    ell(ctx, 0, hy, 24, 22, L.skin, OL);
    chibiEyes(ctx, o, L, hy + 3);
    blush(ctx, hy + 10);
    chibiMouth(ctx, r.mouth, 0, hy + 12);
    hairFrontA(ctx, L, hy);
    if (L.glasses) {
      ctx.strokeStyle = OL; ctx.lineWidth = 1.8;
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 8, hy + 3, 6.5, 0, TAU); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(-1.5, hy + 2); ctx.lineTo(1.5, hy + 2); ctx.stroke();
    }
    return { hand: r.handR, top: hy - (L.hair === 'bun' ? 36 : L.hair === 'spiky' ? 34 : 26) };
  }

  // ---------- B: flat minimal ----------
  function drawB(ctx, L, o) {
    const sw = o.pose === 'walk' ? Math.sin(o.t * 8 + L.seed) : 0;
    const hipY = -46, shY = -90, hy = -110;
    let hL = [-18 + sw * 4, -52], hR = [18 + sw * 4, -52];
    if (o.pose === 'cheer') { const w = Math.sin(o.t * 12) * 3; hL = [-24, -130 + w]; hR = [24, -130 - w]; }
    if (o.pose === 'hold') hR = [17, -72];
    if (L.hair === 'long') { ctx.fillStyle = L.hairColor; rrect(ctx, -15, hy - 10, 30, 36, 10); ctx.fill(); }
    if (L.hair === 'bun') ell(ctx, 0, hy - 17, 7, 6.5, L.hairColor);
    limb(ctx, -5, hipY, -5 + sw * 8, -4, 10, L.bottom, null);
    limb(ctx, 5, hipY, 5 - sw * 8, -4, 10, shade(L.bottom, -0.15), null);
    ell(ctx, -5 + sw * 8 - 2, -3, 7.5, 3.6, L.shoe);
    ell(ctx, 5 - sw * 8 + 2, -3, 7.5, 3.6, L.shoe);
    ctx.fillStyle = L.skin; ctx.fillRect(-4, hy + 10, 8, 12);
    ctx.beginPath();
    ctx.moveTo(-16, shY + 4); ctx.quadraticCurveTo(-16, shY - 2, -9, shY - 2); ctx.lineTo(9, shY - 2); ctx.quadraticCurveTo(16, shY - 2, 16, shY + 4);
    ctx.lineTo(13, hipY + 2); ctx.lineTo(-13, hipY + 2); ctx.closePath();
    ctx.fillStyle = L.top; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = shade(L.top, -0.14); ctx.fillRect(3, shY - 5, 20, 60); ctx.restore();
    limb(ctx, -14, shY + 5, hL[0], hL[1], 8, shade(L.top, -0.06), null);
    limb(ctx, 14, shY + 5, hR[0], hR[1], 8, shade(L.top, -0.2), null);
    ell(ctx, hL[0], hL[1], 4.5, 4.5, L.skin);
    ell(ctx, hR[0], hR[1], 4.5, 4.5, L.skin);
    ell(ctx, 0, hy, 13, 15, L.skin);
    ell(ctx, 6, hy + 1, 6, 13, 'rgba(0,0,0,0.06)');
    ell(ctx, -4.5, hy + 2, 1.6, 1.9, '#2a2230');
    ell(ctx, 4.5, hy + 2, 1.6, 1.9, '#2a2230');
    if (o.pose === 'cheer') ell(ctx, 0, hy + 8, 2.6, 2.2, '#7a2a3a');
    ctx.fillStyle = L.hairColor;
    if (L.hair === 'curly') {
      for (const [x, y] of [[-11, -8], [-5, -14], [3, -15], [10, -10], [12, -2], [-13, 0]]) { ctx.beginPath(); ctx.arc(x, hy + y, 6, 0, TAU); ctx.fill(); }
    } else if (L.hair === 'cap') {
      ctx.fillStyle = L.accent;
      ctx.beginPath(); ctx.arc(0, hy - 4, 14, Math.PI, TAU); ctx.fill();
      ctx.fillRect(-14, hy - 5, 26, 3);
      ell(ctx, 13, hy - 4, 9, 2.6, shade(L.accent, -0.2));
    } else {
      ctx.beginPath();
      ctx.moveTo(-13.5, hy + (L.hair === 'long' ? 8 : 0));
      ctx.bezierCurveTo(-15, hy - 22, 15, hy - 22, 13.5, hy + (L.hair === 'long' ? 8 : -2));
      ctx.quadraticCurveTo(4, hy - 10, -6, hy - 7);
      ctx.quadraticCurveTo(-11, hy - 5, -13.5, hy + 2);
      ctx.fill();
    }
    return { hand: hR, top: hy - 22 };
  }

  // ---------- C: mochi sticker ----------
  function drawC(ctx, L, o) {
    const sw = o.pose === 'walk' ? Math.sin(o.t * 9 + L.seed) : 0;
    const sq = 1 + Math.sin(o.t * 2.5 + L.seed) * 0.025 + (o.pose === 'walk' ? Math.abs(sw) * 0.03 : 0);
    let aL = [-31, -30, -0.5], aR = [31, -30, 0.5];
    if (o.pose === 'walk') { aL[1] += sw * 3; aR[1] -= sw * 3; }
    if (o.pose === 'cheer') { const w = Math.sin(o.t * 12) * 3; aL = [-31, -60 + w, 0.4]; aR = [31, -60 - w, -0.4]; }
    if (o.pose === 'hold') aR = [27, -40, -0.3];
    const liftL = Math.max(0, sw) * 4, liftR = Math.max(0, -sw) * 4;
    const dark = shade(L.body, -0.18);
    const parts = [
      { path: () => { ctx.beginPath(); ctx.ellipse(-12, -4 - liftL, 9, 6, 0, 0, TAU); }, fill: dark },
      { path: () => { ctx.beginPath(); ctx.ellipse(12, -4 - liftR, 9, 6, 0, 0, TAU); }, fill: dark },
      { path: () => { ctx.beginPath(); ctx.ellipse(aL[0], aL[1], 7, 9.5, aL[2], 0, TAU); }, fill: L.body },
      { path: () => { ctx.beginPath(); ctx.ellipse(aR[0], aR[1], 7, 9.5, aR[2], 0, TAU); }, fill: L.body },
      { path: () => {
        ctx.beginPath();
        ctx.moveTo(0, -74);
        ctx.bezierCurveTo(22, -74, 32, -50, 32, -28);
        ctx.bezierCurveTo(32, -8, 20, -3, 0, -3);
        ctx.bezierCurveTo(-20, -3, -32, -8, -32, -28);
        ctx.bezierCurveTo(-32, -50, -22, -74, 0, -74);
      }, fill: L.body, body: true },
    ];
    const acc = L.acc, ac = L.accent;
    if (acc === 'beanie') {
      parts.push({ path: () => { ctx.beginPath(); ctx.arc(0, -60, 22, Math.PI, TAU); ctx.closePath(); }, fill: ac });
      parts.push({ path: () => { rrect(ctx, -24, -64, 48, 9, 4); }, fill: shade(ac, -0.15) });
      parts.push({ path: () => { ctx.beginPath(); ctx.arc(0, -85, 5.5, 0, TAU); }, fill: '#fff' });
    } else if (acc === 'cap') {
      parts.push({ path: () => { ctx.beginPath(); ctx.arc(0, -61, 20, Math.PI, TAU); ctx.closePath(); }, fill: ac });
      parts.push({ path: () => { ctx.beginPath(); ctx.ellipse(13, -61, 17, 4.5, 0, 0, TAU); }, fill: shade(ac, -0.2) });
    } else if (acc === 'bow') {
      parts.push({ path: () => { ctx.beginPath(); ctx.ellipse(8, -72, 9, 6, -0.5, 0, TAU); }, fill: ac });
      parts.push({ path: () => { ctx.beginPath(); ctx.ellipse(24, -72, 9, 6, 0.5, 0, TAU); }, fill: ac });
      parts.push({ path: () => { ctx.beginPath(); ctx.arc(16, -71, 4, 0, TAU); }, fill: shade(ac, -0.2) });
    } else if (acc === 'sprout') {
      parts.push({ path: () => { ctx.beginPath(); ctx.ellipse(-7, -84, 8, 4.5, 0.5, 0, TAU); }, fill: '#7bc96f' });
      parts.push({ path: () => { ctx.beginPath(); ctx.ellipse(7, -84, 8, 4.5, -0.5, 0, TAU); }, fill: '#7bc96f' });
    } else if (acc === 'ears') {
      for (const sx of [-1, 1]) parts.unshift({ path: () => { ctx.beginPath(); ctx.moveTo(sx * 8, -70); ctx.lineTo(sx * 22, -84); ctx.lineTo(sx * 25, -60); ctx.closePath(); }, fill: L.body });
    }
    ctx.save();
    ctx.scale(1, sq);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 11;
    for (const p of parts) { p.path(); ctx.stroke(); }
    for (const p of parts) {
      p.path();
      ctx.fillStyle = p.fill; ctx.fill();
      if (p.body) {
        ctx.save(); ctx.clip();
        ell(ctx, 10, -20, 26, 30, 'rgba(60,30,60,0.10)');
        ell(ctx, 0, -16, 19, 12, 'rgba(255,255,255,0.45)');
        ell(ctx, -14, -60, 6, 4, 'rgba(255,255,255,0.7)', null, -0.5);
        ctx.restore();
        p.path();
      }
      ctx.strokeStyle = OL; ctx.lineWidth = 2.4; ctx.stroke();
    }
    if (acc === 'sprout') { ctx.strokeStyle = '#4f9a45'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(0, -74); ctx.lineTo(0, -84); ctx.stroke(); }
    // face
    const ey = -42;
    if (blinking(o.t, L.seed)) {
      ctx.strokeStyle = OL; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 11, ey, 4.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke(); }
    } else {
      for (const sx of [-1, 1]) {
        ell(ctx, sx * 11, ey, 4.8, 6, OL);
        ell(ctx, sx * 11 + 1.5, ey - 2.5, 2, 2, '#fff');
        ell(ctx, sx * 11 - 1.5, ey + 2.2, 0.9, 0.9, '#fff');
      }
    }
    blush(ctx, ey + 9, 20);
    ctx.strokeStyle = OL; ctx.lineWidth = 2; ctx.lineCap = 'round';
    if (o.pose === 'cheer') chibiMouth(ctx, 'open', 0, ey + 9);
    else { ctx.beginPath(); ctx.arc(-2.6, ey + 7, 2.6, 0, Math.PI); ctx.arc(2.6, ey + 7, 2.6, 0, Math.PI); ctx.stroke(); }
    ctx.restore();
    return { hand: [aR[0], aR[1] * sq], top: (acc === 'sprout' || acc === 'beanie' ? -92 : acc === 'ears' ? -86 : -80) * sq };
  }

  // ---------- D: animal mascots ----------
  const SPECIES = {
    cat: { fur: ['#f4a259', '#a7a7ad', '#4a4448', '#f3e7d9'], muzzle: '#fff3e6' },
    dog: { fur: ['#c8915a', '#e9d3ae', '#7a5236'], muzzle: '#f7ecd9' },
    bear: { fur: ['#9a6a44', '#6b4a32', '#d8b48c'], muzzle: '#f0dcc0' },
    rabbit: { fur: ['#f7f3ef', '#dcc7b8', '#c9c9cf'], muzzle: '#ffffff' },
    panda: { fur: ['#f7f7f5'], muzzle: '#ffffff' },
  };
  function drawD(ctx, L, o) {
    const r = chibiRig(o.pose, o.t, L.seed);
    const hy = -80, f = L.fur, sp = L.species;
    const earDark = sp === 'panda' ? '#2b2b30' : shade(f, -0.2);
    chibiBody(ctx, L, r, sp === 'panda' ? '#2b2b30' : f);
    if (sp === 'cat') for (const sx of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(sx * 9, hy - 18); ctx.lineTo(sx * 21, hy - 33); ctx.lineTo(sx * 24, hy - 8); ctx.closePath();
      ctx.fillStyle = f; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx * 12, hy - 18); ctx.lineTo(sx * 20, hy - 27); ctx.lineTo(sx * 21, hy - 13); ctx.closePath(); ctx.fillStyle = '#ffb3c1'; ctx.fill();
    }
    if (sp === 'bear' || sp === 'panda') for (const sx of [-1, 1]) { ell(ctx, sx * 18, hy - 17, 8, 8, earDark, OL); if (sp === 'bear') ell(ctx, sx * 18, hy - 17, 4, 4, shade(f, 0.3)); }
    if (sp === 'rabbit') for (const sx of [-1, 1]) { ell(ctx, sx * 10, hy - 32, 6.5, 17, f, OL, sx * 0.15); ell(ctx, sx * 10, hy - 31, 3, 12, '#ffc2cf', null, sx * 0.15); }
    ell(ctx, 0, hy, 25, 22, f, OL);
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, hy, 25, 22, 0, 0, TAU); ctx.clip();
    ell(ctx, 14, hy + 4, 14, 22, 'rgba(40,20,50,0.10)');
    ctx.restore();
    if (sp === 'panda') for (const sx of [-1, 1]) ell(ctx, sx * 9, hy + 2, 6.5, 8.5, '#2b2b30', null, sx * -0.5);
    if (sp === 'dog') for (const sx of [-1, 1]) ell(ctx, sx * 24, hy + 3, 7, 14, earDark, OL, sx * -0.35);
    ell(ctx, 0, hy + 10, 10.5, 7.5, L.muzzle);
    chibiEyes(ctx, o, L, hy + 1, 9.5);
    if (sp === 'panda' && !blinking(o.t, L.seed)) for (const sx of [-1, 1]) ell(ctx, sx * 9.5 + 1, hy - 0.7, 1.3, 1.3, '#fff');
    ell(ctx, 0, hy + 6.5, 3.4, 2.4, '#3a2430');
    if (r.mouth === 'open') chibiMouth(ctx, 'open', 0, hy + 12);
    else {
      ctx.strokeStyle = OL; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-2.4, hy + 9.5, 2.4, 0.1, Math.PI - 0.1); ctx.arc(2.4, hy + 9.5, 2.4, 0.1, Math.PI - 0.1); ctx.stroke();
    }
    if (sp === 'cat') {
      ctx.strokeStyle = 'rgba(43,29,44,0.6)'; ctx.lineWidth = 1.3;
      for (const sx of [-1, 1]) for (const dy of [-2, 2]) { ctx.beginPath(); ctx.moveTo(sx * 11, hy + 9 + dy); ctx.lineTo(sx * 21, hy + 8 + dy * 2); ctx.stroke(); }
    }
    blush(ctx, hy + 11, 16);
    return { hand: r.handR, top: hy - (sp === 'rabbit' ? 50 : sp === 'cat' ? 34 : 27) };
  }

  // ---------- E: K-POP idol / fan human ----------
  const KPOP_SKIN = ['#fde2cf', '#f9d5ba', '#f1c29b', '#e2ab82'];
  const KPOP_HAIR = ['#1a1724', '#3d2822', '#f3e3bd', '#d4d8e8', '#ff94c2', '#b38cff', '#66e2ce', '#d94162', '#5282ff', '#b57b4a'];
  const KPOP_OUTFIT = ['#1f1c2c', '#f5f2fa', '#ff5ca8', '#7c5cff', '#35d6c5', '#ffbe3d', '#3e62ff', '#d93d66', '#2a2d43'];
  const KPOP_ACCENT = ['#ff5fb7', '#43f0c8', '#a77bff', '#ffd166', '#ff6b6b', '#5ce1e6', '#ffffff'];

  function kpopHairBack(ctx, L, hy) {
    const c = L.hairColor;
    ctx.fillStyle = c; ctx.strokeStyle = OL; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
    if (L.hair === 'hime') {
      ctx.beginPath();
      ctx.moveTo(-24, hy - 8); ctx.lineTo(-27, -34); ctx.quadraticCurveTo(0, -24, 27, -34); ctx.lineTo(24, hy - 8); ctx.closePath();
      ctx.fill(); ctx.stroke();
    } else if (L.hair === 'twintail') {
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sx * 20, hy - 14);
        ctx.bezierCurveTo(sx * 38, hy - 16, sx * 38, hy + 20, sx * 26, hy + 34);
        ctx.quadraticCurveTo(sx * 18, hy + 18, sx * 18, hy - 4);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        // Y2K ribbon tie
        ell(ctx, sx * 22, hy - 12, 4.5, 4.5, L.accent, OL, 0, 1.8);
      }
    } else if (L.hair === 'wolf') {
      ctx.beginPath();
      ctx.moveTo(-24, hy - 4); ctx.lineTo(-27, hy + 24); ctx.lineTo(-17, hy + 18); ctx.lineTo(-12, hy + 27);
      ctx.lineTo(0, hy + 21); ctx.lineTo(12, hy + 27); ctx.lineTo(17, hy + 18); ctx.lineTo(27, hy + 24); ctx.lineTo(24, hy - 4);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (L.hair === 'bob') {
      rrect(ctx, -25, hy - 16, 50, 38, 14); ctx.fill(); ctx.stroke();
    }
  }

  function kpopHairFront(ctx, L, hy) {
    const c = L.hairColor;
    ctx.fillStyle = c; ctx.strokeStyle = OL; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
    // crown + side locks
    const sideLen = L.hair === 'hime' ? 24 : L.hair === 'bob' ? 18 : L.hair === 'wolf' ? 16 : 8;
    ctx.beginPath();
    ctx.moveTo(-22, hy + sideLen);
    ctx.bezierCurveTo(-26, hy - 30, 26, hy - 30, 22, hy + sideLen);
    if (L.hair === 'comma') {
      // K-POP comma / curtain bangs parted off-center
      ctx.lineTo(19, hy - 2); ctx.quadraticCurveTo(10, hy - 12, 3, hy - 13);
      ctx.quadraticCurveTo(0, hy - 4, -5, hy - 2);
      ctx.quadraticCurveTo(-8, hy - 11, -12, hy - 13);
      ctx.quadraticCurveTo(-18, hy - 8, -20, hy + 2);
    } else if (L.hair === 'wolf') {
      ctx.lineTo(19, hy - 3); ctx.lineTo(13, hy - 10); ctx.lineTo(7, hy - 2); ctx.lineTo(1, hy - 11);
      ctx.lineTo(-5, hy - 2); ctx.lineTo(-12, hy - 10); ctx.lineTo(-19, hy - 2);
    } else if (L.hair === 'hime' || L.hair === 'twintail') {
      // wispy see-through bangs + hime cheek locks
      ctx.lineTo(16, hy + sideLen - 4); ctx.lineTo(17, hy - 5);
      ctx.lineTo(10, hy - 9); ctx.lineTo(5, hy - 3); ctx.lineTo(0, hy - 9); ctx.lineTo(-5, hy - 3); ctx.lineTo(-10, hy - 9);
      ctx.lineTo(-17, hy - 5); ctx.lineTo(-16, hy + sideLen - 4);
    } else {
      // sleek bangs (bob / beret)
      ctx.lineTo(19, hy - 5); ctx.lineTo(10, hy - 9); ctx.lineTo(2, hy - 4); ctx.lineTo(-7, hy - 9); ctx.lineTo(-19, hy - 5);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // glossy K-POP hair halo highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.42)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, hy - 4, 16, 1.18 * Math.PI, 1.48 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, hy - 4, 16, 1.58 * Math.PI, 1.72 * Math.PI); ctx.stroke();

    // hair accessory: tilted beret, star clip, or Y2K tinted shades on head
    if (L.hair === 'beret') {
      ctx.save(); ctx.translate(4, hy - 22); ctx.rotate(0.22);
      ell(ctx, 0, 0, 21, 9, L.accent, OL, 0, 2.2);
      ctx.strokeStyle = OL; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(2, -13); ctx.stroke();
      ctx.restore();
    } else if (L.acc === 'clip') {
      ctx.strokeStyle = L.accent; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(10, hy - 12); ctx.lineTo(17, hy - 10); ctx.stroke();
      ell(ctx, 18, hy - 10, 2.6, 2.6, '#fff');
    } else if (L.acc === 'shades') {
      for (const sx of [-1, 1]) ell(ctx, sx * 8, hy - 15, 6.2, 4.2, 'rgba(30,22,48,0.85)', L.accent, 0, 1.8);
      ctx.strokeStyle = L.accent; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-2, hy - 15); ctx.lineTo(2, hy - 15); ctx.stroke();
    }
  }

  function drawE(ctx, L, o) {
    const sw = o.pose === 'walk' ? Math.sin(o.t * 9 + L.seed) : 0;
    const bounce = o.pose === 'idle' ? Math.sin(o.t * 3.2 + L.seed) * 1.4 : 0;
    const hipY = -30 + bounce, shY = -62 + bounce, hy = -86 + bounce;
    let hL = [-18, -34 + bounce], hR = [18, -34 + bounce];
    if (o.pose === 'walk') { hL = [-18 + sw * 5, -35 + bounce]; hR = [18 + sw * 5, -35 + bounce]; }
    if (o.pose === 'cheer') { const w = Math.sin(o.t * 12) * 3.5; hL = [-24, -84 + w]; hR = [24, -84 - w]; }
    if (o.pose === 'hold') hR = [20, -48 + bounce];

    const footL = -6.5 + sw * 4.5, footR = 6.5 - sw * 4.5;
    const liftL = Math.max(0, sw) * 4.5, liftR = Math.max(0, -sw) * 4.5;

    // hair back layer
    kpopHairBack(ctx, L, hy);

    // legs + chunky K-POP sneakers / platform boots
    const legCol = L.bottomType === 'skirt' ? L.skin : L.bottom;
    limb(ctx, -6, hipY + 2, footL, -5 - liftL, 7.5, legCol);
    limb(ctx, 6, hipY + 2, footR, -5 - liftR, 7.5, legCol);
    if (L.bottomType === 'skirt') {
      // white knee socks
      limb(ctx, -6 + sw * 2.5, -15 - liftL * 0.5, footL, -5 - liftL, 7.2, '#f5f2fa', OL);
      limb(ctx, 6 - sw * 2.5, -15 - liftR * 0.5, footR, -5 - liftR, 7.2, '#f5f2fa', OL);
    }
    // chunky sneakers with thick white sole
    for (const [fx, fy, dir] of [[footL, -3.5 - liftL, -1], [footR, -3.5 - liftR, 1]]) {
      ell(ctx, fx + dir * 1, fy + 1.5, 7.2, 3.6, '#ffffff', OL, 0, 2.2);
      ell(ctx, fx + dir * 0.5, fy - 1.2, 6.2, 3.5, L.shoe, OL, 0, 2);
    }

    // pleated skirt if skirt outfit
    if (L.bottomType === 'skirt') {
      ctx.beginPath();
      ctx.moveTo(-11, hipY - 3); ctx.lineTo(11, hipY - 3);
      ctx.lineTo(16, hipY + 12); ctx.quadraticCurveTo(0, hipY + 15, -16, hipY + 12);
      ctx.closePath();
      ctx.fillStyle = L.bottom; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.5;
      for (const px of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(px * 0.7, hipY - 1); ctx.lineTo(px, hipY + 12); ctx.stroke(); }
    }

    // torso (stylish K-POP stage outfit)
    ctx.beginPath();
    ctx.moveTo(-12, shY); ctx.quadraticCurveTo(0, shY - 3, 12, shY);
    ctx.lineTo(13, hipY + 1); ctx.quadraticCurveTo(0, hipY + 4, -13, hipY + 1);
    ctx.closePath();
    ctx.fillStyle = L.top; ctx.fill();
    ctx.save(); ctx.clip();
    if (L.outfit === 'jacket') {
      // inner white/accent tee + open cropped stage jacket
      ctx.fillStyle = L.inner; ctx.fillRect(-5, shY - 2, 10, 36);
      ctx.fillStyle = L.accent; ctx.fillRect(-6, shY - 2, 2, 36); ctx.fillRect(4, shY - 2, 2, 36);
    } else if (L.outfit === 'blazer') {
      // stage blazer with V-neck shirt & tie/ribbon
      ctx.beginPath(); ctx.moveTo(-6, shY - 2); ctx.lineTo(0, shY + 13); ctx.lineTo(6, shY - 2); ctx.closePath();
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.fillStyle = L.accent; ctx.beginPath(); ctx.moveTo(-2.5, shY + 2); ctx.lineTo(2.5, shY + 2); ctx.lineTo(0, shY + 16); ctx.closePath(); ctx.fill();
    } else if (L.outfit === 'hoodie') {
      // sporty stripe across chest + hood drawstrings
      ctx.fillStyle = L.accent; ctx.fillRect(-16, shY + 12, 32, 6);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-3, shY + 2); ctx.lineTo(-3, shY + 14); ctx.moveTo(3, shY + 2); ctx.lineTo(3, shY + 14); ctx.stroke();
    } else {
      // Y2K crop top with metallic belt/chain accent
      ctx.fillStyle = L.accent; ctx.fillRect(-16, hipY - 5, 32, 5);
    }
    ctx.fillStyle = 'rgba(20,10,35,0.16)'; ctx.fillRect(6, shY - 4, 12, 40);
    ctx.restore();
    ctx.strokeStyle = OL; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke();

    // choker / collar
    ctx.fillStyle = L.skin; ctx.fillRect(-3.5, shY - 7, 7, 8);
    if (L.acc === 'choker') { ctx.fillStyle = L.accent; ctx.fillRect(-4.5, shY - 4, 9, 3); }

    // arms + hands
    limb(ctx, -12, shY + 4, hL[0], hL[1], 6.4, L.top);
    limb(ctx, 12, shY + 4, hR[0], hR[1], 6.4, L.top);
    ell(ctx, hL[0], hL[1], 4.2, 4.2, L.skin, OL, 0, 2);
    ell(ctx, hR[0], hR[1], 4.2, 4.2, L.skin, OL, 0, 2);

    // ears + silver hoop/star earrings
    ell(ctx, -20.5, hy + 4, 3.5, 4.6, L.skin, OL, 0, 2);
    ell(ctx, 20.5, hy + 4, 3.5, 4.6, L.skin, OL, 0, 2);
    if (L.earring) {
      ctx.strokeStyle = '#e8ecf8'; ctx.lineWidth = 1.7;
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 21, hy + 10, 2.8, 0, TAU); ctx.stroke(); }
    }

    // sleek idol head (slightly tapered chin)
    ctx.beginPath();
    ctx.moveTo(-21, hy - 2);
    ctx.bezierCurveTo(-21, hy - 23, 21, hy - 23, 21, hy - 2);
    ctx.bezierCurveTo(21, hy + 15, 10, hy + 21, 0, hy + 21);
    ctx.bezierCurveTo(-10, hy + 21, -21, hy + 15, -21, hy - 2);
    ctx.closePath();
    ctx.fillStyle = L.skin; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2.4; ctx.stroke();

    // sparkling K-POP idol eyes (colored iris + lash + double catchlight)
    const ey = hy + 3;
    if (blinking(o.t, L.seed)) {
      ctx.strokeStyle = OL; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 7.5, ey + 1, 3.8, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke(); }
    } else {
      for (const sx of [-1, 1]) {
        ell(ctx, sx * 7.5, ey, 3.8, 4.8, OL);
        ell(ctx, sx * 7.5, ey + 1.2, 2.4, 2.5, L.eyeColor);
        ell(ctx, sx * 7.5 + 1.2, ey - 1.8, 1.5, 1.5, '#ffffff');
        ell(ctx, sx * 7.5 - 1.1, ey + 1.6, 0.8, 0.8, '#ffffff');
        // crisp upper lash flick
        ctx.strokeStyle = OL; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(sx * 4, ey - 4.4); ctx.quadraticCurveTo(sx * 8, ey - 5.6, sx * 12, ey - 3.6); ctx.stroke();
      }
    }
    blush(ctx, hy + 10, 12.5);

    // cute glossy idol mouth
    if (o.pose === 'cheer') chibiMouth(ctx, 'open', 0, hy + 13);
    else {
      ctx.strokeStyle = '#c44d6b'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, hy + 11.5, 3.3, 0.18 * Math.PI, 0.82 * Math.PI); ctx.stroke();
    }

    // hair front layer + accessories
    kpopHairFront(ctx, L, hy);

    return { hand: hR, top: hy - (L.hair === 'beret' ? 35 : 27) };
  }

  // ---------- F: Thai traditional / Loy Krathong ----------
  const THAI_SILK = ['#e86898', '#f2b84b', '#4eb8b0', '#7e6bd6', '#d64550', '#4f86d6', '#3ca374', '#d97b48'];
  const THAI_SBAI = ['#ffd6e6', '#ffe9a6', '#d4f5ec', '#e5dcff', '#fff5dc', '#ffcad4', '#c9e8ff'];
  const THAI_GOLD = '#f4c44e';

  function drawF(ctx, L, o) {
    const sw = o.pose === 'walk' ? Math.sin(o.t * 8 + L.seed) : 0;
    const sway = Math.sin(o.t * 2.2 + L.seed) * 1.1;
    const hipY = -28, shY = -58, hy = -82;
    let hL = [-18, -32 + sway], hR = [18, -32 - sway];
    if (o.pose === 'walk') { hL = [-18 + sw * 4, -33]; hR = [18 + sw * 4, -33]; }
    if (o.pose === 'cheer') { const w = Math.sin(o.t * 11) * 3; hL = [-24, -78 + w]; hR = [24, -78 - w]; }
    if (o.pose === 'hold') hR = [18, -44];

    const footL = -6 + sw * 3.5, footR = 6 - sw * 3.5;
    const liftL = Math.max(0, sw) * 4, liftR = Math.max(0, -sw) * 4;

    // Back hair
    ctx.fillStyle = L.hairColor; ctx.strokeStyle = OL; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
    if (L.thaiGender === 'f') {
      if (L.thaiHair === 'bun') {
        ell(ctx, 0, hy - 25, 10, 9, L.hairColor, OL);
        // Gold hairpin (ปิ่น)
        ctx.strokeStyle = THAI_GOLD; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-12, hy - 28); ctx.lineTo(13, hy - 22); ctx.stroke();
        ell(ctx, 14, hy - 22, 3, 3, THAI_GOLD, OL, 0, 1.5);
      } else if (L.thaiHair === 'long') {
        ctx.beginPath();
        ctx.moveTo(-24, hy - 4); ctx.lineTo(-26, -34); ctx.quadraticCurveTo(0, -24, 26, -34); ctx.lineTo(24, hy - 4);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        ell(ctx, 16, hy + 8, 8, 13, L.hairColor, OL, -0.2);
      }
    }

    // Legs & Thai shoes
    if (L.thaiGender === 'f' && L.thaiBottom === 'sin') {
      // Feet peeking below long sinh skirt
      ell(ctx, footL - 1, -3 - liftL, 6, 3.8, L.shoe, OL, 0, 2.2);
      ell(ctx, footR + 1, -3 - liftR, 6, 3.8, L.shoe, OL, 0, 2.2);
      // Long Thai Phasinn (ผ้าซิ่น) with gold hem
      ctx.beginPath();
      ctx.moveTo(-12, hipY - 2); ctx.lineTo(12, hipY - 2);
      ctx.lineTo(15, -5); ctx.quadraticCurveTo(0, -2, -15, -5);
      ctx.closePath();
      ctx.fillStyle = L.bottom; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = THAI_GOLD; ctx.fillRect(-18, -11, 36, 4);
      ctx.fillStyle = shade(L.bottom, -0.22); ctx.fillRect(5, hipY - 4, 14, 30);
      ctx.restore();
      ctx.strokeStyle = OL; ctx.lineWidth = 2.4; ctx.stroke();
    } else {
      // Jong Kraben (โจงกระเบน) + white socks + shoes
      limb(ctx, -6, -18, footL, -4 - liftL, 6.5, L.thaiGender === 'm' ? '#f5f2fa' : L.skin);
      limb(ctx, 6, -18, footR, -4 - liftR, 6.5, L.thaiGender === 'm' ? '#f5f2fa' : L.skin);
      ell(ctx, footL - 1, -3 - liftL, 6.4, 4, L.shoe, OL, 0, 2.2);
      ell(ctx, footR + 1, -3 - liftR, 6.4, 4, L.shoe, OL, 0, 2.2);
      // Puffy Jong Kraben
      ctx.beginPath();
      ctx.moveTo(-13, hipY - 2); ctx.lineTo(13, hipY - 2);
      ctx.quadraticCurveTo(18, -14, 10, -11); ctx.lineTo(0, -14);
      ctx.lineTo(-10, -11); ctx.quadraticCurveTo(-18, -14, -13, hipY - 2);
      ctx.closePath();
      ctx.fillStyle = L.bottom; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(0, -14); ctx.stroke();
    }

    // Torso (Sbai for women / Raj Pattern jacket for men)
    if (L.thaiGender === 'f') {
      // Bare shoulders + strapless top + diagonal Sbai (สไบเฉียง)
      ctx.beginPath();
      ctx.moveTo(-12, shY + 2); ctx.quadraticCurveTo(0, shY - 1, 12, shY + 2);
      ctx.lineTo(13, hipY + 1); ctx.quadraticCurveTo(0, hipY + 4, -13, hipY + 1);
      ctx.closePath();
      ctx.fillStyle = L.skin; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2.4; ctx.stroke();

      // Sbai sash draped diagonally across torso
      ctx.beginPath();
      ctx.moveTo(-12, shY + 1); ctx.lineTo(-2, shY + 1);
      ctx.lineTo(13, hipY + 1); ctx.lineTo(-13, hipY + 1);
      ctx.closePath();
      ctx.fillStyle = L.top; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.strokeStyle = THAI_GOLD; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-3, shY); ctx.lineTo(14, hipY + 2); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = OL; ctx.lineWidth = 2.2; ctx.stroke();

      // Gold Thai belt (เข็มขัดทอง)
      ctx.fillStyle = THAI_GOLD; ctx.fillRect(-13, hipY - 3, 26, 4.5);
      ctx.strokeStyle = OL; ctx.lineWidth = 1.6; ctx.strokeRect(-13, hipY - 3, 26, 4.5);

      // Arms (bare skin + gold bangle)
      limb(ctx, -12, shY + 5, hL[0], hL[1], 6.4, L.skin);
      limb(ctx, 12, shY + 5, hR[0], hR[1], 6.4, L.skin);
      ell(ctx, hL[0], hL[1], 4.2, 4.2, L.skin, OL, 0, 2);
      ell(ctx, hR[0], hR[1], 4.2, 4.2, L.skin, OL, 0, 2);
    } else {
      // Men's Raj Pattern jacket (เสื้อราชปะแตน) with 5 gold buttons
      ctx.beginPath();
      ctx.moveTo(-13, shY); ctx.quadraticCurveTo(0, shY - 3, 13, shY);
      ctx.lineTo(14, hipY + 1); ctx.quadraticCurveTo(0, hipY + 4, -14, hipY + 1);
      ctx.closePath();
      ctx.fillStyle = L.top; ctx.fill(); ctx.strokeStyle = OL; ctx.lineWidth = 2.4; ctx.stroke();
      // Standing collar + waist sash
      ctx.fillStyle = L.top; ctx.fillRect(-5, shY - 5, 10, 6);
      ctx.strokeRect(-5, shY - 5, 10, 6);
      ctx.fillStyle = L.bottom; ctx.fillRect(-13.5, hipY - 4, 27, 5);
      for (let b = 0; b < 4; b++) ell(ctx, 0, shY + 5 + b * 5.5, 1.7, 1.7, THAI_GOLD);
      // Long sleeves
      limb(ctx, -13, shY + 4, hL[0], hL[1], 6.8, L.top);
      limb(ctx, 13, shY + 4, hR[0], hR[1], 6.8, L.top);
      ell(ctx, hL[0], hL[1], 4.2, 4.2, L.skin, OL, 0, 2);
      ell(ctx, hR[0], hR[1], 4.2, 4.2, L.skin, OL, 0, 2);
    }

    // Head + ears + face
    ell(ctx, -21, hy + 3, 3.8, 4.8, L.skin, OL, 0, 2.2);
    ell(ctx, 21, hy + 3, 3.8, 4.8, L.skin, OL, 0, 2.2);
    if (L.thaiGender === 'f') {
      ell(ctx, -21, hy + 8, 2.2, 2.2, THAI_GOLD);
      ell(ctx, 21, hy + 8, 2.2, 2.2, THAI_GOLD);
    }
    ell(ctx, 0, hy, 22, 20.5, L.skin, OL, 0, 2.4);
    chibiEyes(ctx, o, L, hy + 2.5, 7.8);
    blush(ctx, hy + 9.5, 13);
    chibiMouth(ctx, o.pose === 'cheer' ? 'open' : 'smile', 0, hy + 11.5);

    // Front hair + flower tucked behind ear
    ctx.fillStyle = L.hairColor; ctx.strokeStyle = OL; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-22, hy + (L.thaiGender === 'f' ? 6 : 2));
    ctx.bezierCurveTo(-26, hy - 29, 26, hy - 29, 22, hy + (L.thaiGender === 'f' ? 6 : 2));
    if (L.thaiGender === 'f') {
      ctx.lineTo(18, hy - 4); ctx.quadraticCurveTo(8, hy - 14, 0, hy - 14);
      ctx.quadraticCurveTo(-8, hy - 14, -18, hy - 4);
    } else {
      ctx.lineTo(19, hy - 5); ctx.lineTo(9, hy - 11); ctx.lineTo(2, hy - 6); ctx.lineTo(-8, hy - 12); ctx.lineTo(-19, hy - 5);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Frangipani / jasmine flower ornament for women
    if (L.thaiGender === 'f') {
      const fx = -16, fy = hy - 11;
      for (let p = 0; p < 5; p++) {
        const a = (p * TAU) / 5;
        ell(ctx, fx + Math.cos(a) * 4, fy + Math.sin(a) * 4, 3.2, 2.2, '#fff9e6', OL, a, 1.3);
      }
      ell(ctx, fx, fy, 2.2, 2.2, THAI_GOLD);
    }

    return { hand: hR, top: hy - (L.thaiGender === 'f' && L.thaiHair === 'bun' ? 35 : 26) };
  }

  // ---------- looks ----------
  const SKIN = ['#f9d7b9', '#f1c39b', '#e3ab80', '#c98a5a', '#9a6440'];
  const HAIR = ['#1f1a1c', '#3b2a20', '#5a3a24', '#8a5a32', '#c98a4b', '#2d2a4a', '#7a3b5a'];
  const TOPS = ['#e85d75', '#f4a259', '#ffd166', '#5cc8a8', '#4ea8de', '#7b6cf6', '#ef8fb5', '#f2f2f2', '#2f3e5c'];
  const MUTED = ['#e07a5f', '#81b29a', '#f2cc8f', '#3d5a80', '#98c1d9', '#b5838d', '#6d597a', '#ee964b', '#f4f1de'];
  const BOTTOMS = ['#2f3e5c', '#3c3c4a', '#5a4636', '#1f4e5f', '#6b4f7a', '#d8cbb5'];
  const PASTEL = ['#ffd6e0', '#ffe9a8', '#c8f0d8', '#cfe3ff', '#e3d4ff', '#ffd9b8', '#f6f1ea'];

  function makeLook(style, seed) {
    const r = rng(Math.imul(seed >>> 0, 2654435761) ^ style.charCodeAt(0));
    const L = { seed: seed % 1000, top: pick(r, TOPS), bottom: pick(r, BOTTOMS), topStyle: pick(r, ['tee', 'tee', 'stripe', 'overall']), shoe: pick(r, ['#2b2b35', '#f2f2f2', '#8a4b2a', '#d64545']), skin: pick(r, SKIN), hairColor: pick(r, HAIR), accent: pick(r, TOPS) };
    if (style === 'A') { L.hair = pick(r, ['short', 'spiky', 'bob', 'long', 'pony', 'bun']); L.glasses = r() < 0.15; }
    if (style === 'B') { L.hair = pick(r, ['short', 'long', 'bun', 'curly', 'cap']); L.top = pick(r, MUTED); L.accent = pick(r, MUTED); }
    if (style === 'C') { L.body = pick(r, PASTEL); L.acc = pick(r, ['beanie', 'cap', 'bow', 'sprout', 'ears', 'none']); }
    if (style === 'D') { L.species = pick(r, Object.keys(SPECIES)); L.fur = pick(r, SPECIES[L.species].fur); L.muzzle = SPECIES[L.species].muzzle; }
    if (style === 'E') {
      L.skin = pick(r, KPOP_SKIN);
      L.hairColor = pick(r, KPOP_HAIR);
      L.hair = pick(r, ['comma', 'wolf', 'twintail', 'hime', 'bob', 'beret']);
      L.top = pick(r, KPOP_OUTFIT);
      L.inner = pick(r, ['#ffffff', '#1b1826', '#ffd6ea']);
      L.accent = pick(r, KPOP_ACCENT);
      L.outfit = pick(r, ['jacket', 'blazer', 'hoodie', 'crop']);
      L.bottomType = L.hair === 'twintail' || L.hair === 'hime' || r() < 0.45 ? 'skirt' : 'pants';
      L.bottom = pick(r, ['#1d1a2b', '#2c3658', '#f2eff8', '#42284e', '#262630']);
      L.shoe = pick(r, ['#1c1926', '#f7f5fc', '#ff5ca8', '#7c5cff']);
      L.eyeColor = pick(r, ['#6f52d6', '#3d8be0', '#d4588a', '#3aa892', '#8c5a3c', '#5b6380']);
      L.acc = pick(r, ['clip', 'shades', 'choker', 'none']);
      L.earring = r() < 0.65;
    }
    if (style === 'F') {
      L.thaiGender = r() < 0.65 ? 'f' : 'm';
      L.thaiHair = pick(r, ['bun', 'long', 'half']);
      L.thaiBottom = r() < 0.65 ? 'sin' : 'jong';
      L.bottom = pick(r, THAI_SILK);
      L.top = L.thaiGender === 'f' ? pick(r, THAI_SBAI) : pick(r, ['#f8f6ef', '#fff2d6', '#e6f0ff', '#f3e8ff']);
      L.shoe = pick(r, ['#d8b25a', '#f2f0ea', '#4a3022']);
      L.hairColor = pick(r, ['#1a171c', '#2b1e1a', '#3d2a22']);
    }
    return L;
  }

  const DRAW = { A: drawA, B: drawB, C: drawC, D: drawD, E: drawE, F: drawF };
  function draw(ctx, style, look, x, y, s, o = {}) {
    const opts = { pose: o.pose || 'idle', t: o.t || 0 };
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * (o.facing || 1), s);
    const res = DRAW[style](ctx, look, opts);
    ctx.restore();
    return { hand: [x + res.hand[0] * s * (o.facing || 1), y + res.hand[1] * s], top: y + res.top * s };
  }

  window.Characters = {
    STYLES: {
      A: { name: 'ชิบิการ์ตูน' },
      B: { name: 'แฟลตมินิมอล' },
      C: { name: 'สติกเกอร์โมจิ' },
      D: { name: 'สัตว์มาสคอต' },
      E: { name: 'คนสไตล์เคป็อบ' },
      F: { name: 'ชุดไทยลอยกระทง' },
    },
    makeLook,
    draw,
  };
})();
