// 除錯資訊（只在 ?debug=1 顯示）：FPS、偵測延遲、目前手勢
import { GESTURE_LABEL } from '../core/gestures.js';
import { QUALITY_LABEL } from '../core/quality.js';

export class DebugOverlay {
  constructor(app) {
    this.app = app;
    this.el = app.dom.debug;
    this.el.hidden = false;
    this.t = 0;
    this.el.innerHTML = '<pre class="dbg-pre"></pre><div class="dbg-help">滑鼠＝食指位置｜1 張開 2 握拳 3 捏 4 讚 5 YA 6 布 7 石頭 8 指向｜空白鍵按住＝捏｜H 第二隻手｜N 隱藏手｜P 暫停</div>';
    this.pre = this.el.querySelector('.dbg-pre');
    this.timer = setInterval(() => this.render(), 250);
  }

  render() {
    const { app } = this;
    const e = app.engine;
    const hands = app.input.hands
      .map((h, i) => (h.present ? `手${i + 1}(${h.label === 'Left' ? '左' : '右'}): ${GESTURE_LABEL[h.gesture]} [原始 ${GESTURE_LABEL[h.rawGesture]}] 速度 ${Math.round(h.speed)}` : `手${i + 1}: —`))
      .join('\n');
    const tr = app.tracker;
    this.pre.textContent =
      `FPS ${e.fps.toFixed(0)}  畫質 ${QUALITY_LABEL[app.quality.mode]}(${QUALITY_LABEL[app.quality.level]})\n` +
      `輸入 ${app.inputMode}  MediaPipe ${tr.status}${tr.status === 'ready' ? '/' + tr.delegate : ''}\n` +
      `偵測延遲 ${tr.latency.toFixed(1)}ms  偵測 ${e.detectHz.toFixed(0)}Hz  粒子 ${app.fx.particles.count}\n` +
      `場景 ${app.scenes.name}\n${hands}`;
  }
}
