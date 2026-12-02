// 空中畫畫：食指指向＝畫筆、握拳＝停筆、張開手掌停留＝清除畫面。支援雙手同時畫，作品可存成 PNG
import { BaseGame } from './base.js';
import { G } from '../core/gestures.js';
import { P_SPARK, P_DOT } from '../fx/fx.js';

const COLORS = ['#22e6ff', '#ff3dd8', '#3dff8c', '#ffe14d', '#ff6a3d', '#b48cff', '#ffffff'];
const BRUSHES = { neon: '霓虹', rainbow: '彩虹', spark: '火花' };
const CLEAR_HOLD = 1.2;

export class PaintGame extends BaseGame {
  get id() { return 'paint'; }

  constructor(app) {
    super(app);
    this.timeLimit = 120;
    this.music = 'paint';
    this.tint = [180, 140, 255];
    this.trails = false;
    this.showCursor = false;
  }

  introHTML() {
    return `
      <p class="intro-text">用<b>食指</b>在空中作畫！兩隻手可以一起畫。<br>指向下方工具列停留 1 秒可以換顏色和筆刷。創作時間 120 秒，也可以隨時按「完成」。</p>
      <div class="gesture-list">
        <div><b>☝️</b>食指指向＝下筆</div>
        <div><b>✊</b>握拳＝停筆</div>
        <div><b>🖐️</b>張開手掌停住＝清除</div>
      </div>
      <div class="btn-row"><button class="btn btn-primary btn-xl" data-start="go">開始創作</button></div>`;
  }

