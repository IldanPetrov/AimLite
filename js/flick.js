// Анализ флика для Bardoz Learning. Чистая математика без Three.js — легко тестировать.
// Всё в метрах на плоскости стены (глубина dist). Сэмплы: buf = [t, x, y, v, ...], v — скорость прицела в °/с.
window.App = window.App || {};
(() => {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // На какую цель идёт перевод: из точки старта S по направлению смещения D.
  // Среди шаров в конусе ±cone берём ближайший к S. strict — без запасного варианта «наименьший угол».
  function pick(S, Dx, Dy, balls, cone = 0.14, strict = false) {
    const dl = Math.hypot(Dx, Dy);
    if (dl < 1e-6) return null;
    let best = null, bestD = 1e9, alt = null, altAng = 1e9;
    for (const b of balls) {
      const vx = b.x - S.x, vy = b.y - S.y, vl = Math.hypot(vx, vy);
      if (vl < 1e-6) continue;
      const ang = Math.acos(clamp((vx * Dx + vy * Dy) / (vl * dl), -1, 1));
      if (ang < cone && vl < bestD) { bestD = vl; best = b; }
      if (ang < altAng) { altAng = ang; alt = b; }
    }
    return best || (strict ? null : alt);
  }

  // S — где был прицел в момент прошлого выстрела, A — центр прошлой цели (начало коридора), B — центр цели, r — радиус.
  function evaluate(buf, n, S, A, B, r, opts) {
    if (n < 4) return null;
    const ux0 = B.x - S.x, uy0 = B.y - S.y, L = Math.hypot(ux0, uy0) || 1e-6, ux = ux0 / L, uy = uy0 / L;
    const ax = B.x - A.x, ay = B.y - A.y, LA = Math.hypot(ax, ay) || 1e-6, vx = ax / LA, vy = ay / LA;
    let vmax = 0, ip = 0, smax = -1e9, outLen = 0, inLen = 0, maxDev = 0, px = buf[1], py = buf[2];
    for (let i = 0; i < n; i++) {
      const x = buf[4 * i + 1], y = buf[4 * i + 2], v = buf[4 * i + 3];
      if (v > vmax) { vmax = v; ip = i; }
      const s = (x - S.x) * ux + (y - S.y) * uy;
      if (s > smax) smax = s;
      const sa = (x - A.x) * vx + (y - A.y) * vy, d = Math.abs((x - A.x) * vy - (y - A.y) * vx);
      if (sa >= 0 && sa <= LA) {
        maxDev = Math.max(maxDev, d);
        if (i > 0) { const seg = Math.hypot(x - px, y - py); if (d > r) outLen += seg; else inLen += seg; }
      }
      px = x; py = y;
    }
    if (vmax < 1) return null;
    // остановка: первый сэмпл после пика со скоростью < 12% пика (или последний)
    let is = n - 1;
    for (let i = ip; i < n; i++) if (buf[4 * i + 3] < 0.12 * vmax) { is = i; break; }
    const sx = buf[4 * is + 1], sy = buf[4 * is + 2];
    const dStop = Math.hypot(sx - B.x, sy - B.y) / r, sStop = (sx - S.x) * ux + (sy - S.y) * uy;
    // начало торможения: последний сэмпл до остановки со скоростью ≥ 70% пика
    let id = ip;
    for (let i = is; i >= ip; i--) if (buf[4 * i + 3] >= 0.7 * vmax) { id = i; break; }
    const decel = Math.hypot(buf[4 * id + 1] - B.x, buf[4 * id + 2] - B.y) / r;
    const brakeMs = (buf[4 * is] - buf[4 * id]) * 1000;
    let ir = 0;
    for (let i = 0; i < n; i++) if (buf[4 * i + 3] >= 0.3 * vmax) { ir = i; break; }
    const reactMs = buf[4 * ir] * 1000;
    const peakPos = clamp(((buf[4 * ip + 1] - S.x) * ux + (buf[4 * ip + 2] - S.y) * uy) / L, 0, 1.5);
    const flickMs = buf[4 * (n - 1)] * 1000;

    const over = smax > L + r || (sStop > L && dStop > 1);
    // недолёт — только явная остановка заметно до шара (дальше 0,8r от края), мелкий недоход не считаем
    const under = !over && sStop < L - 0.8 * r && dStop > 1.8;
    const stopScore = dStop <= 1 ? 100 * (1 - 0.5 * dStop) : Math.max(0, 50 - 25 * (dStop - 1));
    const straight = outLen + inLen > 0 ? 100 * inLen / (inLen + outLen) : 100;
    const ou = over ? Math.max(0, 40 - 15 * Math.max(0, (smax - L) / r - 1))
      : under ? Math.max(0, 50 - 10 * (dStop - 1.8)) : Math.max(stopScore, dStop <= 1.8 ? 55 : 0);
    // ---------- профили скорости по зонам ----------
    // Зона цели: до одного диаметра от края цели (3r от центра). Зона старта (для Impulse): max(3r, 30% пути) от точки выстрела.
    const ZT = 3 * r, ZS = Math.max(3 * r, 0.3 * L), H = Math.max(0.12 * vmax, 12);
    const dT = i => Math.hypot(buf[4 * i + 1] - B.x, buf[4 * i + 2] - B.y);
    const dS = i => Math.hypot(buf[4 * i + 1] - S.x, buf[4 * i + 2] - S.y);
    // Суб-движения (дофлики): после того как скорость хоть раз превысила 50% пика, каждый новый подъём на H от локального минимума.
    let started = false, peak = 0, low = Infinity, lowI = 0, falling = false, corrIn = 0, corrOut = 0;
    let runMax = 0, maxDrop = 0, exitMax = -1, lateRise = 0;
    for (let i = 0; i < n; i++) {
      const v = buf[4 * i + 3], inT = dT(i) <= ZT;
      if (!started) { runMax = Math.max(runMax, v); if (v >= 0.5 * vmax) { started = true; peak = v; } else continue; }
      // просадка скорости вне зоны цели (Precise): насколько упала ниже набранного максимума
      if (!inT) { runMax = Math.max(runMax, v); maxDrop = Math.max(maxDrop, 1 - v / runMax); }
      // разгон после выхода из зоны старта (Impulse)
      if (exitMax < 0 && dS(i) > ZS) exitMax = runMax;
      if (exitMax >= 0 && !inT) lateRise = Math.max(lateRise, (v - exitMax) / vmax);
      // дофлик = спад на H от пика и новый подъём на H от минимума
      if (!falling) { if (v > peak) peak = v; else if (v < peak - H) { falling = true; low = v; lowI = i; } }
      else if (v < low) { low = v; lowI = i; }
      else if (v > low + H) { if (dT(lowI) <= ZT * 1.3) corrIn++; else corrOut++; falling = false; peak = v; }
    }
    if (exitMax < 0) exitMax = runMax;
    // Next Target Impulse: разгон в зоне старта, без нового разгона в пути, у цели одно добивание можно.
    const accelEarly = clamp((exitMax / vmax - 0.6) / 0.3, 0, 1) * 100;
    const noLate = (1 - clamp((lateRise - 0.08) / 0.3, 0, 1)) * 100;
    const reactPen = Math.max(0, reactMs - 250) * 0.2;
    const impCorr = corrOut * 45 + Math.max(0, corrIn - 1) * 40;
    const impulse = clamp(0.5 * accelEarly + 0.3 * noLate + 0.2 * stopScore - impCorr - reactPen, 0, 100);
    // Precise Flick: до зоны цели скорость не проседает (до 8% можно), тормозить только в зоне, без дофликов вообще.
    const noDrop = (1 - clamp((maxDrop - 0.08) / 0.27, 0, 1)) * 100;
    const precCorr = corrOut * 50 + corrIn * 35;
    const precise = clamp(0.6 * noDrop + 0.4 * stopScore - precCorr, 0, 100);
    const prof = { accelEarly, noLate, reactPen, corrIn, corrOut, maxDrop, noDrop };

    // Очки: доля пути внутри коридора × среднее остальных включённых оценок.
    // 20% пути вне прямой → не больше 0,8 от очков за флик.
    const parts = [];
    if (opts.ou) parts.push(ou);
    if (opts.profile === 'impulse') parts.push(impulse);
    if (opts.profile === 'precise') parts.push(precise);
    const rest = parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length / 100 : 1;
    const q = (opts.line ? straight / 100 : 1) * rest;
    return { q, sx, sy, prof, straight, maxDev: maxDev / r, over, under, dStop, stopScore, ou, decel, brakeMs, reactMs, peakPos, impulse, precise, flickMs, vmax };
  }

  // Главная ошибка флика — одним словом, с цветом и ключом звука.
  function verdict(m, o) {
    if (o.ou && m.over) return { key: 'over', text: 'ПЕРЕЛЁТ', color: '#ff8a3d' };
    if (o.ou && m.under) return { key: 'under', text: 'НЕДОЛЁТ', color: '#ffd166' };
    if (o.line && m.straight < 75) return { key: 'crooked', text: 'КРИВО', color: '#c084fc' };
    const P = (t) => ({ key: 'profile', text: t, color: '#f472b6' }), f = m.prof;
    if (o.profile === 'impulse' && m.impulse < 60) {
      if (f.corrOut > 0) return P('ДОФЛИК В ПУТИ');
      if (f.corrIn > 1) return P('ДВА ДОБИВАНИЯ');
      if (f.reactPen > 10) return P('МЕДЛЕННЫЙ СТАРТ');
      if (f.accelEarly < 60) return P('ПОЗДНИЙ РАЗГОН');
      return P('РАЗГОН В ПУТИ');
    }
    if (o.profile === 'precise' && m.precise < 60) {
      if (f.corrOut + f.corrIn > 0) return P('ДОФЛИК');
      if (f.noDrop < 60) return P('ПРОСЕЛ ПО СКОРОСТИ');
      return P('СТОП НЕ В ЦЕНТРЕ');
    }
    if (o.ou && m.dStop > 0.75) return { key: 'ok', text: 'НЕ В ЦЕНТР', color: '#9ae6b4' };
    return m.q >= 0.85 ? { key: 'perfect', text: 'ЧИСТО', color: '#34d399' } : { key: 'ok', text: 'НОРМ', color: '#9ae6b4' };
  }

  App.FLICK = { pick, evaluate, verdict };
})();
