// 3D-сцена, ввод мыши, шары, подсчёт очков. Публичное API: App.game.start(sc, lvl), restart(), isRunning().
(() => {
  const st = App.state;
  const $ = i => document.getElementById(i);
  const C = 25;                    // половина сечения коридора, м (коридор 50×50)
  const rand = (a, b) => a + Math.random() * (b - a);

  // ---------- сцена ----------
  // Контекст с desynchronized: меньше задержка вывода кадра в Chrome/Edge.
  const glCanvas = document.createElement('canvas');
  const AA = !(st.video && st.video.aa === false);   // MSAA задаётся при создании контекста — смена требует перезагрузки
  const glAttrs = { antialias: AA, alpha: false, powerPreference: 'high-performance', desynchronized: true };
  const glCtx = glCanvas.getContext('webgl2', glAttrs) || glCanvas.getContext('webgl', glAttrs);
  const renderer = glCtx ? new THREE.WebGLRenderer({ canvas: glCanvas, context: glCtx }) : new THREE.WebGLRenderer({ antialias: AA, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * ((st.video && st.video.scale) || 1));
  renderer.setSize(innerWidth, innerHeight);
  renderer.domElement.id = 'gl';
  document.body.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0d12);
  scene.fog = new THREE.Fog(0x0b0d12, 60, 220);
  const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.05, 400);
  camera.rotation.order = 'YXZ';
  let hemi = new THREE.HemisphereLight(0xc6d8ff, 0x1c2230, 1.0); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 0.7); sun.position.set(4, 8, 6); scene.add(sun);

  let viewShift = 0;                 // сдвиг картинки влево, когда справа открыта панель конструктора
  function applyView() {
    const a = innerWidth / innerHeight;
    camera.aspect = a;
    camera.fov = 2 * Math.atan(Math.tan(st.mouse.fov * Math.PI / 360) / a) * 180 / Math.PI;
    if (viewShift) camera.setViewOffset(innerWidth, innerHeight, viewShift / 2, 0, innerWidth, innerHeight); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  }
  addEventListener('resize', applyView);

  // ---------- арена ----------
  // Карты строятся из простых поверхностей; цвета берутся из темы (App.theme.arena()).
  // Сетка (настройки → Видео): 'tex' — текстура с мип-мапами и анизотропной фильтрацией (не рябит вдали),
  // 'lines' — тонкие линии, 'off' — без сетки. BX, BY — полуразмеры пространства, где могут летать шары.
  let arena = new THREE.Group(), arenaKey = '', arenaOpts = null, BX = C, BY = C;
  const video = () => Object.assign({ grid: 'tex', gridA: 0.7, aa: true, scale: 1, aniso: 8 }, st.video || {});
  function label(t, color) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = color; g.font = '600 34px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(t, 64, 32);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    sp.scale.set(3, 1.5, 1); return sp;
  }
  function lines(arr, color) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
    return new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color }));
  }
  const major = v => Math.abs(Math.round(v)) % 10 === 0;
  const mixHex = (a, b, t) => { const ca = new THREE.Color(a), cb = new THREE.Color(b); return '#' + ca.lerp(cb, t).getHexString(); };
  // Одна плитка сетки: 5 мелких клеток, жирная линия по краю. Мип-мапы усредняют линии вдали — ряби нет.
  let tileTex = null, tileKey = '';
  function gridTile(P) {
    const v = video(), key = P.wall + ':' + P.mi + ':' + P.ma + ':' + v.gridA;
    if (tileTex && tileKey === key) return tileTex;
    if (tileTex) tileTex.dispose();
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), wall = '#' + new THREE.Color(P.wall).getHexString();
    g.fillStyle = wall; g.fillRect(0, 0, S, S);
    g.fillStyle = mixHex(P.wall, P.mi, Math.min(1, v.gridA * 1.4));
    for (let i = 1; i < 5; i++) { const x = Math.round(i * S / 5); g.fillRect(x - 2, 0, 4, S); g.fillRect(0, x - 2, S, 4); }
    g.fillStyle = mixHex(P.wall, P.ma, v.gridA);
    g.fillRect(0, 0, 4, S); g.fillRect(S - 4, 0, 4, S); g.fillRect(0, 0, S, 4); g.fillRect(0, S - 4, S, 4);
    tileTex = new THREE.CanvasTexture(c); tileKey = key;
    tileTex.wrapS = tileTex.wrapT = THREE.RepeatWrapping;
    tileTex.anisotropy = Math.max(1, Math.min(v.aniso, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1));
    return tileTex;
  }
  // Поверхность: при сетке-текстуре — свой клон плитки с повтором rw×rh и сдвигом, чтобы линии шли через каждые tile м от нуля.
  function surf(geo, P, wm, rw, rh, u0, v0, tile) {
    if (video().grid !== 'tex') return new THREE.Mesh(geo, wm);
    const t = gridTile(P).clone(); t.needsUpdate = true;
    t.repeat.set(rw / tile, rh / tile); t.offset.set(-u0 / tile, -v0 / tile);
    return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, map: t, roughness: 1, side: THREE.DoubleSide }));
  }
  const useLines = () => video().grid === 'lines';
  // Прямоугольный коридор/зал: hx, hy — полуразмеры сечения.
  function boxArena(P, wm, hx, hy, len) {
    const L = len + 2, zc = -len / 2 + 1, e = 0.02;
    const add = (w, h, p, r, u0, v0) => { const m = surf(new THREE.PlaneGeometry(w, h), P, wm, w, h, u0, v0, 10); m.position.set(...p); m.rotation.set(...r); arena.add(m); };
    add(2 * hx, L, [0, -hy, zc], [-Math.PI / 2, 0, 0], -hx, 2);
    add(2 * hx, L, [0, hy, zc], [Math.PI / 2, 0, 0], -hx, -len);
    add(L, 2 * hy, [-hx, 0, zc], [0, Math.PI / 2, 0], 2, -hy);
    add(L, 2 * hy, [hx, 0, zc], [0, -Math.PI / 2, 0], -len, -hy);
    add(2 * hx, 2 * hy, [0, 0, -len], [0, 0, 0], -hx, -hy);
    const fr = new THREE.Mesh(new THREE.PlaneGeometry(2 * hx, 2 * hy), wm); fr.position.set(0, 0, 2); arena.add(fr);
    if (useLines()) {
      const mi = [], ma = [];
      for (let a = 0; a <= hx + 1e-6; a += 2) for (const x of a ? [a, -a] : [0]) {
        const t = major(x) ? ma : mi;
        t.push(x, -hy + e, 2, x, -hy + e, -len, x, hy - e, 2, x, hy - e, -len, x, -hy, -len + e, x, hy, -len + e);
      }
      for (let a = 0; a <= hy + 1e-6; a += 2) for (const y of a ? [a, -a] : [0]) {
        const t = major(y) ? ma : mi;
        t.push(-hx + e, y, 2, -hx + e, y, -len, hx - e, y, 2, hx - e, y, -len, -hx, y, -len + e, hx, y, -len + e);
      }
      for (let z = 0; z >= -len; z -= 2) {
        const t = z % 10 === 0 ? ma : mi, cx = hx - e, cy = hy - e;
        t.push(-cx, -cy, z, cx, -cy, z, cx, -cy, z, cx, cy, z, cx, cy, z, -cx, cy, z, -cx, cy, z, -cx, -cy, z);
      }
      arena.add(lines(mi, P.mi), lines(ma, P.ma));
    }
    for (let z = 10; z < len; z += 10) { const s = label(z + ' м', P.lbl); s.position.set(-hx + 2.5, -hy + 1.2, -z); arena.add(s); }
    BX = hx; BY = hy;
  }
  function tunnelArena(P, wm, len) {
    const Rt = 25, N = 48, circ = Math.round(2 * Math.PI * Rt / 10) * 10;
    const cyl = surf(new THREE.CylinderGeometry(Rt, Rt, len + 2, N, 1, true), P, wm, circ, len + 2, 0, 0, 10);
    cyl.rotation.set(Math.PI / 2, 0, 0); cyl.position.set(0, 0, -len / 2 + 1); arena.add(cyl);
    const back = surf(new THREE.CircleGeometry(Rt, N), P, wm, 2 * Rt, 2 * Rt, -Rt, -Rt, 10); back.position.set(0, 0, -len); arena.add(back);
    if (useLines()) {
      const r = Rt - 0.03, mi = [], ma = [];
      for (let z = 0; z >= -len; z -= 2) {
        const t = z % 10 === 0 ? ma : mi;
        for (let i = 0; i < N; i++) { const a = i / N * 2 * Math.PI, b = (i + 1) / N * 2 * Math.PI; t.push(r * Math.cos(a), r * Math.sin(a), z, r * Math.cos(b), r * Math.sin(b), z); }
      }
      for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * Math.PI; (i % 6 === 0 ? ma : mi).push(r * Math.cos(a), r * Math.sin(a), 2, r * Math.cos(a), r * Math.sin(a), -len); }
      arena.add(lines(mi, P.mi), lines(ma, P.ma));
    }
    for (let z = 10; z < len; z += 10) { const s = label(z + ' м', P.lbl); s.position.set(0, -Rt + 1.6, -z); arena.add(s); }
    BX = BY = Rt * 0.7;
  }
  // Пол (и, если back, дальняя стена) без боковых стен. cell — мелкая клетка пола, м.
  function floorArena(P, wm, len, back, FL, W, cell) {
    const FLen = len + 40, tile = cell * 5;
    const fl = surf(new THREE.PlaneGeometry(2 * W, FLen), P, wm, 2 * W, FLen, -W, 30, tile);
    fl.rotation.set(-Math.PI / 2, 0, 0); fl.position.set(0, -FL, -len / 2 + 10); arena.add(fl);
    const top = back ? 60 : 0;
    if (back) { const wall = surf(new THREE.PlaneGeometry(2 * W, FL + top), P, wm, 2 * W, FL + top, -W, -FL, 10); wall.position.set(0, (top - FL) / 2, -len); arena.add(wall); }
    if (useLines()) {
      const mi = [], ma = [], e = 0.03;
      for (let x = -W; x <= W + 1e-6; x += cell) (x % tile === 0 ? ma : mi).push(x, -FL + e, 20, x, -FL + e, -len);
      for (let z = 20; z >= -len; z -= cell) (z % tile === 0 ? ma : mi).push(-W, -FL + e, z, W, -FL + e, z);
      if (back) {
        for (let x = -W; x <= W + 1e-6; x += 2) (major(x) ? ma : mi).push(x, -FL, -len + e, x, top, -len + e);
        for (let y = -FL; y <= top + 1e-6; y += 2) (major(y + FL) ? ma : mi).push(-W, y, -len + e, W, y, -len + e);
      }
      arena.add(lines(mi, P.mi), lines(ma, P.ma));
    }
    for (let z = 10; z < Math.min(len, 160); z += 10) { const s = label(z + ' м', P.lbl); s.position.set(-6, -FL + 1.2, -z); arena.add(s); }
    BX = W * 0.8; BY = FL - 0.5;
  }
  function voidArena(P) {
    const n = 1800, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, t = Math.random() * 2 * Math.PI, r = 320 * Math.sqrt(1 - u * u);
      a[3 * i] = r * Math.cos(t); a[3 * i + 1] = 320 * u; a[3 * i + 2] = r * Math.sin(t);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
    arena.add(new THREE.Points(g, new THREE.PointsMaterial({ color: P.ma, size: 2, sizeAttenuation: false })));
    BX = BY = 200;
  }
  // o = { map, len, hw, hh, frame: { d, w, h } | null }
  function buildArena(o) {
    const P = App.theme.arena(), v = video(), key = JSON.stringify(o) + App.theme.resolved() + v.grid + v.gridA + v.aniso;
    if (key === arenaKey) return;
    arenaKey = key; arenaOpts = o;
    scene.background = new THREE.Color(P.bg);
    const far = o.map === 'field' || o.map === 'void' ? 380 : Math.max(220, o.len * 2.2);
    scene.fog = new THREE.Fog(P.bg, o.map === 'void' ? 300 : 60, far);
    camera.far = Math.max(400, far + 50); camera.updateProjectionMatrix();
    scene.remove(hemi); hemi = new THREE.HemisphereLight(P.sky, P.gnd, 1.0); scene.add(hemi);
    scene.remove(arena);
    arena.traverse(x => {
      if (x.geometry) x.geometry.dispose();
      if (x.material) { if (x.material.map && x.material.map !== tileTex) x.material.map.dispose(); x.material.dispose(); }
    });
    arena = new THREE.Group();
    const wm = new THREE.MeshStandardMaterial({ color: P.wall, roughness: 1, side: THREE.DoubleSide });
    const m = o.map || 'corridor';
    if (m === 'tunnel') tunnelArena(P, wm, o.len);
    else if (m === 'wall') floorArena(P, wm, o.len, true, 10, 100, 4);
    else if (m === 'field') floorArena(P, wm, 600, false, 16, 300, 5);
    else if (m === 'void') voidArena(P);
    else boxArena(P, wm, o.hw || C, o.hh || C, o.len);
    if (o.frame) {
      const f = o.frame, p = [[-f.w, -f.h], [f.w, -f.h], [f.w, f.h], [-f.w, f.h], [-f.w, -f.h]].map(([x, y]) => new THREE.Vector3(x, y, -f.d));
      arena.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(p), new THREE.LineBasicMaterial({ color: P.frame, transparent: true, opacity: 0.6 })));
    }
    scene.add(arena);
  }
  App.theme.onChange(() => { if (arenaOpts) { arenaKey = ''; buildArena(arenaOpts); } });
  function applyVideo() {
    const v = video();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * v.scale);
    renderer.setSize(innerWidth, innerHeight);
    if (arenaOpts) buildArena(arenaOpts);
  }

  // Подсветка зоны в конструкторе: полупрозрачная красная стенка там, где шары появляются и двигаются,
  // точки — узлы сетки появления, пунктир — самая дальняя дистанция при отдалении.
  const zoneViz = new THREE.Group(); zoneViz.visible = false; scene.add(zoneViz);
  function buildZoneViz(nodes) {
    zoneViz.children.slice().forEach(c => { zoneViz.remove(c); c.geometry.dispose(); c.material.dispose(); });
    const p = R.p, z = zoneLim(R.D), col = 0xff3b4d;
    if (curved()) {
      const rr = R.D + p.rad + 0.05, A = Math.min(360, p.arcW) * DEG;
      const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const geo = p.zoneShape === 'cyl'
        ? new THREE.CylinderGeometry(rr, rr, p.cylH, 64, 1, true, Math.PI - A / 2, A)
        : new THREE.SphereGeometry(rr, 64, 32, -Math.PI / 2 - A / 2, A, Math.PI / 2 - Math.min(170, p.arcH) * DEG / 2, Math.min(170, p.arcH) * DEG);
      zoneViz.add(new THREE.Mesh(geo, mat));
      if (nodes && nodes.length) {
        const a = new Float32Array(nodes.length * 3), tmp = { u: 0, v: 0, dg: R.D - 0.03, dOff: 0 };
        nodes.forEach((n, i) => { tmp.u = n.x; tmp.v = n.y; cuWorld(tmp); a[3 * i] = tmp.x; a[3 * i + 1] = tmp.y; a[3 * i + 2] = tmp.z; });
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
        zoneViz.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 5, sizeAttenuation: false, transparent: true, opacity: 0.8, fog: false })));
      }
      return;
    }
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(2 * z.x, 2 * z.y), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    plane.position.set(0, 0, -R.D - p.rad - 0.05); zoneViz.add(plane);
    const rect = (w, h, d, op) => new THREE.Line(new THREE.BufferGeometry().setFromPoints([[-w, -h], [w, -h], [w, h], [-w, h], [-w, -h]].map(([x, y]) => new THREE.Vector3(x, y, -d))), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: op, fog: false }));
    zoneViz.add(rect(z.x, z.y, R.D + p.rad + 0.04, 0.9));
    if (p.progDist && p.distStep > 0) { const d2 = Math.min(p.distMax, cuDmax()), z2 = zoneLim(d2); zoneViz.add(rect(z2.x, z2.y, d2, 0.4)); }
    if (nodes && nodes.length) {
      const a = new Float32Array(nodes.length * 3);
      nodes.forEach((n, i) => { a[3 * i] = n.x; a[3 * i + 1] = n.y; a[3 * i + 2] = -R.D - p.rad - 0.03; });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3));
      zoneViz.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 5, sizeAttenuation: false, transparent: true, opacity: 0.8, fog: false })));
    }
  }

  // ---------- шары ----------
  // Цвета из настроек (App.theme.color). COL — основной цвет, EMI — свечение (тот же цвет ×0,3), HEX — для вспышек.
  const COL = {}, EMI = {}, HEX = {};
  // Круглая стенка в центре зоны (свой сценарий с галочкой «Круглая стенка»): непрозрачный диск перед целями.
  const coverMesh = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshStandardMaterial({ color: 0x3a4256, roughness: 0.8, metalness: 0 }));
  coverMesh.visible = false; scene.add(coverMesh);
  function applyColors() {
    for (const d of App.BALL_COLORS) {
      const c = new THREE.Color(App.theme.color(d.k));
      COL[d.k] = c; EMI[d.k] = c.clone().multiplyScalar(0.3); HEX[d.k] = c.getHex();
    }
    coverMesh.material.color.copy(COL.cover);
  }
  applyColors();
  const tmpC = new THREE.Color(), tmpE = new THREE.Color();
  function makeBall() {
    const mat = new THREE.MeshStandardMaterial({ color: 0xff4d6d, emissive: 0x5a0f1f, roughness: 0.35, metalness: 0.1 });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), mat);
    const bar = new THREE.Group();
    const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.13), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }));
    const fg = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.13), new THREE.MeshBasicMaterial({ color: 0x2ee6d6, transparent: true, opacity: 1, depthWrite: false }));
    // Оба слоя прозрачные и рисуются строго по порядку: иначе фон (прозрачный проход идёт после непрозрачного)
    // ложился поверх заливки и полоска HP выглядела просто чёрной.
    bg.renderOrder = 20; fg.renderOrder = 21; fg.position.z = 0.002; bar.add(bg, fg);
    const shMat = new THREE.MeshStandardMaterial({ color: 0x4aa8ff, emissive: 0x1d5fbf, transparent: true, opacity: 0.4, roughness: 0.2, metalness: 0.1, depthWrite: false });
    const shield = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), shMat);
    scene.add(mesh, bar, shield);
    return { mesh, mat, bar, fg, shield, shMat, st: 'inert', sh: 1, win: 0, x: 0, y: 0, z: -15, hx: 1, hy: 0, dx: 1, dy: 0, hp: 1, age: 0, since: 9 };
  }
  const balls = [0, 1, 2, 3, 4, 5].map(makeBall);
  // Вспышки берутся из пула: никаких новых объектов во время забега (меньше сборки мусора и фризов).
  const flashGeo = new THREE.SphereGeometry(1, 20, 14);
  const flashes = [0, 1, 2, 3, 4, 5, 6, 7].map(() => {
    const m = new THREE.Mesh(flashGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    m.visible = false; scene.add(m); return { m, t: 9 };
  });
  function flash(b, col) {
    const f = flashes.reduce((a, x) => (x.t > a.t ? x : a));
    f.t = 0; f.m.visible = true; f.m.material.color.setHex(col);
    f.m.position.set(b.x, b.y, b.z); f.m.scale.setScalar(b.r || R.p.rad); f.r = b.r || R.p.rad;
  }

  // ---------- состояние забега ----------
  const R = { sc: App.SCENARIOS[0], lvl: 'normal', p: App.scenParams(App.SCENARIOS[0], 'normal'), phase: 'idle',
    runT: 0, onT: 0, cd: 0, kills: 0, lost: 0, D: 10, maxD: 10 };
  const corridor = () => R.sc.kind === 'corridor';
  const shieldMode = () => R.sc.kind === 'shield';
  const learnMode = () => App.isLearn(R.sc, R.p);
  const pickMode = () => R.sc.kind === 'pick';
  const scatterMode = () => R.sc.kind === 'scatter';
  const breakMode = () => R.sc.kind === 'breakaway';
  const customMode = () => R.sc.kind === 'custom';
  const planeMode = () => scatterMode() || breakMode() || pickMode();   // цели на стене на глубине dist
  const clickMode = () => R.sc.kind === 'click' || learnMode();
  // Разбор фликов: Bardoz Learning или свой сценарий с галочкой «Разбор фликов» (тап-цели на плоской зоне).
  const learnOn = () => learnMode() || (customMode() && !!R.p.learn && App.CREATOR.canLearn(R.p));
  const LD = () => learnMode() ? R.p.dist : R.D;           // глубина, на которой лежат цели
  const multi = () => corridor() || shieldMode();      // два движущихся шара в коридоре
  const pat = () => R.p.pattern || R.sc.pattern;
  const SHR = 1.35;                 // радиус щита относительно ядра
  const active = () => multi() ? balls.slice(0, 2) : clickMode() ? balls.slice(0, R.p.count) : customMode() ? balls.slice(0, R.p.count).filter(b => b.live)
    : scatterMode() || pickMode() ? balls.slice(0, 3).filter(b => b.live) : breakMode() ? balls.slice(0, 2).filter(b => b.live) : [balls[0]];
  const posOf = b => ({ x: b.x, y: b.y, z: b.z });
  // Зона движения задаётся в градусах (ширина × высота), поэтому на любой дистанции она одинаковая для глаза и руки.
  const DEG = Math.PI / 180;
  function zoneLim(depth) {
    const w = (R.p.zoneW || 50) / 2 * DEG, h = (R.p.zoneH || 20) / 2 * DEG, m = R.p.rad + 0.3;
    return { x: Math.min(BX - m, depth * Math.tan(w)), y: Math.min(BY - m, depth * Math.tan(h)) };
  }
  let yaw = 0, pitch = 0, prevQ = null, qd = { x: 0, y: 0 };
  const fwd = new THREE.Vector3(), upV = new THREE.Vector3();
  const qNow = { x: 0, y: 0 };
  let hfColor = null;
  const CX = { dt: 0, p: null, hit: false, P: { x: 0, y: 0, valid: false }, vc: { x: 0, y: 0 } };
  // Текст HUD пишется в DOM только когда изменился — иначе браузер пересчитывает вёрстку каждый кадр.
  const hudEl = {}, hudTxt = {};
  const setT = (id, t) => { if (hudTxt[id] !== t) { hudTxt[id] = t; (hudEl[id] || (hudEl[id] = $(id))).textContent = t; } };

  // radOf(b) — радиус попадания для шара (по умолчанию ядро).
  function hitBall(list, radOf) {
    camera.getWorldDirection(fwd);
    let best = null, bd = 1e9;
    for (const b of list) {
      const r = radOf ? radOf(b) : (b.r || R.p.rad);
      if (!r) continue;
      const L = Math.hypot(b.x, b.y, b.z), c = (fwd.x * b.x + fwd.y * b.y + fwd.z * b.z) / L;
      if (c >= Math.cos(Math.asin(Math.min(1, r / L))) && L < bd) { bd = L; best = b; }
    }
    return best;
  }
  const angle = (a, b) => Math.acos(Math.min(1, (a.x * b.x + a.y * b.y + a.z * b.z) / (Math.hypot(a.x, a.y, a.z) * Math.hypot(b.x, b.y, b.z))));
  function spawn(b) {
    const others = active().filter(x => x !== b && x.live);
    let limX, limY, minAng;
    if (clickMode()) {
      b.z = -R.p.dist; limX = R.p.dist * R.p.spreadX; limY = R.p.dist * R.p.spreadY; minAng = 5 * R.p.rad / R.p.dist;
      fwd.set(0, 0, 0); camera.getWorldDirection(fwd);
    } else { b.z = -R.D; const z = zoneLim(R.D); limX = z.x * 0.8; limY = z.y * 0.8; minAng = customMode() ? Math.max(0.05, 3 * R.p.rad / R.D) : 0.12; }
    const aim = { x: fwd.x, y: fwd.y, z: fwd.z };
    for (let i = 0; i < 30; i++) {
      b.x = rand(-limX, limX); b.y = rand(-limY, limY);
      const farFromOthers = others.every(o => angle(b, o) > minAng);
      const notUnderAim = !(clickMode() || customMode()) || angle(b, aim) > minAng;   // не спавнить прямо под прицелом
      if (farFromOthers && notUnderAim) break;
    }
    b.hp = 1; b.age = 0; b.since = 9; b.live = true;
    App.PAT.init(b, b.pat || pat());
  }
  function kill(b) { App.sfx.kill(); R.kills++; flash(b, HEX.hit); R.D = Math.min(R.p.maxD, R.D + R.p.step); R.maxD = Math.max(R.maxD, R.D); spawn(b); App.sfx.spawn(posOf(b)); }
  function lose(b) { App.sfx.late(); R.lost++; flash(b, HEX.late); R.D = Math.max(R.p.startD, R.D - R.p.step); spawn(b); App.sfx.spawn(posOf(b)); }

  // ---------- Bardoz Learning: запись и разбор флика ----------
  const MAXS = 4096, CONE = 8 * Math.PI / 180;
  const LR = { buf: new Float32Array(MAXS * 4), n: 0, S: { x: 0, y: 0 }, A: { x: 0, y: 0 }, tgt: null, locked: false, t0: 0, v: 0,
    opts: {}, agg: null, msg: '', ref: 150, q: 1, color: '' };
  // Трейс: две линии (текущий флик и прошлый) с цветом по скорости, буферы выделены заранее.
  function makeTrace(op) {
    const g = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(new Float32Array(MAXS * 3), 3), col = new THREE.BufferAttribute(new Float32Array(MAXS * 3), 3);
    if (pos.setUsage) { pos.setUsage(THREE.DynamicDrawUsage); col.setUsage(THREE.DynamicDrawUsage); }
    g.setAttribute('position', pos); g.setAttribute('color', col); g.setDrawRange(0, 0);
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: op, depthTest: false }));
    l.frustumCulled = false; l.renderOrder = 10; l.visible = false; scene.add(l);
    return { l, g, pos, col, n: 0, show(v) { l.visible = v; }, alpha(a) { l.material.opacity = a; } };
  }
  let trCur = makeTrace(0.95), trPrev = makeTrace(0.35);
  // Коридор «двух касательных» от прошлой цели к новой: полупрозрачная полоса шириной с шар + две кромки.
  const bandFill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x2ee6d6, transparent: true, opacity: 0.08, depthTest: false, depthWrite: false }));
  const bandEdgeG = new THREE.BufferGeometry(); bandEdgeG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
  const bandEdge = new THREE.LineSegments(bandEdgeG, new THREE.LineBasicMaterial({ color: 0x2ee6d6, transparent: true, opacity: 0.55, depthTest: false }));
  bandFill.renderOrder = 9; bandEdge.renderOrder = 9; bandEdge.frustumCulled = false;
  bandFill.visible = false; bandEdge.visible = false; scene.add(bandFill, bandEdge);
  function showBand(A, B) {
    LR.inBand = null;
    const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy), r = R.p.rad, z = -LD();
    if (L < 1e-3 || !LR.opts.line) { bandFill.visible = bandEdge.visible = false; return; }
    bandFill.position.set((A.x + B.x) / 2, (A.y + B.y) / 2, z); bandFill.rotation.set(0, 0, Math.atan2(dy, dx)); bandFill.scale.set(L, 2 * r, 1);
    const nx = -dy / L * r, ny = dx / L * r, a = bandEdgeG.attributes.position.array;
    a.set([A.x + nx, A.y + ny, z, B.x + nx, B.y + ny, z, A.x - nx, A.y - ny, z, B.x - nx, B.y - ny, z]);
    bandEdgeG.attributes.position.needsUpdate = true;
    bandFill.visible = bandEdge.visible = true;
  }
  function learnStart(A, Sx, Sy) {
    LR.A = { x: A.x, y: A.y }; LR.S = { x: Sx, y: Sy }; LR.n = 0; LR.tgt = null; LR.locked = false; LR.t0 = R.runT; LR.v = 0;
    const t = trPrev; trPrev = trCur; trCur = t;            // завершённый флик остаётся бледным
    trPrev.alpha(0.35); trCur.alpha(0.95);
    trCur.n = 0; trCur.g.setDrawRange(0, 0);
    trCur.show(!!LR.opts.trace); trPrev.show(!!LR.opts.trace);
    bandFill.visible = bandEdge.visible = false;
  }
  function learnSample(x, y, dt) {
    if (LR.n >= MAXS) return;
    const i = LR.n, b = LR.buf;
    if (i > 0) {
      const v = Math.hypot(x - b[4 * i - 3], y - b[4 * i - 2]) / dt / LD() * 57.2958;   // °/с
      LR.v += (v - LR.v) * (1 - Math.exp(-dt / 0.012));
    }
    b[4 * i] = R.runT - LR.t0; b[4 * i + 1] = x; b[4 * i + 2] = y; b[4 * i + 3] = LR.v;
    LR.n++;
    if (LR.opts.trace && trCur.n < MAXS) {
      // Цвет по скорости относительно ВАШИХ обычных пиков: красный → жёлтый → зелёный → голубой → синий.
      const k = trCur.n, u = Math.min(1, LR.v / (0.85 * LR.ref));
      const pa = trCur.pos.array, ca = trCur.col.array;
      pa[k * 3] = x; pa[k * 3 + 1] = y; pa[k * 3 + 2] = -LD();
      hueRGB(u * 0.62, ca, k * 3);
      trCur.pos.updateRange.offset = k * 3; trCur.pos.updateRange.count = 3; trCur.pos.needsUpdate = true;
      trCur.col.updateRange.offset = k * 3; trCur.col.updateRange.count = 3; trCur.col.needsUpdate = true;
      trCur.n++; trCur.g.setDrawRange(0, trCur.n);
    }
    // коридор зелёный, пока прицел внутри, красный — когда вышел
    if (bandFill.visible && LR.tgt) {
      const B = LR.tgt, A = LR.A, dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1e-6;
      const sa = ((x - A.x) * dx + (y - A.y) * dy) / L, d = Math.abs((x - A.x) * dy - (y - A.y) * dx) / L;
      const inside = d <= R.p.rad || sa < 0 || sa > L;
      if (inside !== LR.inBand) {
        LR.inBand = inside;
        const c = inside ? 0x34d399 : 0xff4d6d;
        bandFill.material.color.setHex(c); bandEdge.material.color.setHex(c);
        bandFill.material.opacity = inside ? 0.08 : 0.16;
      }
    }
    // определение цели, пока не зафиксирована
    if (!LR.locked) {
      const Dx = x - LR.S.x, Dy = y - LR.S.y, dl = Math.hypot(Dx, Dy);
      if (dl > 0.6 * R.p.rad) {
        const others = active().filter(o => Math.hypot(o.x - LR.A.x, o.y - LR.A.y) > 1e-3);
        const t = App.FLICK.pick(LR.S, Dx, Dy, others, CONE, true);   // только шары в узком конусе ±8°
        if (t !== LR.tgt) { LR.tgt = t; if (t) showBand(LR.A, t); else bandFill.visible = bandEdge.visible = false; }
        // фиксируем поздно: у самого шара или после 60% пути — пока можно передумать
        if (t && (dl > 0.6 * Math.hypot(t.x - LR.S.x, t.y - LR.S.y) || Math.hypot(x - t.x, y - t.y) < 2 * R.p.rad)) LR.locked = true;
      }
    }
  }
  const pctS = v => Math.round(v) + '%';
  function hueRGB(h, out, o) {                 // HSV(h, 1, 1) → RGB
    const i = Math.floor(h * 6), f = h * 6 - i, q = 1 - f, t = f;
    const c = [[1, t, 0], [q, 1, 0], [0, 1, t], [0, q, 1], [t, 0, 1], [1, 0, q]][i % 6];
    out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2];
  }
  const tmpRGB = [0, 0, 0];
  function qColor(q) { hueRGB(Math.max(0, Math.min(1, (q - 0.3) / 0.6)) * 0.34, tmpRGB, 0); return (Math.round(tmpRGB[0] * 255) << 16) | (Math.round(tmpRGB[1] * 255) << 8) | Math.round(tmpRGB[2] * 255); }
  // Вердикт: надпись над целью и метка в точке остановки прицела (пул спрайтов, текстуры кэшируются).
  const vTex = {};
  function verdictTex(text, color) {
    const key = text + color;
    if (vTex[key]) return vTex[key];
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const g = c.getContext('2d');
    g.font = '800 56px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText(text, 256, 50); g.fillStyle = color; g.fillText(text, 256, 50);
    return (vTex[key] = new THREE.CanvasTexture(c));
  }
  const vSprites = [0, 1, 2].map(() => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false })); sp.visible = false; sp.renderOrder = 12; scene.add(sp); return { sp, t: 9 }; });
  const stopMark = new THREE.Mesh(new THREE.RingGeometry(0.6, 1, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false }));
  stopMark.visible = false; stopMark.renderOrder = 11; scene.add(stopMark); let stopT = 9;
  function showVerdict(v, B, m) {
    const s = vSprites.reduce((a, x) => (x.t > a.t ? x : a));
    s.sp.material.map = verdictTex(v.text, v.color); s.sp.material.needsUpdate = true;
    const h = LD() * 0.026;                        // ~1,5° высоты надписи на любой дистанции
    s.sp.scale.set(h * 512 / 96, h, 1); s.sp.position.set(B.x, B.y + R.p.rad + h * 0.9, -LD()); s.sp.visible = true; s.t = 0;
    if (m && LR.opts.ou) {
      stopMark.position.set(m.sx, m.sy, -LD()); stopMark.scale.setScalar(R.p.rad * 0.6);
      stopMark.material.color.set(v.color); stopMark.visible = true; stopT = 0;
    }
  }
  function fadeVerdicts(dt) {
    for (const s of vSprites) if (s.sp.visible) { s.t += dt; s.sp.material.opacity = 0.7 * Math.max(0, 1 - Math.max(0, s.t - 0.5) / 0.4); if (s.t > 0.9) s.sp.visible = false; }
    if (stopMark.visible) { stopT += dt; stopMark.material.opacity = Math.max(0, 1 - Math.max(0, stopT - 0.6) / 0.5); if (stopT > 1.1) stopMark.visible = false; }
  }
  function learnShot(hit) {
    let B = hit || LR.tgt;
    if (!B && LR.n > 2) {                       // промах без зафиксированной цели — берём ближайшую по направлению
      const i = LR.n - 1;
      B = App.FLICK.pick(LR.S, LR.buf[4 * i + 1] - LR.S.x, LR.buf[4 * i + 2] - LR.S.y, active().filter(o => Math.hypot(o.x - LR.A.x, o.y - LR.A.y) > 1e-3));
    }
    const m = B ? App.FLICK.evaluate(LR.buf, LR.n, LR.S, LR.A, { x: B.x, y: B.y }, R.p.rad, LR.opts) : null;
    const pts = hit ? Math.round(100 * (m ? m.q : 1)) : 0;
    const a = LR.agg;
    if (m) {
      a.n++; a.straight += m.straight; a.over += m.over ? 1 : 0; a.under += m.under ? 1 : 0; a.stop += Math.min(m.dStop, 5);
      a.imp += m.impulse; a.prec += m.precise; a.ms += m.flickMs; a.q += m.q;
      LR.ref += (Math.max(60, m.vmax) - LR.ref) * 0.3;     // шкала цвета трейса подстраивается под ваши флики
      const v = App.FLICK.verdict(m, LR.opts);
      LR.q = m.q; LR.color = hit ? v.color : '#ff4d6d';
      showVerdict(hit ? v : { text: 'ПРОМАХ', color: '#ff4d6d', key: 'miss' }, B, m);
      if (hit) App.sfx.coach(v.key);
      const bits = [hit ? `+${pts} ${v.text}` : 'промах'];
      if (LR.opts.line) bits.push(`прямая ${pctS(m.straight)}`);
      if (LR.opts.ou) bits.push(m.over ? 'ПЕРЕЛЁТ' : m.under ? 'НЕДОЛЁТ' : `стоп ${m.dStop.toFixed(1)}r`);
      if (LR.opts.profile === 'impulse') bits.push(`импульс ${pctS(m.impulse)}` + (m.prof.corrIn ? ` · добиваний ${m.prof.corrIn}` : '') + (m.prof.corrOut ? ` · дофликов в пути ${m.prof.corrOut}` : ''));
      if (LR.opts.profile === 'precise') bits.push(`precise ${pctS(m.precise)}` + (m.prof.corrIn + m.prof.corrOut ? ` · дофликов ${m.prof.corrIn + m.prof.corrOut}` : '') + ` · просадка ${Math.round(m.prof.maxDrop * 100)}%`);
      bits.push(`${Math.round(m.flickMs)} мс`);
      LR.msg = bits.join(' · ');
    } else { LR.msg = hit ? `+${pts}` : 'промах'; LR.q = hit ? 1 : 0; LR.color = hit ? '#34d399' : '#ff4d6d'; }
    return pts;
  }

  // ---------- Bardoz (клики по статичным шарам) ----------
  function clickShot() {
    const list = active(), h = hitBall(list);
    const aimX = qNow.x * R.p.dist, aimY = qNow.y * R.p.dist;
    if (learnMode()) {
      const prevCenter = h ? { x: h.x, y: h.y } : { x: aimX, y: aimY };
      if (h) { R.kills++; R.pts += learnShot(h); App.sfx.hit(); flash(h, qColor(LR.q)); spawn(h); App.sfx.spawn(posOf(h), 0.5); learnStart(prevCenter, aimX, aimY); return; }
      learnShot(null);
      camera.getWorldDirection(fwd);
      const aimV = { x: fwd.x, y: fwd.y, z: fwd.z };
      let nearB = list[0];
      for (const b of list) if (angle(b, aimV) < angle(nearB, aimV)) nearB = b;
      R.miss++; R.pts -= Math.round(R.p.penalty * 100); App.sfx.miss(); flash(nearB, HEX.miss); spawn(nearB); App.sfx.spawn(posOf(nearB), 0.5);
      learnStart(prevCenter, aimX, aimY);
      return;
    }
    if (h) { R.kills++; R.pts++; App.sfx.hit(); flash(h, HEX.hit); spawn(h); App.sfx.spawn(posOf(h), 0.5); return; }
    // промах: ломается ближайший к прицелу шар, очки снимаются
    camera.getWorldDirection(fwd);
    const aim = { x: fwd.x, y: fwd.y, z: fwd.z };
    let near = list[0];
    for (const b of list) if (angle(b, aim) < angle(near, aim)) near = b;
    R.miss++; R.pts -= R.p.penalty; App.sfx.miss(); flash(near, HEX.miss); spawn(near); App.sfx.spawn(posOf(near), 0.5);
  }

  function nearestToAim(list) {
    camera.getWorldDirection(fwd);
    const aim = { x: fwd.x, y: fwd.y, z: fwd.z };
    let near = list[0];
    for (const b of list) if (angle(b, aim) < angle(near, aim)) near = b;
    return near;
  }

  // ---------- Color Pick: цвет центрального шара говорит, какой из двух шаров бить; чем лучше, тем меньше времени ----------
  const pickWin = () => Math.max(R.p.winMin, R.p.window * Math.pow(R.p.winStep, R.k));
  const pkHex = c => c === 'a' ? HEX.pickA : HEX.pickB;
  function pkCenter() {
    R.pkCol = Math.random() < 0.5 ? 'a' : 'b';
    Object.assign(balls[0], { role: 'center', r: R.p.rad, x: 0, y: 0, z: -R.p.dist, live: true, spd: 0, pat: 'straight', hp: 1, col: R.pkCol });
    balls[1].live = balls[2].live = false;
  }
  function pkPair() {
    const z = zoneLim(R.p.dist), minA = 6 * DEG, sep = 8 * DEG, aimC = { x: 0, y: 0, z: -1 };
    const put = (b, other) => {
      for (let i = 0; i < 40; i++) {
        b.x = rand(-z.x, z.x); b.y = rand(-z.y, z.y);
        if (angle(b, aimC) > minA && (!other || angle(b, other) > sep)) break;
      }
    };
    const good = balls[1], bad = balls[2];   // balls[1] — нужного цвета, balls[2] — другого
    [good, bad].forEach(b => Object.assign(b, { role: 'pick', r: R.p.rad, z: -R.p.dist, live: true, spd: 0, pat: 'straight', age: 0 }));
    good.col = R.pkCol; bad.col = R.pkCol === 'a' ? 'b' : 'a';
    put(good, null); put(bad, good);
    R.win = pickWin(); balls[0].live = false;
    App.sfx.spawn(posOf(good), 0.8);
  }
  function pkDone(ok, why, b) {
    const good = balls[1];
    if (ok) { R.kills++; R.react += good.age; R.k++; R.minWin = Math.min(R.minWin, R.win); App.sfx.hit(); flash(good, pkHex(good.col)); }
    else {
      if (why === 'wrong') { R.bad++; App.sfx.miss(); flash(b, HEX.miss); }
      else if (why === 'miss') { R.miss++; App.sfx.miss(); flash(good, HEX.late); }
      else { R.late++; App.sfx.late(); flash(good, HEX.late); }
      R.k = Math.max(0, R.k - 1);
    }
    pkCenter();
  }
  function pickShot() {
    const c = balls[0];
    if (c.live) { if (hitBall([c]) === c) { flash(c, pkHex(c.col)); App.sfx.kill(); pkPair(); } else { R.cmiss++; App.sfx.miss(); } return; }
    const h = hitBall([balls[1], balls[2]]);
    if (h === balls[1]) pkDone(true); else if (h === balls[2]) pkDone(false, 'wrong', h); else pkDone(false, 'miss');
  }
  function pickTick(dt) {
    if (!balls[1].live) return;
    balls[1].age += dt; balls[2].age = balls[1].age;
    if (balls[1].age > R.win) pkDone(false, 'late');
  }

  // ---------- Scatter Track: большой шар трекаешь, из него вылупляются два маленьких — их тапаешь ----------
  // Scatter Shot (method: 'tap'): большой неподвижный шар сбивается тапом, маленькие появляются рядом и стоят на месте.
  function scBig(b) {
    const z = zoneLim(R.p.dist), still = R.p.method === 'tap';
    Object.assign(b, { role: 'big', r: R.p.rad, z: -R.p.dist, x: rand(-z.x, z.x) * 0.7, y: rand(-z.y, z.y) * 0.7, hp: 1, live: true, age: 0, spd: still ? 0 : R.p.speed, pat: still ? 'straight' : 'wander', free: false });
    App.PAT.init(b, b.pat);
  }
  function scSplit(big) {
    big.live = false; R.kills++; App.sfx.kill(); flash(big, HEX.hit);
    const a = Math.random() * Math.PI * 2;
    const still = !(R.p.smallSpeed > 0), z = zoneLim(R.p.dist);
    [balls[1], balls[2]].forEach((s, i) => {
      Object.assign(s, { role: 'small', r: R.p.smallRad, x: big.x, y: big.y, z: big.z, live: true, age: 0, hp: 1, spd: still ? 0 : R.p.smallSpeed, pat: still ? 'straight' : 'wander', free: false });
      App.PAT.init(s, s.pat);
      const ang = a + i * Math.PI; s.hx = Math.cos(ang); s.hy = Math.sin(ang); s.nth = ang;
      if (still) {                       // неподвижные маленькие встают рядом с местом большого, в разные стороны
        const d = (R.p.near || 2.5) * rand(0.75, 1.25);
        s.x = Math.max(-z.x, Math.min(z.x, big.x + Math.cos(ang) * d));
        s.y = Math.max(-z.y, Math.min(z.y, big.y + Math.sin(ang) * d));
      }
    });
  }
  function scCheck() { if (!balls[0].live && !balls[1].live && !balls[2].live) { scBig(balls[0]); App.sfx.spawn(posOf(balls[0])); } }
  function scatterShot() {
    const big = balls[0], sm = [balls[1], balls[2]].filter(b => b.live);
    if (R.p.method === 'tap' && big.live) {
      if (hitBall([big]) === big) scSplit(big); else { R.miss++; App.sfx.miss(); }
      return;
    }
    if (!sm.length) return;                            // пока трекаешь большой, клики не наказываются
    const h = hitBall(sm);
    if (h) { h.live = false; R.taps++; App.sfx.hit(); flash(h, HEX.hit); }
    else {
      R.miss++; App.sfx.miss();
      if (R.p.missBreak === '1' || R.p.missBreak === true) { const n = nearestToAim(sm); n.live = false; R.lost++; flash(n, HEX.miss); }
    }
    scCheck();
  }
  function scatterTick(dt, h) {
    const big = balls[0];
    if (big.live && h === big && R.p.method !== 'tap') { big.hp -= dt / R.p.ttk; if (big.hp <= 0) scSplit(big); }
    for (const s of [balls[1], balls[2]]) {
      if (!s.live) continue;
      s.age += dt;
      if (s.age > R.p.smallLife) { s.live = false; R.lost++; App.sfx.late(); flash(s, HEX.late); scCheck(); }
    }
  }

  // ---------- Breakaway: убил центр — где-то появляется шар и улетает по прямой ----------
  function bkCenter() {
    Object.assign(balls[0], { role: 'center', r: R.p.rad, x: 0, y: 0, z: -R.p.dist, live: true, spd: 0, pat: 'straight', hp: 1, free: false });
    balls[1].live = false;
  }
  function bkLaunch() {
    const f = balls[1], z = zoneLim(R.p.dist), k = R.k;
    const mult = R.p.adapt === 'speed' ? 1 + 0.12 * k : 1;                       // Speed: каждый успех +12% скорости
    const rm = R.p.adapt === 'precision' ? Math.max(0.15, Math.pow(0.88, k)) : 1; // Precision: каждый успех −12% размера
    Object.assign(f, { role: 'fly', r: R.p.rad * rm, spd: R.p.speed * mult, pat: 'straight', free: true, z: -R.p.dist, hp: 1, age: 0, live: true });
    // Позиция и направление подбираются так, чтобы за всё время жизни цель не долетела до стены.
    const wallX = BX - f.r - 0.3, wallY = BY - f.r - 0.3, travel = f.spd * R.p.life;
    let ok = false;
    for (let i = 0; i < 80 && !ok; i++) {
      f.x = rand(-z.x, z.x) * 0.6; f.y = rand(-z.y, z.y) * 0.6;
      if (Math.hypot(f.x, f.y) < R.p.dist * 0.1) continue;
      const a = Math.random() * Math.PI * 2; f.hx = Math.cos(a); f.hy = Math.sin(a);
      const ex = f.x + f.hx * travel, ey = f.y + f.hy * travel;
      ok = Math.abs(ex) < wallX && Math.abs(ey) < wallY;
    }
    if (!ok) { const l = Math.hypot(f.x, f.y) || 1; f.hx = -f.x / l; f.hy = -f.y / l; }   // запасной вариант: лететь к центру
    balls[0].live = false; App.sfx.spawn(posOf(f), 0.8);
  }
  function bkDone(ok, why) {
    const f = balls[1];
    if (ok) { R.kills++; R.k++; R.maxK = Math.max(R.maxK, R.k); App.sfx.hit(); flash(f, HEX.hit); }
    else {
      if (why === 'miss') { R.miss++; App.sfx.miss(); flash(f, HEX.miss); } else { R.late++; App.sfx.late(); flash(f, HEX.late); }
      R.k = Math.max(0, R.k - 1);
    }
    f.live = false; f.free = false; bkCenter();
  }
  function breakShot() {
    const c = balls[0], f = balls[1];
    if (c.live) { if (hitBall([c]) === c) { flash(c, HEX.hit); App.sfx.kill(); bkLaunch(); } else { R.cmiss++; App.sfx.miss(); } return; }
    if (f.live && R.p.method === 'tap') { if (hitBall([f]) === f) bkDone(true); else bkDone(false, 'miss'); }
  }
  function breakTick(dt, h) {
    const f = balls[1];
    if (!f.live) return;
    f.age += dt;
    if (R.p.method === 'track' && h === f) { f.hp -= dt / R.p.ttk; if (f.hp <= 0) { bkDone(true); return; } }
    if (f.age > R.p.life) bkDone(false, 'late');
  }

  // ---------- Свой сценарий (конструктор) ----------
  // У шара: hp (доля 0..1), щит sh (доля) и shOn, since/shSince — сколько секунд без урона (для регена),
  // win — сколько осталось окна на добивание после снятия щита, st — 'act' или 'inert' (режим «по одной»).
  const cuRad = b => b.st === 'inert' ? 0 : b.shOn ? b.r * SHR : b.r;
  // Круглая стенка в центре зоны (p.cover): стоит чуть ближе целей и закрывает всё за собой — сквозь неё не попасть.
  const coverOn = () => customMode() && !!R.p.cover && !curved();
  const coverDepth = () => Math.max(1, R.D - Math.max(1, 2.5 * R.p.rad));
  const coverAng = () => Math.atan(R.p.rad * R.p.coverK / R.D);
  function cuHit(list) {
    if (coverOn()) { camera.getWorldDirection(fwd); if (Math.acos(Math.max(-1, Math.min(1, -fwd.z))) < coverAng()) return null; }
    return hitBall(list, cuRad);
  }
  // Паттерн и скорость шара: под щитом — свои (галочка «Отдельный паттерн на щит»), без щита — основные.
  function cuSetPat(b, shOn) {
    const p = R.p, sh = p.shMoveOn && shOn, mv = sh ? p.shMove : p.move, v = sh ? p.shSpeed : p.speed;
    const pid = mv === 'static' ? 'straight' : mv, spd = mv === 'static' ? 0 : v * (b.sk || 1);
    const changed = b.pat !== pid;
    b.pat = pid; b.spd = spd;
    return changed;
  }
  const cuDmax = () => { const m = App.CREATOR.mapOf(R.p.map); return m.back ? Math.max(5, R.p.wallD - R.p.rad - 2) : 190; };
  // Узлы сетки появления: центры клеток зоны (столбцы × строки) на текущей дистанции.
  // Форма зоны: 'plane' — плоскость на дистанции; 'cyl' — дуга цилиндра вокруг игрока (угол по горизонтали, высота в м);
  // 'sphere' — участок сферы (углы по горизонтали и вертикали). Для дуг шар хранит логические координаты b.u, b.v
  // (метры вдоль поверхности) и радиус b.dg + b.dOff; мировые x, y, z пересчитывает cuWorld().
  const curved = () => customMode() && R.p.zoneShape && R.p.zoneShape !== 'plane';
  function cuBounds(rr) {
    const p = R.p;
    if (p.zoneShape === 'cyl') return { u: rr * Math.min(360, p.arcW) / 2 * DEG, v: p.cylH / 2, wrap: p.arcW >= 360 };
    if (p.zoneShape === 'sphere') return { u: rr * Math.min(360, p.arcW) / 2 * DEG, v: rr * Math.min(170, p.arcH) / 2 * DEG, wrap: p.arcW >= 360 };
    const z = zoneLim(rr); return { u: z.x, v: z.y, wrap: false };
  }
  function cuWorld(b) {
    const rr = Math.max(1, b.dg + b.dOff), th = b.u / rr;
    if (R.p.zoneShape === 'cyl') { b.x = rr * Math.sin(th); b.y = b.v; b.z = -rr * Math.cos(th); }
    else { const ph = b.v / rr; b.x = rr * Math.cos(ph) * Math.sin(th); b.y = rr * Math.sin(ph); b.z = -rr * Math.cos(ph) * Math.cos(th); }
  }
  const wrapU = (u, U) => { const L = 2 * U; return ((u + U) % L + L) % L - U; };
  // Движение по дуге: паттерн работает в координатах (u, v), прицел переводится туда же.
  function moveCurved(list, h, dt, p) {
    const fl = Math.hypot(fwd.x, fwd.z) || 1e-6, thc = Math.atan2(fwd.x, -fwd.z);
    for (const b of list) {
      const rr = Math.max(1, b.dg + b.dOff), B = cuBounds(rr), c = CX;
      let pu = rr * thc;
      if (B.wrap) pu = b.u + wrapU(pu - b.u, B.u);
      const pv = p.zoneShape === 'cyl' ? rr * fwd.y / fl : rr * Math.asin(Math.max(-1, Math.min(1, fwd.y)));
      c.dt = dt; c.p = p; c.hit = h === b; c.P.x = pu; c.P.y = pv; c.P.valid = true; c.vc.x = qd.x * rr; c.vc.y = qd.y * rr;
      b.x = b.u; b.y = b.v;
      const pid = b.pat || 'straight', spd = b.spd != null ? b.spd : p.speed;
      if (b.pop) App.PAT.popStart(b, 2 * Math.max(0, B.v - b.r), spd);
      App.PAT.step[pid](b, c);
      b.x += b.hx * spd * dt; b.y += b.hy * spd * dt;
      if (B.wrap) b.x = wrapU(b.x, B.u);
      else {
        const bx = Math.max(0, B.u - b.r);
        if (b.x > bx) { b.x = bx; if (b.hx > 0) b.hx = -b.hx; App.PAT.wall(b, pid, -1); }
        if (b.x < -bx) { b.x = -bx; if (b.hx < 0) b.hx = -b.hx; App.PAT.wall(b, pid, 1); }
      }
      const by = Math.max(0, B.v - b.r);
      if (b.y > by) { b.y = by; if (b.hy > 0) b.hy = -b.hy; App.PAT.wallY(b, pid, -1, 2 * by, spd); }
      if (b.y < -by) { b.y = -by; if (b.hy < 0) b.hy = -b.hy; App.PAT.wallY(b, pid, 1, 2 * by, spd); }
      b.u = b.x; b.v = b.y; cuWorld(b);
    }
  }
  function cuNodes() {
    const p = R.p; if (!p.gridOn) return null;
    const z = curved() ? (b => ({ x: b.u, y: b.v }))(cuBounds(R.D)) : zoneLim(R.D), out = [];
    for (let j = 0; j < p.gridRows; j++) for (let i = 0; i < p.gridCols; i++)
      out.push({ x: -z.x + (i + 0.5) * 2 * z.x / p.gridCols, y: -z.y + (j + 0.5) * 2 * z.y / p.gridRows, i: j * p.gridCols + i });
    return out;
  }
  function cuSpawn(b, inert) {
    const p = R.p;
    // разброс размера и скорости у каждой новой цели (radVar / speedVar, ± %)
    b.rk = 1 + rand(-1, 1) * (p.radVar || 0) / 100; b.sk = 1 + rand(-1, 1) * (p.speedVar || 0) / 100;
    cuSetPat(b, !!p.shield && !p.inf); b.r = p.rad * b.rk; b.free = false;
    b.dg = R.D; b.dOff = 0;
    spawn(b);
    b.z = -R.D;
    if (curved()) {                    // случайная точка на дуге: подальше от других шаров и не под прицелом
      const B = cuBounds(R.D), others = active().filter(x => x !== b && x.live), minA = Math.max(0.05, 3 * p.rad / R.D);
      fwd.set(0, 0, 0); camera.getWorldDirection(fwd);
      const aim = { x: fwd.x, y: fwd.y, z: fwd.z };
      for (let i = 0; i < 30; i++) {
        b.u = rand(-B.u, B.u) * (B.wrap ? 1 : 0.85); b.v = rand(-B.v, B.v) * 0.85; cuWorld(b);
        if (others.every(o => angle(b, o) > minA) && angle(b, aim) > minA) break;
      }
    }
    const nodes = cuNodes();
    if (nodes) {                       // только в свободный узел и не туда же, где цель только что была
      const taken = new Set(balls.slice(0, p.count).filter(x => x !== b && x.live && x.node != null).map(x => x.node));
      let free = nodes.filter(n => !taken.has(n.i) && n.i !== b.node);
      if (!free.length) free = nodes.filter(n => !taken.has(n.i));
      if (!free.length) free = nodes;
      const n = free[Math.floor(Math.random() * free.length)];
      if (curved()) { b.u = n.x; b.v = n.y; cuWorld(b); } else { b.x = n.x; b.y = n.y; }
      b.node = n.i;
    } else b.node = null;
    if (p.fromCenter) {                // выбегает из центра зоны к краю по прямой (направление с учётом формы зоны)
      const a = rand(0, Math.PI * 2);
      if (curved()) { const B = cuBounds(R.D); b.u = 0; b.v = 0; cuWorld(b); const l = Math.hypot(Math.cos(a) * B.u, Math.sin(a) * B.v) || 1; b.hx = Math.cos(a) * B.u / l; b.hy = Math.sin(a) * B.v / l; }
      else { const z = zoneLim(R.D), l = Math.hypot(Math.cos(a) * z.x, Math.sin(a) * z.y) || 1; b.x = 0; b.y = 0; b.hx = Math.cos(a) * z.x / l; b.hy = Math.sin(a) * z.y / l; b.free = true; }
      b.pat = 'straight';
    }
    b.st = inert ? 'inert' : 'act'; b.shOn = !!p.shield && !p.inf; b.sh = b.shOn ? 1 : 0; b.shSince = 9; b.win = 0; b.shBroken = false; b.tapsLeft = 0;
  }
  // Прогрессия: уровень R.pk растёт за убийство и падает за упущенную цель; от него радиус и скорость.
  function cuProgress(d) {
    const p = R.p;
    R.pk = Math.max(0, R.pk + d);
    if (p.progShrink) p.rad = Math.max(Math.min(p.radMin, R.base.rad), R.base.rad * Math.pow(1 - p.shrinkPct / 100, R.pk));
    if (p.progSpeed && p.move !== 'static') p.speed = Math.min(Math.max(p.speedMax, R.base.speed), R.base.speed + p.speedStep * R.pk);
    for (const b of balls.slice(0, p.count)) { if (!p.sizeAnim) b.r = p.rad * (b.rk || 1); if (p.move !== 'static' && !(p.shMoveOn && b.shOn)) b.spd = p.speed * (b.sk || 1); }
  }
  // Изменение со временем: радиус идёт к sizeTo со скоростью sizeSpeed, дистанция смещается на distDelta со скоростью distSpeed.
  // С галочкой «…Die» цель, дошедшая до конца, считается упущенной. Возвращает true, если цель погибла.
  function cuAnim(b, dt) {
    const p = R.p;
    if (p.sizeAnim) {
      const d = p.sizeTo - b.r, st = p.sizeSpeed * dt;
      if (Math.abs(d) <= st) { b.r = p.sizeTo; if (p.sizeDie) { cuLose(b); return true; } } else b.r += Math.sign(d) * st;
    }
    if (p.distAnim) {
      const d = p.distDelta - b.dOff, st = p.distSpeed * dt;
      if (Math.abs(d) <= st) { b.dOff = p.distDelta; if (p.distDie) { cuLose(b); return true; } } else b.dOff += Math.sign(d) * st;
      b.dOff = Math.max(2 - b.dg, Math.min(cuDmax() - b.dg, b.dOff));
    }
    return false;
  }
  function cuNext(b) {                 // b отыграл: решаем, кто станет активным, и респавним b
    const p = R.p, live = balls.slice(0, p.count).filter(x => x !== b && x.live);
    let inert = false;
    if (p.oneActive && p.count > 1 && live.length) {
      const nxt = live[Math.floor(Math.random() * live.length)];
      nxt.st = 'act'; nxt.age = 0; inert = true; App.sfx.spawn(posOf(nxt));
    }
    if (p.waveRespawn && p.count > 1) {  // волна: ждём, пока исчезнут все, потом пауза и все разом
      b.live = false; b.respT = Infinity;
      if (!live.length) R.waveT = p.waveDelay;
      return;
    }
    if (p.respawn > 0) { b.live = false; b.respT = p.respawn; b.nextInert = inert; }
    else { cuSpawn(b, inert); if (!inert) App.sfx.spawn(posOf(b), 0.6); }
  }
  function cuKill(b) {
    const p = R.p;
    R.kills++; App.sfx.kill(); flash(b, HEX.hit);
    if (p.progDist) { R.D = Math.min(Math.min(p.distMax, cuDmax()), R.D + p.distStep); R.maxD = Math.max(R.maxD, R.D); }
    cuProgress(1);
    cuNext(b);
  }
  function cuStepBack() {              // прогрессия: шаг назад (упущенная цель или промах)
    const p = R.p;
    if (p.progDist) R.D = Math.max(Math.min(p.dist, cuDmax()), R.D - p.distStep);
    cuProgress(-1);
  }
  function cuLose(b, byMiss) {
    R.lost++; App.sfx.late(); flash(b, byMiss ? HEX.miss : HEX.late);
    cuStepBack();
    cuNext(b);
  }
  function cuBreak(b) {
    b.shOn = false; b.sh = 0; b.shBroken = true; b.shSince = 0; b.win = R.p.window > 0 ? R.p.window : 0;
    b.tapsLeft = R.p.type === 'tap' && R.p.winTaps > 0 ? R.p.winTaps : 0;
    if (cuSetPat(b, false)) App.PAT.init(b, b.pat);
    flash(b, HEX.shield); App.sfx.shieldBreak(posOf(b));
  }
  function customShot() {
    const p = R.p, b = cuHit(active());
    if (b) {
      if (b.shOn) {
        if (p.shType === 'tap') { R.taps++; b.sh -= 1 / p.shTaps; b.shSince = 0; if (b.sh <= 1e-6) cuBreak(b); else App.sfx.hit(); }
        return;                          // щит под трекинг клик не снимает и не наказывает
      }
      if (p.type === 'tap') {
        R.taps++; b.hp -= 1 / p.taps; b.since = 0;
        if (b.hp <= 1e-6) { cuLearn(b); cuKill(b); }
        else if (b.tapsLeft > 0 && --b.tapsLeft === 0) cuLose(b, true);   // тапы на добивание кончились
        else App.sfx.hit();
      }
      return;
    }
    if (!App.CREATOR.hasTap(p)) return;
    R.miss++; App.sfx.miss(); cuLearn(null);
    const lost0 = R.lost;
    for (const x of balls.slice(0, p.count)) if (x.live && x.tapsLeft > 0 && --x.tapsLeft === 0) cuLose(x, true);
    if (p.missBreak) {                 // промах ломает ближайшую к прицелу активную цель
      const cand = active().filter(x => x.st !== 'inert');
      if (cand.length) cuLose(nearestToAim(cand), true);
    }
    if (R.lost === lost0) cuStepBack();   // промах откатывает прогрессию, даже если ничего не сломалось
  }
  // Разбор флика в своём сценарии: b — сбитая цель (до респавна) или null при промахе.
  function cuLearn(b) {
    if (!learnOn()) return;
    const aimX = qNow.x * LD(), aimY = qNow.y * LD(), prev = b ? { x: b.x, y: b.y } : { x: aimX, y: aimY };
    R.pts += learnShot(b);
    learnStart(prev, aimX, aimY);
  }
  function customTick(dt, h) {
    const p = R.p;
    if (R.waveT >= 0) {
      R.waveT -= dt;
      if (R.waveT < 0) { for (let i = 0; i < p.count; i++) cuSpawn(balls[i], p.oneActive && i > 0); App.sfx.spawn(posOf(balls[0]), 0.7); }
    }
    for (const b of balls.slice(0, p.count)) {
      if (!b.live) { b.respT -= dt; if (b.respT <= 0) { cuSpawn(b, b.nextInert); if (!b.nextInert) App.sfx.spawn(posOf(b), 0.6); } continue; }
      b.age += dt;
      if (b.st === 'inert') continue;
      if (cuAnim(b, dt)) continue;
      const on = h === b;
      if (b.shOn) {
        if (on && p.shType === 'track') { b.sh -= dt / p.shT; b.shSince = 0; if (b.sh <= 0) cuBreak(b); }
        else { b.shSince += dt; if (p.shRegen && b.shSince > p.shRegenDelay) b.sh = Math.min(1, b.sh + p.shRegenRate * dt); }
      } else {
        if (b.win > 0) { b.win -= dt; if (b.win <= 0) { cuLose(b); continue; } }
        if (on && p.type === 'track' && !p.inf) { b.hp -= dt / p.ttk; b.since = 0; if (b.hp <= 0) { cuKill(b); continue; } }
        else { b.since += dt; if (p.regen && !p.inf && b.since > p.regenDelay) b.hp = Math.min(1, b.hp + p.regenRate * dt); }
        // снятый щит отрастает, если ядро не трогают (и нет окна на добивание)
        if (b.shBroken && p.shRegen && !(p.window > 0) && !on) {
          b.shSince += dt;
          if (b.shSince > Math.max(1, p.shRegenDelay)) { b.sh = Math.min(1, b.sh + p.shRegenRate * dt); if (b.sh >= 1) { b.shOn = true; b.shBroken = false; b.tapsLeft = 0; if (cuSetPat(b, true)) App.PAT.init(b, b.pat); } }
        } else if (on) b.shSince = 0;
      }
      if (p.life > 0 && !p.inf && b.age > p.life) { cuLose(b); continue; }
      if (b.free && p.fromCenter) {      // выбежал далеко за зону — упущен
        const z = zoneLim(R.D);
        if (Math.abs(b.x) > z.x * 1.25 + b.r || Math.abs(b.y) > z.y * 1.25 + b.r) cuLose(b);
      }
    }
  }
  const cuScore = () => R.p.inf ? (R.runT > 0 ? R.onT / R.runT * 100 : 0) : +(R.kills - (App.CREATOR.hasTap(R.p) ? R.p.penalty * R.miss : 0)).toFixed(1);
  const cuAcc = () => { if (!App.CREATOR.hasTap(R.p)) return R.runT > 0 ? R.onT / R.runT * 100 : null; const t = R.taps + R.miss; return t ? R.taps / t * 100 : null; };

  // ---------- Switch Track Verified ----------
  // Роли: active — под щитом, exposed — щит снят, идёт окно на тап, inert — серый неуязвимый.
  const shRad = b => b.st === 'active' ? R.p.rad * SHR : b.st === 'exposed' ? R.p.rad : 0;
  function makeActive(b) { b.st = 'active'; b.sh = 1; b.since = 9; }
  function swapFrom(b) {               // b отыграл: респавн неактивным, второй шар становится активным
    const o = balls.find(x => x !== b && active().includes(x));
    spawn(b); b.st = 'inert';
    makeActive(o);
    App.sfx.spawn(posOf(o));            // объёмный сигнал: откуда ждать следующую активную цель
  }
  function tapHit(b) {
    App.sfx.hit(); R.kills++; R.react += (R.p.window - b.win); flash(b, HEX.hit);
    R.D = Math.min(R.p.maxD, R.D + R.p.step); R.maxD = Math.max(R.maxD, R.D); swapFrom(b);
  }
  function tapFail(b, why) {
    if (why === 'miss') { R.miss++; App.sfx.miss(); } else { R.late++; App.sfx.late(); }
    flash(b, why === 'miss' ? HEX.miss : HEX.late);
    R.D = Math.max(R.p.startD, R.D - R.p.step); swapFrom(b);
  }
  document.addEventListener('mousedown', e => {
    if (e.button !== 0 || !locked() || R.phase !== 'run') return;
    App.sfx.shot();
    if (clickMode()) { clickShot(); return; }
    if (scatterMode()) { scatterShot(); return; }
    if (breakMode()) { breakShot(); return; }
    if (pickMode()) { pickShot(); return; }
    if (customMode()) { customShot(); return; }
    if (!shieldMode()) return;
    const ex = balls.find(b => b.st === 'exposed');
    if (!ex) return;                   // клики, пока щит не снят, не наказываются
    if (hitBall([ex]) === ex) tapHit(ex); else tapFail(ex, 'miss');
  });

  function setup(sc, lvl) {
    R.sc = sc; R.lvl = lvl; R.p = App.scenParams(sc, lvl);
    applyView();
    zoneViz.visible = false; R.previewLive = false;
    if (customMode()) {
      const m = App.CREATOR.mapOf(R.p.map), box = m.id === 'box' ? [R.p.mapW, R.p.mapH] : m.box;
      buildArena({ map: m.id, len: m.back ? R.p.wallD : 300, hw: box ? box[0] / 2 : 0, hh: box ? box[1] / 2 : 0, frame: null });
    } else {
      BX = BY = C;
      const fz = R.sc.kind === 'single' ? zoneLim(R.p.dist) : null;
      buildArena({ map: 'corridor', len: multi() ? Math.max(40, R.p.maxD + 10) : R.p.dist + 6, hw: C, hh: C, frame: fz ? { d: R.p.dist, w: fz.x, h: fz.y } : null });
    }
    yaw = 0; pitch = 0; prevQ = null; qd = { x: 0, y: 0 };
    R.runT = 0; R.onT = 0; R.kills = 0; R.lost = 0; R.miss = 0; R.late = 0; R.react = 0; R.pts = 0;
    R.tl = []; R.tlNext = 0; R.paused = false;
    R.k = 0; R.maxK = 0; R.cmiss = 0; R.taps = 0; R.bad = 0;
    balls.forEach(b => { b.shOn = false; b.shBroken = false; b.win = 0; b.respT = 0; });
    balls.forEach(b => { b.live = false; b.st = 'inert'; b.r = 0; b.spd = null; b.pat = null; b.free = false; b.col = null; b.role = null; });
    if (clickMode()) { camera.rotation.set(0, 0, 0); camera.updateMatrixWorld(); active().forEach(spawn); }
    R.win = 0; R.minWin = 1e9;
    if (pickMode()) pkCenter();
    if (scatterMode()) scBig(balls[0]);
    if (breakMode()) bkCenter();
    trCur.show(false); trPrev.show(false); bandFill.visible = bandEdge.visible = false; LR.msg = '';
    const lrInit = opts => {
      LR.opts = opts;
      LR.agg = { n: 0, straight: 0, over: 0, under: 0, stop: 0, imp: 0, prec: 0, ms: 0, q: 0 }; LR.color = ''; LR.q = 1;
      trCur.n = 0; trCur.g.setDrawRange(0, 0); trPrev.n = 0; trPrev.g.setDrawRange(0, 0);
      learnStart({ x: 0, y: 0 }, 0, 0);
    };
    if (learnMode()) {
      const pr = App.presetOf(sc.id, lvl);
      lrInit(Object.assign(App.learnOpts(sc), (pr && pr.learn) || {}));
    }
    else if (customMode()) {
      R.D = Math.min(R.p.dist, cuDmax()); R.maxD = R.D; R.pk = 0; R.waveT = -1; R.base = { rad: R.p.rad, speed: R.p.speed };
      camera.rotation.set(0, 0, 0); camera.updateMatrixWorld();
      for (let i = 0; i < R.p.count; i++) cuSpawn(balls[i], R.p.oneActive && i > 0);
      if (learnOn()) lrInit({ line: R.p.lrLine, ou: R.p.lrOu, trace: R.p.lrTrace, profile: R.p.lrProf });
    }
    else if (multi()) {
      R.D = R.p.startD; R.maxD = R.D; spawn(balls[0]); spawn(balls[1]);
      if (shieldMode()) makeActive(balls[0]);
    } else { const b = balls[0]; b.x = 0; b.y = 0; b.z = -R.p.dist; b.hp = 1; b.live = true; App.PAT.init(b, pat()); }
  }

  // Текущие очки и точность — для графика итогов.
  function nowScore() {
    if (customMode()) return cuScore();
    if (corridor()) return R.kills;
    if (shieldMode()) return R.kills;
    if (clickMode()) return R.pts;
    if (scatterMode()) return R.taps;
    if (pickMode()) return R.kills;
    if (breakMode()) return R.kills;
    return R.runT > 0 ? R.onT / R.runT * 100 : 0;
  }
  function nowAcc() {
    if (customMode()) return cuAcc();
    if (shieldMode()) { const t = R.kills + R.miss + R.late; return t ? R.kills / t * 100 : null; }
    if (pickMode()) { const t = R.kills + R.bad + R.miss + R.late; return t ? R.kills / t * 100 : null; }
    if (clickMode()) { const t = R.kills + R.miss; return t ? R.kills / t * 100 : null; }
    if (scatterMode()) { const t = R.taps + R.miss + R.lost; return t ? R.taps / t * 100 : null; }
    if (breakMode()) { const t = R.kills + R.miss + R.late; return t ? R.kills / t * 100 : null; }
    return R.runT > 0 ? R.onT / R.runT * 100 : null;
  }
  function sample(force) {
    if (!force && R.runT < R.tlNext) return;
    R.tlNext = R.runT + 0.5;
    const a = nowAcc();
    R.tl.push([+R.runT.toFixed(2), +(+nowScore()).toFixed(2), a == null ? null : +a.toFixed(1)]);
  }

  function finish() {
    R.phase = 'done';
    const acc = R.runT > 0 ? R.onT / R.runT * 100 : 0;
    const res = { s: R.sc.id, l: R.lvl, t: Date.now(), acc: +acc.toFixed(1), dur: st.dur,
      ranked: R.rankDur > 0 && st.dur === R.rankDur && R.runT >= R.rankDur - 0.05 };   // в рейтинг — только полный забег рейтинговой длины
    const lrnRes = () => { const a = LR.agg, k = Math.max(1, a.n);
      return { n: a.n, straight: +(a.straight / k).toFixed(1), over: a.over, under: a.under, stop: +(a.stop / k).toFixed(2),
        imp: +(a.imp / k).toFixed(1), prec: +(a.prec / k).toFixed(1), ms: Math.round(a.ms / k), q: +(a.q / k * 100).toFixed(1), opts: LR.opts }; };
    if (customMode()) { const a = cuAcc(); Object.assign(res, { score: +(+cuScore()).toFixed(1), kills: R.kills, miss: R.miss, lost: R.lost, taps: R.taps, maxD: +R.maxD.toFixed(1), acc: a == null ? 0 : +a.toFixed(1) }); if (learnOn()) res.lrn = lrnRes(); }
    else if (corridor()) Object.assign(res, { score: R.kills, kills: R.kills, lost: R.lost, maxD: R.maxD });
    else if (shieldMode()) {
      const tries = R.kills + R.miss + R.late;
      Object.assign(res, { score: R.kills, miss: R.miss, late: R.late, maxD: R.maxD,
        acc: tries ? +(R.kills / tries * 100).toFixed(1) : 0, react: R.kills ? Math.round(R.react / R.kills * 1000) : 0 });
    }
    else if (pickMode()) {
      const t = R.kills + R.bad + R.miss + R.late;
      Object.assign(res, { score: R.kills, bad: R.bad, miss: R.miss, late: R.late, acc: t ? +(R.kills / t * 100).toFixed(1) : 0,
        minWin: R.minWin < 1e9 ? Math.round(R.minWin * 1000) : 0, react: R.kills ? Math.round(R.react / R.kills * 1000) : 0 });
    }
    else if (scatterMode()) {
      const t = R.taps + R.miss + R.lost;
      Object.assign(res, { score: R.taps, big: R.kills, miss: R.miss, lost: R.lost, acc: t ? +(R.taps / t * 100).toFixed(1) : 0 });
    }
    else if (breakMode()) {
      const t = R.kills + R.miss + R.late;
      Object.assign(res, { score: R.kills, maxK: R.maxK, miss: R.miss, late: R.late, acc: t ? +(R.kills / t * 100).toFixed(1) : 0 });
    }
    else if (clickMode()) {
      const tries = R.kills + R.miss;
      if (learnMode()) res.lrn = lrnRes();
      Object.assign(res, { score: R.pts, hits: R.kills, miss: R.miss, acc: tries ? +(R.kills / tries * 100).toFixed(1) : 0,
        kps: +(R.kills / Math.max(1, R.runT)).toFixed(2) });
    }
    else res.score = +acc.toFixed(1);
    sample(true);
    res.tl = R.tl;
    R.result = res;
    try { document.exitPointerLock(); } catch (e) {}
  }

  // ---------- ввод ----------
  const locked = () => document.pointerLockElement === renderer.domElement;
  async function lock() {
    const el = renderer.domElement;
    try { await el.requestPointerLock({ unadjustedMovement: true }); return true; }
    catch (e) {
      try { await el.requestPointerLock(); return true; }
      catch (e2) {
        // Chrome не даёт снова захватить курсор ~1 с после Esc.
        if (R.phase === 'paused') App.ui.pauseMsg('Браузер просит подождать секунду после Esc — нажмите «Продолжить» ещё раз.');
        else App.ui.msg('Браузер не дал захватить курсор. Нажмите «Старт» ещё раз.');
        return false;
      }
    }
  }
  document.addEventListener('pointerlockchange', () => {
    if (locked()) {
      App.ui.hide();
      if (R.phase === 'paused') { R.phase = 'count'; R.cd = 2; }          // продолжение: отсчёт 2 с без сброса
      else { R.phase = 'count'; R.cd = 3; R.result = null; }
      R.cdShown = 0;
    } else if (R.phase === 'done') {
      R.phase = 'idle'; App.ui.show(R.result);
    } else if (R.phase === 'count' || R.phase === 'run') {
      R.phase = 'paused'; App.sfx.track(false); App.ui.pause();
    }
  });
  document.addEventListener('mousemove', e => {
    if (!locked()) return;
    if (R.phase === 'count') return;   // во время отсчёта (старт и продолжение после паузы) прицел заморожен — без преднаводки
    const r = st.mouse.vs * 0.07 * Math.PI / 180;   // Valorant: 0,07° на отсчёт при сенсе 1
    yaw -= e.movementX * r; pitch -= e.movementY * r;
    pitch = Math.max(-1.55, Math.min(1.55, pitch));
  });
  document.addEventListener('keydown', e => {
    if (!locked()) return;
    if (e.code === ((st.keys || {}).restart || 'KeyR') && (R.phase === 'run' || R.phase === 'count')) { e.preventDefault(); setup(R.sc, R.lvl); R.phase = 'count'; R.cd = 3; R.cdShown = 0; }
  });

  // ---------- кадр ----------
  let last = performance.now();
  // Движение целей по паттернам с отскоком от границ зоны (в забеге и в живом предпросмотре конструктора).
  function moveAll(list, h, dt, p, qx, qy, qv) {
    if (curved()) return moveCurved(list, h, dt, p);
    for (const b of list) {
      const dep = -b.z, c = CX;
      c.dt = dt; c.p = p; c.hit = h === b; c.P.x = qx * dep; c.P.y = qy * dep; c.P.valid = qv; c.vc.x = qd.x * dep; c.vc.y = qd.y * dep;
      const pid = b.pat || pat(), spd = b.spd != null ? b.spd : p.speed;
      const z = zoneLim(-b.z), bx = z.x, by = z.y;   // зона движения в градусах, не дальше стен
      if (b.pop) App.PAT.popStart(b, 2 * by, spd);
      App.PAT.step[pid](b, c);
      b.x += b.hx * spd * dt; b.y += b.hy * spd * dt;
      if (b.free) continue;                 // улетающая цель Breakaway и выбегающая из центра не отскакивают
      if (b.x > bx) { b.x = bx; if (b.hx > 0) b.hx = -b.hx; App.PAT.wall(b, pid, -1); }
      if (b.x < -bx) { b.x = -bx; if (b.hx < 0) b.hx = -b.hx; App.PAT.wall(b, pid, 1); }
      if (b.y > by) { b.y = by; if (b.hy > 0) b.hy = -b.hy; App.PAT.wallY(b, pid, -1, 2 * by, spd); }
      if (b.y < -by) { b.y = -by; if (b.hy < 0) b.hy = -b.hy; App.PAT.wallY(b, pid, 1, 2 * by, spd); }
    }
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0.0001, (now - last) / 1000)); last = now;
    camera.rotation.set(pitch, yaw, 0); camera.updateMatrixWorld();
    camera.getWorldDirection(fwd);
    upV.set(0, 1, 0).applyQuaternion(camera.quaternion); App.sfx.listen(fwd, upV);
    // Точка прицела в «касательных» координатах: на глубине d она равна (qx·d, qy·d).
    const qv = fwd.z < -0.05, qx = qv ? fwd.x / -fwd.z : 0, qy = qv ? fwd.y / -fwd.z : 0;
    if (prevQ && qv && prevQ.v) {
      const a = 1 - Math.exp(-dt / 0.05);
      qd.x += ((qx - prevQ.x) / dt - qd.x) * a; qd.y += ((qy - prevQ.y) / dt - qd.y) * a;
    }
    qNow.x = qx; qNow.y = qy;
    if (!prevQ) prevQ = { x: 0, y: 0, v: false };
    prevQ.x = qx; prevQ.y = qy; prevQ.v = qv;
    const list = active(), p = R.p;

    if (R.phase === 'idle' && R.previewLive) moveAll(clickMode() ? [] : list, null, dt, p, qx, qy, qv);
    if (R.phase === 'count') {
      R.cd -= dt;
      const sec = Math.ceil(R.cd);
      if (sec !== R.cdShown && sec > 0) { R.cdShown = sec; App.sfx.tick(false); }   // тик на каждую секунду отсчёта
      setT('cd', sec > 0 ? String(sec) : '');
      if (R.cd <= 0) { R.phase = 'run'; setT('cd', ''); App.sfx.tick(true); }
    } else if (R.phase === 'run') {
      const h = shieldMode() ? hitBall(list, shRad) : customMode() ? cuHit(list) : hitBall(list);
      moveAll(clickMode() ? [] : list, h, dt, p, qx, qy, qv);
      if (h) R.onT += dt;
      if (learnOn() && qv) learnSample(qx * LD(), qy * LD(), dt);
      if (corridor()) {
        for (const b of list) {
          b.age += dt;
          if (b === h) { b.hp -= dt / p.ttk; b.since = 0; }
          else { b.since += dt; if (b.since > p.regenDelay) b.hp = Math.min(1, b.hp + p.regen * dt); }
        }
        for (const b of list) {
          if (b.hp <= 0) kill(b);
          else if (p.timeout > 0 && b.age > p.timeout) lose(b);
        }
      }
      if (shieldMode()) {
        for (const b of list) {
          if (b.st === 'active') {
            if (b === h) { b.sh -= dt / p.shieldT; b.since = 0; }
            else { b.since += dt; if (b.since > 0.25) b.sh = Math.min(1, b.sh + dt); }   // щит регенерирует
            if (b.sh <= 0) { b.st = 'exposed'; b.win = p.window; flash(b, HEX.shield); App.sfx.shieldBreak(posOf(b)); }
          } else if (b.st === 'exposed') {
            b.win -= dt;
            if (b.win <= 0) tapFail(b, 'late');
          }
        }
      }
      if (scatterMode()) scatterTick(dt, h);
      if (breakMode()) breakTick(dt, h);
      if (pickMode()) pickTick(dt);
      if (customMode()) customTick(dt, h);
      // Плавное отдаление/приближение: оба шара едут к текущей дистанции, а не прыгают.
      if (multi()) { const k = 1 - Math.exp(-dt * 2.5); for (const b of list) b.z += (-R.D - b.z) * k; }
      if (customMode()) {                // цели плавно едут к текущей дистанции (+ своё смещение по времени)
        const k = 1 - Math.exp(-dt * 2.5);
        for (const b of list) { b.dg += (R.D - b.dg) * k; if (curved()) cuWorld(b); else b.z = -Math.max(1, b.dg + b.dOff); }
      }
      // Звук трекинга
      if (shieldMode()) App.sfx.track(!!h && h.st === 'active', h && h.st === 'active' ? 1 - h.sh : 0);
      else if (corridor()) App.sfx.track(!!h, h ? 1 - h.hp : 0);
      else if (scatterMode()) App.sfx.track(R.p.method !== 'tap' && h === balls[0] && balls[0].live, 1 - balls[0].hp);
      else if (breakMode()) App.sfx.track(p.method === 'track' && h === balls[1] && balls[1].live, 1 - balls[1].hp);
      else if (clickMode() || pickMode()) App.sfx.track(false);   // тап-цели: без звука трекинга
      else if (customMode()) { const tr = h && h.st !== 'inert' && (h.shOn ? R.p.shType === 'track' : R.p.type === 'track'); App.sfx.track(!!tr, tr ? (h.shOn ? 1 - h.sh : R.p.inf ? 0.25 : 1 - h.hp) : 0); }
      else App.sfx.track(!!h, 0.25);
      const before = Math.ceil(st.dur - R.runT);
      R.runT += dt;
      const left = Math.ceil(st.dur - R.runT);
      if (st.dur > 0 && left !== before && left >= 1 && left <= 10) App.sfx.tick(left <= 3);   // тиканье последних 10 с
      sample(false);
      if (st.dur > 0 && R.runT >= st.dur) finish();
    } else { setT('cd', ''); App.sfx.track(false); }
    if (R.phase === 'count') App.sfx.track(false);

    // отрисовка шаров
    const h2 = shieldMode() ? hitBall(list, shRad) : customMode() ? cuHit(list) : hitBall(list), a = 1 - Math.exp(-dt / 0.04);
    coverMesh.visible = coverOn() && R.phase !== 'done';
    if (coverMesh.visible) { const d = coverDepth(); coverMesh.position.set(0, 0, -d); coverMesh.scale.setScalar(Math.tan(coverAng()) * d); }
    const hov = p.hoverTap === true || p.hoverTap === '1';   // подсвечивать тап-цель под прицелом
    for (const b of balls) {
      const vis = list.includes(b);
      let op = 1;
      b.mesh.visible = vis; b.bar.visible = vis && (corridor() || (shieldMode() && b.st !== 'inert') || (scatterMode() && b.role === 'big' && p.method !== 'tap') || (breakMode() && b.role === 'fly') || (pickMode() && b.role === 'pick') ||
        (customMode() && p.showHp !== false && b.st !== 'inert' && (b.shOn || b.win > 0 || (!p.inf && (p.type === 'track' || p.taps > 1)))));
      b.shield.visible = vis && ((shieldMode() && b.st === 'active') || (customMode() && b.shOn));
      if (!vis) continue;
      if (shieldMode()) {
        if (b.st === 'inert') { tmpC.copy(COL.inert); tmpE.copy(EMI.inert); }
        else if (b.st === 'exposed') { const pulse = 0.5 + 0.5 * Math.sin(now / 45); tmpC.copy(COL.tap); tmpE.copy(EMI.tap).multiplyScalar(0.6 + 0.8 * pulse); }
        else { tmpC.copy(COL.base); tmpE.copy(EMI.base); }
      } else if (customMode()) {
        if (b.st === 'inert') { tmpC.copy(COL.inert); tmpE.copy(EMI.inert); }
        else if (b.shOn) { tmpC.copy(COL.base); tmpE.copy(EMI.base); if (hov && p.shType === 'tap' && h2 === b) tmpE.multiplyScalar(1.8); }
        else if (p.type === 'tap') {
          tmpC.copy(COL.tap); tmpE.copy(EMI.tap);
          if (b.win > 0) tmpE.multiplyScalar(0.6 + 0.8 * (0.5 + 0.5 * Math.sin(now / 45)));
          if (hov && h2 === b) tmpE.multiplyScalar(1.8);
        } else { tmpC.copy(h2 === b ? COL.on : COL.base); tmpE.copy(h2 === b ? EMI.on : EMI.base); }
        // угасание перед концом времени жизни: прозрачнеет или перекрашивается в цвет «Угасающая цель» (Настройки → Цвета)
        if (p.life > 0 && !p.inf && b.st !== 'inert') {
          const fd = Math.min(1.5, p.life / 2), f = Math.max(0, Math.min(1, (b.age - (p.life - fd)) / fd));
          if (st.dying === 'color') { tmpC.lerp(COL.dying, f); tmpE.lerp(EMI.dying, f); } else op = 1 - 0.8 * f;
        }
      } else if (pickMode() && b.col) {
        const k = b.col === 'a' ? 'pickA' : 'pickB';
        tmpC.copy(COL[k]); tmpE.copy(EMI[k]);
        if (hov && h2 === b) tmpE.multiplyScalar(2.2);    // подсветка под прицелом (если включена), цвет не меняется
      } else if ((scatterMode() && (b.role === 'small' || p.method === 'tap')) || (breakMode() && b.role === 'fly' && p.method === 'tap')) {
        tmpC.copy(COL.tap); tmpE.copy(EMI.tap); if (hov && h2 === b) tmpE.multiplyScalar(1.8);
      } else if (clickMode()) {                         // Bardoz: тап-цели не перекрашиваются, если подсветка выключена
        const on = hov && h2 === b; tmpC.copy(on ? COL.on : COL.base); tmpE.copy(on ? EMI.on : EMI.base);
      } else { tmpC.copy(h2 === b ? COL.on : COL.base); tmpE.copy(h2 === b ? EMI.on : EMI.base); }
      if (corridor() && p.timeout > 0) {        // гаснет перед таймаутом, чтобы было видно, почему исчезнет
        const f = Math.max(0, Math.min(1, (b.age - (p.timeout - 1.5)) / 1.5));
        tmpC.lerp(COL.inert, f); tmpE.lerp(EMI.inert, f);
      }
      b.mat.color.lerp(tmpC, a); b.mat.emissive.lerp(tmpE, a);
      if (op < 1 !== b.mat.transparent) { b.mat.transparent = op < 1; b.mat.needsUpdate = true; }
      b.mat.opacity = op;
      b.mesh.position.set(b.x, b.y, b.z); b.mesh.scale.setScalar(b.r || p.rad);
      if (b.bar.visible && (scatterMode() || breakMode() || pickMode())) {
        const r = b.r || p.rad, tap = (breakMode() && p.method === 'tap') || pickMode();
        const v = Math.max(0.001, pickMode() ? 1 - b.age / R.win : tap ? 1 - b.age / p.life : b.hp);
        b.fg.material.color.setHex(tap ? HEX.tap : 0x2ee6d6);
        b.bar.position.set(b.x, b.y + r * 1.6, b.z); b.bar.quaternion.copy(camera.quaternion); b.bar.scale.setScalar(Math.max(r, 0.3) * 1.8);
        b.fg.scale.x = v; b.fg.position.x = -(1 - v) / 2;
      }
      if (shieldMode() && b.st !== 'inert') {
        const v = Math.max(0.001, b.st === 'active' ? b.sh : b.win / p.window);
        b.fg.material.color.setHex(b.st === 'active' ? HEX.shield : HEX.tap);
        b.bar.position.set(b.x, b.y + p.rad * (b.st === 'active' ? SHR + 0.4 : 1.6), b.z); b.bar.quaternion.copy(camera.quaternion); b.bar.scale.setScalar(p.rad * 1.8);
        b.fg.scale.x = v; b.fg.position.x = -(1 - v) / 2;
      }
      if (customMode() && b.bar.visible) {
        const tap = b.win > 0 || (!b.shOn && p.type === 'tap');
        const v = Math.max(0.001, b.shOn ? b.sh : b.win > 0 ? b.win / p.window : b.hp);
        b.fg.material.color.setHex(b.shOn ? HEX.shield : tap ? HEX.tap : 0x2ee6d6);
        b.bar.position.set(b.x, b.y + b.r * (b.shOn ? SHR + 0.4 : 1.6), b.z); b.bar.quaternion.copy(camera.quaternion); b.bar.scale.setScalar(Math.max(b.r, 0.3) * 1.8);
        b.fg.scale.x = v; b.fg.position.x = -(1 - v) / 2;
      }
      if (b.shield.visible) {
        const tracked = h2 === b, wob = tracked ? 1 + 0.04 * Math.sin(now / 30) : 1;
        b.shield.position.set(b.x, b.y, b.z); b.shield.scale.setScalar((customMode() ? b.r : p.rad) * SHR * wob);
        b.shMat.opacity = 0.12 + 0.38 * b.sh;
        b.shMat.color.copy(COL.shield); b.shMat.emissive.copy(EMI.shield).multiplyScalar(tracked ? 2.2 : 1.4);
      }
      if (corridor()) {
        const hp = Math.max(0.001, b.hp);
        b.bar.position.set(b.x, b.y + p.rad * 1.6, b.z); b.bar.quaternion.copy(camera.quaternion); b.bar.scale.setScalar(p.rad * 1.8);
        b.fg.scale.x = hp; b.fg.position.x = -(1 - hp) / 2;
      }
    }
    fadeVerdicts(dt);
    for (const f of flashes) {
      if (!f.m.visible) continue;
      f.t += dt;
      f.m.scale.setScalar((f.r || p.rad) * (1 + f.t * 8)); f.m.material.opacity = 0.6 * Math.max(0, 1 - f.t / 0.3);
      if (f.t > 0.3) f.m.visible = false;
    }
    // HUD
    if (R.phase === 'run' || R.phase === 'count' || R.phase === 'paused') {
      if (!learnOn()) { setT('hflick', ''); if (hfColor) { hfColor = ''; $('hflick').style.color = ''; } }
      else if (customMode()) { setT('hflick', LR.msg); if (hfColor !== LR.color) { hfColor = LR.color; $('hflick').style.color = LR.color || ''; } }
      const acc = R.runT > 0 ? R.onT / R.runT * 100 : 0;
      setT('hname', R.sc.custom ? R.sc.name + (R.sc.lvNames && Object.keys(R.sc.lvNames).length > 1 ? ' · ' + R.sc.lvNames[R.lvl] : '') : R.sc.name + ' · ' + (App.LEVELS.find(l => l.id === R.lvl) || App.presetOf(R.sc.id, R.lvl) || { name: '' }).name);
      if (shieldMode()) { setT('hscore', R.kills + ' тап.'); setT('hextra', `${+R.D.toFixed(1)} м · промахи ${R.miss} · поздно ${R.late}`); }
      else if (corridor()) { setT('hscore', R.kills + ' уб.'); setT('hextra', `${+R.D.toFixed(1)} м · на цели ${acc.toFixed(1)}%`); }
      else if (pickMode()) { setT('hscore', R.kills + ' уб.'); setT('hextra', `окно ${Math.round(pickWin() * 1000)} мс · не тот цвет ${R.bad} · промахи ${R.miss} · поздно ${R.late}`); }
      else if (customMode()) {
        setT('hscore', p.inf ? acc.toFixed(1) + '%' : String(cuScore()).replace('.', ',') + App.CREATOR.unit(p));
        const bits = [];
        if (p.progDist) bits.push(`${+R.D.toFixed(1)} м`);
        if (p.progShrink) bits.push(`⌀ ${+(p.rad * 2).toFixed(2)} м`);
        if (p.progSpeed && p.move !== 'static') bits.push(`${+p.speed.toFixed(1)} м/с`);
        if (!p.inf) bits.push(`убито ${R.kills}`);
        if (App.CREATOR.hasTap(p)) bits.push(`промахи ${R.miss}`);
        if (R.lost) bits.push(`упущено ${R.lost}`);
        if (p.inf || !App.CREATOR.hasTap(p)) bits.push(`на цели ${acc.toFixed(1)}%`);
        setT('hextra', bits.join(' · '));
      }
      else if (scatterMode()) { setT('hscore', R.taps + ' тап.'); setT('hextra', `больших ${R.kills} · промахи ${R.miss} · упущено ${R.lost}`); }
      else if (breakMode()) { setT('hscore', R.kills + ' уб.'); setT('hextra', `сложность ${R.k} (макс ${R.maxK}) · промахи ${R.miss} · поздно ${R.late}`); }
      else if (clickMode()) { const t = R.kills + R.miss; setT('hflick', learnMode() ? LR.msg : ''); if (hfColor !== LR.color) { hfColor = LR.color; $('hflick').style.color = LR.color || ''; } setT('hscore', R.pts + ' оч.'); setT('hextra', `точность ${t ? (R.kills / t * 100).toFixed(1) : '—'}% · промахи ${R.miss}`); }
      else { setT('hscore', acc.toFixed(1) + '%'); setT('hextra', ''); }
      if (st.dur > 0) {
        const rem = Math.max(0, st.dur - R.runT);
        setT('htime', rem >= 60 ? `${Math.floor(rem / 60)}:${String(Math.floor(rem % 60)).padStart(2, '0')}` : rem.toFixed(1));
        $('htime').classList.toggle('warn', R.phase === 'run' && rem <= 10);
      } else { const t = Math.floor(R.runT); setT('htime', `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`); }
      setT('hbest', R.bestText || '');
    }
    renderer.render(scene, camera);
    // счётчик FPS и худшего кадра за последнюю секунду
    fpsN++; fpsWorst = Math.max(fpsWorst, now - last0); last0 = now;
    if (now - fpsT0 >= 1000) {
      if (st.showFps) setT('fps', `${Math.round(fpsN * 1000 / (now - fpsT0))} FPS · худший кадр ${fpsWorst.toFixed(1)} мс`);
      $('fps').hidden = !st.showFps;
      fpsN = 0; fpsWorst = 0; fpsT0 = now;
    }
  }
  let fpsN = 0, fpsWorst = 0, fpsT0 = performance.now(), last0 = performance.now();

  App.game = {
    start(sc, lvl) { if (viewShift) { viewShift = 0; applyView(); } setup(sc, lvl); lock(); },
    resume() { if (R.phase === 'paused') lock(); },
    restart() { if (R.phase === 'paused') { setup(R.sc, R.lvl); R.phase = 'paused'; lock(); } },
    quit() { if (R.phase === 'paused') { R.phase = 'idle'; App.ui.show(null); } },
    end() { if (R.phase === 'paused') { finish(); R.phase = 'idle'; App.ui.show(R.result); } },
    setBest(t) { R.bestText = t; },
    setRank(d) { R.rankDur = d; },
    // opts: { live: шары двигаются, zone: показать зону и узлы сетки, shift: ширина панели справа, px }
    preview(sc, lvl, opts) {
      if (R.phase !== 'idle') return;
      opts = opts || {};
      if ((opts.shift || 0) !== viewShift) { viewShift = opts.shift || 0; applyView(); }
      setup(sc, lvl);
      R.previewLive = !!opts.live;
      if (opts.zone && customMode()) { buildZoneViz(cuNodes()); zoneViz.visible = true; }
    },
    applyVideo,
    msaa: AA,
    applyColors,
    isRunning: () => R.phase === 'run' || R.phase === 'count',
    phase: () => R.phase
  };
  applyView();
  requestAnimationFrame(loop);
})();
