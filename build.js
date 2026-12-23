// src/ の中身を1つの index.html にまとめる： node build.js
const fs = require('fs'), path = require('path');
const { read, list, engine, works } = require('./sources.js');
const thumbs = {};
for (const id of list()) {
  const f = path.join(__dirname, 'src/thumbs', id + '.png');
  if (fs.existsSync(f)) thumbs[id] = 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
  else console.warn('見本の絵がありません（node tools/thumbs.js で作れます）: ' + id);
}
const parts = {
  THREE: read('vendor/three.min.js'), ENGINE: engine(), WORKS: works() + '\nconst THUMBS = ' + JSON.stringify(thumbs) + ';',
  APP: read('app.js'), INSTALL: read('install.js'),
};
let html = read('template.html');
for (const [mark, code] of Object.entries(parts)) {
  if (code.includes('</script')) throw new Error('script の終わりのタグが入っています: ' + mark);
  if (!html.includes(`/*__${mark}__*/`)) throw new Error('入れる場所がありません: ' + mark);
  html = html.replace(`/*__${mark}__*/`, () => code);
}
fs.writeFileSync(path.join(__dirname, 'index.html'), html);
console.log('index.html を作りました', Math.round(html.length / 1024) + 'KB');
