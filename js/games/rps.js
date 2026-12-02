// 剪刀石頭布對決：和霓虹機器人「小霓」三戰兩勝。倒數「剪刀、石頭、布！」後辨識玩家手勢
import { BaseGame } from './base.js';
import { G } from '../core/gestures.js';
import { P_SPARK, P_RING, P_SHARD } from '../fx/fx.js';

const TAU = Math.PI * 2;
const NAMES = { rock: '石頭', paper: '布', scissors: '剪刀' };
const BEATS = { rock: 'scissors', scissors: 'paper', paper: 'rock' };
const FROM_GESTURE = { [G.FIST]: 'rock', [G.OPEN]: 'paper', [G.YA]: 'scissors', [G.THUMB]: 'rock' };
const CHANT = ['剪刀', '石頭', '布！'];

/** 向量繪製猜拳手勢 */
export function drawSign(ctx, kind, x, y, s, color, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const lw = s * 0.11;
  const finger = (x0, y0, x1, y1) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  const pass = (fn) => {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = color; ctx.globalAlpha = 0.35; ctx.lineWidth = lw * 2.4; fn();
    ctx.globalAlpha = 1; ctx.lineWidth = lw; fn();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = lw * 0.35; fn();
    ctx.globalCompositeOperation = 'source-over';
  };
  // 手掌
  const palm = () => { ctx.beginPath(); ctx.roundRect(-s * 0.36, -s * 0.12, s * 0.72, s * 0.62, s * 0.2); ctx.stroke(); };
  ctx.fillStyle = 'rgba(10,12,30,0.85)';
  ctx.beginPath(); ctx.roundRect(-s * 0.36, -s * 0.12, s * 0.72, s * 0.62, s * 0.2); ctx.fill();
  if (kind === 'rock') {
    pass(() => {
      palm();
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(-s * 0.27 + i * s * 0.18, -s * 0.12, s * 0.09, Math.PI, 0); ctx.stroke(); }
      finger(-s * 0.36, s * 0.18, -s * 0.05, s * 0.12);
    });
  } else if (kind === 'paper') {
    pass(() => {
      palm();
      finger(-s * 0.27, -s * 0.12, -s * 0.36, -s * 0.62);
      finger(-s * 0.09, -s * 0.12, -s * 0.1, -s * 0.75);
      finger(s * 0.09, -s * 0.12, s * 0.12, -s * 0.72);
      finger(s * 0.27, -s * 0.12, s * 0.36, -s * 0.55);
      finger(-s * 0.36, s * 0.22, -s * 0.62, -s * 0.05);
    });
  } else {
    pass(() => {
      palm();
      finger(-s * 0.18, -s * 0.12, -s * 0.38, -s * 0.72);
      finger(s * 0.02, -s * 0.12, s * 0.22, -s * 0.74);
      ctx.beginPath(); ctx.arc(s * 0.2, -s * 0.12, s * 0.08, Math.PI, 0); ctx.stroke();
      finger(-s * 0.36, s * 0.18, -s * 0.05, s * 0.12);
    });
  }
  ctx.restore();
}

