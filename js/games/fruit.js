// 光刃切水果：指尖快速揮過水果切開；炸彈扣命；同一刀切多顆＝多切加分；連續切＝COMBO
import { BaseGame } from './base.js';
import { buildFruitSprites, FRUITS, FRUIT_KEYS } from './fruitart.js';
import { P_DROP, P_SPARK, P_SHARD, P_RING } from '../fx/fx.js';

const TAU = Math.PI * 2;

function segCircle(ax, ay, bx, by, cx, cy, r) {
  const dx = bx - ax, dy = by - ay;
  const l2 = dx * dx + dy * dy || 1;
  let t = ((cx - ax) * dx + (cy - ay) * dy) / l2;
  t = Math.max(0, Math.min(1, t));
  const px = ax + dx * t - cx, py = ay + dy * t - cy;
  return px * px + py * py <= r * r;
}

export class FruitGame extends BaseGame {
  get id() { return 'fruit'; }

  constructor(app) {
    super(app);
    this.maxLives = 3;
    this.music = 'fruit';
    this.tint = [61, 255, 140];
    this.trailBoost = 1.7;
    this.dual = false;
  }

  introHTML() {
    return `
      <p class="intro-text">水果會從下方拋上來，用<b>食指指尖快速揮過</b>就能切開！<br>
      一刀切多顆有額外加分，連續切出 COMBO。<b>切到炸彈或漏接水果會扣一條命</b>。</p>
      <div class="gesture-list">
        <div><b>☝️</b>快速揮動＝光刃</div>
        <div><b>💣</b>避開炸彈</div>
        <div><b>🙌</b>雙手模式：兩隻手一起切</div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary btn-xl" data-start="single">☝️ 單手模式</button>
        <button class="btn btn-xl btn-green" data-start="dual">🙌 雙手模式</button>
      </div>`;
  }

  onIntroChoice(c) {
    this.dual = c === 'dual';
    this.params.dual = this.dual;
  }

  setup(params) {
    if (params.dual !== undefined) this.dual = params.dual;
    this.fruits = [];        // 飛行中的水果與炸彈
    this.halves = [];        // 切開的兩半
    this.splats = [];        // 背景果汁漬
    this.blades = [{ last: [], lastCut: -9, cutsThisSwipe: 0, swipeT: 0 }, { last: [], lastCut: -9, cutsThisSwipe: 0, swipeT: 0 }];
    this.spawnT = 1.0;
    this.comboN = 0;
    this.lastCutT = -9;
    this.stats = { cut: 0, maxCombo: 0, bombs: 0, missed: 0, maxMulti: 0, dualCut: false, noBombTime: 0, survived: 0 };
    this.lastHandCut = [-9, -9];
    this.setLives(3);
    this.resize();
  }

  resize() {
    const base = Math.max(28, Math.min(62, Math.min(this.W, this.H) * 0.075));
    if (!this.sprites || Math.abs(base - this.baseR) > 2) {
      this.baseR = base;
      this.sprites = buildFruitSprites(base);
    }
  }

  get difficulty() { return Math.min(1, this.time / 120); }

  spawnWave() {
    const { W, H } = this;
    const d = this.difficulty;
    let n = 1 + Math.floor(Math.random() * (1.5 + d * 4));
    if (this.dual) n += 1;
    n = Math.min(n, 7);
    const bombChance = Math.min(0.32, 0.06 + this.time * 0.003);
    const salvo = Math.random() < 0.3 + d * 0.3; // 一起拋或依序拋
    for (let i = 0; i < n; i++) {
      const isBomb = this.time > 4 && Math.random() < bombChance;
      this._queue(salvo ? 0 : i * (0.25 + Math.random() * 0.2), isBomb);
    }
    this.app.audio.sfx('throw');
  }

