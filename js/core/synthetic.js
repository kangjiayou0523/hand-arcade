// 模擬手部：用滑鼠／觸控位置與鍵盤產生 21 個關節點，走跟真實鏡頭完全相同的辨識流程
// 用於 ?debug=1 除錯模式，以及鏡頭無法使用時的「觸控／滑鼠模式」
import { G } from './gestures.js';

// 以「手腕到中指根部 = 1」為單位的手部座標（y 往上為負）
const MCP = { 1: [-0.3, -0.95], 2: [0, -1], 3: [0.25, -0.95], 4: [0.48, -0.85] };
const DIR = { 1: [-0.12, -1], 2: [0, -1], 3: [0.12, -1], 4: [0.3, -1] };
const LEN = { 1: 0.95, 2: 1.05, 3: 0.95, 4: 0.75 };

function norm(v) { const l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; }

function finger(out, f, extended) {
  const m = MCP[f];
  const base = 5 + (f - 1) * 4; // MCP 編號：5, 9, 13, 17
  out[base] = m;
  if (extended) {
    const dir = norm(DIR[f]);
    const L = LEN[f];
    out[base + 1] = [m[0] + dir[0] * L * 0.45, m[1] + dir[1] * L * 0.45];
    out[base + 2] = [m[0] + dir[0] * L * 0.72, m[1] + dir[1] * L * 0.72];
    out[base + 3] = [m[0] + dir[0] * L, m[1] + dir[1] * L];
  } else {
    out[base + 1] = [m[0], m[1] - 0.25];
    out[base + 2] = [m[0] + 0.02, m[1] - 0.08];
    out[base + 3] = [m[0] + 0.02, m[1] + 0.22];
  }
}

function pose(g) {
  const p = new Array(21);
  p[0] = [0, 0];
  const e = {
    [G.OPEN]: [1, 1, 1, 1], [G.FIST]: [0, 0, 0, 0], [G.THUMB]: [0, 0, 0, 0],
    [G.YA]: [1, 1, 0, 0], [G.POINT]: [1, 0, 0, 0], [G.PINCH]: [0, 1, 1, 1], [G.NONE]: [1, 1, 0, 1],
  }[g] || [1, 0, 0, 0];
  for (let f = 1; f <= 4; f++) finger(p, f, !!e[f - 1]);
  // 拇指
  if (g === G.OPEN || g === G.NONE) {
    p[1] = [-0.35, -0.15]; p[2] = [-0.6, -0.35]; p[3] = [-0.8, -0.55]; p[4] = [-0.95, -0.75];
  } else if (g === G.THUMB) {
    p[1] = [-0.35, -0.2]; p[2] = [-0.45, -0.55]; p[3] = [-0.5, -0.95]; p[4] = [-0.55, -1.55];
  } else if (g === G.PINCH) {
    // OK 手勢：食指彎向拇指
    p[5] = [-0.3, -0.95]; p[6] = [-0.42, -1.3]; p[7] = [-0.55, -1.48]; p[8] = [-0.62, -1.5];
    p[1] = [-0.35, -0.15]; p[2] = [-0.55, -0.45]; p[3] = [-0.62, -0.95]; p[4] = [-0.64, -1.42];
  } else {
    // 收起的拇指橫在掌心
    p[1] = [-0.35, -0.15]; p[2] = [-0.45, -0.35]; p[3] = [-0.35, -0.6]; p[4] = [-0.1, -0.65];
  }
  return p;
}

const POSES = {};
for (const g of Object.values(G)) POSES[g] = pose(g);

/** 每個手勢以哪個點對齊游標 */
function anchorOf(g, p) {
  if (g === G.PINCH) return [(p[4][0] + p[8][0]) / 2, (p[4][1] + p[8][1]) / 2];
  if (g === G.POINT || g === G.YA) return p[8];
  // 掌心
  let x = 0, y = 0;
  for (const i of [0, 5, 9, 13, 17]) { x += p[i][0]; y += p[i][1]; }
  return [x / 5, y / 5];
}

