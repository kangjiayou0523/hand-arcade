// MediaPipe HandLandmarker 包裝：GPU 優先、失敗退回 CPU，偵測頻率可依效能調整
export const MP_VERSION = '0.10.14';
export const MP_BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}`;
export const MP_BUNDLE = `${MP_BASE}/vision_bundle.mjs`;
export const MP_WASM = `${MP_BASE}/wasm`;
export const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

/** 給 Service Worker 預先快取的清單 */
export const MP_ASSETS = [
  MP_BUNDLE,
  `${MP_WASM}/vision_wasm_internal.js`,
  `${MP_WASM}/vision_wasm_internal.wasm`,
  `${MP_WASM}/vision_wasm_nosimd_internal.js`,
  `${MP_WASM}/vision_wasm_nosimd_internal.wasm`,
  MODEL_URL,
];

// MediaPipe 的 WASM 會把一般的 INFO / 警告記錄（glog 格式）從 console.error 印出，
// 這裡把它們改導到 console.info / console.warn，真正的錯誤仍維持 console.error
let logFilterInstalled = false;
function installLogFilter() {
  if (logFilterInstalled) return;
  logFilterInstalled = true;
  const orig = console.error.bind(console);
  console.error = (...args) => {
    const m = typeof args[0] === 'string' ? args[0] : '';
    if (/^INFO:|^I\d{4} /.test(m)) return console.info(...args);
    if (/^WARNING:|^W\d{4} /.test(m)) return console.warn(...args);
    return orig(...args);
  };
}

function withTimeout(promise, ms, label) {
  let id;
  const t = new Promise((_, rej) => { id = setTimeout(() => rej(new Error(`${label} 逾時`)), ms); });
  return Promise.race([promise, t]).finally(() => clearTimeout(id));
}

export class Tracker {
  constructor() {
    this.status = 'idle';   // idle | loading | ready | error
    this.delegate = '-';
    this.landmarker = null;
    this.vision = null;
    this.fileset = null;
    this.error = null;
    this.lastVideoTime = -1;
    this.latency = 0;       // 單次偵測耗時（毫秒，平滑）
    this.detectHz = 0;
    this._loading = null;
  }

  load(onStep) {
    if (this.status === 'ready') return Promise.resolve();
    if (this._loading) return this._loading;
    this.status = 'loading';
    installLogFilter();
    this._loading = (async () => {
      try {
        onStep && onStep('下載手部追蹤程式…');
        this.vision = await withTimeout(import(MP_BUNDLE), 30000, '載入 MediaPipe');
        this.fileset = await withTimeout(this.vision.FilesetResolver.forVisionTasks(MP_WASM), 30000, '載入 WASM');
        onStep && onStep('載入手部模型…');
        try {
          this.landmarker = await withTimeout(this._create('GPU'), 45000, '建立 GPU 模型');
          this.delegate = 'GPU';
        } catch (e) {
          console.warn('[tracker] GPU delegate 失敗，改用 CPU', e);
          this.landmarker = await withTimeout(this._create('CPU'), 45000, '建立 CPU 模型');
          this.delegate = 'CPU';
        }
        this.status = 'ready';
      } catch (e) {
        this.status = 'error';
        this.error = e;
        this._loading = null;
        throw e;
      }
    })();
    return this._loading;
  }

  _create(delegate) {
    const { HandLandmarker } = this.vision;
    return HandLandmarker.createFromOptions(this.fileset, {
      baseOptions: { modelAssetPath: MODEL_URL, delegate },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.55,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });
  }

  async _fallbackToCPU() {
    if (this.delegate === 'CPU' || this._switching) return;
    this._switching = true;
    try {
      const old = this.landmarker;
      this.landmarker = null;
      try { old && old.close(); } catch (e) { /* ignore */ }
      this.landmarker = await this._create('CPU');
      this.delegate = 'CPU';
    } catch (e) {
      this.status = 'error';
      this.error = e;
    } finally {
      this._switching = false;
    }
  }

  /** 對影片目前畫面做偵測；同一畫面不重複偵測。回傳 null 代表沒有新結果 */
  detect(video, nowMs) {
    if (!this.landmarker || video.readyState < 2) return null;
    if (video.currentTime === this.lastVideoTime) return null;
    this.lastVideoTime = video.currentTime;
    const t0 = performance.now();
    let res;
    try {
      res = this.landmarker.detectForVideo(video, nowMs);
    } catch (e) {
      console.warn('[tracker] 偵測失敗', e);
      if (this.delegate === 'GPU') this._fallbackToCPU();
      return null;
    }
    const dt = performance.now() - t0;
    this.latency = this.latency ? this.latency * 0.85 + dt * 0.15 : dt;
    this.count = (this.count || 0) + 1;
    // GPU 若是軟體模擬（極慢），自動改用 CPU
    if (this.delegate === 'GPU' && this.count > 3 && this.latency > 220 && !this._triedCPU) {
      this._triedCPU = true;
      console.warn('[tracker] GPU 偵測過慢（' + Math.round(this.latency) + 'ms），改用 CPU');
      this._fallbackToCPU().then(() => { this.latency = 0; this.count = 0; });
    }
    return res;
  }

  close() {
    try { this.landmarker && this.landmarker.close(); } catch (e) { /* ignore */ }
    this.landmarker = null;
    this.status = 'idle';
    this._loading = null;
  }
}
