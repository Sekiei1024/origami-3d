// 検査： node test/check.js [作品のid]
// つなぎ目のずれ / 辺の伸び / 手順の間のとび / 紙のすり抜け を、すべての動きで調べる
const { THREE, buildOrigami, WORKS } = require('./load.js');
const V3 = THREE.Vector3;
const key = p => p.map(x => Math.round(x * 1e5)).join();
function pierce(P, Q, tol) { // P の辺が Q をはっきり突き抜けているか
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    for (let k = 1; k < Q.length - 1; k++) {
      const A = Q[0], e1 = Q[k].clone().sub(A), e2 = Q[k + 1].clone().sub(A), n = e1.clone().cross(e2), ar = n.length();
      if (ar < 1e-6) continue;
      n.divideScalar(ar);
      const da = a.clone().sub(A).dot(n), db = b.clone().sub(A).dot(n);
      if (!(da * db < 0 && Math.min(Math.abs(da), Math.abs(db)) > tol)) continue;
      const r = a.clone().lerp(b, da / (da - db)).sub(A);
      const u = r.clone().cross(e2).dot(n) / ar, v = e1.clone().cross(r).dot(n) / ar, m = 0.04;
      if (u > m && v > m && u + v < 1 - m) return true;
    }
  }
  return false;
}
const only = process.argv[2];
let bad = 0;
for (const w of WORKS.filter(w => !only || w.id === only)) {
  const o = buildOrigami(THREE, w.recipe);
  let prev = null;
  [{ phases: [o.step0] }, ...o.steps].forEach((s, si) => s.phases.forEach((ph, pi) => {
    let gap = 0, st = 0, thick = 0, np = 0, when = '';
    const N = ph.faces.length > 200 ? 12 : 50;
    for (let ti = 0; ti <= N; ti++) {
      const t = ti / N, at = new Map();
      ph.faces.forEach(f => {
        const p = (f.raw || f.pos)(t); // 紙の厚みを足す前の場所で調べる
        p.forEach((q, k) => {
          if (!isFinite(q.x + q.y + q.z)) throw new Error('NaN ' + w.id + ' ' + si);
          const kk = key(f.poly[k]);
          if (at.has(kk)) gap = Math.max(gap, at.get(kk).distanceTo(q)); else at.set(kk, q);
          const j = (k + 1) % p.length;
          st = Math.max(st, Math.abs(q.distanceTo(p[j]) - Math.hypot(f.poly[k][0] - f.poly[j][0], f.poly[k][1] - f.poly[j][1])));
        });
      });
      const P = ph.faces.map(f => o.facePoints(f, t)), B = P.map(p => new THREE.Box3().setFromPoints(p));
      for (let i = 0; i < P.length; i++) for (let j = 0; j < P.length; j++) {
        if (i !== j && B[i].intersectsBox(B[j]) && pierce(P[i], P[j], 0.012)) { np++; when = when || t + ` ${i}/${j}`; }
      }
    }
    if (ph.hems) { // 厚みをつけた所：つながった紙どうしが、重なりの厚みより離れていないか
      for (const t of [0.25, 0.5, 0.75, 1]) {
        const at = new Map();
        ph.faces.forEach(f => f.pos(t).forEach((q, k) => { const kk = key(f.poly[k]); if (!at.has(kk)) at.set(kk, []); at.get(kk).push(q); }));
        at.forEach(l => l.forEach(q => { thick = Math.max(thick, q.distanceTo(l[0])); }));
        if (![...ph.hems(t).flat(), ...ph.shades(t).flatMap(s => s.p)].every(q => isFinite(q.x + q.y + q.z))) throw new Error('NaN 厚み ' + w.id);
      }
    }
    const box = (ph, t) => new THREE.Box3().setFromPoints(ph.faces.flatMap(f => (f.raw || f.pos)(t)));
    let jump = 0;
    if (prev) { const a = box(prev, 1), b = box(ph, 0); jump = a.min.distanceTo(b.min) + a.max.distanceTo(b.max); }
    prev = ph;
    const ng = gap > 1e-4 || jump > 1e-3 || np || st > 0.1 || thick > 0.035;
    if (ng) bad++;
    if (ng || only) console.log(`${w.name} 手順${si}-${pi} 面${ph.faces.length} ずれ${gap.toFixed(4)} 伸び${st.toFixed(3)} とび${jump.toFixed(4)} すり抜け${np} ${when}${ph.hems ? ' 厚み' + thick.toFixed(3) : ''}${ng ? ' ←異常' : ''}`);
  }));
  console.log(`${w.name}: ${o.steps.length}手順を検査しました`);
}
console.log(bad ? '異常あり: ' + bad : 'すべて正常');
process.exit(bad ? 1 : 0);
