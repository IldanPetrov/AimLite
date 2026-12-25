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
    { k: 'learn', label: 'Разбор фликов (Learning mode)', type: 'select', options: [['0', 'Нет'], ['1', 'Да']], only: 'click' },
    { k: 'hoverTap', label: 'Подсветка тап-цели под прицелом', type: 'select', options: [['0', 'Нет'], ['1', 'Да']], only: ['click', 'learn', 'pick', 'scatter', 'breakaway'] }
  ];

  const CORR = { zoneW: 60, zoneH: 24, pattern: 'hybrid', startD: 10, maxD: 80, step: 2.5, timeout: 0, regenDelay: 0.5 };
  const SHIELD = { zoneW: 50, zoneH: 18, pattern: 'wander', startD: 8, maxD: 75, step: 2, react: 1 };
  const SINGLE = { dist: 15, zoneW: 50, zoneH: 24 };
  const BARDOZ_LV = { easy: { rad: 0.45 }, normal: { rad: 0.35 }, hard: { rad: 0.25 } };
  const BRK = (method, adapt) => ({ dist: 20, zoneW: 70, zoneH: 30, method, adapt, ttk: 0.5, react: 1 });
  const brk = (id, method, adapt, name, desc) => ({ id, kind: 'breakaway', targets: 1, name, desc, common: BRK(method, adapt),
    levels: method === 'track'
      ? { easy: { speed: 6, rad: 0.5, life: 1.8 }, normal: { speed: 8, rad: 0.4, life: 1.3 }, hard: { speed: 10, rad: 0.32, life: 1 } }
      : { easy: { speed: 6, rad: 0.5, life: 1 }, normal: { speed: 8, rad: 0.4, life: 0.7 }, hard: { speed: 10, rad: 0.32, life: 0.5 } } });
  // Трекинг: полноценные упражнения на движке конструктора (kind: 'custom'). Счёт — доля времени на цели
  // (бесконечное HP) или убийства, если у цели есть HP. id p-* сохранены от прежнего режима «Трекинг» — рекорды не теряются.
  const CR = App.CREATOR;
  const TLV = { easy: { speed: 3, rad: 0.6, react: 0.7 }, normal: { speed: 4, rad: 0.5, react: 1 }, hard: { speed: 5.5, rad: 0.4, react: 1.4 } };
  const cu = (id, cat, name, desc, p, levels) => ({ id, cat, kind: 'custom', targets: p.count || 1, name, desc, common: CR.sanitize(Object.assign({ map: 'corridor' }, p)), levels });
  const trk = (id, name, desc, p, levels) => ({ id, cat: 'tracking', kind: 'custom', targets: p.count || 1, name, desc,
    common: CR.sanitize(Object.assign({ count: 1, type: 'track', inf: true, map: 'corridor', dist: 15, zoneW: 50, zoneH: 24 }, p)), levels: levels || TLV });

  const SCENARIOS = [
    trk('p-wander', 'Плавный трекинг', 'Шар плавно и непредсказуемо меняет курс по всей зоне. Держи прицел на нём без рывков: урон идёт без кнопки, счёт — доля времени на цели. База для чистого, ровного трекинга.', { move: 'wander' }),
    trk('trk-small', 'Плавный трекинг · Small', 'Тот же плавный рандом, но цель маленькая и в 35 м. Держи прицел на шаре, который занимает пару пикселей: точность вместо скорости.', { move: 'wander', dist: 35 },
      { easy: { speed: 2.5, rad: 0.3 }, normal: { speed: 3, rad: 0.25 }, hard: { speed: 3.5, rad: 0.2 } }),
    trk('p-strafe', 'Стрейфы', 'Широкий низкий зал, шар ходит влево-вправо и резко меняет сторону каждые 0,3–1,1 с — как противник на ADAD. Тренирует реакцию на смену направления без перелёта.', { map: 'hall', move: 'strafe', zoneW: 70, zoneH: 10 },
      { easy: { speed: 4, rad: 0.6, react: 0.7 }, normal: { speed: 5.5, rad: 0.5, react: 1 }, hard: { speed: 7, rad: 0.4, react: 1.4 } }),
    trk('p-hybrid', 'Реактивный трекинг', 'Шар чувствует прицел: чем ближе ты к нему, тем сильнее он убегает, а резкие движения мыши отклоняют его в сторону. Не дёргайся и веди мягко.', { move: 'hybrid' }, Object.assign({}, TLV, { hard: { speed: 5, rad: 0.4, react: 1.4 } })),
    trk('p-stick', 'Толкающий трекинг', 'Движение мыши отражается от линии «прицел → шар»: толкнул прямо — уходит прямо, ошибся вправо — уходит влево. Наказывает за лишние микродвижения.', { move: 'stick' }),
    trk('p-repel', 'Убегающая цель', 'Шар всегда уходит от прицела: перетрекал за центр — он развернётся. Учит держаться точно на цели, а не обгонять её.', { move: 'repel' }, Object.assign({}, TLV, { hard: { speed: 5, rad: 0.4, react: 1.4 } })),
    trk('p-bias', 'Глобальный уклон', '2–4 с дрейф в одну сторону с короткими ложными разворотами внутри. Не верь каждому рывку — держи общее направление.', { move: 'bias', zoneW: 70 }),
    trk('trk-360', 'Трекинг 360°', 'Шар облетает тебя по сфере на все 360° по горизонтали. Приходится поворачиваться всем телом мыши и не терять цель на развороте.', { map: 'void', move: 'wander', dist: 12, zoneShape: 'sphere', arcW: 360, arcH: 60, gridOn: true, gridCols: 1, gridRows: 1 },
      { easy: { speed: 4.5, rad: 0.55, react: 0.7 }, normal: { speed: 6, rad: 0.45, react: 1 }, hard: { speed: 7, rad: 0.35, react: 1.4 } }),
    trk('trk-pano', 'Панорама 180°', 'Шар стрейфит по дуге 180° вокруг тебя на одной высоте. Длинные горизонтальные проводки с резкими сменами стороны.', { map: 'field', move: 'strafe', dist: 14, zoneShape: 'cyl', arcW: 180, cylH: 6, gridOn: true, gridCols: 1, gridRows: 1 },
      { easy: { speed: 5, rad: 0.6, react: 0.7 }, normal: { speed: 6.5, rad: 0.5, react: 1 }, hard: { speed: 8.5, rad: 0.4, react: 1.4 } }),
    trk('trk-melt', 'Тающая цель', 'Шар с HP появляется большим и уменьшается, пока не исчезнет. Успей дотрекать, пока он ещё крупный. Счёт — убийства.', { count: 1, inf: false, ttk: 0.8, move: 'wander', sizeAnim: true, sizeTo: 0.12, sizeDie: true },
      { easy: { speed: 4, rad: 0.9, sizeSpeed: 0.2 }, normal: { speed: 5, rad: 0.8, sizeSpeed: 0.27 }, hard: { speed: 5, rad: 0.65, sizeSpeed: 0.27 } }),
    trk('trk-rush', 'Наплыв', 'Шар появляется в 45 м и летит на тебя, на ходу уворачиваясь. Цель растёт и ускоряется на экране — дотрекай, пока не долетел. Счёт — убийства.', { map: 'corridor', inf: false, ttk: 0.8, move: 'hybrid', dist: 45, zoneW: 40, zoneH: 18, distAnim: true, distDelta: -38, distDie: true },
      { easy: { speed: 3, rad: 0.6, react: 0.7, distSpeed: 6 }, normal: { speed: 4, rad: 0.5, react: 1, distSpeed: 8 }, hard: { speed: 5, rad: 0.4, react: 1.4, distSpeed: 10 } }),
    trk('trk-sweep-h', 'Маятник ↔', 'Шар идёт по дуге вокруг тебя с постоянной скоростью и разворачивается только у края зоны. Учит вести мышь ровно, без рывков и ускорений. Ширину дуги задаёт угол зоны.',
      { map: 'hall', move: 'sweepH', dist: 20, zoneShape: 'cyl', arcW: 70, cylH: 1, gridOn: true, gridCols: 1, gridRows: 1 },
      { easy: { speed: 6, rad: 0.6 }, normal: { speed: 8, rad: 0.5 }, hard: { speed: 11, rad: 0.4 } }),
    trk('trk-sweep-v', 'Маятник ↕', 'То же вверх-вниз: постоянная скорость, разворот у верхнего и нижнего края. Ровное вертикальное ведение. Высоту задаёт угол зоны.',
      { map: 'corridor', move: 'sweepV', dist: 20, zoneShape: 'sphere', arcW: 10, arcH: 50, gridOn: true, gridCols: 1, gridRows: 1 },
      { easy: { speed: 5, rad: 0.6 }, normal: { speed: 7, rad: 0.5 }, hard: { speed: 9, rad: 0.4 } }),
    trk('trk-popcorn', 'Попкорн', 'Шар подпрыгивает от пола зоны на разную высоту и падает обратно, как зерно на сковородке. Резкий подъём, торможение в верхней точке, разгон вниз.',
      { map: 'hall', move: 'popcorn', dist: 15, zoneW: 60, zoneH: 30 },
      { easy: { speed: 3, rad: 0.6 }, normal: { speed: 4, rad: 0.5 }, hard: { speed: 5.5, rad: 0.4 } }),
    trk('trk-switch', 'Три цели', 'Три движущихся шара с HP: убил одного — переводись на следующего. Тренирует переключение между целями прямо в трекинге. Счёт — убийства.', { count: 3, inf: false, ttk: 0.55, move: 'wander', zoneW: 60, zoneH: 22, regen: true, regenDelay: 0.1 },
      { easy: { speed: 3, rad: 0.6, react: 0.7 }, normal: { speed: 4, rad: 0.5, react: 1 }, hard: { speed: 5, rad: 0.42, react: 1.4 } }),
    trk('trk-smooth', 'Smooth Tracking', 'Дальний плавный трекинг в широком зале: шар в 30 м спокойно меняет курс. Мелкая цель и длинные ровные проводки.',
      { map: 'hall', move: 'wander', dist: 30, zoneW: 50, zoneH: 20 },
      { easy: { speed: 3, rad: 0.6 }, normal: { speed: 4, rad: 0.5 }, hard: { speed: 5, rad: 0.42 } }),
    // ---------- Static Flicks: крупные неподвижные цели, скорость и реакция ----------
    cu('fl-grid', 'sflick', 'Gridshot', 'Три крупные цели в узлах сетки 3×3 на стене. Сбивай одним кликом как можно быстрее — новая цель встаёт в свободный узел. Классика на скорость фликов.',
      { map: 'wall', wallD: 30, count: 3, move: 'static', type: 'tap', dist: 22, zoneW: 34, zoneH: 28, gridOn: true, gridCols: 3, gridRows: 3 },
      { easy: { rad: 0.95 }, normal: { rad: 0.8 }, hard: { rad: 0.55 } }),
    cu('fl-six', 'sflick', 'Sixshot', 'Шесть крупных целей в случайных местах. Бей подряд, не задерживаясь на каждой: скорость важнее идеального прицела.',
      { map: 'wall', wallD: 35, count: 6, move: 'static', type: 'tap', dist: 25, zoneW: 50, zoneH: 28 },
      { easy: { rad: 0.8 }, normal: { rad: 0.65 }, hard: { rad: 0.45 } }),
    cu('fl-reflex', 'sflick', 'Reflex', 'Одна цель появляется в случайном месте и живёт меньше секунды. Чистая реакция: увидел — сбил.',
      { map: 'wall', wallD: 30, count: 1, move: 'static', type: 'tap', dist: 20, zoneW: 60, zoneH: 30, respawn: 0.25, missBreak: true },
      { easy: { rad: 0.8, life: 1 }, normal: { rad: 0.65, life: 0.7 }, hard: { rad: 0.5, life: 0.4 } }),
    cu('fl-wave', 'sflick', 'Волна', 'Четыре цели появляются разом. Сбей все — через полсекунды придёт новая волна. Учит быстро «прочитать» картинку и пройти цели одним маршрутом.',
      { map: 'wall', wallD: 30, count: 4, move: 'static', type: 'tap', dist: 22, zoneW: 50, zoneH: 26, waveRespawn: true, waveDelay: 0.5 },
      { easy: { rad: 0.75, life: 2 }, normal: { rad: 0.6, life: 1.5, waveDelay: 0.55 }, hard: { rad: 0.5, life: 1.1, waveDelay: 0.3 } }),
    cu('fl-multi', 'sflick', 'Multishot', 'Шесть крупных целей, каждая сразу начинает сжиматься и через несколько секунд исчезает. Промах ломает ближайшую и снимает пол-очка. Бей быстро, пока цели ещё большие.',
      { map: 'hall', count: 6, move: 'static', type: 'tap', dist: 23, zoneW: 60, zoneH: 25, rad: 1, sizeAnim: true, sizeTo: 0.05, sizeDie: false, penalty: 0.5, missBreak: true },
      { easy: { sizeSpeed: 0.18, life: 4 }, normal: { sizeSpeed: 0.23, life: 3.5 }, hard: { sizeSpeed: 0.3, life: 2.8 } }),
    cu('fl-grid-speed', 'sflick', 'Gridshot Speed', 'Gridshot, в котором каждая цель сжимается с момента появления и исчезает, если не успел. Чем дольше тянешь, тем меньше цель.',
      { map: 'wall', wallD: 30, count: 3, move: 'static', type: 'tap', dist: 22, zoneW: 34, zoneH: 28, rad: 1, gridOn: true, gridCols: 3, gridRows: 3, sizeAnim: true, sizeTo: 0.1, sizeDie: true },
      { easy: { sizeSpeed: 0.2 }, normal: { sizeSpeed: 0.27 }, hard: { sizeSpeed: 0.35 } }),
    cu('fl-grid-prec', 'sflick', 'Gridshot Precision', 'Gridshot с прогрессией: каждое попадание уменьшает цели, каждый промах возвращает размер назад. Сложность сама встаёт на твой уровень точности.',
      { map: 'wall', wallD: 30, count: 3, move: 'static', type: 'tap', dist: 22, zoneW: 34, zoneH: 28, rad: 1, gridOn: true, gridCols: 3, gridRows: 3, progShrink: true, radMin: 0.05 },
      { easy: { shrinkPct: 0.6 }, normal: { shrinkPct: 1 }, hard: { shrinkPct: 1.6 } }),
    // ---------- Static Switch: точный перевод между неподвижными целями ----------
    cu('sw-micro', 'sswitch', 'Микрофлик', 'Одна маленькая цель далеко. Не спеши: один точный флик лучше трёх быстрых. Промах снимает очко.',
      { map: 'wall', wallD: 40, count: 1, move: 'static', type: 'tap', dist: 30, zoneW: 50, zoneH: 24, penalty: 2, missBreak: true },
      { easy: { rad: 0.3, life: 2 }, normal: { rad: 0.22, life: 1.4 }, hard: { rad: 0.16, life: 0.8 } }),
    cu('sw-wide', 'sswitch', 'Широкие переводы', 'Две маленькие цели на разных краях широкой зоны. Каждый перевод длинный — держи траекторию прямой и останавливайся точно в цели. Промах снимает очко.',
      { map: 'hall', count: 2, move: 'static', type: 'tap', dist: 28, zoneW: 90, zoneH: 16, penalty: 1, missBreak: true },
      { easy: { rad: 0.38 }, normal: { rad: 0.3 }, hard: { rad: 0.23 } }),
    // ---------- Dynamic Switch: движущиеся цели на тап ----------
    cu('dsw-float', 'dswitch', 'Плывущие цели', 'Три цели медленно плывут по зоне. Сбивай каждую одним кликом — новая появляется в другом месте.',
      { count: 3, move: 'wander', type: 'tap', dist: 24, zoneW: 60, zoneH: 24, penalty: 1, missBreak: true },
      { easy: { rad: 0.6, speed: 3, dist: 22 }, normal: { rad: 0.5, speed: 4 }, hard: { rad: 0.4, speed: 5, dist: 26 } }),
    cu('dsw-strafe', 'dswitch', 'Стрейф-тапы', 'Две цели резко стрейфят влево-вправо. Поймай момент и сбей одним кликом — промах ломает ближайшую цель.',
      { map: 'hall', count: 2, move: 'strafe', type: 'tap', dist: 20, zoneW: 70, zoneH: 12, missBreak: true },
      { easy: { rad: 0.55, speed: 4.5 }, normal: { rad: 0.45, speed: 6 }, hard: { rad: 0.38, speed: 7.5 } }),
    cu('dsw-cover', 'dswitch', 'Из-за стены', 'В центре круглая стенка, из-за неё по одному выбегают шары и бегут к краям. Сбей тапом, пока не убежал: шар живёт недолго, а сквозь стенку не попасть.',
      { map: 'wall', wallD: 40, count: 1, move: 'wander', type: 'tap', dist: 20, zoneW: 60, zoneH: 34, fromCenter: true, cover: true, coverK: 3.5, respawn: 0.25, penalty: 0.5 },
      { easy: { rad: 0.5, speed: 5, life: 1.6 }, normal: { rad: 0.42, speed: 7, life: 1.2 }, hard: { rad: 0.35, speed: 9, life: 0.9 } }),
    // ---------- Dynamic Switch Tracking: несколько движущихся целей, убиваешь трекингом ----------
    cu('dtr-wave', 'dtrack', 'Трекинг волнами', 'Три цели с HP появляются разом. Перетрекай всех — через полсекунды придёт следующая волна.',
      { count: 3, move: 'wander', type: 'track', ttk: 0.55, dist: 15, zoneW: 60, zoneH: 22, waveRespawn: true, waveDelay: 0.5, regen: true, regenDelay: 0.1, progDist: true, distStep: 0.5, distMax: 80 },
      { easy: { rad: 0.6, speed: 3 }, normal: { rad: 0.5, speed: 4 }, hard: { rad: 0.42, speed: 5 } }),
    cu('dtr-fading', 'dtrack', 'Fading 3', 'Три цели плывут по тоннелю и живут по несколько секунд: перед исчезновением угасают. Сбей каждую тапом, пока не пропала.',
      { map: 'tunnel', count: 3, move: 'wander', type: 'tap', dist: 25, zoneW: 50, zoneH: 20, penalty: 0.5 },
      { easy: { rad: 0.5, speed: 2.5, life: 3.5 }, normal: { rad: 0.45, speed: 3, life: 3 }, hard: { rad: 0.38, speed: 3.5, life: 2.5 } }),
    // ---------- Dynamic Lock: трекингом снять щит, потом тап ----------
    cu('lk-trio', 'dlock', 'Тройной лок', 'Три цели под щитами. Сними щит трекингом, и у тебя один тап и секунда, чтобы добить ядро. Не успел или промахнулся — цель уходит.',
      { count: 3, move: 'wander', type: 'tap', shield: true, shType: 'track', shT: 0.45, shRegen: true, window: 1.2, winTaps: 1, dist: 14, zoneW: 56, zoneH: 20 },
      { easy: { rad: 0.6, speed: 3 }, normal: { rad: 0.5, speed: 4, window: 1 }, hard: { rad: 0.42, speed: 5, window: 0.8 } }),
    cu('lk-hs', 'dlock', 'HS Tracking', 'Четыре цели стрейфят в зале, активна одна. Сними щит трекингом и добей одним тапом за секунду. Каждое убийство отодвигает цели чуть дальше.',
      { map: 'hall', count: 4, oneActive: true, move: 'strafe', type: 'tap', dist: 30, zoneW: 50, zoneH: 10, shield: true, shType: 'track', shRegen: true, winTaps: 1, respawn: 0.5, penalty: 0.5, progDist: true, distStep: 0.5, distMax: 60 },
      { easy: { rad: 0.45, speed: 3, shT: 0.35, window: 1.2 }, normal: { rad: 0.4, speed: 3.5, shT: 0.4, window: 1 }, hard: { rad: 0.35, speed: 4, shT: 0.45, window: 0.8 } }),
    // ---------- Arcade ----------
    cu('ar-shrink', 'arcade', 'Сжимающиеся цели', 'Три неподвижные цели появляются крупными и сжимаются, пока не исчезнут. Чем раньше сбил — тем проще, но целей сразу несколько: выбирай порядок.',
      { map: 'wall', wallD: 30, count: 3, move: 'static', type: 'tap', dist: 20, zoneW: 50, zoneH: 26, rad: 1, sizeAnim: true, sizeTo: 0.08, sizeDie: true },
      { easy: { sizeSpeed: 0.35 }, normal: { sizeSpeed: 0.5 }, hard: { sizeSpeed: 0.7 } }),
    {
      id: 'stv', kind: 'shield', pattern: 'wander', targets: 2,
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
      id: 'stv-control', kind: 'shield', pattern: 'wander', targets: 2, cat: 'dlock',
      name: 'Switch Control',
      desc: 'Switch Track Verified на контроль: цели начинают в 20 м, щит снимается за доли секунды, окно на тап — секунда. Меньше трекинга, больше точного перевода и добивания.',
      common: Object.assign({}, SHIELD, { startD: 20 }),
      levels: {
        easy: { speed: 3.5, rad: 0.55, shieldT: 0.2, window: 1.2 },
        normal: { speed: 4, rad: 0.5, shieldT: 0.25, window: 1 },
        hard: { speed: 5, rad: 0.42, shieldT: 0.3, window: 0.8 }
      }
    },
    {
      id: 'bardoz', kind: 'click', targets: 6,
      name: 'Bardoz',
      desc: 'Шесть маленьких неподвижных шаров на стене в 40 м. Переводись и бей одним кликом. Попал — +1, шар появляется в новом месте. Промахнулся — ломается ближайший к прицелу шар и снимается очко.',
      common: { dist: 40, count: 6, penalty: 1, spreadX: 0.28, spreadY: 0.14, speed: 0, react: 1 },
      levels: BARDOZ_LV
    },
    {
      id: 'bardoz-learn', kind: 'learn', targets: 6,
      name: 'Bardoz Learning',
      desc: 'Тот же Bardoz, но каждый перевод разбирается: на какую цель ты пошёл, насколько ровно по прямой, где остановился (перелёт, недолёт, точность стопа) и какой был профиль скорости. Попадание даёт до 100 очков в зависимости от качества флика, промах снимает очки и ломает ближайший шар.',
      common: { dist: 40, count: 6, penalty: 0.5, spreadX: 0.28, spreadY: 0.14, speed: 0, react: 1 },
      levels: BARDOZ_LV
    },
    {
      id: 'bardoz-straight', kind: 'learn', targets: 1, cat: 'sswitch',
      name: 'Bardoz Learning · Straight',
      desc: 'Одна маленькая цель в 30 м: каждый перевод — один флик, и он разбирается целиком. Коридор от прошлой цели к новой, трейс мыши, перелёт и недолёт. Учит вести прицел по прямой.',
      common: { dist: 30, count: 1, penalty: 0.5, spreadX: 0.28, spreadY: 0.14, speed: 0, react: 1 },
      learnDef: { line: true, ou: true, trace: true, profile: 'none' },
      levels: { easy: { rad: 0.6 }, normal: { rad: 0.5 }, hard: { rad: 0.4 } }
    },
    {
      id: 'bardoz-flicks', kind: 'learn', targets: 3, cat: 'sflick',
      name: 'Bardoz Flicks',
      desc: 'Три цели в 30 м, бей одним кликом. Каждый флик оценивается по остановке (перелёт, недолёт, точность) и по профилю скорости Precise Flick: один разгон и одно торможение без дофликов.',
      common: { dist: 30, count: 3, penalty: 0.5, spreadX: 0.28, spreadY: 0.14, speed: 0, react: 1 },
      learnDef: { line: false, ou: true, trace: false, profile: 'precise' },
      levels: { easy: { rad: 0.6 }, normal: { rad: 0.5 }, hard: { rad: 0.4 } }
    },
    {
      id: 'pick', kind: 'pick', targets: 3,
      name: 'Color Pick',
      desc: 'Шар в центре бывает синим или красным — запомни цвет и тапни его. В случайных местах появятся два неподвижных шара, синий и красный: успей одним кликом сбить шар того же цвета, что был в центре. Не тот цвет, промах или опоздание — провал. Каждый успех сокращает время на выбор, провал — возвращает немного времени. Учит быстро распознать цель и сразу точно перевестись.',
      common: { dist: 20, zoneW: 60, zoneH: 26, winMin: 0.25, winStep: 0.93, speed: 0, react: 1 },
      levels: { easy: { rad: 0.45, window: 1.6 }, normal: { rad: 0.35, window: 1.2 }, hard: { rad: 0.28, window: 0.9 } }
    },
    {
      id: 'scatter', kind: 'scatter', pattern: 'wander', targets: 3,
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
      id: 'scatter-shot', kind: 'scatter', targets: 3,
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

  // Категории. Tracking — в каждый момент одна цель; Static/Dynamic — по типу целей и способу убийства.
  const CATEGORIES = [
    { id: 'tracking', name: 'Tracking', hint: 'Одна цель за раз — держи прицел на ней' },
    { id: 'sflick', name: 'Static Flicks', hint: 'Крупные неподвижные цели: скорость и реакция' },
    { id: 'sswitch', name: 'Static Switch', hint: 'Точный перевод между неподвижными целями' },
    { id: 'dswitch', name: 'Dynamic Switch', hint: 'Движущиеся цели на тап' },
    { id: 'dtrack', name: 'Dynamic Switch Tracking', hint: 'Несколько движущихся целей, убиваешь трекингом' },
    { id: 'dlock', name: 'Dynamic Lock', hint: 'Трекингом снимаешь щит, тапом добиваешь' },
    { id: 'arcade', name: 'Arcade', hint: 'Реакция и решения: цвета, разлёты, таймеры' },
    { id: 'mine', name: 'Мои сценарии', hint: 'Собранные в конструкторе' }
  ];
  const CAT_OF = { corr: 'dtrack', 'trk-switch': 'dtrack', 'brk-track-speed': 'dtrack', 'brk-track-prec': 'dtrack', stv: 'dlock', bardoz: 'sswitch', 'bardoz-learn': 'sswitch',
    pick: 'arcade', scatter: 'arcade', 'scatter-shot': 'arcade', 'brk-flick-speed': 'dswitch', 'brk-flick-prec': 'dswitch' };
  SCENARIOS.forEach(sc => { sc.cat = CAT_OF[sc.id] || sc.cat || 'arcade'; delete sc.group; });
  const order = id => CATEGORIES.findIndex(c => c.id === id);
  SCENARIOS.sort((a, b) => order(a.cat) - order(b.cat));   // стабильная сортировка: внутри категории порядок как в списке

  // Сохранённые режимы игрока: App.state.presets[scenarioId] = [{ id, name, params, dur, learn }]
  // Калибровка уровней (Настройки → Разработчику): App.state.calib[scenarioId][levelId] = параметры поверх уровня.
  const presetOf = (sid, lid) => ((App.state.presets || {})[sid] || []).find(p => p.id === lid) || null;
  function params(sc, lvl) {
    const pr = presetOf(sc.id, lvl), lv = pr ? 'normal' : (sc.levels[lvl] ? lvl : 'normal');
    const base = Object.assign({}, sc.common, sc.levels[lv] || {}, ((App.state.calib || {})[sc.id] || {})[lv] || {});
    if (pr) Object.assign(base, pr.params || {});
    return base;
  }
  App.CATEGORIES = CATEGORIES;

  App.LEVELS = LEVELS;
  App.PARAMS = PARAMS;
  // 1.6: калибровка, переименования и сценарии автора стали встроенными. В браузере, где они создавались,
  // убираем их копии (иначе калибровка продолжит перекрывать новые значения) и переносим статистику на новые id.
  // MOVED: свой сценарий → [встроенный, уровень]. Удалённые встроенные сценарии убираются из избранного и плейлистов.
  const MOVED = { 'c-my0oaknv': ['lk-hs', 'normal'], 'c-my0q1cbo': ['dtr-fading', 'normal'], 'c-my2vwx6r': ['trk-smooth', 'normal'],
    'c-my2zf8ao': ['fl-multi', 'normal'], 'c-my3dbty1': ['fl-grid-speed', 'easy'], 'c-my3dg19m': ['fl-grid-prec', 'easy'] };
  const BAKED = ['p-hybrid', 'p-repel', 'trk-360', 'trk-pano', 'trk-melt', 'fl-grid', 'fl-six', 'fl-reflex', 'fl-wave', 'sw-micro', 'sw-wide', 'dsw-float', 'trk-switch', 'dtr-wave'];
  const REMOVED = ['p-counter', 'p-hit', 'trk-layers', 'corr'];
  // свои режимы автора, ставшие отдельными сценариями: 'сценарий:режим' → [новый сценарий, уровень]
  const MOVED_PR = { 'bardoz-learn:u-my0c5akp-bardoz-learn': ['bardoz-flicks', 'normal'], 'bardoz-learn:u-my0calxj': ['bardoz-straight', 'normal'],
    'stv:u-my0c5akp-stv': ['stv-control', 'normal'], 'p-wander:u-my0o40kn': ['trk-small', 'normal'] };
  function migrate16() {
    const st = App.state; st.mig = st.mig || {};
    if (st.mig.b16) return;
    const mv = (sid, lvl) => MOVED[sid] ? { s: MOVED[sid][0], l: lvl === 'normal' ? MOVED[sid][1] : lvl }
      : MOVED_PR[sid + ':' + lvl] ? { s: MOVED_PR[sid + ':' + lvl][0], l: MOVED_PR[sid + ':' + lvl][1] } : null;
    for (const key in MOVED_PR) { const [sid, pid] = key.split(':'); if (st.presets && st.presets[sid]) st.presets[sid] = st.presets[sid].filter(p => p.id !== pid); }
    if (st.sel) { const m = mv(st.sel.scen, st.sel.level); if (m && !MOVED[st.sel.scen]) { st.sel.scen = m.s; st.sel.level = m.l; } }
    for (const r of st.runs || []) { const m = mv(r.s, r.l); if (m) { r.s = m.s; r.l = m.l; } }
    st.custom = (st.custom || []).filter(c => !MOVED[c.id]);
    st.fav = (st.fav || []).map(id => MOVED[id] ? MOVED[id][0] : id).filter(id => !REMOVED.includes(id));
    for (const pl of st.playlists || []) {
      for (const it of pl.items || []) { const m = mv(it.s, it.l); if (m) { it.s = m.s; it.l = m.l; } }
      pl.items = (pl.items || []).filter(it => !REMOVED.includes(it.s));
    }
    if (st.sel && MOVED[st.sel.scen]) { st.sel.level = MOVED[st.sel.scen][1]; st.sel.scen = MOVED[st.sel.scen][0]; }
    if (st.sel && REMOVED.includes(st.sel.scen)) { st.sel.scen = 'p-wander'; st.sel.level = 'normal'; }
    for (const sid of BAKED) if (st.calib) delete st.calib[sid];
    if (st.over && st.over['p-stick'] && /олкающ/.test(st.over['p-stick'].name || '')) delete st.over['p-stick'];
    st.mig.b16 = true; App.save();
  }
  migrate16();

  // Правки встроенных сценариев в режиме редактора: App.state.over[id] = { name, desc, cat }.
  function applyOverrides() {
    for (const sc of SCENARIOS) {
      if (!sc._orig) sc._orig = { name: sc.name, desc: sc.desc, cat: sc.cat };
      const o = (App.state.over || {})[sc.id] || {};
      sc.name = o.name || sc._orig.name; sc.desc = o.desc || sc._orig.desc;
      sc.cat = CATEGORIES.some(c => c.id === o.cat) ? o.cat : sc._orig.cat;
    }
  }
  applyOverrides();
  App.applyOverrides = applyOverrides;
  App.SCENARIOS = SCENARIOS;
  App.scenParams = params;
  App.presetOf = presetOf;
  // Learning mode: Bardoz Learning и любой клик-сценарий с параметром learn. Настройки разбора — свои у каждого сценария.
  App.isLearn = (sc, p) => !!sc && (sc.kind === 'learn' || (sc.kind === 'click' && !!p && (p.learn === true || p.learn === '1' || p.learn === 1)));
  App.learnOpts = sc => Object.assign({ line: true, ou: true, trace: true, profile: 'none' }, (sc && sc.learnDef) || {},
    (App.state.learnBy || {})[sc && sc.id] || (sc && sc.id === 'bardoz-learn' ? App.state.learn : null) || {});
  App.paramFor = (q, kind) => !q.only || [].concat(q.only).includes(kind);
})();
