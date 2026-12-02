// 偵測不到手時顯示「把手舉到鏡頭前」動畫提示
export class HandHint {
  constructor(app) {
    this.app = app;
    this.el = app.dom.hint;
    this.visible = false;
    this.timer = setInterval(() => this.check(), 200);
  }

  check() {
    const { app } = this;
    const scene = app.scenes.current;
    const now = performance.now() / 1000;
    const want = app.inputMode === 'camera' && !document.hidden && scene && scene.handHint !== false &&
      !app.input.anyHand() && now - app.input.lastAnyHand > 1.0;
    if (want !== this.visible) {
      this.visible = want;
      this.el.hidden = !want;
    }
  }
}
