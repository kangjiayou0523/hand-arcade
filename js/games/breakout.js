// 手掌打磚塊：張開手掌左右移動擋板；6 個不同設計的關卡；道具：擋板變長、多球、穿透球、慢動作
import { BaseGame } from './base.js';
import { G } from '../core/gestures.js';
import { P_SPARK, P_SHARD, P_RING } from '../fx/fx.js';

// 每關 10 欄。'.' 空、1~3 耐久、X 不可破壞的鋼塊、P 必掉道具
const LEVELS = [
  { name: '暖身', rows: [
    '1111111111',
    '1111111111',
    '1111P11111',
    '1111111111',
  ] },
  { name: '金字塔', rows: [
    '....22....',
    '...2112...',
    '..211112..',
    '.21P11P12.',
    '2111111112',
  ] },
  { name: '棋盤', rows: [
    '2.2.2.2.2.',
    '.1.1.1.1.1',
    '2.2.P.2.2.',
    '.1.1.1.1.1',
    'X.X.X.X.X.',
  ] },
  { name: '愛心', rows: [
    '.33....33.',
    '3223..3223',
    '3222332223',
    '.32222P23.',
    '..322223..',
    '...3223...',
    '....33....',
  ] },
  { name: '堡壘', rows: [
    'X22222222X',
    'X21111112X',
    'X21P33P12X',
    'X21111112X',
    'XX222222XX',
    '...X..X...',
  ] },
  { name: '霓虹終章', rows: [
    '3.3..333..',
    '3.3..3.3..',
    '333..333..',
    '3.3..3.3..',
    '3.3..3.3..',
    '..P2222P..',
    'X11111111X',
  ] },
];

const ROW_COLORS = ['#22e6ff', '#3dff8c', '#ffe14d', '#ff9a1f', '#ff3dd8', '#b48cff', '#5ad1ff', '#ff6a8a'];
const HP_COLORS = { 2: '#ff3dd8', 3: '#ffb21c' };

const POWERS = {
  long:   { label: '長', name: '擋板變長', color: '#3dff8c', dur: 12 },
  multi:  { label: '多', name: '多球',     color: '#22e6ff', dur: 0 },
  pierce: { label: '穿', name: '穿透球',   color: '#ff3dd8', dur: 8 },
  slow:   { label: '慢', name: '慢動作',   color: '#b48cff', dur: 8 },
};
const POWER_KEYS = Object.keys(POWERS);

export class BreakoutGame extends BaseGame {
  get id() { return 'breakout'; }

  constructor(app) {
    super(app);
    this.maxLives = 3;
    this.music = 'breakout';
    this.tint = [34, 230, 255];
    this.trails = false;
  }

  extraHUD() { return '<div class="hud-box"><small>關卡</small><b data-hud="level">1</b></div>'; }

  introHTML() {
    return `
      <p class="intro-text"><b>張開手掌</b>左右移動，控制下方的擋板把球打回去！<br>打碎所有彩色磚塊就過關，共 ${LEVELS.length} 關。</p>
      <div class="gesture-list">
        <div><b>🖐️</b>張開手掌移動擋板</div>
        <div><b>✊</b>握拳或捏＝發球</div>
        <div><b style="color:#3dff8c">長</b>擋板變長</div>
        <div><b style="color:#22e6ff">多</b>多球</div>
        <div><b style="color:#ff3dd8">穿</b>穿透球</div>
        <div><b style="color:#b48cff">慢</b>慢動作</div>
      </div>
      <div class="btn-row"><button class="btn btn-primary btn-xl" data-start="go">開始挑戰</button></div>`;
  }

