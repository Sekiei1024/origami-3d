// 部品と作品のプログラムを、正しい順番でつなげて返す（build.js と検査で使う）
const fs = require('fs'), path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const list = () => read('works/index.js').match(/LIST:\s*([^*]+)\*\//)[1].split(',').map(s => s.trim());
module.exports = {
  read, list,
  engine: () => read('engine.js').replace(/\nif \(typeof module[^\n]*/, ''),
  works: () => [read('works/index.js'), ...list().map(id => read(`works/${id}.js`))].join('\n'),
};
