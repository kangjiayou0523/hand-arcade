// 特效中樞：粒子、畫面震動、手機震動、飄字、連擊大字、畫面邊緣發光、閃光
import { ParticlePool, P_DOT, P_SPARK, P_SHARD, P_DROP, P_RING } from './particles.js';

export { P_DOT, P_SPARK, P_SHARD, P_DROP, P_RING };

const FLOAT_MAX = 40;

export class FX {
  constructor(app) {
    this.app = app;
    this.particles = new ParticlePool(2000);
    this.shake = 0;          // 震動強度（像素）
    this.shakeT = 0;
    this._off = { x: 0, y: 0 };
    this.floats = [];
    for (let i = 0; i < FLOAT_MAX; i++) this.floats.push({ alive: false, x: 0, y: 0, vy: 0, life: 0, max: 1, text: '', color: '#fff', size: 24 });
    this.combo = { n: 0, life: 0, label: '' };
    this.edge = 0;           // 邊緣發光強度
    this.edgeColor = '255,61,216';
    this.flashA = 0;
    this.flashColor = '255,255,255';
    this.banner = { text: '', sub: '', life: 0, max: 1, color: '#22e6ff' };
  }

  setCap(n) { this.particles.setCap(n); }

  burst(x, y, n, o) {
    const scale = this.particles.cap / 1600;
    this.particles.burst(x, y, Math.max(2, Math.round(n * Math.min(1, 0.35 + scale))), o);
  }
  emit(x, y, o) { return this.particles.emit(x, y, o); }

  /** 擊中回饋：粒子＋震動＋手機震動 */
  hit(x, y, color, power = 1) {
    this.burst(x, y, 18 * power, { colors: [color, '#ffffff'], speed: 420 * power, life: 0.55, size: 3.5, type: P_SPARK, drag: 3 });
    this.burst(x, y, 1, { color, type: P_RING, size: 12 * power, life: 0.4, speed: 0 });
    this.addShake(4 * power);
    this.vibrate(Math.round(12 + 10 * power));
  }

  addShake(px) { this.shake = Math.min(26, this.shake + px); }

  vibrate(pattern) {
    if (!this.app.store.settings.vibrate) return;
    try { navigator.vibrate && navigator.vibrate(pattern); } catch (e) { /* 不支援就略過 */ }
  }

  flash(color = '255,255,255', a = 0.5) { this.flashColor = color; this.flashA = Math.max(this.flashA, a); }

  floatText(x, y, text, color = '#ffffff', size = 26) {
    let f = this.floats.find((p) => !p.alive);
    if (!f) f = this.floats[0];
    Object.assign(f, { alive: true, x, y, vy: -90, life: 0.9, max: 0.9, text, color, size });
  }

  setCombo(n) {
    if (n >= 3) {
      this.combo.n = n;
      this.combo.life = 1.2;
      this.edge = Math.min(1, 0.35 + n * 0.06);
    }
  }

  showBanner(text, sub = '', color = '#22e6ff', dur = 1.4) {
    Object.assign(this.banner, { text, sub, color, life: dur, max: dur });
  }

  shakeOffset() { return this._off; }

  update(dt, realDt) {
    this.particles.update(dt);
    const rdt = realDt;
    this.shakeT += rdt;
    this.shake *= Math.exp(-rdt * 9);
    if (this.shake < 0.2) { this.shake = 0; this._off.x = 0; this._off.y = 0; }
    else {
      this._off.x = (Math.random() * 2 - 1) * this.shake;
      this._off.y = (Math.random() * 2 - 1) * this.shake;
    }
    for (const f of this.floats) {
      if (!f.alive) continue;
      f.life -= rdt; f.y += f.vy * rdt; f.vy *= Math.exp(-rdt * 2);
      if (f.life <= 0) f.alive = false;
    }
    this.combo.life -= rdt;
    this.edge *= Math.exp(-rdt * 1.6);
    this.flashA *= Math.exp(-rdt * 6);
    this.banner.life -= rdt;
  }