  setup() {
    this.levelIdx = 0;
    this.balls = [];
    this.drops = [];
    this.effects = { long: 0, pierce: 0, slow: 0 };
    this.powersGot = new Set();
    this.paddle = { x: this.W / 2, w: 100, h: 16, y: 0, targetX: this.W / 2, glow: 0 };
    this.stats = { bricks: 0, levels: 0, maxCombo: 0 };
    this.combo = 0;
    this.levelLabel = this.$('[data-hud=level]');
    this.setLives(3);
    this.layout();
    this.loadLevel(0);
    this.onInput('gesture', (e) => {
      if (this.state !== 'play') return;
      if ((e.gesture === G.FIST || e.gesture === G.PINCH) && e.hand === this.app.input.primary()) this.launch();
    });
  }

  layout() {
    const { W, H } = this;
    const safe = this.app.safe();
    const sat = safe.top;
    this.fx0 = Math.max(10 + safe.left, (W - Math.min(W - 20, 960)) / 2);
    this.fx1 = W - Math.max(this.fx0, 10 + safe.right);
    this.fw = this.fx1 - this.fx0;
    this.top = Math.max(84, H * 0.11) + sat;
    const landscape = W > H;
    this.paddle.y = H - safe.bottom - (landscape ? 36 : Math.max(70, H * 0.1));
    this.paddle.h = Math.max(12, Math.min(18, H * 0.022));
    this.baseW = Math.max(80, this.fw * (landscape ? 0.16 : 0.24));
    this.ballR = Math.max(6, Math.min(11, Math.min(W, H) * 0.017));
    this.bw = this.fw / 10;
    this.bh = Math.max(14, Math.min(30, (this.paddle.y - this.top) * 0.055));
    this.speed = Math.max(300, Math.min(W, H) * 0.95 + Math.max(W, H) * 0.15);
  }

  resize() {
    if (!this.bricks) return;
    const oldTop = this.top, oldX0 = this.fx0, oldBw = this.bw, oldBh = this.bh;
    this.layout();
    for (const b of this.bricks) {
      b.x = this.fx0 + (b.x - oldX0) / oldBw * this.bw;
      b.y = this.top + (b.y - oldTop) / oldBh * this.bh;
      b.w = this.bw; b.h = this.bh;
    }
  }

  loadLevel(i) {
    this.levelIdx = i;
    const L = LEVELS[i];
    this.bricks = [];
    L.rows.forEach((row, r) => {
      [...row].forEach((ch, c) => {
        if (ch === '.') return;
        const steel = ch === 'X';
        const hp = steel ? Infinity : ch === 'P' ? 1 : Number(ch);
        this.bricks.push({
          x: this.fx0 + c * this.bw, y: this.top + r * this.bh, w: this.bw, h: this.bh,
          hp, maxHp: hp, steel, power: ch === 'P', color: steel ? '#8a93b8' : (HP_COLORS[hp] || ROW_COLORS[r % ROW_COLORS.length]),
          flash: 0, alive: true,
        });
      });
    });
    if (this.levelLabel) this.levelLabel.textContent = i + 1;
    this.balls = [];
    this.drops = [];
    this.resetBall();
    this.app.fx.showBanner(`第 ${i + 1} 關`, L.name, '#22e6ff', 1.6);
  }

  resetBall() {
    this.balls.push({ x: this.paddle.x, y: this.paddle.y - this.ballR - 2, vx: 0, vy: 0, stuck: true, stuckT: 1.6, trail: [] });
  }

  launch() {
    for (const b of this.balls) {
      if (!b.stuck) continue;
      b.stuck = false;
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.6;
      const sp = this.ballSpeed();
      b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
      this.app.audio.sfx('launch');
    }
  }

  ballSpeed() {
    return this.speed * (1 + this.levelIdx * 0.07) * (this.effects.slow > 0 ? 0.55 : 1);
  }

