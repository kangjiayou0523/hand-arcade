// 手部視覺：霓虹骨架、指尖發光尾跡、選單游標與停留倒數圈
import { G } from '../core/gestures.js';

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

const tmp = [];

export function drawSkeleton(ctx, hand, alpha = 1) {
  const p = hand.view;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const unit = Math.max(2, hand.size * 0.06);
  // 外層光暈
  ctx.strokeStyle = hand.color;
  ctx.globalAlpha = 0.22 * alpha;
  ctx.lineWidth = unit * 2.6;
  ctx.beginPath();
  for (const [a, b] of HAND_CONNECTIONS) { ctx.moveTo(p[a].x, p[a].y); ctx.lineTo(p[b].x, p[b].y); }
  ctx.stroke();
  // 中層
  ctx.globalAlpha = 0.55 * alpha;
  ctx.lineWidth = unit;
  ctx.stroke();
  // 白色核心
  ctx.strokeStyle = '#ffffff';
  ctx.globalAlpha = 0.85 * alpha;
  ctx.lineWidth = Math.max(1, unit * 0.32);
  ctx.stroke();
  // 關節點
  ctx.fillStyle = hand.color;
  for (let i = 0; i < 21; i++) {
    const r = (i % 4 === 0 && i > 0 ? 1.25 : 0.8) * unit;
    ctx.globalAlpha = 0.35 * alpha;
    ctx.beginPath(); ctx.arc(p[i].x, p[i].y, r * 1.9, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.95 * alpha;
  for (let i = 0; i < 21; i++) {
    ctx.beginPath(); ctx.arc(p[i].x, p[i].y, unit * 0.45, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** 指尖尾跡：揮越快越亮越長 */
export function drawTrail(ctx, input, hand, now, color, boost = 1) {
  const speedN = hand.speed / Math.min(innerWidth, innerHeight); // 每秒幾個畫面寬
  const maxAge = 0.12 + Math.min(0.28, speedN * 0.08) * boost;
  const pts = input.trailPoints(hand, maxAge, now, tmp);
  if (pts.length < 2) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  const glow = Math.min(1, 0.25 + speedN * 0.25) * boost;
  const baseW = Math.max(3, hand.size * 0.16);
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const f = i / (pts.length - 1);
      const sp = Math.min(1, b.s / Math.min(innerWidth, innerHeight) / 3);
      ctx.strokeStyle = pass === 0 ? color : '#ffffff';
      ctx.globalAlpha = (pass === 0 ? 0.5 : 0.8) * f * glow * (0.4 + sp * 0.6);
      ctx.lineWidth = (pass === 0 ? baseW * 2.2 : baseW * 0.55) * (0.3 + f * 0.9) * (0.6 + sp * 0.8);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  ctx.restore();
}

/** 指尖光點 */
export function drawTipGlow(ctx, x, y, color, r = 10, intensity = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
  g.addColorStop(0, 'rgba(255,255,255,' + 0.9 * intensity + ')');
  g.addColorStop(0.25, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.8 * intensity;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r * 3, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** 選單游標，含停留倒數圈 */
export function drawCursor(ctx, hand, progress, t) {
  const pinch = hand.gesture === G.PINCH;
  const x = pinch ? hand.pinchPt.x : hand.tip.x;
  const y = pinch ? hand.pinchPt.y : hand.tip.y;
  const R = 22;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = hand.color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.5;
  ctx.setLineDash([6, 6]);
  ctx.lineDashOffset = -t * 30;
  ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  if (progress > 0) {
    ctx.globalAlpha = 1;
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.stroke();
    ctx.strokeStyle = hand.color;
    ctx.lineWidth = 10;
    ctx.globalAlpha = 0.35;
    ctx.stroke();
  }
  ctx.restore();
  drawTipGlow(ctx, x, y, hand.color, pinch ? 9 : 6, 1);
}
