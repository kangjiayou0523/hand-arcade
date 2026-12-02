// 設定面板：畫質、追蹤靈敏度與平滑、骨架、鏡頭亮度、慣用手、音量、震動、重置紀錄（二次確認）
import { QUALITY_LABEL } from '../core/quality.js';

const SLIDERS = {
  camBrightness: { label: '鏡頭背景亮度', min: 0, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + '%' },
  sensitivity: { label: '追蹤靈敏度', min: 0, max: 1, step: 0.1, fmt: (v) => ['很低', '低', '低', '中低', '中低', '中', '中高', '中高', '高', '高', '很高'][Math.round(v * 10)] },
  smoothing: { label: '平滑程度', min: 0, max: 1, step: 0.1, fmt: (v) => ['最靈敏', '很低', '低', '低', '中低', '中', '中高', '中高', '高', '很高', '最平滑'][Math.round(v * 10)] },
  music: { label: '音樂音量', min: 0, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + '%' },
  sfx: { label: '音效音量', min: 0, max: 1, step: 0.05, fmt: (v) => Math.round(v * 100) + '%' },
};

export class SettingsPanel {
  constructor(app) {
    this.app = app;
    this.el = null;
  }

  get isOpen() { return !!this.el; }

  open() {
    if (this.el) return;
    const { app } = this;
    const s = app.store.settings;
    const seg = (key, opts) => `<div class="seg" data-seg="${key}">${opts.map(([v, l]) => `<button class="seg-btn${s[key] === v ? ' on' : ''}" data-v="${v}">${l}</button>`).join('')}</div>`;
    const tog = (key, label) => `<div class="set-row"><span>${label}</span><button class="toggle${s[key] ? ' on' : ''}" data-toggle="${key}" role="switch" aria-checked="${s[key]}"><i></i></button></div>`;
    const sld = (key) => {
      const c = SLIDERS[key];
      return `<div class="set-row slider-row"><span>${c.label}</span>
        <div class="slider" data-slider="${key}">
          <button class="sl-btn" data-d="-1" aria-label="減少">−</button>
          <input type="range" min="${c.min}" max="${c.max}" step="${c.step}" value="${s[key]}" aria-label="${c.label}">
          <button class="sl-btn" data-d="1" aria-label="增加">＋</button>
          <b class="sl-val">${c.fmt(s[key])}</b>
        </div></div>`;
    };
    const el = document.createElement('div');
    el.className = 'modal-back settings-modal';
    el.innerHTML = `
      <div class="panel glass modal-panel settings-panel" role="dialog" aria-label="設定">
        <div class="set-head"><h2>⚙️ 設定</h2><button class="btn btn-primary" data-act="close">完成</button></div>
        <section><h3>畫面</h3>
          <div class="set-row"><span>畫質</span>${seg('quality', ['auto', 'low', 'medium', 'high'].map((q) => [q, QUALITY_LABEL[q]]))}</div>
          <p class="set-note">自動：依 FPS 調整粒子數量、解析度與手部偵測頻率。目前等級：<b data-cur-q>${QUALITY_LABEL[app.quality.level]}</b></p>
          ${tog('skeleton', '顯示手部骨架')}
          ${sld('camBrightness')}
          ${tog('camHidden', '完全隱藏鏡頭畫面')}
        </section>
        <section><h3>手勢</h3>
          ${sld('sensitivity')}
          ${sld('smoothing')}
          <div class="set-row"><span>慣用手</span>${seg('hand', [['left', '左手'], ['right', '右手'], ['both', '雙手']])}</div>
        </section>
        <section><h3>聲音與震動</h3>
          ${sld('music')}
          ${sld('sfx')}
          ${tog('muted', '靜音')}
          ${tog('vibrate', '手機震動')}
        </section>
        <section><h3>資料</h3>
          <div class="set-row"><span>重新看手勢教學</span><button class="btn btn-mini" data-act="tutorial">開始</button></div>
          <div class="set-row"><span>重置所有紀錄</span><button class="btn btn-mini btn-danger" data-act="reset">重置…</button></div>
          <p class="set-note">🔒 鏡頭影像只在你的裝置上處理，不會上傳。所有紀錄只存在這台裝置的瀏覽器中。</p>
        </section>
      </div>`;
    app.dom.overlay.appendChild(el);
    this.el = el;
    this.ac = new AbortController();
    const sig = { signal: this.ac.signal };
    el.addEventListener('click', (e) => this._click(e), sig);
    el.addEventListener('input', (e) => {
      const sl = e.target.closest('[data-slider]');
      if (sl) this._set(sl.dataset.slider, parseFloat(e.target.value), sl);
    }, sig);
    this.qOff = () => { const q = el.querySelector('[data-cur-q]'); if (q) q.textContent = QUALITY_LABEL[app.quality.level]; };
    app.quality.onChange(this.qOff);
    app.dwell.enabled = true;
  }