  setup() {
    this.color = COLORS[0];
    this.brush = 'neon';
    this.size = 1;
    this.ink = 0;
    this.usedColors = new Set();
    this.usedBrushes = new Set();
    this.pens = [{ down: false, pts: [], hue: 0, len: 0 }, { down: false, pts: [], hue: 180, len: 0 }];
    this.clearHold = [0, 0];
    this.art = document.createElement('canvas');
    this.actx = this.art.getContext('2d');
    this.makeArt();
    const bar = document.createElement('div');
    bar.className = 'paint-bar glass';
    bar.innerHTML = `
      <div class="pb-group">${COLORS.map((c, i) => `<button class="swatch${i === 0 ? ' on' : ''}" data-color="${c}" style="--sw:${c}" aria-label="顏色 ${i + 1}"></button>`).join('')}</div>
      <div class="pb-group">${Object.entries(BRUSHES).map(([k, n], i) => `<button class="btn btn-mini brush${i === 0 ? ' on' : ''}" data-brush="${k}">${n}</button>`).join('')}
        <button class="btn btn-mini" data-act="size">粗細</button></div>
      <div class="pb-group">
        <button class="btn btn-mini" data-act="clear">🧹 清除</button>
        <button class="btn btn-mini" data-act="save">💾 存 PNG</button>
        <button class="btn btn-mini btn-primary" data-act="done">✔ 完成</button>
      </div>`;
    this.gameDom.appendChild(bar);
    this.bar = bar;
    this.listen(bar, 'click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.color) {
        this.color = b.dataset.color;
        bar.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('on', s === b));
      } else if (b.dataset.brush) {
        this.brush = b.dataset.brush;
        bar.querySelectorAll('.brush').forEach((s) => s.classList.toggle('on', s === b));
      } else if (b.dataset.act === 'size') {
        this.size = this.size === 1 ? 1.8 : this.size === 1.8 ? 0.6 : 1;
        b.textContent = this.size > 1 ? '粗細：粗' : this.size < 1 ? '粗細：細' : '粗細：中';
      } else if (b.dataset.act === 'clear') this.clearArt();
      else if (b.dataset.act === 'save') this.savePNG();
      else if (b.dataset.act === 'done' && this.state === 'play') this.finish();
    });
  }

  makeArt() {
    const dpr = this.app.quality.dpr;
    const old = this.art.width ? this.art : null;
    let copy = null;
    if (old && old.width) {
      copy = document.createElement('canvas');
      copy.width = old.width; copy.height = old.height;
      copy.getContext('2d').drawImage(old, 0, 0);
    }
    this.art.width = Math.round(this.W * dpr);
    this.art.height = Math.round(this.H * dpr);
    this.actx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.actx.lineCap = 'round';
    this.actx.lineJoin = 'round';
    if (copy) this.actx.drawImage(copy, 0, 0, this.W, this.H);
  }

  resize() { if (this.art) this.makeArt(); }

  clearArt() {
    const { W, H, app } = this;
    this.actx.clearRect(0, 0, W, H);
    app.fx.burst(W / 2, H / 2, 50, { colors: COLORS, speed: 900, life: 0.8, size: 3, type: P_SPARK });
    app.fx.flash('180,140,255', 0.25);
    app.audio.sfx('clear');
    app.fx.vibrate(30);
  }

  overToolbar(x, y) {
    const el = document.elementFromPoint(x, y);
    return !!(el && el.closest && el.closest('.paint-bar, .hud'));
  }

  tick(dt) {
    const { app } = this;
    const hands = app.input.hands;
    for (let i = 0; i < 2; i++) {
      const h = hands[i];
      const pen = this.pens[i];
      // 觸控模式：按住就畫
      const drawing = h.present && (app.inputMode === 'pointer' ? h.gesture === G.PINCH : h.gesture === G.POINT);
      const x = h.tip.x, y = h.tip.y;
      if (drawing && !this.overToolbar(x, y)) {
        if (!pen.down) { pen.down = true; pen.pts.length = 0; app.audio.sfx('pen'); }
        this.stroke(pen, x, y, h);
      } else if (pen.down) {
        pen.down = false;
        pen.pts.length = 0;
      }
      // 張開手掌停住 1.2 秒清除
      if (h.present && h.gesture === G.OPEN && h.speed < Math.min(this.W, this.H) * 0.6) {
        this.clearHold[i] += dt;
        if (this.clearHold[i] >= CLEAR_HOLD) { this.clearHold[i] = -0.8; this.clearArt(); }
      } else this.clearHold[i] = Math.min(0, this.clearHold[i] + dt);
    }
    // 即時分數＝筆畫長度
    const live = Math.round(this.ink / 8);
    if (live !== this.score && this.hud.score) { this.score = live; this.hud.score.textContent = live.toLocaleString('zh-TW'); }
    app.audio.penLevel && app.audio.penLevel(this.pens.some((p) => p.down) ? Math.min(1, (hands[0].speed + hands[1].speed) / 1500) : 0);
  }

  stroke(pen, x, y, h) {
    const ctx = this.actx;
    const pts = pen.pts;
    pts.push({ x, y });
    if (pts.length > 3) pts.shift();
    if (pts.length < 2) return;
    const a = pts[pts.length - 2], b = pts[pts.length - 1];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    if (seg < 0.5) return;
    // 追蹤跳動或瞬間移動時斷開筆畫，避免拉出長直線
    if (seg > Math.min(this.W, this.H) * 0.22) { pts.length = 0; pts.push(b); return; }
    pen.len += seg;
    this.ink += seg;
    this.usedColors.add(this.color);
    this.usedBrushes.add(this.brush);
    const base = Math.max(3, Math.min(this.W, this.H) * 0.012) * this.size;
    // 速度越快線越細，有書法感
    const w = base * Math.max(0.55, 1.25 - h.speed / 2500);
    // 以前一段的中點做二次曲線，筆畫更圓滑
    const p0 = pts.length > 2 ? { x: (pts[0].x + a.x) / 2, y: (pts[0].y + a.y) / 2 } : a;
    const p1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const path = () => { ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.quadraticCurveTo(a.x, a.y, p1.x, p1.y); };
    let color = this.color;
    if (this.brush === 'rainbow') {
      pen.hue = (pen.hue + seg * 0.6) % 360;
      color = `hsl(${pen.hue},100%,60%)`;
    }
    ctx.save();
    if (this.brush === 'spark') {
      ctx.globalCompositeOperation = 'lighter';
      const n = Math.ceil(seg / 4);
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const px = a.x + (b.x - a.x) * t + (Math.random() - 0.5) * w * 2.5;
        const py = a.y + (b.y - a.y) * t + (Math.random() - 0.5) * w * 2.5;
        const r = Math.random() * w * 0.5 + 0.6;
        ctx.globalAlpha = 0.5 + Math.random() * 0.5;
        ctx.fillStyle = Math.random() < 0.3 ? '#ffffff' : color;
        ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 0.25; ctx.strokeStyle = color; ctx.lineWidth = w * 0.4; path(); ctx.stroke();
      if (Math.random() < 0.6) this.app.fx.emit(b.x, b.y, { vx: (Math.random() - 0.5) * 240, vy: (Math.random() - 0.5) * 240 - 60, life: 0.5, size: 2.2, color: Math.random() < 0.5 ? color : '#fff', type: P_SPARK, g: 200 });
    } else {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.16; ctx.lineWidth = w * 3.2; path(); ctx.stroke();
      ctx.globalAlpha = 0.45; ctx.lineWidth = w * 1.6; path(); ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineWidth = w * 0.8; path(); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 0.85; ctx.lineWidth = w * 0.3; path(); ctx.stroke();
    }
    ctx.restore();
  }

  /** 合成深色背景＋作品，輸出 PNG */
  composite() {
    const c = document.createElement('canvas');
    c.width = this.art.width; c.height = this.art.height;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, c.width * 0.3, c.height);
    g.addColorStop(0, '#0a0b24'); g.addColorStop(0.6, '#070818'); g.addColorStop(1, '#12061f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(this.art, 0, 0);
    const s = c.width / this.W;
    ctx.font = `700 ${Math.round(13 * s)}px system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.textAlign = 'right';
    ctx.fillText('手勢遊樂場 Hand Arcade', c.width - 12 * s, c.height - 12 * s);
    return c;
  }

  savePNG() {
    const { app } = this;
    const c = this.composite();
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const name = `hand-arcade-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}.png`;
    const done = (url) => {
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      if (url.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(url), 4000);
    };
    if (c.toBlob) c.toBlob((blob) => done(blob ? URL.createObjectURL(blob) : c.toDataURL('image/png')), 'image/png');
    else done(c.toDataURL('image/png'));
    app.achievements.unlock('paint_save');
    app.toasts.show && app.toasts.show({ icon: '💾', title: '已儲存作品', text: name });
    app.audio.sfx('power');
  }

  finish() {
    if (this.state === 'over') return;
    const inkScore = Math.round(this.ink / 8);
    const bonus = this.usedColors.size * 30 + this.usedBrushes.size * 40;
    this.score = inkScore > 0 ? inkScore + bonus : 0;
    if (this.ink > 400) this.app.achievements.unlock('paint_first');
    const thumb = this.composite();
    const w = 360, h = Math.round(360 * thumb.height / thumb.width);
    const tc = document.createElement('canvas');
    tc.width = w; tc.height = h;
    tc.getContext('2d').drawImage(thumb, 0, 0, w, h);
    super.finish({
      title: '作品完成！',
      lines: [['筆畫長度', `${Math.round(this.ink)} px`], ['使用顏色', `${this.usedColors.size} 種`], ['使用筆刷', `${this.usedBrushes.size} 種`]],
      extraHTML: `<img class="art-thumb" src="${tc.toDataURL('image/png')}" alt="你的作品"><div class="btn-row"><button class="btn btn-green" data-act="save">💾 下載 PNG</button></div>`,
    });
  }

  onResultAction(act) { if (act === 'save') this.savePNG(); }

  render(ctx, W, H) {
    if (this.art.width) ctx.drawImage(this.art, 0, 0, W, H);
  }

  drawOverlay(ctx) {
    const hands = this.app.input.hands;
    for (let i = 0; i < 2; i++) {
      const h = hands[i];
      if (!h.present) continue;
      const pen = this.pens[i];
      const x = h.tip.x, y = h.tip.y;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // 筆尖
      const col = this.brush === 'rainbow' ? `hsl(${pen.hue},100%,60%)` : this.color;
      ctx.fillStyle = col;
      ctx.globalAlpha = pen.down ? 1 : 0.5;
      ctx.beginPath(); ctx.arc(x, y, pen.down ? 7 : 10, 0, Math.PI * 2); pen.down ? ctx.fill() : (ctx.strokeStyle = col, ctx.lineWidth = 2, ctx.stroke());
      // 清除倒數圈
      if (this.clearHold[i] > 0.15) {
        const k = Math.min(1, this.clearHold[i] / CLEAR_HOLD);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ff4d6a'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(h.palm.x, h.palm.y, 60, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = '#fff'; ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('清除中…', h.palm.x, h.palm.y + 5);
      }
      ctx.restore();
    }
  }

  cleanup() {
    this.app.audio.penLevel && this.app.audio.penLevel(0);
    this.art.width = this.art.height = 0;
  }
}
