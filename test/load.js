// 画面なしで、共通の部品と全作品を読みこむ
const fs = require('fs'), path = require('path');
const THREE = require('../src/vendor/three.min.js');
const { engine, works } = require('../sources.js');
module.exports = Object.assign({ THREE }, new Function(engine() + '\n' + works() + '\nreturn { buildOrigami, WORKS };')());
