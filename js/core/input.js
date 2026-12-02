// 手部輸入中樞：把鏡頭偵測或模擬輸入轉成統一的「手」物件，處理平滑、預測、手勢穩定與事件
import { LandmarkFilter } from './filter.js';
import { classify, GestureStabilizer, G, palmCenter } from './gestures.js';

const TRAIL_LEN = 24;
export const HAND_COLORS = ['#22e6ff', '#ff3dd8'];

class Hand {
  constructor(slot) {
    this.slot = slot;
    this.color = HAND_COLORS[slot];
    this.present = false;
    this.label = 'Right';            // 使用者真正的左右手
    this.raw = mk21();                // 偵測座標（像素）
    this.lm = mk21();                 // 平滑後
    this.prev = mk21();               // 上一次平滑結果（求速度）
    this.vel = mk21();                // 每秒像素
    this.view = mk21();               // 繪製用（預測補間後）
    this.filter = new LandmarkFilter();
    this.stab = new GestureStabilizer();
    this.gesture = G.NONE;
    this.rawGesture = G.NONE;
    this.ext = [false, false, false, false, false];
    this.pinchDist = 1;
    this.size = 60;
    this.tDetect = 0;
    this.lastSeen = 0;
    this.missed = 0;
    this.tip = { x: 0, y: 0 };        // 食指指尖
    this.palm = { x: 0, y: 0 };
    this.pinchPt = { x: 0, y: 0 };
    this.prevTip = { x: 0, y: 0 };    // 上一個繪製幀的指尖
    this.speed = 0;                   // 指尖速度（像素／秒，平滑）
    this.swiping = false;             // 是否正在揮砍
    this.trail = [];                  // [{x,y,t,s}]
    for (let i = 0; i < TRAIL_LEN; i++) this.trail.push({ x: 0, y: 0, t: -1, s: 0 });
    this.trailHead = 0;
    this.appeared = 0;
  }
}

function mk21() { const a = new Array(21); for (let i = 0; i < 21; i++) a[i] = { x: 0, y: 0 }; return a; }

export class HandInput {
  constructor(app) {
    this.app = app;
    this.hands = [new Hand(0), new Hand(1)];
    this.listeners = new Map();
    this.confirmFrames = 3;
    this.lastAnyHand = 0;
    this.mapping = { ox: 0, oy: 0, dw: 1, dh: 1 };
    this.configure(app.store.settings);
  }

  configure(settings) {
    // 平滑程度：越高越穩但反應慢一點；靈敏度：越高越快確認手勢
    const s = settings.smoothing;
    const minCutoff = 6 - s * 5.2;          // 6 ~ 0.8 Hz
    const beta = 0.012 - s * 0.006;
    for (const h of this.hands) h.filter.configure(minCutoff, beta);
    this.confirmFrames = Math.round(5 - settings.sensitivity * 3); // 5 ~ 2 幀
    this.swipeThreshold = 2.4 - settings.sensitivity * 1.3;          // 2.4 ~ 1.1 畫面／秒
  }

  on(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(fn);
    return () => this.listeners.get(type).delete(fn);
  }

  emit(type, ev) {
    const set = this.listeners.get(type);
    if (set) for (const fn of [...set]) fn(ev);
  }

  /** 計算鏡頭畫面（object-fit: cover、左右鏡像）到螢幕的對應 */
  updateMapping(video, W, H) {
    const vw = video.videoWidth || 640, vh = video.videoHeight || 480;
    const s = Math.max(W / vw, H / vh);
    const m = this.mapping;
    m.dw = vw * s; m.dh = vh * s;
    m.ox = (W - m.dw) / 2; m.oy = (H - m.dh) / 2;
  }

