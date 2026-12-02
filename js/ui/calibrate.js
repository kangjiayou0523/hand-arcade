// 鏡頭校正：提示手離鏡頭的距離、光線是否足夠（偵測畫面亮度）、追蹤是否順暢
import { Scene } from '../core/scenes.js';

export class CalibrateScene extends Scene {
  enter(params = {}) {
    const { app } = this;
    this.next = params.next || 'menu';
    this.showCursor = true;
    this.handHint = false;
    this.lum = -1;
    this.goodT = 0;
    this.sample = document.createElement('canvas');
    this.sample.width = 32; this.sample.height = 24;
    this.sctx = this.sample.getContext('2d', { willReadFrequently: true });
    const cam = app.inputMode === 'camera';
    this.mount(`
      <div class="cal-wrap">
        <div class="cal-card glass">
          <h2>🎯 鏡頭校正</h2>
          <p class="muted small">把手舉到畫面中間的框裡，依照提示調整位置與光線。</p>
          <ul class="cal-list">
            <li data-m="dist"><span class="cal-ic">✋</span><div><b>手的距離</b><small>—</small></div><i class="cal-dot"></i></li>
            <li data-m="light"><span class="cal-ic">💡</span><div><b>光線</b><small>${cam ? '偵測中…' : '模擬輸入模式，不需要鏡頭'}</small></div><i class="cal-dot ${cam ? '' : 'ok'}"></i></li>
            <li data-m="track"><span class="cal-ic">📡</span><div><b>追蹤</b><small>—</small></div><i class="cal-dot"></i></li>
          </ul>
          <div class="btn-row"><button class="btn btn-primary btn-xl" data-act="next">${this.next === 'tutorial' ? '下一步：手勢教學' : '完成校正'}</button></div>
        </div>
      </div>`, 'scene-calibrate');
    this.listen(this.$('[data-act=next]'), 'click', () => this.finish());
    this.timer = setInterval(() => this.measureLight(), 500);
    app.audio.music('menu');
  }

  exit() { clearInterval(this.timer); }

  measureLight() {
    const v = this.app.dom.video;
    if (this.app.inputMode !== 'camera' || !this.app.camera.ready) return;
    try {
      this.sctx.drawImage(v, 0, 0, 32, 24);
      const d = this.sctx.getImageData(0, 0, 32, 24).data;
      let sum = 0;
      for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
      this.lum = sum / (d.length / 4);
    } catch (e) { this.lum = -1; }
  }

  set(m, text, state) {
    const li = this.$(`[data-m=${m}]`);
    if (!li) return;
    li.querySelector('small').textContent = text;
    const dot = li.querySelector('.cal-dot');
    dot.className = 'cal-dot ' + state;
  }

  update(dt) {
    const { app } = this;
    const h = app.input.primary();
    const minDim = Math.min(app.engine.W, app.engine.H);
    let distOK = false;
    if (!h) this.set('dist', '看不到手，請把手舉到框裡', 'bad');
    else {
      const r = h.size / minDim;
      if (r < 0.07) this.set('dist', '太遠了，再靠近鏡頭一點', 'warn');
      else if (r > 0.24) this.set('dist', '太近了，往後退一點', 'warn');
      else { this.set('dist', '距離剛好 ✓', 'ok'); distOK = true; }
    }
    if (app.inputMode === 'camera' && this.lum >= 0) {
      if (this.lum < 55) this.set('light', `太暗了（亮度 ${Math.round(this.lum)}），請開燈或面向光源`, 'bad');
      else if (this.lum < 80) this.set('light', `有點暗（亮度 ${Math.round(this.lum)}），可能影響辨識`, 'warn');
      else if (this.lum > 215) this.set('light', '太亮或背光，避免背對窗戶', 'warn');
      else this.set('light', `光線充足 ✓（亮度 ${Math.round(this.lum)}）`, 'ok');
    }
    if (app.inputMode === 'camera') {
      const hz = app.engine.detectHz, lat = app.tracker.latency;
      if (hz < 8) this.set('track', `偵測頻率偏低（${hz.toFixed(0)} 次／秒），可把畫質調低`, 'warn');
      else this.set('track', `順暢 ✓ ${hz.toFixed(0)} 次／秒，延遲 ${lat.toFixed(0)}ms（${app.tracker.delegate}）`, 'ok');
    } else this.set('track', '模擬輸入（滑鼠／觸控）', 'ok');
    this.goodT = distOK ? this.goodT + dt : 0;
  }

  draw(ctx, W, H) {
    // 中央引導框
    const s = Math.min(W, H) * 0.42;
    const x = W / 2 - s / 2, y = H * (W > H ? 0.5 : 0.58) - s / 2;
    const h = this.app.input.primary();
    const inside = h && h.palm.x > x && h.palm.x < x + s && h.palm.y > y && h.palm.y < y + s;
    const col = inside ? '#3dff8c' : '#22e6ff';
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 4;
    ctx.shadowColor = col; ctx.shadowBlur = 16;
    const c = s * 0.18;
    for (const [px, py, dx, dy] of [[x, y, 1, 1], [x + s, y, -1, 1], [x, y + s, 1, -1], [x + s, y + s, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(px + dx * c, py); ctx.lineTo(px, py); ctx.lineTo(px, py + dy * c); ctx.stroke();
    }
    ctx.restore();
  }

  finish() {
    const { app } = this;
    app.store.data.calibrated = true;
    app.store.save();
    app.achievements.unlock('calibrate');
    if (this.next === 'tutorial' && !app.store.data.tutorialDone) app.scenes.go('tutorial', { first: true });
    else app.scenes.go(this.next === 'tutorial' ? 'menu' : this.next);
  }
}
