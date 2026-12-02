// 手勢辨識單元測試：node tests/gestures.test.mjs
// 以模擬手部骨架（各種大小、旋轉角度、左右手）驗證 classify 的結果
import { classify, G, GestureStabilizer } from '../js/core/gestures.js';

globalThis.innerWidth = 800; globalThis.innerHeight = 600;
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.document = { documentElement: { addEventListener() {} } };
globalThis.matchMedia = () => ({ matches: false });
const { SyntheticHands } = await import('../js/core/synthetic.js');

let fail = 0, pass = 0;
const sh = new SyntheticHands({ addEventListener() {} }, 'debug');
function rotate(lm, ang, cx, cy) {
  const c = Math.cos(ang), s = Math.sin(ang);
  return lm.map((p) => ({ x: cx + (p.x - cx) * c - (p.y - cy) * s, y: cy + (p.x - cx) * s + (p.y - cy) * c }));
}
const gestures = [G.OPEN, G.FIST, G.PINCH, G.THUMB, G.YA, G.POINT];
for (const g of gestures) {
  for (const scale of [40, 80, 140]) {
    for (const mirror of [false, true]) {
      // 比讚依賴「拇指朝上」，只測小角度
      const angles = g === G.THUMB ? [-0.2, 0, 0.2] : [-0.6, -0.3, 0, 0.3, 0.6];
      for (const ang of angles) {
        let lm = sh._build(g, 400, 300, scale, mirror, 0);
        lm = rotate(lm, ang, 400, 300);
        const r = classify(lm);
        if (r.gesture === g) pass++;
        else { fail++; console.log(`✗ ${g} scale=${scale} mirror=${mirror} ang=${ang} → ${r.gesture}`); }
      }
    }
  }
}
// 穩定器：需要連續 N 幀才確認
const st = new GestureStabilizer();
let changed = 0;
for (const g of [G.OPEN, G.FIST, G.OPEN, G.OPEN, G.OPEN]) if (st.push(g, 3, 0)) changed++;
if (st.stable === G.OPEN && changed === 1) pass++; else { fail++; console.log('✗ 穩定器', st.stable, changed); }
console.log(`手勢測試：通過 ${pass}，失敗 ${fail}`);
process.exit(fail ? 1 : 0);