  /** 世界層（會跟著畫面震動）：粒子、飄字 */
  drawWorld(ctx) {
    this.particles.draw(ctx);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floats) {
      if (!f.alive) continue;
      const k = f.life / f.max;
      const pop = k > 0.8 ? 1 + (k - 0.8) * 2.5 : 1;
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.font = `900 ${Math.round(f.size * pop)}px "Noto Sans TC", system-ui, sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  /** 螢幕層（不震動）：邊緣發光、閃光、連擊字、橫幅 */
  drawScreen(ctx, W, H) {
    if (this.edge > 0.02) {
      ctx.save();
      const e = this.edge;
      const s = Math.min(W, H) * 0.22;
      const t = performance.now() / 1000;
      const col = this.edgeColor;
      const pulse = 0.75 + 0.25 * Math.sin(t * 12);
      const grads = [
        [0, 0, 0, s, 0, 0, W, s],
        [0, H, 0, H - s, 0, H - s, W, s],
        [0, 0, s, 0, 0, 0, s, H],
        [W, 0, W - s, 0, W - s, 0, s, H],
      ];
      for (const [x0, y0, x1, y1, rx, ry, rw, rh] of grads) {
        const g = ctx.createLinearGradient(x0, y0, x1, y1);
        g.addColorStop(0, `rgba(${col},${0.55 * e * pulse})`);
        g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(rx, ry, rw, rh);
      }
      ctx.restore();
    }
    if (this.flashA > 0.01) {
      ctx.fillStyle = `rgba(${this.flashColor},${this.flashA})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (this.combo.life > 0) {
      const k = this.combo.life / 1.2;
      const pop = k > 0.85 ? 1 + (k - 0.85) * 3 : 1;
      ctx.save();
      ctx.translate(W / 2, H * 0.3);
      ctx.rotate(-0.06);
      ctx.scale(pop, pop);
      ctx.globalAlpha = Math.min(1, k * 2.5);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fs = Math.round(Math.min(W, H) * 0.12);
      ctx.font = `italic 900 ${fs}px "Orbitron", system-ui, sans-serif`;
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(255,61,216,0.6)';
      ctx.strokeText(`COMBO x${this.combo.n}`, 0, 0);
      const g = ctx.createLinearGradient(0, -fs / 2, 0, fs / 2);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#ffe14d'); g.addColorStop(1, '#ff3dd8');
      ctx.fillStyle = g;
      ctx.fillText(`COMBO x${this.combo.n}`, 0, 0);
      ctx.restore();
    }
    const b = this.banner;
    if (b.life > 0) {
      const k = b.life / b.max;
      const inK = Math.min(1, (1 - k) * 6);
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 3) * inK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const fs = Math.round(Math.min(W, H) * 0.1);
      ctx.translate(W / 2, H * 0.45);
      const sc = 0.7 + inK * 0.3;
      ctx.scale(sc, sc);
      ctx.font = `900 ${fs}px "Noto Sans TC", system-ui, sans-serif`;
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(0,0,0,0.5)';
      ctx.strokeText(b.text, 0, 0);
      ctx.fillStyle = b.color;
      ctx.shadowColor = b.color; ctx.shadowBlur = 24;
      ctx.fillText(b.text, 0, 0);
      if (b.sub) {
        ctx.shadowBlur = 0;
        ctx.font = `700 ${Math.round(fs * 0.36)}px "Noto Sans TC", system-ui, sans-serif`;
        ctx.fillStyle = '#ffffff';
        ctx.fillText(b.sub, 0, fs * 0.8);
      }
      ctx.restore();
    }
  }

  reset() {
    this.particles.clear();
    for (const f of this.floats) f.alive = false;
    this.combo.life = 0;
    this.edge = 0;
    this.flashA = 0;
    this.banner.life = 0;
    this.shake = 0;
  }
}
