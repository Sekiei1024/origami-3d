// ===== いぬ =====
WORKS.push({
  id: 'inu', name: 'いぬ', level: 1, spin: false,
  paper: { front: 0xfffdf7, back: 0xc98a4b },
  recipe: function (o) {
    const { mkLine, lineAt, side, beginStep, phase } = o;
    const isFront = f => f.tags.includes('front');
    const isEar = f => f.tags.includes('ear');

    beginStep('うえの かどを したに あわせて さんかくに', 'しろい めんを うえに');
    phase([{ sel: (f, i) => i.c.y > 0, line: mkLine(0, 0, 1, 0), dir: 'valley', mark: 'front' }]);

    beginStep('よこ はんぶんに おって もどそう', 'まんなかの しるしに なるよ');
    phase([{ sel: (f, i) => i.c.x > 0, line: mkLine(0, 0, 0, 1), dir: 'valley', tag: 'half' }]);
    phase([{ unfold: 'half' }], { kind: 'unfold', duration: 0.8, label: 'もどす' });

    beginStep('りょうがわを ななめに おって みみに しよう');
    const earR = lineAt(0.52, 0, -38), earL = lineAt(-0.52, 0, 218);
    phase([
      { split: (f, i) => i.c.x > 0, sel: (f, i) => i.c.x > 0 && side(earR, i.c) > 0, line: earR, dir: 'valley', mark: 'ear' },
      { split: (f, i) => i.c.x < 0 && !isEar(f), sel: (f, i) => i.c.x < 0 && !isEar(f) && side(earL, i.c) < 0, line: earL, dir: 'valley', mark: 'ear' },
    ]);

    const chin = mkLine(0, -1.02, 1, 0);
    beginStep('したの かどを 1まい うえへ おろう');
    phase([{ split: f => isFront(f) && !isEar(f), sel: (f, i) => isFront(f) && !isEar(f) && i.c.y < -1.02, line: chin, dir: 'valley' }]);
    beginStep('のこりの かどは うしろへ おろう');
    phase([{ split: f => !isFront(f) && !isEar(f), sel: (f, i) => !isFront(f) && !isEar(f) && i.c.y < -1.02, line: chin, dir: 'mountain' }]);

    beginStep('かおを かいたら できあがり！', 'ペンで めと はなを かこう');
    phase([], {
      free: true, kind: 'static', duration: 1.2,
      marks: [{ x: -0.25, y: -0.4, rx: 0.055, ry: 0.07 }, { x: 0.25, y: -0.4, rx: 0.055, ry: 0.07 }, { x: 0, y: -0.76, rx: 0.075, ry: 0.052 }],
    });
  },
});
