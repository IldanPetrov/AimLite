// Конструктор сценариев: карты, параметры, шаблоны и обмен сценариями кодом.
// Сценарии игрока лежат в App.state.custom = [{ id: 'c-…', name, params, dur }] и превращаются
// в обычные объекты сценария с kind: 'custom' (логика — customTick/customShot в game.js).
(() => {
  const st = App.state;

  // Карты. box — прямоугольное сечение (ширина × высота, м); остальные строятся в game.js по id.
  const MAPS = [
    { id: 'corridor', name: 'Коридор', desc: 'Квадратный коридор 50×50 м', box: [50, 50], back: true },
    { id: 'hall', name: 'Зал', desc: 'Широкий и низкий: 100×30 м', box: [100, 30], back: true },
    { id: 'box', name: 'Коробка', desc: 'Свои ширина и высота', box: null, back: true },
    { id: 'tunnel', name: 'Тоннель', desc: 'Круглая труба Ø 50 м с кольцами', back: true },
    { id: 'wall', name: 'Стена', desc: 'Пол и дальняя стена, по бокам пусто', back: true },
    { id: 'field', name: 'Поле', desc: 'Пол-сетка до горизонта', back: false },
    { id: 'void', name: 'Космос', desc: 'Только звёзды вокруг', back: false }
  ];
  const MOVES = [
    ['static', 'Статичные'], ['strafe', 'Стрейфы'], ['wander', 'Плавный рандом'], ['hybrid', 'Гибрид'],
    ['stick', 'Палка'], ['repel', 'Убегает от прицела'], ['bias', 'Глобальный уклон'],
    ['sweepH', 'Маятник ↔'], ['sweepV', 'Маятник ↕'], ['popcorn', 'Попкорн']
  ];
  // Убраны из меню, но старые сценарии с ними продолжают работать.
  const LEGACY_MOVES = [['counter', 'Против мыши'], ['hit', 'Разворот при попадании']];
  const REACTIVE = ['hybrid', 'stick', 'repel', 'counter', 'hit'];

  const DEFAULTS = {
    map: 'corridor', wallD: 100, mapW: 60, mapH: 40,
    count: 2, rad: 0.5, dist: 15, gridOn: false, gridCols: 4, gridRows: 3, radVar: 0, speedVar: 0, waveRespawn: false, waveDelay: 0.5,
    move: 'wander', speed: 4, react: 1, zoneShape: 'plane', zoneW: 50, zoneH: 20, arcW: 180, cylH: 10, arcH: 60,
    type: 'track', inf: false, ttk: 1, taps: 1, regen: false, regenRate: 0.5, regenDelay: 0.5, hoverTap: false,
    sizeAnim: false, sizeTo: 0.15, sizeSpeed: 0.15, sizeDie: true, distAnim: false, distDelta: -20, distSpeed: 5, distDie: true,
    shield: false, shType: 'track', shT: 0.5, shTaps: 2, shRegen: true, shRegenRate: 1, shRegenDelay: 0.3, window: 0,
    winTaps: 0, oneActive: false, life: 0, respawn: 0, penalty: 0, missBreak: false, showHp: true,
    shMoveOn: false, shMove: 'wander', shSpeed: 4, fromCenter: false, cover: false, coverK: 3.5, learn: false,
    lrLine: true, lrOu: true, lrTrace: true, lrProf: 'none',
    progDist: false, distStep: 2, distMax: 60, progShrink: false, shrinkPct: 4, radMin: 0.15, progSpeed: false, speedStep: 0.4, speedMax: 12
  };

  // Числовые параметры: sec — раздел редактора, show(p) — когда поле имеет смысл.
  const hasTap = p => !p.inf && (p.type === 'tap' || (p.shield && p.shType === 'tap'));
  const NUM = [
    { k: 'wallD', sec: 'map', label: 'Дальняя стена, м', min: 30, max: 300, step: 5, show: p => (MAPS.find(m => m.id === p.map) || {}).back },
    { k: 'mapW', sec: 'map', label: 'Ширина, м', min: 10, max: 200, step: 5, show: p => p.map === 'box' },
    { k: 'mapH', sec: 'map', label: 'Высота, м', min: 10, max: 100, step: 5, show: p => p.map === 'box' },
    { k: 'count', sec: 'tg', label: 'Число шаров', min: 1, max: 6, step: 1 },
    { k: 'rad', sec: 'tg', label: 'Радиус шара, м', min: 0.1, max: 3, step: 0.05 },
    { k: 'dist', sec: 'tg', label: 'Дистанция, м', min: 5, max: 150, step: 1 },
    { k: 'radVar', sec: 'tg', label: 'Разброс радиуса, ± %', min: 0, max: 80, step: 5 },
    { k: 'speedVar', sec: 'mv', label: 'Разброс скорости, ± %', min: 0, max: 80, step: 5, show: p => p.move !== 'static' },
    { k: 'waveDelay', sec: 'rl', label: 'Пауза перед новой волной, с', min: 0, max: 5, step: 0.1, show: p => p.waveRespawn && p.count > 1 },
    { k: 'gridCols', sec: 'grid', label: 'Столбцов', min: 1, max: 12, step: 1, show: p => p.gridOn },
    { k: 'gridRows', sec: 'grid', label: 'Строк', min: 1, max: 12, step: 1, show: p => p.gridOn },
    { k: 'speed', sec: 'mv', label: 'Скорость, м/с', min: 0.5, max: 15, step: 0.5, show: p => p.move !== 'static' },
    { k: 'react', sec: 'mv', label: 'Реакция на мышь', min: 0.1, max: 5, step: 0.1, show: p => REACTIVE.includes(p.move) },
    { k: 'zoneW', sec: 'mv', label: 'Зона по ширине, °', min: 5, max: 120, step: 5, show: p => p.zoneShape === 'plane' },
    { k: 'zoneH', sec: 'mv', label: 'Зона по высоте, °', min: 3, max: 80, step: 1, show: p => p.zoneShape === 'plane' },
    { k: 'arcW', sec: 'mv', label: 'Угол слева направо, ° (360 — по кругу)', min: 10, max: 360, step: 10, show: p => p.zoneShape !== 'plane' },
    { k: 'cylH', sec: 'mv', label: 'Высота зоны, м', min: 1, max: 60, step: 1, show: p => p.zoneShape === 'cyl' },
    { k: 'arcH', sec: 'mv', label: 'Угол сверху вниз, °', min: 5, max: 170, step: 5, show: p => p.zoneShape === 'sphere' },
    { k: 'ttk', sec: 'hp', label: 'Трекинг до убийства, с', min: 0.1, max: 10, step: 0.1, show: p => p.type === 'track' && !p.inf },
    { k: 'taps', sec: 'hp', label: 'Тапов до убийства', min: 1, max: 10, step: 1, show: p => p.type === 'tap' },
    { k: 'regenRate', sec: 'hp', label: 'Реген, доля HP в секунду', min: 0.05, max: 3, step: 0.05, show: p => p.regen && !p.inf },
    { k: 'regenDelay', sec: 'hp', label: 'Реген начинается через, с', min: 0, max: 5, step: 0.1, show: p => p.regen && !p.inf },
    { k: 'shT', sec: 'sh', label: 'Трекинг до снятия щита, с', min: 0.1, max: 10, step: 0.05, show: p => p.shield && p.shType === 'track' },
    { k: 'shTaps', sec: 'sh', label: 'Тапов до снятия щита', min: 1, max: 10, step: 1, show: p => p.shield && p.shType === 'tap' },
    { k: 'shSpeed', sec: 'sh', label: 'Скорость под щитом, м/с', min: 0, max: 15, step: 0.5, show: p => p.shield && p.shMoveOn && p.shMove !== 'static' },
    { k: 'coverK', sec: 'ctr', label: 'Радиус стенки, в радиусах шара', min: 1.5, max: 10, step: 0.5, show: p => p.cover },
    { k: 'shRegenRate', sec: 'sh', label: 'Реген щита, доля в секунду', min: 0.05, max: 3, step: 0.05, show: p => p.shield && p.shRegen },
    { k: 'shRegenDelay', sec: 'sh', label: 'Реген щита через, с', min: 0, max: 5, step: 0.1, show: p => p.shield && p.shRegen },
    { k: 'window', sec: 'sh', label: 'Окно на добивание после щита, с (0 — без ограничения)', min: 0, max: 5, step: 0.1, show: p => p.shield },
    { k: 'winTaps', sec: 'sh', label: 'Тапов на добивание после щита (0 — без ограничения)', min: 0, max: 10, step: 1, show: p => p.shield && p.type === 'tap' },
    { k: 'sizeTo', sec: 'anim', label: 'Радиус в конце, м', min: 0.05, max: 4, step: 0.05, show: p => p.sizeAnim },
    { k: 'sizeSpeed', sec: 'anim', label: 'Скорость изменения радиуса, м/с', min: 0.02, max: 3, step: 0.01, show: p => p.sizeAnim },
    { k: 'distDelta', sec: 'anim', label: 'Сдвиг дистанции, м (минус — приближается)', min: -100, max: 100, step: 1, show: p => p.distAnim },
    { k: 'distSpeed', sec: 'anim', label: 'Скорость сдвига, м/с', min: 0.5, max: 30, step: 0.5, show: p => p.distAnim },
    { k: 'life', sec: 'rl', label: 'Время жизни цели, с (0 — без ограничения)', min: 0, max: 30, step: 0.5, show: p => !p.inf },
    { k: 'respawn', sec: 'rl', label: 'Задержка появления новой цели, с', min: 0, max: 3, step: 0.1, show: p => !(p.waveRespawn && p.count > 1) },
    { k: 'penalty', sec: 'rl', label: 'Штраф за промах, очков', min: 0, max: 5, step: 0.5, show: hasTap },
    { k: 'distStep', sec: 'pg', label: 'Отдалять на, м за убийство', min: 0.5, max: 10, step: 0.5, show: p => p.progDist },
    { k: 'distMax', sec: 'pg', label: 'Не дальше, м', min: 10, max: 200, step: 5, show: p => p.progDist },
    { k: 'shrinkPct', sec: 'pg', label: 'Уменьшать на, % за убийство', min: 0.1, max: 25, step: 0.1, show: p => p.progShrink },
    { k: 'radMin', sec: 'pg', label: 'Не меньше, м', min: 0.05, max: 2, step: 0.05, show: p => p.progShrink },
    { k: 'speedStep', sec: 'pg', label: 'Ускорять на, м/с за убийство', min: 0.1, max: 3, step: 0.1, show: p => p.progSpeed && p.move !== 'static' },
    { k: 'speedMax', sec: 'pg', label: 'Не быстрее, м/с', min: 1, max: 25, step: 0.5, show: p => p.progSpeed && p.move !== 'static' }
  ];
  const ZONES = [['plane', 'Плоскость', 'Стенка на дистанции'], ['cyl', 'Цилиндр', 'Дуга вокруг тебя: угол и высота'], ['sphere', 'Сфера', 'Участок сферы: углы по горизонтали и вертикали']];
  const ENUMS = { map: MAPS.map(m => m.id), move: MOVES.concat(LEGACY_MOVES).map(m => m[0]), shMove: MOVES.concat(LEGACY_MOVES).map(m => m[0]), type: ['track', 'tap'], shType: ['track', 'tap'], zoneShape: ZONES.map(z => z[0]), lrProf: ['none', 'impulse', 'precise'] };
  const BOOLS = ['inf', 'regen', 'shield', 'shRegen', 'oneActive', 'missBreak', 'gridOn', 'progDist', 'progShrink', 'progSpeed', 'hoverTap', 'sizeAnim', 'sizeDie', 'distAnim', 'distDie', 'waveRespawn', 'showHp', 'shMoveOn', 'fromCenter', 'cover', 'learn', 'lrLine', 'lrOu', 'lrTrace'];

  // Приводит любые входные данные (в том числе из чужого кода сценария) к допустимым параметрам.
  function sanitize(src) {
    const p = Object.assign({}, DEFAULTS);
    src = src && typeof src === 'object' ? src : {};
    for (const q of NUM) { const v = parseFloat(src[q.k]); if (isFinite(v)) p[q.k] = Math.min(q.max, Math.max(q.min, v)); }
    for (const k in ENUMS) if (ENUMS[k].includes(src[k])) p[k] = src[k];
    for (const k of BOOLS) if (typeof src[k] === 'boolean') p[k] = src[k];
    // сценарии версии 1.1.0: отдаление включалось шагом > 0
    if (typeof src.progDist !== 'boolean' && parseFloat(src.distStep) > 0) p.progDist = true;
    if (p.type === 'tap') p.inf = false;
    for (const k of ['count', 'taps', 'shTaps', 'winTaps', 'gridCols', 'gridRows']) p[k] = Math.round(p[k]);
    return p;
  }

  const TEMPLATES = [
    { name: 'Трекинг', d: 'Один шар, бесконечное HP, счёт — время на цели', p: { count: 1, move: 'hybrid', type: 'track', inf: true, dist: 15, rad: 0.5 } },
    { name: 'Флики', d: '3 статичных шара на стене, один тап', p: { map: 'wall', wallD: 40, count: 3, move: 'static', type: 'tap', taps: 1, dist: 30, rad: 0.4, zoneW: 60, zoneH: 26, penalty: 1 } },
    { name: 'Гридшот', d: '3 шара в узлах сетки 5×5, промах ломает ближайший', p: { map: 'wall', wallD: 30, count: 3, move: 'static', type: 'tap', taps: 1, dist: 25, rad: 0.7, zoneW: 40, zoneH: 30, gridOn: true, gridCols: 5, gridRows: 5, missBreak: true } },
    { name: 'Щит → тап', d: 'Как Switch Track: сними щит трекингом, добей одним тапом', p: { count: 2, oneActive: true, move: 'wander', type: 'tap', taps: 1, shield: true, shType: 'track', shT: 0.5, window: 1, winTaps: 1, dist: 10, progDist: true, distStep: 2, distMax: 70 } },
    { name: 'Танки', d: 'Два шара с регеном, убийство отодвигает цели', p: { count: 2, move: 'hybrid', type: 'track', ttk: 1.2, regen: true, regenRate: 0.5, dist: 10, progDist: true, distStep: 2.5, distMax: 80 } },
    { name: 'Броня', d: 'Щит снимается тапами, ядро — трекингом', p: { map: 'hall', count: 1, move: 'strafe', speed: 5, type: 'track', ttk: 0.8, shield: true, shType: 'tap', shTaps: 3, shRegen: true, dist: 20 } },
    { name: 'Таймер', d: 'Шары живут 2 с, бей тапом пока не исчезли', p: { map: 'tunnel', count: 4, move: 'wander', speed: 3, type: 'tap', taps: 1, life: 2, dist: 25, rad: 0.45, penalty: 0.5 } },
    { name: 'Сфера 360°', d: 'Трекинг цели, которая облетает тебя по кругу', p: { map: 'void', count: 1, move: 'wander', speed: 4, type: 'track', inf: true, dist: 12, rad: 0.6, zoneShape: 'sphere', arcW: 360, arcH: 60 } },
    { name: 'Тающие цели', d: 'Шар уменьшается и исчезает — успей дотрекать', p: { count: 2, move: 'wander', speed: 3, type: 'track', ttk: 0.8, dist: 15, rad: 0.9, sizeAnim: true, sizeTo: 0.15, sizeSpeed: 0.18, sizeDie: true } },
    { name: 'Нарастание', d: 'Каждое убийство: шар меньше и быстрее, ошибка откатывает', p: { map: 'hall', count: 1, move: 'hybrid', speed: 3, type: 'track', ttk: 0.7, dist: 18, rad: 0.7, progShrink: true, shrinkPct: 5, radMin: 0.2, progSpeed: true, speedStep: 0.5, speedMax: 12, life: 6 } }
  ];

  const moveName = id => (MOVES.concat(LEGACY_MOVES).find(m => m[0] === id) || ['', id])[1];
  // Разбор флика (как в Bardoz Learning) — только для тап-целей на плоской зоне.
  const canLearn = p => hasTap(p) && p.zoneShape === 'plane';
  const mapOf = id => MAPS.find(m => m.id === id) || MAPS[0];
  const n = v => String(+(+v).toFixed(2)).replace('.', ',');
  function describe(p) {
    const m = mapOf(p.map), bits = [];
    bits.push(`${m.name}${m.id === 'box' ? ` ${p.mapW}×${p.mapH} м` : ''}${m.back ? `, стена ${p.wallD} м` : ''}`);
    bits.push(`${p.count} ${p.count === 1 ? 'шар' : p.count < 5 ? 'шара' : 'шаров'} ${n(p.rad)} м на ${n(p.dist)} м`);
    if (p.gridOn) bits.push(`сетка ${p.gridCols}×${p.gridRows}`);
    bits.push(p.move === 'static' ? 'статичные' : `${moveName(p.move).toLowerCase()}, ${n(p.speed)} м/с`);
    bits.push(p.zoneShape === 'cyl' ? `цилиндр ${n(p.arcW)}°, высота ${n(p.cylH)} м` : p.zoneShape === 'sphere' ? `сфера ${n(p.arcW)}×${n(p.arcH)}°` : `зона ${n(p.zoneW)}×${n(p.zoneH)}°`);
    if (p.shield && !p.inf) bits.push(`щит: ${p.shType === 'track' ? `${n(p.shT)} с трекинга` : `${p.shTaps} тап.`}${p.shRegen ? ', реген' : ''}${p.window > 0 ? `, окно ${n(p.window)} с` : ''}${p.winTaps > 0 && p.type === 'tap' ? `, ${p.winTaps} тап. на добивание` : ''}`);
    bits.push(p.type === 'track' ? (p.inf ? 'бесконечное HP' : `${n(p.ttk)} с трекинга`) : `${p.taps} тап.`);
    if (p.regen && !p.inf) bits.push(`реген ${n(p.regenRate)}/с`);
    if (p.sizeAnim) bits.push(`радиус → ${n(p.sizeTo)} м за ${n(Math.abs(p.sizeTo - p.rad) / p.sizeSpeed)} с${p.sizeDie ? ', потом исчезает' : ''}`);
    if (p.distAnim) bits.push(`${p.distDelta < 0 ? 'приближается' : 'отдаляется'} на ${n(Math.abs(p.distDelta))} м за ${n(Math.abs(p.distDelta) / p.distSpeed)} с${p.distDie ? ', потом исчезает' : ''}`);
    if (p.oneActive && p.count > 1) bits.push('активна одна цель');
    if (p.shield && !p.inf && p.shMoveOn) bits.push(`под щитом: ${moveName(p.shMove).toLowerCase()}`);
    if (p.fromCenter) bits.push('выбегают из центра');
    if (p.cover) bits.push(`круглая стенка ×${n(p.coverK)}`);
    if (p.learn && canLearn(p)) bits.push('разбор фликов');
    if (!p.showHp) bits.push('без полоски HP');
    if (p.waveRespawn && p.count > 1) bits.push(`волнами, пауза ${n(p.waveDelay)} с`);
    if (p.radVar > 0) bits.push(`радиус ±${n(p.radVar)}%`);
    if (p.speedVar > 0 && p.move !== 'static') bits.push(`скорость ±${n(p.speedVar)}%`);
    if (p.life > 0 && !p.inf) bits.push(`живут ${n(p.life)} с`);
    if (p.penalty > 0 && hasTap(p)) bits.push(`штраф ${n(p.penalty)}`);
    if (p.missBreak && hasTap(p)) bits.push('промах ломает ближайший');
    const pg = [];
    if (p.progDist) pg.push(`дальше на ${n(p.distStep)} м до ${n(p.distMax)}`);
    if (p.progShrink) pg.push(`меньше на ${n(p.shrinkPct)}% до ${n(p.radMin)} м`);
    if (p.progSpeed && p.move !== 'static') pg.push(`быстрее на ${n(p.speedStep)} до ${n(p.speedMax)} м/с`);
    if (pg.length) bits.push('за убийство: ' + pg.join(', '));
    return bits.join(' · ');
  }
  const unit = p => p.inf ? '%' : p.penalty > 0 && hasTap(p) ? ' оч.' : ' уб.';

  // Копия встроенного сценария со своей логикой (Bardoz, Color Pick, Switch Track…): c.base — id оригинала,
  // c.params — его параметры поверх уровня «Средний». Такие копии редактируются списком параметров, не конструктором.
  const cleanRaw = o => { const r = {}; for (const k in (o || {})) { const v = o[k]; if (typeof v === 'number' && isFinite(v) || typeof v === 'string' && v.length < 40 || typeof v === 'boolean') r[k] = v; } return r; };
  function toScenario(c) {
    if (c.base) {
      const b = (App.SCENARIOS || []).find(x => x.id === c.base);
      if (b) return { id: c.id, base: b.id, cat: c.cat || 'mine', kind: b.kind, custom: true, targets: b.targets, name: c.name, desc: b.desc, pattern: b.pattern, common: Object.assign({}, b.common, b.levels.normal, cleanRaw(c.params)), levels: { normal: {} } };
    }
    const p = sanitize(c.params), levels = { normal: {} }, lvNames = { normal: 'Средний' };
    for (const l of levelList(c)) { levels[l.id] = sanitize(l.params); lvNames[l.id] = STD[l.id] || l.name; }
    return { id: c.id, cat: c.cat || 'mine', kind: 'custom', custom: true, targets: p.count, name: c.name, desc: c.desc || 'Сценарий из конструктора. Изменить его, сделать копию или поделиться кодом можно кнопками ниже.', common: p, levels, lvNames };
  }
  const list = () => (st.custom || []).map(toScenario);
  // Уровни своего сценария: c.levels = [{ id: 'easy' | 'hard' | 'v-…', name, params }]; «Средний» — это c.params.
  const STD = { easy: 'Лёгкий', normal: 'Средний', hard: 'Сложный' };
  const levelList = c => (Array.isArray(c && c.levels) ? c.levels : []).filter(l => l && typeof l.id === 'string' && l.params && typeof l.params === 'object');
  function cleanLevels(arr) {
    return (Array.isArray(arr) ? arr : []).filter(l => l && typeof l.id === 'string' && /^(easy|hard|v-[\w-]{1,20})$/.test(l.id) && l.params)
      .slice(0, 12).map(l => ({ id: l.id, name: STD[l.id] || String(l.name || 'Режим').slice(0, 30), params: sanitize(l.params) }));
  }

  // Обмен сценариями: строка «AIMLITE1:<base64 JSON>».
  const PREFIX = 'AIMLITE1:';
  function encode(c) {
    const json = JSON.stringify(c.base ? { name: c.name, dur: c.dur, cat: c.cat || 'mine', base: c.base, params: cleanRaw(c.params) } : { name: c.name, dur: c.dur, cat: c.cat || 'mine', params: sanitize(c.params), levels: cleanLevels(c.levels) });
    return PREFIX + btoa(unescape(encodeURIComponent(json)));
  }
  function decode(code) {
    const s = String(code || '').trim();
    const i = s.indexOf(PREFIX);
    if (i < 0) return null;
    try {
      const o = JSON.parse(decodeURIComponent(escape(atob(s.slice(i + PREFIX.length).replace(/\s+/g, '')))));
      const dur = [60, 120, 300].includes(+o.dur) ? +o.dur : 60;
      const cat = typeof o.cat === 'string' ? o.cat : 'mine', name = String(o.name || 'Сценарий').slice(0, 40);
      if (typeof o.base === 'string' && (App.SCENARIOS || []).some(x => x.id === o.base)) return { name, dur, cat, base: o.base, params: cleanRaw(o.params) };
      return { name, dur, cat, params: sanitize(o.params), levels: cleanLevels(o.levels) };
    } catch (e) { return null; }
  }

  App.CREATOR = { STD, levelList, cleanLevels, canLearn, moveName, MAPS, MOVES, ZONES, REACTIVE, DEFAULTS, NUM, TEMPLATES, sanitize, cleanRaw, describe, unit, hasTap, mapOf, encode, decode, toScenario, list };
  App.allScenarios = () => App.SCENARIOS.concat(list());
  App.findScenario = id => App.allScenarios().find(s => s.id === id) || null;
})();
