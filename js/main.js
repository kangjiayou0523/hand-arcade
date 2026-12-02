// 手勢遊樂場 Hand Arcade — 主程式
import './core/polyfill.js';
import { store } from './systems/storage.js';
import { Camera, CameraError } from './core/camera.js';
import { Tracker } from './core/tracker.js';
import { HandInput } from './core/input.js';
import { SyntheticHands } from './core/synthetic.js';
import { SceneManager } from './core/scenes.js';
import { Engine } from './core/engine.js';
import { Quality } from './core/quality.js';
import { Background } from './fx/background.js';
import { FX } from './fx/fx.js';
import { AudioEngine } from './audio/audio.js';
import { Dwell } from './ui/dwell.js';
import { HandHint } from './ui/handhint.js';
import { Achievements } from './systems/achievements.js';
import { Toasts } from './ui/toast.js';
import { SettingsPanel } from './ui/settings.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';

const $ = (id) => document.getElementById(id);
const dom = {
  app: $('app'),
  bg: $('bg'),
  video: $('cam'),
  game: $('game'),
  hands: $('hands'),
  screen: $('screen'),
  overlay: $('overlay'),
  hint: $('hand-hint'),
  toasts: $('toasts'),
  debug: $('debug'),
};

store.load();

const app = {
  debug: DEBUG,
  dom,
  store,
  ctx: dom.game.getContext('2d'),
  hctx: dom.hands.getContext('2d'),
  inputMode: 'none',      // camera | pointer | debug | none
  paused: false,
  timeScale: 1,
  synthetic: null,
};
window.__app = DEBUG ? app : undefined; // 只在除錯模式暴露，方便自動化測試

// 讀取瀏海／底部手勢列的安全區域（像素）
const safeProbe = document.createElement('div');
safeProbe.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
document.body.appendChild(safeProbe);
app.safe = () => {
  const cs = getComputedStyle(safeProbe);
  return { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0, bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0 };
};

app.quality = new Quality(app);
app.bg = new Background(dom.bg);
app.fx = new FX(app);
app.audio = new AudioEngine(app);
app.camera = new Camera(dom.video);
app.tracker = new Tracker();
app.input = new HandInput(app);
app.scenes = new SceneManager(app);
app.achievements = new Achievements(app);
app.toasts = new Toasts(app);
app.settingsPanel = new SettingsPanel(app);
app.engine = new Engine(app);
app.dwell = new Dwell(app);
app.hint = new HandHint(app);

// ---------- 場景註冊（動態載入，切換時才下載） ----------
const S = (path, name) => () => import(path).then((m) => m[name]);
app.scenes.register('splash', S('./ui/splash.js', 'SplashScene'));
app.scenes.register('loading', S('./ui/loading.js', 'LoadingScene'));
app.scenes.register('error', S('./ui/error.js', 'ErrorScene'));
app.scenes.register('menu', S('./ui/menu.js', 'MenuScene'));
app.scenes.register('tutorial', S('./ui/tutorial.js', 'TutorialScene'));
app.scenes.register('calibrate', S('./ui/calibrate.js', 'CalibrateScene'));
app.scenes.register('achievements', S('./ui/achievements.js', 'AchievementsScene'));
app.scenes.register('fruit', S('./games/fruit.js', 'FruitGame'));
app.scenes.register('breakout', S('./games/breakout.js', 'BreakoutGame'));
app.scenes.register('bubbles', S('./games/bubbles.js', 'BubbleGame'));
app.scenes.register('rps', S('./games/rps.js', 'RpsGame'));
app.scenes.register('paint', S('./games/paint.js', 'PaintGame'));

// ---------- 套用設定 ----------
app.applySettings = () => {
  const s = store.settings;
  const v = dom.video;
  v.style.opacity = s.camHidden ? '0' : String(s.camBrightness);
  v.style.visibility = s.camHidden || app.inputMode !== 'camera' ? 'hidden' : 'visible';
  app.input.configure(s);
  app.audio.applyVolumes();
  app.fx.setCap(app.quality.particleCap);
};
app.quality.onChange(() => { app.engine.resize(); app.fx.setCap(app.quality.particleCap); });

// ---------- 輸入模式 ----------
app.useSynthetic = (mode) => {
  if (app.synthetic) app.synthetic.destroy();
  app.synthetic = new SyntheticHands(window, mode);
  app.inputMode = mode;
  dom.app.classList.toggle('pointer-mode', mode === 'pointer');
  app.applySettings();
};

