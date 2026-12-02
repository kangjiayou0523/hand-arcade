// 通知（成就解鎖等）：從上方滑入，幾秒後自動消失，多個會排隊
import { esc } from './dom.js';

export class Toasts {
  constructor(app) {
    this.app = app;
    this.el = app.dom.toasts;
  }

  show({ icon = '✨', title = '', text = '', kind = '' } = {}) {
    const t = document.createElement('div');
    t.className = `toast glass ${kind}`;
    t.innerHTML = `<span class="toast-ic">${esc(icon)}</span><div><b>${esc(title)}</b><small>${esc(text)}</small></div>`;
    this.el.appendChild(t);
    // 最多同時顯示 3 個
    while (this.el.children.length > 3) this.el.firstElementChild.remove();
    setTimeout(() => {
      t.classList.add('out');
      setTimeout(() => t.remove(), 400);
    }, 3600);
    return t;
  }
}
