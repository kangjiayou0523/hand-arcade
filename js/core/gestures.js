// 手勢辨識模組：只用 21 個關節點（螢幕像素座標）計算，不依賴其他模型
// 關節編號：0 手腕；拇指 1-4；食指 5-8；中指 9-12；無名指 13-16；小指 17-20

export const G = Object.freeze({
  NONE: 'none',
  OPEN: 'open',     // 張開手掌（布）
  FIST: 'fist',     // 握拳（石頭）
  PINCH: 'pinch',   // 捏
  THUMB: 'thumb',   // 比讚
  YA: 'ya',         // 比 YA（剪刀）
  POINT: 'point',   // 食指指向
});

export const GESTURE_LABEL = {
  none: '—',
  open: '張開手掌',
  fist: '握拳',
  pinch: '捏',
  thumb: '比讚',
  ya: '比 YA',
  point: '食指指向',
};

export const GESTURE_EMOJI = {
  none: '·', open: '🖐️', fist: '✊', pinch: '🤏', thumb: '👍', ya: '✌️', point: '☝️',
};

const TIPS = [4, 8, 12, 16, 20];
const PIPS = [3, 6, 10, 14, 18];
const MCPS = [2, 5, 9, 13, 17];

function d(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

export function handSize(lm) {
  // 手腕到中指根部的距離，作為手掌尺度（與遠近無關的比例基準）
  return Math.max(1, d(lm[0], lm[9]));
}

export function palmCenter(lm, out = { x: 0, y: 0 }) {
  out.x = (lm[0].x + lm[5].x + lm[9].x + lm[13].x + lm[17].x) / 5;
  out.y = (lm[0].y + lm[5].y + lm[9].y + lm[13].y + lm[17].y) / 5;
  return out;
}

/**
 * 分析單一畫面的手勢
 * @param lm 21 點 {x,y}
 * @param opts { wasPinching, pinchOn, pinchOff }
 * @returns {{ gesture, ext:boolean[], pinch:number, size:number }}
 */
export function classify(lm, opts = {}) {
  const size = handSize(lm);
  const w = lm[0];
  const ext = [false, false, false, false, false];

  // 四指：指尖離手腕比 PIP 關節遠很多才算伸直
  for (let f = 1; f < 5; f++) {
    const tip = lm[TIPS[f]], pip = lm[PIPS[f]], mcp = lm[MCPS[f]];
    const dt = d(tip, w), dp = d(pip, w);
    ext[f] = dt > dp * 1.12 && d(tip, mcp) > size * 0.42;
  }
  // 拇指：指尖遠離食指根部，而且比 IP 關節更外側
  ext[0] = d(lm[4], lm[5]) > size * 0.55 && d(lm[4], w) > d(lm[3], w) * 1.04;

  const pinch = d(lm[4], lm[8]) / size;
  const pinchOn = opts.pinchOn || 0.32;
  const pinchOff = opts.pinchOff || 0.48;
  const indexOut = d(lm[8], w) / size > 1.0;   // 食指沒有完全縮進掌心（排除握拳誤判）
  const thr = opts.wasPinching ? pinchOff : pinchOn;

  let gesture = G.NONE;
  const fingers = (ext[1] ? 1 : 0) + (ext[2] ? 1 : 0) + (ext[3] ? 1 : 0) + (ext[4] ? 1 : 0);

  if (pinch < thr && indexOut && !(fingers === 4 && pinch > pinchOn)) {
    gesture = G.PINCH;
  } else if (fingers >= 4) {
    gesture = G.OPEN;
  } else if (fingers === 0) {
    // 拇指是整隻手最高點而且伸直 => 比讚
    let minY = Infinity;
    for (let i = 0; i < 21; i++) if (i !== 4 && i !== 3 && lm[i].y < minY) minY = lm[i].y;
    const thumbUp = ext[0] && lm[4].y < minY - size * 0.05 && lm[4].y < lm[2].y - size * 0.4;
    gesture = thumbUp ? G.THUMB : G.FIST;
  } else if (ext[1] && ext[2] && !ext[3] && !ext[4]) {
    gesture = G.YA;
  } else if (ext[1] && !ext[2] && !ext[3] && !ext[4]) {
    gesture = G.POINT;
  } else if (fingers === 3 && ext[1] && ext[2]) {
    // 無名指半彎的 YA，常見於真實手勢
    gesture = ext[4] ? G.OPEN : G.YA;
  }
  return { gesture, ext, pinch, size };
}

/**
 * 穩定器：原始手勢必須連續 N 次相同才確認，避免誤判
 */
export class GestureStabilizer {
  constructor() {
    this.stable = G.NONE;
    this.candidate = G.NONE;
    this.count = 0;
    this.since = 0;
  }

  reset() {
    this.stable = G.NONE;
    this.candidate = G.NONE;
    this.count = 0;
  }

  /** 回傳 true 代表穩定手勢有變化 */
  push(raw, frames, t) {
    if (raw === this.candidate) this.count++;
    else { this.candidate = raw; this.count = 1; }
    // 捏的反應要快一點；放開（NONE）要慢一點避免閃爍
    let need = frames;
    if (raw === G.PINCH) need = Math.max(2, frames - 1);
    if (raw === G.NONE) need = frames + 2;
    if (this.candidate !== this.stable && this.count >= need) {
      this.stable = this.candidate;
      this.since = t;
      return true;
    }
    return false;
  }
}