  /** 由 MediaPipe 結果轉成像素座標後送入 */
  ingestMediaPipe(res, t) {
    const list = [];
    const m = this.mapping;
    if (res && res.landmarks) {
      for (let i = 0; i < res.landmarks.length; i++) {
        const src = res.landmarks[i];
        const lm = new Array(21);
        for (let j = 0; j < 21; j++) {
          lm[j] = { x: m.ox + (1 - src[j].x) * m.dw, y: m.oy + src[j].y * m.dh };
        }
        // MediaPipe 假設輸入為鏡像畫面；前鏡頭原始畫面未鏡像，所以左右要對調
        const cat = res.handednesses?.[i]?.[0] || res.handedness?.[i]?.[0];
        const name = cat ? (cat.categoryName || cat.displayName) : 'Right';
        list.push({ lm, label: name === 'Left' ? 'Right' : 'Left' });
      }
    }
    this.ingest(list, t);
  }

  /** list: [{lm:[{x,y}] 像素, label}], t: 秒 */
  ingest(list, t) {
    const hands = this.hands;
    const used = [false, false];
    const assign = new Array(list.length).fill(-1);
    // 依手腕位置配對到既有的手，避免兩手 ID 互換
    for (let i = 0; i < list.length && i < 2; i++) {
      let best = -1, bestD = Infinity;
      for (let s = 0; s < 2; s++) {
        if (used[s] || !hands[s].present) continue;
        const dx = hands[s].lm[0].x - list[i].lm[0].x, dy = hands[s].lm[0].y - list[i].lm[0].y;
        const dd = dx * dx + dy * dy;
        if (dd < bestD) { bestD = dd; best = s; }
      }
      const lim = Math.min(innerWidth, innerHeight) * 0.45;
      if (best >= 0 && bestD < lim * lim) { assign[i] = best; used[best] = true; }
    }
    for (let i = 0; i < list.length && i < 2; i++) {
      if (assign[i] >= 0) continue;
      const s = used[0] ? 1 : 0;
      if (used[s]) continue;
      assign[i] = s; used[s] = true;
    }

    for (let s = 0; s < 2; s++) {
      const h = hands[s];
      const idx = assign.indexOf(s);
      if (idx < 0) {
        if (h.present) {
          h.missed++;
          // 允許短暫遺失（約 0.15 秒）不閃爍
          if (t - h.lastSeen > 0.15) this._lose(h, t);
        }
        continue;
      }
      const item = list[idx];
      if (!h.present) {
        h.filter.reset();
        h.stab.reset();
        h.present = true;
        h.appeared = t;
        h.trailHead = 0;
        for (const p of h.trail) p.t = -1;
        h.speed = 0;
      }
      h.label = item.label;
      h.missed = 0;
      const dtD = Math.max(1e-3, t - h.tDetect);
      const fresh = t - h.lastSeen > 0.2;
      h.lastSeen = t;
      for (let j = 0; j < 21; j++) { h.prev[j].x = h.lm[j].x; h.prev[j].y = h.lm[j].y; h.raw[j].x = item.lm[j].x; h.raw[j].y = item.lm[j].y; }
      h.filter.apply(h.raw, h.lm, t);
      for (let j = 0; j < 21; j++) {
        if (fresh) { h.vel[j].x = 0; h.vel[j].y = 0; continue; }
        const vx = (h.lm[j].x - h.prev[j].x) / dtD, vy = (h.lm[j].y - h.prev[j].y) / dtD;
        h.vel[j].x = h.vel[j].x * 0.4 + vx * 0.6;
        h.vel[j].y = h.vel[j].y * 0.4 + vy * 0.6;
      }
      if (fresh) for (let j = 0; j < 21; j++) { h.view[j].x = h.lm[j].x; h.view[j].y = h.lm[j].y; }
      h.tDetect = t;

      const sens = this.app.store.settings.sensitivity;
      const c = classify(h.lm, {
        wasPinching: h.gesture === G.PINCH,
        pinchOn: 0.26 + sens * 0.12,
        pinchOff: 0.42 + sens * 0.12,
      });
      h.rawGesture = c.gesture;
      h.ext = c.ext;
      h.pinchDist = c.pinch;
      h.size = c.size;
      if (h.stab.push(c.gesture, this.confirmFrames, t)) {
        const prev = h.gesture;
        h.gesture = h.stab.stable;
        this.emit('gesture', { hand: h, gesture: h.gesture, prev, t });
        if (h.gesture === G.PINCH) this.emit('pinch', { hand: h, t });
        if (prev === G.PINCH) this.emit('pinchend', { hand: h, t });
      }
    }
    if (hands[0].present || hands[1].present) this.lastAnyHand = t;
  }

