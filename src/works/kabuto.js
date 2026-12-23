// ===== かぶと =====
WORKS.push({
  id: 'kabuto', name: 'かぶと', level: 2, spin: true,
  paper: { front: 0xfffdf7, back: 0x2b62c9 },
  recipe: function (o) {
    const { v3, DEG, S2, sin, cos, mkLine, lineAt, side, lens, meet, beginStep, phase } = o;
    const h = -1 / S2;                      // まん中の高さ（かぶとの下のふち）
    const brim = mkLine(0, h, 1, 0);
    const has = (f, t) => f.tags.includes(t);
    const sheet = f => has(f, 'front') && !has(f, 'flap'); // 手前の1まい
    const rest = f => !has(f, 'front') && !has(f, 'flap');  // 奥の1まい

    beginStep('うえの かどを したに あわせて さんかくに', 'しろい めんを うえに');
    phase([{ sel: (f, i) => i.c.y > 0, line: mkLine(0, 0, 1, 0), dir: 'valley', mark: 'front' }]);

    beginStep('りょうがわの かどを したの かどへ');
    const dL = mkLine(0, 0, 1, 1), dR = mkLine(0, 0, 1, -1);
    phase([
      { sel: (f, i) => side(dL, i.c) > 0, line: dL, dir: 'valley', mark: 'flap' },
      { split: f => !has(f, 'flap'), sel: (f, i) => !has(f, 'flap') && side(dR, i.c) > 0, line: dR, dir: 'valley', mark: 'flap' },
    ]);

    beginStep('したの さきを うえの かどへ おろう');
    phase([{ split: f => has(f, 'flap'), sel: (f, i) => has(f, 'flap') && i.c.y < h, line: brim, dir: 'valley', mark: 'tip' }]);

    beginStep('さきを そとへ おって つのに しよう');
    const hornR = lineAt(0, h, 66), hornL = lineAt(0, h, 114);
    phase([
      { split: (f, i) => has(f, 'tip') && i.c.x > 0, sel: (f, i) => has(f, 'tip') && i.c.x > 0 && side(hornR, i.c) > 0, line: hornR, dir: 'valley', mark: 'horn' },
      { split: (f, i) => has(f, 'tip') && i.c.x < 0 && !has(f, 'horn'), sel: (f, i) => has(f, 'tip') && i.c.x < 0 && !has(f, 'horn') && side(hornL, i.c) < 0, line: hornL, dir: 'valley', mark: 'horn' },
    ]);

    beginStep('したの 1まいを うえへ おろう');
    const lower = mkLine(0, h - 0.17, 1, 0);
    phase([{ split: sheet, sel: (f, i) => sheet(f) && i.c.y < h - 0.17, line: lower, dir: 'valley' }]);
    beginStep('したの ふちを もういちど うえへ おろう');
    phase([{ split: sheet, sel: (f, i) => sheet(f) && i.c.y < h, line: brim, dir: 'valley' }]);

    beginStep('うらがえして のこりを うえへ おろう');
    phase([{ turnover: true }], { kind: 'turn', duration: 1.2, label: 'うらがえす' });
    phase([{ split: rest, sel: (f, i) => rest(f) && i.c.y < h, line: brim, dir: 'valley' }]);

    beginStep('うらがえして ひらいたら できあがり！', '', { yaw: -28, pitch: 6 });
    phase([{ turnover: true }], { kind: 'turn', duration: 1.2, label: 'うらがえす' });
    const helmet = lens({ apex: 0, tan: 1, closed: 0, mouth: h, psi: 55 * DEG, n: 16 });
    const isHorn = f => has(f, 'horn'), right = f => f.c0.x > 0;
    // つのは、付け根の折り線についたまま 少し前へ起こす。折り線の曲がり目ごとに分けておく
    const hornCuts = [[hornR, 1], [hornL, -1]].flatMap(([line, m]) => helmet.rays.map(ray => {
      const p = meet(line, ray);
      return { cut: mkLine(p.x, p.y, -line.d.y, line.d.x), sel: (f, i) => isHorn(f) && i.c.x * m > 0, hidden: true };
    }));
    phase([...helmet.cuts(f => !isHorn(f)), ...hornCuts], {
      free: true, duration: 2, label: 'ひらく',
      normal: (f, q, t) => isHorn(f) ? v3((right(f) ? -1 : 1) * sin(16 * DEG * t), 0, cos(16 * DEG * t)) : helmet.normal(q, rest(f) ? -1 : 1, t),
      path: (f, q, t) => {
        if (!isHorn(f)) return helmet.map(q, rest(f) ? -1 : 1, t);
        const line = right(f) ? hornR : hornL;
        const foot = line.p.clone().addScaledVector(line.d, q.clone().sub(line.p).dot(line.d));
        const d = q.clone().sub(foot), k = 16 * DEG * t;
        return helmet.map(foot, 1, t).add(v3(d.x * cos(k), d.y, Math.abs(d.x) * sin(k)));
      },
    });
  },
});
