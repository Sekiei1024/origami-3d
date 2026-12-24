// ===== 折り紙の共通の部品（どの作品でも使う） =====
// 紙は「面（多角形）」の集まりとして表す。
//   poly  : 紙の上の座標 (u,v) の頂点リスト。紙は [-1,1] の正方形。表（白）が +z 向き。
//   M     : 紙の座標 → 平らに折った状態の世界の座標 へ動かす行列（回転と移動だけ）
//   layer : 重なりの順番（大きいほど手前。0 をはさんで + が手前がわ、- が奥がわ）
// 1つの「手順」は いくつかの「動き（フェーズ）」でできている。
// 動きの途中でも、つながっている角は必ず同じ場所に来るように計算する（紙が分かれない）。
// 作品ごとの折り方は src/works/ にある。recipe(o) の中で o.beginStep / o.phase を順に呼ぶ。
function buildOrigami(THREE, recipe) {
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
  // text: 画面の説明文、 note: 小さい補足、 view: { yaw, pitch, lower } この手順だけ見る角度や位置を変えるとき
  function beginStep(text, note, view) { cur = { text, note: note || '', view: view || null, phases: [] }; steps.push(cur); }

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
      kind: opt.kind || 'fold', label: opt.label || '', duration: opt.duration || 1.3, guides, marks: opt.marks || [],
      faces: faces.map((f, i) => {
        const src = { chain: f.chain, tags: f.tags.slice(), sector: sectorOf(f), layer0: f.layer0, c0: centroidOf(worldPts(f, f.M0)) };
        const q = polys[i].map(([u, v]) => v3(u, v).applyMatrix4(f.M0));
        const n0 = nz(f.M0);
        return {
          poly: polys[i], hidden: hiddenEdges(f, polys[i]), pos: t => q.map((p, k) => path(src, p, t, polys[i][k])),
          // 丸く曲げるとき：紙の厚みをつける向きを、点ごとになめらかに変える（面のさかいに すきまができない）
          normals: opt.normal ? t => q.map(p => opt.normal(src, p, t).multiplyScalar(n0)) : null,
          s0: h0[i] * n0 * (opt.thin0 || 1), s1: opt.free ? h0[i] * n0 * 0.35 * (opt.flush && opt.flush(src) ? 0 : 1) : h1[i] * nz(f.M),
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

  // 2本の線の交わる点
  function meet(a, b) {
    const det = a.d.x * b.d.y - a.d.y * b.d.x;
    return a.p.clone().addScaledVector(a.d, ((b.p.x - a.p.x) * b.d.y - (b.p.y - a.p.y) * b.d.x) / det);
  }
  const through = (a, b) => mkLine(a.x, a.y, b.x - a.x, b.y - a.y);

  // ---------- 口を開いて ふくらませる ----------
  // 左右のふちはつながったまま、手前の紙は手前へ、奥の紙は奥へ、弓なりに開く（横はばの長さは変わらない）。
  //   width(y): その高さでの半分の幅、 open(y): 開く角度（ラジアン）、 sign(f): 手前がわ 1 / 奥がわ -1
  function lensPoint(x, y, sg, w, psi) {
    if (psi < 1e-4 || w < 1e-6) return v3(x, y);
    const R = w / psi, a = x / R;
    return v3(R * sin(a), y, sg * R * (cos(a) - cos(psi)));
  }
  // 扇形（または台形）の部分を、口の側だけ丸く開く部品。
  //   apex: ふちの線を延ばして交わる高さ、 tan: ふちの傾き（半分の幅 = |y - apex| × tan）
  //   closed: 閉じている側の高さ、 mouth: 口の高さ、 psi: 開く角度、 n: たての分け方の数
  // 重なった紙がどれも同じ三角形に分かれて曲がるので、曲げても重なり順が入れ替わらない。
  //   cuts: 面を分ける線（描かない）、 map(q, sg, t): 点 q の行き先。 sg = 手前がわ 1 / 奥がわ -1
  function lens({ apex, tan, closed, mouth, psi, n }) {
    const half = y => Math.abs(y - apex) * tan, w0 = half(closed), w1 = half(mouth);
    const B = i => v3(w0 * (2 * i / n - 1), closed), T = i => v3(w1 * (2 * i / n - 1), mouth);
    const pointed = w0 < 1e-9;
    const strip = q => { const h = half(q.y); return h < 1e-9 ? 0 : clamp(Math.floor((q.x / h + 1) / 2 * n + 1e-7), 0, n - 1); };
    const rays = [];
    for (let i = 1; i < n; i++) rays.push(mkLine(0, apex, T(i).x, mouth - apex));
    const cuts = sel => {
      const c = rays.map(line => ({ cut: line, sel, hidden: true }));
      if (!pointed) for (let i = 0; i < n; i++) {
        c.push({ cut: through(B(i), T(i + 1)), hidden: true, sel: (f, a) => (!sel || sel(f, a)) && strip(a.c) === i });
      }
      return c;
    };
    const map = (q, sg, t) => {
      const i = strip(q), a = B(i), b = B(i + 1), c = T(i), d = T(i + 1);
      const C = lensPoint(c.x, c.y, sg, w1, psi * t), E = lensPoint(d.x, d.y, sg, w1, psi * t);
      const upper = pointed || (d.x - a.x) * (q.y - a.y) - (d.y - a.y) * (q.x - a.x) > 0 === (d.x - a.x) * (c.y - a.y) - (d.y - a.y) * (c.x - a.x) > 0;
      return upper ? triMap(q, a, c, d, a, C, E) : triMap(q, a, b, d, a, b, E);
    };
    // その場所での、手前を向く方向
    const normal = (q, sg, t) => {
      const h = half(q.y), depth = (q.y - closed) / (mouth - closed);
      const a = (h < 1e-9 ? 0 : clamp(q.x / h, -1, 1)) * psi * t * (pointed ? 1 : clamp(depth, 0, 1));
      return v3(sg * sin(a), 0, cos(a));
    };
    return { cuts, map, normal, rays };
  }

  // ---------- 作品の手順を読みこむ ----------
  faces.forEach(f => { f.M0 = f.M.clone(); f.layer0 = f.layer; f.chain = []; });
  cur = { phases: [] };
  const step0 = record({ kind: 'static' }, []);
  recipe({
    THREE, v3, clamp, DEG, S2, sin, cos, mkLine, lineAt, side, triMap, meet, through,
    sectorOf, reverseState, reverseTip, lens, beginStep, phase,
  });

  // ---------- 動きの途中の、面の頂点の場所 ----------
  function facePoints(fr, t) {
    const p = fr.pos(t), n = v3(0, 0);
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y);
    }
    n.normalize();
    const s = fr.s0 + (fr.s1 - fr.s0) * t;
    const each = fr.normals && fr.normals(t);
    p.forEach((q, i) => q.addScaledVector(each ? each[i] : n, s));
    p.normal = n;
    return p;
  }

  return { step0, steps, facePoints };
}
if (typeof module !== 'undefined') module.exports = { buildOrigami };
