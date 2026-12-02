// 程式繪製的水果（整顆＋切面），預先畫到離屏 canvas 快取，遊戲中只做 drawImage
const TAU = Math.PI * 2;

function mkCanvas(size) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(size);
  return c;
}

function seeds(ctx, n, rx, ry, color, rnd) {
  ctx.fillStyle = color;
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * 0.75;
    ctx.save();
    ctx.translate(Math.cos(a) * rx * d, Math.sin(a) * ry * d);
    ctx.rotate(a);
    ctx.beginPath(); ctx.ellipse(0, 0, rx * 0.06, rx * 0.035, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

function mulberry(seed) {
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function shine(ctx, r, x = -0.35, y = -0.4) {
  const g = ctx.createRadialGradient(r * x, r * y, 0, r * x, r * y, r * 0.6);
  g.addColorStop(0, 'rgba(255,255,255,0.75)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
}

export const FRUITS = {
  watermelon: {
    name: '西瓜', rf: 1.25, juice: '#ff3b5c', juice2: '#ff9aa8', points: 10,
    skin(ctx, r) {
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      g.addColorStop(0, '#5fd36a'); g.addColorStop(1, '#1f7a2c');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      ctx.save(); ctx.clip();
      ctx.strokeStyle = '#0f4d1a'; ctx.lineWidth = r * 0.13;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        for (let y = -r; y <= r; y += r / 8) {
          const x = i * r * 0.32 + Math.sin(y / r * 6 + i) * r * 0.05;
          y === -r ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
      shine(ctx, r);
    },
    flesh(ctx, r, rnd) {
      ctx.fillStyle = '#1f7a2c'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#e9ffd8'; ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.84);
      g.addColorStop(0, '#ff6f86'); g.addColorStop(1, '#f2223f');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 0.84, 0, TAU); ctx.fill();
      seeds(ctx, 14, r * 0.84, r * 0.84, '#1b1010', rnd);
    },
  },
  pineapple: {
    name: '鳳梨', rf: 1.1, juice: '#ffd23b', juice2: '#fff2a0', points: 12,
    skin(ctx, r) {
      // 葉冠
      ctx.fillStyle = '#2f9e44';
      for (let i = -2; i <= 2; i++) {
        ctx.save(); ctx.translate(0, -r * 0.95); ctx.rotate(i * 0.32);
        ctx.beginPath(); ctx.moveTo(-r * 0.12, 0); ctx.quadraticCurveTo(0, -r * (0.9 - Math.abs(i) * 0.15), r * 0.12, 0); ctx.fill();
        ctx.restore();
      }
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.2, r * 0.1, 0, 0, r * 1.1);
      g.addColorStop(0, '#ffd34d'); g.addColorStop(1, '#c76d12');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, r * 0.05, r * 0.78, r, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.clip();
      ctx.strokeStyle = 'rgba(120,60,0,0.6)'; ctx.lineWidth = r * 0.05;
      for (let i = -6; i <= 6; i++) {
        ctx.beginPath(); ctx.moveTo(i * r * 0.28 - r, -r); ctx.lineTo(i * r * 0.28 + r, r * 1.2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(i * r * 0.28 + r, -r); ctx.lineTo(i * r * 0.28 - r, r * 1.2); ctx.stroke();
      }
      ctx.restore();
      shine(ctx, r * 0.9);
    },
    flesh(ctx, r) {
      ctx.fillStyle = '#b8660f'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.88);
      g.addColorStop(0, '#fff6b0'); g.addColorStop(1, '#ffd23b');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(230,170,30,0.6)'; ctx.lineWidth = r * 0.03;
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.22, Math.sin(a) * r * 0.22); ctx.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); ctx.stroke(); }
      ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, TAU); ctx.fill();
    },
  },
  orange: {
    name: '橘子', rf: 0.9, juice: '#ff9a1f', juice2: '#ffd08a', points: 10,
    skin(ctx, r, rnd) {
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      g.addColorStop(0, '#ffc04d'); g.addColorStop(1, '#e8650c');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(160,60,0,0.18)';
      for (let i = 0; i < 60; i++) { const a = rnd() * TAU, d = rnd() * r * 0.95; ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * 0.03, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#3c8d2f'; ctx.beginPath(); ctx.ellipse(r * 0.15, -r * 0.95, r * 0.25, r * 0.1, -0.5, 0, TAU); ctx.fill();
      shine(ctx, r);
    },
    flesh(ctx, r) {
      ctx.fillStyle = '#f07a12'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff3dc'; ctx.beginPath(); ctx.arc(0, 0, r * 0.88, 0, TAU); ctx.fill();
      for (let i = 0; i < 10; i++) {
        const a0 = i / 10 * TAU + 0.04, a1 = (i + 1) / 10 * TAU - 0.04;
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.8);
        g.addColorStop(0, '#ffc266'); g.addColorStop(1, '#ff8a1f');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(Math.cos((a0 + a1) / 2) * r * 0.1, Math.sin((a0 + a1) / 2) * r * 0.1); ctx.arc(0, 0, r * 0.8, a0, a1); ctx.closePath(); ctx.fill();
      }
    },
  },
  mango: {
    name: '芒果', rf: 1.05, juice: '#ffb81c', juice2: '#ffe08a', points: 12,
    skin(ctx, r) {
      ctx.rotate(0.5);
      const g = ctx.createLinearGradient(-r, -r, r, r);
      g.addColorStop(0, '#ff4d3a'); g.addColorStop(0.45, '#ffb21c'); g.addColorStop(1, '#9fcf3a');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.72, r, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#5b3a1a'; ctx.beginPath(); ctx.arc(0, -r * 0.98, r * 0.06, 0, TAU); ctx.fill();
      shine(ctx, r * 0.85);
    },
    flesh(ctx, r) {
      ctx.fillStyle = '#e96b1a'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.9);
      g.addColorStop(0, '#ffe066'); g.addColorStop(1, '#ffae1a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#f5e6b8'; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.22, r * 0.45, 0.5, 0, TAU); ctx.fill();
    },
  },
  apple: {
    name: '蘋果', rf: 0.92, juice: '#fff2c4', juice2: '#ff5a6a', points: 10,
    skin(ctx, r) {
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      g.addColorStop(0, '#ff6b6b'); g.addColorStop(1, '#a8102a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.7);
      ctx.bezierCurveTo(r * 0.6, -r * 1.1, r * 1.15, -r * 0.4, r * 0.85, r * 0.45);
      ctx.bezierCurveTo(r * 0.65, r * 1.0, r * 0.2, r * 1.0, 0, r * 0.85);
      ctx.bezierCurveTo(-r * 0.2, r * 1.0, -r * 0.65, r * 1.0, -r * 0.85, r * 0.45);
      ctx.bezierCurveTo(-r * 1.15, -r * 0.4, -r * 0.6, -r * 1.1, 0, -r * 0.7);
      ctx.fill();
      ctx.strokeStyle = '#5b3a1a'; ctx.lineWidth = r * 0.08; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, -r * 0.7); ctx.lineTo(r * 0.08, -r * 1.05); ctx.stroke();
      ctx.fillStyle = '#3cbf4a'; ctx.beginPath(); ctx.ellipse(r * 0.3, -r * 0.98, r * 0.24, r * 0.1, -0.4, 0, TAU); ctx.fill();
      shine(ctx, r);
    },
    flesh(ctx, r) {
      ctx.fillStyle = '#b3122e'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff6d6'; ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(200,170,90,0.5)'; ctx.lineWidth = r * 0.04;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.35, r * 0.45, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#3a2210';
      for (const [x, y] of [[-0.1, -0.12], [0.1, -0.12], [0, 0.15]]) { ctx.beginPath(); ctx.ellipse(x * r, y * r, r * 0.05, r * 0.08, 0, 0, TAU); ctx.fill(); }
    },
  },
  kiwi: {
    name: '奇異果', rf: 0.85, juice: '#9be15d', juice2: '#e8ffb0', points: 12,
    skin(ctx, r, rnd) {
      const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
      g.addColorStop(0, '#b08a5a'); g.addColorStop(1, '#5e4020');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.85, 0.3, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(60,40,20,0.5)'; ctx.lineWidth = 1;
      for (let i = 0; i < 80; i++) { const a = rnd() * TAU, d = rnd() * r * 0.85; const x = Math.cos(a) * d, y = Math.sin(a) * d; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + r * 0.05, y + r * 0.03); ctx.stroke(); }
      shine(ctx, r * 0.8);
    },
    flesh(ctx, r, rnd) {
      ctx.fillStyle = '#6b4a24'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 0.92);
      g.addColorStop(0, '#d9f59a'); g.addColorStop(1, '#58b52a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1b1408';
      for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + rnd() * 0.1; const d = r * (0.36 + rnd() * 0.08); ctx.beginPath(); ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, r * 0.05, r * 0.025, a, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#fbffe8'; ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, TAU); ctx.fill();
    },
  },
};

