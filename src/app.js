// ===== 画面と操作 =====
(function () {
  'use strict';
  const T = THREE;
  const ORI = buildOrigami(T);

  // ---------- 作品のデータ（新しい作品を足すときは ここに追加） ----------
  const WORK = {
    name: 'つる',
    paper: { front: 0xfffdf7, back: 0xe9435a }, // 表（しろ）と うら（いろ）
    start: { text: 'おりがみを 1まい よういしてね', note: 'しろい めんを うえに おこう' },
    steps: ORI.steps,
    step0: ORI.step0,
    facePoints: ORI.facePoints,
  };

  // ---------- 画面の部品 ----------
  const $ = id => document.getElementById(id);
  const stage = $('stage');
  const capNum = $('capNum'), capText = $('capText'), capNote = $('capNote');
  const dots = $('dots'), pill = $('pill'), legend = $('legend'), done = $('done');
  const btnPrev = $('prev'), btnReplay = $('replay'), btnNext = $('next'), btnView = $('view');
  const N = WORK.steps.length;
  for (let i = 0; i <= N; i++) { const d = document.createElement('span'); dots.appendChild(d); }

  // ---------- Three.js ----------
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  stage.appendChild(renderer.domElement);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(35, 1, 0.8, 60);
  scene.add(new T.HemisphereLight(0xffffff, 0xd9c7b0, 0.75));
  const sun = new T.DirectionalLight(0xffffff, 0.55);
  scene.add(sun);

  const MAXF = 160, MAXV = 24;
  const triPos = new Float32Array(MAXF * MAXV * 3 * 3);
  const triNor = new Float32Array(MAXF * MAXV * 3 * 3);
  const paperGeo = new T.BufferGeometry();
  paperGeo.setAttribute('position', new T.BufferAttribute(triPos, 3).setUsage(T.DynamicDrawUsage));
  paperGeo.setAttribute('normal', new T.BufferAttribute(triNor, 3).setUsage(T.DynamicDrawUsage));
  const matOpts = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
  const frontMesh = new T.Mesh(paperGeo, new T.MeshLambertMaterial(Object.assign({ color: WORK.paper.front, side: T.FrontSide }, matOpts)));
  const backMesh = new T.Mesh(paperGeo, new T.MeshLambertMaterial(Object.assign({ color: WORK.paper.back, side: T.BackSide }, matOpts)));
  frontMesh.frustumCulled = backMesh.frustumCulled = false;
  scene.add(frontMesh, backMesh);
  const linePos = new Float32Array(MAXF * MAXV * 2 * 3);
  const lineGeo = new T.BufferGeometry();
  lineGeo.setAttribute('position', new T.BufferAttribute(linePos, 3).setUsage(T.DynamicDrawUsage));
  const lines = new T.LineSegments(lineGeo, new T.LineBasicMaterial({ color: 0x6b5a4a, transparent: true, opacity: 0.55 }));
  lines.frustumCulled = false;
  scene.add(lines);
  const guideGroup = new T.Group();
  scene.add(guideGroup);

  const tmpV = new T.Vector3(), tmpA = new T.Vector3(), tmpB = new T.Vector3(), tmpN = new T.Vector3();
  function drawPhase(ph, t) {
    let ti = 0, li = 0;
    for (const fr of ph.faces) {
      const pts = WORK.facePoints(fr, t);
      tmpN.copy(pts.normal);
      for (let k = 1; k < pts.length - 1; k++) {
        for (const p of [pts[0], pts[k], pts[k + 1]]) {
          triPos[ti] = p.x; triPos[ti + 1] = p.y; triPos[ti + 2] = p.z;
          triNor[ti] = tmpN.x; triNor[ti + 1] = tmpN.y; triNor[ti + 2] = tmpN.z;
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
  let tlIdx = 0, tlTime = 0, playing = false, curPhase = WORK.step0;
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
    const formed = stepIdx >= N - 1; // 羽を広げる手順からは、資料の図と同じ ななめ上から見る
    view.yawGoal = formed ? 50 : -16; view.pitchGoal = formed ? 25 : 14;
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
      capText.textContent = WORK.start.text;
      capNote.textContent = WORK.start.note;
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
    btnPrev.disabled = stepIdx === 0;
    btnNext.querySelector('.lbl').textContent = stepIdx === 0 ? 'はじめる' : stepIdx === N ? 'さいしょから' : 'つぎへ';
    btnReplay.disabled = stepIdx === 0;
  }

  let last = performance.now();
  let frozen = false;
  function frame(now) {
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
    updateCamera(dt, false);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  function onStepEnd() {
    pill.classList.remove('show');
    if (stepIdx === N) {
      done.classList.add('show');
      autoSpin = true;
    }
  }

  // ---------- ボタン ----------
  btnNext.addEventListener('click', () => goStep(stepIdx === N ? 0 : stepIdx + 1));
  btnPrev.addEventListener('click', () => goStep(stepIdx - 1));
  btnReplay.addEventListener('click', () => goStep(stepIdx));
  btnView.addEventListener('click', () => { view.userYaw = 0; view.userPitch = 0; view.zoom = 1; autoSpin = false; });
  window.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); btnNext.click(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); if (!btnPrev.disabled) btnPrev.click(); }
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
    aimAt(curPhase);
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  goStep(0);
  updateCamera(0, true);
  requestAnimationFrame(frame);

  // テスト用（画面には関係なし）
  window.__origami = { pause: () => { frozen = true; }, goStep, finish: () => { if (!timeline.length) return; tlIdx = timeline.length - 1; enterItem(); tlTime = 1e9; }, seek: (i, t) => { tlIdx = i; tlTime = t; enterItem(); }, get timeline() { return timeline; } };
})();
