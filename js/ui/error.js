// 錯誤畫面：鏡頭權限、沒有鏡頭、被佔用、不支援、模型載入失敗
import { Scene } from '../core/scenes.js';
import { CAMERA_ERRORS } from '../core/camera.js';

const ICON = { denied: '🚫', nodevice: '📷', busy: '⏳', unsupported: '🧭', insecure: '🔐', model: '📡', unknown: '⚠️' };

export class ErrorScene extends Scene {
  enter({ code = 'unknown' } = {}) {
    this.handHint = false;
    const info = CAMERA_ERRORS[code] || CAMERA_ERRORS.unknown;
    const canRetry = code !== 'unsupported' && code !== 'insecure';
    this.mount(`
      <div class="panel error-panel glass" role="alert">
        <div class="err-icon">${ICON[code] || ICON.unknown}</div>
        <h2>${info.title}</h2>
        <p>${info.msg}</p>
        ${code === 'denied' ? `<details class="help"><summary>怎麼重新允許鏡頭？</summary>
          <p><b>iPhone Safari：</b>點網址列左邊的「大小」圖示 →「網站設定」→ 相機選「允許」。</p>
          <p><b>Android Chrome：</b>點網址列的鎖頭圖示 →「權限」→ 開啟相機。</p>
          <p><b>電腦 Chrome：</b>點網址列的鎖頭圖示 → 相機選「允許」，再重新整理。</p></details>` : ''}
        <div class="btn-row">
          ${canRetry ? '<button class="btn btn-primary" data-act="retry">重試</button>' : ''}
          <button class="btn" data-act="pointer">改用觸控／滑鼠模式</button>
        </div>
        <p class="muted small err-code">錯誤代碼：${code}</p>
      </div>`, 'scene-center');
    const retry = this.$('[data-act=retry]');
    if (retry) this.listen(retry, 'click', () => this.app.scenes.go('loading'));
    this.listen(this.$('[data-act=pointer]'), 'click', () => {
      this.app.camera.stop();
      this.app.useSynthetic('pointer');
      this.app.afterBoot();
    });
  }
}
