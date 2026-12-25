// Состояние приложения и сохранение в localStorage.
window.App = window.App || {};
(() => {
  const KEY = 'aimlite-v1', OLD_KEY = 'mini-aimlab-v1';
  const DEF = {
    mouse: { vs: 0.4, dpi: 800, fov: 103 },          // сенса Valorant, DPI, горизонтальный FOV
    xh: { color: '#2ee6d6', th: 1, len: 2, gap: 0, ol: 1, olA: 0.6, dot: 0 }, // перекрестие, в экранных пикселях
    dur: 60,                                          // длительность текущего забега, с (0 — без ограничения)
    vol: 0.6,                                         // громкость звуков 0..1
    sel: { scen: 'p-hybrid', level: 'normal' },
    presets: {},                                      // сохранённые режимы игрока по сценариям
    durBy: {},                                        // выбранное время забега: ключ «сценарий:уровень»
    theme: 'system',                                  // system | dark | gray | light
    colors: {},                                       // свои цвета шаров (ключи App.BALL_COLORS)
    custom: [],                                       // сценарии из конструктора: [{ id, name, params, dur }]
    video: { grid: 'tex', gridA: 0.7, aa: true, scale: 1, aniso: 8 },   // сетка, её яркость, MSAA, масштаб рендера, анизотропия
    keys: { restart: 'KeyR', quit: 'KeyQ', end: 'KeyE', start: 'Enter' },   // горячие клавиши (KeyboardEvent.code)
    calib: {},                                        // калибровка уровней: { scenarioId: { levelId: params } }
    dying: 'fade',                                    // цель с временем жизни перед исчезновением: 'fade' прозрачнеет, 'color' перекрашивается
    calibMode: false,                                 // режим калибровки уровней (Настройки → Разработчику)
    openCat: null,                                    // открытая категория в списке (открыта только одна)
    fav: [],                                          // избранные сценарии (id)
    playlists: [],                                    // [{ id, name, items: [{ s, l, n, dur }] }]
    over: {},                                         // правки встроенных сценариев: { id: { name, desc, cat } }
    learnBy: {},                                      // настройки разбора фликов по сценариям: { id: { line, ou, trace, profile } }
    mig: {},                                          // выполненные миграции данных
    runs: []                                          // история забегов
  };
  const clone = o => JSON.parse(JSON.stringify(o));

  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY) || 'null'); } catch (e) { s = null; }
    if (!s) s = clone(DEF);
    for (const k in DEF) if (s[k] === undefined) s[k] = clone(DEF[k]);
    s.mouse = Object.assign({}, DEF.mouse, s.mouse);
    s.xh = Object.assign({}, DEF.xh, s.xh);
    s.sel = Object.assign({}, DEF.sel, s.sel);
    s.video = Object.assign({}, DEF.video, s.video);
    s.keys = Object.assign({}, DEF.keys, s.keys);
    if (!Array.isArray(s.runs)) s.runs = [];
    if (!Array.isArray(s.custom)) s.custom = [];
    if (!Array.isArray(s.fav)) s.fav = [];
    if (!Array.isArray(s.playlists)) s.playlists = [];
    return s;
  }

  App.DEF = DEF;
  App.state = load();
  App.save = () => { try { localStorage.setItem(KEY, JSON.stringify(App.state)); } catch (e) {} };
})();
