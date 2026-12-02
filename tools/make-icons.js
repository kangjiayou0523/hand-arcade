// 使用方式：在有安裝 Playwright 的環境執行 node tools/make-icons.js（遊戲本身不需要）
// 用無頭瀏覽器把 icons/icon.svg 繪製成 PNG（App 圖示由程式產生）
const { chromium } = require('playwright');
const fs = require('fs');
const dir = require('path').join(__dirname, '..', 'icons') + '/';
const svg = fs.readFileSync(dir + 'icon.svg', 'utf8');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const render = async (size, maskable, out) => {
    await p.setViewportSize({ width: size, height: size });
    const inner = maskable
      ? `<div style="width:${size}px;height:${size}px;background:#0b0c26;display:grid;place-items:center"><img src="data:image/svg+xml;base64,${Buffer.from(svg.replace('rx="112"', 'rx="0"')).toString('base64')}" style="width:${size}px;height:${size}px"></div>`
      : `<img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" style="width:${size}px;height:${size}px;display:block">`;
    await p.setContent(`<html><body style="margin:0;background:transparent">${inner}</body></html>`);
    await p.waitForTimeout(100);
    await p.screenshot({ path: dir + out, omitBackground: !maskable });
  };
  await render(192, false, 'icon-192.png');
  await render(512, false, 'icon-512.png');
  await render(512, true, 'maskable-512.png');
  await render(180, true, 'apple-touch-icon.png');
  await b.close();
})();