  _queue(delay, isBomb) {
    const { W, H } = this;
    const g = H * (1.05 + this.difficulty * 0.35);
    const peak = H * (0.5 + Math.random() * 0.35);
    const x = W * (0.12 + Math.random() * 0.76);
    const key = isBomb ? 'bomb' : FRUIT_KEYS[(Math.random() * FRUIT_KEYS.length) | 0];
    const sp = this.sprites[key];
    const flight = 2 * Math.sqrt(2 * peak / g);
    const tx = W * (0.25 + Math.random() * 0.5);
    this.fruits.push({
      key, bomb: isBomb, delay, r: sp.r,
      x, y: H + sp.r * 1.2,
      vx: (tx - x) / flight * (0.6 + Math.random() * 0.5),
      vy: -Math.sqrt(2 * g * (peak + sp.r)),
      g, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 4,
      dead: false, launched: false, fuseT: 0,
    });
  }

  begin() { this.spawnT = 0.6; }

  tick(dt) {
    const { W, H, app } = this;
    this.stats.survived = this.time;
    this.stats.noBombTime += dt;
    if (this.stats.noBombTime >= 60) app.achievements.unlock('no_bomb_60');

    // 生成
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      this.spawnWave();
      const d = this.difficulty;
      this.spawnT = Math.max(0.75, 2.3 - d * 1.4) * (0.85 + Math.random() * 0.3);
    }

    // 物理
    for (const f of this.fruits) {
      if (f.delay > 0) { f.delay -= dt; continue; }
      f.launched = true;
      f.vy += f.g * dt;
      f.x += f.vx * dt; f.y += f.vy * dt;
      f.rot += f.vr * dt;
      if (f.bomb) {
        f.fuseT += dt;
        if (f.fuseT > 0.03) {
          f.fuseT = 0;
          const c = Math.cos(f.rot), s = Math.sin(f.rot);
          const fu = this.sprites.bomb.fuse;
          app.fx.emit(f.x + fu.x * c - fu.y * s, f.y + fu.x * s + fu.y * c, { vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 120, life: 0.35, size: 2.5, color: Math.random() < 0.5 ? '#ffd23b' : '#ff6a1f', type: P_SPARK, g: 300 });
        }
      }
      if (f.vy > 0 && f.y > H + f.r * 1.5) {
        f.dead = true;
        if (!f.bomb && this.state === 'play') this.miss(f);
      }
    }

    // 光刃判定
    const hands = this.activeHands();
    for (const h of hands) this.slice(h);

    // 切開的兩半
    for (const p of this.halves) {
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.life -= dt;
    }
    this.halves = this.halves.filter((p) => p.life > 0 && p.y < H + p.r * 3);
    this.fruits = this.fruits.filter((f) => !f.dead);
    for (const s of this.splats) s.life -= dt;
    this.splats = this.splats.filter((s) => s.life > 0);