/** 程式繪製的機器人「小霓」，有不同表情 */
function drawRobot(ctx, x, y, s, expr, t, blink) {
  const col = { idle: '#22e6ff', think: '#22e6ff', smug: '#ffe14d', angry: '#ff4d6a', surprise: '#b48cff', sad: '#5ad1ff', happy: '#3dff8c' }[expr] || '#22e6ff';
  ctx.save();
  ctx.translate(x, y + Math.sin(t * 2) * s * 0.02);
  if (expr === 'angry') ctx.translate((Math.random() - 0.5) * s * 0.03, 0);
  // 身體
  ctx.fillStyle = '#141a3d';
  ctx.strokeStyle = col; ctx.lineWidth = s * 0.02;
  ctx.beginPath(); ctx.roundRect(-s * 0.32, s * 0.38, s * 0.64, s * 0.4, s * 0.12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = col; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 4);
  ctx.beginPath(); ctx.arc(0, s * 0.56, s * 0.05, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  // 天線
  ctx.strokeStyle = col; ctx.lineWidth = s * 0.025;
  ctx.beginPath(); ctx.moveTo(0, -s * 0.42); ctx.lineTo(0, -s * 0.58); ctx.stroke();
  ctx.fillStyle = expr === 'angry' ? '#ff4d6a' : '#ff3dd8';
  ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = s * 0.08;
  ctx.beginPath(); ctx.arc(0, -s * 0.62, s * 0.05 * (1 + 0.2 * Math.sin(t * 6)), 0, TAU); ctx.fill();
  ctx.shadowBlur = 0;
  // 頭
  const hg = ctx.createLinearGradient(0, -s * 0.42, 0, s * 0.36);
  hg.addColorStop(0, '#2a3270'); hg.addColorStop(1, '#10143a');
  ctx.fillStyle = hg;
  ctx.strokeStyle = col; ctx.lineWidth = s * 0.03;
  ctx.shadowColor = col; ctx.shadowBlur = s * 0.12;
  ctx.beginPath(); ctx.roundRect(-s * 0.5, -s * 0.42, s, s * 0.78, s * 0.2); ctx.fill(); ctx.stroke();
  ctx.shadowBlur = 0;
  // 耳朵
  ctx.fillStyle = col;
  ctx.fillRect(-s * 0.56, -s * 0.12, s * 0.06, s * 0.22);
  ctx.fillRect(s * 0.5, -s * 0.12, s * 0.06, s * 0.22);
  // 臉部螢幕
  ctx.fillStyle = '#05061a';
  ctx.beginPath(); ctx.roundRect(-s * 0.4, -s * 0.32, s * 0.8, s * 0.58, s * 0.14); ctx.fill();
  ctx.strokeStyle = col; ctx.fillStyle = col;
  ctx.lineWidth = s * 0.04; ctx.lineCap = 'round';
  ctx.shadowColor = col; ctx.shadowBlur = s * 0.06;
  const ey = -s * 0.08, ex = s * 0.17, er = s * 0.07;
  const eye = (sx) => {
    const cx = sx * ex;
    if (blink && expr !== 'angry') { ctx.beginPath(); ctx.moveTo(cx - er, ey); ctx.lineTo(cx + er, ey); ctx.stroke(); return; }
    switch (expr) {
      case 'smug': // 得意：半月眼
        ctx.beginPath(); ctx.arc(cx, ey + er * 0.4, er, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); break;
      case 'angry': // 生氣：斜眉＋眼
        ctx.beginPath(); ctx.moveTo(cx - er * 1.2 * sx, ey - er * 1.6); ctx.lineTo(cx + er * 1.1 * sx, ey - er * 0.6); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, ey + er * 0.3, er * 0.6, 0, TAU); ctx.fill(); break;
      case 'surprise':
        ctx.beginPath(); ctx.arc(cx, ey, er * 1.1, 0, TAU); ctx.stroke(); break;
      case 'happy':
        ctx.beginPath(); ctx.arc(cx, ey + er * 0.5, er, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); break;
      case 'sad':
        ctx.beginPath(); ctx.arc(cx, ey, er * 0.7, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx - er * sx, ey - er * 1.5); ctx.lineTo(cx + er * sx, ey - er * 1.1); ctx.stroke(); break;
      case 'think': {
        const look = Math.sin(t * 3) * er * 0.5;
        ctx.beginPath(); ctx.arc(cx + look, ey, er * 0.8, 0, TAU); ctx.fill(); break;
      }
      default:
        ctx.beginPath(); ctx.roundRect(cx - er * 0.7, ey - er, er * 1.4, er * 2, er * 0.7); ctx.fill();
    }
  };
  eye(-1); eye(1);
  // 嘴巴
  const my = s * 0.12;
  ctx.beginPath();
  switch (expr) {
    case 'smug': ctx.moveTo(-s * 0.12, my); ctx.quadraticCurveTo(s * 0.02, my + s * 0.08, s * 0.14, my - s * 0.04); break;
    case 'angry': ctx.moveTo(-s * 0.12, my + s * 0.04); ctx.lineTo(-s * 0.04, my); ctx.lineTo(s * 0.04, my + s * 0.04); ctx.lineTo(s * 0.12, my); break;
    case 'surprise': ctx.ellipse(0, my + s * 0.02, s * 0.05, s * 0.07, 0, 0, TAU); break;
    case 'happy': ctx.moveTo(-s * 0.12, my - s * 0.02); ctx.quadraticCurveTo(0, my + s * 0.12, s * 0.12, my - s * 0.02); break;
    case 'sad': ctx.moveTo(-s * 0.1, my + s * 0.06); ctx.quadraticCurveTo(0, my - s * 0.04, s * 0.1, my + s * 0.06); break;
    case 'think': ctx.moveTo(-s * 0.06, my + s * 0.02); ctx.lineTo(s * 0.08, my); break;
    default: ctx.moveTo(-s * 0.1, my); ctx.quadraticCurveTo(0, my + s * 0.06, s * 0.1, my);
  }
  ctx.stroke();
  // 腮紅／怒氣符號
  if (expr === 'smug' || expr === 'happy') {
    ctx.fillStyle = 'rgba(255,61,216,0.55)'; ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.ellipse(-s * 0.27, s * 0.06, s * 0.05, s * 0.025, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(s * 0.27, s * 0.06, s * 0.05, s * 0.025, 0, 0, TAU); ctx.fill();
  }
  if (expr === 'angry') {
    ctx.strokeStyle = '#ff4d6a'; ctx.lineWidth = s * 0.025;
    const ax = s * 0.42, ay = -s * 0.42;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.785; ctx.beginPath(); ctx.moveTo(ax + Math.cos(a) * s * 0.03, ay + Math.sin(a) * s * 0.03); ctx.lineTo(ax + Math.cos(a) * s * 0.09, ay + Math.sin(a) * s * 0.09); ctx.stroke(); }
  }
  if (expr === 'sad') {
    ctx.fillStyle = '#5ad1ff';
    ctx.beginPath(); ctx.ellipse(-s * 0.17, s * 0.04 + (t * 40 % 20), s * 0.02, s * 0.03, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

export class RpsGame extends BaseGame {
  get id() { return 'rps'; }

  constructor(app) {
    super(app);
    this.music = 'rps';
    this.tint = [255, 225, 77];
    this.trails = false;
    this.showElapsed = false;
  }

  extraHUD() {
    return '<div class="hud-box"><small>比數</small><b data-hud="tally">0 : 0</b></div><div class="hud-box"><small>連勝</small><b data-hud="streak">0</b></div>';
  }

  introHTML() {
    return `
      <p class="intro-text">和霓虹機器人<b>「小霓」</b>猜拳！聽到「剪刀、石頭、布！」時比出手勢。<br>三戰兩勝，連續獲勝會累積連勝紀錄。</p>
      <div class="gesture-list">
        <div><b>✊</b>握拳＝石頭</div>
        <div><b>✌️</b>比 YA＝剪刀</div>
        <div><b>🖐️</b>張開＝布</div>
      </div>
      <div class="btn-row"><button class="btn btn-primary btn-xl" data-start="go">開始對決</button></div>`;
  }

  setup() {
    this.wins = 0; this.losses = 0; this.draws = 0;
    this.round = 0;
    this.phase = 'idle';
    this.phaseT = 0;
    this.expr = 'idle';
    this.robotPick = null;
    this.playerPick = null;
    this.result = '';
    this.blinkT = 2;
    this.samples = {};
    this.history = [];
    this.tally = this.$('[data-hud=tally]');
    this.streakEl = this.$('[data-hud=streak]');
    this.streakEl.textContent = this.app.store.data.stats.rpsMatchStreak || 0;
    this.pointerPick = null;
    if (this.app.inputMode === 'pointer') {
      // 觸控模式：用按鈕出拳
      const bar = document.createElement('div');
      bar.className = 'rps-buttons';
      bar.innerHTML = Object.entries(NAMES).map(([k, n]) => `<button class="btn btn-xl" data-pick="${k}">${{ rock: '✊', scissors: '✌️', paper: '🖐️' }[k]} ${n}</button>`).join('');
      this.gameDom.appendChild(bar);
      this.listen(bar, 'click', (e) => { const b = e.target.closest('[data-pick]'); if (b) this.pointerPick = b.dataset.pick; });
    }
  }

  begin() { this.nextRound(); }

  nextRound() {
    this.round++;
    this.phase = 'ready';
    this.phaseT = 1.3;
    this.expr = 'think';
    this.robotPick = null;
    this.playerPick = null;
    this.result = '';
    this.samples = {};
    this.pointerPick = null;
    this.chantIdx = -1;
  }

  tick(dt) {
    const { app } = this;
    this.blinkT -= dt;
    if (this.blinkT < -0.12) this.blinkT = 2 + Math.random() * 3;
    this.phaseT -= dt;
    if (this.phase === 'ready' && this.phaseT <= 0) {
      this.phase = 'chant';
      this.phaseT = 0;
      this.chantT = 0;
    }
    if (this.phase === 'chant') {
      this.chantT += dt;
      const idx = Math.min(2, Math.floor(this.chantT / 0.6));
      if (idx !== this.chantIdx) {
        this.chantIdx = idx;
        app.audio.sfx(idx === 2 ? 'chant_go' : 'chant');
        app.fx.vibrate(10);
      }
      // 「布！」之後開始收集玩家手勢
      if (this.chantT >= 1.2) this.collect();
      if (this.chantT >= 1.2 + 0.7) this.reveal();
    }
    if (this.phase === 'reveal' && this.phaseT <= 0) {
      if (this.wins >= 2 || this.losses >= 2) this.matchOver();
      else this.nextRound();
    }
    if (this.phase === 'retry' && this.phaseT <= 0) { this.round--; this.nextRound(); }
  }

  collect() {
    if (this.pointerPick) { this.samples[this.pointerPick] = (this.samples[this.pointerPick] || 0) + 5; return; }
    const h = this.app.input.primary();
    if (!h) return;
    const pick = FROM_GESTURE[h.gesture] || FROM_GESTURE[h.rawGesture];
    if (pick) this.samples[pick] = (this.samples[pick] || 0) + (FROM_GESTURE[h.gesture] ? 2 : 1);
  }

  aiPick() {
    // 小霓的策略：大多隨機，偶爾猜玩家會重複上一手
    const keys = Object.keys(NAMES);
    const last = this.history[this.history.length - 1];
    if (last && Math.random() < 0.3) {
      return Object.keys(BEATS).find((k) => BEATS[k] === last); // 出能贏玩家上一手的
    }
    return keys[(Math.random() * 3) | 0];
  }

  reveal() {
    const { app } = this;
    let best = null, n = 0;
    for (const [k, v] of Object.entries(this.samples)) if (v > n) { n = v; best = k; }
    if (!best) {
      this.phase = 'retry';
      this.phaseT = 1.6;
      this.expr = 'surprise';
      this.result = '沒看清楚你的手勢，再來一次！';
      app.audio.sfx('miss');
      return;
    }
    this.playerPick = best;
    this.robotPick = this.aiPick();
    this.history.push(best);
    this.phase = 'reveal';
    this.phaseT = 2.3;
    const st = app.store.data.stats;
    const cx = this.layoutPos().player;
    if (best === this.robotPick) {
      this.draws++;
      this.result = '平手！';
      this.expr = 'surprise';
      app.audio.sfx('draw');
    } else if (BEATS[best] === this.robotPick) {
      this.wins++;
      this.result = '你贏了這局！';
      this.expr = 'angry';
      this.addScore(100, cx.x, cx.y - 80, '#3dff8c');
      st.rpsRoundStreak = (st.rpsRoundStreak || 0) + 1;
      st.rpsBestRoundStreak = Math.max(st.rpsBestRoundStreak || 0, st.rpsRoundStreak);
      if (st.rpsRoundStreak >= 5) app.achievements.unlock('rps_5');
      app.fx.burst(cx.x, cx.y, 40, { colors: ['#3dff8c', '#ffffff', '#22e6ff'], speed: 500, life: 0.8, size: 3, type: P_SPARK });
      app.fx.emit(cx.x, cx.y, { color: '#3dff8c', type: P_RING, size: 40, life: 0.6 });
      app.fx.vibrate([20, 30, 20]);
      app.audio.sfx('round_win');
      if (st.rpsRoundStreak >= 2) app.fx.floatText(cx.x, cx.y - 130, `${st.rpsRoundStreak} 連勝！`, '#ffe14d', 30);
    } else {
      this.losses++;
      this.result = '小霓贏了這局…';
      this.expr = 'smug';
      st.rpsRoundStreak = 0;
      const r = this.layoutPos().robot;
      app.fx.burst(r.x, r.y, 30, { colors: ['#ffe14d', '#ff3dd8'], speed: 400, life: 0.7, size: 3, type: P_SPARK });
      app.fx.addShake(6);
      app.audio.sfx('round_lose');
    }
    app.store.save();
    this.tally.textContent = `${this.wins} : ${this.losses}`;
  }

  matchOver() {
    const { app } = this;
    const st = app.store.data.stats;
    const won = this.wins >= 2;
    this.phase = 'done';
    if (won) {
      st.rpsMatchStreak = (st.rpsMatchStreak || 0) + 1;
      st.rpsBestMatchStreak = Math.max(st.rpsBestMatchStreak || 0, st.rpsMatchStreak);
      this.addScore(300 + st.rpsMatchStreak * 50);
      app.achievements.unlock('rps_win');
      this.expr = 'sad';
      app.fx.showBanner('你獲勝！', `對決連勝 ${st.rpsMatchStreak}`, '#3dff8c', 1.6);
      app.fx.burst(this.W / 2, this.H / 2, 80, { colors: ['#ffe14d', '#3dff8c', '#22e6ff', '#ff3dd8'], speed: 800, life: 1.3, size: 6, type: P_SHARD, g: 600, glow: false });
    } else {
      st.rpsMatchStreak = 0;
      this.expr = 'happy';
      app.fx.showBanner('小霓獲勝', '再接再厲！', '#ff4d6a', 1.6);
    }
    this.streakEl.textContent = st.rpsMatchStreak;
    app.store.save();
    setTimeout(() => this.finish({
      title: won ? '🏆 你贏得對決！' : '小霓贏得對決',
      win: won,
      lines: [
        ['比數', `${this.wins} : ${this.losses}（平手 ${this.draws}）`],
        ['目前對決連勝', `${st.rpsMatchStreak}`],
        ['最佳對決連勝', `${st.rpsBestMatchStreak || 0}`],
        ['最佳單局連勝', `${st.rpsBestRoundStreak || 0}`],
      ],
    }), 1400);
  }

  layoutPos() {
    const { W, H } = this;
    if (W > H * 1.15) {
      return { robot: { x: W * 0.3, y: H * 0.5, s: Math.min(H * 0.42, W * 0.25) }, player: { x: W * 0.72, y: H * 0.55, s: Math.min(H * 0.32, 160) } };
    }
    return { robot: { x: W / 2, y: H * 0.3, s: Math.min(W * 0.5, H * 0.22) }, player: { x: W / 2, y: H * 0.72, s: Math.min(W * 0.32, 150) } };
  }

  render(ctx, W, H) {
    const t = this.app.engine.time;
    const L = this.layoutPos();
    const { robot, player } = L;
    drawRobot(ctx, robot.x, robot.y, robot.s, this.state === 'play' || this.state === 'over' ? this.expr : 'idle', t, this.blinkT < 0);

    // 小霓的手
    const hx = robot.x + robot.s * (W > H * 1.15 ? 0.75 : 0.72);
    const hy = robot.y + robot.s * 0.45;
    if (this.phase === 'chant') {
      const bob = Math.abs(Math.sin(this.chantT / 0.6 * Math.PI)) * robot.s * 0.18;
      drawSign(ctx, 'rock', hx, hy - bob, robot.s * 0.42, '#ffe14d', -0.2);
    } else if (this.robotPick && (this.phase === 'reveal' || this.phase === 'done')) {
      drawSign(ctx, this.robotPick, hx, hy, robot.s * 0.5, '#ffe14d', -0.15);
    }

    // 文字：口號或結果
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const midY = W > H * 1.15 ? H * 0.22 : (robot.y + player.y) / 2 + robot.s * 0.12;
    const midX = W > H * 1.15 ? W * 0.72 : W / 2;
    if (this.state === 'play') {
      let text = '', color = '#ffffff', size = Math.min(W, H) * 0.09;
      if (this.phase === 'ready') { text = `第 ${this.round} 局　準備…`; size *= 0.6; color = '#c9d3f5'; }
      else if (this.phase === 'chant') { text = CHANT[this.chantIdx] || ''; color = this.chantIdx === 2 ? '#ff3dd8' : '#22e6ff'; size *= this.chantIdx === 2 ? 1.3 : 1; }
      else if (this.phase === 'reveal' || this.phase === 'retry' || this.phase === 'done') {
        text = this.result; size *= 0.55;
        color = this.result.startsWith('你贏') ? '#3dff8c' : this.result.startsWith('平') ? '#b48cff' : this.result.startsWith('沒') ? '#ffe14d' : '#ff4d6a';
      }
      ctx.font = `900 ${Math.round(size)}px "Noto Sans TC", system-ui, sans-serif`;
      ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.strokeText(text, midX, midY);
      ctx.fillStyle = color;
      ctx.shadowColor = color; ctx.shadowBlur = 18;
      ctx.fillText(text, midX, midY);
    }
    ctx.restore();

    // 玩家
    const h = this.app.input.primary();
    const live = h ? FROM_GESTURE[h.gesture] : null;
    const show = this.playerPick || live;
    ctx.save();
    ctx.strokeStyle = 'rgba(34,230,255,0.35)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(player.x, player.y, player.s * 0.75, 0, TAU); ctx.stroke();
    ctx.restore();
    if (show) drawSign(ctx, show, player.x, player.y + player.s * 0.1, player.s, this.playerPick ? '#22e6ff' : 'rgba(34,230,255,0.6)');
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c9d3f5';
    ctx.font = `700 ${Math.round(Math.min(16, W * 0.04))}px system-ui, sans-serif`;
    const label = this.playerPick ? `你出：${NAMES[this.playerPick]}` : live ? `偵測到：${NAMES[live]}` : '比出 ✊ ✌️ 🖐️';
    ctx.fillText(label, player.x, player.y + player.s * 0.95);
    if (this.robotPick && this.phase !== 'chant') ctx.fillText(`小霓出：${NAMES[this.robotPick]}`, hx, hy + robot.s * 0.42);
    ctx.restore();
  }
}
