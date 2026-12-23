// 重なり順の検査： node test/layers.js [作品のid]
// 平らに折った状態で、折り目の間に関係のない紙がはさまって突き抜けていないかを調べる。
// あわせて、紙の面積（増えたり減ったりしていないか）と説明文の長さも調べる。
const { THREE, buildOrigami, WORKS } = require('./load.js');
const area = p => p.reduce((a, q, i) => { const r = p[(i + 1) % p.length]; return a + q[0] * r[1] - r[0] * q[1]; }, 0) / 2;
function inside(pt, P) { // ふちに乗っているだけのときは数えない
  let s = 0;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l < 1e-9) continue;
    const c = ((b.x - a.x) * (pt.y - a.y) - (b.y - a.y) * (pt.x - a.x)) / l;
    if (Math.abs(c) < 2e-3 || (s && Math.sign(c) !== s)) return false;
    s = Math.sign(c);
  }
  return true;
}
let bad = 0;
for (const w of WORKS.filter(w => !process.argv[2] || w.id === process.argv[2])) {
  const o = buildOrigami(THREE, w.recipe), ng = [];
  o.steps.forEach((s, si) => {
    const len = s.text.replace(/\s/g, '').length;
    if (len > 22) ng.push(`手順${si + 1} 説明文が長い(${len}文字)`);
    s.phases.forEach((ph, pi) => {
      const total = ph.faces.reduce((x, f) => x + Math.abs(area(f.poly)), 0);
      if (Math.abs(total - 4) > 1e-6) ng.push(`手順${si + 1}-${pi} 紙の面積が変わった`);
      const P = ph.faces.map(f => o.facePoints(f, 1));
      if (!P.every(p => Math.abs(p.normal.z) > 0.9999)) return; // 立体になった状態は対象外
      const h = P.map(p => p[0].z), edges = new Map();
      ph.faces.forEach((f, i) => f.poly.forEach((a, k) => {
        const key = [a, f.poly[(k + 1) % f.poly.length]].map(q => q.map(x => Math.round(x * 1e5)).join()).sort().join('|');
        if (!edges.has(key)) edges.set(key, []);
        edges.get(key).push([i, k]);
      }));
      let n = 0;
      for (const l of edges.values()) {
        if (l.length !== 2) continue;
        const [[i, k], [j]] = l, mid = P[i][k].clone().lerp(P[i][(k + 1) % P[i].length], 0.5);
        const lo = Math.min(h[i], h[j]) + 1e-6, hi = Math.max(h[i], h[j]) - 1e-6;
        P.forEach((Q, q) => { if (q !== i && q !== j && h[q] > lo && h[q] < hi && inside(mid, Q)) n++; });
      }
      if (n) ng.push(`手順${si + 1}-${pi} 折り目を紙が突き抜けている(${n}か所)`);
    });
  });
  bad += ng.length;
  console.log(`${w.name}: ${ng.join(' / ') || '正常'}`);
}
process.exit(bad ? 1 : 0);
