// 聲音系統（階段 7 實作完整合成器；目前先提供介面）
export class AudioEngine {
  constructor(app) { this.app = app; this.unlocked = false; }
  unlock() { this.unlocked = true; }
  sfx() {}
  music() {}
  applyVolumes() {}
  suspend() {}
  resume() {}
}