  _set(key, v, sl) {
    const c = SLIDERS[key];
    v = Math.max(c.min, Math.min(c.max, Math.round(v / c.step) * c.step));
    v = Math.round(v * 100) / 100;
    this.app.store.setSetting(key, v);
    if (sl) {
      sl.querySelector('input').value = v;
      sl.querySelector('.sl-val').textContent = c.fmt(v);
    }
    this.app.applySettings();
    if (key === 'sfx') this.app.audio.sfx('pop');
  }

  _click(e) {
    const { app } = this;
    const t = e.target;
    if (t === this.el) { this.close(); return; }
    const segBtn = t.closest('.seg-btn');
    if (segBtn) {
      const key = segBtn.parentElement.dataset.seg;
      const v = segBtn.dataset.v;
      segBtn.parentElement.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('on', b === segBtn));
      if (key === 'quality') app.quality.set(v);
      else { app.store.setSetting(key, v); app.applySettings(); }
      return;
    }
    const tg = t.closest('[data-toggle]');
    if (tg) {
      const key = tg.dataset.toggle;
      const v = !app.store.settings[key];
      app.store.setSetting(key, v);
      tg.classList.toggle('on', v);
      tg.setAttribute('aria-checked', v);
      app.applySettings();
      if (key === 'vibrate' && v) app.fx.vibrate(40);
      return;
    }
    const slb = t.closest('.sl-btn');
    if (slb) {
      const sl = slb.closest('[data-slider]');
      const key = sl.dataset.slider;
      this._set(key, app.store.settings[key] + SLIDERS[key].step * Number(slb.dataset.d), sl);
      return;
    }
    const act = t.closest('[data-act]')?.dataset.act;
    if (act === 'close') this.close();
    else if (act === 'tutorial') { this.close(); app.paused = false; app.scenes.go('tutorial'); }
    else if (act === 'reset') this._confirmReset();
  }

  _confirmReset() {
    const { app } = this;
    const box = document.createElement('div');
    box.className = 'modal-back confirm-modal';
    box.innerHTML = `
      <div class="panel glass modal-panel" role="alertdialog">
        <div class="err-icon">⚠️</div>
        <h2>確定要重置嗎？</h2>
        <p>所有遊戲的最高分、成就、統計與教學紀錄都會被刪除，<b>無法復原</b>。<br>（設定會恢復成預設值）</p>
        <div class="btn-row">
          <button class="btn btn-xl" data-c="no">取消</button>
          <button class="btn btn-xl btn-danger" data-c="yes">確定刪除</button>
        </div>
      </div>`;
    app.dom.overlay.appendChild(box);
    box.addEventListener('click', (e) => {
      const c = e.target.closest('[data-c]')?.dataset.c;
      if (!c && e.target !== box) return;
      box.remove();
      if (c === 'yes') {
        app.store.resetAll();
        app.applySettings();
        app.toasts.show({ icon: '🗑️', title: '已重置所有紀錄', text: '重新開始你的手勢冒險吧！' });
        this.close();
        app.paused = false;
        app.scenes.go('menu');
      }
    });
  }

  close() {
    if (!this.el) return;
    this.ac.abort();
    this.app.quality.listeners = this.app.quality.listeners.filter((f) => f !== this.qOff);
    this.el.remove();
    this.el = null;
    const cur = this.app.scenes.current;
    // 從主選單打開時重新整理（例如最高分歸零）
    if (cur && !cur.isGame && this.app.scenes.name === 'menu') this.app.scenes.go('menu');
  }
}
