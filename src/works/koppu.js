// ===== コップ =====
WORKS.push({
  id: 'koppu', name: 'コップ', level: 1, spin: true,
  paper: { front: 0xfffdf7, back: 0x2f9e8f },
  recipe: function (o) {
    const { v3, DEG, S2, mkLine, lineAt, lens, side, beginStep, phase } = o;
    const A = v3(-S2, 0);                    // 三角の左の角
    const top = 2 * S2 - 2;                  // コップの口の高さ
    const tan = Math.tan(22.5 * DEG);
    const midX = 1 - S2, midY = S2 - 1;      // 左の角と、右のふちの おりすじの はし との まん中
    const foot = midX + midY * tan;          // 折り線が 下のふちと 交わる所（左がわ）
    const foldL = lineAt(foot, 0, 112.5), foldR = lineAt(-foot, 0, 67.5);
    const isFront = f => f.tags.includes('front'), isFlap = f => f.tags.includes('flap');

    beginStep('したの かどを うえに あわせて さんかくに', 'しろい めんを うえに');
    phase([{ sel: (f, i) => i.c.y < 0, line: mkLine(0, 0, 1, 0), dir: 'valley', mark: 'front' }]);

    beginStep('うえの 1まいを したに あわせて もどそう', 'おりすじを つけるよ');
    const crease = lineAt(A.x, A.y, 22.5);
    phase([{ split: isFront, sel: (f, i) => isFront(f) && side(crease, i.c) > 0, line: crease, dir: 'valley', tag: 'mark' }]);
    phase([{ unfold: 'mark' }], { kind: 'unfold', duration: 0.8, label: 'もどす' });

    beginStep('ひだりの かどを おりすじの はしへ');
    phase([{ sel: (f, i) => side(foldL, i.c) > 0, line: foldL, dir: 'valley', mark: 'flap' }]);
    beginStep('みぎの かどを はんたいの かどへ');
    phase([{ split: f => !isFlap(f), sel: (f, i) => !isFlap(f) && side(foldR, i.c) < 0, line: foldR, dir: 'valley', mark: 'flap' }]);

    const mouth = mkLine(0, top, 1, 0);
    beginStep('うえの 1まいを てまえに おろう');
    phase([{ split: isFront, sel: (f, i) => isFront(f) && i.c.y > top, line: mouth, dir: 'valley' }]);
    beginStep('うらがえして のこりも てまえに おろう');
    phase([{ turnover: true }], { kind: 'turn', duration: 1.2, label: 'うらがえす' });
    phase([{ split: f => !isFront(f), sel: (f, i) => !isFront(f) && i.c.y > top, line: mouth, dir: 'valley' }]);

    beginStep('くちを ひらいたら できあがり！', '', { yaw: 24, pitch: 30, lower: 0.22 });
    const turned = f => isFront(f) || isFlap(f) ? -1 : 1; // 裏返したので 手前と奥が反対
    const cup = lens({ apex: foot / tan, tan, closed: 0, mouth: top, psi: 62 * DEG, n: 14 });
    phase(cup.cuts(), {
      free: true, duration: 2, label: 'ひらく',
      path: (f, q, t) => cup.map(q, turned(f), t),
      normal: (f, q, t) => cup.normal(q, turned(f), t),
    });
  },
});
