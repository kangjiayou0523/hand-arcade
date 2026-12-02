// 開場畫面：標題動畫，點擊後才開始播放聲音與開啟鏡頭（符合瀏覽器規定）
import { Scene } from '../core/scenes.js';

export class SplashScene extends Scene {
  enter() {
    this.handHint = false;
    this.showCursor = false;
    const title = '手勢遊樂場';
    const letters = [...title].map((c, i) => `<span style="--i:${i}">${c}</span>`).join('');
    this.mount(`
      <div class="splash">
        <div class="splash-ring"></div>
        <div class="splash-ring r2"></div>
        <h1 class="logo"><span class="logo-zh">${letters}</span><span class="logo-en">HAND ARCADE</span></h1>
        <p class="tagline">揮手、捏、握拳、比 YA —— 完全不用碰螢幕</p>
        <button class="btn btn-primary btn-xl start-btn" data-act="start">
          <span>點一下開始</span>
        </button>
        <ul class="splash-notes">
          <li>🔒 鏡頭影像只在你的裝置上處理，不會上傳</li>
          <li>💡 在光線充足的地方，手離鏡頭約 40–80 公分</li>
        </ul>
        ${this.app.debug ? '<p class="debug-tag">除錯模式：用滑鼠與鍵盤模擬手勢</p>' : ''}
      </div>`, 'scene-splash');
    this.listen(this.$('[data-act=start]'), 'click', () => this.app.boot(), { once: true });
    this.app.audio.music && this.app.audio.music(null);
  }
}