    // COMBO 逾時
    if (this.comboN > 0 && this.time - this.lastCutT > 0.9) this.comboN = 0;
  }

  activeHands() {
    const inp = this.app.input;
    if (this.dual || this.app.store.settings.hand === 'both') return inp.present();
    const p = inp.primary();
    return p ? [p] : [];
  }

  slice(h) {
    const blade = this.blades[h.slot];
    if (!h.swiping) { blade.cutsThisSwipe = 0; return; }
    const ax = h.prevTip.x, ay = h.prevTip.y, bx = h.tip.x, by = h.tip.y;
    const ang = Math.atan2(by - ay, bx - ax);
    let cuts = 0;
    for (const f of this.fruits) {
      if (f.dead || !f.launched) continue;
      if (segCircle(ax, ay, bx, by, f.x, f.y, f.r * 1.1)) {
        f.dead = true;
        if (f.bomb) { this.explode(f); return; }
        this.cut(f, ang, h);
        cuts++;
      }
    }
    if (!cuts) return;
    blade.cutsThisSwipe += cuts;
    if (blade.cutsThisSwipe >= 3 && blade.cutsThisSwipe - cuts < 3) {
      // 一刀多切獎勵
      const bonus = blade.cutsThisSwipe * 10;
      this.addScore(bonus, bx, by - 50, '#3dff8c');
      this.app.fx.showBanner(`${blade.cutsThisSwipe} 連切！`, `+${bonus}`, '#3dff8c', 1.0);
    }
    this.stats.maxMulti = Math.max(this.stats.maxMulti, blade.cutsThisSwipe);
    // 雙手同時切
    this.lastHandCut[h.slot] = this.time;
    const other = this.lastHandCut[1 - h.slot];
    if (this.dual && this.time - other < 0.5 && !this.stats.dualCut) {
      this.stats.dualCut = true;
      this.app.achievements.unlock('dual_slice');
      this.app.fx.showBanner('雙刀流！', '兩手同時切中', '#ff3dd8', 1.2);
    }
  }

  cut(f, ang, h) {
    const { app } = this;
    const F = FRUITS[f.key];
    // 連擊
    this.comboN = this.time - this.lastCutT < 0.9 ? this.comboN + 1 : 1;
    this.lastCutT = this.time;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.comboN);
    if (this.comboN >= 10) app.achievements.unlock('combo_10');
    app.fx.setCombo(this.comboN);
    const comboBonus = this.comboN >= 3 ? this.comboN * 2 : 0;
    this.addScore(F.points + comboBonus, f.x, f.y - f.r, comboBonus ? '#ff3dd8' : '#ffe14d');
    this.stats.cut++;
    app.store.data.stats.fruitsCut++;
    if (this.stats.cut === 1) app.achievements.unlock('first_slice');
    if (this.stats.cut >= 100) app.achievements.unlock('fruit_100');

    // 兩半：沿刀的方向切開，往刀的法線方向分開
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    const sp = 90 + Math.random() * 60;
    for (const side of [-1, 1]) {
      this.halves.push({
        key: f.key, x: f.x, y: f.y, r: f.r, side, ang,
        vx: f.vx * 0.6 + nx * sp * side + Math.cos(ang) * 60, vy: Math.min(f.vy, 0) * 0.4 + ny * sp * side - 80,
        g: f.g, rot: 0, vr: side * (1.5 + Math.random() * 2), life: 2.5,
      });
    }
    // 果汁
    const fx = app.fx;
    fx.burst(f.x, f.y, 26, { colors: [F.juice, F.juice2], speed: 380, life: 0.9, size: 5, type: P_DROP, g: 900, drag: 1.2, glow: false });
    fx.burst(f.x, f.y, 10, { colors: ['#ffffff', F.juice2], speed: 520, life: 0.35, size: 2.5, type: P_SPARK, drag: 4, dir: ang, spread: 0.6 });
    fx.emit(f.x, f.y, { color: F.juice, type: P_RING, size: f.r * 0.6, life: 0.35 });
    if (this.splats.length > 24) this.splats.shift();
    this.splats.push({ x: f.x, y: f.y, r: f.r * (1.2 + Math.random() * 0.6), color: F.juice, life: 3.5, max: 3.5, seed: Math.random() * 1000, ang });
    fx.addShake(2.5);
    fx.vibrate(18);
    app.bg.kick(0.25);
    app.audio.sfx('slice', { pitch: 1 + Math.min(this.comboN, 10) * 0.04 });
    app.audio.sfx('splat');
  }

  explode(f) {
    const { app } = this;
    const fx = app.fx;
    this.stats.bombs++;
    this.stats.noBombTime = 0;
    this.comboN = 0;
    fx.burst(f.x, f.y, 70, { colors: ['#ffffff', '#ffd23b', '#ff6a1f', '#ff2d55'], speed: 900, life: 0.9, size: 4, type: P_SPARK, drag: 2.5 });
    fx.burst(f.x, f.y, 24, { colors: ['#2a2d3a', '#5a5f73'], speed: 500, life: 1.2, size: 10, type: P_SHARD, g: 800, glow: false });
    for (let i = 0; i < 3; i++) fx.emit(f.x, f.y, { color: i ? '#ff6a1f' : '#ffffff', type: P_RING, size: f.r * (0.6 + i * 0.5), life: 0.6 + i * 0.15 });
    fx.flash('255,80,60', 0.55);
    fx.addShake(22);
    fx.vibrate([60, 40, 140]);
    fx.floatText(f.x, f.y - 40, '💥 -1 命', '#ff4d6a', 34);
    app.audio.sfx('bomb');
    app.bg.kick(1.2);
    // 炸彈清場：其他水果直接掉落，給玩家喘息
    for (const o of this.fruits) if (!o.dead && o.launched) { o.vy = Math.max(o.vy, 200); o.vx *= 0.3; }
    this.loseLife();
  }

  miss(f) {
    this.stats.missed++;
    this.app.fx.floatText(Math.max(40, Math.min(this.W - 40, f.x)), this.H - 60, '✕ 漏接', '#ff4d6a', 26);
    this.app.audio.sfx('miss');
    this.app.fx.vibrate(30);
    this.loseLife();
  }

  loseLife() {
    if (this.state !== 'play') return;
    this.setLives(this.lives - 1);
    if (this.lives <= 0) {
      this.app.timeScale = 0.35;
      setTimeout(() => {
        this.finish({
          title: this.dual ? '雙手模式 結束' : '遊戲結束',
          win: this.score > 0 && this.score >= this.app.store.getBest('fruit'),
          lines: [
            ['切開水果', `${this.stats.cut} 顆`],
            ['最高連擊', `${this.stats.maxCombo}`],
            ['一刀最多', `${this.stats.maxMulti} 顆`],
            ['存活時間', `${Math.floor(this.stats.survived)} 秒`],
          ],
        });
      }, 700);
    }
  }

  onFinish() {
    if (this.score >= 500) this.app.achievements.unlock('fruit_500');
  }

  render(ctx, W, H) {
    // 果汁漬（以發光混合，在深色背景上更鮮豔）
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.splats) {
      const a = Math.min(1, s.life / s.max * 1.5) * 0.2;
      ctx.globalAlpha = a;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) {
        const t = i / 10 * TAU;
        const rr = s.r * (0.7 + 0.3 * Math.sin(t * 3 + s.seed) * Math.cos(t * 2 + s.seed * 0.5));
        const x = s.x + Math.cos(t) * rr * 1.3, y = s.y + Math.sin(t) * rr * 0.8;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.fill();
    }
    ctx.restore();

    // 切開的兩半（切面朝外）
    for (const p of this.halves) {
      const sp = this.sprites[p.key];
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life * 2);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.ang + p.rot);
      ctx.beginPath();
      ctx.rect(-sp.size, p.side < 0 ? -sp.size : 0, sp.size * 2, sp.size);
      ctx.clip();
      ctx.rotate(-p.ang);
      ctx.drawImage(sp.whole, -sp.size / 2, -sp.size / 2);
      ctx.rotate(p.ang);
      // 切面
      ctx.globalAlpha *= 0.95;
      ctx.scale(1, 0.38);
      ctx.drawImage(sp.inner, -sp.size / 2, -sp.size / 2);
      ctx.restore();
    }

    // 飛行中的水果
    for (const f of this.fruits) {
      if (!f.launched) continue;
      const sp = this.sprites[f.key];
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      if (f.bomb) {
        const pulse = 1 + Math.sin(this.time * 18) * 0.04;
        ctx.scale(pulse, pulse);
      }
      ctx.drawImage(sp.whole, -sp.size / 2, -sp.size / 2);
      ctx.restore();
    }
  }

  drawOverlay(ctx) {
    // 光刃：正在揮砍時，在指尖畫出光刃
    if (this.state !== 'play') return;
    for (const h of this.activeHands()) {
      if (!h.swiping) continue;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = h.color;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(h.prevTip.x, h.prevTip.y); ctx.lineTo(h.tip.x, h.tip.y); ctx.stroke();
      ctx.restore();
    }
  }

  cleanup() {
    this.fruits = []; this.halves = []; this.splats = [];
  }
}
