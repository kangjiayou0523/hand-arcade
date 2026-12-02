// 前鏡頭控制：開啟、關閉、錯誤分類（影像只在本機處理，不會上傳）

export const CAMERA_ERRORS = {
  unsupported: {
    title: '瀏覽器不支援鏡頭',
    msg: '這個瀏覽器無法使用鏡頭功能。請改用最新版的 Safari（iPhone）或 Chrome（Android／電腦）開啟。',
  },
  insecure: {
    title: '需要安全連線',
    msg: '鏡頭只能在 HTTPS 網址下使用。請用 https:// 開頭的網址開啟本遊戲。',
  },
  denied: {
    title: '鏡頭權限被拒絕',
    msg: '你拒絕了鏡頭權限，所以無法用手勢遊玩。請到瀏覽器的網站設定中允許「相機」，再按「重試」。（影像只在你的裝置上處理，不會上傳。）',
  },
  nodevice: {
    title: '找不到鏡頭',
    msg: '這台裝置似乎沒有前鏡頭，或鏡頭已被停用。你可以改用觸控／滑鼠模式遊玩。',
  },
  busy: {
    title: '鏡頭被佔用',
    msg: '鏡頭正在被其他 App 或分頁使用（例如視訊通話）。請關閉它們後按「重試」。',
  },
  model: {
    title: '手部模型載入失敗',
    msg: '無法下載 MediaPipe 手部追蹤模型，可能是網路不穩或被防火牆阻擋。請確認網路後按「重試」，或改用觸控／滑鼠模式。',
  },
  unknown: {
    title: '鏡頭啟動失敗',
    msg: '發生未預期的錯誤，請重新整理頁面再試一次。',
  },
};

export class CameraError extends Error {
  constructor(code, cause) {
    super(code);
    this.code = code;
    this.cause = cause;
  }
}

export class Camera {
  constructor(video) {
    this.video = video;
    this.stream = null;
    this.active = false;
  }

  static check() {
    if (!window.isSecureContext) return 'insecure';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return 'unsupported';
    if (typeof WebAssembly !== 'object') return 'unsupported';
    return null;
  }

  async start() {
    const pre = Camera.check();
    if (pre) throw new CameraError(pre);
    if (this.active) return;
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30, max: 60 },
        },
      });
    } catch (e) {
      const n = e && e.name;
      let code = 'unknown';
      if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') code = 'denied';
      else if (n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'OverconstrainedError' || n === 'ConstraintNotSatisfiedError') code = 'nodevice';
      else if (n === 'NotReadableError' || n === 'TrackStartError' || n === 'AbortError') code = 'busy';
      else if (n === 'TypeError' || n === 'NotSupportedError') code = 'unsupported';
      throw new CameraError(code, e);
    }
    this.stream = stream;
    const v = this.video;
    v.srcObject = stream;
    v.muted = true;
    v.setAttribute('playsinline', '');
    await new Promise((resolve) => {
      if (v.readyState >= 2 && v.videoWidth) return resolve();
      const done = () => { v.removeEventListener('loadeddata', done); resolve(); };
      v.addEventListener('loadeddata', done);
      setTimeout(done, 4000);
    });
    try { await v.play(); } catch (e) { /* iOS 有時需要使用者手勢，稍後會再呼叫 play */ }
    this.active = true;
    // 鏡頭被其他程式搶走時
    for (const track of stream.getVideoTracks()) {
      track.addEventListener('ended', () => { this.active = false; this.onEnded && this.onEnded(); });
    }
  }

  stop() {
    if (this.stream) {
      for (const t of this.stream.getTracks()) t.stop();
    }
    this.stream = null;
    this.video.srcObject = null;
    this.active = false;
  }

  get ready() {
    return this.active && this.video.readyState >= 2 && this.video.videoWidth > 0;
  }
}