  _lose(h, t) {
    h.present = false;
    const prev = h.gesture;
    h.gesture = G.NONE;
    h.rawGesture = G.NONE;
    h.stab.reset();
    h.speed = 0;
    h.swiping = false;
    if (prev !== G.NONE) {
      this.emit('gesture', { hand: h, gesture: G.NONE, prev, t });
      if (prev === G.PINCH) this.emit('pinchend', { hand: h, t });
    }
    this.emit('lost', { hand: h, t });
  }

  /** 每個繪製幀呼叫：預測補間、速度、尾跡 */
  update(dt, t) {
    for (const h of this.hands) {
      if (!h.present) continue;
      if (t - h.lastSeen > 0.35) { this._lose(h, t); continue; }
      // 用速度做短暫外推，讓 60fps 繪製跟上較低頻率的偵測，又不增加延遲
      const age = Math.min(0.06, Math.max(0, t - h.tDetect));
      const k = 1 - Math.exp(-dt * 40);
      for (let j = 0; j < 21; j++) {
        const tx = h.lm[j].x + h.vel[j].x * age;
        const ty = h.lm[j].y + h.vel[j].y * age;
        h.view[j].x += (tx - h.view[j].x) * k;
        h.view[j].y += (ty - h.view[j].y) * k;
      }
      h.prevTip.x = h.tip.x; h.prevTip.y = h.tip.y;
      h.tip.x = h.view[8].x; h.tip.y = h.view[8].y;
      palmCenter(h.view, h.palm);
      h.pinchPt.x = (h.view[4].x + h.view[8].x) / 2;
      h.pinchPt.y = (h.view[4].y + h.view[8].y) / 2;
      if (t - h.appeared < 0.05) { h.prevTip.x = h.tip.x; h.prevTip.y = h.tip.y; }
      const inst = Math.hypot(h.tip.x - h.prevTip.x, h.tip.y - h.prevTip.y) / Math.max(dt, 1e-3);
      h.speed = h.speed * 0.55 + inst * 0.45;
      // 揮砍判斷：指尖速度超過門檻（每秒幾個畫面短邊），靈敏度越高門檻越低
      const wasSwiping = h.swiping;
      h.swiping = h.speed / Math.min(innerWidth, innerHeight) > this.swipeThreshold * (wasSwiping ? 0.7 : 1);
      if (h.swiping && !wasSwiping) {
        this.emit('swipe', { hand: h, t, dx: h.tip.x - h.prevTip.x, dy: h.tip.y - h.prevTip.y });
      }
      const p = h.trail[h.trailHead];
      p.x = h.tip.x; p.y = h.tip.y; p.t = t; p.s = h.speed;
      h.trailHead = (h.trailHead + 1) % TRAIL_LEN;
    }
  }

  /** 依慣用手設定取得主要的手 */
  primary() {
    const [a, b] = this.hands;
    if (a.present && !b.present) return a;
    if (b.present && !a.present) return b;
    if (!a.present && !b.present) return null;
    const pref = this.app.store.settings.hand === 'left' ? 'Left' : 'Right';
    if (a.label === pref && b.label !== pref) return a;
    if (b.label === pref && a.label !== pref) return b;
    return a;
  }

  present() { return this.hands.filter((h) => h.present); }

  anyHand() { return this.hands[0].present || this.hands[1].present; }

  /** 依時間順序讀取尾跡（舊到新） */
  trailPoints(h, maxAge, now, out) {
    out.length = 0;
    for (let i = 0; i < TRAIL_LEN; i++) {
      const p = h.trail[(h.trailHead + i) % TRAIL_LEN];
      if (p.t >= 0 && now - p.t <= maxAge) out.push(p);
    }
    return out;
  }

  clearAll(t) {
    for (const h of this.hands) if (h.present) this._lose(h, t);
  }
}
