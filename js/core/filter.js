// One Euro Filter：低速時強力平滑去抖動，高速時降低平滑減少延遲
// 參考：Casiez et al. 2012, "1€ Filter"

function alpha(cutoff, dt) {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

export class OneEuroFilter {
  constructor(minCutoff = 1.5, beta = 0.01, dCutoff = 1.2) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
    this.reset();
  }

  reset() {
    this.x = null;
    this.dx = 0;
    this.t = 0;
  }

  filter(value, t) {
    if (this.x === null) {
      this.x = value;
      this.dx = 0;
      this.t = t;
      return value;
    }
    const dt = Math.max(1e-3, t - this.t);
    this.t = t;
    const rawDx = (value - this.x) / dt;
    const aD = alpha(this.dCutoff, dt);
    this.dx = aD * rawDx + (1 - aD) * this.dx;
    const cutoff = this.minCutoff + this.beta * Math.abs(this.dx);
    const a = alpha(cutoff, dt);
    this.x = a * value + (1 - a) * this.x;
    return this.x;
  }
}

/** 一隻手 21 個關節點的 x / y 濾波器組 */
export class LandmarkFilter {
  constructor(count = 21) {
    this.fx = [];
    this.fy = [];
    for (let i = 0; i < count; i++) {
      this.fx.push(new OneEuroFilter());
      this.fy.push(new OneEuroFilter());
    }
  }

  configure(minCutoff, beta) {
    for (let i = 0; i < this.fx.length; i++) {
      this.fx[i].minCutoff = minCutoff; this.fx[i].beta = beta;
      this.fy[i].minCutoff = minCutoff; this.fy[i].beta = beta;
    }
  }

  reset() {
    for (const f of this.fx) f.reset();
    for (const f of this.fy) f.reset();
  }

  /** src / dst：[{x,y}]，t：秒 */
  apply(src, dst, t) {
    for (let i = 0; i < src.length; i++) {
      dst[i].x = this.fx[i].filter(src[i].x, t);
      dst[i].y = this.fy[i].filter(src[i].y, t);
    }
  }
}
