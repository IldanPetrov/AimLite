// Модели движения цели в плоскости (x, y). Каждая функция меняет только курс шара (hx, hy);
// сдвиг на скорость и отскок от стен делает game.js.
// c = { dt, P: {x, y, valid} — точка прицела на глубине шара, vc: {x, y} — скорость прицела там же,
//       hit — шар сейчас под прицелом, p — параметры уровня }
(() => {
  const rand = (a, b) => a + Math.random() * (b - a);
  const norm = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const HORIZ = ['strafe', 'hit', 'bias', 'sweepH'];

  function steer(b, tx, ty, rate, dt) {
    const a = Math.atan2(b.hy, b.hx);
    let d = Math.atan2(ty, tx) - a;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    const m = rate * dt;
    d = Math.max(-m, Math.min(m, d));
    b.hx = Math.cos(a + d); b.hy = Math.sin(a + d);
  }
  // Обновляет направление «от прицела к цели» (dx, dy); возвращает расстояние или -1.
  function away(b, c) {
    if (!c.P.valid) return -1;
    const ex = b.x - c.P.x, ey = b.y - c.P.y, el = Math.hypot(ex, ey);
    if (el > c.p.rad * 0.12) { b.dx = ex / el; b.dy = ey / el; }
    return el;
  }
  // Скорость мыши, отражённая от линии прицел→цель (механика «палки»).
  function reflect(b, c) {
    const nx = -b.dy, ny = b.dx;
    const a = c.vc.x * b.dx + c.vc.y * b.dy, q = c.vc.x * nx + c.vc.y * ny;
    return [a * b.dx - q * nx, a * b.dy - q * ny];
  }

  const step = {
    straight() {},                       // без смены курса (улетающая цель Breakaway)
    strafe(b, c) { b.timer -= c.dt; if (b.timer <= 0) { b.hx = -b.hx; b.timer = rand(0.3, 1.1); } },
    hit(b, c) {
      b.timer -= c.dt; b.cool -= c.dt;
      b.dmg = c.hit ? b.dmg + c.dt : Math.max(0, b.dmg - c.dt * 0.5);
      if (b.dmg >= 0.2 / c.p.react && b.cool <= 0) { b.hx = -b.hx; b.dmg = 0; b.cool = 0.35; b.timer = rand(0.6, 1.4); }
      if (b.timer <= 0) { b.hx = -b.hx; b.timer = rand(0.6, 1.4); }
    },
    bias(b, c) {
      b.gt -= c.dt;
      if (b.gt <= 0) { b.g = -b.g; b.gt = rand(2, 4); b.hx = b.g; b.timer = rand(0.35, 0.9); }
      b.timer -= c.dt;
      if (b.timer <= 0) {
        if (b.hx === b.g) { b.hx = -b.g; b.timer = rand(0.12, 0.3); } else { b.hx = b.g; b.timer = rand(0.35, 0.9); }
      }
    },
    wander(b, c) {
      b.timer -= c.dt;
      if (b.timer <= 0) { b.omega = rand(-3.2, 3.2); b.timer = rand(0.4, 1.2); }
      const a = Math.atan2(b.hy, b.hx) + b.omega * c.dt;
      b.hx = Math.cos(a); b.hy = Math.sin(a);
    },
    repel(b, c) { if (away(b, c) >= 0) steer(b, b.dx, b.dy, 9 * c.p.react, c.dt); },
    stick(b, c) {
      if (away(b, c) < 0) return;
      const [rx, ry] = reflect(b, c), k = 0.8 * c.p.react;
      [b.hx, b.hy] = norm(b.hx + k * c.dt * rx, b.hy + k * c.dt * ry);
    },
    counter(b, c) {
      if (!c.P.valid) return;
      const k = 0.8 * c.p.react;
      [b.hx, b.hy] = norm(b.hx - k * c.dt * c.vc.x, b.hy - k * c.dt * c.vc.y);
    },
    // Маятник: постоянная скорость, разворот только у края зоны (влево-вправо или вверх-вниз).
    sweepH(b) { b.hy = 0; b.hx = b.hx < 0 ? -1 : 1; },
    sweepV(b) { b.hx = 0; b.hy = b.hy < 0 ? -1 : 1; },
    // Попкорн: шар подпрыгивает от низа зоны на случайную высоту и падает под «гравитацией».
    // Скорость из настроек — горизонтальная; g растёт вместе с ней, чтобы прыжки не тянулись.
    popcorn(b, c) {
      const s = Math.max(0.1, b.spd != null ? b.spd : c.p.speed);
      b.vy -= b.g * c.dt;
      b.hx = b.vx / s; b.hy = b.vy / s;
    },
    // Гибрид: лёгкий рандом всегда, бегство от прицела усиливается, когда прицел близко,
    // палка — движения мыши отклоняют курс.
    hybrid(b, c) {
      b.nt -= c.dt;
      if (b.nt <= 0) { b.nw = rand(-2.5, 2.5); b.nt = rand(0.5, 1.4); }
      b.nth += b.nw * c.dt;
      let wx = Math.cos(b.nth) * 0.45, wy = Math.sin(b.nth) * 0.45;
      const el = away(b, c);
      if (el >= 0) {
        const prox = Math.exp(-el / (5 * c.p.rad)), rep = 0.25 + 1.2 * prox;
        wx += b.dx * rep; wy += b.dy * rep;
        const [rx, ry] = reflect(b, c), rm = Math.hypot(rx, ry);
        if (rm > 0.2) { const w = Math.min(rm / c.p.speed, 2) * (0.3 + 0.7 * prox); wx += rx / rm * w; wy += ry / rm * w; }
      }
      if (Math.hypot(wx, wy) > 1e-3) steer(b, wx, wy, 6 * c.p.react, c.dt);
    }
  };

  function init(b, id) {
    b.timer = rand(0.3, 1.1); b.omega = 0; b.dmg = 0; b.cool = 0; b.gt = rand(2, 4); b.nt = 0; b.nw = 0;
    if (id === 'popcorn') { b.vx = 0; b.vy = 0; b.g = 0; b.hx = 0; b.hy = 0; b.pop = true; return; }
    if (id === 'sweepV') { b.hx = 0; b.hy = Math.random() < 0.5 ? 1 : -1; b.dx = 0; b.dy = b.hy; return; }
    if (HORIZ.includes(id)) { b.hx = Math.random() < 0.5 ? 1 : -1; b.hy = 0; b.g = b.hx; b.dx = b.hx; b.dy = 0; }
    else { const a = Math.random() * Math.PI * 2; b.hx = Math.cos(a); b.hy = Math.sin(a); b.dx = b.hx; b.dy = b.hy; b.nth = a; }
  }
  // Вызывается при отскоке от боковой стены; side = направление после отскока (+1 / -1).
  function wall(b, id, side) {
    if (id === 'strafe') b.timer = rand(0.3, 1.1);
    if (id === 'bias') { b.g = side; b.gt = rand(2, 4); }
    if (id === 'popcorn') b.vx = side * Math.abs(b.vx);
  }

  // Отскок от низа (side = +1) или верха (side = -1) зоны. H — высота зоны, s — скорость шара.
  function wallY(b, id, side, H, s) {
    if (id !== 'popcorn') return;
    if (side > 0) {                          // новый прыжок: высота 55–100% зоны, время подъёма ~0,7–1 с при скорости 4 м/с
      const h = H * rand(0.5, 1), T = rand(0.9, 1.3) * 4 / Math.max(1, s);
      b.g = 2 * h / (T * T); b.vy = b.g * T; b.vx = rand(-1, 1) * s;
    } else b.vy = -Math.abs(b.vy);
  }
  // Первый кадр попкорна: шар стартует прыжком с текущей точки.
  function popStart(b, H, s) { if (b.pop) { b.pop = false; wallY(b, 'popcorn', 1, H * 0.6, s); } }

  App.PAT = { step, init, wall, wallY, popStart, horizontal: id => HORIZ.includes(id) };
})();