/** 啟動鏡頭＋手部模型。onStep 回報進度文字 */
app.startCamera = async (onStep) => {
  onStep && onStep('開啟前鏡頭…');
  await app.camera.start();
  app.input.updateMapping(dom.video, innerWidth, innerHeight);
  try {
    await app.tracker.load(onStep);
  } catch (e) {
    console.warn('[main] MediaPipe 載入失敗', e);
    throw new CameraError('model', e);
  }
  if (app.synthetic) { app.synthetic.destroy(); app.synthetic = null; }
  app.inputMode = 'camera';
  dom.app.classList.remove('pointer-mode');
  app.applySettings();
  // 模型就緒後通知 Service Worker 快取 MediaPipe 檔案，之後可離線遊玩
  import('./core/tracker.js').then(({ MP_ASSETS }) => {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready.then((reg) => reg.active && reg.active.postMessage({ type: 'cache-urls', urls: MP_ASSETS })).catch(() => {});
  });
};

/** 開始遊戲流程：在第一次點擊後呼叫（解鎖聲音） */
app.boot = async () => {
  app.audio.unlock();
  if (DEBUG && params.get('cam') !== '1') {
    // 除錯模式：用滑鼠與鍵盤模擬手；MediaPipe 仍在背景載入以檢查狀態
    app.useSynthetic('debug');
    app.tracker.load().then(() => {
      import('./core/tracker.js').then(({ MP_ASSETS }) => navigator.serviceWorker?.ready.then((reg) => reg.active && reg.active.postMessage({ type: 'cache-urls', urls: MP_ASSETS })));
    }).catch((e) => console.warn('[debug] MediaPipe 無法載入（不影響模擬輸入）：', e.message || e));
    app.afterBoot();
    return;
  }
  app.scenes.go('loading');
};

app.afterBoot = () => {
  if (!store.data.tutorialDone) app.scenes.go('tutorial', { first: true });
  else app.scenes.go('menu');
};

app.showError = (err) => {
  const code = err instanceof CameraError ? err.code : 'unknown';
  console.warn('[main] 錯誤：', code, err && err.cause ? err.cause : err);
  app.scenes.go('error', { code });
};

// ---------- 暫停／分頁切換 ----------
app.setPaused = (p) => { app.paused = p; };

document.addEventListener('visibilitychange', () => {
  const scene = app.scenes.current;
  if (document.hidden) {
    if (scene && scene.isGame && !app.paused) scene.pause && scene.pause();
    if (app.inputMode === 'camera') { app.camera.stop(); app._camWasOn = true; }
    app.audio.suspend();
    app.input.clearAll(performance.now() / 1000);
  } else {
    app.audio.resume();
    if (app._camWasOn) {
      app._camWasOn = false;
      app.camera.start().then(() => app.input.updateMapping(dom.video, innerWidth, innerHeight)).catch((e) => app.showError(e));
    }
  }
});
app.camera.onEnded = () => {
  if (document.hidden || app.inputMode !== 'camera') return;
  setTimeout(() => {
    if (!document.hidden) app.camera.start().catch((e) => app.showError(e));
  }, 500);
};

// ---------- 視窗大小 ----------
let resizeT = 0;
const onResize = () => { clearTimeout(resizeT); resizeT = setTimeout(() => app.engine.resize(), 120); };
addEventListener('resize', onResize);
addEventListener('orientationchange', onResize);

// ---------- 鍵盤 ----------
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  const scene = app.scenes.current;
  if ((k === 'p' || k === 'escape') && scene && scene.isGame) {
    if (app.paused) scene.resume && scene.resume(); else scene.pause && scene.pause();
  }
});

// 所有按鈕點擊音效
dom.app.addEventListener('click', (e) => {
  if (e.target.closest('button')) app.audio.sfx('click');
}, true);

// ---------- 除錯 ----------
if (DEBUG) {
  dom.app.classList.add('debug');
  import('./ui/debug.js').then(({ DebugOverlay }) => { app.debugOverlay = new DebugOverlay(app); });
}

// ---------- Service Worker（PWA） ----------
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((e) => console.warn('[sw] 註冊失敗', e));
  });
}

// iOS Safari 防止雙擊縮放與橡皮筋捲動
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

app.applySettings();
app.engine.start();
app.scenes.go('splash');
