// 手勢教學：一步一步比出各個手勢，辨識成功才進下一步，可略過
import { Scene } from '../core/scenes.js';
import { G, GESTURE_EMOJI } from '../core/gestures.js';
import { buildPose } from '../core/synthetic.js';
import { HAND_CONNECTIONS } from '../fx/handfx.js';
import { P_SPARK, P_RING } from '../fx/fx.js';

const STEPS = [
  { id: 'hand', title: '舉起你的手', text: '把手舉到鏡頭前，手掌朝向螢幕，離鏡頭約 40–80 公分。', demo: G.OPEN, hold: 0.6 },
  { id: G.OPEN, title: '張開手掌 🖐️', text: '五根手指全部張開。用於「打磚塊」移動擋板、「猜拳」的布、清除畫布。', demo: G.OPEN, hold: 0.6 },
  { id: G.FIST, title: '握拳 ✊', text: '把手握緊成拳頭。用於「猜拳」的石頭、畫畫停筆、打磚塊發球。', demo: G.FIST, hold: 0.6 },
  { id: G.PINCH, title: '捏 🤏', text: '拇指和食指的指尖碰在一起。可以點選按鈕，也是「泡泡捏捏樂」的主要動作。', demo: G.PINCH, hold: 0.45 },
  { id: G.THUMB, title: '比讚 👍', text: '握拳後把大拇指朝上豎起來。', demo: G.THUMB, hold: 0.6 },
  { id: G.YA, title: '比 YA ✌️', text: '伸出食指和中指。在「猜拳」中代表剪刀。', demo: G.YA, hold: 0.6 },
  { id: G.POINT, title: '食指指向 ☝️', text: '只伸出食指。指向按鈕停留 1 秒就能點選；在畫畫中就是畫筆。', demo: G.POINT, hold: 0.6 },
  { id: 'swipe', title: '快速揮動 💨', text: '伸出食指，快速往左右揮動，就像揮出光刃！用於「切水果」。', demo: G.POINT, hold: 0 },
];

export class TutorialScene extends Scene {
  enter(params = {}) {
    const { app } = this;
    this.params = params;
    this.showCursor = false;
    this.idx = 0;
    this.holdT = 0;
    this.doneT = 0;
    this.t = 0;
    const pointer = app.inputMode === 'pointer';
    this.mount(`
      <div class="tut-top">
        <div class="tut-steps">${STEPS.map((s, i) => `<i data-i="${i}"></i>`).join('')}</div>
        <button class="btn btn-mini" data-act="skip">略過教學 ⏭</button>
      </div>
      <div class="tut-card glass">
        <p class="tut-num"></p>
        <h2 class="tut-title"></h2>
        <p class="tut-text"></p>
        <div class="tut-progress"><b></b></div>
        <p class="tut-status muted small"></p>
        ${pointer ? '<p class="tut-pointer">目前為觸控／滑鼠模式，不需要手勢。<button class="btn btn-mini" data-act="skip">直接開始</button></p>' : ''}
      </div>`, 'scene-tutorial');
    this.$$('[data-act=skip]').forEach((b) => this.listen(b, 'click', () => this.complete(true)));
    this.onInput('swipe', (e) => {
      if (STEPS[this.idx].id === 'swipe' && this.doneT <= 0) this.success(e.hand.tip.x, e.hand.tip.y);
    });
    this.show();
    app.audio.music('menu');
  }

  show() {
    const s = STEPS[this.idx];
    this.$('.tut-num').textContent = `第 ${this.idx + 1} / ${STEPS.length} 步`;
    this.$('.tut-title').textContent = s.title;
    this.$('.tut-text').textContent = s.text;
    this.$('.tut-status').textContent = '';
    this.$$('.tut-steps i').forEach((el, i) => { el.classList.toggle('done', i < this.idx); el.classList.toggle('cur', i === this.idx); });
    this.holdT = 0;
    const card = this.$('.tut-card');
    card.classList.remove('ok'); card.classList.remove('enter'); void card.offsetWidth; card.classList.add('enter');
  }

