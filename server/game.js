// Game state for one live room: players, shops, rounds, gifts.
// Input: standard events {type: 'chat'|'like'|'gift', user:{id,name}, text?, count?, coins?}
// Output (via emit): {type:'state', state} snapshots and {type:'fx', fx} one-off effects.

const PALETTE = ['#ff6b6b', '#ffd166', '#06d6a0', '#4cc9f0', '#b388ff', '#ff8fab', '#f4a261', '#90be6d', '#f72585', '#4895ef'];
const segmenter = new Intl.Segmenter('th', { granularity: 'grapheme' });
const THAI_DIGITS = { '๑': '1', '๒': '2', '๓': '3', '๔': '4', '๕': '5', '๖': '6', '๗': '7', '๘': '8', '๙': '9' };

function hash(str) {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}

// First visible letter of a name. Thai leading vowels (เ แ โ ใ ไ) are skipped so "เจมส์" shows "จ".
function initialOf(name) {
  const g = [...segmenter.segment(name.trim())].map((s) => s.segment);
  if (!g.length) return '?';
  if (/^[เแโใไ]$/.test(g[0]) && g[1]) return g[1];
  return g[0].toUpperCase();
}

export class Game {
  constructor(theme, emit) {
    this.t = theme;
    this.emit = emit;
    this.tiers = [...theme.giftTiers].sort((a, b) => a.min - b.min);
    this.players = new Map();
    this.liveCoins = new Map(); // whole-live totals: id -> {name, coins}
    this.hype = 0;
    this.lastSnap = 0;
    this.hall = []; // center mode: last centers of the live, newest first
    this.centerId = null;
    this.reset();
    this.timer = setInterval(() => this.tick(), 250);
  }

  // New theme: teams change, so everyone's pick is cleared and the round starts over.
  // Viewers, crowns and whole-live totals are kept.
  setTheme(theme) {
    this.t = theme;
    this.tiers = [...theme.giftTiers].sort((a, b) => a.min - b.min);
    for (const p of this.players.values()) { p.shop = null; p.stageUntil = 0; }
    this.reset();
  }

  reset() {
    this.shops = this.t.shops.map(() => ({ score: 0 }));
    this.roundCoins = new Map();
    this.boost = null;
    this.winner = null;
    this.setPhase('idle');
    if (this.endless) this.startBattle();
  }

  setPhase(phase) {
    this.phase = phase;
    this.phaseStart = Date.now();
    this.phaseEnds = this.phaseStart + this.phaseSec(phase) * 1000;
    this.dirty = true;
  }

  // Round length chosen on the control page overrides the theme's battle time.
  // 0 = endless: one long round with no timer and no break.
  get endless() {
    return this.battleSec === 0;
  }

  phaseSec(phase) {
    if (phase === 'battle' && this.endless) return Infinity;
    return phase === 'battle' && this.battleSec ? this.battleSec : this.t.timing[phase];
  }

  // Applies to the round in progress too: it ends at its start + the new length
  // (at least 10 s from now, so a shorter setting doesn't cut it off instantly).
  // Switching to endless starts the long round right away if we are on a break.
  setBattleSeconds(sec) {
    this.battleSec = sec;
    if (this.endless) {
      if (this.phase === 'battle') { this.phaseEnds = Infinity; this.dirty = true; } else this.startBattle();
      return;
    }
    if (this.phase === 'battle') {
      this.phaseEnds = Math.max(Date.now() + 10000, this.phaseStart + sec * 1000);
      this.dirty = true;
    }
  }

  skipPhase() {
    this.phaseEnds = Date.now();
    this.tick();
  }

  get multiplier() {
    return this.phase === 'battle' && this.phaseEnds - Date.now() <= this.t.timing.doubleLast * 1000 ? 2 : 1;
  }

  fx(effect) {
    this.emit({ type: 'fx', fx: effect });
  }

  // Center mode (K-pop): no team scores; each viewer collects their own points and
  // the Top N stand on stage, #1 in the center. Points start over every round.
  get center() {
    return this.t.mode === 'center';
  }

  // Highest points first; on a tie, whoever got there first keeps the spot.
  rankList() {
    return [...this.roundCoins.values()].filter((x) => x.pts > 0).sort((a, b) => b.pts - a.pts || a.at - b.at);
  }

  // This round's supporters in order: points in center mode, coins otherwise.
  roundOrder() {
    if (this.center) return this.rankList();
    return [...this.roundCoins.values()].sort((a, b) => b.coins - a.coins);
  }

