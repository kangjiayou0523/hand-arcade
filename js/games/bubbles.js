// 泡泡捏捏樂：60 秒內用「捏」的手勢把泡泡捏破。金色加分多、黑色扣分、彩虹泡泡加時間
import { BaseGame } from './base.js';
import { G } from '../core/gestures.js';
import { P_DROP, P_SPARK, P_RING, P_DOT } from '../fx/fx.js';

const TAU = Math.PI * 2;
const TYPES = {
  normal:  { pts: 10, colors: ['#22e6ff', '#ff3dd8', '#3dff8c', '#b48cff', '#5ad1ff'] },
  gold:    { pts: 50, colors: ['#ffe14d'] },
  black:   { pts: -30, colors: ['#2a1a3a'] },
  rainbow: { pts: 20, colors: ['#ffffff'] },
};

function makeSprite(type, color) {
  const S = 160, r = S * 0.42;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const ctx = c.getContext('2d');
  ctx.translate(S / 2, S / 2);
  if (type === 'black') {
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    g.addColorStop(0, '#5b4a6e'); g.addColorStop(0.7, '#160d22'); g.addColorStop(1, '#000000');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ff2d55'; ctx.lineWidth = 3; ctx.stroke();
    // 骷髏眼睛
    ctx.fillStyle = '#ff2d55';
    ctx.beginPath(); ctx.ellipse(-r * 0.28, -r * 0.05, r * 0.13, r * 0.17, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.28, -r * 0.05, r * 0.13, r * 0.17, 0, 0, TAU); ctx.fill();
    ctx.fillRect(-r * 0.25, r * 0.3, r * 0.5, r * 0.08);
  } else {
    const isRainbow = type === 'rainbow';
    const glow = ctx.createRadialGradient(0, 0, r * 0.85, 0, 0, r * 1.18);
    glow.addColorStop(0, color + '66'); glow.addColorStop(1, color + '00');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 1.18, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
    g.addColorStop(0, color + (type === 'gold' ? '40' : '10'));
    g.addColorStop(0.85, color + (type === 'gold' ? 'aa' : '66'));
    g.addColorStop(1, color + 'ee');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    if (isRainbow) {
      const hues = ['#ff3b5c', '#ffb21c', '#ffe14d', '#3dff8c', '#22e6ff', '#b48cff'];
      ctx.lineWidth = r * 0.09;
      hues.forEach((h, i) => { ctx.strokeStyle = h; ctx.beginPath(); ctx.arc(0, 0, r * (0.95 - i * 0.09), Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); });
      ctx.fillStyle = '#fff'; ctx.font = `900 ${r * 0.55}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('+3', 0, r * 0.3);
    }
    // 薄膜的彩虹反光
    const film = ctx.createLinearGradient(-r, -r, r, r);
    film.addColorStop(0, 'rgba(255,80,200,0.25)'); film.addColorStop(0.5, 'rgba(80,255,200,0.15)'); film.addColorStop(1, 'rgba(80,150,255,0.25)');
    ctx.strokeStyle = film; ctx.lineWidth = r * 0.12;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, TAU); ctx.stroke();
    if (type === 'gold') {
      ctx.fillStyle = '#fff6b0'; ctx.font = `900 ${r * 0.8}px system-ui`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('★', 0, r * 0.05);
    }
  }
  // 高光
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(-r * 0.4, -r * 0.45, r * 0.2, r * 0.11, -0.7, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.arc(r * 0.45, r * 0.4, r * 0.06, 0, TAU); ctx.fill();
  return { c, scale: r };
}

export class BubbleGame extends BaseGame {
  get id() { return 'bubbles'; }

  constructor(app) {
    super(app);
    this.timeLimit = 60;
    this.music = 'bubbles';
    this.tint = [255, 61, 216];
  }

  introHTML() {
    return `
      <p class="intro-text">泡泡會從下方飄上來，把<b>拇指和食指靠近「捏」</b>在泡泡上就能捏破！<br>限時 60 秒，越小的泡泡分數越高。</p>
      <div class="gesture-list">
        <div><b>🤏</b>捏破泡泡</div>
        <div><b style="color:#ffe14d">★</b>金色 +50</div>
        <div><b>💀</b>黑色 −30</div>
        <div><b>🌈</b>彩虹 +3 秒</div>
      </div>
      <div class="btn-row"><button class="btn btn-primary btn-xl" data-start="go">開始捏捏</button></div>`;
  }

  setup() {
    this.sprites = {
      gold: makeSprite('gold', '#ffe14d'),
      black: makeSprite('black', '#000000'),
      rainbow: makeSprite('rainbow', '#ffffff'),
      normal: TYPES.normal.colors.map((c) => makeSprite('normal', c)),
    };
    this.bubbles = [];
    this.spawnT = 0;
    this.combo = 0;
    this.lastPop = -9;
    this.stats = { popped: 0, gold: 0, black: 0, maxCombo: 0, misses: 0 };
    this.pinchFx = [];
    this.onInput('pinch', (e) => this.onPinch(e.hand));
    // 開場先放幾顆，畫面不會空空的
    for (let i = 0; i < 6; i++) this.spawn(this.H * (0.3 + Math.random() * 0.6));
  }

  spawn(y) {
    const { W, H } = this;
    const unit = Math.min(W, H);
    const tl = this.time;
    const roll = Math.random();
    let type = 'normal';
    const blackP = Math.min(0.22, 0.08 + tl * 0.002);
    if (roll < 0.1) type = 'gold';
    else if (roll < 0.1 + blackP) type = 'black';
    else if (roll < 0.13 + blackP && tl > 10) type = 'rainbow';
    const ni = (Math.random() * TYPES.normal.colors.length) | 0;
    const r = unit * (type === 'gold' ? 0.05 + Math.random() * 0.03 : 0.045 + Math.random() * 0.075);
    this.bubbles.push({
      type, r, x: W * (0.08 + Math.random() * 0.84), y: y ?? H + r,
      vy: -(H * (0.08 + Math.random() * 0.1) * (1 + tl / 90)),
      phase: Math.random() * TAU, wob: 10 + Math.random() * 25, wobF: 0.8 + Math.random() * 1.2,
      sprite: type === 'normal' ? this.sprites.normal[ni] : this.sprites[type],
      color: type === 'normal' ? TYPES.normal.colors[ni] : TYPES[type].colors[0],
      born: this.time, dead: false, scaleIn: 0,
    });
  }

  tick(dt) {
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawn();
      this.spawnT = Math.max(0.22, 0.75 - this.time * 0.008) * (0.6 + Math.random() * 0.8);
    }
    for (const b of this.bubbles) {
      b.y += b.vy * dt;
      b.phase += dt * b.wobF;
      b.scaleIn = Math.min(1, b.scaleIn + dt * 3);
      if (b.y < -b.r * 2) b.dead = true;
    }
    this.bubbles = this.bubbles.filter((b) => !b.dead);
    if (this.time - this.lastPop > 1.4) this.combo = 0;
    for (const p of this.pinchFx) p.t += dt;
    this.pinchFx = this.pinchFx.filter((p) => p.t < 0.4);
  }

  bx(b) { return b.x + Math.sin(b.phase) * b.wob; }

  onPinch(hand) {
    if (this.state !== 'play' || this.app.paused) return;
    const x = hand.pinchPt.x, y = hand.pinchPt.y;
    this.pinchFx.push({ x, y, t: 0, color: hand.color });
    let best = null, bestD = Infinity;
    const tol = Math.max(14, Math.min(this.W, this.H) * 0.025);
    for (const b of this.bubbles) {
      const d = Math.hypot(this.bx(b) - x, b.y - y);
      if (d < b.r + tol && d < bestD) { best = b; bestD = d; }
    }
    if (!best) {
      this.stats.misses++;
      this.app.audio.sfx('pinch_miss');
      return;
    }
    this.pop(best);
  }

  pop(b) {
    const { app } = this;
    b.dead = true;
    const x = this.bx(b), y = b.y;
    const fx = app.fx;
    if (b.type === 'black') {
      this.stats.black++;
      this.combo = 0;
      this.addScore(TYPES.black.pts, x, y, '#ff4d6a');
      fx.burst(x, y, 30, { colors: ['#3a2a4a', '#120a1a', '#ff2d55'], speed: 260, life: 1.0, size: 9, type: P_DOT, drag: 2, glow: false });
      fx.flash('80,0,40', 0.35);
      fx.addShake(10);
      fx.vibrate([50, 30, 50]);
      app.audio.sfx('bad');
      return;
    }
    this.combo = this.time - this.lastPop < 1.4 ? this.combo + 1 : 1;
    this.lastPop = this.time;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo);
    fx.setCombo(this.combo);
    const unit = Math.min(this.W, this.H);
    let pts = TYPES[b.type].pts;
    if (b.type === 'normal') pts = Math.round(10 + (0.12 - b.r / unit) * 160); // 越小越多分
    const mult = this.combo >= 3 ? 1 + Math.min(this.combo, 10) * 0.1 : 1;
    pts = Math.round(pts * mult);
    this.addScore(pts, x, y - b.r, b.type === 'gold' ? '#ffe14d' : '#ffffff');
    this.stats.popped++;
    app.store.data.stats.bubblesPopped++;
    if (this.stats.popped >= 50) app.achievements.unlock('bubble_50');
    if (b.type === 'gold') {
      this.stats.gold++;
      if (this.stats.gold >= 10) app.achievements.unlock('bubble_gold');
      fx.burst(x, y, 30, { colors: ['#ffe14d', '#fff6b0', '#ffffff'], speed: 420, life: 0.8, size: 3, type: P_SPARK });
      app.audio.sfx('gold');
    }
    if (b.type === 'rainbow') {
      this.timeLimit += 3;
      fx.floatText(x, y - b.r - 30, '+3 秒', '#3dff8c', 30);
      fx.burst(x, y, 36, { colors: ['#ff3b5c', '#ffb21c', '#ffe14d', '#3dff8c', '#22e6ff', '#b48cff'], speed: 420, life: 0.9, size: 3.5, type: P_SPARK });
      app.audio.sfx('power');
    }
    const col = b.color || '#22e6ff';
    fx.emit(x, y, { color: col, type: P_RING, size: b.r * 0.8, life: 0.4 });
    fx.emit(x, y, { color: '#ffffff', type: P_RING, size: b.r * 0.5, life: 0.25 });
    fx.burst(x, y, 16, { colors: [col, '#ffffff'], speed: 260 + b.r * 3, life: 0.6, size: 3, type: P_DROP, g: 500, drag: 2 });
    fx.addShake(2);
    fx.vibrate(12);
    app.audio.sfx('pop', { pitch: 1.6 - Math.min(1, b.r / (unit * 0.12)) * 0.8 });
  }

  onFinish() {
    if (this.stats.popped >= 30 && this.stats.black === 0) this.app.achievements.unlock('bubble_clean');
  }

  finish(o) {
    super.finish(o || {
      title: '時間到！',
      lines: [['捏破泡泡', `${this.stats.popped} 顆`], ['金色泡泡', `${this.stats.gold} 顆`], ['黑色泡泡', `${this.stats.black} 顆`], ['最高連擊', `${this.stats.maxCombo}`]],
    });
  }

  render(ctx) {
    for (const b of this.bubbles) {
      const x = this.bx(b);
      const s = b.r / b.sprite.scale * (0.4 + b.scaleIn * 0.6);
      const sq = 1 + Math.sin(b.phase * 2.3) * 0.04;
      const size = b.sprite.c.width * s;
      ctx.drawImage(b.sprite.c, x - size * sq / 2, b.y - size / sq / 2, size * sq, size / sq);
    }
  }

  drawOverlay(ctx) {
    if (this.state !== 'play') return;
    // 每隻手的「捏」準星：拇指與食指越近，圈越小
    for (const h of this.app.input.present()) {
      const k = Math.max(0, Math.min(1, (h.pinchDist - 0.25) / 0.9));
      const R = 10 + k * 30;
      const pinching = h.gesture === G.PINCH;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = pinching ? '#ffffff' : h.color;
      ctx.lineWidth = pinching ? 4 : 2;
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(h.pinchPt.x, h.pinchPt.y, R, 0, TAU); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(h.view[4].x, h.view[4].y); ctx.lineTo(h.view[8].x, h.view[8].y);
      ctx.globalAlpha = 0.5; ctx.stroke();
      ctx.restore();
    }
    for (const p of this.pinchFx) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = 1 - p.t / 0.4;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, 8 + p.t * 120, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }
}