/** 產生某個手勢的 21 點骨架（教學示範與模擬輸入共用） */
export function buildPose(g, x, y, S, mirror = false, t = 0) {
  const p = POSES[g] || POSES[G.OPEN];
  const a = anchorOf(g, p);
  const sx = mirror ? -1 : 1;
  // 輕微擺動，讓畫面看起來像真的手
  const jx = Math.sin(t * 1.7) * 0.6, jy = Math.cos(t * 1.3) * 0.6;
  const lm = new Array(21);
  for (let i = 0; i < 21; i++) {
    lm[i] = { x: x + (p[i][0] - a[0]) * S * sx + jx, y: y + (p[i][1] - a[1]) * S + jy };
  }
  return lm;
}

export const DEBUG_KEYS = {
  '1': G.OPEN, '2': G.FIST, '3': G.PINCH, '4': G.THUMB, '5': G.YA,
  '6': G.OPEN, '7': G.FIST, '8': G.POINT, '0': G.POINT,
};

export class SyntheticHands {
  /**
   * @param mode 'debug' | 'pointer'
   */
  constructor(target, mode = 'debug') {
    this.mode = mode;
    this.x = innerWidth / 2;
    this.y = innerHeight * 0.6;
    this.inside = mode === 'debug';
    this.down = false;
    this.gesture = G.POINT;
    this.spaceHeld = false;
    this.second = false;     // 第二隻手（雙手測試）
    this.hidden = false;     // 模擬手離開畫面
    this.wobble = 0;
    this.ac = new AbortController();
    const sig = { signal: this.ac.signal, passive: true };
    const move = (e) => { this.x = e.clientX; this.y = e.clientY; this.inside = true; };
    target.addEventListener('pointermove', move, sig);
    target.addEventListener('pointerdown', (e) => { move(e); this.down = true; }, sig);
    target.addEventListener('pointerup', (e) => { this.down = false; if (e.pointerType !== 'mouse') this.inside = false; }, sig);
    target.addEventListener('pointercancel', () => { this.down = false; this.inside = false; }, sig);
    document.documentElement.addEventListener('pointerleave', () => { if (mode === 'pointer') this.inside = false; }, sig);
    if (mode === 'debug') {
      window.addEventListener('keydown', (e) => {
        if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
        const k = e.key.toLowerCase();
        if (DEBUG_KEYS[k]) this.gesture = DEBUG_KEYS[k];
        else if (k === ' ') { this.spaceHeld = true; e.preventDefault(); }
        else if (k === 'h') this.second = !this.second;
        else if (k === 'n') this.hidden = !this.hidden;
      }, { signal: this.ac.signal });
      window.addEventListener('keyup', (e) => { if (e.key === ' ') this.spaceHeld = false; }, { signal: this.ac.signal });
    }
  }

  currentGesture() {
    if (this.mode === 'pointer') return this.down ? G.PINCH : G.POINT;
    return this.spaceHeld ? G.PINCH : this.gesture;
  }

  /** 產生目前的模擬手部資料：[{ lm:[{x,y}], label }] */
  produce(t) {
    const out = [];
    if (this.hidden || !this.inside) return out;
    if (this.mode === 'pointer' && !this.down && matchMedia('(pointer: coarse)').matches) return out;
    const g = this.currentGesture();
    const S = Math.min(innerWidth, innerHeight) * 0.13;
    out.push({ lm: this._build(g, this.x, this.y, S, false, t), label: 'Right' });
    if (this.second) {
      out.push({ lm: this._build(g, innerWidth - this.x, this.y, S, true, t + 1.3), label: 'Left' });
    }
    return out;
  }

  _build(g, x, y, S, mirror, t) { return buildPose(g, x, y, S, mirror, t); }

  destroy() { this.ac.abort(); }
}