  tick(dt) {
    const { app, paddle } = this;
    // 道具計時
    for (const k of Object.keys(this.effects)) this.effects[k] = Math.max(0, this.effects[k] - dt);
    const targetW = this.baseW * (this.effects.long > 0 ? 1.6 : 1);
    paddle.w += (targetW - paddle.w) * Math.min(1, dt * 8);

    // 擋板跟隨手掌（加上增益，手不用移到畫面最邊緣）
    const h = app.input.primary();
    if (h) {
      const cx = this.W / 2;
      paddle.targetX = cx + (h.palm.x - cx) * 1.35;
      paddle.glow = h.gesture === G.OPEN ? 1 : 0.4;
    } else paddle.glow = 0.15;
    const half = paddle.w / 2;
    paddle.targetX = Math.max(this.fx0 + half, Math.min(this.fx1 - half, paddle.targetX));
    paddle.x += (paddle.targetX - paddle.x) * Math.min(1, dt * 22);

    // 球
    const sp = this.ballSpeed();
    for (const b of this.balls) {
      if (b.stuck) {
        b.x = paddle.x; b.y = paddle.y - this.ballR - 2;
        b.stuckT -= dt;
        if (b.stuckT <= 0) this.launch();
        continue;
      }
      // 保持速度一致（慢動作切換時平滑變化）
      const cur = Math.hypot(b.vx, b.vy) || 1;
      const ns = cur + (sp - cur) * Math.min(1, dt * 3);
      b.vx = b.vx / cur * ns; b.vy = b.vy / cur * ns;
      const dist = ns * dt;
      const steps = Math.max(1, Math.ceil(dist / (this.ballR * 0.7)));
      for (let s = 0; s < steps; s++) {
        b.x += b.vx * dt / steps; b.y += b.vy * dt / steps;
        if (this.collide(b)) break;
      }
      b.trail.push(b.x, b.y);
      if (b.trail.length > 16) b.trail.splice(0, 2);
    }
    const before = this.balls.length;
    this.balls = this.balls.filter((b) => b.y < this.H + 40);
    if (before && !this.balls.length) this.ballLost();

    // 道具掉落
    for (const d of this.drops) {
      d.y += d.vy * dt; d.t += dt;
      if (d.y > paddle.y - paddle.h && d.y < paddle.y + paddle.h * 2 && Math.abs(d.x - paddle.x) < paddle.w / 2 + 16) {
        d.dead = true;
        this.applyPower(d.type);
      }
      if (d.y > this.H + 30) d.dead = true;
    }
    this.drops = this.drops.filter((d) => !d.dead);
    for (const br of this.bricks) br.flash = Math.max(0, br.flash - dt * 4);

    if (!this.bricks.some((b) => b.alive && !b.steel)) this.levelClear();
  }

  collide(b) {
    const r = this.ballR;
    const { paddle } = this;
    // 牆
    if (b.x - r < this.fx0) { b.x = this.fx0 + r; b.vx = Math.abs(b.vx); this.wallHit(b); }
    if (b.x + r > this.fx1) { b.x = this.fx1 - r; b.vx = -Math.abs(b.vx); this.wallHit(b); }
    if (b.y - r < this.top - this.bh * 0.5) { b.y = this.top - this.bh * 0.5 + r; b.vy = Math.abs(b.vy); this.wallHit(b); }
    // 擋板
    if (b.vy > 0 && b.y + r >= paddle.y - paddle.h / 2 && b.y - r <= paddle.y + paddle.h / 2 && Math.abs(b.x - paddle.x) <= paddle.w / 2 + r) {
      const off = Math.max(-1, Math.min(1, (b.x - paddle.x) / (paddle.w / 2)));
      const a = -Math.PI / 2 + off * 1.05;
      const s = Math.hypot(b.vx, b.vy);
      b.vx = Math.cos(a) * s; b.vy = Math.sin(a) * s;
      b.y = paddle.y - paddle.h / 2 - r;
      this.combo = 0;
      this.app.audio.sfx('paddle');
      this.app.fx.burst(b.x, b.y + r, 8, { color: '#22e6ff', speed: 200, life: 0.3, size: 2, type: P_SPARK, dir: -Math.PI / 2, spread: 2 });
      this.app.fx.vibrate(8);
      return true;
    }
    // 磚塊
    const pierce = this.effects.pierce > 0;
    for (const br of this.bricks) {
      if (!br.alive) continue;
      const nx = Math.max(br.x, Math.min(b.x, br.x + br.w));
      const ny = Math.max(br.y, Math.min(b.y, br.y + br.h));
      const dx = b.x - nx, dy = b.y - ny;
      if (dx * dx + dy * dy > r * r) continue;
      const destroyed = this.hitBrick(br, b);
      if (pierce && !br.steel && destroyed) continue;
      // 反彈方向：依穿透較淺的軸
      const overX = Math.min(b.x + r - br.x, br.x + br.w - (b.x - r));
      const overY = Math.min(b.y + r - br.y, br.y + br.h - (b.y - r));
      if (overX < overY) { b.vx = b.x < br.x + br.w / 2 ? -Math.abs(b.vx) : Math.abs(b.vx); }
      else { b.vy = b.y < br.y + br.h / 2 ? -Math.abs(b.vy) : Math.abs(b.vy); }
      // 避免幾乎水平的球卡住
      if (Math.abs(b.vy) < Math.hypot(b.vx, b.vy) * 0.2) b.vy = Math.sign(b.vy || 1) * Math.hypot(b.vx, b.vy) * 0.25;
      return true;
    }
    return false;
  }

