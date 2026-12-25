// Тесты конструктора сценариев (js/custom.js): очистка параметров и обмен кодом. Запуск: node tests/custom.test.js
'use strict';
const assert = require('assert');
global.window = global;
window.App = { state: { custom: [] }, SCENARIOS: [] };
require('../js/custom.js');
const CR = window.App.CREATOR;
let n = 0;
const test = (name, f) => { f(); n++; console.log('ok —', name); };

test('пустые параметры дают значения по умолчанию', () => {
  assert.deepStrictEqual(CR.sanitize({}), CR.DEFAULTS);
  assert.deepStrictEqual(CR.sanitize(null), CR.DEFAULTS);
});
test('числа зажимаются в допустимые пределы, мусор отбрасывается', () => {
  const p = CR.sanitize({ count: 99, rad: -1, dist: 'abc', map: 'moon', move: 'teleport', shield: 'yes', taps: 2.6 });
  assert.strictEqual(p.count, 6);
  assert.strictEqual(p.rad, 0.1);
  assert.strictEqual(p.dist, CR.DEFAULTS.dist);
  assert.strictEqual(p.map, CR.DEFAULTS.map);
  assert.strictEqual(p.move, CR.DEFAULTS.move);
  assert.strictEqual(p.shield, false);
  assert.strictEqual(p.taps, 3);
});
test('у тапа не бывает бесконечного HP', () => {
  assert.strictEqual(CR.sanitize({ type: 'tap', inf: true }).inf, false);
});
test('код сценария проходит туда и обратно, включая кириллицу', () => {
  const c = { name: 'Щит → тап', dur: 120, params: CR.sanitize({ map: 'tunnel', shield: true, shType: 'tap', shTaps: 3, count: 4 }) };
  const d = CR.decode(CR.encode(c));
  assert.strictEqual(d.name, c.name);
  assert.strictEqual(d.dur, 120);
  assert.deepStrictEqual(d.params, c.params);
});
test('битый или чужой код не загружается', () => {
  assert.strictEqual(CR.decode('просто текст'), null);
  assert.strictEqual(CR.decode('AIMLITE1:%%%'), null);
});
test('каждый шаблон даёт валидный сценарий с описанием', () => {
  for (const t of CR.TEMPLATES) {
    const p = CR.sanitize(t.p);
    for (const k of Object.keys(t.p)) assert.strictEqual(p[k], t.p[k], `${t.name}: ${k}`);
    assert.ok(CR.describe(p).length > 10);
  }
});
test('очки: бесконечное HP — проценты, со штрафом — очки, иначе убийства', () => {
  assert.strictEqual(CR.unit(CR.sanitize({ inf: true })), '%');
  assert.strictEqual(CR.unit(CR.sanitize({ type: 'tap', penalty: 1 })), ' оч.');
  assert.strictEqual(CR.unit(CR.sanitize({ type: 'track' })), ' уб.');
});
test('сценарии 1.1.0 с отдалением открываются с включённой прогрессией', () => {
  assert.strictEqual(CR.sanitize({ distStep: 2, distMax: 70 }).progDist, true);
  assert.strictEqual(CR.sanitize({ distStep: 0 }).progDist, false);
  assert.strictEqual(CR.sanitize({ distStep: 2, progDist: false }).progDist, false);
});
test('сетка и тапы на добивание округляются до целых', () => {
  const p = CR.sanitize({ gridCols: 4.6, gridRows: 0, winTaps: 1.2 });
  assert.deepStrictEqual([p.gridCols, p.gridRows, p.winTaps], [5, 1, 1]);
});
test('форма зоны и анимации проходят проверку', () => {
  assert.strictEqual(CR.sanitize({ zoneShape: 'torus' }).zoneShape, 'plane');
  const p = CR.sanitize({ zoneShape: 'sphere', arcW: 999, arcH: 500, sizeAnim: true, distDelta: -500 });
  assert.deepStrictEqual([p.zoneShape, p.arcW, p.arcH, p.sizeAnim, p.distDelta], ['sphere', 360, 170, true, -100]);
  assert.ok(/сфера 360×170°/.test(CR.describe(p)));
});
test('волны, разброс и категория в коде сценария', () => {
  const p = CR.sanitize({ waveRespawn: true, waveDelay: 9, radVar: 120 });
  assert.deepStrictEqual([p.waveRespawn, p.waveDelay, p.radVar], [true, 5, 80]);
  const d = CR.decode(CR.encode({ name: 'x', dur: 60, cat: 'sflick', params: p }));
  assert.strictEqual(d.cat, 'sflick');
});
console.log(`\n${n} тестов пройдено`);