  // After a gift: tell the scene (and the voice) when the sender climbed within the Top 5.
  // Center mode's #1 has its own "center" event, so it is skipped here.
  emitRankUp(p, before) {
    const order = this.roundOrder();
    const after = order.findIndex((x) => x.id === p.id);
    if (after < 0 || after > 4 || (before >= 0 && after >= before)) return;
    if (this.center && after === 0) return;
    const prev = order[after + 1] && order[after + 1].id !== p.id ? order[after + 1].name : null;
    this.fx({ kind: 'rank', id: p.id, name: p.name, rank: after + 1, entered: before < 0 || before > 4, prev });
  }

  startBattle() {
    this.doubleSaid = false;
    this.shops.forEach((s) => (s.score = 0));
    this.roundCoins.clear();
    for (const pl of this.players.values()) pl.likeBank = 0;
    this.centerId = null;
    this.winner = null;
    this.setPhase('battle');
    this.fx({ kind: 'phase', phase: 'battle' });
  }

  // In endless mode "skip" still announces a winner, then a new long round starts without the break.
  nextPhase() {
    if (this.phase === 'idle') {
      this.startBattle();
    } else if (this.phase === 'battle' && this.center) {
      const top = this.rankList()[0];
      if (top) {
        const p = this.players.get(top.id);
        if (p) p.crownUntil = Date.now() + this.t.effects.crownMin * 60000;
        this.hall = [{ name: top.name, pts: top.pts }, ...this.hall].slice(0, 5);
      }
      this.winner = null;
      this.setPhase('result');
      this.fx({ kind: 'winner', shop: null, center: top ? { id: top.id, name: top.name, pts: top.pts } : null });
    } else if (this.phase === 'battle') {
      const max = Math.max(...this.shops.map((s) => s.score));
      this.winner = max > 0 ? this.shops.findIndex((s) => s.score === max) : null;
      this.boost = null;
      this.setPhase('result');
      this.fx({ kind: 'winner', shop: this.winner });
    } else if (this.endless) {
      this.startBattle();
    } else {
      this.setPhase('idle');
    }
  }

  tick() {
    const now = Date.now();
    if (now >= this.phaseEnds) this.nextPhase();
    if (this.multiplier > 1 && !this.doubleSaid) { this.doubleSaid = true; this.fx({ kind: 'double' }); }
    if (this.boost && now >= this.boost.until) {
      this.boost = null;
      this.dirty = true;
    }
    for (const p of this.players.values()) {
      if (p.stageUntil && now >= p.stageUntil) { p.stageUntil = 0; this.dirty = true; }
      if (p.crownUntil && now >= p.crownUntil) { p.crownUntil = 0; this.dirty = true; }
    }
    this.prune(now);
    if (this.dirty || now - this.lastSnap > 1000) {
      this.emit({ type: 'state', state: this.snapshot() });
      this.dirty = false;
      this.lastSnap = now;
    }
  }

  // Quiet viewers walk out; gifters stay longer. Over the cap, the quietest leave first.
  prune(now) {
    const L = this.t.limits;
    for (const [id, p] of this.players) {
      const ttl = (p.gifted ? L.idleGiftedSec : L.idleSec) * 1000;
      if (now - p.lastActive > ttl && !p.stageUntil) this.removePlayer(id);
    }
    const excess = this.players.size - L.maxOnScreen;
    if (excess > 0) {
      const order = [...this.players.values()]
        .filter((p) => !p.stageUntil)
        .sort((a, b) => (a.crownUntil ? 1 : 0) - (b.crownUntil ? 1 : 0) || a.lastActive - b.lastActive);
      order.slice(0, excess).forEach((p) => this.removePlayer(p.id));
    }
  }

  // Test helper: empty the scene (whole-live totals and the hall of fame stay).
  clearPlayers() {
    this.players.clear();
    this.roundCoins.clear();
    this.centerId = null;
    this.dirty = true;
  }

  removePlayer(id) {
    this.players.delete(id);
    this.dirty = true;
  }

  ensurePlayer(user) {
    let p = this.players.get(user.id);
    if (!p) {
      const h = hash(user.id);
      p = {
        id: user.id,
        name: user.name,
        initial: initialOf(user.name),
        color: PALETTE[h % PALETTE.length],
        avatar: user.avatar || '',
        shop: null,
        lastActive: Date.now(),
        lastBubble: 0,
        lastAct: 0,
        gifted: false,
        crownUntil: 0,
        stageUntil: 0,
      };
      this.players.set(user.id, p);
      // Send the new character before any effect that refers to it.
      this.emit({ type: 'state', state: this.snapshot() });
      this.lastSnap = Date.now();
      this.fx({ kind: 'join', id: p.id, name: p.name });
    } else if (user.avatar && user.avatar !== p.avatar) {
      // Picture links from TikTok expire; keep the newest one.
      p.avatar = user.avatar;
      this.dirty = true;
    }
    return p;
  }

