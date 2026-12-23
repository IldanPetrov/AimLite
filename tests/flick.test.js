// Тесты разбора фликов (js/flick.js) на синтетических движениях прицела. Запуск: node tests/flick.test.js
'use strict';
const assert = require('assert');
global.window = global;
require('../js/flick.js');
const F = window.App.FLICK;

const DIST = 40, R = 0.25, S = { x: 0, y: 0 }, B = { x: 6, y: 2 }, HZ = 165;
const OPTS = { line: true, ou: true, profile: 'precise' };
const L = Math.hypot(B.x, B.y), UX = B.x / L, UY = B.y / L;

// Буфер [t, x, y, v°/с] из функции положения f(u), u — доля времени 0..1, плюс 80 мс стоянки в конце.
function byTime(f, T = 0.4) {
  const N = Math.round(T * HZ), pts = [];
  for (let i = 0; i <= N + 13; i++) { const u = Math.min(1, i / N); pts.push([i / HZ, ...f(u)]); }
  return toBuf(pts);
}
// Буфер из профиля скорости по доле пути: v(доля) в м/с вдоль прямой S→B.
function byDistance(vOf) {
  const pts = [[0, 0, 0]]; let d = 0, t = 0;
  while (d < L && t < 2) { d += vOf(d / L) / HZ; t += 1 / HZ; const k = Math.min(d, L); pts.push([t, k * UX, k * UY]); }
  for (let i = 0; i < 12; i++) { t += 1 / HZ; pts.push([t, B.x, B.y]); }
  return toBuf(pts);
}
function toBuf(pts) {
  const buf = new Float32Array(pts.length * 4); let ev = 0;
  pts.forEach((p, i) => {
    buf[4 * i] = p[0]; buf[4 * i + 1] = p[1]; buf[4 * i + 2] = p[2];
    if (i) { const v = Math.hypot(p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]) / (p[0] - pts[i - 1][0]) / DIST * 57.2958; ev = ev ? ev + (v - ev) * 0.6 : v; }
    buf[4 * i + 3] = ev;
  });
  return [buf, pts.length];
}
const mj = u => 10 * u ** 3 - 15 * u ** 4 + 6 * u ** 5;   // минимальный рывок — «человеческий» плавный флик
const line = k => u => [B.x * k(u), B.y * k(u)];
const run = ([buf, n], opts = OPTS) => F.evaluate(buf, n, S, S, B, R, opts);

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok  ', name); }

test('выбор цели: ближайшая в узком конусе', () => {
  const balls = [{ x: 6, y: 2, id: 'far' }, { x: 3, y: 1, id: 'near' }, { x: -4, y: 0, id: 'back' }];
  assert.strictEqual(F.pick(S, 1, 0.33, balls, 8 * Math.PI / 180, true).id, 'near');
  assert.strictEqual(F.pick(S, 0, 1, balls, 8 * Math.PI / 180, true), null, 'вне конуса цели нет');
});

test('ровный флик: в коридоре, без перелёта и недолёта, стоп в центре', () => {
  const m = run(byTime(line(mj)));
  assert.ok(m.straight > 95, 'прямая ' + m.straight);
  assert.ok(!m.over && !m.under);
  assert.ok(m.dStop < 0.5, 'стоп ' + m.dStop);
});

test('дуга: низкая доля пути в коридоре и вердикт КРИВО', () => {
  const m = run(byTime(u => { const s = mj(u); return [B.x * s - 0.36 * Math.sin(Math.PI * s), B.y * s + 1.2 * Math.sin(Math.PI * s)]; }));
  assert.ok(m.straight < 50, 'прямая ' + m.straight);
  assert.strictEqual(F.verdict(m, OPTS).text, 'КРИВО');
});

test('перелёт и недолёт распознаются', () => {
  assert.ok(run(byTime(line(u => Math.min(mj(u) * 1.25, 1.25)))).over, 'перелёт');
  assert.ok(run(byTime(line(u => mj(u) * 0.8))).under, 'недолёт');
});

test('очки: доля пути вне прямой снижает итог пропорционально', () => {
  const m = run(byTime(line(mj)), { line: true, ou: false, profile: 'none' });
  assert.ok(Math.abs(m.q - m.straight / 100) < 1e-9);
});

test('Precise Flick: эталон высоко, флик в два приёма — ноль', () => {
  const zt = 3 * R / L;
  const good = run(byDistance(f => f < 0.5 ? 2 + 18 * f / 0.5 : f < 1 - zt * 0.8 ? 20 : Math.max(0.3, 20 * (1 - f) / (zt * 0.8))));
  assert.ok(good.precise > 85, 'precise ' + good.precise);
  const two = run(byTime(line(u => u < 0.6 ? 0.8 * mj(u / 0.6) : 0.8 + 0.2 * mj((u - 0.6) / 0.4))));
  assert.ok(two.precise < 10, 'два приёма ' + two.precise);
  assert.ok(two.prof.corrOut + two.prof.corrIn >= 1, 'дофлик найден');
});

test('Next Target Impulse: эталон высоко, поздний разгон — низко', () => {
  const imp = run(byDistance(f => f < 0.25 ? 2 + 28 * f / 0.25 : Math.max(0.6, 30 * (1 - (f - 0.25) / 0.75) ** 1.2)));
  assert.ok(imp.impulse > 70, 'impulse ' + imp.impulse);
  const late = run(byTime(line(u => u < 0.5 ? 0.2 * u / 0.5 : 0.2 + 0.8 * mj((u - 0.5) / 0.5))));
  assert.ok(late.impulse < 40, 'поздний разгон ' + late.impulse);
});

console.log(`\n${passed} тестов пройдено`);
