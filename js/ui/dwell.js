// 手勢操作介面：食指指向停留 1 秒，或「捏一下」，就能點選按鈕（按鈕上顯示圓形倒數）
import { G } from '../core/gestures.js';

const DWELL_TIME = 1.0;
const SELECTOR = 'button:not([disabled]), [data-dwell]';

export class Dwell {
  constructor(app) {
    this.app = app;
    this.target = null;
    this.progress = 0;
    this.cooldown = 0;
    this.enabled = true;
    app.input.on('pinch', (e) => this._onPinch(e));
  }

  _find(x, y) {
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return null;
    const hit = document.elementFromPoint(x, y);
    if (!hit) return null;
    const t = hit.closest(SELECTOR);
    if (!t || t.closest('[inert]') || t.closest('[hidden]')) return null;
    return t;
  }

  _setTarget(t) {
    if (this.target === t) return;
    if (this.target) {
      this.target.classList.remove('g-hover');
      this.target.style.removeProperty('--dwell');
    }
    this.target = t;
    this.progress = 0;
    if (t) {
      t.classList.add('g-hover');
      this.app.audio.sfx('hover');
    }
  }

  _activate(t) {
    this.cooldown = 0.7;
    this.progress = 0;
    t.style.removeProperty('--dwell');
    t.classList.add('g-press');
    setTimeout(() => t.classList.remove('g-press'), 220);
    this.app.fx.vibrate(15);
    // 觸發一般的 click，讓手勢與觸控走同一套處理
    if (t.tagName === 'INPUT' && t.type === 'range') {
      t.dispatchEvent(new CustomEvent('gesture-activate', { bubbles: true }));
    } else {
      t.click();
    }
  }

  _onPinch(e) {
    if (!this.enabled || this.app.inputMode === 'pointer') return;
    const prim = this.app.input.primary();
    if (!prim || e.hand !== prim || this.cooldown > 0) return;
    const t = this._find(prim.pinchPt.x, prim.pinchPt.y) || this.target;
    // 遊戲中的按鈕（例如暫停）若標記 data-nopinch，只接受停留，避免與遊戲手勢衝突
    if (t && !(t.hasAttribute('data-nopinch') && !this.app.paused)) this._activate(t);
  }

  update(dt) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    const prim = this.app.input.primary();
    if (!this.enabled || !prim || this.app.inputMode === 'pointer') { this._setTarget(null); return; }
    const pinch = prim.gesture === G.PINCH;
    const x = pinch ? prim.pinchPt.x : prim.tip.x;
    const y = pinch ? prim.pinchPt.y : prim.tip.y;
    const t = this._find(x, y);
    this._setTarget(t);
    if (!t) return;
    if (prim.gesture === G.POINT && this.cooldown <= 0) {
      this.progress += dt / DWELL_TIME;
      t.style.setProperty('--dwell', this.progress.toFixed(3));
      if (this.progress >= 1) this._activate(t);
    } else if (prim.gesture !== G.PINCH) {
      this.progress = Math.max(0, this.progress - dt * 2);
      t.style.setProperty('--dwell', this.progress.toFixed(3));
    }
  }
}
