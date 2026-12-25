// Сценарии и уровни сложности. Чтобы добавить сценарий, допишите объект в SCENARIOS.
(() => {
  const LEVELS = [
    { id: 'easy', name: 'Лёгкий' },
    { id: 'normal', name: 'Средний' },
    { id: 'hard', name: 'Сложный' }
  ];

  // Все параметры, которые можно менять в уровне «Свой». only — для какого типа сценария.
  const PARAMS = [
    { k: 'speed', label: 'Скорость, м/с', min: 0.5, max: 15, step: 0.5, only: ['single', 'corridor', 'shield', 'scatter', 'breakaway', 'custom'] },
    { k: 'rad', label: 'Радиус шара (большого / центрального), м', min: 0.1, max: 4.5, step: 0.05 },
    { k: 'react', label: 'Реакция на мышь', min: 0.1, max: 5, step: 0.1, only: ['single', 'corridor', 'shield', 'custom'] },
    { k: 'ttk', label: 'Трекинг до убийства, с', min: 0.1, max: 10, step: 0.1, only: ['corridor', 'scatter', 'breakaway'] },
    { k: 'near', label: 'Разлёт маленьких от большого, м', min: 0.5, max: 10, step: 0.1, only: 'scatter' },
    { k: 'smallRad', label: 'Радиус маленьких, м', min: 0.05, max: 2, step: 0.05, only: 'scatter' },
    { k: 'smallSpeed', label: 'Скорость маленьких, м/с', min: 0.5, max: 20, step: 0.5, only: 'scatter' },
    { k: 'smallLife', label: 'Время на тап маленьких, с', min: 0.5, max: 10, step: 0.5, only: 'scatter' },
    { k: 'life', label: 'Время жизни улетающей цели, с', min: 0.2, max: 5, step: 0.1, only: 'breakaway' },
    { k: 'window', label: 'Начальное время на выбор, с', min: 0.2, max: 5, step: 0.1, only: 'pick' },
    { k: 'winMin', label: 'Минимальное время на выбор, с', min: 0.1, max: 3, step: 0.05, only: 'pick' },
    { k: 'winStep', label: 'Сжатие времени за успех (×)', min: 0.5, max: 1, step: 0.01, only: 'pick' },
    { k: 'regen', label: 'Реген HP, доля в секунду', min: 0, max: 3, step: 0.1, only: 'corridor' },
    { k: 'pattern', label: 'Паттерн движения', type: 'select', options: [['wander', 'Плавный рандом'], ['hybrid', 'Гибрид']], only: ['corridor', 'shield'] },
    { k: 'zoneW', label: 'Зона движения по ширине, °', min: 5, max: 120, step: 5, only: ['single', 'corridor', 'shield', 'scatter', 'breakaway', 'pick', 'custom'] },
    { k: 'zoneH', label: 'Зона движения по высоте, °', min: 3, max: 80, step: 1, only: ['single', 'corridor', 'shield', 'scatter', 'breakaway', 'pick', 'custom'] },
    { k: 'shieldT', label: 'Трекинг до снятия щита, с', min: 0.1, max: 5, step: 0.05, only: 'shield' },
    { k: 'window', label: 'Окно на тап, с', min: 0.2, max: 5, step: 0.1, only: 'shield' },
    { k: 'startD', label: 'Стартовая дистанция, м', min: 5, max: 60, step: 1, only: ['corridor', 'shield'] },
    { k: 'maxD', label: 'Макс. дистанция, м', min: 20, max: 150, step: 5, only: ['corridor', 'shield'] },
    { k: 'step', label: 'Шаг за успех/провал, м', min: 0.5, max: 10, step: 0.5, only: ['corridor', 'shield'] },
    { k: 'timeout', label: 'Таймаут шара, с (0 — выкл.)', min: 0, max: 30, step: 1, only: 'corridor' },
    { k: 'dist', label: 'Дистанция, м', min: 5, max: 80, step: 1, only: ['single', 'click', 'learn', 'pick', 'scatter', 'breakaway', 'custom'] },
    { k: 'count', label: 'Число шаров', min: 1, max: 6, step: 1, only: ['click', 'learn'] },
    { k: 'penalty', label: 'Штраф за промах (×100 в Learning)', min: 0, max: 5, step: 0.5, only: ['click', 'learn'] },
    { k: 'spreadX', label: 'Разброс по ширине (доля дистанции)', min: 0.05, max: 0.8, step: 0.05, only: ['click', 'learn'] },
    { k: 'spreadY', label: 'Разброс по высоте (доля дистанции)', min: 0.02, max: 0.5, step: 0.02, only: ['click', 'learn'] },
    { k: 'missBreak', label: 'Промах ломает ближайший маленький шар', type: 'select', options: [['0', 'Нет'], ['1', 'Да']], only: 'scatter' },
    { k: 'hoverTap', label: 'Подсветка тап-цели под прицелом', type: 'select', options: [['0', 'Нет'], ['1', 'Да']], only: ['click', 'learn', 'pick', 'scatter', 'breakaway'] }
  ];

  const CORR = { zoneW: 60, zoneH: 24, pattern: 'hybrid', startD: 10, maxD: 80, step: 2.5, timeout: 0, regenDelay: 0.5 };
  const SHIELD = { zoneW: 50, zoneH: 18, pattern: 'wander', startD: 8, maxD: 75, step: 2, react: 1 };
  const SINGLE = { dist: 15, zoneW: 50, zoneH: 24 };
  const BARDOZ_LV = { easy: { rad: 0.45 }, normal: { rad: 0.35 }, hard: { rad: 0.25 } };
  const BRK = (method, adapt) => ({ dist: 20, zoneW: 70, zoneH: 30, method, adapt, ttk: 0.5, react: 1 });
  const brk = (id, method, adapt, name, desc) => ({ id, group: 'Breakaway', kind: 'breakaway', targets: 1, name, desc, common: BRK(method, adapt),
    levels: method === 'track'
      ? { easy: { speed: 6, rad: 0.5, life: 1.8 }, normal: { speed: 8, rad: 0.4, life: 1.3 }, hard: { speed: 10, rad: 0.32, life: 1 } }
      : { easy: { speed: 6, rad: 0.5, life: 1 }, normal: { speed: 8, rad: 0.4, life: 0.7 }, hard: { speed: 10, rad: 0.32, life: 0.5 } } });
  // Трекинг: полноценные упражнения на движке конструктора (kind: 'custom'). Счёт — доля времени на цели
  // (бесконечное HP) или убийства, если у цели есть HP. id p-* сохранены от прежнего режима «Трекинг» — рекорды не теряются.
  const CR = App.CREATOR;
  const TLV = { easy: { speed: 3, rad: 0.6, react: 0.7 }, normal: { speed: 4, rad: 0.5, react: 1 }, hard: { speed: 5.5, rad: 0.4, react: 1.4 } };
  const trk = (id, name, desc, p, levels) => ({ id, group: 'Трекинг', kind: 'custom', targets: p.count || 1, name, desc,
    common: CR.sanitize(Object.assign({ count: 1, type: 'track', inf: true, map: 'corridor', dist: 15, zoneW: 50, zoneH: 24 }, p)), levels: levels || TLV });

  const SCENARIOS = [
    trk('p-wander', 'Плавный трекинг', 'Шар плавно и непредсказуемо меняет курс по всей зоне. Держи прицел на нём без рывков: урон идёт без кнопки, счёт — доля времени на цели. База для чистого, ровного трекинга.', { move: 'wander' }),
    trk('p-strafe', 'Стрейфы', 'Широкий низкий зал, шар ходит влево-вправо и резко меняет сторону каждые 0,3–1,1 с — как противник на ADAD. Тренирует реакцию на смену направления без перелёта.', { map: 'hall', move: 'strafe', zoneW: 70, zoneH: 10 },
      { easy: { speed: 4, rad: 0.6, react: 0.7 }, normal: { speed: 5.5, rad: 0.5, react: 1 }, hard: { speed: 7, rad: 0.4, react: 1.4 } }),
    trk('p-hybrid', 'Реактивный трекинг', 'Шар чувствует прицел: чем ближе ты к нему, тем сильнее он убегает, а резкие движения мыши отклоняют его в сторону. Не дёргайся и веди мягко.', { move: 'hybrid' }),
    trk('p-stick', 'Палка', 'Движение мыши отражается от линии «прицел → шар»: толкнул прямо — уходит прямо, ошибся вправо — уходит влево. Наказывает за лишние микродвижения.', { move: 'stick' }),
    trk('p-repel', 'Убегающая цель', 'Шар всегда уходит от прицела: перетрекал за центр — он развернётся. Учит держаться точно на цели, а не обгонять её.', { move: 'repel' }),
    trk('p-counter', 'Против мыши', 'Шар поворачивает в сторону, противоположную движению мыши. Нужно предугадывать, а не догонять.', { move: 'counter' }),
    trk('p-hit', 'Разворот при попадании', 'Шар стрейфит, но через ~0,2 с на цели разворачивается. Тренирует быстрое переключение направления после захвата цели.', { move: 'hit', zoneH: 14 }),
    trk('p-bias', 'Глобальный уклон', '2–4 с дрейф в одну сторону с короткими ложными разворотами внутри. Не верь каждому рывку — держи общее направление.', { move: 'bias', zoneW: 70 }),
    trk('trk-360', 'Трекинг 360°', 'Шар облетает тебя по сфере на все 360° по горизонтали. Приходится поворачиваться всем телом мыши и не терять цель на развороте.', { map: 'void', move: 'wander', dist: 12, zoneShape: 'sphere', arcW: 360, arcH: 60 },
      { easy: { speed: 3, rad: 0.7, react: 0.7 }, normal: { speed: 4.5, rad: 0.55, react: 1 }, hard: { speed: 6, rad: 0.45, react: 1.4 } }),
    trk('trk-pano', 'Панорама 180°', 'Шар стрейфит по дуге 180° вокруг тебя на одной высоте. Длинные горизонтальные проводки с резкими сменами стороны.', { map: 'field', move: 'strafe', dist: 14, zoneShape: 'cyl', arcW: 180, cylH: 6 },
      { easy: { speed: 5, rad: 0.6, react: 0.7 }, normal: { speed: 6.5, rad: 0.5, react: 1 }, hard: { speed: 8, rad: 0.4, react: 1.4 } }),
    trk('trk-melt', 'Тающие цели', 'Два шара с HP, каждый появляется большим и уменьшается, пока не исчезнет. Успей дотрекать, пока он ещё крупный. Счёт — убийства.', { count: 2, inf: false, ttk: 0.8, move: 'wander', sizeAnim: true, sizeTo: 0.12, sizeDie: true },
      { easy: { speed: 3, rad: 1, sizeSpeed: 0.15 }, normal: { speed: 4, rad: 0.9, sizeSpeed: 0.2 }, hard: { speed: 5, rad: 0.8, sizeSpeed: 0.27 } }),
    trk('trk-rush', 'Наплыв', 'Шар появляется в 45 м и летит на тебя, на ходу уворачиваясь. Цель растёт и ускоряется на экране — дотрекай, пока не долетел. Счёт — убийства.', { map: 'corridor', inf: false, ttk: 0.8, move: 'hybrid', dist: 45, zoneW: 40, zoneH: 18, distAnim: true, distDelta: -38, distDie: true },
      { easy: { speed: 3, rad: 0.6, react: 0.7, distSpeed: 6 }, normal: { speed: 4, rad: 0.5, react: 1, distSpeed: 8 }, hard: { speed: 5, rad: 0.4, react: 1.4, distSpeed: 10 } }),
    trk('trk-layers', 'Два слоя', 'Сначала трекингом снимаешь щит, потом добиваешь ядро тоже трекингом. Если отпустить — щит восстанавливается. Счёт — убийства.', { inf: false, ttk: 0.6, move: 'strafe', zoneH: 14, shield: true, shType: 'track', shT: 0.6, shRegen: true, shRegenRate: 1, shRegenDelay: 0.3 },
      { easy: { speed: 3.5, rad: 0.6, react: 0.7 }, normal: { speed: 4.5, rad: 0.5, react: 1 }, hard: { speed: 5.5, rad: 0.42, react: 1.4 } }),
    trk('trk-switch', 'Три цели', 'Три движущихся шара с HP: убил одного — переводись на следующего. Тренирует переключение между целями прямо в трекинге. Счёт — убийства.', { count: 3, inf: false, ttk: 0.55, move: 'wander', zoneW: 60, zoneH: 22 },
      { easy: { speed: 3, rad: 0.6, react: 0.7 }, normal: { speed: 4, rad: 0.5, react: 1 }, hard: { speed: 5, rad: 0.42, react: 1.4 } }),
    {
      id: 'corr', group: 'Сценарии', kind: 'corridor', pattern: 'hybrid', targets: 2,
      name: 'Коридор: 2 шара',
      desc: 'Два шара с HP в квадратном коридоре 50×50 м. Убил шар — следующий появляется дальше. Если перестать трекать, HP понемногу восстанавливается. Движение — гибрид палки и бегства от прицела с лёгким рандомом.',
      common: CORR,
      levels: {
        easy: { speed: 3, rad: 0.6, react: 0.7, ttk: 0.8, regen: 0.3 },
        normal: { speed: 4, rad: 0.5, react: 1, ttk: 1, regen: 0.5 },
        hard: { speed: 5.5, rad: 0.4, react: 1.4, ttk: 1.2, regen: 0.8 }
      }
    },
    {
      id: 'stv', group: 'Сценарии', kind: 'shield', pattern: 'wander', targets: 2,
      name: 'Switch Track Verified',
      desc: 'Два шара: серый неуязвим, второй под синим щитом. Трекинг снимает щит, после этого есть окно, чтобы убить ядро одним кликом. Попал — следующие цели дальше; промахнулся или не успел — ближе. В любом случае цели меняются ролями.',
      common: SHIELD,
      levels: {
        easy: { speed: 3, rad: 0.6, shieldT: 0.4, window: 1.2 },
        normal: { speed: 4, rad: 0.5, shieldT: 0.5, window: 1 },
        hard: { speed: 5, rad: 0.4, shieldT: 0.6, window: 0.8 }
      }
    },
    {
      id: 'bardoz', group: 'Сценарии', kind: 'click', targets: 6,
      name: 'Bardoz',
      desc: 'Шесть маленьких неподвижных шаров на стене в 40 м. Переводись и бей одним кликом. Попал — +1, шар появляется в новом месте. Промахнулся — ломается ближайший к прицелу шар и снимается очко.',
      common: { dist: 40, count: 6, penalty: 1, spreadX: 0.28, spreadY: 0.14, speed: 0, react: 1 },
      levels: BARDOZ_LV
    },
    {
      id: 'bardoz-learn', group: 'Сценарии', kind: 'learn', targets: 6,
      name: 'Bardoz Learning',
      desc: 'Тот же Bardoz, но каждый перевод разбирается: на какую цель ты пошёл, насколько ровно по прямой, где остановился (перелёт, недолёт, точность стопа) и какой был профиль скорости. Попадание даёт до 100 очков в зависимости от качества флика, промах снимает очки и ломает ближайший шар.',
      common: { dist: 40, count: 6, penalty: 0.5, spreadX: 0.28, spreadY: 0.14, speed: 0, react: 1 },
      levels: BARDOZ_LV
    },
    {
      id: 'pick', group: 'Сценарии', kind: 'pick', targets: 3,
      name: 'Color Pick',
      desc: 'Шар в центре бывает синим или красным — запомни цвет и тапни его. В случайных местах появятся два неподвижных шара, синий и красный: успей одним кликом сбить шар того же цвета, что был в центре. Не тот цвет, промах или опоздание — провал. Каждый успех сокращает время на выбор, провал — возвращает немного времени. Учит быстро распознать цель и сразу точно перевестись.',
      common: { dist: 20, zoneW: 60, zoneH: 26, winMin: 0.25, winStep: 0.93, speed: 0, react: 1 },
      levels: { easy: { rad: 0.45, window: 1.6 }, normal: { rad: 0.35, window: 1.2 }, hard: { rad: 0.28, window: 0.9 } }
    },
    {
      id: 'scatter', group: 'Сценарии', kind: 'scatter', pattern: 'wander', targets: 3,
      name: 'Scatter Track',
      desc: 'Большой шар трекаешь до смерти — из него вылупляются два маленьких и разлетаются в разные стороны. Их уже не трекать, а тапать: каждый одним кликом. Маленькие двигаются независимо и живут ограниченное время. Счёт — успешные тапы.',
      common: { dist: 15, zoneW: 50, zoneH: 20, react: 1, smallLife: 3 },
      levels: {
        easy: { speed: 3, rad: 0.8, ttk: 0.6, smallRad: 0.35, smallSpeed: 4 },
        normal: { speed: 4, rad: 0.7, ttk: 0.8, smallRad: 0.28, smallSpeed: 5 },
        hard: { speed: 5, rad: 0.6, ttk: 1, smallRad: 0.22, smallSpeed: 6.5 }
      }
    },
    {
      id: 'scatter-shot', group: 'Сценарии', kind: 'scatter', targets: 3,
      name: 'Scatter Shot',
      desc: 'Всё неподвижно и только на тапы. Сбей большой шар одним кликом — рядом с ним появятся два маленьких, их тоже сбивай по одному клику, пока не исчезли. Потом снова большой в новом месте. Счёт — сбитые маленькие.',
      common: { dist: 15, zoneW: 50, zoneH: 20, method: 'tap', speed: 0, smallSpeed: 0, react: 1, smallLife: 2.5 },
      levels: {
        easy: { rad: 0.7, smallRad: 0.35, near: 2.2 },
        normal: { rad: 0.6, smallRad: 0.28, near: 2.8 },
        hard: { rad: 0.5, smallRad: 0.22, near: 3.4, smallLife: 2 }
      }
    },
    brk('brk-track-speed', 'track', 'speed', 'Breakaway Track · Speed', 'Тапни шар в центре — где-то рядом появится шар и полетит по прямой в случайную сторону. Переведись и дотрекай его: 0,5 с трекинга. Живёт 1,8 / 1,3 / 1 с на лёгком / среднем / сложном. Каждый успех ускоряет следующие цели, провал — замедляет.'),
    brk('brk-track-prec', 'track', 'precision', 'Breakaway Track · Precision', 'То же, но успех уменьшает следующие цели, провал — увеличивает. 0,5 с трекинга, цель живёт 1,8 / 1,3 / 1 с.'),
    brk('brk-flick-speed', 'tap', 'speed', 'Breakaway Flick · Speed', 'Тапни центр — появится улетающий шар, у тебя один клик, чтобы его сбить. Живёт 1 / 0,7 / 0,5 с на лёгком / среднем / сложном. Успех ускоряет следующие цели, промах или опоздание — замедляет.'),
    brk('brk-flick-prec', 'tap', 'precision', 'Breakaway Flick · Precision', 'То же, но успех уменьшает следующие цели, провал — увеличивает. Один клик, цель живёт 1 / 0,7 / 0,5 с.'),
  ];

  // Сохранённые режимы игрока: App.state.presets[scenarioId] = [{ id, name, params, dur, learn }]
  const presetOf = (sid, lid) => ((App.state.presets || {})[sid] || []).find(p => p.id === lid) || null;
  function params(sc, lvl) {
    const pr = presetOf(sc.id, lvl);
    const base = Object.assign({}, sc.common, sc.levels[pr ? 'normal' : lvl] || sc.levels.normal);
    if (pr) Object.assign(base, pr.params || {});
    return base;
  }

  App.LEVELS = LEVELS;
  App.PARAMS = PARAMS;
  App.SCENARIOS = SCENARIOS;
  App.scenParams = params;
  App.presetOf = presetOf;
  App.paramFor = (q, kind) => !q.only || [].concat(q.only).includes(kind);
})();
