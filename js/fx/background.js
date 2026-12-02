// 背景：深色漸層＋緩慢飄動的光點與星雲（以低解析度繪製，節省效能）
export class Background {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.dots = [];
    this.t = 0;
    this.tint = [34, 230, 255];   // 目前主題色（遊戲可更換）
    this.targetTint = [34, 230, 255];
    this.pulse = 0;
    this.resize();
  }

  resize() {
    const scale = 0.5; // 半解析度即可，背景本來就是柔和的
    this.W = innerWidth; this.H = innerHeight;
    this.c.width = Math.max(1, Math.round(this.W * scale));
    this.c.height = Math.max(1, Math.round(this.H * scale));
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const n = Math.round(Math.min(90, (this.W * this.H) / 14000));
    this.dots.length = 0;
    for (let i = 0; i < n; i++) this.dots.push(this._dot(true));
  }

  _dot(init) {
    return {
      x: Math.random() * this.W,
      y: init ? Math.random() * this.H : this.H + 10,
      r: 0.6 + Math.random() * 2.2,
      vy: -(4 + Math.random() * 14),
      vx: (Math.random() - 0.5) * 6,
      a: 0.2 + Math.random() * 0.6,
      tw: Math.random() * Math.PI * 2,
      hue: Math.random() < 0.5 ? 0 : 1,
    };
  }

  setTint(rgb) { this.targetTint = rgb; }
  kick(v = 1) { this.pulse = Math.min(1.5, this.pulse + v); }

  draw(dt) {
    this.t += dt;
    this.pulse *= Math.exp(-dt * 3);
    for (let i = 0; i < 3; i++) this.tint[i] += (this.targetTint[i] - this.tint[i]) * Math.min(1, dt * 2);
    const { ctx, W, H, t } = this;
    const g = ctx.createLinearGradient(0, 0, W * 0.3, H);
    g.addColorStop(0, '#0a0b24');
    g.addColorStop(0.55, '#070818');
    g.addColorStop(1, '#12061f');
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 緩慢移動的星雲光暈
    const [r, gg, b] = this.tint.map((v) => v | 0);
    ctx.globalCompositeOperation = 'lighter';
    const blobs = [
      [0.2 + Math.sin(t * 0.07) * 0.1, 0.25 + Math.cos(t * 0.05) * 0.1, `rgba(${r},${gg},${b},`],
      [0.8 + Math.cos(t * 0.06) * 0.1, 0.7 + Math.sin(t * 0.08) * 0.1, 'rgba(255,61,216,'],
      [0.5 + Math.sin(t * 0.04) * 0.2, 1.0, 'rgba(60,255,140,'],
    ];
    const R = Math.max(W, H) * 0.55;
    for (let i = 0; i < blobs.length; i++) {
      const [bx, by, col] = blobs[i];
      const a = (i === 2 ? 0.07 : 0.14) * (1 + this.pulse * 0.6);
      const rg = ctx.createRadialGradient(bx * W, by * H, 0, bx * W, by * H, R);
      rg.addColorStop(0, col + a + ')');
      rg.addColorStop(1, col + '0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, W, H);
    }

    // 漂浮光點
    for (const d of this.dots) {
      d.y += d.vy * dt; d.x += d.vx * dt; d.tw += dt * 2;
      if (d.y < -10 || d.x < -10 || d.x > W + 10) Object.assign(d, this._dot(false));
      const a = d.a * (0.6 + 0.4 * Math.sin(d.tw));
      ctx.fillStyle = d.hue ? `rgba(255,120,230,${a})` : `rgba(${r},${gg},${b},${a})`;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 底部格線，增加電競感
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = `rgba(${r},${gg},${b},0.06)`;
    ctx.lineWidth = 1;
    const horizon = H * 0.62, step = 48;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const p = ((i + (t * 0.25) % 1) / 9);
      const y = horizon + (H - horizon) * p * p;
      ctx.moveTo(0, y); ctx.lineTo(W, y);
    }
    for (let x = -W; x < W * 2; x += step * 2) {
      ctx.moveTo(W / 2 + (x - W / 2) * 0.25, horizon);
      ctx.lineTo(x, H);
    }
    ctx.stroke();
  }
}
