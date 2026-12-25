// Меню: боковая панель (категории сценариев / разделы), основная область (сценарий, итоги забега,
// статистика, настройки), конструктор, модальные подтверждения и горячие клавиши.
(() => {
  // Временно: редактирование встроенных сценариев открыто всем (название, описание, категория, уровни).
  // После переноса правок в значения по умолчанию поставить false — останется переключатель в «Разработчику».
  const EDIT_BUILTINS = false;
  const editOn = () => EDIT_BUILTINS || App.state.calibMode;
  const st = App.state, $ = i => document.getElementById(i), CR = App.CREATOR;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => String(+(+v).toFixed(2)).replace('.', ',');

  // tab: play | stats | settings; view (в play): detail | results
  let tab = 'play', view = 'detail', lastRes = null, search = '';
  let editor = null;     // { id|null, name, params, dur, learn, calib: levelId|null }
  let creator = null;    // { id|null, name, params, dur, cat, calib: { sid, lvl }|null, imp }
  let shareCode = null, keyWait = null, modalAct = null, pausedAt = 0;
  let meta = null;       // правка названия/описания/категории встроенного сценария: { name, desc, cat }

  // ---------- Данные и форматирование ----------
  const scen = () => App.findScenario(st.sel.scen) || App.SCENARIOS[0];
  const customOf = id => (st.custom || []).find(c => c.id === id) || null;
  const catOf = id => App.CATEGORIES.find(c => c.id === id) || App.CATEGORIES[App.CATEGORIES.length - 1];
  const lvlName = id => {
    const l = App.LEVELS.find(x => x.id === id); if (l) return l.name;
    for (const c of st.custom || []) { const o = CR.levelList(c).find(x => x.id === id); if (o) return o.name; }
    for (const sid in (st.presets || {})) { const p = App.presetOf(sid, id); if (p) return p.name; }
    return id;
  };
  const presetsOf = sid => (st.presets[sid] = st.presets[sid] || []);
  // Уровни своего сценария: Лёгкий / Средний (это сам сценарий) / Сложный и свои режимы — все хранятся в c.levels.
  function ownLevels(sc) {
    const c = customOf(sc.id), L = CR.levelList(c), has = id => L.find(l => l.id === id);
    return [has('easy') && { id: 'easy', name: 'Лёгкий', own: true }, { id: 'normal', name: 'Средний', std: true }, has('hard') && { id: 'hard', name: 'Сложный', own: true }]
      .filter(Boolean).concat(L.filter(l => l.id.startsWith('v-')).map(l => ({ id: l.id, name: l.name, own: true })));
  }
  const levelsOf = sc => sc.custom ? (sc.base ? [{ id: 'normal', name: '—', std: true }] : ownLevels(sc)) : App.LEVELS.map(l => ({ id: l.id, name: l.name, std: true })).concat(presetsOf(sc.id).map(p => ({ id: p.id, name: p.name, std: false })));
  const rankDur = (sc, lv) => { if (sc.custom) { const c = customOf(sc.id); return c ? c.dur : 60; } const p = App.presetOf(sc.id, lv); return p ? p.dur : 60; };
  const durLabel = v => v === 0 ? 'без ограничения' : v % 60 === 0 ? `${v / 60} мин` : `${v} с`;
  const DURS = [[60, '1 мин'], [120, '2 мин'], [300, '5 мин'], [0, 'Без ограничения']];
  const durOf = sc => { const v = (st.durBy || {})[sc.id + ':' + st.sel.level]; return v == null ? rankDur(sc, st.sel.level) : v; };
  const runsOf = (sid, l) => st.runs.filter(r => r.s === sid && (!l || r.l === l));
  const unit = sc => sc.kind === 'custom' ? CR.unit(sc.common) : ({ corridor: ' уб.', shield: ' тап.', click: ' оч.', learn: ' оч.', pick: ' уб.', scatter: ' тап.', breakaway: ' уб.' }[sc.kind] || '%');
  const pctKind = sc => sc.kind === 'single' || (sc.kind === 'custom' && sc.common.inf);
  const trackOnly = sc => sc.kind === 'single' || sc.kind === 'corridor' || (sc.kind === 'custom' && !CR.hasTap(sc.common));
  const fmt = (sc, r) => pctKind(sc) ? `${num(r.score)}%` : `${num(r.score)}${unit(sc)}`;
  const bestOf = rs => rs.length ? rs.reduce((a, b) => (b.score > a.score ? b : a)) : null;
  const avgOf = rs => rs.length ? rs.reduce((s, r) => s + r.score, 0) / rs.length : null;
  const when = t => new Date(t).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const isCalib = (sid, lvl) => !!((st.calib || {})[sid] || {})[lvl];
  const ICON_EDIT = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/></svg>';
  const ICON_DEL = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
  const CHEV = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';

  // ---------- Горячие клавиши ----------
  const KEY_ACTIONS = [
    ['start', 'Старт забега', 'в меню сценария'],
    ['restart', 'Заново', 'в забеге, в паузе и на экране итогов'],
    ['end', 'Завершить с итогом', 'в паузе'],
    ['quit', 'Выйти в меню', 'в паузе']
  ];
  const KEY_DEF = { restart: 'KeyR', quit: 'KeyQ', end: 'KeyE', start: 'Enter' };
  const keyOf = a => (st.keys || {})[a] || KEY_DEF[a];
  function keyName(code) {
    if (!code) return '—';
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit\d$/.test(code)) return code.slice(5);
    if (/^Numpad\d$/.test(code)) return 'Num ' + code.slice(6);
    return { Space: 'Пробел', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab', ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Delete: 'Del', Home: 'Home', End: 'End' }[code] || code;
  }
  const kbd = a => `<kbd>${esc(keyName(keyOf(a)))}</kbd>`;
  function syncKeyLabels() {
    for (const a of ['restart', 'end', 'quit']) { const el = $('k-' + a); if (el) el.textContent = keyName(keyOf(a)); }
    const hh = $('hhint'); if (hh) hh.textContent = `${keyName(keyOf('restart'))} — заново · Esc — пауза`;
  }

  // ---------- Модальное подтверждение и уведомления ----------
  function confirmModal(text, yes, act, danger = true) {
    $('m-text').textContent = text;
    const y = $('m-yes'); y.firstChild.textContent = yes + ' '; y.className = 'btn ' + (danger ? 'danger' : 'primary');
    modalAct = act; $('modal').hidden = false; y.focus();
  }
  function closeModal(ok) {
    const a = modalAct; modalAct = null; $('modal').hidden = true;
    if (ok && a) a();
  }
  let toastT = 0;
  function toast(t) { const el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { el.hidden = true; }, 3200); }

  // ---------- Графики ----------
  function spark(rs) {
    const v = rs.slice(-30).map(r => r.score);
    if (v.length < 2) return '';
    const mn = Math.min(...v), mx = Math.max(...v), rg = mx - mn || 1;
    const pts = v.map((y, i) => `${(i / (v.length - 1) * 100).toFixed(2)},${(27 - (y - mn) / rg * 24).toFixed(2)}`).join(' ');
    return `<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-label="Динамика результатов"><polyline points="${pts}" fill="none" style="stroke:var(--teal)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
      <p class="note">Последние ${v.length} забегов: от ${num(mn)} до ${num(mx)}</p>`;
  }
  // График итогов: всегда одного размера (viewBox 800×250, контейнер с фиксированным соотношением сторон).
  function chartSvg(tl, sc) {
    const W = 800, H = 250, L = 46, Rr = 50, T = 14, B = 30;
    const tMax = tl[tl.length - 1][0] || 1, single = pctKind(sc);
    const sv = tl.map(r => r[1]), sMin = Math.min(0, ...sv), sMax = Math.max(1, ...sv);
    const X = t => L + (t / tMax) * (W - L - Rr);
    const YS = v => T + (1 - (v - sMin) / (sMax - sMin)) * (H - T - B);
    const YA = v => T + (1 - v / 100) * (H - T - B);
    let g = '';
    for (let i = 0; i <= 4; i++) {
      const y = T + i * (H - T - B) / 4;
      g += `<line x1="${L}" x2="${W - Rr}" y1="${y}" y2="${y}" style="stroke:var(--line)" stroke-dasharray="${i === 4 ? '' : '3 4'}"/>`;
      if (!single) g += `<text x="${L - 8}" y="${y + 4}" text-anchor="end" style="fill:var(--teal)" font-size="12">${num(+(sMax - i * (sMax - sMin) / 4).toFixed(1))}</text>`;
      g += `<text x="${W - Rr + 8}" y="${y + 4}" style="fill:var(--acc2)" font-size="12">${100 - i * 25}%</text>`;
    }
    const step = tMax > 150 ? 30 : tMax > 90 ? 20 : 10;
    for (let t = 0; t <= tMax + 1e-6; t += step) g += `<text x="${X(t)}" y="${H - 9}" text-anchor="middle" style="fill:var(--mute)" font-size="12">${Math.round(t)} с</text>`;
    const path = pts => pts.length ? `M${pts.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join('L')}` : '';
    const acc = tl.filter(r => r[2] != null).map(r => [X(r[0]), YA(r[2])]);
    const sc2 = tl.map(r => [X(r[0]), YS(r[1])]);
    const area = sc2.length ? `${path(sc2)}L${sc2[sc2.length - 1][0].toFixed(1)},${H - B}L${sc2[0][0].toFixed(1)},${H - B}Z` : '';
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="График забега">
      <defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--teal);stop-opacity:.28"/><stop offset="1" style="stop-color:var(--teal);stop-opacity:0"/></linearGradient></defs>${g}
      ${single ? '' : `<path d="${area}" fill="url(#ga)"/>`}
      <path d="${path(acc)}" fill="none" style="stroke:var(--acc)" stroke-width="2" stroke-linejoin="round"/>
      ${single ? '' : `<path d="${path(sc2)}" fill="none" style="stroke:var(--teal)" stroke-width="2.6" stroke-linejoin="round"/>`}</svg>`;
  }
  function ring(pct) {
    const r = 48, c = 2 * Math.PI * r, v = Math.max(0, Math.min(100, pct || 0));
    return `<svg class="ring" viewBox="0 0 118 118" aria-hidden="true"><circle class="bgc" cx="59" cy="59" r="${r}" fill="none" stroke-width="10"/>
      <circle class="fg" cx="59" cy="59" r="${r}" fill="none" stroke-width="10" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c * (1 - v / 100)).toFixed(1)}" transform="rotate(-90 59 59)"/>
      <text x="59" y="66" text-anchor="middle">${num(v.toFixed(1))}%</text></svg>`;
  }

  // ---------- Боковая панель ----------
  function sideHtml() {
    if (tab === 'settings') return `<div class="side-links">${SET_SECTIONS.map(([id, t]) => `<a href="#${id}" data-goto="${id}">${t}</a>`).join('')}</div>`;
    if (tab === 'stats') {
      const n = st.runs.length, secs = st.runs.reduce((s, r) => s + (r.dur || 0), 0), sc = new Set(st.runs.map(r => r.s)).size;
      return `<div class="side-sum"><div class="kpi"><div class="v">${n}</div><div class="l">забегов</div></div><div class="kpi"><div class="v">${Math.round(secs / 60)} мин</div><div class="l">в тренировке</div></div><div class="kpi"><div class="v">${sc}</div><div class="l">сценариев сыграно</div></div></div>`;
    }
    const q = search.trim().toLowerCase(), all = App.allScenarios(), open = openGroup();
    const item = (s, grp) => {
      const b = bestOf(runsOf(s.id, st.sel.scen === s.id ? st.sel.level : null));
      return `<button class="it${s.id === st.sel.scen && !creator && !st.sel.pl ? ' on' : ''}" data-scen="${s.id}" data-grp="${grp}"><span class="k">${s.targets || 1}</span><span class="nm">${esc(s.name)}</span>${s.custom && s.cat !== 'mine' && grp !== 'fav' ? '<span class="mine">моё</span>' : ''}${isFav(s.id) && grp !== 'fav' ? '<span class="fv" aria-label="В избранном">★</span>' : ''}<span class="bs">${b ? fmt(s, b) : ''}</span></button>`;
    };
    const group = (id, name, hint, count, body) => {
      const closed = !q && open !== id;
      return `<div class="cat${closed ? ' closed' : ''}"><button class="cat-h" data-cat="${id}" title="${esc(hint)}" aria-expanded="${!closed}"><span class="t">${esc(name)}</span><span class="n">${count}</span>${CHEV}</button><div class="cat-b">${body}</div></div>`;
    };
    let h = `<div class="search"><input type="text" id="search" placeholder="Поиск сценария" value="${esc(search)}" aria-label="Поиск сценария"></div>`;
    const favs = (st.fav || []).map(id => all.find(s => s.id === id)).filter(s => s && (!q || s.name.toLowerCase().includes(q)));
    if (favs.length) h += group('fav', '★ Избранное', 'Сценарии, отмеченные звёздочкой', favs.length, favs.map(s => item(s, 'fav')).join(''));
    if (!q) h += group('pl', 'Плейлисты', 'Очереди сценариев, которые играются подряд', (st.playlists || []).length,
      (st.playlists || []).map(p => `<button class="it${st.sel.pl === p.id && !creator ? ' on' : ''}" data-pl="${p.id}"><span class="k">▶</span><span class="nm">${esc(p.name)}</span><span class="bs">${plRuns(p)}</span></button>`).join('') +
      `<button class="it add" data-plnew="1">+ Новый плейлист</button>`);
    for (const c of App.CATEGORIES) {
      const list = all.filter(s => s.cat === c.id && (!q || s.name.toLowerCase().includes(q)));
      if (!list.length && (c.id !== 'mine' || q)) continue;
      h += group(c.id, c.name, c.hint, list.length, list.map(s => item(s, c.id)).join(''));
    }
    h += `<button class="it add${creator && !creator.id && !creator.calib && !creator.own ? ' on' : ''}" data-cnew="1">+ Создать сценарий</button>`;
    return h;
  }
  // Открыта только одна группа: выбранная вручную, иначе та, где текущий сценарий или плейлист.
  const openGroup = () => st.openCat || (st.sel.pl ? 'pl' : scen().cat);
  function renderSide() {
    const had = document.activeElement && document.activeElement.id === 'search', pos = had ? document.activeElement.selectionStart : 0;
    $('side-body').innerHTML = sideHtml();
    if (had) { const s = $('search'); s.focus(); s.setSelectionRange(pos, pos); }
    const on = $('side-body').querySelector('.it.on'); if (on && !had) on.scrollIntoView({ block: 'nearest' });
  }

  // ---------- Экран сценария ----------
  function paramSummary(sc, p) {
    if (sc.kind === 'custom') return CR.describe(p);
    if (sc.kind === 'scatter') return [p.method === 'tap' ? `большой ${num(p.rad)} м, один тап` : `большой ${num(p.rad)} м, ${num(p.speed)} м/с, ${num(p.ttk)} с трекинга`, `маленькие ${num(p.smallRad)} м${p.smallSpeed > 0 ? `, ${num(p.smallSpeed)} м/с` : ', стоят'}, ${num(p.smallLife)} с на тап`, `зона ${num(p.zoneW)}×${num(p.zoneH)}°`, `дистанция ${num(p.dist)} м`].join(' · ');
    if (sc.kind === 'breakaway') return [`радиус ${num(p.rad)} м`, `скорость ${num(p.speed)} м/с`, p.method === 'track' ? `${num(p.ttk)} с трекинга` : 'один клик', `живёт ${num(p.life)} с`, `усложнение: ${p.adapt === 'speed' ? 'скорость' : 'размер'}`, `зона ${num(p.zoneW)}×${num(p.zoneH)}°`, `дистанция ${num(p.dist)} м`].join(' · ');
    if (sc.kind === 'pick') return [`радиус ${num(p.rad)} м`, `время на выбор ${num(p.window)} с → ×${num(p.winStep)} за успех, не меньше ${num(p.winMin)} с`, `зона ${num(p.zoneW)}×${num(p.zoneH)}°`, `дистанция ${num(p.dist)} м`].join(' · ');
    if (sc.kind === 'click' || sc.kind === 'learn') return [`${p.count} шаров`, `радиус ${num(p.rad)} м`, `дистанция ${num(p.dist)} м`, `штраф за промах ${num(p.penalty)}`].join(' · ');
    const parts = [`скорость ${num(p.speed)} м/с`, `радиус ${num(p.rad)} м`, `реакция ${num(p.react)}`];
    const patName = { wander: 'плавный рандом', hybrid: 'гибрид' }[p.pattern];
    if (sc.kind === 'shield') parts.push(`зона ${num(p.zoneW)}×${num(p.zoneH)}°`, `щит ${num(p.shieldT)} с`, `окно ${num(p.window)} с`, `${num(p.startD)}→${num(p.maxD)} м, шаг ${num(p.step)} м`, patName);
    else if (sc.kind === 'corridor') parts.push(`зона ${num(p.zoneW)}×${num(p.zoneH)}°`, patName, `${num(p.ttk)} с до убийства`, `реген ${num(p.regen)}/с`, `${num(p.startD)}→${num(p.maxD)} м, шаг ${num(p.step)} м`, p.timeout > 0 ? `таймаут ${p.timeout} с` : 'без таймаута');
    else parts.push(`зона ${num(p.zoneW)}×${num(p.zoneH)}°`, `дистанция ${num(p.dist)} м`);
    return parts.filter(Boolean).join(' · ');
  }
  const tagsHtml = text => `<div class="tags">${text.split(' · ').map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>`;
  function bestLine(sc, lvl) {
    const rd = rankDur(sc, lvl);
    if (rd <= 0 || durOf(sc) !== rd) return 'без записи';
    const b = bestOf(runsOf(sc.id, lvl));
    return b ? `рекорд ${fmt(sc, b)}` : 'первый забег на этом уровне';
  }
  function viewDetail() {
    const sc = scen(), lv = st.sel.level, p = App.scenParams(sc, lv), cat = catOf(sc.cat);
    const rs = runsOf(sc.id, lv), b = bestOf(rs), pr = App.presetOf(sc.id, lv), stdLvl = App.LEVELS.some(l => l.id === lv);
    const fav = isFav(sc.id), plSel = `<select class="btn sm plsel" data-addpl="1" aria-label="Добавить в плейлист"><option value="">В плейлист…</option>${(st.playlists || []).map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}<option value="__new">＋ Новый плейлист</option></select>`;
    let h = `<header class="hero"><div class="eyebrow"><span class="pill">${esc(cat.name)}</span><span>${esc(cat.hint)}</span><span style="flex:1"></span><button class="btn sm star${fav ? ' on' : ''}" data-fav="${sc.id}" aria-pressed="${fav}">${fav ? '★ В избранном' : '☆ В избранное'}</button></div>
      <h1>${esc(sc.name)}</h1><p class="lead">${esc(sc.desc)}</p></header>`;
    if (sc.custom) {
      h += `<div class="row" style="margin-top:14px"><button class="btn sm" data-cedit="${sc.id}">${ICON_EDIT} Изменить</button><button class="btn sm" data-cdup="${sc.id}">Копия</button><button class="btn sm" data-cshare="${sc.id}">Поделиться</button>${plSel}<button class="btn sm icon" data-cdel="${sc.id}" aria-label="Удалить сценарий">${ICON_DEL}</button></div>`;
      if (shareCode && shareCode.id === sc.id) h += `<div class="panel"><h3>Код сценария</h3><textarea id="share-code" readonly>${esc(shareCode.code)}</textarea><div class="row" style="margin-top:10px"><button class="btn" id="share-copy">Скопировать</button><span class="hint" id="share-ok"></span></div><p class="note">Друг вставит код в «+ Создать сценарий» → «Вставить код».</p></div>`;
    } else {
      h += `<div class="row" style="margin-top:14px">${editOn() ? `<button class="btn sm" data-meta="1">${ICON_EDIT} Название и категория</button>` : ''}<button class="btn sm" data-bcopy="1" title="Сделать свою копию текущего уровня — её можно менять как свой сценарий">Копия</button>${plSel}</div>`;
      if (meta) h += metaHtml(sc);
    }
    h += `<section class="panel">`;
    if (!sc.custom) {
      h += `<div class="row-h"><h3>Уровень</h3><span class="sp"></span>${editOn() && stdLvl ? `<button class="btn sm" data-calib="1">${ICON_EDIT} Изменить уровень «${esc(lvlName(lv))}»</button>${isCalib(sc.id, lv) ? '<button class="btn sm ghost" data-calib-reset="1">Вернуть исходный</button>' : ''}` : ''}</div>
        <div class="seg" style="margin-top:10px">${levelsOf(sc).map(l => `<button class="chip${l.id === lv ? ' on' : ''}${l.std ? '' : ' mine'}" data-level="${l.id}">${isCalib(sc.id, l.id) ? '<span class="dot" title="Откалибровано"></span>' : ''}${esc(l.name)}</button>` +
          (!l.std && l.id === lv ? `<button class="chip icon" data-pedit="${l.id}" aria-label="Изменить режим">${ICON_EDIT}</button><button class="chip icon" data-pdel="${l.id}" aria-label="Удалить режим">${ICON_DEL}</button>` : '')).join('')}
          <button class="chip add" data-pnew="1">+ Свой режим</button></div>`;
    } else if (!sc.base) {
      const L = levelsOf(sc), has = id => L.some(l => l.id === id);
      h += `<div class="row-h"><h3>Уровень</h3><span class="sp"></span>${lv !== 'normal' ? `<button class="btn sm" data-oedit="${lv}">${ICON_EDIT} Изменить уровень «${esc(lvlName(lv))}»</button><button class="btn sm ghost" data-odel="${lv}">Удалить уровень</button>` : ''}</div>
        <div class="seg" style="margin-top:10px">${L.map(l => `<button class="chip${l.id === lv ? ' on' : ''}${l.id.startsWith('v-') ? ' mine' : ''}" data-level="${l.id}">${esc(l.name)}</button>`).join('')}
          ${has('easy') ? '' : '<button class="chip add" data-onew="easy">+ Лёгкий</button>'}${has('hard') ? '' : '<button class="chip add" data-onew="hard">+ Сложный</button>'}<button class="chip add" data-onew="v">+ Свой режим</button></div>
        ${L.length === 1 ? '<p class="hint">«Средний» — это сам сценарий («Изменить» выше). Новый уровень создаётся копией текущего, дальше меняйте его в конструкторе.</p>' : ''}`;
    }
    h += tagsHtml(paramSummary(sc, p));
    if (App.isLearn(sc, p)) h += pr && pr.learn ? `<p class="note">${esc(learnText(pr.learn))}</p>` : learnToggles();
    const d = durOf(sc), rd = rankDur(sc, lv);
    h += `<h3>Время забега</h3><div class="seg">${DURS.map(([v, t]) => `<button class="chip${d === v ? ' on' : ''}" data-dur="${v}">${t}${v === rd && rd > 0 ? ' · рейтинг' : ''}</button>`).join('')}</div>
      <p class="unr">${d === rd && rd > 0 ? `${durLabel(rd)} идёт в рекорды и историю.` : `Тренировка без записи: итог покажется, в рекорды идёт только ${rd > 0 ? durLabel(rd) : '—'}.`}</p>
      <div class="startbar"><button class="btn primary xl" id="start">Старт ${kbd('start')}</button><span class="bl">${b && d === rd ? `Рекорд <b>${fmt(sc, b)}</b>` : esc(bestLine(sc, lv))}</span>
      ${lastRes && lastRes.s === sc.id ? '<button class="btn ghost sm" id="show-res" style="margin-left:auto">Итоги последнего забега</button>' : ''}</div></section>`;
    if (editor) h += editorHtml(sc);
    h += `<section class="panel"><h3>${sc.custom && levelsOf(sc).length < 2 ? 'Результаты' : `Результаты · ${esc(lvlName(lv))}`}</h3>`;
    if (rs.length) {
      const avg = avgOf(rs.slice(-10));
      h += `<div class="kpis"><div class="kpi"><div class="v">${fmt(sc, b)}</div><div class="l">рекорд</div></div>
        <div class="kpi"><div class="v">${num(avg.toFixed(1))}${pctKind(sc) ? '%' : unit(sc)}</div><div class="l">среднее за 10</div></div>
        <div class="kpi"><div class="v">${rs.length}</div><div class="l">забегов</div></div>` +
        (sc.kind === 'corridor' || sc.kind === 'shield' || (sc.kind === 'custom' && sc.common.progDist) ? `<div class="kpi"><div class="v">${num(Math.max(...rs.map(r => r.maxD || 0)))} м</div><div class="l">дальше всего</div></div>` : '') +
        `</div>${spark(rs)}<ul class="runs">${rs.slice(-5).reverse().map(r => `<li><span>${when(r.t)}</span><span>${fmt(sc, r)} · ${trackOnly(sc) ? 'на цели' : 'точность'} ${num(r.acc)}%</span></li>`).join('')}</ul>`;
    } else h += `<div class="empty">Пока нет забегов${sc.custom ? ' в этом сценарии' : ' на этом уровне'}. Нажмите «Старт».</div>`;
    h += `</section>`;
    return h;
  }

  // ---------- Экран итогов забега ----------
  const diffT = (sc, d) => pctKind(sc) ? `${num(Math.abs(d).toFixed(1))} п.п.` : `${num(Math.abs(d).toFixed(1))}${unit(sc)}`;
  function resTiles(sc, r) {
    const t = [], ms = v => v ? v + ' мс' : '—';
    if (sc.kind === 'custom') { const p = sc.common; if (!p.inf) t.push(['Убито', r.kills]); if (CR.hasTap(p)) t.push(['Промахов', r.miss]); if (r.lost) t.push(['Упущено', r.lost]); if (p.progDist) t.push(['Дальше всего', num(r.maxD) + ' м']); }
    if (sc.kind === 'corridor') t.push(['Убито', r.kills], ['Упущено', r.lost], ['Дальше всего', num(r.maxD) + ' м']);
    if (sc.kind === 'shield') t.push(['Промахов', r.miss], ['Поздно', r.late], ['Реакция', ms(r.react)], ['Дальше всего', num(r.maxD) + ' м']);
    if (sc.kind === 'click' || sc.kind === 'learn') t.push(['Попаданий', r.hits], ['Промахов', r.miss], ['Убийств в секунду', num(r.kps)]);
    if (r.lrn) { const l = r.lrn, o = l.opts || {}; if (o.line) t.push(['Прямая', num(l.straight) + '%']); if (o.ou) t.push(['Перелётов / недолётов', `${l.over} / ${l.under}`]); if (o.profile === 'impulse') t.push(['Импульс', num(l.imp) + '%']); if (o.profile === 'precise') t.push(['Precise', num(l.prec) + '%']); t.push(['Средний флик', l.ms + ' мс'], ['Качество', num(l.q) + '%']); }
    if (sc.kind === 'pick') t.push(['Не тот цвет', r.bad], ['Промахов', r.miss], ['Поздно', r.late], ['Реакция', ms(r.react)], ['Самое короткое окно', ms(r.minWin)]);
    if (sc.kind === 'scatter') t.push(['Больших', r.big], ['Промахов', r.miss], ['Упущено', r.lost]);
    if (sc.kind === 'breakaway') t.push(['Макс. сложность', r.maxK], ['Промахов', r.miss], ['Поздно', r.late]);
    return t;
  }
  function viewResults() {
    const r = lastRes, sc = App.findScenario(r.s) || scen(), cat = catOf(sc.cat);
    const isPct = pctKind(sc), u = isPct ? '%' : unit(sc).trim();
    let badge, cls = '';
    if (r.ranked === false) badge = `<span class="badge free">Тренировка без записи · ${durLabel(r.dur ? Math.round(r.dur) : 0)}</span>`;
    else if (r.first) badge = `<span class="badge first">Первый результат — теперь есть что бить</span>`;
    else if (r.best) { badge = `<span class="badge pb">★ Новый рекорд · +${diffT(sc, r.score - r.prevBest)}</span>`; cls = ' pb'; }
    else badge = `<span class="badge gap">До рекорда ${diffT(sc, r.prevBest - r.score)}</span>`;
    const tiles = [];
    if (r.ranked !== false && r.prevBest != null && !isPct) tiles.push([r.best ? 'Прошлый рекорд' : 'Рекорд', fmt(sc, { score: r.prevBest }), '']);
    if (r.ranked !== false && r.prevAvg != null) { const dv = r.score - r.prevAvg; tiles.push(['К среднему за 10', `${dv >= 0 ? '+' : '−'}${diffT(sc, dv)}`, dv >= 0 ? 'up' : 'down']); }
    resTiles(sc, r).forEach(([l, v]) => tiles.push([l, v, '']));
    const accLabel = trackOnly(sc) ? 'На цели' : 'Точность';
    const pb = PL ? plBar() : null;
    let h = `${pb ? pb.top : ''}<header class="hero"><div class="eyebrow"><span class="pill">${esc(cat.name)}</span><span>${sc.custom ? '' : esc(lvlName(r.l)) + ' · '}${durLabel(Math.round(r.dur || 0))}</span></div><h1>${esc(sc.name)}</h1></header>
      <div class="res-hero"><div class="score-card${cls}"><div class="lbl">Результат</div><div class="score">${isPct ? (+r.score).toFixed(1).replace('.', ',') : num(r.score)}<span class="u">${esc(u)}</span></div>${badge}</div>
      ${isPct ? `<div class="acc-card" style="flex-direction:column;align-items:stretch;justify-content:center;gap:14px"><div><div class="l">Рекорд</div><div class="score-sm">${r.ranked === false ? '—' : r.best || r.first ? fmt(sc, r) : fmt(sc, { score: r.prevBest })}</div></div><div><div class="l">Среднее за 10</div><div class="score-sm">${r.prevAvg != null ? num(r.prevAvg.toFixed(1)) + '%' : '—'}</div></div></div>`
        : `<div class="acc-card">${ring(r.acc)}<div><div class="l">${accLabel}</div><div class="s">${trackOnly(sc) ? 'Доля времени, когда прицел был на цели' : 'Попадания среди всех выстрелов'}</div></div></div>`}</div>
      ${tiles.length ? `<div class="tiles">${tiles.map(([l, v, c]) => `<div class="kpi"><div class="v ${c}">${esc(String(v))}</div><div class="l">${esc(l)}</div></div>`).join('')}</div>` : ''}`;
    if (r.tl && r.tl.length > 1) h += `<section class="panel chart-card"><div class="row-h"><h3>По ходу забега</h3><span class="sp"></span><div class="legend">${isPct ? '' : '<span><i style="background:var(--teal)"></i>очки</span>'}<span><i style="background:var(--acc)"></i>${accLabel.toLowerCase()}, %</span></div></div><div class="chart-wrap">${chartSvg(r.tl, sc)}</div></section>`;
    h += `<div class="res-actions">${pb ? pb.actions : `<button class="btn primary xl" id="again">Ещё раз ${kbd('restart')}</button><button class="btn xl" id="to-detail">К сценарию <kbd>Esc</kbd></button>`}</div>`;
    return h;
  }

  // ---------- Режим редактора: название, описание и категория встроенного сценария ----------
  function metaHtml(sc) {
    const m = meta, changed = !!(st.over || {})[sc.id];
    return `<section class="panel editor"><h2>Название и категория</h2><p class="note" style="margin-top:0">Правка встроенного сценария. Статистика и id не меняются; правки уходят в выгрузку для разработчика.</p>
      <div class="fields" style="margin-top:12px"><label>Название<input type="text" id="m-name" maxlength="40" value="${esc(m.name)}"></label></div>
      <label style="margin-top:12px">Описание<textarea id="m-desc" rows="3" style="font:inherit;font-size:14.5px">${esc(m.desc)}</textarea></label>
      <h3>Категория</h3><div class="seg">${App.CATEGORIES.filter(c => c.id !== 'mine').map(c => `<button class="chip${m.cat === c.id ? ' on' : ''}" data-mcat="${c.id}">${esc(c.name)}</button>`).join('')}</div>
      <div class="actionbar"><button class="btn primary" id="meta-save">Сохранить</button><button class="btn" id="meta-cancel">Отмена</button>${changed ? '<button class="btn ghost" id="meta-reset">Вернуть исходные</button>' : ''}</div></section>`;
  }
  function readMeta() { const n = $('m-name'), d = $('m-desc'); if (n) meta.name = n.value; if (d) meta.desc = d.value; }
  // Копия встроенного сценария (текущего уровня) в «свои»: на движке конструктора — полноценный сценарий конструктора,
  // со своей логикой — копия с base (правится списком параметров).
  function copyBuiltin(sc) {
    const lv = st.sel.level, id = 'c-' + Date.now().toString(36), p = App.scenParams(sc, lv);
    const name = (sc.name + (App.LEVELS.some(l => l.id === lv) ? ` · ${lvlName(lv)}` : '') + ' (копия)').slice(0, 40);
    const item = sc.kind === 'custom' ? { id, name, params: CR.sanitize(p), dur: rankDur(sc, lv) || 60, cat: sc.cat }
      : { id, name, base: sc.id, params: CR.cleanRaw(p), dur: rankDur(sc, lv) || 60, cat: sc.cat };
    st.custom.push(item); st.sel.scen = id; st.sel.level = 'normal'; st.openCat = sc.cat; App.save(); toast('Копия создана — её можно менять как свой сценарий'); render();
  }

  // ---------- Свои режимы и калибровка уровней (редактор параметров PARAMS) ----------
  function editorHtml(sc) {
    const e = editor, fields = App.PARAMS.filter(q => App.paramFor(q, sc.kind)).map(q => q.type === 'select'
      ? `<label>${q.label}<select data-eparam="${q.k}">${q.options.map(([v, t]) => `<option value="${v}"${String(e.params[q.k] == null ? q.options[0][0] : e.params[q.k]) === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`
      : `<label>${q.label}<input type="number" data-eparam="${q.k}" min="${q.min}" max="${q.max}" step="${q.step}" value="${e.params[q.k] == null ? '' : e.params[q.k]}"></label>`).join('');
    const lo = e.learn;
    const learn = sc.kind !== 'learn' || e.calib || e.copyId ? '' : `<h3>Что отслеживать</h3><div class="lgrid">
      ${[['line', 'Прямая'], ['ou', 'Перелёт / недолёт'], ['trace', 'Трейс мыши']].map(([k, t]) => `<label class="chk"><input type="checkbox" data-elearn="${k}"${lo[k] ? ' checked' : ''}>${t}</label>`).join('')}
      </div><h3>Профиль скорости</h3><div class="lgrid">
      ${[['none', 'Не оценивать'], ['impulse', 'Next Target Impulse'], ['precise', 'Precise Flick']].map(([v, t]) => `<label class="chk"><input type="radio" name="eprof" data-eprof="${v}"${lo.profile === v ? ' checked' : ''}>${t}</label>`).join('')}</div>`;
    const title = e.calib ? `Калибровка уровня «${esc(lvlName(e.calib))}»` : e.copyId ? 'Изменить сценарий' : e.id ? 'Изменить режим' : 'Новый режим';
    const catSel = e.copyId ? `<h3>Категория</h3><div class="seg">${App.CATEGORIES.map(c => `<button class="chip${e.cat === c.id ? ' on' : ''}" data-ecat="${c.id}">${esc(c.name)}</button>`).join('')}</div>` : '';
    return `<section class="panel editor"><h2>${title}</h2>
      ${e.calib ? '<p class="note" style="margin-top:0">Меняет сам уровень для всех, кто откроет этот сценарий в вашем браузере. Статистика уровня сохраняется. Готовые значения можно выгрузить в «Настройки → Разработчику».</p>' : `<div class="fields" style="margin-top:12px"><label>Название<input type="text" id="e-name" maxlength="40" value="${esc(e.name)}"></label></div>`}
      ${catSel}<h3>Параметры</h3><div class="fields">${fields}</div>${learn}
      ${e.calib ? '' : `<h3>Длительность для рейтинга</h3><div class="seg">${DURS.filter(([v]) => v > 0).map(([v, t]) => `<button class="chip${e.dur === v ? ' on' : ''}" data-edur="${v}">${t}</button>`).join('')}</div>`}
      <div class="actionbar">${e.calib ? '' : `<p class="sum">${e.copyId ? 'Изменение параметров или длительности обнулит статистику сценария. Название и категория — нет.' : e.id ? 'Изменение параметров, длительности или отслеживания обнулит статистику режима. Переименование — нет.' : 'Режим появится рядом с уровнями, со своими рекордами.'}</p>`}
      <button class="btn primary" id="e-save">Сохранить</button><button class="btn" id="e-cancel">Отмена</button></div></section>`;
  }
  function openEditor(sc, id, calibLvl) {
    const pr = id ? App.presetOf(sc.id, id) : null;
    const base = App.scenParams(sc, calibLvl || (pr ? pr.id : (App.LEVELS.some(l => l.id === st.sel.level) ? st.sel.level : 'normal')));
    const n = presetsOf(sc.id).length + 1;
    editor = { id: pr ? pr.id : null, name: pr ? pr.name : `Мой режим ${n}`, params: Object.assign({}, base),
      dur: pr ? pr.dur : 60, learn: Object.assign({}, learnOpts(), (pr && pr.learn) || {}), calib: calibLvl || null };
  }
  function presetChanged(sc, pr, e) {
    const cur = App.scenParams(sc, pr.id), same = (a, b) => String(a) === String(b);
    for (const q of App.PARAMS) if (App.paramFor(q, sc.kind) && !same(cur[q.k], e.params[q.k])) return true;
    if (!same(pr.dur, e.dur)) return true;
    if (sc.kind === 'learn') { const a = Object.assign({}, learnOpts(), pr.learn || {}); for (const k of ['line', 'ou', 'trace', 'profile']) if (!same(a[k], e.learn[k])) return true; }
    return false;
  }
  function saveEditor(sc, force) {
    const e = editor;
    if (e.copyId) {
      const c = customOf(e.copyId), nameEl = $('e-name'), name = ((nameEl ? nameEl.value : e.name) || '').trim() || c.name;
      const params = {}; for (const q of App.PARAMS) if (App.paramFor(q, sc.kind) && e.params[q.k] != null && e.params[q.k] !== '') params[q.k] = q.type === 'select' ? e.params[q.k] : +e.params[q.k];
      const merged = Object.assign({}, c.params, params), changed = JSON.stringify(CR.cleanRaw(merged)) !== JSON.stringify(CR.cleanRaw(c.params)) || c.dur !== e.dur, n = runsOf(c.id).length;
      if (changed && n && !force) { e.name = name; confirmModal(`Параметры изменились — ${n} забегов этого сценария будут удалены, чтобы рекорды были честными. Сохранить?`, 'Да, сохранить', () => saveEditor(sc, true)); return; }
      if (changed) st.runs = st.runs.filter(r => r.s !== c.id);
      Object.assign(c, { name, params: CR.cleanRaw(merged), dur: e.dur, cat: e.cat });
      editor = null; App.save(); render(); return;
    }
    if (e.calib) {
      st.calib = st.calib || {}; st.calib[sc.id] = st.calib[sc.id] || {};
      const o = {}; for (const q of App.PARAMS) if (App.paramFor(q, sc.kind) && e.params[q.k] != null && e.params[q.k] !== '') o[q.k] = q.type === 'select' ? e.params[q.k] : +e.params[q.k];
      st.calib[sc.id][e.calib] = Object.assign({}, (st.calib[sc.id] || {})[e.calib] || {}, o);
      editor = null; App.save(); toast('Уровень откалиброван'); render(); return;
    }
    const nameEl = $('e-name'), name = ((nameEl ? nameEl.value : e.name) || '').trim() || 'Мой режим';
    const list = presetsOf(sc.id);
    if (!e.id) {
      const id = 'u-' + Date.now().toString(36);
      list.push({ id, name, params: e.params, dur: e.dur, learn: sc.kind === 'learn' ? e.learn : undefined });
      st.sel.level = id;
    } else {
      const pr = App.presetOf(sc.id, e.id), changed = presetChanged(sc, pr, e), n = runsOf(sc.id, e.id).length;
      if (changed && n && !force) { e.name = name; confirmModal(`Параметры изменились — ${n} забегов этого режима будут удалены, чтобы рекорды были честными. Сохранить?`, 'Да, сохранить', () => saveEditor(sc, true)); return; }
      if (changed) st.runs = st.runs.filter(r => !(r.s === sc.id && r.l === e.id));
      Object.assign(pr, { name, params: e.params, dur: e.dur, learn: sc.kind === 'learn' ? e.learn : undefined });
    }
    editor = null; App.save(); render();
  }

  // ---------- Конструктор ----------
  function openCreator(id, calib, own) {
    if (own) {                         // уровень своего сценария: own = { cid, lvl, isNew, from }
      const c = customOf(own.cid), L = CR.levelList(c), cur = L.find(l => l.id === own.lvl);
      const src = cur ? cur.params : own.from === 'normal' || !own.from ? c.params : (L.find(l => l.id === own.from) || {}).params || c.params;
      const nV = L.filter(l => l.id.startsWith('v-')).length + 1;
      creator = { id: null, own, name: cur ? cur.name : CR.STD[own.lvl] || `Режим ${nV}`, scName: c.name, params: CR.sanitize(src), dur: c.dur, cat: c.cat, imp: '' };
      shareCode = null; editor = null; return;
    }
    if (calib) {
      const sc = App.findScenario(calib.sid);
      creator = { id: null, calib, name: sc.name, params: CR.sanitize(App.scenParams(sc, calib.lvl)), dur: 60, cat: sc.cat, imp: '' };
    } else {
      const c = id ? customOf(id) : null;
      creator = c ? { id: c.id, name: c.name, params: CR.sanitize(c.params), dur: c.dur, cat: c.cat || 'mine', imp: '' }
        : { id: null, name: `Мой сценарий ${(st.custom || []).length + 1}`, params: CR.sanitize({}), dur: 60, cat: 'mine', imp: '' };
    }
    shareCode = null; editor = null;
  }
  function sideMode(on) { $('ui').classList.toggle('side', on); document.body.classList.toggle('creating', on); }
  function creatorPreview() {
    if (!creator) return;
    const sc = CR.toScenario({ id: 'c-preview', name: creator.name || 'Предпросмотр', params: creator.params, dur: creator.dur });
    App.game.preview(sc, 'normal', { live: true, zone: true, shift: innerWidth > 860 ? $('main').offsetWidth : 0 });
  }
  function readCreatorName() { const n = $('c-name'); if (n && creator) creator.name = n.value; }
  function creatorHtml() {
    const c = creator, p = c.params;
    const numF = sec => CR.NUM.filter(q => q.sec === sec && (!q.show || q.show(p))).map(q =>
      `<label>${q.label}<input type="number" data-cnum="${q.k}" min="${q.min}" max="${q.max}" step="${q.step}" value="${p[q.k]}"></label>`).join('');
    const chip = (k, v, t) => `<button class="chip${p[k] === v ? ' on' : ''}" data-cset="${k}:${v}">${t}</button>`;
    const chk = (k, t, d) => `<label class="chk"><input type="checkbox" data-cbool="${k}"${p[k] ? ' checked' : ''}><span><b>${t}</b>${d ? `<br><span class="d">${d}</span>` : ''}</span></label>`;
    const fixed = c.calib || c.own;    // уровень: без шаблонов, категории и длительности
    let h = `<section class="panel"><div class="eyebrow">${c.calib ? 'Калибровка уровня' : c.own ? (c.own.isNew ? 'Новый уровень' : 'Изменить уровень') : c.id ? 'Изменить сценарий' : 'Новый сценарий'}</div>
      <h2 style="margin-top:4px">${c.calib ? `${esc(c.name)} · ${esc(lvlName(c.calib.lvl))}` : c.own ? `${esc(c.scName)} · ${esc(c.name)}` : 'Конструктор'}</h2>
      ${c.own && (c.own.lvl === 'v' || c.own.lvl.startsWith('v-')) ? `<div class="fields" style="margin-top:10px"><label>Название режима<input type="text" id="c-name" maxlength="30" value="${esc(c.name)}"></label></div>` : ''}
      <p class="legend-zone"><span><i style="background:rgba(255,59,77,.45)"></i>зона появления и движения</span>${p.gridOn ? '<span><i style="background:#fff;border:1px solid var(--line)"></i>узлы сетки</span>' : ''}${p.progDist ? '<span><i style="border:1px solid rgba(255,59,77,.6)"></i>предел отдаления</span>' : ''}</p>`;
    if (!c.id && !fixed) h += `<h3>Начать с шаблона</h3><div class="seg">${CR.TEMPLATES.map((t, i) => `<button class="chip" data-ctpl="${i}" title="${esc(t.d)}">${esc(t.name)}</button>`).join('')}</div>
      <details style="margin-top:12px"><summary class="hint" style="cursor:pointer">Вставить код сценария</summary><textarea id="c-import" placeholder="AIMLITE1:…" style="margin-top:8px">${esc(c.imp || '')}</textarea>
      <div class="row" style="margin-top:8px"><button class="btn sm" id="c-import-go">Загрузить из кода</button><span class="hint" id="c-import-msg"></span></div></details>`;
    if (!fixed) h += `<div class="sec"><div class="fields" style="margin-top:14px"><label>Название<input type="text" id="c-name" maxlength="40" value="${esc(c.name)}"></label></div>
      <h3>Категория</h3><div class="seg">${App.CATEGORIES.map(k => `<button class="chip${c.cat === k.id ? ' on' : ''}" data-ccat="${k.id}" title="${esc(k.hint)}">${esc(k.name)}</button>`).join('')}</div></div>`;
    h += `<div class="sec"><h3>Карта</h3><div class="mapgrid">${CR.MAPS.map(m => `<button class="chip${p.map === m.id ? ' on' : ''}" data-cset="map:${m.id}"><b>${m.name}</b><small>${m.desc}</small></button>`).join('')}</div>
      <div class="fields" style="margin-top:10px">${numF('map')}</div>${CR.mapOf(p.map).back ? '' : '<p class="hint">Дальней стены нет — цели можно отодвигать до 190 м.</p>'}</div>`;
    h += `<div class="sec"><h3>Цели</h3><div class="fields">${numF('tg')}</div>
      ${p.count > 1 ? `<div class="lgrid" style="margin-top:10px">${chk('oneActive', 'Активна одна цель', 'Остальные серые и неуязвимы; после убийства активной становится другая — как в Switch Track.')}${chk('waveRespawn', 'Возрождать волнами', 'Новые цели не появляются, пока не исчезнут все текущие; потом пауза и все разом.')}</div>` : ''}</div>`;
    h += `<div class="sec"><h3>Сетка появления</h3><div class="lgrid">${chk('gridOn', 'Появляться только в узлах сетки', 'Зона делится на столбцы × строки, цели встают в центры свободных клеток.')}</div>
      ${p.gridOn ? `<div class="fields" style="margin-top:10px">${numF('grid')}</div>${p.count > p.gridCols * p.gridRows ? '<p class="hint">Узлов меньше, чем шаров: часть встанет в занятые узлы.</p>' : ''}` : ''}</div>`;
    const wideArc = p.zoneShape !== 'plane' && p.arcW > 150 && !['field', 'void'].includes(p.map);
    const moves = k => CR.MOVES.concat(CR.MOVES.some(m => m[0] === p[k]) ? [] : [[p[k], CR.moveName(p[k]) + ' (устар.)']]);
    h += `<div class="sec"><h3>Движение</h3><div class="seg">${moves('move').map(([v, t]) => chip('move', v, t)).join('')}</div>
      <h3>Форма зоны</h3><div class="mapgrid">${CR.ZONES.map(([v, t, d]) => `<button class="chip${p.zoneShape === v ? ' on' : ''}" data-cset="zoneShape:${v}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>
      <div class="fields" style="margin-top:10px">${numF('mv')}</div>
      <p class="hint">${p.zoneShape === 'plane' ? 'Зона в градусах: на любой дистанции одинаковая для глаза и руки.' : 'Цели летают по дуге на расстоянии «Дистанция». 360° — замкнутый круг вокруг тебя.'}</p>
      ${wideArc ? '<p class="hint" style="color:var(--bad)">У этой карты за спиной и по бокам стены — для широкой дуги лучше «Поле» или «Космос».</p>' : ''}
      <div class="lgrid" style="margin-top:10px">${chk('fromCenter', 'Выбегают из центра', 'Цель появляется в центре зоны и бежит по прямой к краю, не отскакивая. Ставьте время жизни.')}${p.zoneShape === 'plane' ? chk('cover', 'Круглая стенка в центре', 'Непрозрачный диск перед целями: за ним ничего не видно и сквозь него не попасть.') : ''}</div>
      <div class="fields" style="margin-top:10px">${numF('ctr')}</div></div>`;
    h += `<div class="sec"><h3>Шар</h3><div class="seg">${chip('type', 'track', 'Трекинг')}${chip('type', 'tap', 'Тап')}</div>
      <div class="lgrid" style="margin-top:10px">${p.type === 'track' ? chk('inf', 'Бесконечное HP', 'Убить нельзя, счёт — доля времени на цели.') : ''}${chk('showHp', 'Показывать HP', 'Полоска над целью: HP, щит и окно на добивание.')}${p.inf ? '' : chk('regen', 'Реген HP', 'Если цель не трогать, HP восстанавливается.')}${CR.hasTap(p) ? chk('hoverTap', 'Подсветка тап-цели под прицелом', 'Цель светится ярче, когда прицел на ней.') : ''}</div>
      <div class="fields" style="margin-top:10px">${numF('hp')}</div></div>`;
    h += `<div class="sec"><h3>Изменение со временем</h3><div class="lgrid">${chk('sizeAnim', 'Менять размер', 'Радиус идёт от стартового к конечному.')}${p.sizeAnim ? chk('sizeDie', 'Исчезает в конце', 'Считается упущенной.') : ''}
      ${chk('distAnim', 'Менять дистанцию', 'Приближается (минус) или отдаляется.')}${p.distAnim ? chk('distDie', 'Исчезает в конце сдвига', 'Считается упущенной.') : ''}</div>
      <div class="fields" style="margin-top:10px">${numF('anim')}</div></div>`;
    const shv = p.shield ? p.shType : 'none';
    if (!p.inf) h += `<div class="sec"><h3>Щит</h3><div class="seg">${[['none', 'Без щита'], ['track', 'Снимается трекингом'], ['tap', 'Снимается тапами']].map(([v, t]) => `<button class="chip${shv === v ? ' on' : ''}" data-cshield="${v}">${t}</button>`).join('')}</div>
      ${p.shield ? `<div class="lgrid" style="margin-top:10px">${chk('shRegen', 'Реген щита', 'Повреждённый щит восстанавливается; снятый отрастает, если ядро не трогать.')}${chk('shMoveOn', 'Отдельный паттерн движения на щит', 'Пока щит стоит, цель двигается по своему паттерну; щит снят — по основному.')}</div>
      ${p.shMoveOn ? `<h3>Движение под щитом</h3><div class="seg">${moves('shMove').map(([v, t]) => chip('shMove', v, t)).join('')}</div>` : ''}
      <div class="fields" style="margin-top:10px">${numF('sh')}</div>` : ''}</div>`;
    h += `<div class="sec"><h3>Правила</h3><div class="fields">${numF('rl')}</div>
      ${CR.hasTap(p) ? `<div class="lgrid" style="margin-top:10px">${chk('missBreak', 'Промах ломает ближайший шар', 'При промахе исчезает цель, ближайшая к прицелу.')}</div>` : ''}</div>`;
    if (CR.hasTap(p)) h += `<div class="sec"><h3>Разбор фликов (Learning mode)</h3>${CR.canLearn(p) ? `<div class="lgrid">${chk('learn', 'Разбирать каждый флик', 'Как в Bardoz Learning: на какую цель пошёл, насколько ровно, перелёт или недолёт. Только для тапов.')}</div>
      ${p.learn ? `<div class="lgrid" style="margin-top:10px">${chk('lrLine', 'Прямая', 'Коридор от прошлой цели к новой и оценка прямоты.')}${chk('lrOu', 'Перелёт / недолёт', 'Метка, где остановился прицел.')}${chk('lrTrace', 'Трейс мыши', 'Линия пути прицела, цвет по скорости.')}</div>
      <h3>Профиль скорости</h3><div class="seg">${[['none', 'Не оценивать'], ['impulse', 'Next Target Impulse'], ['precise', 'Precise Flick']].map(([v, t]) => chip('lrProf', v, t)).join('')}</div>` : ''}` : '<p class="hint" style="margin-top:0">Доступен только для зоны «Плоскость».</p>'}</div>`;
    if (!p.inf) h += `<div class="sec"><h3>Прогрессия при хорошей игре</h3><p class="hint" style="margin-top:0">Убийство — шаг вперёд, промах или упущенная цель — шаг назад.</p>
      <div class="lgrid" style="margin-top:10px">${chk('progDist', 'Отдалять', '')}${chk('progShrink', 'Уменьшать', '')}${p.move !== 'static' ? chk('progSpeed', 'Ускорять', '') : ''}</div>
      <div class="fields" style="margin-top:10px">${numF('pg')}</div></div>`;
    if (!fixed) h += `<div class="sec"><h3>Длительность для рейтинга</h3><div class="seg">${DURS.filter(([v]) => v > 0).map(([v, t]) => `<button class="chip${c.dur === v ? ' on' : ''}" data-cdur="${v}">${t}</button>`).join('')}</div></div>`;
    h += `<div class="actionbar"><p class="sum" id="c-sum">${esc(CR.describe(p))}</p>
      ${c.id ? '<p class="warn">Изменение параметров обнулит статистику уровня «Средний», длительности — всех уровней. Переименование статистику не трогает.</p>' : ''}
      <button class="btn primary" id="c-save">${c.calib ? 'Сохранить калибровку' : c.own ? 'Сохранить уровень' : 'Сохранить'}</button><button class="btn" id="c-cancel">Отмена</button></div></section>`;
    return h;
  }
  const sameParams = (a, b) => JSON.stringify(CR.sanitize(a)) === JSON.stringify(CR.sanitize(b));
  function saveCreator(force) {
    readCreatorName();
    const c = creator, name = (c.name || '').trim() || 'Мой сценарий', params = CR.sanitize(c.params);
    if (c.calib) {
      st.calib = st.calib || {}; st.calib[c.calib.sid] = st.calib[c.calib.sid] || {};
      st.calib[c.calib.sid][c.calib.lvl] = params;
      creator = null; App.save(); toast('Уровень откалиброван'); render(); return;
    }
    if (c.own) {
      const cur = customOf(c.own.cid); cur.levels = CR.levelList(cur);
      const lv = c.own.lvl === 'v' ? 'v-' + Date.now().toString(36) : c.own.lvl, ex = cur.levels.find(l => l.id === lv);
      const lname = lv.startsWith('v-') ? (name || 'Режим').slice(0, 30) : CR.STD[lv], n = runsOf(cur.id, lv).length;
      if (ex && !sameParams(ex.params, params) && n && !force) { confirmModal(`Параметры уровня изменились — ${n} забегов на нём будут удалены, чтобы рекорды были честными. Сохранить?`, 'Да, сохранить', () => saveCreator(true)); return; }
      if (ex) { if (!sameParams(ex.params, params)) st.runs = st.runs.filter(r => !(r.s === cur.id && r.l === lv)); Object.assign(ex, { name: lname, params }); }
      else cur.levels.push({ id: lv, name: lname, params });
      const order = id => id === 'easy' ? 0 : id === 'hard' ? 1 : 2;
      cur.levels.sort((a, b) => order(a.id) - order(b.id));
      st.sel.scen = cur.id; st.sel.level = lv;
      creator = null; view = 'detail'; App.save(); render(); return;
    }
    st.custom = st.custom || [];
    if (!c.id) {
      const id = 'c-' + Date.now().toString(36);
      st.custom.push({ id, name, params, levels: CR.cleanLevels(c.levels), dur: c.dur, cat: c.cat });
      st.sel.scen = id; st.sel.level = 'normal';
    } else {
      // параметры «Среднего» — сбрасываем только его забеги; длительность для рейтинга — все уровни
      const cur = customOf(c.id), pCh = !sameParams(cur.params, params), dCh = cur.dur !== c.dur;
      const gone = r => r.s === c.id && (dCh || r.l === 'normal'), n = st.runs.filter(gone).length;
      if ((pCh || dCh) && n && !force) { confirmModal(`Параметры изменились — ${n} забегов будут удалены, чтобы рекорды были честными. Сохранить?`, 'Да, сохранить', () => saveCreator(true)); return; }
      if (pCh || dCh) st.runs = st.runs.filter(r => !gone(r));
      Object.assign(cur, { name, params, dur: c.dur, cat: c.cat });
      st.sel.scen = c.id; st.sel.level = 'normal';
    }
    creator = null; view = 'detail'; App.save(); render();
  }
  function handleCreatorClick(t) {
    if (t.dataset.cnew) { openCreator(null); view = 'detail'; render(); const n = $('c-name'); if (n) n.focus(); return true; }
    if (t.dataset.cedit) {
      const c = customOf(t.dataset.cedit);
      if (c.base) { const sc = scen(); editor = { copyId: c.id, name: c.name, params: Object.assign({}, App.scenParams(sc, 'normal')), dur: c.dur, cat: c.cat || 'mine', learn: learnOpts(), calib: null }; meta = null; renderMain(); }
      else { openCreator(c.id); render(); }
      return true;
    }
    if (t.dataset.onew) { const lv = t.dataset.onew; openCreator(null, null, { cid: st.sel.scen, lvl: lv, isNew: true, from: st.sel.level }); view = 'detail'; render(); return true; }
    if (t.dataset.oedit) { openCreator(null, null, { cid: st.sel.scen, lvl: t.dataset.oedit }); view = 'detail'; render(); return true; }
    if (t.dataset.odel) {
      const c = customOf(st.sel.scen), lv = t.dataset.odel, n = runsOf(c.id, lv).length;
      confirmModal(`Удалить уровень «${lvlName(lv)}»${n ? ` и его статистику (${n} забегов)` : ''}?`, 'Удалить', () => {
        c.levels = CR.levelList(c).filter(l => l.id !== lv); st.runs = st.runs.filter(r => !(r.s === c.id && r.l === lv));
        st.sel.level = 'normal'; App.save(); render();
      });
      return true;
    }
    if (t.dataset.cdup) {
      const c = customOf(t.dataset.cdup), id = 'c-' + Date.now().toString(36);
      st.custom.push(c.base ? { id, name: (c.name + ' (копия)').slice(0, 40), base: c.base, params: CR.cleanRaw(c.params), dur: c.dur, cat: c.cat } : { id, name: (c.name + ' (копия)').slice(0, 40), params: CR.sanitize(c.params), levels: CR.cleanLevels(c.levels), dur: c.dur, cat: c.cat });
      st.sel.scen = id; st.sel.level = 'normal'; shareCode = null; App.save(); render(); return true;
    }
    if (t.dataset.cshare) { const c = customOf(t.dataset.cshare); shareCode = shareCode && shareCode.id === c.id ? null : { id: c.id, code: CR.encode(c) }; renderMain(); return true; }
    if (t.id === 'share-copy') { copyText($('share-code'), $('share-ok')); return true; }
    if (t.dataset.cdel) {
      const c = customOf(t.dataset.cdel), n = runsOf(c.id).length;
      confirmModal(`Удалить сценарий «${c.name}»${n ? ` и его статистику (${n} забегов)` : ''}?`, 'Удалить', () => {
        st.custom = st.custom.filter(x => x.id !== c.id); st.runs = st.runs.filter(r => r.s !== c.id);
        if (lastRes && lastRes.s === c.id) lastRes = null;
        st.sel.scen = App.SCENARIOS[0].id; st.sel.level = 'normal'; shareCode = null; App.save(); render();
      });
      return true;
    }
    if (!creator) return false;
    if (t.dataset.ctpl) { readCreatorName(); const tp = CR.TEMPLATES[+t.dataset.ctpl]; creator.params = CR.sanitize(tp.p); if (/^Мой сценарий/.test(creator.name)) creator.name = tp.name; renderMain(); return true; }
    if (t.id === 'c-import-go') {
      const code = $('c-import').value, d = CR.decode(code);
      if (!d) { toast('Не похоже на код сценария AimLite.'); return true; }
      if (d.base) { const id = 'c-' + Date.now().toString(36); st.custom.push({ id, name: d.name, base: d.base, params: d.params, dur: d.dur, cat: d.cat }); creator = null; st.sel.scen = id; st.sel.level = 'normal'; App.save(); render(); toast('Сценарий добавлен'); return true; }
      Object.assign(creator, { name: d.name, params: d.params, levels: d.levels, dur: d.dur, cat: d.cat || 'mine', imp: '' }); renderMain(); toast('Загружено — проверьте и сохраните.'); return true;
    }
    if (t.dataset.ccat) { readCreatorName(); creator.cat = t.dataset.ccat; renderMain(); return true; }
    if (t.dataset.cshield) { readCreatorName(); const v = t.dataset.cshield; creator.params.shield = v !== 'none'; if (v !== 'none') creator.params.shType = v; creator.params = CR.sanitize(creator.params); renderMain(); return true; }
    if (t.dataset.cset) { readCreatorName(); const [k, v] = t.dataset.cset.split(':'); creator.params[k] = v; creator.params = CR.sanitize(creator.params); renderMain(); return true; }
    if (t.dataset.cdur) { readCreatorName(); creator.dur = +t.dataset.cdur; renderMain(); return true; }
    if (t.id === 'c-save') { saveCreator(false); return true; }
    if (t.id === 'c-cancel') { creator = null; render(); return true; }
    return false;
  }
  function handleCreatorChange(el) {
    if (!creator) return false;
    if (el.dataset.cnum) {
      let v = parseFloat(el.value); if (!isFinite(v)) return true;
      v = Math.min(+el.max, Math.max(+el.min, v)); el.value = v;
      const k = el.dataset.cnum; creator.params[k] = v; creator.params = CR.sanitize(creator.params);
      if (k === 'count' || k === 'gridCols' || k === 'gridRows' || k === 'arcW') { readCreatorName(); renderMain(); }
      else { const sm = $('c-sum'); if (sm) sm.textContent = CR.describe(creator.params); creatorPreview(); }
      return true;
    }
    if (el.dataset.cbool) { readCreatorName(); creator.params[el.dataset.cbool] = el.checked; creator.params = CR.sanitize(creator.params); renderMain(); return true; }
    return false;
  }
  function copyText(ta, ok) {
    const done = () => { if (ok) ok.textContent = 'Скопировано'; toast('Скопировано в буфер обмена'); };
    const fail = () => { ta.select(); if (ok) ok.textContent = 'Выделено — нажмите Ctrl+C'; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(done, fail); else fail();
  }

  // ---------- Bardoz Learning ----------
  const learnOpts = () => App.learnOpts(scen());
  const setLearn = (k, v) => { const sc = scen(); st.learnBy = st.learnBy || {}; st.learnBy[sc.id] = Object.assign(learnOpts(), { [k]: v }); App.save(); };
  function learnToggles() {
    const o = learnOpts();
    const chk = (k, t, d) => `<label class="chk"><input type="checkbox" data-learn="${k}"${o[k] ? ' checked' : ''}><span><b>${t}</b><br><span class="d">${d}</span></span></label>`;
    const rad = (v, t, d) => `<label class="chk"><input type="radio" name="prof" data-prof="${v}"${o.profile === v ? ' checked' : ''}><span><b>${t}</b>${d ? `<br><span class="d">${d}</span>` : ''}</span></label>`;
    return `<h3>Что отслеживать</h3><div class="lgrid">
      ${chk('line', 'Прямая', 'Коридор шириной с шар от прошлой цели к новой. Выход за кромки снижает очки.')}
      ${chk('ou', 'Перелёт / недолёт', 'Где прицел остановился: в шаре (лучше в центре), до него или за ним.')}
      ${chk('trace', 'Трейс мыши', 'След прицела: красный — медленно, синий — быстро.')}
      </div><h3>Профиль скорости</h3><div class="lgrid">
      ${rad('none', 'Не оценивать', '')}
      ${rad('impulse', 'Next Target Impulse', 'Разгон сразу после выстрела, дальше без нового разгона; у цели одно добивание.')}
      ${rad('precise', 'Precise Flick', 'До цели скорость только растёт или держится; тормозить у цели одним движением.')}
      </div>`;
  }
  function learnText(o) {
    const on = [o.line && 'прямая', o.ou && 'перелёт/недолёт', o.trace && 'трейс'].filter(Boolean);
    return `Отслеживается: ${on.length ? on.join(', ') : 'ничего'} · профиль: ${{ none: 'не оценивается', impulse: 'Next Target Impulse', precise: 'Precise Flick' }[o.profile]}`;
  }

  // ---------- Избранное и плейлисты ----------
  const isFav = id => (st.fav || []).includes(id);
  const plOf = id => (st.playlists || []).find(p => p.id === id) || null;
  let PL = null;     // запущенный плейлист: { id, name, queue: [{ s, l, dur }], i, results: [], repeat }
  const PL_DURS = [[30, '30 с'], [60, '1 мин'], [120, '2 мин'], [300, '5 мин']];
  const plRuns = pl => pl.items.reduce((s, it) => s + (it.n || 1), 0);
  const plSecs = pl => pl.items.reduce((s, it) => s + (it.n || 1) * (it.dur || 60), 0);
  function scenOptions(sel) {
    const all = App.allScenarios();
    return App.CATEGORIES.map(c => { const l = all.filter(s => s.cat === c.id); return l.length ? `<optgroup label="${esc(c.name)}">${l.map(s => `<option value="${s.id}"${s.id === sel ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</optgroup>` : ''; }).join('');
  }
  function viewPlaylist() {
    const pl = plOf(st.sel.pl);
    const rows = pl.items.map((it, i) => {
      const sc = App.findScenario(it.s), lv = sc ? levelsOf(sc) : [];
      return `<div class="plrow"><span class="pln">${i + 1}</span>
        <select data-pls="${i}" aria-label="Сценарий">${scenOptions(it.s)}</select>
        <select data-pll="${i}" aria-label="Уровень"${sc && sc.custom ? ' disabled' : ''}>${lv.map(l => `<option value="${l.id}"${l.id === it.l ? ' selected' : ''}>${sc && sc.custom ? 'один уровень' : esc(l.name)}</option>`).join('')}</select>
        <select data-pld="${i}" aria-label="Длительность">${PL_DURS.map(([v, t]) => `<option value="${v}"${v === it.dur ? ' selected' : ''}>${t}</option>`).join('')}</select>
        <label class="plx" title="Сколько раз подряд">×<input type="number" min="1" max="20" step="1" data-pln="${i}" value="${it.n || 1}" aria-label="Повторов"></label>
        <span class="plb"><button class="btn sm icon" data-plup="${i}" aria-label="Выше"${i ? '' : ' disabled'}>↑</button><button class="btn sm icon" data-pldown="${i}" aria-label="Ниже"${i < pl.items.length - 1 ? '' : ' disabled'}>↓</button><button class="btn sm icon" data-pldel="${i}" aria-label="Убрать из плейлиста">${ICON_DEL}</button></span></div>`;
    }).join('');
    return `<header class="hero"><div class="eyebrow"><span class="pill">Плейлист</span><span>${pl.items.length} сценариев · ${plRuns(pl)} забегов · около ${Math.max(1, Math.round(plSecs(pl) / 60))} мин</span></div>
      <input class="h1in" id="pl-name" value="${esc(pl.name)}" maxlength="40" aria-label="Название плейлиста"></header>
      <section class="panel"><div class="row-h"><h3>Очередь</h3><span class="sp"></span><button class="btn sm" data-pladd="1">+ Добавить сценарий</button></div>
      <div class="pllist">${rows || '<div class="empty">Пока пусто. Добавьте сценарии здесь или из карточки сценария — «В плейлист».</div>'}</div>
      <p class="unr">Сценарии идут по порядку, каждый — столько раз, сколько указано. В рекорды забег идёт, только если его длительность совпадает с рейтинговой у сценария (обычно 1 мин).</p>
      <div class="startbar"><button class="btn primary xl" id="pl-start"${pl.items.length ? '' : ' disabled'}>Запустить ${kbd('start')}</button>
      <span style="flex:1"></span><button class="btn sm" data-pldup="1">Копия</button><button class="btn sm icon" data-plremove="1" aria-label="Удалить плейлист">${ICON_DEL}</button></div></section>`;
  }
  function plStart() {
    const pl = plOf(st.sel.pl); if (!pl || !pl.items.length) return;
    const queue = [];
    for (const it of pl.items) if (App.findScenario(it.s)) for (let k = 0; k < (it.n || 1); k++) queue.push({ s: it.s, l: it.l, dur: it.dur || 60 });
    if (!queue.length) return;
    PL = { id: pl.id, name: pl.name, queue, i: 0, results: [], repeat: false };
    plRun();
  }
  function plRun() {
    const q = PL.queue[PL.i];
    st.sel.scen = q.s; st.sel.level = q.l;
    startRun(q.dur);
  }
  function plNext() {
    if (!PL) return;
    if (PL.i < PL.queue.length - 1) { PL.i++; plRun(); }
    else { const id = PL.id; PL = null; st.sel.pl = id; view = 'detail'; render(); }
  }
  function plBar() {
    const n = PL.queue.length, last = PL.i >= n - 1, nx = last ? null : App.findScenario(PL.queue[PL.i + 1].s);
    let h = `<div class="plbar"><span class="pill">Плейлист</span><b>${esc(PL.name)}</b><span class="mute">${PL.i + 1} из ${n}</span>
      <span class="plprog"><i style="width:${((PL.i + 1) / n * 100).toFixed(1)}%"></i></span></div>`;
    if (last) {
      h += `<section class="panel" style="margin:0 0 22px"><h3>Итоги плейлиста</h3><table class="stats"><thead><tr><th>#</th><th>Сценарий</th><th class="r">Результат</th><th class="r">Точность</th><th class="r"></th></tr></thead><tbody>
        ${PL.results.map((r, i) => { const sc = App.findScenario(r.s); return `<tr><td>${i + 1}</td><td>${esc(sc ? sc.name : r.s)}${sc && !sc.custom ? ` <span class="mute">· ${esc(lvlName(r.l))}</span>` : ''}</td><td class="r"><b>${sc ? fmt(sc, r) : r.score}</b></td><td class="r">${num(r.acc)}%</td><td class="r">${r.best ? '★ рекорд' : r.ranked === false ? 'без записи' : ''}</td></tr>`; }).join('')}
        </tbody></table></section>`;
    }
    return { top: h, actions: last
      ? `<button class="btn primary xl" id="pl-next">Готово ${kbd('start')}</button><button class="btn xl" id="again">Повторить этот ${kbd('restart')}</button>`
      : `<button class="btn primary xl" id="pl-next">Дальше: ${esc(nx ? nx.name : '')} ${kbd('start')}</button><button class="btn xl" id="again">Повторить ${kbd('restart')}</button><button class="btn xl ghost" id="pl-stop">Прервать <kbd>Esc</kbd></button>` };
  }
  function addToPlaylist(plId, sc) {
    let pl = plOf(plId);
    if (!pl) { pl = { id: 'pl-' + Date.now().toString(36), name: `Плейлист ${(st.playlists || []).length + 1}`, items: [] }; st.playlists.push(pl); }
    const d = durOf(sc);
    pl.items.push({ s: sc.id, l: sc.custom ? 'normal' : st.sel.level, n: 1, dur: PL_DURS.some(([v]) => v === d) ? d : 60 });
    App.save(); toast(`Добавлено в «${pl.name}»`); renderSide(); renderMain();
  }
  function plClick(t) {
    if (t.dataset.plnew) { const pl = { id: 'pl-' + Date.now().toString(36), name: `Плейлист ${(st.playlists || []).length + 1}`, items: [] }; st.playlists.push(pl); st.sel.pl = pl.id; st.openCat = 'pl'; App.save(); editor = creator = null; view = 'detail'; tab = 'play'; render(); return true; }
    if (t.dataset.pl) { st.sel.pl = t.dataset.pl; st.openCat = 'pl'; editor = creator = null; view = 'detail'; App.save(); render(); return true; }
    const pl = plOf(st.sel.pl);
    if (!pl) return false;
    const i = +(t.dataset.plup || t.dataset.pldown || t.dataset.pldel || 0);
    if (t.dataset.pladd) { const sc = scen(); pl.items.push({ s: sc.id, l: sc.custom ? 'normal' : 'normal', n: 1, dur: 60 }); App.save(); renderMain(); renderSide(); return true; }
    if (t.dataset.plup) { [pl.items[i - 1], pl.items[i]] = [pl.items[i], pl.items[i - 1]]; App.save(); renderMain(); return true; }
    if (t.dataset.pldown) { [pl.items[i + 1], pl.items[i]] = [pl.items[i], pl.items[i + 1]]; App.save(); renderMain(); return true; }
    if (t.dataset.pldel) { pl.items.splice(i, 1); App.save(); renderMain(); return true; }
    if (t.dataset.pldup) { const c = JSON.parse(JSON.stringify(pl)); c.id = 'pl-' + Date.now().toString(36); c.name = (pl.name + ' (копия)').slice(0, 40); st.playlists.push(c); st.sel.pl = c.id; App.save(); render(); return true; }
    if (t.dataset.plremove) { confirmModal(`Удалить плейлист «${pl.name}»? Результаты забегов останутся в статистике.`, 'Удалить', () => { st.playlists = st.playlists.filter(x => x.id !== pl.id); st.sel.pl = null; App.save(); render(); }); return true; }
    if (t.id === 'pl-start') { plStart(); return true; }
    return false;
  }

  // ---------- Статистика ----------
  function viewStats() {
    let rows = '';
    for (const c of App.CATEGORIES) {
      let part = '';
      App.allScenarios().filter(s => s.cat === c.id).forEach(sc => levelsOf(sc).forEach(l => {
        const rs = runsOf(sc.id, l.id); if (!rs.length) return;
        part += `<tr><td><a href="#" data-open="${sc.id}" data-lvl="${l.id}">${esc(sc.name)}</a></td><td>${sc.custom ? '—' : esc(l.name)}</td><td class="r">${rs.length}</td><td class="r"><b>${fmt(sc, bestOf(rs))}</b></td><td class="r">${num(avgOf(rs.slice(-10)).toFixed(1))}</td><td class="r">${when(rs[rs.length - 1].t)}</td></tr>`;
      }));
      if (part) rows += `<tr class="cat"><td colspan="6">${esc(c.name)}</td></tr>` + part;
    }
    return `<header class="hero"><div class="eyebrow"><span class="pill">Статистика</span></div><h1>Ваши результаты</h1><p class="lead">Рекорды и средние по каждому сценарию и уровню. Хранится в этом браузере, последние 1000 забегов.</p></header>
      <section class="panel">${rows ? `<table class="stats"><thead><tr><th>Сценарий</th><th>Уровень</th><th class="r">Забегов</th><th class="r">Рекорд</th><th class="r">Среднее за 10</th><th class="r">Последний</th></tr></thead><tbody>${rows}</tbody></table>`
        : '<div class="empty">Сыграйте любой сценарий — результаты появятся здесь.</div>'}
      <div class="row" style="margin-top:16px"><button class="btn ghost sm" id="reset">Сбросить статистику</button></div></section>`;
  }

  // ---------- Настройки ----------
  const SET_SECTIONS = [['set-mouse', 'Мышь и экран'], ['set-keys', 'Горячие клавиши'], ['set-xh', 'Перекрестие'], ['set-video', 'Видео'], ['set-theme', 'Тема'], ['set-colors', 'Цвета шаров'], ['set-snd', 'Звуки'], ['set-dev', 'Разработчику']];
  const XH_FIELDS = [
    { k: 'th', label: 'Толщина', min: 1, max: 6, step: 1 }, { k: 'len', label: 'Длина лучей', min: 0, max: 12, step: 1 },
    { k: 'gap', label: 'Зазор в центре', min: 0, max: 8, step: 1 }, { k: 'ol', label: 'Обводка', min: 0, max: 3, step: 1 },
    { k: 'olA', label: 'Прозрачность обводки', min: 0, max: 1, step: 0.1 }, { k: 'dot', label: 'Центральная точка', min: 0, max: 6, step: 1 }
  ];
  function cmText() {
    const dpc = st.mouse.vs * 0.07, cm = 360 / (dpc * st.mouse.dpi) * 2.54;
    return `= ${num(cm.toFixed(1))} см на 360° · ${dpc.toFixed(4)}° на отсчёт мыши (как в Valorant: сенса × 0,07°)`;
  }
  function viewSettings() {
    const x = st.xh, nCal = Object.values(st.calib || {}).reduce((s, o) => s + Object.keys(o).length, 0);
    return `<header class="hero"><div class="eyebrow"><span class="pill">Настройки</span></div><h1>Настройки</h1></header><div class="set">
      <div class="card" id="set-mouse"><h2>Мышь и экран</h2><div class="fields">
        <label>Сенса Valorant<input type="number" data-mouse="vs" min="0.01" max="10" step="0.001" value="${st.mouse.vs}"></label>
        <label>DPI<input type="number" data-mouse="dpi" min="100" max="32000" step="50" value="${st.mouse.dpi}"></label>
        <label>FOV по горизонтали<input type="number" data-mouse="fov" min="60" max="130" step="1" value="${st.mouse.fov}"></label>
        <label><span>Громкость: <b id="vol-v">${Math.round(st.vol * 100)}%</b></span><input type="range" data-vol="1" min="0" max="1" step="0.05" value="${st.vol}"></label>
      </div><div class="lgrid" style="margin-top:12px"><label class="chk"><input type="checkbox" data-fps="1"${st.showFps ? ' checked' : ''}><span><b>Показывать FPS в игре</b></span></label></div>
      <p class="note" id="cmtext">${cmText()}</p><p class="note">FOV 103 совпадает с Valorant на 16:9. Где браузер поддерживает, ввод идёт без ускорения ОС.</p></div>
      <div class="card" id="set-keys"><h2>Горячие клавиши</h2><div class="keys">
        ${KEY_ACTIONS.map(([a, t, d]) => `<div class="keyrow"><span class="kn">${t}<small>${d}</small></span><button class="btn${keyWait === a ? ' wait' : ''}" data-key="${a}">${keyWait === a ? 'нажмите клавишу…' : esc(keyName(keyOf(a)))}</button></div>`).join('')}
        <div class="keyrow"><span class="kn">Пауза / продолжить<small>в забеге; на экране итогов — назад к сценарию</small></span><button class="btn" disabled>Esc</button></div>
        <div class="keyrow"><span class="kn">Сценарий выше / ниже<small>в меню</small></span><button class="btn" disabled>↑ / ↓</button></div>
        <div class="keyrow"><span class="kn">Уровень лёгкий / средний / сложный<small>в меню</small></span><button class="btn" disabled>1 / 2 / 3</button></div>
      </div><div class="row" style="margin-top:12px"><button class="btn sm ghost" id="keys-reset">Вернуть по умолчанию</button></div>
      <p class="note">Esc зарезервирован браузером для выхода из захвата мыши, поэтому он всегда ставит паузу. Во время отсчёта после паузы прицел заморожен — навестись заранее нельзя.</p></div>
      <div class="card" id="set-xh"><h2>Перекрестие</h2>
        <div class="seg">${App.XH_PRESETS.map((pr, i) => `<button class="chip" data-xhp="${i}">${pr.name}</button>`).join('')}</div>
        <div class="xhrow" style="margin-top:14px"><canvas id="xh-prev" aria-label="Превью перекрестия"></canvas>
        <div class="fields" style="flex:1"><label>Цвет<input type="color" data-xh="color" value="${x.color}"></label>
        ${XH_FIELDS.map(f => `<label><span>${f.label}: <b id="xv-${f.k}">${x[f.k]}</b></span><input type="range" data-xh="${f.k}" min="${f.min}" max="${f.max}" step="${f.step}" value="${x[f.k]}"></label>`).join('')}
        </div></div><p class="note">Размеры в пикселях экрана. Слева увеличенный вид, справа реальный размер на фоне шара.</p></div>
      <div class="card" id="set-video"><h2>Видео</h2>
        <h3>Сетка на стенах</h3><div class="seg">${[['tex', 'Текстура (без ряби)'], ['lines', 'Тонкие линии'], ['off', 'Без сетки']].map(([v, t]) => `<button class="chip${st.video.grid === v ? ' on' : ''}" data-vgrid="${v}">${t}</button>`).join('')}</div>
        <label style="margin-top:12px">Яркость сетки: <b id="vgridA-v">${Math.round(st.video.gridA * 100)}%</b><input type="range" min="0.15" max="1" step="0.05" value="${st.video.gridA}" data-vgrid-a="1"></label>
        <h3>Анизотропная фильтрация</h3><div class="seg">${[[1, 'Выкл.'], [4, '4×'], [8, '8×'], [16, '16×']].map(([v, t]) => `<button class="chip${st.video.aniso === v ? ' on' : ''}" data-vaniso="${v}">${t}</button>`).join('')}</div>
        <h3>Масштаб рендера</h3><div class="seg">${[[0.5, '50%'], [0.75, '75%'], [1, '100%'], [1.5, '150%'], [2, '200%']].map(([v, t]) => `<button class="chip${st.video.scale === v ? ' on' : ''}" data-vscale="${v}">${t}</button>`).join('')}</div>
        <div class="lgrid" style="margin-top:14px"><label class="chk"><input type="checkbox" data-vaa="1"${st.video.aa ? ' checked' : ''}><span><b>Сглаживание краёв (MSAA)</b><br><span class="d">${st.video.aa !== App.game.msaa ? 'Применится после перезагрузки.' : 'Сглаживает края шаров и линий.'}</span></span></label></div>
        ${st.video.aa !== App.game.msaa ? '<button class="btn sm" id="v-reload" style="margin-top:10px">Перезагрузить сейчас</button>' : ''}
        <p class="note">«Текстура» убирает рябь сетки вдали. Анизотропия держит пол и стены чёткими под углом. Масштаб выше 100% сильнее грузит видеокарту, ниже — для слабых ПК.</p></div>
      <div class="card" id="set-theme"><h2>Тема</h2><div class="seg">${App.THEMES.map(t => `<button class="chip${(st.theme || 'system') === t.id ? ' on' : ''}" data-theme-set="${t.id}">${t.name}</button>`).join('')}</div>
        <p class="note">«Как в системе» переключается вместе с темой Windows, macOS или телефона. Арена тоже меняет цвета.</p></div>
      <div class="card" id="set-colors"><h2>Цвета шаров</h2><div class="seg">${App.COLOR_PRESETS.map((pr, i) => `<button class="chip" data-cpre="${i}">${pr.name}</button>`).join('')}</div>
        <div class="swatches" style="margin-top:14px">${App.BALL_COLORS.map(d => `<label><input type="color" data-bcol="${d.k}" value="${App.theme.color(d.k)}">${d.label}</label>`).join('')}</div>
        <div class="fields" style="margin-top:14px"><label>Цель перед концом времени жизни<select data-dying="1"><option value="fade"${st.dying !== 'color' ? ' selected' : ''}>Становится прозрачной</option><option value="color"${st.dying === 'color' ? ' selected' : ''}>Перекрашивается в «Угасающая цель»</option></select></label></div>
        <p class="note">Свечение шара подстраивается под цвет. «Для дальтоников» заменяет красный/зелёный на оранжевый/голубой.</p></div>
      <div class="card" id="set-snd"><h2>Звуки</h2><div class="fields">
        ${Object.entries(App.SOUNDS).map(([k, d]) => `<label>${d.label}<span class="snd"><select data-snd="${k}">${d.opts.map(([v, t]) => `<option value="${v}"${((st.snd || {})[k] || d.def) === v ? ' selected' : ''}>${t}</option>`).join('')}</select><button class="btn icon" data-play="${k}" aria-label="Прослушать">▶</button></span></label>`).join('')}
      </div><p class="note">«Появление цели» объёмное: слышно, с какой стороны появился шар.</p></div>
      <div class="card" id="set-dev"><h2>Разработчику</h2>
        ${EDIT_BUILTINS ? '<p class="note">Сейчас встроенные сценарии открыты для правки: в карточке сценария есть «Название и категория» и «Изменить уровень» для лёгкого, среднего и сложного.</p>' : `<div class="lgrid"><label class="chk"><input type="checkbox" data-calibmode="1"${st.calibMode ? ' checked' : ''}><span><b>Режим редактора встроенных сценариев</b><br><span class="d">У встроенных сценариев появятся «Название и категория» (имя, описание, перенос в другую группу) и «Изменить уровень» — параметры лёгкого, среднего и сложного уровня.</span></span></label></div>`}
        <p class="note">Откалибровано уровней: ${nCal}. Изменено встроенных: ${Object.keys(st.over || {}).length}. Своих сценариев: ${(st.custom || []).length}. Плейлистов: ${(st.playlists || []).length}. Выгрузка собирает всё это в один файл — его можно отправить разработчику, чтобы сделать значениями по умолчанию.</p>
        <div class="row" style="margin-top:12px"><button class="btn" id="dev-export">Выгрузить калибровку и сценарии</button><button class="btn" id="dev-download">Скачать файлом</button>${nCal ? '<button class="btn ghost" id="dev-reset">Сбросить калибровку</button>' : ''}</div>
        <textarea id="dev-code" placeholder="Сюда выгрузится JSON. Чтобы загрузить чужую калибровку — вставьте JSON и нажмите «Загрузить»." style="margin-top:12px"></textarea>
        <div class="row" style="margin-top:8px"><button class="btn sm" id="dev-import">Загрузить из текста</button></div></div>
    </div>`;
  }
  function devBundle() { return JSON.stringify({ app: 'AimLite', version: App.VERSION, calib: st.calib || {}, over: st.over || {}, custom: st.custom || [], presets: st.presets || {}, playlists: st.playlists || [] }, null, 1); }

  // ---------- Отрисовка ----------
  let rendering = false;
  function renderMain() {
    if (rendering) return;
    const m = $('main-body'), act = document.activeElement;
    // Сначала снимаем фокус с поля ввода: его «change» сработает до перерисовки, а не во время замены разметки.
    if (act && m.contains(act) && act.blur) { rendering = true; act.blur(); rendering = false; }
    rendering = true;
    try { renderMainInner(m); } finally { rendering = false; }
  }
  function renderMainInner(m) {
    sideMode(!!creator);
    if (creator) { m.innerHTML = creatorHtml(); creatorPreview(); return; }
    if (tab === 'play') {
      if (view === 'results' && lastRes) m.innerHTML = viewResults();
      else if (st.sel.pl && plOf(st.sel.pl)) m.innerHTML = viewPlaylist();
      else { st.sel.pl = null; m.innerHTML = viewDetail(); App.game.preview(scen(), st.sel.level); }
    }
    if (tab === 'stats') m.innerHTML = viewStats();
    if (tab === 'settings') { m.innerHTML = viewSettings(); App.crosshair.preview($('xh-prev')); }
  }
  function render() {
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    renderSide(); renderMain(); syncKeyLabels();
  }
  function startRun(durOverride) {
    const sc = scen();
    st.dur = durOverride != null ? durOverride : durOf(sc); App.game.setRank(rankDur(sc, st.sel.level)); App.sfx.init();
    App.game.setBest(bestLine(sc, st.sel.level)); App.game.start(sc, st.sel.level);
  }
  function selectScen(id, lvl, grp) {
    editor = null; creator = null; shareCode = null; meta = null; view = 'detail';
    const ns = App.findScenario(id);
    st.sel.scen = id; st.sel.pl = null;
    if (grp) st.openCat = grp; else if (ns && st.openCat !== 'fav') st.openCat = ns.cat;
    if (lvl) st.sel.level = lvl; else if (ns && !levelsOf(ns).some(l => l.id === st.sel.level)) st.sel.level = 'normal';
    App.save(); tab = 'play'; render();
  }

  // ---------- События ----------
  function playDemo(k) {
    if (k === 'track') { App.sfx.track(true, 0.2); setTimeout(() => App.sfx.track(true, 0.9), 400); setTimeout(() => App.sfx.track(false), 900); return; }
    if (k === 'spawn') { App.sfx.spawn({ x: -12, y: 0, z: -6 }); setTimeout(() => App.sfx.spawn({ x: 12, y: 0, z: -6 }), 450); return; }
    if (k === 'tick') { App.sfx.tick(false); setTimeout(() => App.sfx.tick(true), 400); return; }
    App.sfx.play(k === 'shield' ? 'shield' : k);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-goto],a[data-open]');
    if (a) { e.preventDefault(); if (a.dataset.goto) { const el = $(a.dataset.goto); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } else selectScen(a.dataset.open, a.dataset.lvl); return; }
    const t = e.target.closest('button');
    if (!t) return;
    if (t.id === 'm-yes') { closeModal(true); return; }
    if (t.id === 'm-no') { closeModal(false); return; }
    if (!($('ui').contains(t) || $('pause').contains(t))) return;
    if (t.dataset.tab) { tab = t.dataset.tab; editor = null; creator = null; meta = null; keyWait = null; render(); $('main').scrollTop = 0; return; }
    if (t.dataset.cat) { st.openCat = openGroup() === t.dataset.cat ? '__none' : t.dataset.cat; App.save(); renderSide(); return; }
    if (t.dataset.scen) { selectScen(t.dataset.scen, null, t.dataset.grp); return; }
    if (plClick(t)) return;
    if (t.dataset.fav) { const id = t.dataset.fav; st.fav = isFav(id) ? st.fav.filter(x => x !== id) : st.fav.concat(id); App.save(); renderSide(); renderMain(); return; }
    if (t.dataset.bcopy) { copyBuiltin(scen()); return; }
    if (t.dataset.meta) { const sc = scen(); meta = meta ? null : { name: sc.name, desc: sc.desc, cat: sc.cat }; renderMain(); return; }
    if (t.dataset.mcat) { readMeta(); meta.cat = t.dataset.mcat; renderMain(); return; }
    if (t.id === 'meta-cancel') { meta = null; renderMain(); return; }
    if (t.id === 'meta-save' || t.id === 'meta-reset') {
      const sc = scen(); st.over = st.over || {};
      if (t.id === 'meta-reset') delete st.over[sc.id];
      else { readMeta(); const o = sc._orig, v = {}; if (meta.name.trim() && meta.name.trim() !== o.name) v.name = meta.name.trim().slice(0, 40); if (meta.desc.trim() && meta.desc.trim() !== o.desc) v.desc = meta.desc.trim(); if (meta.cat !== o.cat) v.cat = meta.cat; if (Object.keys(v).length) st.over[sc.id] = v; else delete st.over[sc.id]; }
      App.applyOverrides(); meta = null; st.openCat = sc.cat; App.save(); render(); toast('Сохранено'); return;
    }
    if (t.dataset.ecat) { const n = $('e-name'); if (n) editor.name = n.value; editor.cat = t.dataset.ecat; renderMain(); return; }
    if (t.id === 'pl-next') { plNext(); return; }
    if (t.id === 'pl-stop') { const id = PL && PL.id; PL = null; st.sel.pl = id; view = 'detail'; toast('Плейлист прерван'); render(); return; }
    if (t.dataset.dur != null && t.classList.contains('chip')) { st.durBy = st.durBy || {}; st.durBy[scen().id + ':' + st.sel.level] = +t.dataset.dur; App.save(); renderMain(); return; }
    if (t.dataset.level) { editor = null; meta = null; st.sel.level = t.dataset.level; App.save(); render(); return; }
    if (t.dataset.pnew) { openEditor(scen(), null); renderMain(); const n = $('e-name'); if (n) n.focus(); return; }
    if (t.dataset.pedit) { openEditor(scen(), t.dataset.pedit); renderMain(); return; }
    if (t.dataset.pdel) {
      const sc = scen(), id = t.dataset.pdel, pr = App.presetOf(sc.id, id), n = runsOf(sc.id, id).length;
      confirmModal(`Удалить режим «${pr.name}»${n ? ` и его статистику (${n} забегов)` : ''}?`, 'Удалить', () => {
        st.presets[sc.id] = presetsOf(sc.id).filter(p => p.id !== id); st.runs = st.runs.filter(r => !(r.s === sc.id && r.l === id));
        if (st.sel.level === id) st.sel.level = 'normal'; if (lastRes && lastRes.l === id) lastRes = null; editor = null; App.save(); render();
      });
      return;
    }
    if (t.dataset.calib) { const sc = scen(); if (sc.kind === 'custom') openCreator(null, { sid: sc.id, lvl: st.sel.level }); else openEditor(sc, null, st.sel.level); render(); return; }
    if (t.dataset.calibReset) { const sc = scen(), lv = st.sel.level; confirmModal(`Сбросить калибровку уровня «${lvlName(lv)}» к значениям по умолчанию?`, 'Сбросить', () => { delete st.calib[sc.id][lv]; App.save(); render(); }); return; }
    if (t.dataset.edur) { const n = $('e-name'); if (n) editor.name = n.value; editor.dur = +t.dataset.edur; renderMain(); return; }
    if (t.id === 'e-save') { saveEditor(scen(), false); return; }
    if (t.id === 'e-cancel') { editor = null; renderMain(); return; }
    if (handleCreatorClick(t)) return;
    if (t.id === 'start') { startRun(); return; }
    if (t.id === 'again') { if (PL) { PL.repeat = true; plRun(); } else startRun(); return; }
    if (t.id === 'to-detail') { view = 'detail'; renderMain(); return; }
    if (t.id === 'show-res') { view = 'results'; renderMain(); $('main').scrollTop = 0; return; }
    if (t.dataset.key) { keyWait = keyWait === t.dataset.key ? null : t.dataset.key; renderMain(); return; }
    if (t.id === 'keys-reset') { st.keys = Object.assign({}, KEY_DEF); keyWait = null; App.save(); renderMain(); syncKeyLabels(); return; }
    if (t.dataset.vgrid) { st.video.grid = t.dataset.vgrid; App.save(); App.game.applyVideo(); renderMain(); return; }
    if (t.dataset.vaniso) { st.video.aniso = +t.dataset.vaniso; App.save(); App.game.applyVideo(); renderMain(); return; }
    if (t.dataset.vscale) { st.video.scale = +t.dataset.vscale; App.save(); App.game.applyVideo(); renderMain(); return; }
    if (t.id === 'v-reload') { App.save(); location.reload(); return; }
    if (t.dataset.themeSet) { st.theme = t.dataset.themeSet; App.save(); App.theme.apply(); renderMain(); return; }
    if (t.dataset.cpre) { st.colors = Object.assign({}, App.COLOR_PRESETS[+t.dataset.cpre].c); App.save(); App.game.applyColors(); renderMain(); return; }
    if (t.dataset.xhp) { Object.assign(st.xh, App.XH_PRESETS[+t.dataset.xhp].c); App.save(); App.crosshair.draw(); renderMain(); return; }
    if (t.dataset.play) { App.sfx.init(); playDemo(t.dataset.play); return; }
    if (t.id === 'dev-export') { const ta = $('dev-code'); ta.value = devBundle(); copyText(ta, null); return; }
    if (t.id === 'dev-download') {
      const a2 = document.createElement('a'); a2.href = URL.createObjectURL(new Blob([devBundle()], { type: 'application/json' }));
      a2.download = 'aimlite-calibration.json'; document.body.appendChild(a2); a2.click(); setTimeout(() => { URL.revokeObjectURL(a2.href); a2.remove(); }, 500); return;
    }
    if (t.id === 'dev-reset') { confirmModal('Сбросить калибровку всех уровней к значениям по умолчанию?', 'Сбросить', () => { st.calib = {}; App.save(); renderMain(); }); return; }
    if (t.id === 'dev-import') {
      let o = null; try { o = JSON.parse($('dev-code').value); } catch (err) { o = null; }
      if (!o || typeof o !== 'object') { toast('Это не JSON выгрузки AimLite.'); return; }
      st.calib = st.calib || {};
      for (const sid in (o.calib || {})) st.calib[sid] = Object.assign({}, st.calib[sid] || {}, o.calib[sid]);
      let n = 0;
      for (const c of (Array.isArray(o.custom) ? o.custom : [])) {
        if (!c || !c.id || !String(c.id).startsWith('c-')) continue;
        const base = typeof c.base === 'string' && App.SCENARIOS.some(x => x.id === c.base) ? c.base : null;
        const item = { id: String(c.id), name: String(c.name || 'Сценарий').slice(0, 40), params: base ? CR.cleanRaw(c.params) : CR.sanitize(c.params), dur: [60, 120, 300].includes(+c.dur) ? +c.dur : 60, cat: typeof c.cat === 'string' ? c.cat : 'mine' };
        if (base) item.base = base;
        const i = st.custom.findIndex(x => x.id === item.id); if (i >= 0) st.custom[i] = item; else st.custom.push(item); n++;
      }
      st.over = st.over || {};
      for (const sid in (o.over || {})) { const v = o.over[sid]; if (v && typeof v === 'object') st.over[sid] = { name: v.name ? String(v.name).slice(0, 40) : undefined, desc: v.desc ? String(v.desc) : undefined, cat: v.cat }; }
      for (const pl of (Array.isArray(o.playlists) ? o.playlists : [])) {
        if (!pl || !String(pl.id || '').startsWith('pl-') || !Array.isArray(pl.items)) continue;
        const item = { id: String(pl.id), name: String(pl.name || 'Плейлист').slice(0, 40), items: pl.items.filter(it => it && typeof it.s === 'string').map(it => ({ s: it.s, l: String(it.l || 'normal'), n: Math.max(1, Math.min(20, +it.n || 1)), dur: [30, 60, 120, 300].includes(+it.dur) ? +it.dur : 60 })) };
        const i = st.playlists.findIndex(x => x.id === item.id); if (i >= 0) st.playlists[i] = item; else st.playlists.push(item);
      }
      App.applyOverrides();
      App.save(); toast(`Загружено: калибровка, правки и ${n} сценариев`); render(); return;
    }
    if (t.id === 'p-resume') { App.game.resume(); return; }
    if (t.id === 'p-restart') { App.game.restart(); return; }
    if (t.id === 'p-quit') { const hadPL = !!PL; App.game.quit(); if (!hadPL) toast('Забег прерван'); return; }
    if (t.id === 'p-end') { App.game.end(); return; }
    if (t.id === 'reset') { confirmModal('Удалить всю статистику? Это нельзя отменить.', 'Удалить всё', () => { st.runs = []; lastRes = null; App.save(); render(); }); }
  });
  document.addEventListener('input', e => {
    const el = e.target;
    if (el.id === 'search') { search = el.value; renderSide(); return; }
    if (el.dataset.vol) { st.vol = +el.value; $('vol-v').textContent = Math.round(st.vol * 100) + '%'; App.save(); App.sfx.init(); App.sfx.setVol(); App.sfx.hit(); return; }
    if (el.dataset.cnum && creator) {
      const v = parseFloat(el.value);
      if (isFinite(v) && v >= +el.min && v <= +el.max) { creator.params[el.dataset.cnum] = v; creator.params = CR.sanitize(creator.params); const sm = $('c-sum'); if (sm) sm.textContent = CR.describe(creator.params); creatorPreview(); }
      return;
    }
    if (el.dataset.vgridA) { st.video.gridA = +el.value; $('vgridA-v').textContent = Math.round(el.value * 100) + '%'; App.save(); App.game.applyVideo(); return; }
    if (el.dataset.bcol) { st.colors = st.colors || {}; st.colors[el.dataset.bcol] = el.value; App.save(); App.game.applyColors(); App.crosshair.preview($('xh-prev')); return; }
    if (el.dataset.xh) {
      st.xh[el.dataset.xh] = el.type === 'color' ? el.value : +el.value;
      const v = $('xv-' + el.dataset.xh); if (v) v.textContent = el.value;
      App.save(); App.crosshair.draw(); App.crosshair.preview($('xh-prev'));
    }
  });
  document.addEventListener('change', e => {
    const el = e.target;
    const clamp = () => { let v = parseFloat(el.value); if (!isFinite(v)) return null; v = Math.min(+el.max, Math.max(+el.min, v)); el.value = v; return v; };
    if (el.dataset.learn) { setLearn(el.dataset.learn, el.checked); return; }
    if (el.dataset.prof) { setLearn('profile', el.dataset.prof); return; }
    if (el.dataset.fps) { st.showFps = el.checked; App.save(); return; }
    if (el.dataset.dying) { st.dying = el.value; App.save(); return; }
    if (el.dataset.calibmode) { st.calibMode = el.checked; App.save(); toast(el.checked ? 'Режим калибровки включён — кнопка появится у встроенных сценариев' : 'Режим калибровки выключен'); return; }
    if (el.dataset.snd) { st.snd = st.snd || {}; st.snd[el.dataset.snd] = el.value; App.save(); App.sfx.init(); playDemo(el.dataset.snd); return; }
    if (el.dataset.mouse) { const v = clamp(); if (v == null) return; st.mouse[el.dataset.mouse] = v; App.save(); $('cmtext').textContent = cmText(); return; }
    if (el.dataset.eparam && editor) { const v = el.tagName === 'SELECT' ? el.value : clamp(); if (v == null) return; editor.params[el.dataset.eparam] = v; return; }
    if (el.dataset.vaa) { st.video.aa = el.checked; App.save(); renderMain(); return; }
    if (el.dataset.addpl) { const v = el.value; el.value = ''; if (v) addToPlaylist(v === '__new' ? null : v, scen()); return; }
    if (el.id === 'pl-name') { const pl = plOf(st.sel.pl); if (pl) { pl.name = el.value.trim().slice(0, 40) || pl.name; App.save(); renderSide(); } return; }
    if (el.dataset.pls != null || el.dataset.pll != null || el.dataset.pld != null || el.dataset.pln != null) {
      const pl = plOf(st.sel.pl); if (!pl) return;
      const i = +(el.dataset.pls ?? el.dataset.pll ?? el.dataset.pld ?? el.dataset.pln), it = pl.items[i];
      if (el.dataset.pls != null) { it.s = el.value; const ns = App.findScenario(it.s); if (ns && !levelsOf(ns).some(l => l.id === it.l)) it.l = 'normal'; }
      if (el.dataset.pll != null) it.l = el.value;
      if (el.dataset.pld != null) it.dur = +el.value;
      if (el.dataset.pln != null) it.n = Math.max(1, Math.min(20, Math.round(+el.value) || 1));
      App.save(); renderMain(); renderSide(); return;
    }
    if (handleCreatorChange(el)) return;
    if (el.dataset.elearn && editor) { editor.learn[el.dataset.elearn] = el.checked; return; }
    if (el.dataset.eprof && editor) { editor.learn.profile = el.dataset.eprof; return; }
  });

  // Клавиатура в меню, на паузе и на экране итогов (в самом забеге «заново» обрабатывает game.js).
  const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' && a.type !== 'checkbox' && a.type !== 'radio' && a.type !== 'range' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT'); };
  document.addEventListener('keydown', e => {
    if (keyWait) {                                    // назначение горячей клавиши
      e.preventDefault();
      if (e.code !== 'Escape') {
        const other = Object.keys(KEY_DEF).find(k => k !== keyWait && keyOf(k) === e.code);
        st.keys = Object.assign({}, KEY_DEF, st.keys);
        if (other) st.keys[other] = st.keys[keyWait];   // занятую клавишу меняем местами
        st.keys[keyWait] = e.code; App.save(); syncKeyLabels();
      }
      keyWait = null; renderMain(); return;
    }
    if (!$('modal').hidden) {
      if (e.code === 'Escape') { e.preventDefault(); closeModal(false); }
      else if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); closeModal(true); }
      return;
    }
    const phase = App.game.phase();
    if (phase === 'paused' && !$('pause').hidden) {
      if (e.code === 'Escape') { if (performance.now() - pausedAt > 400) { e.preventDefault(); App.game.resume(); } return; }
      if (e.code === keyOf('restart')) { e.preventDefault(); App.game.restart(); return; }
      if (e.code === keyOf('end')) { e.preventDefault(); App.game.end(); return; }
      if (e.code === keyOf('quit')) { e.preventDefault(); const hadPL = !!PL; App.game.quit(); if (!hadPL) toast('Забег прерван'); return; }
      return;
    }
    if ($('ui').hidden || typing()) return;
    // Enter/пробел на кнопке в фокусе браузер и так превращает в клик — второй раз не запускаем
    if ((e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') && document.activeElement && document.activeElement.tagName === 'BUTTON') return;
    if (tab === 'play' && !creator) {
      if (view === 'results' && lastRes) {
        if (PL) {
          if (e.code === keyOf('start')) { e.preventDefault(); plNext(); return; }
          if (e.code === keyOf('restart')) { e.preventDefault(); PL.repeat = true; plRun(); return; }
          if (e.code === 'Escape') { e.preventDefault(); const id = PL.id; PL = null; st.sel.pl = id; view = 'detail'; toast('Плейлист прерван'); render(); }
          return;
        }
        if (e.code === keyOf('restart') || e.code === keyOf('start')) { e.preventDefault(); startRun(); return; }
        if (e.code === 'Escape') { e.preventDefault(); view = 'detail'; renderMain(); return; }
        return;
      }
      if (st.sel.pl) { if (e.code === keyOf('start')) { e.preventDefault(); plStart(); } return; }
      if (e.code === keyOf('start') && !editor) { e.preventDefault(); startRun(); return; }
      if ((e.code === 'ArrowDown' || e.code === 'ArrowUp') && !editor) {
        const all = App.allScenarios().slice().sort((a, b) => App.CATEGORIES.findIndex(c => c.id === a.cat) - App.CATEGORIES.findIndex(c => c.id === b.cat));
        const i = all.findIndex(s => s.id === st.sel.scen), j = Math.max(0, Math.min(all.length - 1, i + (e.code === 'ArrowDown' ? 1 : -1)));
        if (j !== i) { e.preventDefault(); selectScen(all[j].id, null, all[j].cat); }
        return;
      }
      if (/^Digit[123]$/.test(e.code) && !editor && !scen().custom) { st.sel.level = App.LEVELS[+e.code.slice(5) - 1].id; App.save(); render(); }
    }
  });

  App.ui = {
    show(res) {
      if (res) {
        const sc = App.findScenario(res.s);
        if (res.ranked !== false) {
          const rs = runsOf(res.s, res.l), prev = bestOf(rs), last10 = rs.slice(-10);
          res.first = !prev; res.best = !!prev && res.score > prev.score;
          res.prevBest = prev ? prev.score : null;
          res.prevAvg = last10.length ? avgOf(last10) : null;
          const rec = Object.assign({}, res); delete rec.tl;
          st.runs.push(rec);
          if (st.runs.length > 1000) st.runs.splice(0, st.runs.length - 1000);
          App.save();
          if (res.best) App.sfx.record();
        }
        lastRes = res; view = 'results';
        if (PL) { const rec = { s: res.s, l: res.l, score: res.score, acc: res.acc, ranked: res.ranked, best: res.best }; if (PL.repeat && PL.results.length > PL.i) PL.results[PL.i] = rec; else PL.results.push(rec); PL.repeat = false; }
        if (sc) { st.sel.scen = sc.id; st.sel.level = res.l; st.sel.pl = null; }
        tab = 'play'; editor = null; creator = null;
      }
      else if (PL) { const id = PL.id; PL = null; st.sel.pl = id; view = 'detail'; toast('Плейлист прерван'); }
      $('ui').hidden = false; $('hud').hidden = true; $('pause').hidden = true; $('xh').style.display = 'none';
      render(); $('main').scrollTop = 0;
      const s = $('pl-next') || $('again') || $('start') || $('pl-start'); if (s) s.focus({ preventScroll: true });
    },
    hide() { $('ui').hidden = true; $('pause').hidden = true; $('hud').hidden = false; $('xh').style.display = ''; syncKeyLabels(); },
    pause() { pausedAt = performance.now(); $('pmsg').textContent = 'Время не идёт. Esc или «Продолжить» — вернуться в забег.'; $('pause').hidden = false; $('xh').style.display = 'none'; syncKeyLabels(); $('p-resume').focus(); },
    pauseMsg(t) { $('pmsg').textContent = t; },
    msg(t) { toast(t); }
  };
  App.ui.show(null);
})();