  handle(ev) {
    const now = Date.now();
    if (ev.type === 'like') {
      // Tapping hearts also brings the viewer into the scene (many viewers only tap hearts).
      const p = this.ensurePlayer(ev.user);
      p.lastActive = now;
      this.fx({ kind: 'hearts', id: p ? p.id : null, count: Math.min(ev.count, 8) });
      this.addHype(ev.count);
      this.onLikes(p, ev.count, now);
      return;
    }
    // A viewer entering the live walks into the scene too (with their profile picture).
    const p = this.ensurePlayer(ev.user);
    p.lastActive = now;
    if (ev.type === 'join') return;
    if (ev.type === 'follow') {
      this.fx({ kind: 'follow', id: p.id, name: p.name });
      return;
    }
    if (ev.type === 'chat') this.onChat(p, ev.text, now);
    else if (ev.type === 'gift') this.onGift(p, ev.coins, now);
  }

  addHype(n) {
    this.hype += n;
    if (this.hype >= this.t.hypeGoal) {
      this.hype = 0;
      this.fx({ kind: 'fireworks', reason: 'hype' });
    }
    this.dirty = true;
  }

  pickShop(p, idx) {
    if (p.shop === idx) return;
    p.shop = idx;
    this.dirty = true;
    this.fx({ kind: 'pick', id: p.id, shop: idx });
  }

  onChat(p, raw, now) {
    const text = raw.trim().replace(/[๑-๙]/g, (d) => THAI_DIGITS[d]);
    const L = this.t.limits;
    const num = /^([1-9])$/.exec(text);
    if (num && Number(num[1]) <= this.shops.length) {
      this.pickShop(p, Number(num[1]) - 1);
      return;
    }
    // Each theme has its own command words ("ชิม", "เชียร์", "แชนท์"…); the character holds the action's emoji.
    const action = (this.t.actions || []).find((a) => text.startsWith(a.word));
    if (action) {
      if (now - p.lastAct < L.actCooldownMs) return;
      p.lastAct = now;
      this.fx({ kind: 'act', id: p.id, emoji: action.emoji });
      return;
    }
    if (now - p.lastBubble < L.chatCooldownMs) return;
    p.lastBubble = now;
    const short = [...segmenter.segment(text)].slice(0, 28).map((s) => s.segment).join('');
    this.fx({ kind: 'say', id: p.id, text: short });
  }

  // Hearts count too: every likesPerPoint taps (default 100) = 1 point, only during the battle.
  // The ×2 of the last 30 s (and the viewer's own boost in K-pop) applies like it does to gifts.
  onLikes(p, count, now) {
    if (this.phase !== 'battle') return;
    const per = this.t.likesPerPoint || 100;
    p.likeBank = (p.likeBank || 0) + count;
    const n = Math.floor(p.likeBank / per);
    if (!n) return;
    p.likeBank -= n * per;
    const before = this.roundOrder().findIndex((x) => x.id === p.id);
    if (this.center) {
      const pts = n * this.multiplier * (p.boostUntil > now ? 2 : 1);
      this.addCenterPoints(p, pts, now);
      this.checkCenter(pts, p, before);
    } else {
      if (p.shop === null) return; // no team yet: nothing to add the point to
      const pts = n * this.multiplier * (this.boost && this.boost.shop === p.shop ? 2 : 1);
      this.shops[p.shop].score += pts;
      const rc = this.roundCoins.get(p.id) || { id: p.id, name: p.name, avatar: p.avatar, coins: 0, pts: 0 };
      rc.pts = (rc.pts || 0) + pts;
      this.roundCoins.set(p.id, rc);
    }
    this.dirty = true;
  }

  addCenterPoints(p, pts, now) {
    const rc = this.roundCoins.get(p.id) || { id: p.id, name: p.name, avatar: p.avatar, coins: 0, pts: 0, at: 0 };
    rc.pts += pts;
    rc.at = now;
    this.roundCoins.set(p.id, rc);
    return rc;
  }

  // Someone new took #1: the scene plays "CENTER CHANGE!"; otherwise maybe a rank-up.
  checkCenter(pts, p, before) {
    const lead = this.rankList()[0];
    if (lead && lead.id !== this.centerId) {
      const first = this.centerId === null;
      const prev = first ? null : this.roundCoins.get(this.centerId)?.name || null;
      this.centerId = lead.id;
      this.fx({ kind: 'center', id: lead.id, name: lead.name, first, prev });
    } else if (pts) this.emitRankUp(p, before);
  }

