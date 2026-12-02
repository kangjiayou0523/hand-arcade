// 粒子系統：固定大小物件池，不在遊戲中一直建立新物件
// 粒子種類：0 圓點光、1 火花線條、2 碎片（方塊旋轉）、3 果汁滴（受重力，有拖影）、4 光環
export const P_DOT = 0, P_SPARK = 1, P_SHARD = 2, P_DROP = 3, P_RING = 4;

export class ParticlePool {
  constructor(max = 2000) {
    this.max = max;
    this.cap = max;
    this.items = new Array(max);
    for (let i = 0; i < max; i++) {
      this.items[i] = { alive: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 1, color: '#fff', type: 0, g: 0, drag: 0, rot: 0, vr: 0, glow: true };
    }
    this.count = 0;
    this.cursor = 0;
  }

  setCap(n) { this.cap = Math.max(50, Math.min(this.max, n)); }

  /** 取得一個空的粒子；滿了就覆蓋最舊的 */
  spawn() {
    if (this.count >= this.cap) {
      // 超過上限時直接覆蓋下一個位置，確保不爆量
      const p = this.items[this.cursor];
      this.cursor = (this.cursor + 1) % this.cap;
      return p;
    }
    for (let n = 0; n < this.cap; n++) {
      const i = (this.cursor + n) % this.cap;
      const p = this.items[i];
      if (!p.alive) {
        this.cursor = (i + 1) % this.cap;
        p.alive = true;
        this.count++;
        return p;
      }
    }
    return this.items[0];
  }

  emit(x, y, o = {}) {
    const p = this.spawn();
    p.x = x; p.y = y;
    p.vx = o.vx || 0; p.vy = o.vy || 0;
    p.life = p.max = o.life || 0.6;
    p.size = o.size || 3;
    p.color = o.color || '#ffffff';
    p.type = o.type || 0;
    p.g = o.g || 0;
    p.drag = o.drag ?? 1.5;
    p.rot = o.rot || Math.random() * 6.28;
    p.vr = o.vr ?? (Math.random() - 0.5) * 10;
    p.glow = o.glow ?? true;
    return p;
  }

  /** 爆發：n 顆粒子向四面八方 */
  burst(x, y, n, o = {}) {
    const sp = o.speed || 300;
    const spread = o.spread ?? Math.PI * 2;
    const dir = o.dir || 0;
    const colors = o.colors || [o.color || '#ffffff'];
    for (let i = 0; i < n; i++) {
      const a = dir + (Math.random() - 0.5) * spread;
      const s = sp * (0.25 + Math.random() * 0.85);
      this.emit(x, y, {
        vx: Math.cos(a) * s + (o.vx || 0),
        vy: Math.sin(a) * s + (o.vy || 0),
        life: (o.life || 0.7) * (0.5 + Math.random() * 0.7),
        size: (o.size || 3) * (0.5 + Math.random()),
        color: colors[(Math.random() * colors.length) | 0],
        type: o.type || 0,
        g: o.g || 0,
        drag: o.drag,
        glow: o.glow,
      });
    }
  }

  update(dt) {
    if (dt <= 0) return;
    let alive = 0;
    const items = this.items;
    for (let i = 0; i < this.max; i++) {
      const p = items[i];
      if (!p.alive) continue;
      p.life -= dt;
      if (p.life <= 0) { p.alive = false; continue; }
      alive++;
      const dr = Math.exp(-p.drag * dt);
      p.vx *= dr; p.vy = p.vy * dr + p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    this.count = alive;
  }

  draw(ctx) {
    const items = this.items;
    ctx.save();
    for (let pass = 0; pass < 2; pass++) {
      // 第一輪畫一般混合（果汁、碎片），第二輪畫發光
      ctx.globalCompositeOperation = pass === 0 ? 'source-over' : 'lighter';
      for (let i = 0; i < this.max; i++) {
        const p = items[i];
        if (!p.alive || (pass === 1) !== p.glow) continue;
        const f = p.life / p.max;
        ctx.globalAlpha = Math.min(1, f * 1.6);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;
        switch (p.type) {
          case P_SPARK: {
            ctx.lineWidth = p.size * f;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
            ctx.stroke();
            break;
          }
          case P_SHARD: {
            // 旋轉的長方形碎片：直接算四個角，避免每顆粒子 save/restore
            const hx = p.size / 2, hy = p.size / 4;
            const c = Math.cos(p.rot), sn = Math.sin(p.rot);
            ctx.beginPath();
            ctx.moveTo(p.x + c * hx - sn * hy, p.y + sn * hx + c * hy);
            ctx.lineTo(p.x - c * hx - sn * hy, p.y - sn * hx + c * hy);
            ctx.lineTo(p.x - c * hx + sn * hy, p.y - sn * hx - c * hy);
            ctx.lineTo(p.x + c * hx + sn * hy, p.y + sn * hx - c * hy);
            ctx.closePath();
            ctx.fill();
            break;
          }
          case P_DROP: {
            const r = p.size * (0.5 + f * 0.5);
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha *= 0.5;
            ctx.lineWidth = r;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke();
            break;
          }
          case P_RING: {
            const r = p.size * (1 + (1 - f) * 3);
            ctx.lineWidth = 3 * f + 0.5;
            ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
            break;
          }
          default: {
            const r = p.size * (0.4 + f * 0.6);
            ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
          }
        }
      }
    }
    ctx.restore();
  }

  clear() {
    for (const p of this.items) p.alive = false;
    this.count = 0;
  }
}