export const FRUIT_KEYS = Object.keys(FRUITS);

/** 建立某種大小下所有水果的快取圖 */
export function buildFruitSprites(baseR) {
  const out = {};
  for (const key of FRUIT_KEYS) {
    const F = FRUITS[key];
    const r = baseR * F.rf;
    const size = r * 2.9;
    const whole = mkCanvas(size), inner = mkCanvas(size);
    let ctx = whole.getContext('2d');
    ctx.translate(size / 2, size / 2);
    // 外圍淡淡光暈，讓水果在鏡頭背景上也清楚
    const glow = ctx.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 1.35);
    glow.addColorStop(0, F.juice + 'aa'); glow.addColorStop(1, F.juice + '00');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 1.35, 0, TAU); ctx.fill();
    F.skin(ctx, r, mulberry(key.length * 97));
    ctx = inner.getContext('2d');
    ctx.translate(size / 2, size / 2);
    F.flesh(ctx, r, mulberry(key.length * 31));
    out[key] = { whole, inner, r, size };
  }
  // 炸彈
  const r = baseR * 0.95, size = r * 3;
  const bomb = mkCanvas(size);
  const ctx = bomb.getContext('2d');
  ctx.translate(size / 2, size / 2 + r * 0.1);
  const glow = ctx.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 1.4);
  glow.addColorStop(0, 'rgba(255,40,70,0.55)'); glow.addColorStop(1, 'rgba(255,40,70,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 0, r * 1.4, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#5a5f73'); g.addColorStop(1, '#0c0d14');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#ff2d55'; ctx.lineWidth = r * 0.08;
  ctx.beginPath(); ctx.arc(0, 0, r * 0.97, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#2a2d3a'; ctx.fillRect(-r * 0.25, -r * 1.18, r * 0.5, r * 0.3);
  ctx.strokeStyle = '#c9a36b'; ctx.lineWidth = r * 0.08; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -r * 1.15); ctx.quadraticCurveTo(r * 0.3, -r * 1.5, r * 0.45, -r * 1.35); ctx.stroke();
  ctx.fillStyle = '#ff2d55'; ctx.font = `900 ${r * 0.9}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('✕', 0, r * 0.05);
  shine(ctx, r);
  out.bomb = { whole: bomb, r, size, fuse: { x: r * 0.45, y: -r * 1.35 + r * 0.1 } };
  return out;
}