  onCenterGift(p, coins, now) {
    const E = this.t.effects;
    p.gifted = true;
    const before = this.roundOrder().findIndex((x) => x.id === p.id);
    let tier = 0;
    this.tiers.forEach((t, i) => { if (coins >= t.min) tier = i; });
    // 1 coin = pointsPerCoin points (10); ×2 in the last 30 s and ×2 again during the viewer's own boost.
    const boost = p.boostUntil > now ? 2 : 1;
    const pts = this.phase === 'battle' ? coins * (this.t.pointsPerCoin || 10) * this.multiplier * boost : 0;
    if (pts) this.addCenterPoints(p, pts, now).coins += coins;
    const lc = this.liveCoins.get(p.id) || { id: p.id, name: p.name, avatar: p.avatar, coins: 0 };
    lc.coins += coins;
    this.liveCoins.set(p.id, lc);
    if (tier >= 4) {
      p.crownUntil = now + E.crownMin * 60000;
      if (this.phase === 'battle') p.boostUntil = now + E.boostSec * 1000;
    }
    this.fx({ kind: 'gift', id: p.id, name: p.name, shop: p.shop, coins, tier, pts });
    this.checkCenter(pts, p, before);
    this.addHype(coins * this.t.hypePerCoin);
    this.dirty = true;
  }

  onGift(p, coins, now) {
    if (this.center) return this.onCenterGift(p, coins, now);
    const E = this.t.effects;
    const before = this.roundOrder().findIndex((x) => x.id === p.id);
    p.gifted = true;
    // A gifter with no shop joins the shop that is furthest behind.
    if (p.shop === null) {
      const min = Math.min(...this.shops.map((s) => s.score));
      this.pickShop(p, this.shops.findIndex((s) => s.score === min));
    }
    let tier = 0;
    this.tiers.forEach((t, i) => { if (coins >= t.min) tier = i; });

    const boosted = this.boost && this.boost.shop === p.shop ? 2 : 1;
    const pts = this.phase === 'battle' ? coins * this.t.pointsPerCoin * this.multiplier * boosted : 0;
    if (pts) {
      this.shops[p.shop].score += pts;
      const rc = this.roundCoins.get(p.id) || { id: p.id, name: p.name, avatar: p.avatar, coins: 0 };
      rc.coins += coins;
      this.roundCoins.set(p.id, rc);
    }
    const lc = this.liveCoins.get(p.id) || { id: p.id, name: p.name, avatar: p.avatar, coins: 0 };
    lc.coins += coins;
    this.liveCoins.set(p.id, lc);

    // Higher tiers include the lower tiers' effects.
    if (tier >= 3) {
      const onStage = [...this.players.values()].filter((x) => x.stageUntil && x.id !== p.id).sort((a, b) => a.stageUntil - b.stageUntil);
      while (onStage.length >= E.stageSlots) onStage.shift().stageUntil = 0;
      p.stageUntil = now + E.stageSec * 1000;
    }
    if (tier >= 4) {
      p.crownUntil = now + E.crownMin * 60000;
      if (this.phase === 'battle') this.boost = { shop: p.shop, until: now + E.boostSec * 1000 };
    }
    this.fx({ kind: 'gift', id: p.id, name: p.name, shop: p.shop, coins, tier, pts });
    if (pts) this.emitRankUp(p, before);
    this.addHype(coins * this.t.hypePerCoin);
  }

  // Up to 16: the K-pop stage can hold that many supporters; other scenes show the first 5.
  topOf(map) {
    return [...map.values()].filter((x) => x.coins > 0).sort((a, b) => b.coins - a.coins).slice(0, 16)
      .map((x) => ({ ...x, avatar: this.players.get(x.id)?.avatar || x.avatar || '' }));
  }

  snapshot() {
    const now = Date.now();
    const live = this.phase === 'idle';
    return {
      phase: this.phase,
      remainingMs: Number.isFinite(this.phaseEnds) ? Math.max(0, this.phaseEnds - now) : 0,
      endless: this.endless && this.phase === 'battle',
      multiplier: this.multiplier,
      shops: this.shops.map((s) => s.score),
      boost: this.boost ? { shop: this.boost.shop, remainingMs: this.boost.until - now } : null,
      winner: this.winner,
      hype: this.hype,
      hypeGoal: this.t.hypeGoal,
      topLabel: live && !this.center ? 'ทั้งไลฟ์' : 'รอบนี้',
      // Center mode always shows this round's points, so the break keeps the last round's stage.
      top: this.center
        ? this.rankList().slice(0, 16).map((x) => ({ id: x.id, name: x.name, avatar: this.players.get(x.id)?.avatar || x.avatar || '', coins: x.pts }))
        : this.topOf(live ? this.liveCoins : this.roundCoins),
      centerMode: this.center,
      hall: this.hall,
      totalCoins: [...this.liveCoins.values()].reduce((s, x) => s + x.coins, 0),
      players: [...this.players.values()].map((p) => ({
        id: p.id,
        name: p.name,
        initial: p.initial,
        color: p.color,
        avatar: p.avatar,
        shop: p.shop,
        crown: !!p.crownUntil,
        stage: !!p.stageUntil,
      })),
    };
  }
}
