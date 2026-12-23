// src/ の中身を1つの index.html にまとめる： node build.js
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
let html = read('template.html');
for (const [mark, file] of [['THREE', 'vendor/three.min.js'], ['SIM', 'sim.js'], ['APP', 'app.js'], ['INSTALL', 'install.js']]) {
  const code = read(file);
  if (code.includes('</script')) throw new Error('script の終わりのタグが入っています: ' + file);
  html = html.replace(`/*__${mark}__*/`, () => code);
}
fs.writeFileSync(path.join(__dirname, 'index.html'), html);
console.log('index.html を作りました', Math.round(html.length / 1024) + 'KB');
