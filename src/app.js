// ===== 画面と操作 =====
(function () {
  'use strict';
  const T = THREE;

  // ---------- 作品 ----------
  const START = { text: 'おりがみを 1まい よういしてね', note: 'しろい めんを うえに おこう' };
  const built = {}; // 一度開いた作品は、折り方の計算結果をとっておく
  function load(work) {
    return built[work.id] || (built[work.id] = Object.assign({}, work, buildOrigami(T, work.recipe)));
  }
  let WORK = null, N = 0; // いま開いている作品と、その手順の数

  // ---------- 画面の部品 ----------
  const $ = id => document.getElementById(id);
  const stage = $('stage');
  const capNum = $('capNum'), capText = $('capText'), capNote = $('capNote');
  const dots = $('dots'), pill = $('pill'), legend = $('legend'), done = $('done');
  const btnPrev = $('prev'), btnReplay = $('replay'), btnNext = $('next'), btnView = $('view');
  const home = $('home'), btnHome = $('toHome');

  // ---------- Three.js ----------
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  stage.appendChild(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(35, 1, 0.8, 60);
  scene.add(new T.HemisphereLight(0xffffff, 0xd9c7b0, 0.75));
  const sun = new T.DirectionalLight(0xffffff, 0.55);
  scene.add(sun);

  const MAXF = 600, MAXV = 24;
  const triPos = new Float32Array(MAXF * MAXV * 3 * 3);
  const triNor = new Float32Array(MAXF * MAXV * 3 * 3);
  const paperGeo = new T.BufferGeometry();
  paperGeo.setAttribute('position', new T.BufferAttribute(triPos, 3).setUsage(T.DynamicDrawUsage));
  paperGeo.setAttribute('normal', new T.BufferAttribute(triNor, 3).setUsage(T.DynamicDrawUsage));
  const matOpts = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
  const frontMesh = new T.Mesh(paperGeo, new T.MeshLambertMaterial(Object.assign({ color: 0xffffff, side: T.FrontSide }, matOpts)));
  const backMesh = new T.Mesh(paperGeo, new T.MeshLambertMaterial(Object.assign({ color: 0xffffff, side: T.BackSide }, matOpts)));
  frontMesh.frustumCulled = backMesh.frustumCulled = false;
  scene.add(frontMesh, backMesh);
  const linePos = new Float32Array(MAXF * MAXV * 2 * 3);
  const lineGeo = new T.BufferGeometry();
  lineGeo.setAttribute('position', new T.BufferAttribute(linePos, 3).setUsage(T.DynamicDrawUsage));
  const lines = new T.LineSegments(lineGeo, new T.LineBasicMaterial({ color: 0x6b5a4a, transparent: true, opacity: 0.55 }));
  lines.frustumCulled = false;
  scene.add(lines);
  // 紙の厚みの側面と、段差の下の影
  const MAXX = 24000;
  const hemPos = new Float32Array(MAXX * 3), hemNor = new Float32Array(MAXX * 3), hemGeo = new T.BufferGeometry();
  hemGeo.setAttribute('position', new T.BufferAttribute(hemPos, 3).setUsage(T.DynamicDrawUsage));
  hemGeo.setAttribute('normal', new T.BufferAttribute(hemNor, 3).setUsage(T.DynamicDrawUsage));
  const hemCol = new Float32Array(MAXX * 3);
  hemGeo.setAttribute('color', new T.BufferAttribute(hemCol, 3).setUsage(T.DynamicDrawUsage));
  const hemMesh = new T.Mesh(hemGeo, new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, side: T.DoubleSide }));
  const shPos = new Float32Array(MAXX * 3), shCol = new Float32Array(MAXX * 4), shGeo = new T.BufferGeometry();
  shGeo.setAttribute('position', new T.BufferAttribute(shPos, 3).setUsage(T.DynamicDrawUsage));
  shGeo.setAttribute('color', new T.BufferAttribute(shCol, 4).setUsage(T.DynamicDrawUsage));
  const shMesh = new T.Mesh(shGeo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.FrontSide }));
  hemMesh.frustumCulled = shMesh.frustumCulled = false;
  shMesh.renderOrder = 2;
  scene.add(hemMesh, shMesh);
  const drawn = { ph: null, t: -1 };
  function drawThickness(ph, t) {
    hemMesh.visible = shMesh.visible = !!ph.hems;
    if (!ph.hems || (drawn.ph === ph && drawn.t === t)) return; // 止まっている間は計算し直さない
    drawn.ph = ph; drawn.t = t;
    let k = 0;
    for (const h of ph.hems(t)) {
      tmpN.crossVectors(tmpA.subVectors(h[1], h[0]), tmpB.subVectors(h[3], h[0])).normalize();
      for (const i of [0, 1, 2, 0, 2, 3]) { h[i].toArray(hemPos, k * 3); tmpN.toArray(hemNor, k * 3); hemCol.fill(1 - (h.dark || 0) * t, k * 3, k * 3 + 3); k++; }
    }
    hemGeo.setDrawRange(0, k);
    k = 0;
    for (const s of ph.shades(t)) for (let m = 1; m < s.p.length - 1; m++) {
      tmpN.crossVectors(tmpA.subVectors(s.p[m], s.p[0]), tmpB.subVectors(s.p[m + 1], s.p[0]));
      const order = tmpN.dot(s.out) > 0 ? [0, m, m + 1] : [0, m + 1, m]; // 羽の外がわからだけ見えるようにする
      for (const i of order) {
      s.p[i].toArray(shPos, k * 3); shCol.set([0.16, 0.01, 0.04, s.dark[i] * 0.72], k * 4); k++;
      }
    }
    shGeo.setDrawRange(0, k);
    for (const g of [hemGeo, shGeo]) for (const a of Object.values(g.attributes)) a.needsUpdate = true;
  }
  const guideGroup = new T.Group();
  scene.add(guideGroup);

  const tmpV = new T.Vector3(), tmpA = new T.Vector3(), tmpB = new T.Vector3(), tmpN = new T.Vector3();
  function drawPhase(ph, t) {
    let ti = 0, li = 0;
    for (const fr of ph.faces) {
      const pts = WORK.facePoints(fr, t);
      tmpN.copy(pts.normal);
      for (let k = 1; k < pts.length - 1; k++) {
        for (const v of [0, k, k + 1]) {
          const p = pts[v], nv = pts.normals ? pts.normals[v] : tmpN;
          triPos[ti] = p.x; triPos[ti + 1] = p.y; triPos[ti + 2] = p.z;
          triNor[ti] = nv.x; triNor[ti + 1] = nv.y; triNor[ti + 2] = nv.z;
          ti += 3;
        }
      }
      for (let k = 0; k < pts.length; k++) {
        if (fr.hidden[k]) continue;
        const p = pts[k], q = pts[(k + 1) % pts.length];
        linePos.set([p.x, p.y, p.z, q.x, q.y, q.z], li); li += 6;
      }
    }
    paperGeo.setDrawRange(0, ti / 3);
    paperGeo.attributes.position.needsUpdate = true;
    paperGeo.attributes.normal.needsUpdate = true;
    lineGeo.setDrawRange(0, li / 3);
    lineGeo.attributes.position.needsUpdate = true;
  }

  // 顔など、ペンで描きこむ しるし
  const markGroup = new T.Group();
  scene.add(markGroup);
  const markGeo = new T.CircleGeometry(1, 32), markMat = new T.MeshBasicMaterial({ color: 0x3d2f25 });
  function drawMarks(ph, t) {
    if (markGroup.userData.ph !== ph) {
      markGroup.userData.ph = ph;
      markGroup.clear();
      let top = 0;
      if (ph.marks.length) ph.faces.forEach(fr => WORK.facePoints(fr, 0).forEach(p => { top = Math.max(top, p.z); }));
      ph.marks.forEach(m => {
        const mesh = new T.Mesh(markGeo, markMat);
        mesh.position.set(m.x, m.y, top + 0.004);
        mesh.userData = m;
        markGroup.add(mesh);
      });
    }
    markGroup.children.forEach((mesh, i) => {
      const k = Math.max(0.001, Math.min(1, t * 2 - i * 0.4)); // 1つずつ順番に描く
      mesh.scale.set(mesh.userData.rx * k, mesh.userData.ry * k, 1);
    });
  }

  // 折り線のガイド：谷折り＝青い点線、山折り＝赤い一点鎖線（太く見えるよう、細長い板で描く）
  const guideMat = {
    valley: new T.MeshBasicMaterial({ color: 0x1f6fff, transparent: true, depthTest: false }),
    mountain: new T.MeshBasicMaterial({ color: 0xe53935, transparent: true, depthTest: false }),
  };
  function buildGuides(ph, size) {
    guideGroup.clear();
    if (!ph.guides.length) return;
    let topZ = 0;
    ph.faces.forEach(fr => WORK.facePoints(fr, 0).forEach(p => { topZ = Math.max(topZ, p.z); }));
    const w = 0.022 * size;
    const pattern = { valley: [0.075, 0.045], mountain: [0.075, 0.035, 0.018, 0.035] };
    for (const g of ph.guides) {
      const dir = tmpA.subVectors(g.b, g.a);
      const len = dir.length(); dir.normalize();
      const nrm = new T.Vector3(-dir.y, dir.x, 0);
      const pat = pattern[g.type].map(x => x * size);
      const verts = [];
      let s = 0, k = 0;
      while (s < len) {
        const segLen = pat[k % pat.length];
        if (k % 2 === 0) {
          const e = Math.min(len, s + segLen);
          const ww = (g.type === 'mountain' && k % 4 === 2) ? w : w; // 点も同じ太さ
          const p0 = g.a.clone().addScaledVector(dir, s), p1 = g.a.clone().addScaledVector(dir, e);
          const c = [p0.clone().addScaledVector(nrm, ww / 2), p1.clone().addScaledVector(nrm, ww / 2), p1.clone().addScaledVector(nrm, -ww / 2), p0.clone().addScaledVector(nrm, -ww / 2)];
          c.forEach(p => { p.z = topZ + 0.02; });
          verts.push(c[0], c[3], c[1], c[1], c[3], c[2]);
        }
        s += segLen; k++;
      }
      const geo = new T.BufferGeometry().setFromPoints(verts);
      const mesh = new T.Mesh(geo, guideMat[g.type]);
      mesh.renderOrder = 10;
      mesh.frustumCulled = false;
      guideGroup.add(mesh);
    }
  }
  function setGuideOpacity(a) {
    guideMat.valley.opacity = guideMat.mountain.opacity = a;
    guideGroup.visible = a > 0.01;
  }

  // ---------- カメラ ----------
  const view = { yaw: -16, pitch: 14, yawGoal: -16, pitchGoal: 14, zoom: 1, userYaw: 0, userPitch: 0 };
  const camTarget = new T.Vector3(0, 0, 0), camGoal = new T.Vector3();
  let camDist = 6, camDistGoal = 6, autoSpin = false;
  function phaseBounds(ph) {
    if (ph._bounds) return ph._bounds;
    const box = new T.Box3();
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      for (const fr of ph.faces) {
        WORK.facePoints(fr, t).forEach(p => box.expandByPoint(p));
      }
    }
    const sph = box.getBoundingSphere(new T.Sphere());
    let far = 0; // いちばん遠い点までの距離（画面にちょうど収める）
    for (const t of [0, 0.25, 0.5, 0.75, 1]) for (const fr of ph.faces) WORK.facePoints(fr, t).forEach(p => { far = Math.max(far, p.distanceTo(sph.center)); });
    ph._bounds = { center: sph.center.clone(), radius: Math.max(0.6, far) };
    return ph._bounds;
  }
  function aimAt(ph) {
    const b = phaseBounds(ph);
    camGoal.copy(b.center);
    const sv = stepIdx > 0 && WORK.steps[stepIdx - 1].view;
    if (sv && sv.lower) camGoal.y += b.radius * sv.lower; // 完成の文字と重ならないように、少し下に映す
    const vf = camera.fov * Math.PI / 180;
    const hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
    camDistGoal = b.radius / Math.sin(Math.min(vf, hf) / 2) * 1.08;
  }
  function updateCamera(dt, snap) {
    const k = snap ? 1 : 1 - Math.exp(-dt * 4);
    camTarget.lerp(camGoal, k);
    camDist += (camDistGoal - camDist) * k;
    if (autoSpin) view.userYaw += dt * 14;
    view.yaw += (view.yawGoal - view.yaw) * Math.min(1, dt * 1.5);
    view.pitch += (view.pitchGoal - view.pitch) * Math.min(1, dt * 1.5);
    const yaw = (view.yaw + view.userYaw) * Math.PI / 180;
    const pitch = Math.max(-85, Math.min(85, view.pitch + view.userPitch)) * Math.PI / 180;
    const d = camDist * view.zoom;
    camera.position.set(
      camTarget.x + d * Math.cos(pitch) * Math.sin(yaw),
      camTarget.y + d * Math.sin(pitch),
      camTarget.z + d * Math.cos(pitch) * Math.cos(yaw));
    camera.lookAt(camTarget);
    sun.position.copy(camera.position).add(new T.Vector3(-2, 3, 0));
  }

  // ---------- 再生 ----------
  let stepIdx = 0;       // 0 = はじめ、1..N = 手順
  let timeline = [];     // [{type, phase, dur}]
  let tlIdx = 0, tlTime = 0, playing = false, curPhase = null;
  const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  function buildTimeline(step) {
    const tl = [];
    step.phases.forEach((ph, i) => {
      if (ph.guides.length) tl.push({ type: 'guide', phase: ph, dur: 0.8 });
      tl.push({ type: 'anim', phase: ph, dur: ph.duration });
      if (i < step.phases.length - 1) tl.push({ type: 'pause', phase: ph, dur: 0.3 });
    });
    return tl;
  }
  function goStep(i) {
    frozen = false;
    stepIdx = Math.max(0, Math.min(N, i));
    autoSpin = false;
    const v = (stepIdx > 0 && WORK.steps[stepIdx - 1].view) || { yaw: -16, pitch: 14 };
    view.yawGoal = v.yaw; view.pitchGoal = v.pitch;
    done.classList.remove('show');
    if (stepIdx === 0) {
      timeline = []; playing = false; curPhase = WORK.step0;
      guideGroup.clear();
      aimAt(curPhase);
    } else {
      timeline = buildTimeline(WORK.steps[stepIdx - 1]);
      tlIdx = 0; tlTime = 0; playing = true;
      enterItem();
    }
    updateTexts();
  }
  function enterItem() {
    const it = timeline[tlIdx];
    curPhase = it.phase;
    if (it.type === 'guide' || (it.type === 'anim' && (tlIdx === 0 || timeline[tlIdx - 1].phase !== it.phase))) {
      buildGuides(it.phase, Math.max(0.8, phaseBounds(it.phase).radius));
    }
    aimAt(it.phase);
    pill.textContent = it.type === 'anim' && it.phase.label ? it.phase.label : '';
    pill.classList.toggle('show', !!pill.textContent);
    legend.classList.toggle('show', timeline.some(x => x.phase.guides.length));
  }
  function updateTexts() {
    document.body.classList.toggle('start', stepIdx === 0);
    if (stepIdx === 0) {
      capNum.textContent = '★';
      capText.textContent = START.text;
      capNote.textContent = START.note;
      legend.classList.remove('show');
      pill.classList.remove('show');
    } else {
      const s = WORK.steps[stepIdx - 1];
      capNum.textContent = stepIdx;
      capText.textContent = s.text;
      capNote.textContent = s.note || '';
    }
    capNote.style.display = capNote.textContent ? '' : 'none';
    [...dots.children].forEach((d, i) => d.classList.toggle('on', i <= stepIdx));
    btnNext.querySelector('.lbl').textContent = stepIdx === 0 ? 'はじめる' : stepIdx === N ? 'さいしょから' : 'つぎへ';
    btnReplay.disabled = stepIdx === 0;
  }

  let last = performance.now();
  let frozen = false;
  function frame(now) {
    requestAnimationFrame(frame);
    if (!WORK) { last = now; return; } // 選ぶ画面の間は3Dを止めて、電池を節約する
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    let t = 1;
    if (playing) {
      if (!frozen) tlTime += dt;
      while (playing && tlTime >= timeline[tlIdx].dur) {
        tlTime -= timeline[tlIdx].dur;
        if (tlIdx < timeline.length - 1) { tlIdx++; enterItem(); }
        else { playing = false; tlTime = 0; onStepEnd(); }
      }
    }
    if (playing) {
      const it = timeline[tlIdx];
      const u = tlTime / it.dur;
      if (it.type === 'guide') { t = 0; setGuideOpacity(Math.min(1, u * 3)); }
      else if (it.type === 'anim') { t = ease(u); setGuideOpacity(it.phase.guides.length ? Math.max(0, 1 - u * 1.6) : 0); }
      else { t = 1; setGuideOpacity(0); }
    } else {
      setGuideOpacity(0);
    }
    drawPhase(curPhase, t);
    drawMarks(curPhase, t);
    drawThickness(curPhase, t);
    updateCamera(dt, false);
    renderer.render(scene, camera);
  }
  function onStepEnd() {
    pill.classList.remove('show');
    if (stepIdx === N) {
      done.classList.add('show');
      autoSpin = WORK.spin;
    }
  }

  // ---------- ボタン ----------
  btnNext.addEventListener('click', () => goStep(stepIdx === N ? 0 : stepIdx + 1));
  btnPrev.addEventListener('click', () => stepIdx === 0 ? goHome() : goStep(stepIdx - 1));
  btnReplay.addEventListener('click', () => goStep(stepIdx));
  btnView.addEventListener('click', () => { view.userYaw = 0; view.userPitch = 0; view.zoom = 1; autoSpin = false; });
  window.addEventListener('keydown', e => {
    if (!WORK) return; // 選ぶ画面では、ふつうのボタン操作にまかせる
    if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); btnNext.click(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); btnPrev.click(); }
    else if (e.key === ' ' || e.key === 'r') { e.preventDefault(); if (!btnReplay.disabled) btnReplay.click(); }
  });

  // ---------- 指でまわす・2本指で大きさを変える ----------
  const ptrs = new Map();
  let pinch0 = 0, zoom0 = 1;
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId);
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    autoSpin = false;
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = view.zoom;
    }
  });
  cv.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 1) {
      view.userYaw -= dx * 0.45;
      view.userPitch = Math.max(-85 - view.pitch, Math.min(85 - view.pitch, view.userPitch + dy * 0.45));
    } else if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch0 > 0) view.zoom = Math.max(0.4, Math.min(2.5, zoom0 * pinch0 / d));
    }
  });
  const up = e => { ptrs.delete(e.pointerId); pinch0 = 0; };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); view.zoom = Math.max(0.4, Math.min(2.5, view.zoom * Math.exp(e.deltaY * 0.001))); }, { passive: false });

  // ---------- 大きさ合わせ ----------
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (curPhase) aimAt(curPhase);
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // ---------- 作品を選ぶ画面 ----------
  const LEVEL = { 1: 'かんたん', 2: 'ふつう', 3: 'むずかしい' };
  const grid = $('works');
  WORKS.forEach(w => {
    const b = document.createElement('button');
    b.className = 'card';
    const img = document.createElement('img'), name = document.createElement('span'), lv = document.createElement('span');
    img.src = THUMBS[w.id] || ''; img.alt = '';
    name.className = 'name'; name.textContent = w.name;
    lv.className = 'lv lv' + w.level; lv.textContent = LEVEL[w.level];
    b.append(img, name, lv);
    b.addEventListener('click', () => { location.hash = w.id; });
    grid.appendChild(b);
  });
  // どの作品を開いているかを URL の # で表す（スマホの「戻る」で選ぶ画面に戻れる）
  function goHome() {
    if (location.hash) location.hash = ''; else route();
  }
  function route() {
    const w = WORKS.find(x => '#' + x.id === location.hash);
    document.body.classList.toggle('home', !w);
    home.hidden = !!w;
    if (!w) { WORK = null; playing = false; curPhase = null; return; }
    WORK = load(w);
    N = WORK.steps.length;
    dots.replaceChildren(...Array.from({ length: N + 1 }, () => document.createElement('span')));
    frontMesh.material.color.setHex(w.paper.front);
    backMesh.material.color.setHex(w.paper.back);
    hemMesh.material.color.setHex(w.paper.back);
    stepIdx = 0; curPhase = null; // 前の作品の手順を持ちこさない
    btnView.click();
    view.yaw = -16; view.pitch = 14;
    resize();
    goStep(0);
    resize();
    updateCamera(0, true);
  }
  btnHome.addEventListener('click', goHome);
  window.addEventListener('hashchange', route);
  route();
  requestAnimationFrame(frame);

  // テスト用（画面には関係なし）
  window.__origami = {
    show: () => { goStep(N); onStepEnd(); autoSpin = false; tlIdx = timeline.length - 1; enterItem(); playing = false; view.yaw = view.yawGoal; view.pitch = view.pitchGoal; resize(); updateCamera(0, true); },
    pause: () => { frozen = true; }, goStep, finish: () => { if (!timeline.length) return; tlIdx = timeline.length - 1; enterItem(); tlTime = 1e9; }, seek: (i, t) => { tlIdx = i; tlTime = t; enterItem(); }, get timeline() { return timeline; } };
})();
