// アプリ全体の検査： node test/app.js（Playwright が必要）
// 選ぶ → 最後まで進む → 選ぶ画面に戻る、インストールの条件、ネットなしでの動作を確かめる
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const { list } = require('../sources.js');
const ROOT = path.join(__dirname, '..'), TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const ok = (name, cond) => { console.log(cond ? '○' : '×', name); if (!cond) process.exitCode = 1; };
// 選ぶ画面が出る（消える）まで待って確かめる
const shown = (p, want) => p.waitForSelector('#works', { state: want ? 'visible' : 'hidden', timeout: 5000 }).then(() => true, () => false);
(async () => {
  const server = http.createServer((q, r) => {
    let f = path.join(ROOT, decodeURI(q.url.split('?')[0]).replace(/^\/origami-3d/, ''));
    if (f.endsWith('/')) f += 'index.html';
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'text/plain' }); r.end(fs.readFileSync(f));
  });
  await new Promise(r => server.listen(0, r));
  const U = `http://localhost:${server.address().port}/origami-3d/`;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const open = async opt => {
    const c = await b.newContext({ viewport: { width: 844, height: 390 }, ...opt }); c.setDefaultTimeout(8000);
    const p = await c.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() === 'error' && p.errs.push(m.text()));
    return { c, p };
  };
  await Promise.all(list().map(async id => {
    const { c, p } = await open({ serviceWorkers: 'block' });
    await p.goto(U);
    await p.click(`.card:nth-child(${list().indexOf(id) + 1})`);
    const n = await p.evaluate(() => document.querySelectorAll('#dots span').length - 1);
    for (let i = 0; i < n; i++) { await p.click('#next'); await p.waitForTimeout(250); }
    await p.waitForFunction(() => document.getElementById('done').classList.contains('show'), null, { timeout: 25000 });
    ok(`${id}: ${n}手順を最後まで進めた`, true);
    await p.click('#view'); await p.click('#replay'); await p.click('#prev');
    ok(`${id}: もどる`, await p.textContent('#capNum') === String(n - 1));
    await p.click('#toHome'); ok(`${id}: 選ぶ画面にもどる`, await shown(p, true));
    await p.goBack(); ok(`${id}: スマホの「戻る」が効く`, !(await shown(p, true)));
    await p.evaluate(() => window.__origami.goStep(0)); await p.click('#prev');
    ok(`${id}: はじめの画面の「もどる」で選ぶ画面へ`, await shown(p, true));
    ok(`${id}: エラーなし`, p.errs.length === 0); if (p.errs.length) console.log(p.errs);
    await c.close();
  }));
  { // 作品から別の作品へ直接切り替える
    const { c, p } = await open({ serviceWorkers: 'block' });
    await p.goto(U + '#tsuru'); await p.evaluate(() => window.__origami.goStep(14)); await p.waitForTimeout(300);
    await p.evaluate(() => { location.hash = 'inu'; }); await p.waitForTimeout(300); await p.click('#next');
    ok('別の作品へ直接切り替えられる', await p.textContent('#capNum') === '1' && p.errs.length === 0);
    await c.close();
  }
  const { c, p } = await open({});
  await p.goto(U); await p.evaluate(() => navigator.serviceWorker.ready);
  const cd = await c.newCDPSession(p);
  ok('インストールの条件', (await cd.send('Page.getInstallabilityErrors')).installabilityErrors.length === 0);
  await p.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => { window.__asked = 1; }; dispatchEvent(e); });
  await p.click('#install'); ok('「アプリを いれる」ボタン', await p.evaluate(() => window.__asked === 1));
  server.closeAllConnections(); await new Promise(r => server.close(r));
  await p.goto(U + '?x=1#kabuto'); await p.click('#next'); ok('ネットなしで開ける', await p.textContent('#capNum') === '1');
  const f = await open({}); await f.p.goto('file://' + ROOT + '/index.html'); await f.p.click('.card'); await f.p.click('#next');
  ok('ファイルを直接開いても動く', await f.p.textContent('#capNum') === '1' && f.p.errs.length === 0);
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
