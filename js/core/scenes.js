// 場景切換：每個場景有 enter / exit / update / draw，離開時一定會釋放資源
export class Scene {
  constructor(app) {
    this.app = app;
    this.root = null;        // 場景自己的 DOM
    this.ac = null;          // AbortController：離開時自動移除所有事件
    this.disposers = [];
    this.showCursor = true;  // 是否顯示手勢游標
    this.handHint = true;    // 沒偵測到手時是否顯示提示
    this.trails = true;
  }
  /** 建立場景 DOM（掛在 #screen 底下） */
  mount(html, cls = '') {
    const el = document.createElement('section');
    el.className = 'scene ' + cls;
    el.innerHTML = html;
    this.app.dom.screen.appendChild(el);
    this.root = el;
    return el;
  }
  $(sel) { return this.root ? this.root.querySelector(sel) : null; }
  $$(sel) { return this.root ? [...this.root.querySelectorAll(sel)] : []; }
  listen(target, type, fn, opts = {}) {
    target.addEventListener(type, fn, { ...opts, signal: this.ac.signal });
  }
  /** 監聽手部輸入事件，離開時自動取消 */
  onInput(type, fn) { this.disposers.push(this.app.input.on(type, fn)); }
  enter() {}
  exit() {}
  update() {}
  draw() {}
  drawOverlay() {}
  onPause() {}
  onResume() {}
}

export class SceneManager {
  constructor(app) {
    this.app = app;
    this.factories = new Map();
    this.current = null;
    this.name = '';
    this.busy = false;
  }

  register(name, factory) { this.factories.set(name, factory); }

  async go(name, params = {}) {
    // 切換中又要求切換：記下最後一個，切換完成後再執行
    if (this.busy) { this.pending = [name, params]; return; }
    const make = this.factories.get(name);
    if (!make) throw new Error('未知場景：' + name);
    this.busy = true;
    const screen = this.app.dom.screen;
    const old = this.current;
    if (old) {
      screen.classList.add('fade-out');
      await new Promise((r) => setTimeout(r, 180));
      this._dispose(old);
    }
    let SceneClass;
    try {
      SceneClass = await make();
    } catch (e) {
      console.error('[scene] 載入場景失敗', name, e);
      this.busy = false;
      screen.classList.remove('fade-out');
      this.current = null;
      if (name !== 'menu') this.go('menu');
      return;
    }
    const scene = new SceneClass(this.app);
    scene.ac = new AbortController();
    this.current = scene;
    this.name = name;
    try {
      // enter 可能是非同步（例如載入畫面等待鏡頭），不阻塞場景切換
      const r = scene.enter(params);
      if (r && typeof r.catch === 'function') r.catch((e) => console.error('[scene] 場景執行錯誤', name, e));
    } catch (e) {
      console.error('[scene] 進入場景失敗', name, e);
    }
    screen.classList.remove('fade-out');
    this.busy = false;
    this.app.onSceneChange && this.app.onSceneChange(name, scene);
    if (this.pending) {
      const [n, p] = this.pending;
      this.pending = null;
      this.go(n, p);
    }
  }

  _dispose(scene) {
    try { scene.exit(); } catch (e) { console.error(e); }
    scene.ac && scene.ac.abort();
    for (const d of scene.disposers) { try { d(); } catch (e) { /* ignore */ } }
    scene.disposers.length = 0;
    if (scene.root) scene.root.remove();
    scene.root = null;
  }
}
