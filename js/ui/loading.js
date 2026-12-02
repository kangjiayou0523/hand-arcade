// 載入畫面：開鏡頭、下載 MediaPipe 模型
import { Scene } from '../core/scenes.js';

export class LoadingScene extends Scene {
  async enter() {
    this.handHint = false;
    this.mount(`
      <div class="panel loading-panel glass">
        <div class="loader"><i></i><i></i><i></i></div>
        <h2>準備中</h2>
        <p class="load-step">開啟前鏡頭…</p>
        <p class="muted small">第一次載入需要下載約 10MB 的手部追蹤模型，之後可離線遊玩。</p>
      </div>`, 'scene-center');
    const step = this.$('.load-step');
    try {
      await this.app.startCamera((s) => { if (step) step.textContent = s; });
      if (this.app.scenes.current !== this) return;
      if (!this.app.store.data.calibrated && !this.app.store.data.tutorialDone) {
        this.app.scenes.go('calibrate', { next: 'tutorial' });
      } else {
        this.app.afterBoot();
      }
    } catch (e) {
      if (this.app.scenes.current === this) this.app.showError(e);
    }
  }
}