  wallHit(b) {
    this.app.audio.sfx('wall');
    this.app.fx.emit(b.x, b.y, { color: '#ffffff', type: P_RING, size: 4, life: 0.25 });
  }

  hitBrick(br, ball) {
    const { app } = this;
    const cx = br.x + br.w / 2, cy = br.y + br.h / 2;
    br.flash = 1;
    if (br.steel) {
      app.audio.sfx('steel');
      app.fx.burst(ball.x, ball.y, 6, { color: '#c9d3f5', speed: 220, life: 0.25, size: 2, type: P_SPARK });
      return false;
    }
    br.hp--;
    if (br.hp > 0) {
      this.addScore(5);
      app.audio.sfx('brick', { pitch: 0.8 });
      app.fx.burst(ball.x, ball.y, 6, { color: br.color, speed: 200, life: 0.3, size: 2, type: P_SPARK });
      return false;
    }
    br.alive = false;
    this.combo++;
    this.stats.bricks++;
    this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo);
    if (this.stats.bricks === 1) app.achievements.unlock('brick_first');
    app.fx.setCombo(this.combo);
    const pts = (10 * br.maxHp + (this.combo >= 3 ? this.combo * 3 : 0)) * (1 + this.levelIdx * 0.25);
    this.addScore(Math.round(pts), cx, cy, br.color);
    app.fx.burst(cx, cy, 14, { colors: [br.color, '#ffffff'], speed: 300, life: 0.8, size: Math.max(6, br.h * 0.45), type: P_SHARD, g: 900, glow: false });
    app.fx.hit(cx, cy, br.color, 0.7);
    app.audio.sfx('brick', { pitch: 1 + Math.min(this.combo, 12) * 0.05 });
    app.bg.kick(0.15);
    if (br.power || Math.random() < 0.16) {
      this.drops.push({ x: cx, y: cy, vy: 150 + Math.random() * 40, type: POWER_KEYS[(Math.random() * POWER_KEYS.length) | 0], t: 0 });
    }
    return true;
  }

  applyPower(type) {
    const { app } = this;
    const P = POWERS[type];
    this.powersGot.add(type);
    if (this.powersGot.size >= 4) app.achievements.unlock('brick_power');
    app.audio.sfx('power');
    app.fx.burst(this.paddle.x, this.paddle.y, 30, { colors: [P.color, '#ffffff'], speed: 380, life: 0.6, size: 3, type: P_SPARK, dir: -Math.PI / 2, spread: 2.4 });
    app.fx.floatText(this.paddle.x, this.paddle.y - 40, P.name + '！', P.color, 28);
    app.fx.vibrate([15, 30, 15]);
    if (type === 'multi') {
      const src = this.balls.find((b) => !b.stuck) || this.balls[0];
      if (!src) return;
      for (const da of [-0.4, 0.4]) {
        const s = Math.hypot(src.vx, src.vy) || this.ballSpeed();
        const a = Math.atan2(src.vy || -1, src.vx) + da;
        this.balls.push({ x: src.x, y: src.y, vx: Math.cos(a) * s, vy: -Math.abs(Math.sin(a) * s), stuck: false, stuckT: 0, trail: [] });
      }
    } else {
      this.effects[type] = P.dur;
    }
    if (type === 'slow') app.fx.flash('180,140,255', 0.25);
  }

  ballLost() {
    const { app } = this;
    this.combo = 0;
    app.audio.sfx('lose_ball');
    app.fx.flash('255,60,90', 0.35);
    app.fx.addShake(10);
    app.fx.vibrate([40, 30, 80]);
    this.setLives(this.lives - 1);
    if (this.lives <= 0) {
      this.finish({
        title: '遊戲結束', win: false,
        lines: [['到達關卡', `第 ${this.levelIdx + 1} 關`], ['打破磚塊', `${this.stats.bricks} 塊`], ['最高連擊', `${this.stats.maxCombo}`]],
      });
      return;
    }
    this.effects.long = 0; this.effects.pierce = 0;
    this.resetBall();
  }

  levelClear() {
    const { app } = this;
    if (this._clearing) return;
    this._clearing = true;
    this.stats.levels = this.levelIdx + 1;
    const st = app.store.data.stats;
    st.brickMaxLevel = Math.max(st.brickMaxLevel || 0, this.levelIdx + 1);
    app.store.save();
    const bonus = 200 * (this.levelIdx + 1) + this.lives * 50;
    this.addScore(bonus, this.W / 2, this.H * 0.55, '#3dff8c');
    app.audio.sfx('level');
    app.fx.burst(this.W / 2, this.H * 0.4, 60, { colors: ['#22e6ff', '#ff3dd8', '#3dff8c', '#ffe14d'], speed: 650, life: 1.2, size: 4, type: P_SPARK });
    this.balls = [];
    this.drops = [];
    if (this.levelIdx + 1 >= LEVELS.length) {
      app.achievements.unlock('brick_all');
      app.fx.showBanner('全部破關！', `獎勵 +${bonus}`, '#3dff8c', 2);
      setTimeout(() => this.finish({
        title: '🏆 全部破關！', win: true,
        lines: [['完成關卡', `${LEVELS.length} / ${LEVELS.length}`], ['打破磚塊', `${this.stats.bricks} 塊`], ['剩餘生命', `${this.lives}`], ['最高連擊', `${this.stats.maxCombo}`]],
      }), 1200);
      return;
    }
    app.fx.showBanner('過關！', `獎勵 +${bonus}`, '#3dff8c', 1.4);
    setTimeout(() => {
      if (this.state !== 'play' || !this.root) return;
      this._clearing = false;
      this.effects = { long: 0, pierce: 0, slow: 0 };
      this.loadLevel(this.levelIdx + 1);
    }, 1500);
  }

  render(ctx) {
    const { paddle } = this;
    const t = this.app.engine.time;
    // 場地邊框
    ctx.save();
    ctx.strokeStyle = 'rgba(34,230,255,0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(this.fx0 - 2, this.top - this.bh * 0.5 - 2, this.fw + 4, this.H);
    ctx.restore();

    // 磚塊
    const rr = Math.min(6, this.bh * 0.3);
    for (const br of this.bricks) {
      if (!br.alive) continue;
      const x = br.x + 2, y = br.y + 2, w = br.w - 4, h = br.h - 4;
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = br.color;
      ctx.beginPath(); ctx.roundRect(x - 3, y - 3, w + 6, h + 6, rr + 2); ctx.fill();
      ctx.globalAlpha = 1;
      const g = ctx.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, br.flash > 0 ? '#ffffff' : br.color);
      g.addColorStop(1, br.steel ? '#3b4160' : shade(br.color));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.roundRect(x, y, w, h, rr); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      ctx.stroke();
      if (!br.steel && br.maxHp > 1) {
        // 耐久裂痕
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        for (let i = 0; i < br.hp; i++) ctx.fillRect(x + w / 2 - (br.hp * 7) / 2 + i * 7, y + h / 2 - 2, 4, 4);
      }
      if (br.power) {
        ctx.fillStyle = '#fff';
        ctx.font = `900 ${Math.round(h * 0.7)}px system-ui`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★', x + w / 2, y + h / 2 + 1);
      }
      if (br.steel) {
        ctx.strokeStyle = 'rgba(255,255,255,0.25)';
        ctx.beginPath(); ctx.moveTo(x + 4, y + h - 4); ctx.lineTo(x + w - 4, y + 4); ctx.stroke();
      }
    }

    // 道具膠囊
    for (const d of this.drops) {
      const P = POWERS[d.type];
      const w = 44, h = 22;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(Math.sin(d.t * 6) * 0.15);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = P.color; ctx.globalAlpha = 0.35;
      ctx.beginPath(); ctx.roundRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, h); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0b0d22';
      ctx.strokeStyle = P.color; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h / 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = P.color;
      ctx.font = '900 15px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(P.label, 0, 1);
      ctx.restore();
    }

    // 擋板
    const px = paddle.x - paddle.w / 2, py = paddle.y - paddle.h / 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const col = this.effects.long > 0 ? '#3dff8c' : '#22e6ff';
    ctx.fillStyle = col;
    ctx.globalAlpha = 0.25 + paddle.glow * 0.25;
    ctx.beginPath(); ctx.roundRect(px - 8, py - 8, paddle.w + 16, paddle.h + 16, paddle.h); ctx.fill();
    ctx.restore();
    const pg = ctx.createLinearGradient(0, py, 0, py + paddle.h);
    pg.addColorStop(0, '#ffffff'); pg.addColorStop(1, col);
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.roundRect(px, py, paddle.w, paddle.h, paddle.h / 2); ctx.fill();

    // 球與拖影
    const pierce = this.effects.pierce > 0;
    for (const b of this.balls) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const bc = pierce ? '#ff3dd8' : '#22e6ff';
      for (let i = 0; i < b.trail.length; i += 2) {
        const k = i / b.trail.length;
        ctx.globalAlpha = k * 0.5;
        ctx.fillStyle = bc;
        ctx.beginPath(); ctx.arc(b.trail[i], b.trail[i + 1], this.ballR * k, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.arc(b.x, b.y, this.ballR * 2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(b.x, b.y, this.ballR, 0, Math.PI * 2); ctx.fill();
      if (b.stuck) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '700 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✊ 握拳發球', b.x, b.y - 30 - Math.sin(t * 5) * 3);
      }
    }

    // 道具剩餘時間
    let k = 0;
    for (const key of ['long', 'pierce', 'slow']) {
      const v = this.effects[key];
      if (v <= 0) continue;
      const P = POWERS[key];
      const x = this.fx0 + 8 + k * 92, y = this.H - 16;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(x, y - 10, 84, 14);
      ctx.fillStyle = P.color;
      ctx.fillRect(x, y - 10, 84 * v / P.dur, 14);
      ctx.fillStyle = '#fff';
      ctx.font = '700 11px system-ui';
      ctx.textAlign = 'left';
      ctx.fillText(P.name, x + 4, y + 1);
      k++;
    }
    if (this.effects.slow > 0) {
      ctx.fillStyle = 'rgba(120,80,255,0.07)';
      ctx.fillRect(0, 0, this.W, this.H);
    }
  }
}

function shade(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) * 0.45, g = ((n >> 8) & 255) * 0.45, b = (n & 255) * 0.45;
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
