// ===== 折り紙シミュレーション（つる） =====
// 紙は「面（多角形）」の集まりとして表す。
//   poly  : 紙の上の座標 (u,v) の頂点リスト。紙は [-1,1] の正方形。表（白）が +z 向き。
//   M     : 紙の座標 → 平らに折った状態の世界の座標 へ動かす行列（回転と移動だけ）
//   layer : 重なりの順番（大きいほど手前。0 をはさんで + が手前がわ、- が奥がわ）
// 1つの「手順」は いくつかの「動き（フェーズ）」でできている。
// 動きの途中でも、つながっている角は必ず同じ場所に来るように計算する（紙が分かれない）。
function buildOrigami(THREE) {
  const V3 = THREE.Vector3, M4 = THREE.Matrix4;
  const S2 = Math.SQRT2;
  const DEG = Math.PI / 180;
  const DELTA = 0.0007; // 重なった紙どうしのすきま
  const sin = Math.sin, cos = Math.cos;
  const v3 = (x, y, z) => new V3(x, y, z || 0);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // ---------- 基本の道具 ----------
  function rotAbout(p, d, angle) {
    const r = new M4().makeRotationAxis(d, angle);
    const a = new M4().makeTranslation(p.x, p.y, p.z);
    const b = new M4().makeTranslation(-p.x, -p.y, -p.z);
    return a.multiply(r).multiply(b);
  }
  const worldPts = (f, M) => f.poly.map(([u, v]) => v3(u, v).applyMatrix4(M || f.M));
  function centroidOf(pts) {
    const c = v3(0, 0);
    pts.forEach(p => c.add(p));
    return c.multiplyScalar(1 / pts.length);
  }
  function side(line, q) { // >0: 線の左がわ、<0: 右がわ
    return line.d.x * (q.y - line.p.y) - line.d.y * (q.x - line.p.x);
  }
  function mkLine(px, py, dx, dy) {
    const l = Math.hypot(dx, dy);
    return { p: v3(px, py), d: v3(dx / l, dy / l) };
  }
  const lineAt = (px, py, deg) => mkLine(px, py, cos(deg * DEG), sin(deg * DEG));
  function cloneFace(f) {
    return {
      poly: f.poly.map(p => p.slice()), M: f.M.clone(), layer: f.layer,
      tags: f.tags.slice(), hist: Object.assign({}, f.hist), hide: (f.hide || []).slice(),
      M0: f.M0 ? f.M0.clone() : null, layer0: f.layer0, chain: f.chain ? f.chain.slice() : null,
    };
  }
  // 紙の中心のまわりの8つの三角形のうち、どれに入っているか
  function sectorOf(f) {
    let u = 0, v = 0;
    f.poly.forEach(p => { u += p[0]; v += p[1]; });
    const a = Math.atan2(v, u) / DEG + 45; // 最初に紙を45°回してひし形に置いているため
    return Math.floor((((a % 360) + 360) % 360) / 45) % 8;
  }
  const info = f => ({ c: centroidOf(worldPts(f)), layer: f.layer });

  // 線で面を2つに切る（折りすじを入れる）
  // hidden: 計算のためだけの線（折りすじとして描かない）
  function splitFaces(faces, pred, line, hidden) {
    const out = [];
    for (const f of faces) {
      if (!pred(f, info(f))) { out.push(f); continue; }
      const s = worldPts(f).map(q => side(line, q));
      if (!(s.some(x => x > 1e-6) && s.some(x => x < -1e-6))) { out.push(f); continue; }
      const A = [], B = [], n = f.poly.length, cutPts = [];
      for (let i = 0; i < n; i++) {
        const pi = f.poly[i], pj = f.poly[(i + 1) % n], si = s[i], sj = s[(i + 1) % n];
        if (si >= -1e-6) A.push(pi.slice());
        if (si <= 1e-6) B.push(pi.slice());
        if (Math.abs(si) <= 1e-6) cutPts.push(pi);
        if ((si > 1e-6 && sj < -1e-6) || (si < -1e-6 && sj > 1e-6)) {
          const t = si / (si - sj);
          const q = [pi[0] + (pj[0] - pi[0]) * t, pi[1] + (pj[1] - pi[1]) * t];
          A.push(q.slice()); B.push(q.slice()); cutPts.push(q);
        }
      }
      for (const poly of [A, B]) {
        if (poly.length < 3) continue;
        const g = cloneFace(f);
        g.poly = poly;
        if (hidden) g.hide.push(cutPts);
        out.push(g);
      }
    }
    return out;
  }
  // となりの面の角が辺の途中にあるとき、その点をこちらの辺にも足す（曲げてもすきまができないように）
  function weld(faces) {
    const key = p => Math.round(p[0] * 1e6) + ',' + Math.round(p[1] * 1e6);
    const all = new Map();
    faces.forEach(f => f.poly.forEach(p => all.set(key(p), p)));
    return faces.map(f => {
      const out = [], n = f.poly.length;
      for (let i = 0; i < n; i++) {
        const a = f.poly[i], b = f.poly[(i + 1) % n];
        out.push(a);
        const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
        const on = [];
        all.forEach(q => {
          const t = ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2;
          if (t < 1e-5 || t > 1 - 1e-5) return;
          if (Math.abs(dx * (q[1] - a[1]) - dy * (q[0] - a[0])) / Math.sqrt(L2) < 1e-6) on.push([t, q]);
        });
        on.sort((x, y) => x[0] - y[0]).forEach(x => out.push(x[1]));
      }
      return out;
    });
  }

  // ---------- 重なりの高さを決める ----------
  function overlap(A, B) {
    const tol = 1e-4;
    for (const P of [A, B]) {
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length];
        const nx = -(b.y - a.y), ny = b.x - a.x, ln = Math.hypot(nx, ny);
        if (ln < 1e-9) continue;
        let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
        for (const q of A) { const d = (q.x * nx + q.y * ny) / ln; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
        for (const q of B) { const d = (q.x * nx + q.y * ny) / ln; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
        if (a1 < b0 + tol || b1 < a0 + tol) return false;
      }
    }
    return true;
  }
  // まん中(0)から手前へ・奥へ、重なっている枚数ぶんだけ ずらす
  function heights(faces, getM, getLayer) {
    const P = faces.map(f => worldPts(f, getM(f)));
    const h = new Array(faces.length).fill(0);
    for (const sg of [1, -1]) {
      const idx = faces.map((f, i) => i).filter(i => sg > 0 ? getLayer(faces[i]) >= 0 : getLayer(faces[i]) < 0)
        .sort((a, b) => sg * (getLayer(faces[a]) - getLayer(faces[b])));
      idx.forEach((i, oi) => {
        let d = 0.5;
        for (let oj = 0; oj < oi; oj++) {
          const j = idx[oj];
          if (Math.abs(getLayer(faces[j]) - getLayer(faces[i])) < 1e-12) continue;
          if (sg * h[j] + 1 > d && overlap(P[i], P[j])) d = sg * h[j] + 1;
        }
        h[i] = sg * d;
      });
    }
    return h.map(x => x * DELTA);
  }

  // ---------- 状態 ----------
  let faces = [{
    poly: [[-1, -1], [1, -1], [1, 1], [-1, 1]],
    M: new M4().makeRotationZ(45 * DEG), layer: 0, tags: [], hist: {},
  }];
  const tagInfo = {};
  const steps = [];
  let cur = null;
  function beginStep(text, note) { cur = { text, note: note || '', phases: [] }; steps.push(cur); }

  // ---------- 動きを1つ記録する ----------
  // path(f, q, t, uv): 平らな状態の点 q が、時間 t(0〜1) にどこにあるか
  function chainPath(f, q, t) {
    const p = q.clone();
    for (const c of f.chain) p.applyMatrix4(rotAbout(c.p, c.d, c.angle * t));
    return p;
  }
  function hiddenEdges(f, poly) {
    const on = (p, [a, b]) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 1e-6 * Math.hypot(b[0] - a[0], b[1] - a[1]) + 1e-9;
    return poly.map((p, k) => (f.hide || []).some(l => on(p, l) && on(poly[(k + 1) % poly.length], l)));
  }
  function record(opt, guides) {
    const h0 = heights(faces, f => f.M0, f => f.layer0);
    const h1 = opt.free ? h0 : heights(faces, f => f.M, f => f.layer);
    const polys = weld(faces);
    const path = opt.path || chainPath;
    const nz = M => (M.elements[10] >= 0 ? 1 : -1);
    const rec = {
      kind: opt.kind || 'fold', label: opt.label || '', duration: opt.duration || 1.3, guides,
      faces: faces.map((f, i) => {
        const src = { chain: f.chain, tags: f.tags.slice(), sector: sectorOf(f), layer0: f.layer0, c0: centroidOf(worldPts(f, f.M0)) };
        const q = polys[i].map(([u, v]) => v3(u, v).applyMatrix4(f.M0));
        const n0 = nz(f.M0);
        return {
          poly: polys[i], hidden: hiddenEdges(f, polys[i]), pos: t => q.map((p, k) => path(src, p, t, polys[i][k])),
          s0: h0[i] * n0 * (opt.thin0 || 1), s1: opt.free ? h0[i] * n0 * 0.35 : h1[i] * nz(f.M),
        };
      }),
    };
    cur.phases.push(rec);
    return rec;
  }
  function phase(ops, opt) {
    opt = opt || {};
    faces.forEach(f => { f.M0 = f.M.clone(); f.layer0 = f.layer; f.chain = []; });
    const guides = [];
    for (const op of ops) {
      if (op.cut) faces = splitFaces(faces, op.sel || (() => true), op.cut, op.hidden);
      else if (op.unfold) applyUnfold(op.unfold);
      else if (op.turnover) applyTurnover(op.x || 0);
      else if (op.reverse) applyReverse(op.reverse, guides);
      else applyFold(op, guides);
    }
    if (opt.setLayers) faces.forEach(f => { f.layer = opt.setLayers(f); });
    return record(opt, guides);
  }
  const maxLayer = () => Math.max(...faces.map(f => f.layer));
  const minLayer = () => Math.min(...faces.map(f => f.layer));

  function signedAngle(line, moved, dir, mag) { // 動く側が手前(+z)に来るのが「谷折り」
    const c = v3(0, 0);
    moved.forEach(f => c.add(info(f).c));
    const r = c.multiplyScalar(1 / moved.length).sub(line.p);
    const vz = line.d.x * r.y - line.d.y * r.x;
    return (vz > 0 ? 1 : -1) * (dir === 'valley' ? 1 : -1) * mag;
  }
  function moveFaces(moved, line, angle) {
    const R = rotAbout(line.p, line.d, angle);
    moved.forEach(f => {
      f.M = R.clone().multiply(f.M);
      f.chain.push({ p: line.p.clone(), d: line.d.clone(), angle });
    });
  }
  function applyFold(op, guides) {
    faces = splitFaces(faces, op.split || (() => true), op.line);
    const moved = faces.filter(f => op.sel(f, info(f)));
    if (!moved.length) throw new Error('nothing selected: ' + (op.tag || '?'));
    const angle = signedAngle(op.line, moved, op.dir, Math.PI);
    if (op.guide !== false) guides.push(guideSeg(op.line, moved, op.dir));
    moveFaces(moved, op.line, angle);
    if (op.tag) {
      tagInfo[op.tag] = { line: op.line, angle };
      moved.forEach(f => { f.tags.push(op.tag); f.hist[op.tag] = f.layer; });
    }
    if (typeof op.layer === 'function') moved.forEach(f => { f.layer = op.layer(f); });
    else {
      const ls = moved.map(f => f.layer), mx = maxLayer(), mn = minLayer();
      const sMax = Math.max(...ls), sMin = Math.min(...ls);
      moved.forEach(f => { f.layer = op.dir === 'valley' ? mx + 1 + (sMax - f.layer) : mn - 1 - (f.layer - sMin); });
    }
    if (op.mark) moved.forEach(f => f.tags.push(op.mark));
  }
  function applyUnfold(tag) {
    const ti = tagInfo[tag];
    const moved = faces.filter(f => f.tags.includes(tag));
    moveFaces(moved, ti.line, -ti.angle);
    moved.forEach(f => {
      f.layer = f.hist[tag];
      delete f.hist[tag];
      f.tags = f.tags.filter(t => t !== tag);
    });
  }
  function applyTurnover(x) { // たての線 x のまわりに裏返す（右がわが手前を通る）
    moveFaces(faces, { p: v3(x, 0), d: v3(0, 1) }, -Math.PI);
    faces.forEach(f => { f.layer = -f.layer; });
  }
  // 中わり折り（折った後の形）：手前の紙と奥の紙が、それぞれ間にはさまる
  function applyReverse(r, guides) {
    faces = splitFaces(faces, r.split, r.line);
    const moved = faces.filter(f => r.sel(f, info(f)));
    const front = moved.filter(f => f.layer > 0), back = moved.filter(f => f.layer < 0);
    if (!front.length || !back.length) throw new Error('reverse: nothing selected');
    guides.push(guideSeg(r.line, moved, 'mountain'));
    moveFaces(front, r.line, signedAngle(r.line, front, 'mountain', Math.PI));
    moveFaces(back, r.line, signedAngle(r.line, back, 'valley', Math.PI));
    const eps = 0.5 * Math.min(...faces.map(f => Math.abs(f.layer)));
    for (const [list, sg] of [[front, 1], [back, -1]]) { // 外がわにあった紙ほど内がわへ
      const vals = [...new Set(list.map(f => Math.abs(f.layer)))].sort((a, b) => a - b);
      const map = new Map(vals.map((v, i) => [v, sg * eps * (vals.length - i) / (vals.length + 1)]));
      list.forEach(f => { f.layer = map.get(Math.abs(f.layer)); });
    }
    if (r.mark) moved.forEach(f => f.tags.push(r.mark));
  }
  // 折り線のガイド
  function guideSeg(line, moved, type) {
    let t0 = 1e9, t1 = -1e9;
    moved.forEach(f => worldPts(f).forEach(q => {
      if (Math.abs(side(line, q)) < 1e-4) {
        const t = (q.x - line.p.x) * line.d.x + (q.y - line.p.y) * line.d.y;
        t0 = Math.min(t0, t); t1 = Math.max(t1, t);
      }
    }));
    const ext = 0.12 * (t1 - t0) + 0.04;
    return { a: line.p.clone().addScaledVector(line.d, t0 - ext), b: line.p.clone().addScaledVector(line.d, t1 + ext), type };
  }
  // 三角形 (a,b,c) の中の点 q を、三角形 (A,B,C) の同じ場所へ うつす
  function triMap(q, a, b, c, A, B, C) {
    const det = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y);
    const s = ((q.x - a.x) * (c.y - a.y) - (c.x - a.x) * (q.y - a.y)) / det;
    const t = ((b.x - a.x) * (q.y - a.y) - (q.x - a.x) * (b.y - a.y)) / det;
    return v3(0, 0).addScaledVector(A, 1 - s - t).addScaledVector(B, s).addScaledVector(C, t);
  }

  // ---------- 便利な名前 ----------
  const yh = 1 - S2;        // 花弁折りの横線の高さ
  const C = v3(0, 0);       // 紙の中心（上の角）
  const D = v3(0, -S2);     // いちばん下の角
  const A = v3(-S2, 0);     // 三角の左の角
  const Mh = v3(-1 / S2, -1 / S2);
  // 正方基本形の重なり：F = いちばん手前、Sa = そのうしろ、Sb = さらにうしろ、K = いちばん奥
  const G = { F: [3, 4], Sa: [2, 5], Sb: [1, 6], K: [0, 7] };
  const inG = (names, f) => names.some(n => G[n].includes(sectorOf(f)));

  // ===================== 手順（資料のとおり） =====================
  faces.forEach(f => { f.M0 = f.M.clone(); f.layer0 = f.layer; f.chain = []; });
  cur = { phases: [] };
  const step0 = record({ kind: 'static' }, []);
  const xAxis = mkLine(0, 0, 1, 0), yAxis = mkLine(0, 0, 0, 1), diag = mkLine(0, 0, 1, 1);

  beginStep('うえと したの かどを あわせて さんかくに', 'しろい めんを うえに');
  phase([{ sel: (f, i) => i.c.y > 0, line: xAxis, dir: 'valley' }]);
  beginStep('さらに よこはんぶんに おろう');
  phase([{ sel: (f, i) => i.c.x > 0, line: yAxis, dir: 'valley' }]);

  // ふくろを開いて正方形にたたむ（3 と 5）
  //   lo: いちばん上の1まいの下半分（たての線のまわりに右へ開く）
  //   up: その上半分、  in: 2まいめの上半分（ななめの線で下へ）
  // 上の角は、となりの2本の折り線から いつも同じ距離・角度になる場所を通る。だから紙が離れない。
  function squash(lo, up, inn, layers) {
    const path = (f, q, t) => {
      if (![lo, up, inn].includes(f.sector) || t === 0) return q.clone();
      const psi = Math.PI * t;
      const m2 = v3(-cos(psi) / S2, -1 / S2, sin(psi) / S2);
      if (f.sector === lo) return triMap(q, C, D, Mh, C, D, m2);
      const n = v3().crossVectors(Mh, m2).normalize();
      const tip = D.clone().addScaledVector(n, -2 * D.dot(n));
      return triMap(q, C, A, Mh, C, tip, f.sector === up ? m2 : Mh);
    };
    const s = (...l) => f => l.includes(sectorOf(f));
    phase([
      { sel: s(up, inn), line: diag, dir: 'valley' },
      { sel: s(lo, up), line: yAxis, dir: 'valley' },
    ], { duration: 2.4, label: 'ひらいて たたむ', path, setLayers: f => layers[sectorOf(f)] });
  }
  beginStep('ふくろを ひらいて しかくに たたもう');
  squash(6, 7, 0, { 0: 3, 1: 2, 2: 1, 3: 1, 4: 0, 5: 0, 6: 2, 7: 3 });

  beginStep('うらがえして、うえの 1まいを ひだりへ');
  phase([{ turnover: true }], { kind: 'turn', duration: 1.2, label: 'うらがえす' });
  phase([{ sel: (f, i) => i.c.x > 0 && [2, 3, 4, 5].includes(sectorOf(f)), line: yAxis, dir: 'valley' }]);

  beginStep('3と おなじように ひらいて たたもう');
  squash(2, 3, 4, { 3: 1.5, 4: 1.5, 2: 0.5, 5: 0.5, 1: -0.5, 6: -0.5, 0: -1.5, 7: -1.5 });

  const kiteR = lineAt(D.x, D.y, 67.5), kiteL = lineAt(D.x, D.y, 112.5), hLine = mkLine(0, yh, 1, 0);
  function kiteCreases(front, sideG, sfx) {
    const grp = f => inG([front, sideG], f);
    phase([{ split: grp, sel: (f, i) => grp(f) && side(kiteR, i.c) < 0, line: kiteR, dir: 'valley', tag: 'k6R' + sfx }]);
    phase([{ split: grp, sel: (f, i) => grp(f) && side(kiteL, i.c) > 0, line: kiteL, dir: 'valley', tag: 'k6L' + sfx }]);
    phase([{ unfold: 'k6R' + sfx }, { unfold: 'k6L' + sfx }], { kind: 'unfold', duration: 0.8, label: 'もどす' });
  }
  // 花弁折り：下の角 tip を横線のまわりに持ち上げる。横の角 R は、
  // 折り線の端 K・下の角 D・持ち上がる角 tip の3点からの長さが変わらない場所を通る。だから紙が離れない。
  function petalPoints(t) {
    const th = Math.max(1e-3, Math.PI * t);
    const tip = v3(0, yh - cos(th), sin(th));
    const K = v3(-yh, yh);
    const ex = tip.clone().sub(D), d = ex.length(); ex.divideScalar(d);
    const KD = K.clone().sub(D), i = ex.dot(KD);
    const ey = KD.clone().addScaledVector(ex, -i).normalize();
    const j = ey.dot(KD), ez = v3().crossVectors(ex, ey);
    const x = d / 2, rk = S2 - 1;
    const y = (1 - rk * rk + i * i + j * j) / (2 * j) - i / j * x;
    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    const c = [1, -1].map(s => D.clone().addScaledVector(ex, x).addScaledVector(ey, y).addScaledVector(ez, s * z));
    return { tip, K, R: c[0].x > c[1].x ? c[0] : c[1] };
  }
  function topAndPetal(front, sideG, sfx) {
    const free = f => !f.tags.includes('petal');
    phase([{ split: free, sel: (f, i) => free(f) && i.c.y > yh, line: hLine, dir: 'valley', tag: 'k7' + sfx }]);
    phase([{ unfold: 'k7' + sfx }], { kind: 'unfold', duration: 0.8, label: 'もどす' });
    const fg = f => inG([front], f), sg = f => inG([sideG], f);
    const R0 = v3(1 / S2, -1 / S2);
    const path = (f, q, t) => {
      const isF = G[front].includes(f.sector), isS = G[sideG].includes(f.sector);
      if (t === 0 || !(isF || isS) || f.c0.y > yh) return q.clone();
      const m = f.c0.x > 0 ? 1 : -1; // 左がわは鏡うつし
      const c = v3(f.c0.x * m, f.c0.y), p = v3(q.x * m, q.y);
      const P = petalPoints(t);
      const kite = side(kiteR, c) < 0;
      let r;
      if (kite) r = triMap(p, P.K, D, R0, P.K, isF ? P.tip : D, P.R);
      else if (isF) r = v3(p.x, yh + (p.y - yh) * cos(Math.PI * t), (yh - p.y) * sin(Math.PI * t));
      else return q.clone();
      r.x *= m;
      return r;
    };
    phase([
      { split: fg, sel: (f, i) => fg(f) && side(kiteR, i.c) < 0, line: kiteR, dir: 'mountain', layer: f => f.layer - 0.25, guide: false },
      { split: fg, sel: (f, i) => fg(f) && side(kiteL, i.c) > 0, line: kiteL, dir: 'mountain', layer: f => f.layer - 0.25, guide: false },
      { split: sg, sel: (f, i) => sg(f) && side(kiteR, i.c) < 0, line: kiteR, dir: 'valley', guide: false, mark: 'skite' },
      { split: sg, sel: (f, i) => sg(f) && side(kiteL, i.c) > 0, line: kiteL, dir: 'valley', guide: false, mark: 'skite' },
      { split: fg, sel: (f, i) => fg(f) && i.c.y < yh, line: hLine, dir: 'valley', mark: 'petal' },
    ], { duration: 2.6, label: 'ひらいて たたむ', path });
  }

  beginStep('まんなかに あわせて おりすじを つけよう');
  kiteCreases('F', 'Sa', '');
  beginStep('おりすじを つけて、ひらいて たたもう');
  topAndPetal('F', 'Sa', '');
  beginStep('うらがえして、6と 7を おなじように');
  phase([{ turnover: true }], { kind: 'turn', duration: 1.2, label: 'うらがえす' });
  kiteCreases('K', 'Sb', 'b');
  topAndPetal('K', 'Sb', 'b');

  // 9・10. 細く折る。手前がわの紙は、下の足も上の羽も ぜんぶ一緒に折る
  const NA = 11.25;
  const narR = lineAt(D.x, D.y, 90 - NA), narL = lineAt(D.x, D.y, 90 + NA);
  function narrowFront() {
    phase([
      { split: f => f.layer > 0, sel: (f, i) => i.layer > 0 && i.c.x > 0 && side(narR, i.c) < 0, line: narR, dir: 'valley', mark: 'flap' },
      { split: f => f.layer > 0, sel: (f, i) => i.layer > 0 && i.c.x < 0 && side(narL, i.c) > 0, line: narL, dir: 'valley', mark: 'flap' },
    ], { label: 'ほそく' });
  }
  beginStep('まんなかに あわせて ほそく おろう');
  narrowFront();
  beginStep('うらがえして、おなじように ほそく');
  phase([{ turnover: true }], { kind: 'turn', duration: 1.2, label: 'うらがえす' });
  narrowFront();

  // ---------- 中わり折りの動き ----------
  // 頂点 Q、背（折り目の山）の向き e、開いている側の向き g、折り線までの角度 Th。
  // 先っぽは紙の面の中を「外がわ（開いている側）」から回り、その間 手前と奥の紙は左右に開いてよける。
  const OPEN = 55 * DEG;
  function reverseState(Th, t) {
    const u = clamp((t - 0.22) / 0.78, 0, 1);
    const phi = 2 * Th * u;
    const rigid = Math.acos(clamp(Math.tan(phi / 2) / Math.tan(Th), 0, 1));
    const e = clamp(t / 0.22, 0, 1);
    return { phi, om: Math.min(OPEN * e * e * (3 - 2 * e), rigid) };
  }
  function reverseTip(q, sg, Q, e, g, Th, st) { // 先っぽ側の点
    const r = q.clone().sub(Q), len = r.length();
    if (len < 1e-9) return Q.clone();
    const th = Math.atan2(r.dot(g), r.dot(e));
    const s = e.clone().multiplyScalar(cos(st.phi)).addScaledVector(g, sin(st.phi));
    const c = e.clone().multiplyScalar(cos(Th)).addScaledVector(g, sin(Th) * cos(st.om));
    c.z += sg * sin(Th) * sin(st.om);
    const Ga = Math.acos(clamp(s.dot(c), -1, 1)), k = clamp(th / Th, 0, 1);
    return Q.clone().addScaledVector(s, len * sin((1 - k) * Ga) / sin(Ga)).addScaledVector(c, len * sin(k * Ga) / sin(Ga));
  }

  // 11. 下のとがった部分を、左右とも羽の間へ
  beginStep('したの とがりを はねの あいだへ あげよう');
  const yP = -0.46, slope = 13;
  const P = v3(0, yP);
  const neckL = lineAt(0, yP, -slope), tailL = lineAt(0, yP, 180 + slope);
  const legSide = (line, m, q) => side(line, q) * m < -1e-9;
  phase([
    { reverse: { split: (f, i) => i.c.x > 0, sel: (f, i) => i.c.x > 0 && legSide(neckL, 1, i.c), line: neckL, mark: 'neck' } },
    { reverse: { split: (f, i) => i.c.x < 0, sel: (f, i) => i.c.x < 0 && legSide(tailL, -1, i.c), line: tailL, mark: 'tail' } },
  ], {
    duration: 3, label: 'なかわりおり',
    path: (f, q, t) => {
      const m = f.c0.x > 0 ? 1 : -1, sg = f.layer0 > 0 ? 1 : -1;
      const Th = (90 - slope) * DEG, st = reverseState(Th, t);
      const p = v3(q.x * m, q.y);
      let r;
      if (f.tags.includes('neck') || f.tags.includes('tail')) r = reverseTip(p, sg, P, v3(0, -1), v3(1, 0), Th, st);
      else r = v3(p.x * cos(st.om), p.y, sg * p.x * sin(st.om)); // 体は本のように開く
      r.x *= m;
      return r;
    },
  });

  // 2本の線の交わる点
  function meet(a, b) {
    const det = a.d.x * b.d.y - a.d.y * b.d.x;
    return a.p.clone().addScaledVector(a.d, ((b.p.x - a.p.x) * b.d.y - (b.p.y - a.p.y) * b.d.x) / det);
  }
  const through = (a, b) => mkLine(a.x, a.y, b.x - a.x, b.y - a.y);
  const Pn = meet(neckL, narR); // 首の根もとの外がわの点

  // 12. 頭
  beginStep('みぎの さきを おって、あたまに しよう');
  const neckA = 90 - 2 * slope, headA = -15, headLen = 0.33;
  const neckE = v3(cos(neckA * DEG), sin(neckA * DEG)), neckG = v3(sin(neckA * DEG), -cos(neckA * DEG));
  const Qh = P.clone().addScaledVector(neckE, S2 + yP - headLen);
  const headL = lineAt(Qh.x, Qh.y, (neckA + headA) / 2);
  const neckTip = P.clone().addScaledVector(neckE, S2 + yP);
  const isNeck = f => f.tags.includes('neck');
  phase([{ reverse: { split: isNeck, sel: (f, i) => isNeck(f) && side(headL, i.c) > 0, line: headL, mark: 'head' } },
    { cut: through(P, meet(headL, through(Pn, neckTip))), sel: f => isNeck(f) && !f.tags.includes('head'), hidden: true }], {
    duration: 2.4, label: 'なかわりおり',
    path: (f, q, t) => {
      const sg = f.layer0 > 0 ? 1 : -1;
      const Th = (neckA - headA) / 2 * DEG, st = reverseState(Th, t);
      if (f.tags.includes('head')) return reverseTip(q, sg, Qh, neckE, neckG, Th, st);
      const ob = st.om * 20 / 55; // 体（羽）も少し開いて、首の通り道をあける
      const body = f.c0.x > 0 ? v3(q.x * cos(ob), q.y, sg * q.x * sin(ob)) : q.clone();
      if (!f.tags.includes('neck')) return body;
      const dL = Math.abs(side(neckL, q)), dH = Math.abs(side(headL, q)), w = dL / (dL + dH);
      const r = q.clone().sub(Qh), a = r.dot(neckE), b = r.dot(neckG);
      const n = Qh.clone().addScaledVector(neckE, a).addScaledVector(neckG, b * cos(st.om));
      n.z = sg * b * sin(st.om);
      return body.lerp(n, w);
    },
  });

  // 13. 羽を広げて立体的に
  //   羽 = 花弁折りで持ち上げた紙の、線 yw より上。左右に引くと、体は筒のようにふくらみ、
  //   首としっぽの背は外がわへ押し出される。
  beginStep('はねを ひろげて かたちを ととのえよう');
  const nt = Math.tan(NA * DEG);
  const yw = -S2 * nt / (1 + nt), wLine = mkLine(0, yw, 1, 0);
  const bodyF = f => !f.tags.includes('neck') && !f.tags.includes('tail');
  const width = y => y > yw ? -y : (y + S2) * nt; // 体の半分の幅
  const PUFF = 0.15, PUFFh = 0.05, PUFFl = 0.022, WING = 90;
  // 手順14の仕上げ（e: 0→1）で変える量。羽の角度・背中のつぶし具合・頭の開き具合は ここで調整する
  const FIN = { wingUp: 28, puff: 0.195, puffH: 0.085, headOpen: 32, tail: 7 };
  const mix = (a, b, e) => a + (b - a) * e;
  const bulge = (y, e) => {
    const top = mix(PUFF, FIN.puff, e), mid = mix(PUFFh, FIN.puffH, e);
    return y > yw ? top * y / yw : y > yh ? mid + (top - mid) * (y - yh) / (yw - yh)
      : PUFFl + (mid - PUFFl) * clamp((y - yP + 0.05) / (yh - yP + 0.05), 0, 1);
  };
  // 高さ：背中をつぶすと、ふくらんだ分だけ低くなる
  const midScale = 1 - Math.sqrt(1 - ((FIN.puff - FIN.puffH) / (yw - yh)) ** 2);
  function heightOf(y, tau, e) {
    if (y <= yh) return y;
    const k = 1 - midScale * e;
    if (y <= yw) return yh + (y - yh) * k;
    return yh + (yw - yh) * k + (y - yw) * Math.sqrt(1 - (mix(PUFF, FIN.puff, e) * tau / yw) ** 2);
  }
  function bodyMap(q, m, sg, tau, panel, e) { // m: 右がわ 1 / 左がわ -1、 // panel: 外がわの面 / そうでなければ 内がわの面（首・しっぽの背へつながる）
    const x = Math.abs(q.x), y = q.y;
    const w = Math.max(1e-9, width(y)), b = Math.min(bulge(y, e) * tau, 0.95 * w);
    const y2 = heightOf(y, tau, e);
    const u = Math.min(1, x / w);
    const inner = v3(w - (w - x) * Math.sqrt(1 - (b / w) ** 2), y2, sg * b * u);
    const outer = v3(x, y2, sg * b);
    // 中わり折りの線の上では、重なった紙がぴったり同じ場所に集まる（首の中で順番が入れ替わらないように）
    const k = panel ? clamp(side(neckL, v3(x, y)) / ((yh - yP) * cos(slope * DEG)), 0, 1) : 0;
    const r = inner.lerp(outer, k);
    r.x *= m;
    return r;
  }
  // 頭と首の、手前の紙と奥の紙の間をあける（背の折り目はつながったまま、下がわが開く）
  function openHead(q, sg, isHead, e) {
    const om = FIN.headOpen * DEG * e, r = q.clone().sub(Qh);
    const dH = Math.abs(side(headL, q));
    let ax = neckE, gx = neckG, w = 1;
    if (isHead && dH > 1e-6) {
      ax = v3(cos(headA * DEG), sin(headA * DEG));
      gx = v3(sin(headA * DEG), -cos(headA * DEG));
    } else if (!isHead) { const dL = Math.abs(side(neckL, q)); w = dL / (dL + dH); }
    const b = r.dot(gx);
    return q.clone().lerp(Qh.clone().addScaledVector(ax, r.dot(ax)).addScaledVector(gx, b * cos(om)).add(v3(0, 0, sg * b * sin(om))), w);
  }
  function formPath(f, q, t, e = 0) {
    const sg = f.layer0 > 0 ? 1 : -1, m = f.c0.x > 0 ? 1 : -1, T = f.tags;
    const neck = T.includes('neck'), tail = T.includes('tail');
    if (neck || tail) {
      if (Math.abs(side(neck ? neckL : tailL, q)) < 1e-6) return bodyMap(q, m, sg, t, T.includes('flap') || T.includes('skite'), e);
      const root = bodyMap(P, m, sg, t, false, e);
      const a = (neck ? -4 : -6 + FIN.tail * e) * DEG * t, r = (neck && e > 0 ? openHead(q, sg, T.includes('head'), e) : q).clone().sub(P);
      return v3(root.x + r.x * cos(a) - r.y * sin(a), root.y + r.x * sin(a) + r.y * cos(a), r.z);
    }
    const wing = T.includes('petal') && f.c0.y > yw;
    if (wing) {
      const a = (WING - FIN.wingUp * e) * DEG * t, l = q.y - yw;
      return v3(q.x, heightOf(yw, t, e) + l * cos(a), sg * (mix(PUFF, FIN.puff, e) * t + l * sin(a)));
    }
    const panel = T.includes('flap') || T.includes('skite') || T.includes('petal') || [0, 3, 4, 7].includes(f.sector);
    return bodyMap(q, m, sg, t, panel, e);
  }
  phase([{ cut: wLine, sel: bodyF }, { cut: hLine, sel: bodyF },
    { cut: through(v3(0, yh), Pn), sel: (f, i) => bodyF(f) && i.c.x > 0 && i.c.y < yh, hidden: true },
    { cut: through(v3(0, yh), v3(-Pn.x, Pn.y)), sel: (f, i) => bodyF(f) && i.c.x < 0 && i.c.y < yh, hidden: true }],
    { free: true, duration: 2.4, label: 'ひろげる', path: (f, q, t) => formPath(f, q, t) });

  // 14. できあがり：羽を少し上げ、背中をつぶして広げ、頭の紙の間をあける
  beginStep('できあがり！');
  phase([], { free: true, thin0: 0.35, duration: 2, path: (f, q, t) => formPath(f, q, 1, t) });

  // ---------- 動きの途中の、面の頂点の場所 ----------
  function facePoints(fr, t) {
    const p = fr.pos(t), n = v3(0, 0);
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y);
    }
    n.normalize();
    const s = fr.s0 + (fr.s1 - fr.s0) * t;
    p.forEach(q => q.addScaledVector(n, s));
    p.normal = n;
    return p;
  }

  return { step0, steps, facePoints, _faces: () => faces };
}
if (typeof module !== 'undefined') module.exports = { buildOrigami };
