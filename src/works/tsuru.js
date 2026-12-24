// ===== つる =====
WORKS.push({
  id: 'tsuru', name: 'つる', level: 3, spin: true,
  paper: { front: 0xfffdf7, back: 0xe9435a }, // 表（しろ）と うら（いろ）
  recipe: function (o) {
  const { v3, clamp, DEG, S2, sin, cos, mkLine, lineAt, side, triMap, meet, through, sectorOf, reverseState, reverseTip, beginStep, phase } = o;
  const yh = 1 - S2;        // 花弁折りの横線の高さ
  const C = v3(0, 0);       // 紙の中心（上の角）
  const D = v3(0, -S2);     // いちばん下の角
  const A = v3(-S2, 0);     // 三角の左の角
  const Mh = v3(-1 / S2, -1 / S2);
  // 正方基本形の重なり：F = いちばん手前、Sa = そのうしろ、Sb = さらにうしろ、K = いちばん奥
  const G = { F: [3, 4], Sa: [2, 5], Sb: [1, 6], K: [0, 7] };
  const inG = (names, f) => names.some(n => G[n].includes(sectorOf(f)));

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
      const n = new o.THREE.Vector3().crossVectors(Mh, m2).normalize();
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
    const j = ey.dot(KD), ez = new o.THREE.Vector3().crossVectors(ex, ey);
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
      { split: fg, sel: (f, i) => fg(f) && side(kiteR, i.c) < 0, line: kiteR, dir: 'mountain', layer: f => f.layer - 0.25, guide: false, mark: 'kite' },
      { split: fg, sel: (f, i) => fg(f) && side(kiteL, i.c) > 0, line: kiteL, dir: 'mountain', layer: f => f.layer - 0.25, guide: false, mark: 'kite' },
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
  beginStep('はねを ひろげて かたちを ととのえよう', '', { yaw: 50, pitch: 25 });
  const nt = Math.tan(NA * DEG);
  const yw = -S2 * nt / (1 + nt), wLine = mkLine(0, yw, 1, 0);
  const bodyF = f => !f.tags.includes('neck') && !f.tags.includes('tail');
  const width = y => y > yw ? -y : (y + S2) * nt; // 体の半分の幅
  const PUFF = 0.15, PUFFh = 0.05, PUFFl = 0.022, WING = 90;
  // 手順14の仕上げ（e: 0→1）で変える量。羽の角度・背中のつぶし具合・頭の開き具合は ここで調整する
  const FIN = { wingUp: 28, puff: 0.16, puffH: 0.075, headOpen: 32, tail: 7, ridge: 0.085, round: 0.5 };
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
  // 背中の頂点をつぶして、首としっぽの向きに短い平らな棟（むね）を作る。
  // 頂点の両わきで内がわに折れていた紙が外へ開き、屋根のような形になる。
  const ridge = FIN.ridge; // 棟の半分の長さ
  const ridgeCut = m => mkLine(0, -ridge, -yw * m, yw + ridge);  // 棟のはしから 羽の付け根の角への折り線
  function ridgeMap(q, m, sg, e) {
    const at = (x, y) => bodyMap(v3(x, y), 1, sg, 1, false, e);
    const T = v3(0, 0), E = v3(0, -ridge), O = v3(-yw, yw), I = v3(0, yw), p = v3(q.x * m, q.y);
    const top = at(0, 0), out = at(-yw, yw), low = at(0, yw);
    const end = at(0, -ridge).lerp(v3(ridge, top.y), e);
    const r = side(ridgeCut(1), p) > 0 ? triMap(p, T, E, O, top, end, out) : triMap(p, E, I, O, end, low, out);
    r.x *= m;
    return r;
  }
  // 背中の丸み：屋根形を、羽から羽へ かまぼこ型に曲げる。斜面の長さは変えないので紙は伸びない。
  //   FIN.round: 0 = 平らな屋根形、1 = 完全なかまぼこ型（間の値では、頂上が少しとがる）
  //   s: 棟からのきょり（0 = 棟、1 = 羽の付け根）。返すのは屋根形からのずれ
  const vault = (() => {
    const w = -yw, b = FIN.puff, h = Math.sqrt(w * w - b * b);
    const a0 = Math.acos(b / w) * (1 - FIN.round); // 頂上での傾き
    let lo = a0 + 0.001, hi = 3; // 斜面の長さ w、横はば b になる 付け根の傾きを探す
    for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if ((sin(m) - sin(a0)) / (m - a0) > b / w) lo = m; else hi = m; }
    const a1 = lo, R = w / (a1 - a0);
    return s => { const a = a0 + (a1 - a0) * s; return { z: R * (sin(a) - sin(a0)) - b * s, y: R * (cos(a) - cos(a1)) - h * (1 - s) }; };
  })();
  const CURVE = 8; // 丸みの分け方の数
  const inSide = f => [1, 2, 5, 6].includes(f.sector);
  const sunkAt = q => side(ridgeCut(1), v3(Math.abs(q.x), q.y)) < 0;
  const low = v3(0, yw);
  const edgeAt = s => meet(ridgeCut(1), mkLine(-yw * s, 0, 0, 1)); // 棟のはしの折り線の上の点
  function roundBack(p, f, q, sg, e) {
    const x = Math.abs(q.x);
    let s = Math.min(1, q.y / yw), k = 1;
    if (inSide(f)) {
      if (sunkAt(f.c0)) { // 内がわへ折れた紙は、丸くなった ふちに引っぱられる分だけ動く
        const d = v3(x, q.y).sub(low);
        if (d.length() < 1e-9) return p;
        const E = meet(ridgeCut(1), through(low, v3(x, q.y)));
        s = Math.min(1, Math.max(0, E.x / -yw)); k = d.length() / E.clone().sub(low).length();
      } else s = Math.min(1, x / -yw);
    }
    const v = vault(s);
    p.y += v.y * k * e; p.z += sg * v.z * k * e;
    return p;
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
    const onBack = e > 0 && f.c0.y > yw && !T.includes('flap') && !T.includes('petal');
    const p = !panel && onBack ? ridgeMap(q, m, sg, e) : bodyMap(q, m, sg, t, panel, e);
    return onBack ? roundBack(p, f, q, sg, e) : p;
  }
  phase([{ cut: wLine, sel: bodyF }, { cut: hLine, sel: bodyF },
    { cut: through(v3(0, yh), Pn), sel: (f, i) => bodyF(f) && i.c.x > 0 && i.c.y < yh, hidden: true },
    { cut: through(v3(0, yh), v3(-Pn.x, Pn.y)), sel: (f, i) => bodyF(f) && i.c.x < 0 && i.c.y < yh, hidden: true }],
    { free: true, duration: 2.4, label: 'ひろげる', path: (f, q, t) => formPath(f, q, t) });

  // 14. できあがり：羽を少し上げ、背中をつぶして広げ、頭の紙の間をあける
  beginStep('できあがり！', '', { yaw: 50, pitch: 25 });
  const roof = m => ({ cut: ridgeCut(m), sel: (f, i) => bodyF(f) && inG(['Sa', 'Sb'], f) && !f.tags.includes('flap') && !f.tags.includes('skite') && i.c.y > yw && i.c.x * m > 0 });
  // 背中は紙が1枚ずつになるので、厚みのすきまをなくして ふちをぴったり合わせる
  const back = f => !f.tags.includes('neck') && !f.tags.includes('tail') && !f.tags.includes('petal') && f.c0.y > yw;
  // 羽の裏側：中央のすきま、左右の折り返しの段差
  const limb = f => f.tags.includes('neck') || f.tags.includes('tail');
  const wingThick = {
    gap: 0.0034, shadow: 0.055, base: 1, skip: limb,
    sel: f => !limb(f) && (f.tags.includes('flap') || f.tags.includes('skite') || f.tags.includes('petal')),
    nudge: (f, q) => f.tags.includes('kite') && !f.tags.includes('flap') && Math.abs(q.x) < 1e-6 ? (f.c0.x > 0 ? 1 : -1) * 0.0022 * Math.min(1, (yTip - q.y) / 0.15) : 0,
  };
  const yTip = 2 - S2;
  // 首・頭・しっぽ：背は丸く、反対がわは紙の束が2つに分かれて溝になる。先っぽは細いので厚みも減らす
  //   sel: どの部分か、 gap: 1枚の厚み、 base: 溝の広さ（小さいほど広い）、 spine: 背の線、 deep/edge: 溝の底と ふちの暗さ
  const bundle = (sel, gap, base, spine, deep, edge, seam) => ({
    sel, skip: f => !sel(f), gap, base, seam, shadow: 0, round: true,
    // 先っぽと、体にはさまる根もとでは うすくする
    scale: ([u, v], q) => (0.35 + 0.65 * Math.min(1, Math.hypot(1 - Math.abs(u), 1 - Math.abs(v)) / 0.4))
      * (0.25 + 0.75 * Math.min(1, Math.abs(side(q.x > 0 ? neckL : tailL, q)) / 0.22)),
    inside: (f, q) => mix(deep, edge, Math.min(1, Math.abs(side(spine, q)) / 0.1)),
  });
  const isTail = f => f.tags.includes('tail'), isHead = f => f.tags.includes('head');
  // 背中：1枚の紙が羽の上に少しかぶさって浮き、その下の羽に影が落ちる。首としっぽの両わきの奥は暗い
  const hump = f => !limb(f) && !f.tags.includes('petal') && !f.tags.includes('flap') && !f.tags.includes('skite') && f.c0.y > yw;
  const inner = f => !limb(f) && !f.tags.includes('flap') && !f.tags.includes('skite') && [1, 2, 5, 6].includes(f.sector);
  const right = f => (f.c0.x > 0 ? 1 : -1);
  const sunk = f => inner(f) && f.c0.y > yw && side(ridgeCut(1), v3(Math.abs(f.c0.x), f.c0.y)) < 0; // 棟より内がわへ折れた所
  const backThick = {
    sel: f => hump(f) || (inner(f) && f.c0.y > yh), skip: f => !hump(f), sheet: true, smooth: true, gap: 0.007, base: 0, shadow: 0,
    // 内がわへ続く紙は、下へ行くほど浮きを減らして なめらかにつなぐ
    scale: (uv, q) => Math.max(0, Math.min(1, (q.y - yh) / (yw - yh))),
    lip: f => (inner(f) ? 0 : 0.6),
    paint: [
      { sel: f => f.tags.includes('petal') && !f.tags.includes('kite') && !f.tags.includes('flap') && f.c0.y > yw, line: () => wLine, to: 0.055, dark: d => 0.85 * (1 - d) ** 2 },
      { sel: sunk, line: f => ridgeCut(right(f)), to: Math.abs(side(ridgeCut(1), v3(0, yw))), n: 3, dark: d => 0.12 + 0.6 * d },
      { sel: f => inner(f) && f.c0.y < yw, line: () => yAxis, to: -yw, n: 3, dark: d => 0.12 + 0.6 * (1 - d) },
      // すきまの奥に見える紙の裏（白い面）は、影の色にする
      { sel: f => !limb(f) && f.c0.y < yw, line: () => yAxis, to: 1, n: 1, white: true, dark: () => 1.25 },
    ],
  };
  const thick = [
    backThick,
    wingThick,
    bundle(isTail, 0.0032, -0.6, lineAt(0, yP, 180 - neckA), 0.95, 0.4),
    bundle(f => isNeck(f) && !isHead(f), 0.0028, -0.9, lineAt(0, yP, neckA), 0.9, 0.4),
    bundle(isHead, 0.0022, -1, lineAt(Qh.x, Qh.y, headA), 0.7, 0.12, 0.8),
  ];
  const plainBack = (f, i) => bodyF(f) && !['flap', 'skite', 'petal'].some(t => f.tags.includes(t)) && i.c.y > yw;
  const curveCuts = [];
  for (let k = 1; k < CURVE; k++) {
    const s = k / CURVE, E = edgeAt(s);
    curveCuts.push({ cut: mkLine(0, yw * s, 1, 0), hidden: true, sel: (f, i) => plainBack(f, i) && inG(['F', 'K'], f) });
    for (const m of [1, -1]) {
      const mine = (f, i) => plainBack(f, i) && inG(['Sa', 'Sb'], f) && i.c.x * m > 0;
      curveCuts.push({ cut: mkLine(-yw * s * m, 0, 0, 1), hidden: true, sel: (f, i) => mine(f, i) && !sunkAt(i.c) });
      curveCuts.push({ cut: through(low, v3(E.x * m, E.y)), hidden: true, sel: (f, i) => mine(f, i) && sunkAt(i.c) });
    }
  }
  phase([roof(1), roof(-1), ...curveCuts], { free: true, thin0: 0.35, thick, flush: back, duration: 2, path: (f, q, t) => formPath(f, q, 1, t) });
  },
});
