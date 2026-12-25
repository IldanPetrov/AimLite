// Темы оформления (меню + 3D-арена) и цвета шаров. Выбор хранится в App.state.theme и App.state.colors.
(() => {
  const st = App.state;
  // Палитра арены для каждой темы: фон/туман, стены, тонкие и толстые линии сетки, подписи, рамка зоны.
  const THEMES = [
    { id: 'system', name: 'Как в системе' },
    { id: 'dark', name: 'Тёмная', arena: { bg: 0x0b0d12, wall: 0x121826, mi: 0x1c2436, ma: 0x34436a, lbl: '#7d8db3', frame: 0x4a5f8a, sky: 0xc6d8ff, gnd: 0x1c2230 } },
    { id: 'gray', name: 'Серая', arena: { bg: 0x24272e, wall: 0x2c3038, mi: 0x3a3f49, ma: 0x5a6272, lbl: '#a3abb8', frame: 0x7a8496, sky: 0xe4e8f0, gnd: 0x30333a } },
    { id: 'light', name: 'Светлая', arena: { bg: 0xe6eaf1, wall: 0xf1f3f7, mi: 0xd3d9e3, ma: 0xa4b0c4, lbl: '#5d6b85', frame: 0x7f8db0, sky: 0xffffff, gnd: 0xb8c0cc } }
  ];
  const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : null;
  const resolved = () => {
    const t = st.theme || 'system';
    if (t !== 'system') return t;
    return mq && mq.matches ? 'light' : 'dark';
  };
  const listeners = [];
  function apply() {
    const id = resolved();
    document.documentElement.dataset.theme = id;
    listeners.forEach(f => f(id));
  }
  if (mq) (mq.addEventListener ? mq.addEventListener('change', apply) : mq.addListener(apply));

  // Цвета шаров и эффектов. Свечение (emissive) считается из основного цвета.
  const BALL_COLORS = [
    { k: 'base', label: 'Шар', def: '#ff4d6d' },
    { k: 'on', label: 'Шар под прицелом', def: '#34d399' },
    { k: 'tap', label: 'Цель для тапа', def: '#ffd166' },
    { k: 'shield', label: 'Щит', def: '#4aa8ff' },
    { k: 'inert', label: 'Неактивный шар', def: '#6b7280' },
    { k: 'dying', label: 'Угасающая цель', def: '#8b5cf6' },
    { k: 'cover', label: 'Круглая стенка', def: '#3a4256' },
    { k: 'hit', label: 'Вспышка: попадание', def: '#2ee6d6' },
    { k: 'miss', label: 'Вспышка: промах', def: '#ff4d6d' },
    { k: 'late', label: 'Вспышка: не успел', def: '#6b7280' },
    { k: 'pickA', label: 'Color Pick: цвет 1', def: '#4aa8ff' },
    { k: 'pickB', label: 'Color Pick: цвет 2', def: '#ff4d6d' }
  ];
  const COLOR_PRESETS = [
    { name: 'Стандарт', c: {} },
    { name: 'Для дальтоников', c: { base: '#ff9f1c', on: '#2ec4ff', tap: '#ffe066', shield: '#b388ff', inert: '#7a7f8c', hit: '#2ec4ff', miss: '#ff9f1c', late: '#7a7f8c', pickA: '#2ec4ff', pickB: '#ff9f1c' } },
    { name: 'Как в Aimlabs', c: { base: '#00c8ff', on: '#00ffa3', tap: '#ffcc00', shield: '#9b6bff', inert: '#5f6672', hit: '#ffffff', miss: '#ff3b5c', late: '#5f6672', pickA: '#00c8ff', pickB: '#ff3b5c' } },
    { name: 'Неон', c: { base: '#ff2bd6', on: '#39ff14', tap: '#fff200', shield: '#00e5ff', inert: '#55596a', hit: '#39ff14', miss: '#ff2bd6', late: '#55596a', pickA: '#00e5ff', pickB: '#ff2bd6' } }
  ];
  const color = k => (st.colors && st.colors[k]) || BALL_COLORS.find(x => x.k === k).def;

  App.THEMES = THEMES;
  App.BALL_COLORS = BALL_COLORS;
  App.COLOR_PRESETS = COLOR_PRESETS;
  App.theme = {
    resolved,
    apply,
    arena: () => THEMES.find(t => t.id === resolved()).arena,
    onChange: f => listeners.push(f),
    color
  };
  apply();
})();
