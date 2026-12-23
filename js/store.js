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
    if (!Array.isArray(s.runs)) s.runs = [];
    return s;
  }

  App.DEF = DEF;
  App.state = load();
  App.save = () => { try { localStorage.setItem(KEY, JSON.stringify(App.state)); } catch (e) {} };
})();