  success(x, y) {
    const { app } = this;
    this.doneT = 0.9;
    this.$('.tut-card').classList.add('ok');
    this.$('.tut-status').textContent = '✔ 辨識成功！';
    app.audio.sfx('round_win');
    app.fx.vibrate([20, 40, 20]);
    const px = x ?? app.engine.W / 2, py = y ?? app.engine.H / 2;
    app.fx.burst(px, py, 40, { colors: ['#3dff8c', '#22e6ff', '#ffffff'], speed: 500, life: 0.8, size: 3, type: P_SPARK });
    app.fx.emit(px, py, { color: '#3dff8c', type: P_RING, size: 30, life: 0.5 });
  }

  update(dt) {
    this.t += dt;
    if (this._done) return;
    if (this.doneT > 0) {
      this.doneT -= dt;
      if (this.doneT <= 0) {
        this.idx++;
        if (this.idx >= STEPS.length) this.complete(false);
        else this.show();
      }
      return;
    }
    const s = STEPS[this.idx];
    const h = this.app.input.primary();
    let ok = false;
    if (s.id === 'hand') ok = !!h;
    else if (s.id !== 'swipe') ok = h && h.gesture === s.id;
    const st = this.$('.tut-status');
    if (s.hold) {
      this.holdT = ok ? this.holdT + dt : Math.max(0, this.holdT - dt * 2);
      const k = Math.min(1, this.holdT / s.hold);
      this.$('.tut-progress b').style.width = (k * 100) + '%';
      if (st) st.textContent = !h ? '還沒看到你的手…' : ok ? '很好，保持住！' : `目前辨識：${GESTURE_EMOJI[h.gesture]}`;
      if (k >= 1) this.success(h && h.palm.x, h && h.palm.y);
    } else {
      const sp = h ? Math.min(1, h.speed / (Math.min(innerWidth, innerHeight) * this.app.input.swipeThreshold)) : 0;
      this.$('.tut-progress b').style.width = (sp * 100) + '%';
      if (st) st.textContent = h ? '再快一點！' : '還沒看到你的手…';
    }
  }

  draw(ctx, W, H) {
    // 示範手勢：發光的骨架動畫
    if (this.doneT > 0 || this._done) return;
    const s = STEPS[this.idx];
    const landscape = W > H;
    const S = Math.min(W, H) * (landscape ? 0.2 : 0.16);
    let x = landscape ? W * 0.75 : W / 2;
    let y = landscape ? H * 0.62 : H * 0.72;
    if (s.id === 'swipe') x += Math.sin(this.t * 5) * S * 1.2;
    const lm = buildPose(s.demo, x, y, S, false, this.t * 3);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffe14d';
    ctx.globalAlpha = 0.18 + 0.1 * Math.sin(this.t * 4);
    ctx.lineWidth = S * 0.18;
    ctx.beginPath();
    for (const [a, b] of HAND_CONNECTIONS) { ctx.moveTo(lm[a].x, lm[a].y); ctx.lineTo(lm[b].x, lm[b].y); }
    ctx.stroke();
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = S * 0.05;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    for (const p of lm) { ctx.beginPath(); ctx.arc(p.x, p.y, S * 0.035, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    ctx.save();
    ctx.fillStyle = 'rgba(255,225,77,0.85)';
    ctx.font = `700 ${Math.round(Math.max(13, S * 0.13))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('示範', x, y + S * 0.55);
    ctx.restore();
  }

  complete(skipped) {
    const { app } = this;
    if (this._done) return;
    this._done = true;
    if (!skipped) {
      app.achievements.unlock('tutorial');
      app.fx.showBanner('教學完成！', '開始遊玩吧', '#3dff8c', 1.4);
    }
    app.store.data.tutorialDone = true;
    app.store.save();
    setTimeout(() => app.scenes.go('menu'), skipped ? 0 : 900);
  }
}
