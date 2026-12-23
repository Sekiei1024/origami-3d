// 選ぶ画面の見本の絵を作る： node tools/thumbs.js（Playwright が必要）→ そのあと node build.js
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const { list } = require('../sources.js');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  await Promise.all(list().map(async id => {
    const p = await b.newPage({ viewport: { width: 360, height: 360 }, deviceScaleFactor: 2 });
    await p.goto('file://' + path.join(__dirname, '../index.html') + '#' + id);
    await p.addStyleTag({ content: 'body>*:not(#stage),#stage>*:not(canvas){display:none!important}body{display:block!important;padding:0!important;background:none!important}#stage{position:fixed!important;inset:0;background:none!important;box-shadow:none!important;border-radius:0!important}' });
    await p.evaluate(() => window.__origami.show());
    await p.waitForTimeout(400);
    const shot = (await p.screenshot({ omitBackground: true })).toString('base64');
    // まわりの余白を切り取って、260px の正方形におさめる
    const out = await p.evaluate(async src => {
      const im = new Image(); im.src = 'data:image/png;base64,' + src; await im.decode();
      const c = new OffscreenCanvas(im.width, im.height), g = c.getContext('2d'); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
      const S = 260, k = (S - 12) / Math.max(x1 - x0, y1 - y0), w = (x1 - x0) * k, h = (y1 - y0) * k;
      const e = document.createElement('canvas'); e.width = e.height = S;
      const q = e.getContext('2d'); q.imageSmoothingQuality = 'high';
      q.drawImage(im, x0, y0, x1 - x0, y1 - y0, (S - w) / 2, (S - h) / 2, w, h);
      return e.toDataURL('image/png').split(',')[1];
    }, shot);
    fs.writeFileSync(path.join(__dirname, '../src/thumbs', id + '.png'), Buffer.from(out, 'base64'));
  }));
  await b.close();
})();
