// Меню: список сценариев, уровни, статистика, настройки мыши и перекрестия.
(() => {
  const st = App.state, $ = i => document.getElementById(i);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => String(+(+v).toFixed(2)).replace('.', ',');
  let tab = 'play', lastRes = null, resetArm = false;

  const scen = () => App.findScenario(st.sel.scen) || App.SCENARIOS[0];
  const CR = App.CREATOR;
  const customOf = id => (st.custom || []).find(c => c.id === id) || null;
  const lvlName = id => {
    const l = App.LEVELS.find(x => x.id === id); if (l) return l.name;
    for (const sid in (st.presets || {})) { const p = App.presetOf(sid, id); if (p) return p.name; }
    return id;
  };
  const presetsOf = sid => (st.presets[sid] = st.presets[sid] || []);
  const levelsOf = sc => sc.custom ? [{ id: 'normal', name: '—', std: true }] : App.LEVELS.map(l => ({ id: l.id, name: l.name, std: true })).concat(presetsOf(sc.id).map(p => ({ id: p.id, name: p.name, std: false })));
  const rankDur = (sc, lv) => { if (sc.custom) { const c = customOf(sc.id); return c ? c.dur : 60; } const p = App.presetOf(sc.id, lv); return p ? p.dur : 60; };
  const lvlPart = (sc, l) => sc.custom ? '' : ` (${esc(lvlName(l))})`;
  const durLabel = v => v === 0 ? 'без ограничения' : v % 60 === 0 ? `${v / 60} мин` : `${v} с`;
  const ICON_EDIT = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/></svg>';
  const ICON_DEL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';
  let editor = null, confirmBox = null;   // editor: { id|null, name, params, dur, learn }
  let creator = null, shareCode = null;  // creator: { id|null, name, params, dur }
  const runsOf = (sid, l) => st.runs.filter(r => r.s === sid && (!l || r.l === l));
  const unit = sc => sc.kind === 'custom' ? CR.unit(sc.common) : ({ corridor: ' уб.', shield: ' тап.', click: ' оч.', learn: ' оч.', pick: ' уб.', scatter: ' тап.', breakaway: ' уб.' }[sc.kind] || '%');
  const pctKind = sc => sc.kind === 'single' || (sc.kind === 'custom' && sc.common.inf);
  const trackOnly = sc => sc.kind === 'single' || sc.kind === 'corridor' || (sc.kind === 'custom' && !CR.hasTap(sc.common));
  const fmt = (sc, r) => pctKind(sc) ? `${num(r.score)}%` : `${num(r.score)}${unit(sc)}`;
  const bestOf = rs => rs.length ? rs.reduce((a, b) => (b.score > a.score ? b : a)) : null;
  const when = t => new Date(t).toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  function spark(rs) {
    const v = rs.slice(-30).map(r => r.score);
    if (v.length < 2) return '';
    const mn = Math.min(...v), mx = Math.max(...v), rg = mx - mn || 1;
    const pts = v.map((y, i) => `${(i / (v.length - 1) * 100).toFixed(2)},${(27 - (y - mn) / rg * 24).toFixed(2)}`).join(' ');
    return `<svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-label="Динамика результатов"><polyline points="${pts}" fill="none" style="stroke:var(--teal)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>
      <p class="note">Последние ${v.length} забегов: от ${num(mn)} до ${num(mx)}</p>`;
  }

  // График итогов забега: очки (слева, бирюзовый) и точность (справа, 0–100%, синий) по времени.
  function drawChart(el, tl, sc) {
    if (!el || !tl || tl.length < 2) return;
    const W = el.clientWidth || 600, H = 200, L = 40, Rr = 44, T = 12, B = 26;
    const tMax = tl[tl.length - 1][0] || 1, single = pctKind(sc);
    const sv = tl.map(r => r[1]), sMin = Math.min(0, ...sv), sMax = Math.max(1, ...sv);
    const X = t => L + (t / tMax) * (W - L - Rr);
    const YS = v => T + (1 - (v - sMin) / (sMax - sMin)) * (H - T - B);
    const YA = v => T + (1 - v / 100) * (H - T - B);
    let g = '';
    for (let i = 0; i <= 4; i++) {
      const y = T + i * (H - T - B) / 4;
      g += `<line x1="${L}" x2="${W - Rr}" y1="${y}" y2="${y}" style="stroke:var(--line)"/>`;
      if (!single) g += `<text x="${L - 6}" y="${y + 4}" text-anchor="end" style="fill:var(--teal)" font-size="11">${num(sMax - i * (sMax - sMin) / 4)}</text>`;
      g += `<text x="${W - Rr + 6}" y="${y + 4}" style="fill:var(--accent2)" font-size="11">${100 - i * 25}%</text>`;
    }
    for (let t = 0; t <= tMax + 1e-6; t += tMax > 90 ? 20 : 10) g += `<text x="${X(t)}" y="${H - 8}" text-anchor="middle" style="fill:var(--mute)" font-size="11">${Math.round(t)} с</text>`;
    const path = (pts) => pts.length ? `M${pts.map(([x, y]) => x.toFixed(1) + ',' + y.toFixed(1)).join('L')}` : '';
    const acc = tl.filter(r => r[2] != null).map(r => [X(r[0]), YA(r[2])]);
    const sc2 = tl.map(r => [X(r[0]), YS(r[1])]);
    el.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${g}
      <path d="${path(acc)}" fill="none" style="stroke:var(--acc)" stroke-width="2"/>
      ${single ? '' : `<path d="${path(sc2)}" fill="none" style="stroke:var(--teal)" stroke-width="2.5"/>`}</svg>`;
  }

  // ---------- Сценарии ----------
  function renderList() {
    let html = '', grp = '';
    App.SCENARIOS.forEach(sc => {
      if (sc.group !== grp) { grp = sc.group; html += `<div class="grp">${esc(grp)}</div>`; }
      const b = bestOf(runsOf(sc.id, st.sel.scen === sc.id ? st.sel.level : null));
      html += `<button class="item scen${sc.id === st.sel.scen && !creator ? ' on' : ''}" data-scen="${sc.id}">
        <span class="k">${sc.targets || 1}</span><span>${esc(sc.name)}</span>
        <span class="bs">${b ? fmt(sc, b) : ''}</span></button>`;
    });
    const mine = CR.list();
    html += `<div class="grp">Мои сценарии</div>`;
    mine.forEach(sc => {
      const b = bestOf(runsOf(sc.id));
      html += `<button class="item scen${sc.id === st.sel.scen && !creator ? ' on' : ''}" data-scen="${sc.id}"><span class="k">${sc.targets}</span><span>${esc(sc.name)}</span><span class="bs">${b ? fmt(sc, b) : ''}</span></button>`;
    });
    html += `<button class="item add${creator && !creator.id ? ' on' : ''}" data-cnew="1">+ Создать сценарий</button>`;
    $('scen-list').innerHTML = html;
  }

  function paramSummary(sc, p) {
    if (sc.kind === 'custom') return CR.describe(p);
    if (sc.kind === 'scatter') return [`большой ${num(p.rad)} м, ${num(p.speed)} м/с, ${num(p.ttk)} с трекинга`, `маленькие ${num(p.smallRad)} м, ${num(p.smallSpeed)} м/с, ${num(p.smallLife)} с на тап`, `зона ${num(p.zoneW)}×${num(p.zoneH)}°`, `дистанция ${num(p.dist)} м`].join(' · ');
    if (sc.kind === 'breakaway') return [`радиус ${num(p.rad)} м`, `скорость ${num(p.speed)} м/с`, p.method === 'track' ? `${num(p.ttk)} с трекинга` : 'один клик', `живёт ${num(p.life)} с`, `усложнение: ${p.adapt === 'speed' ? 'скорость' : 'размер'}`, `зона ${num(p.zoneW)}×${num(p.zoneH)}°`, `дистанция ${num(p.dist)} м`].join(' · ');
    if (sc.kind === 'pick') return [`радиус ${num(p.rad)} м`, `время на выбор ${num(p.window)} с → ×${num(p.winStep)} за успех, не меньше ${num(p.winMin)} с`, `зона ${num(p.zoneW)}×${num(p.zoneH)}°`, `дистанция ${num(p.dist)} м`].join(' · ');
    if (sc.kind === 'click' || sc.kind === 'learn') return [`${p.count} шаров`, `радиус ${num(p.rad)} м`, `дистанция ${num(p.dist)} м`, `штраф за промах ${num(p.penalty)}`].join(' · ');
    const parts = [`скорость ${num(p.speed)} м/с`, `радиус ${num(p.rad)} м`, `реакция ${num(p.react)}`];
    const patName = { wander: 'плавный рандом', hybrid: 'гибрид' }[p.pattern];
    if (sc.kind === 'shield' || sc.kind === 'corridor') parts.push(`зона ${num(p.zoneW)}×${num(p.zoneH)}°`);
    if (sc.kind === 'shield') {
      parts.push(`щит ${num(p.shieldT)} с`, `окно ${num(p.window)} с`, `${num(p.startD)}→${num(p.maxD)} м, шаг ${num(p.step)} м`, patName);
    } else if (sc.kind === 'corridor') {
      parts.push(patName);
      parts.push(`${num(p.ttk)} с до убийства`, `реген ${num(p.regen)}/с`, `${num(p.startD)}→${num(p.maxD)} м, шаг ${num(p.step)} м`);
      parts.push(p.timeout > 0 ? `таймаут ${p.timeout} с` : 'без таймаута');
    } else parts.push(`зона ${num(p.zoneW)}×${num(p.zoneH)}°`, `дистанция ${num(p.dist)} м`);
    return parts.join(' · ');
  }

  function renderDetail() {
    sideMode(!!creator);
    if (creator) { $('scen-detail').innerHTML = creatorHtml(); creatorPreview(); return; }
    const sc = scen(), lv = st.sel.level, p = App.scenParams(sc, lv);
    const rs = runsOf(sc.id, lv), b = bestOf(rs);
    let html = '';
    if (lastRes && lastRes.s === sc.id) {
      const r = lastRes;
      html += recBanner(sc, r);
      html += `<div class="res">${r.ranked === false ? 'Тренировка без записи' : 'Последний забег'}${lvlPart(sc, r.l)}: <b>${fmt(sc, r)}</b>` +
        (sc.kind === 'custom' ? customResult(sc, r) : '') +
        (sc.kind === 'corridor' ? ` · упущено ${r.lost} · дальше всего ${num(r.maxD)} м · на цели ${num(r.acc)}%` : '') +
        (sc.kind === 'shield' ? ` · промахов ${r.miss} · поздно ${r.late} · реакция ${r.react ? r.react + ' мс' : '—'} · дальше всего ${num(r.maxD)} м` : '') +
        (sc.kind === 'learn' && r.lrn ? learnSummary(r) : '') +
        (sc.kind === 'pick' ? ` · не тот цвет ${r.bad} · промахов ${r.miss} · поздно ${r.late} · успешных ${num(r.acc)}% · реакция ${r.react ? r.react + ' мс' : '—'} · самое короткое окно ${r.minWin ? r.minWin + ' мс' : '—'}` : '') +
        (sc.kind === 'scatter' ? ` · больших ${r.big} · промахов ${r.miss} · упущено ${r.lost} · точность ${num(r.acc)}%` : '') +
        (sc.kind === 'breakaway' ? ` · макс. сложность ${r.maxK} · промахов ${r.miss} · поздно ${r.late} · успешных ${num(r.acc)}%` : '') +
        (sc.kind === 'click' || sc.kind === 'learn' ? ` · попаданий ${r.hits} · промахов ${r.miss} · точность ${num(r.acc)}% · ${num(r.kps)} уб./с` : '') +

        (r.tl && r.tl.length > 1 ? `<div class="chart" id="res-chart"></div><div class="legend">${pctKind(sc) ? '' : '<span><i style="background:var(--teal)"></i>очки</span>'}<span><i style="background:var(--acc)"></i>${trackOnly(sc) ? 'на цели' : 'точность'}, %</span></div>` : '') +
        `</div>`;
    }
    html += `<h2>${esc(sc.name)}</h2><p class="desc">${esc(sc.desc)}</p>`;
    const pr = App.presetOf(sc.id, lv);
    if (sc.custom) html += `<div class="chips"><button class="chip" data-cedit="${sc.id}">${ICON_EDIT}&nbsp;Изменить</button><button class="chip" data-cdup="${sc.id}">Копия</button><button class="chip" data-cshare="${sc.id}">Поделиться</button><button class="chip icon" data-cdel="${sc.id}" aria-label="Удалить сценарий">${ICON_DEL}</button></div>` +
      (shareCode && shareCode.id === sc.id ? `<div class="card ed"><h3 style="margin-top:0">Код сценария</h3><textarea id="share-code" readonly>${esc(shareCode.code)}</textarea><div class="row" style="margin-top:8px"><button class="ghost" id="share-copy">Скопировать</button><span class="hint" id="share-ok"></span></div><p class="hint">Отправьте код другу: в AimLite он нажмёт «+ Создать сценарий» → «Вставить код».</p></div>` : '');
    else html += `<div class="chips">${levelsOf(sc).map(l => `<button class="chip${l.id === lv ? ' on' : ''}${l.std ? '' : ' mine'}" data-level="${l.id}">${esc(l.name)}</button>` +
      (!l.std && l.id === lv ? `<button class="chip icon" data-pedit="${l.id}" aria-label="Изменить режим">${ICON_EDIT}</button><button class="chip icon" data-pdel="${l.id}" aria-label="Удалить режим">${ICON_DEL}</button>` : '')).join('')}
      <button class="chip add" data-pnew="1">+ Свой режим</button></div>`;
    if (confirmBox) html += confirmHtml();
    if (editor) html += editorHtml(sc);
    else {
      html += `<p class="sum">${esc(paramSummary(sc, p))}</p>`;
      if (sc.kind === 'learn') html += pr ? `<p class="sum">${esc(learnText(pr.learn || learnOpts()))}</p>` : learnToggles();
      const d = durOf(sc), rd = rankDur(sc, lv);
      html += `<h3>Время забега</h3><div class="chips">${DURS.map(([v, t]) => `<button class="chip${d === v ? ' on' : ''}" data-dur="${v}">${t}${v === rd && rd > 0 ? ' · рейтинг' : ''}</button>`).join('')}</div>`;
      html += `<p class="unr">${d === rd && rd > 0 ? `${durLabel(rd)} идёт в рекорды и историю этого режима.` : `Без записи: итог и график покажутся в конце, но в рекорды пойдёт только ${rd > 0 ? durLabel(rd) : '—'}.`}</p>`;
      html += `<button class="go" id="start">Старт</button>`;
    }
    html += sc.custom ? `<h3>Результаты</h3>` : `<h3>Уровень «${esc(lvlName(lv))}»</h3>`;
    if (rs.length) {
      const last10 = rs.slice(-10), avg = last10.reduce((s, r) => s + r.score, 0) / last10.length;
      html += `<div class="kpis"><div class="kpi"><div class="v">${fmt(sc, b)}</div><div class="l">рекорд</div></div>
        <div class="kpi"><div class="v">${num(avg)}${unit(sc)}</div><div class="l">среднее за 10</div></div>
        <div class="kpi"><div class="v">${rs.length}</div><div class="l">забегов</div></div>` +
        (sc.kind === 'corridor' || sc.kind === 'shield' || (sc.kind === 'custom' && sc.common.progDist) ? `<div class="kpi"><div class="v">${num(Math.max(...rs.map(r => r.maxD || 0)))} м</div><div class="l">дальше всего</div></div>` : '') +
        `</div>${spark(rs)}<ul class="runs">${rs.slice(-5).reverse().map(r => `<li><span>${when(r.t)}</span><span>${fmt(sc, r)} · ${trackOnly(sc) ? 'на цели' : 'точность'} ${num(r.acc)}%</span></li>`).join('')}</ul>`;
    } else html += `<p class="note">Пока нет забегов${sc.custom ? ' в этом сценарии' : ' на этом уровне'}.</p>`;
    $('scen-detail').innerHTML = html;
    if (lastRes && lastRes.s === sc.id) drawChart($('res-chart'), lastRes.tl, sc);
    App.game.preview(sc, lv);
  }

  // ---------- Сохранённые режимы: редактор и подтверждения ----------
  function editorHtml(sc) {
    const e = editor, fields = App.PARAMS.filter(q => App.paramFor(q, sc.kind)).map(q => q.type === 'select'
      ? `<label>${q.label}<select id="e-${q.k}" data-eparam="${q.k}">${q.options.map(([v, t]) => `<option value="${v}"${e.params[q.k] === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`
      : `<label>${q.label}<input type="number" id="e-${q.k}" data-eparam="${q.k}" min="${q.min}" max="${q.max}" step="${q.step}" value="${e.params[q.k]}"></label>`).join('');
    const lo = e.learn;
    const learn = sc.kind !== 'learn' ? '' : `<h3>Что отслеживать</h3><div class="lgrid">
      ${[['line', 'Прямая'], ['ou', 'Перелёт / недолёт'], ['trace', 'Трейс мыши']].map(([k, t]) => `<label class="chk"><input type="checkbox" data-elearn="${k}"${lo[k] ? ' checked' : ''}>${t}</label>`).join('')}
      </div><h3>Профиль скорости</h3><div class="lgrid">
      ${[['none', 'Не оценивать'], ['impulse', 'Next Target Impulse'], ['precise', 'Precise Flick']].map(([v, t]) => `<label class="chk"><input type="radio" name="eprof" data-eprof="${v}"${lo.profile === v ? ' checked' : ''}>${t}</label>`).join('')}</div>`;
    return `<div class="card ed"><h3 style="margin-top:0">${e.id ? 'Изменить режим' : 'Новый режим'}</h3>
      <div class="fields"><label>Название<input type="text" id="e-name" maxlength="40" value="${esc(e.name)}"></label></div>
      <h3>Параметры</h3><div class="fields">${fields}</div>${learn}
      <h3>Длительность для рейтинга</h3><div class="chips">${DURS.filter(([v]) => v > 0).map(([v, t]) => `<button class="chip${e.dur === v ? ' on' : ''}" data-edur="${v}">${t}</button>`).join('')}</div>
      <p class="unr">${e.id ? 'Если поменять параметры, длительность или что отслеживается, статистика этого режима обнулится. Переименование её сохраняет.' : 'Режим появится рядом с уровнями, со своими рекордами и историей.'}</p>
      <div class="pbtns" style="justify-content:flex-start;margin-top:12px"><button class="go" id="e-save" style="margin-top:0">Сохранить</button><button class="ghost" id="e-cancel">Отмена</button></div></div>`;
  }
  function confirmHtml() {
    const c = confirmBox;
    return `<div class="res warnbox"><b>${esc(c.text)}</b><div class="pbtns" style="justify-content:flex-start;margin-top:10px">
      <button class="go danger-go" id="c-yes" style="margin-top:0">${esc(c.yes)}</button><button class="ghost" id="c-no">Отмена</button></div></div>`;
  }
  function openEditor(sc, id) {
    const pr = id ? App.presetOf(sc.id, id) : null;
    const base = App.scenParams(sc, pr ? pr.id : (App.LEVELS.some(l => l.id === st.sel.level) ? st.sel.level : 'normal'));
    const n = presetsOf(sc.id).length + 1;
    editor = { id: pr ? pr.id : null, name: pr ? pr.name : `Мой режим ${n}`, params: Object.assign({}, base),
      dur: pr ? pr.dur : 60, learn: Object.assign({}, learnOpts(), (pr && pr.learn) || {}) };
    confirmBox = null;
  }
  function saveEditor(sc, force) {
    const e = editor, name = ($('e-name').value || '').trim() || 'Мой режим';
    const list = presetsOf(sc.id);
    if (!e.id) {
      const id = 'u-' + Date.now().toString(36);
      list.push({ id, name, params: e.params, dur: e.dur, learn: sc.kind === 'learn' ? e.learn : undefined });
      st.sel.level = id;
    } else {
      const pr = App.presetOf(sc.id, e.id);
      const changed = presetChanged(sc, pr, e);
      const n = runsOf(sc.id, e.id).length;
      if (changed && n && !force) {
        confirmBox = { text: `Параметры изменились — ${n} забегов этого режима будут удалены, чтобы рекорды были честными. Сохранить?`, yes: 'Да, сохранить', act: () => saveEditor(sc, true) };
        e.name = name; return;
      }
      if (changed) st.runs = st.runs.filter(r => !(r.s === sc.id && r.l === e.id));
      Object.assign(pr, { name, params: e.params, dur: e.dur, learn: sc.kind === 'learn' ? e.learn : undefined });
    }
    editor = null; confirmBox = null; App.save();
  }
  // Сравнение по значениям, без учёта порядка ключей и типа (4 и "4" — одно и то же); имя не учитывается.
  function presetChanged(sc, pr, e) {
    const cur = App.scenParams(sc, pr.id), same = (a, b) => String(a) === String(b);
    for (const q of App.PARAMS) if (App.paramFor(q, sc.kind) && !same(cur[q.k], e.params[q.k])) return true;
    if (!same(pr.dur, e.dur)) return true;
    if (sc.kind === 'learn') { const a = Object.assign({}, learnOpts(), pr.learn || {}); for (const k of ['line', 'ou', 'trace', 'profile']) if (!same(a[k], e.learn[k])) return true; }
    return false;
  }
  function askDelete(sc, id) {
    const pr = App.presetOf(sc.id, id), n = runsOf(sc.id, id).length;
    confirmBox = { text: `Удалить режим «${pr.name}»${n ? ` и его статистику (${n} забегов)` : ''}?`, yes: 'Удалить', act: () => {
      st.presets[sc.id] = presetsOf(sc.id).filter(p => p.id !== id);
      st.runs = st.runs.filter(r => !(r.s === sc.id && r.l === id));
      if (st.sel.level === id) st.sel.level = 'normal';
      if (lastRes && lastRes.l === id) lastRes = null;
      App.save();
    } };
    editor = null;
  }

  // ---------- Конструктор сценариев ----------
  function customResult(sc, r) {
    const p = sc.common, bits = [];
    if (!p.inf) bits.push(`убито ${r.kills}`);
    if (CR.hasTap(p)) bits.push(`промахов ${r.miss}`, `точность ${num(r.acc)}%`); else bits.push(`на цели ${num(r.acc)}%`);
    if (r.lost) bits.push(`упущено ${r.lost}`);
    if (p.progDist) bits.push(`дальше всего ${num(r.maxD)} м`);
    return ' · ' + bits.join(' · ');
  }
  function openCreator(id) {
    const c = id ? customOf(id) : null;
    creator = c ? { id: c.id, name: c.name, params: CR.sanitize(c.params), dur: c.dur, imp: '' }
      : { id: null, name: `Мой сценарий ${(st.custom || []).length + 1}`, params: CR.sanitize({}), dur: 60, imp: '' };
    confirmBox = null; shareCode = null; editor = null;
  }
  function sideMode(on) {
    $('ui').classList.toggle('side', on); document.body.classList.toggle('creating', on);
  }
  function creatorPreview() {
    if (!creator) return;
    const sc = CR.toScenario({ id: 'c-preview', name: creator.name || 'Предпросмотр', params: creator.params, dur: creator.dur });
    App.game.preview(sc, 'normal', { live: true, zone: true, shift: innerWidth > 780 ? $('ui').offsetWidth : 0 });
  }
  function readCreatorName() { const n = $('c-name'); if (n && creator) creator.name = n.value; }
  function creatorHtml() {
    const c = creator, p = c.params;
    const numF = sec => CR.NUM.filter(q => q.sec === sec && (!q.show || q.show(p))).map(q =>
      `<label>${q.label}<input type="number" data-cnum="${q.k}" min="${q.min}" max="${q.max}" step="${q.step}" value="${p[q.k]}"></label>`).join('');
    const chip = (k, v, t, extra) => `<button class="chip${p[k] === v ? ' on' : ''}" data-cset="${k}:${v}"${extra || ''}>${t}</button>`;
    const chk = (k, t, d) => `<label class="chk"><input type="checkbox" data-cbool="${k}"${p[k] ? ' checked' : ''}><span><b>${t}</b>${d ? `<br><span class="d">${d}</span>` : ''}</span></label>`;
    let h = `<h2>${c.id ? 'Изменить сценарий' : 'Новый сценарий'}</h2>
      <p class="legend-zone"><span><i style="background:rgba(255,59,77,.45)"></i>зона появления и движения</span>${p.gridOn ? '<span><i style="background:#fff;border:1px solid var(--line)"></i>узлы сетки</span>' : ''}${p.progDist ? '<span><i style="border:1px solid rgba(255,59,77,.6)"></i>предел отдаления</span>' : ''}</p>`;
    if (confirmBox) h += confirmHtml();
    if (!c.id) h += `<h3>Начать с шаблона</h3><div class="chips">${CR.TEMPLATES.map((t, i) => `<button class="chip" data-ctpl="${i}" title="${esc(t.d)}">${esc(t.name)}</button>`).join('')}</div>
      <p class="hint">Шаблон заполняет параметры, дальше всё можно поменять.</p>
      <h3>Или вставить код сценария</h3><textarea id="c-import" placeholder="AIMLITE1:…">${esc(c.imp || '')}</textarea>
      <div class="row" style="margin-top:8px"><button class="ghost" id="c-import-go">Загрузить из кода</button><span class="hint" id="c-import-msg"></span></div>`;
    h += `<div class="sec"><div class="fields" style="margin-top:12px"><label>Название<input type="text" id="c-name" maxlength="40" value="${esc(c.name)}"></label></div></div>`;
    h += `<div class="sec"><h3>Карта</h3><div class="mapgrid">${CR.MAPS.map(m => `<button class="chip${p.map === m.id ? ' on' : ''}" data-cset="map:${m.id}"><b>${m.name}</b><small>${m.desc}</small></button>`).join('')}</div>
      <div class="fields" style="margin-top:10px">${numF('map')}</div>${CR.mapOf(p.map).back ? '' : '<p class="hint">Дальней стены нет — цели можно отодвигать до 190 м.</p>'}</div>`;
    h += `<div class="sec"><h3>Цели</h3><div class="fields">${numF('tg')}</div>
      ${p.count > 1 ? `<div class="lgrid" style="margin-top:10px">${chk('oneActive', 'Активна одна цель', 'Остальные серые и неуязвимы; после убийства активной становится другая — как в Switch Track.')}</div>` : ''}</div>`;
    h += `<div class="sec"><h3>Сетка появления</h3><div class="lgrid">${chk('gridOn', 'Появляться только в узлах сетки', 'Зона делится на столбцы × строки, цели встают в центры клеток (свободные, не туда же, где только что была цель).')}</div>
      ${p.gridOn ? `<div class="fields" style="margin-top:10px">${numF('grid')}</div>${p.count > p.gridCols * p.gridRows ? '<p class="hint">Узлов меньше, чем шаров: часть шаров встанет в занятые узлы.</p>' : ''}` : ''}</div>`;
    const wideArc = p.zoneShape !== 'plane' && p.arcW > 150 && !['field', 'void'].includes(p.map);
    h += `<div class="sec"><h3>Движение</h3><div class="chips">${CR.MOVES.map(([v, t]) => chip('move', v, t)).join('')}</div>
      <h3>Форма зоны</h3><div class="mapgrid">${CR.ZONES.map(([v, t, d]) => `<button class="chip${p.zoneShape === v ? ' on' : ''}" data-cset="zoneShape:${v}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>
      <div class="fields" style="margin-top:10px">${numF('mv')}</div>
      <p class="hint">${p.zoneShape === 'plane' ? 'Зона в градусах: на любой дистанции она одинаковая для глаза и руки. В ней цели появляются и двигаются.' : 'Цели летают по дуге на расстоянии «Дистанция» от тебя. 360° — замкнутый круг, цель может обойти тебя сзади.'}</p>
      ${wideArc ? '<p class="hint" style="color:var(--bad)">У этой карты за спиной и по бокам стены — для широкой дуги лучше выбрать «Поле» или «Космос».</p>' : ''}</div>`;
    h += `<div class="sec"><h3>Шар</h3><div class="chips">${chip('type', 'track', 'Трекинг')}${chip('type', 'tap', 'Тап')}</div>
      <div class="lgrid" style="margin-top:10px">${p.type === 'track' ? chk('inf', 'Бесконечное HP', 'Убить нельзя, счёт — доля времени на цели.') : ''}${p.inf ? '' : chk('regen', 'Реген HP', 'Если цель не трогать, HP восстанавливается.')}</div>
      <div class="fields" style="margin-top:10px">${numF('hp')}</div>
      ${CR.hasTap(p) ? `<div class="lgrid" style="margin-top:10px">${chk('hoverTap', 'Подсветка тап-цели под прицелом', 'Цель светится ярче, когда прицел на ней. Без подсветки сложнее: понять, что попадёшь, можно только глазами.')}</div>` : ''}</div>`;
    h += `<div class="sec"><h3>Изменение со временем</h3><p class="hint" style="margin-top:0">Каждая цель после появления меняет размер или дистанцию с заданной скоростью — независимо от прогрессии.</p>
      <div class="lgrid" style="margin-top:10px">${chk('sizeAnim', 'Менять размер', 'Радиус идёт от стартового к конечному: меньше — уменьшается, больше — растёт.')}${p.sizeAnim ? chk('sizeDie', 'Исчезает, когда размер дошёл до конца', 'Считается упущенной.') : ''}
      ${chk('distAnim', 'Менять дистанцию', 'Цель приближается (сдвиг с минусом) или отдаляется.')}${p.distAnim ? chk('distDie', 'Исчезает, когда сдвиг закончился', 'Считается упущенной.') : ''}</div>
      <div class="fields" style="margin-top:10px">${numF('anim')}</div></div>`;
    const shv = p.shield ? p.shType : 'none';
    if (!p.inf) h += `<div class="sec"><h3>Щит</h3><div class="chips">${[['none', 'Без щита'], ['track', 'Снимается трекингом'], ['tap', 'Снимается тапами']].map(([v, t]) => `<button class="chip${shv === v ? ' on' : ''}" data-cshield="${v}">${t}</button>`).join('')}</div>
      <p class="hint">Щит — сфера вокруг шара: пока она есть, по ядру урон не проходит.</p>
      ${p.shield ? `<div class="lgrid" style="margin-top:10px">${chk('shRegen', 'Реген щита', 'Повреждённый щит восстанавливается; снятый — отрастает заново, если ядро не трогать (когда нет окна на добивание).')}</div>
      <div class="fields" style="margin-top:10px">${numF('sh')}</div>` : ''}</div>`;
    h += `<div class="sec"><h3>Правила</h3><div class="fields">${numF('rl')}</div>
      ${CR.hasTap(p) ? `<div class="lgrid" style="margin-top:10px">${chk('missBreak', 'Промах ломает ближайший шар', 'Как в Bardoz: при промахе исчезает цель, ближайшая к прицелу, и считается упущенной.')}</div>` : ''}</div>`;
    if (!p.inf) h += `<div class="sec"><h3>Прогрессия при хорошей игре</h3><p class="hint" style="margin-top:0">Каждое убийство — шаг вперёд, упущенная цель — шаг назад. Можно включать вместе.</p>
      <div class="lgrid" style="margin-top:10px">${chk('progDist', 'Отдалять', 'Цели плавно уезжают дальше.')}${chk('progShrink', 'Уменьшать', 'Радиус шаров уменьшается.')}${p.move !== 'static' ? chk('progSpeed', 'Ускорять', 'Шары двигаются быстрее.') : ''}</div>
      <div class="fields" style="margin-top:10px">${numF('pg')}</div></div>`;
    h += `<div class="sec">
      <h3>Длительность для рейтинга</h3><div class="chips">${DURS.filter(([v]) => v > 0).map(([v, t]) => `<button class="chip${c.dur === v ? ' on' : ''}" data-cdur="${v}">${t}</button>`).join('')}</div></div>`;
    h += `<p class="sum" id="c-sum">${esc(CR.describe(p))}</p>
      <p class="unr">${c.id ? 'Если поменять параметры или длительность, статистика сценария обнулится. Переименование её сохраняет.' : 'Сценарий появится в списке «Мои сценарии» со своими рекордами и историей.'}</p>
      <div class="pbtns" style="justify-content:flex-start;margin-top:12px"><button class="go" id="c-save" style="margin-top:0">Сохранить</button><button class="ghost" id="c-cancel">Отмена</button></div>`;
    return h;
  }
  const sameParams = (a, b) => JSON.stringify(CR.sanitize(a)) === JSON.stringify(CR.sanitize(b));
  function saveCreator(force) {
    readCreatorName();
    const c = creator, name = (c.name || '').trim() || 'Мой сценарий', params = CR.sanitize(c.params);
    st.custom = st.custom || [];
    if (!c.id) {
      const id = 'c-' + Date.now().toString(36);
      st.custom.push({ id, name, params, dur: c.dur });
      st.sel.scen = id; st.sel.level = 'normal';
    } else {
      const cur = customOf(c.id), changed = !sameParams(cur.params, params) || cur.dur !== c.dur, n = runsOf(c.id).length;
      if (changed && n && !force) { confirmBox = { text: `Параметры изменились — ${n} забегов этого сценария будут удалены, чтобы рекорды были честными. Сохранить?`, yes: 'Да, сохранить', act: () => saveCreator(true) }; return; }
      if (changed) st.runs = st.runs.filter(r => r.s !== c.id);
      Object.assign(cur, { name, params, dur: c.dur });
      st.sel.scen = c.id; st.sel.level = 'normal';
    }
    creator = null; confirmBox = null; App.save();
  }
  function handleCreatorClick(t) {
    if (t.dataset.cnew) { openCreator(null); render(); const n = $('c-name'); if (n) n.focus(); return true; }
    if (t.dataset.cedit) { openCreator(t.dataset.cedit); render(); return true; }
    if (t.dataset.cdup) {
      const c = customOf(t.dataset.cdup), id = 'c-' + Date.now().toString(36);
      st.custom.push({ id, name: (c.name + ' (копия)').slice(0, 40), params: CR.sanitize(c.params), dur: c.dur });
      st.sel.scen = id; st.sel.level = 'normal'; shareCode = null; App.save(); render(); return true;
    }
    if (t.dataset.cshare) { const c = customOf(t.dataset.cshare); shareCode = shareCode && shareCode.id === c.id ? null : { id: c.id, code: CR.encode(c) }; renderDetail(); return true; }
    if (t.id === 'share-copy') {
      const ta = $('share-code'), ok = $('share-ok');
      const done = () => { ok.textContent = 'Скопировано'; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(done, () => { ta.select(); ok.textContent = 'Выделено — нажмите Ctrl+C'; });
      else { ta.select(); ok.textContent = 'Выделено — нажмите Ctrl+C'; }
      return true;
    }
    if (t.dataset.cdel) {
      const c = customOf(t.dataset.cdel), n = runsOf(c.id).length;
      confirmBox = { text: `Удалить сценарий «${c.name}»${n ? ` и его статистику (${n} забегов)` : ''}?`, yes: 'Удалить', act: () => {
        st.custom = st.custom.filter(x => x.id !== c.id); st.runs = st.runs.filter(r => r.s !== c.id);
        if (lastRes && lastRes.s === c.id) lastRes = null;
        st.sel.scen = App.SCENARIOS[0].id; st.sel.level = 'normal'; shareCode = null; App.save();
      } };
      renderDetail(); return true;
    }
    if (!creator) return false;
    if (t.dataset.ctpl) { readCreatorName(); const tp = CR.TEMPLATES[+t.dataset.ctpl]; creator.params = CR.sanitize(tp.p); if (/^Мой сценарий/.test(creator.name)) creator.name = tp.name; renderDetail(); return true; }
    if (t.id === 'c-import-go') {
      const code = $('c-import').value, d = CR.decode(code);
      if (!d) { creator.imp = code; renderDetail(); $('c-import-msg').textContent = 'Не похоже на код сценария AimLite.'; return true; }
      Object.assign(creator, { name: d.name, params: d.params, dur: d.dur, imp: '' }); renderDetail(); $('c-import-msg').textContent = 'Загружено — проверьте и сохраните.'; return true;
    }
    if (t.dataset.cshield) { readCreatorName(); const v = t.dataset.cshield; creator.params.shield = v !== 'none'; if (v !== 'none') creator.params.shType = v; creator.params = CR.sanitize(creator.params); renderDetail(); return true; }
    if (t.dataset.cset) { readCreatorName(); const [k, v] = t.dataset.cset.split(':'); creator.params[k] = v; creator.params = CR.sanitize(creator.params); renderDetail(); return true; }
    if (t.dataset.cdur) { readCreatorName(); creator.dur = +t.dataset.cdur; renderDetail(); return true; }
    if (t.id === 'c-save') { saveCreator(false); render(); return true; }
    if (t.id === 'c-cancel') { creator = null; confirmBox = null; render(); return true; }
    if (t.id === 'c-yes' && confirmBox) { const a = confirmBox.act; confirmBox = null; a(); render(); return true; }
    if (t.id === 'c-no') { confirmBox = null; renderDetail(); return true; }
    return false;
  }
  // Числа применяются без перерисовки (чтобы не терять фокус), кроме тех, от которых зависят видимые поля.
  function handleCreatorChange(el) {
    if (!creator) return false;
    if (el.dataset.cnum) {
      let v = parseFloat(el.value); if (!isFinite(v)) return true;
      v = Math.min(+el.max, Math.max(+el.min, v)); el.value = v;
      const k = el.dataset.cnum; creator.params[k] = v; creator.params = CR.sanitize(creator.params);
      if (k === 'count' || k === 'gridCols' || k === 'gridRows') { readCreatorName(); renderDetail(); }
      else { const sm = $('c-sum'); if (sm) sm.textContent = CR.describe(creator.params); creatorPreview(); }
      return true;
    }
    if (el.dataset.cbool) { readCreatorName(); creator.params[el.dataset.cbool] = el.checked; creator.params = CR.sanitize(creator.params); renderDetail(); return true; }
    return false;
  }

  // ---------- Время забега: своё для каждого сценария и уровня ----------
  const DURS = [[60, '1 мин'], [120, '2 мин'], [300, '5 мин'], [0, 'Без ограничения']];
  const durOf = sc => { const v = (st.durBy || {})[sc.id + ':' + st.sel.level]; return v == null ? rankDur(sc, st.sel.level) : v; };

  // ---------- Рекорды и сравнение ----------
  const diffT = (sc, d) => pctKind(sc) ? `${num(Math.abs(d).toFixed(1))} п.п.` : `${num(Math.abs(d).toFixed(1))}${unit(sc)}`;
  function recBanner(sc, r) {
    if (r.ranked === false) return '';
    if (r.first) return `<div class="rec"><b class="big">${sc.custom ? 'Первый результат в этом сценарии' : `Первый результат на уровне «${esc(lvlName(r.l))}»`}</b>Теперь есть что бить: ${fmt(sc, r)}</div>`;
    const avg = r.prevAvg != null ? r.score - r.prevAvg : null;
    if (r.best) return `<div class="rec"><b class="big">Новый рекорд!</b>Было ${fmt(sc, { score: r.prevBest })} → стало <span class="up">${fmt(sc, r)}</span>, +${diffT(sc, r.score - r.prevBest)}` +
      (avg != null ? ` · выше вашего среднего за 10 на ${diffT(sc, avg)}` : '') + ` · так держать</div>`;
    return `<div class="res">До рекорда ${diffT(sc, r.prevBest - r.score)} (рекорд ${fmt(sc, { score: r.prevBest })})` +
      (avg != null ? (avg >= 0 ? ` · лучше вашего среднего за 10 на ${diffT(sc, avg)}` : ` · ниже среднего за 10 на ${diffT(sc, avg)}`) : '') + `</div>`;
  }
  function bestLine(sc, lvl) {
    const rd = rankDur(sc, lvl);
    if (rd <= 0 || durOf(sc) !== rd) return 'без записи';
    const b = bestOf(runsOf(sc.id, lvl));
    return b ? `рекорд ${fmt(sc, b)}` : 'первый забег на этом уровне';
  }

  // ---------- Bardoz Learning: тумблеры и итоги ----------
  const learnOpts = () => Object.assign({ line: true, ou: true, trace: true, profile: 'none' }, st.learn || {});
  function learnToggles() {
    const o = learnOpts();
    const chk = (k, t, d) => `<label class="chk"><input type="checkbox" data-learn="${k}"${o[k] ? ' checked' : ''}><span><b>${t}</b><br><span class="d">${d}</span></span></label>`;
    const rad = (v, t, d) => `<label class="chk"><input type="radio" name="prof" data-prof="${v}"${o.profile === v ? ' checked' : ''}><span><b>${t}</b>${d ? `<br><span class="d">${d}</span>` : ''}</span></label>`;
    return `<h3>Что отслеживать</h3><div class="lgrid">
      ${chk('line', 'Прямая', 'Коридор шириной с шар от прошлой цели к новой. Выход за кромки снижает очки.')}
      ${chk('ou', 'Перелёт / недолёт', 'Где прицел остановился: в шаре (лучше в центре), до него или за ним.')}
      ${chk('trace', 'Трейс мыши', 'След прицела: красный — медленно, синий — быстро. Прошлый флик остаётся бледным.')}
      </div><h3>Профиль скорости</h3><div class="lgrid">
      ${rad('none', 'Не оценивать', '')}
      ${rad('impulse', 'Next Target Impulse', 'Разгон сразу после выстрела, пока прицел у прошлой цели. Дальше держишь скорость или накатываешься, без нового разгона. У цели можно одно добивание, два — уже ошибка.')}
      ${rad('precise', 'Precise Flick', 'Старт любой, но до цели скорость только растёт или держится (просадка до 8%). Тормозить — в пределах одного диаметра от края цели, одним движением, без дофликов.')}
      </div>`;
  }
  function readEditorName() { const n = $('e-name'); if (n && editor) editor.name = n.value; }
  function learnText(o) {
    const on = [o.line && 'прямая', o.ou && 'перелёт/недолёт', o.trace && 'трейс'].filter(Boolean);
    return `Отслеживается: ${on.length ? on.join(', ') : 'ничего'} · профиль: ${{ none: 'не оценивается', impulse: 'Next Target Impulse', precise: 'Precise Flick' }[o.profile]}`;
  }
  function learnSummary(r) {
    const l = r.lrn, o = l.opts || {}, bits = [];
    if (o.line) bits.push(`прямая ${num(l.straight)}%`);
    if (o.ou) bits.push(`перелётов ${l.over}, недолётов ${l.under}, стоп ${num(l.stop)}r от центра`);
    if (o.profile === 'impulse') bits.push(`импульс ${num(l.imp)}%`);
    if (o.profile === 'precise') bits.push(`precise ${num(l.prec)}%`);
    bits.push(`флик ${l.ms} мс`, `качество ${num(l.q)}%`);
    return '<br>' + bits.join(' · ');
  }

  // ---------- Статистика ----------
  function renderStats() {
    const rows = [];
    App.allScenarios().forEach(sc => levelsOf(sc).forEach(l => {
      const rs = runsOf(sc.id, l.id);
      if (!rs.length) return;
      const last10 = rs.slice(-10), avg = last10.reduce((s, r) => s + r.score, 0) / last10.length;
      rows.push(`<tr><td data-l="Сценарий">${esc(sc.name)}</td><td data-l="Уровень">${esc(l.name)}</td><td data-l="Забегов">${rs.length}</td>
        <td data-l="Рекорд">${fmt(sc, bestOf(rs))}</td><td data-l="Среднее за 10">${num(avg)}${unit(sc)}</td>
        <td data-l="Последний">${when(rs[rs.length - 1].t)}</td></tr>`);
    }));
    $('tab-stats').innerHTML = `<div class="card"><h2>Статистика</h2>` +
      (rows.length ? `<table class="stack"><thead><tr><th>Сценарий</th><th>Уровень</th><th>Забегов</th><th>Рекорд</th><th>Среднее за 10</th><th>Последний</th></tr></thead><tbody>${rows.join('')}</tbody></table>`
        : `<p class="note">Сыграйте любой сценарий — результаты появятся здесь.</p>`) +
      `<p class="note">Хранится в этом браузере, последние 1000 забегов.</p>
      <button class="ghost danger" id="reset">${resetArm ? 'Точно удалить всю статистику? Нажмите ещё раз' : 'Сбросить статистику'}</button></div>`;
  }

  // ---------- Настройки ----------
  const XH_FIELDS = [
    { k: 'th', label: 'Толщина', min: 1, max: 6, step: 1 },
    { k: 'len', label: 'Длина лучей', min: 0, max: 12, step: 1 },
    { k: 'gap', label: 'Зазор в центре', min: 0, max: 8, step: 1 },
    { k: 'ol', label: 'Обводка', min: 0, max: 3, step: 1 },
    { k: 'olA', label: 'Прозрачность обводки', min: 0, max: 1, step: 0.1 },
    { k: 'dot', label: 'Центральная точка', min: 0, max: 6, step: 1 }
  ];
  function cmText() {
    const dpc = st.mouse.vs * 0.07, cm = 360 / (dpc * st.mouse.dpi) * 2.54;
    return `= ${num(cm.toFixed(1))} см на 360° · ${dpc.toFixed(4)}° на отсчёт мыши (как в Valorant: сенса × 0,07°)`;
  }
  function renderSettings() {
    const x = st.xh;
    $('tab-settings').innerHTML = `<div class="set">
      <div class="card"><h2>Мышь и экран</h2><div class="fields">
        <label>Сенса Valorant<input type="number" id="m-vs" data-mouse="vs" min="0.01" max="10" step="0.001" value="${st.mouse.vs}"></label>
        <label>DPI<input type="number" id="m-dpi" data-mouse="dpi" min="100" max="32000" step="50" value="${st.mouse.dpi}"></label>
        <label>FOV по горизонтали<input type="number" id="m-fov" data-mouse="fov" min="60" max="130" step="1" value="${st.mouse.fov}"></label>
        <label><span>Громкость: <b id="vol-v">${Math.round(st.vol * 100)}%</b></span><input type="range" id="m-vol" data-vol="1" min="0" max="1" step="0.05" value="${st.vol}"></label>
        <label class="chk"><input type="checkbox" id="m-fps" data-fps="1"${st.showFps ? ' checked' : ''}>Показывать FPS в игре</label>
      </div><p class="note" id="cmtext">${cmText()}</p>
      <p class="note">FOV 103 совпадает с Valorant на мониторе 16:9. Где браузер поддерживает, ввод идёт без ускорения ОС.</p></div>
      <div class="card"><h2>Перекрестие</h2>
        <div class="chips">${App.XH_PRESETS.map((pr, i) => `<button class="chip" data-xhp="${i}">${pr.name}</button>`).join('')}</div>
        <div class="xhrow" style="margin-top:14px"><canvas id="xh-prev" aria-label="Превью перекрестия"></canvas>
        <div class="fields"><label>Цвет<input type="color" id="x-color" data-xh="color" value="${x.color}"></label>
        ${XH_FIELDS.map(f => `<label><span>${f.label}: <b id="xv-${f.k}">${x[f.k]}</b></span><input type="range" id="x-${f.k}" data-xh="${f.k}" min="${f.min}" max="${f.max}" step="${f.step}" value="${x[f.k]}"></label>`).join('')}
        </div></div><p class="note">Размеры в пикселях экрана. Слева увеличенный вид, справа реальный размер на фоне шара.</p></div>
      <div class="card"><h2>Видео</h2>
        <h3 style="margin-top:4px">Сетка на стенах</h3><div class="chips">${[['tex', 'Текстура (без ряби)'], ['lines', 'Тонкие линии'], ['off', 'Без сетки']].map(([v, t]) => `<button class="chip${st.video.grid === v ? ' on' : ''}" data-vgrid="${v}">${t}</button>`).join('')}</div>
        <label style="margin-top:10px">Яркость сетки: <b id="vgridA-v">${Math.round(st.video.gridA * 100)}%</b><input type="range" min="0.15" max="1" step="0.05" value="${st.video.gridA}" data-vgrid-a="1"></label>
        <h3>Анизотропная фильтрация</h3><div class="chips">${[[1, 'Выкл.'], [4, '4×'], [8, '8×'], [16, '16×']].map(([v, t]) => `<button class="chip${st.video.aniso === v ? ' on' : ''}" data-vaniso="${v}">${t}</button>`).join('')}</div>
        <h3>Масштаб рендера</h3><div class="chips">${[[0.5, '50%'], [0.75, '75%'], [1, '100%'], [1.5, '150%'], [2, '200%']].map(([v, t]) => `<button class="chip${st.video.scale === v ? ' on' : ''}" data-vscale="${v}">${t}</button>`).join('')}</div>
        <div class="lgrid" style="margin-top:12px"><label class="chk"><input type="checkbox" data-vaa="1"${st.video.aa ? ' checked' : ''}><span><b>Сглаживание краёв (MSAA)</b><br><span class="d">Сглаживает края шаров и линий.${st.video.aa !== App.game.msaa ? ' Применится после перезагрузки.' : ''}</span></span></label></div>
        ${st.video.aa !== App.game.msaa ? '<button class="ghost" id="v-reload" style="margin-top:8px">Перезагрузить сейчас</button>' : ''}
        <p class="note">Рябь сетки вдали убирает «Текстура»: линии плавно сливаются с расстоянием. Анизотропия держит пол и стены чёткими под углом. Масштаб выше 100% — сглаживание суперсэмплингом, сильнее грузит видеокарту; ниже 100% — для слабых ПК.</p></div>
      <div class="card"><h2>Тема</h2><div class="chips">${App.THEMES.map(t => `<button class="chip${(st.theme || 'system') === t.id ? ' on' : ''}" data-theme-set="${t.id}">${t.name}</button>`).join('')}</div>
        <p class="note">«Как в системе» переключается вместе со светлой или тёмной темой Windows, macOS или телефона. Арена тоже меняет цвета.</p></div>
      <div class="card"><h2>Цвета шаров</h2><div class="chips">${App.COLOR_PRESETS.map((pr, i) => `<button class="chip" data-cpre="${i}">${pr.name}</button>`).join('')}</div>
        <div class="swatches" style="margin-top:14px">${App.BALL_COLORS.map(d => `<label><input type="color" data-bcol="${d.k}" value="${App.theme.color(d.k)}">${d.label}</label>`).join('')}</div>
        <p class="note">Свечение шара подстраивается под выбранный цвет. «Для дальтоников» заменяет пары красный/зелёный на оранжевый/голубой.</p></div>
      <div class="card"><h2>Звуки</h2><div class="fields">
        ${Object.entries(App.SOUNDS).map(([k, d]) => `<label>${d.label}<span class="snd"><select id="snd-${k}" data-snd="${k}">${d.opts.map(([v, t]) => `<option value="${v}"${((st.snd || {})[k] || d.def) === v ? ' selected' : ''}>${t}</option>`).join('')}</select><button class="ghost play" data-play="${k}" aria-label="Прослушать">▶</button></span></label>`).join('')}
      </div><p class="note">«Появление цели» объёмное: в игре слышно, с какой стороны появился шар.</p></div>
    </div>`;
    App.crosshair.preview($('xh-prev'));
  }

  function render() {
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    ['play', 'stats', 'settings'].forEach(t => { $('tab-' + t).hidden = t !== tab; });
    if (tab === 'play') { renderList(); renderDetail(); }
    if (tab === 'stats') renderStats();
    if (tab === 'settings') renderSettings();
  }

  // ---------- события ----------
  function playDemo(k) {
    if (k === 'track') { App.sfx.track(true, 0.2); setTimeout(() => App.sfx.track(true, 0.9), 400); setTimeout(() => App.sfx.track(false), 900); return; }
    if (k === 'spawn') { App.sfx.spawn({ x: -12, y: 0, z: -6 }); setTimeout(() => App.sfx.spawn({ x: 12, y: 0, z: -6 }), 450); return; }
    if (k === 'tick') { App.sfx.tick(false); setTimeout(() => App.sfx.tick(true), 400); return; }
    App.sfx.play(k === 'shield' ? 'shield' : k);
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('button');
    if (!t || !($('ui').contains(t) || $('pause').contains(t))) return;
    if (t.dataset.tab) { tab = t.dataset.tab; resetArm = false; render(); return; }
    if (t.dataset.scen) { editor = null; confirmBox = null; creator = null; shareCode = null;
      const ns = App.findScenario(t.dataset.scen);
      if (ns && !levelsOf(ns).some(l => l.id === st.sel.level)) st.sel.level = 'normal'; st.sel.scen = t.dataset.scen; App.save(); render(); return; }
    if (t.dataset.dur != null && t.classList.contains('chip')) { st.durBy = st.durBy || {}; st.durBy[scen().id + ':' + st.sel.level] = +t.dataset.dur; App.save(); renderDetail(); return; }
    if (t.dataset.pnew) { if (editor) readEditorName(); openEditor(scen(), null); renderDetail(); $('e-name').focus(); return; }
    if (t.dataset.pedit) { openEditor(scen(), t.dataset.pedit); renderDetail(); return; }
    if (t.dataset.pdel) { askDelete(scen(), t.dataset.pdel); renderDetail(); return; }
    if (t.dataset.edur) { readEditorName(); editor.dur = +t.dataset.edur; renderDetail(); return; }
    if (t.id === 'e-save') { saveEditor(scen(), false); render(); return; }
    if (t.id === 'e-cancel') { editor = null; confirmBox = null; renderDetail(); return; }
    if (t.id === 'c-yes') { const a = confirmBox.act; confirmBox = null; a(); render(); return; }
    if (t.id === 'c-no') { confirmBox = null; renderDetail(); return; }
    if (t.dataset.level) { editor = null; confirmBox = null; st.sel.level = t.dataset.level; App.save(); render(); return; }
    if (handleCreatorClick(t)) return;
    if (t.dataset.vgrid) { st.video.grid = t.dataset.vgrid; App.save(); App.game.applyVideo(); renderSettings(); return; }
    if (t.dataset.vaniso) { st.video.aniso = +t.dataset.vaniso; App.save(); App.game.applyVideo(); renderSettings(); return; }
    if (t.dataset.vscale) { st.video.scale = +t.dataset.vscale; App.save(); App.game.applyVideo(); renderSettings(); return; }
    if (t.id === 'v-reload') { App.save(); location.reload(); return; }
    if (t.dataset.themeSet) { st.theme = t.dataset.themeSet; App.save(); App.theme.apply(); renderSettings(); return; }
    if (t.dataset.cpre) { st.colors = Object.assign({}, App.COLOR_PRESETS[+t.dataset.cpre].c); App.save(); App.game.applyColors(); renderSettings(); return; }
    if (t.dataset.xhp) { Object.assign(st.xh, App.XH_PRESETS[+t.dataset.xhp].c); App.save(); App.crosshair.draw(); renderSettings(); return; }
    if (t.dataset.play) { App.sfx.init(); playDemo(t.dataset.play); return; }
    if (t.id === 'p-resume') { App.game.resume(); return; }
    if (t.id === 'p-restart') { App.game.restart(); return; }
    if (t.id === 'p-quit') { App.game.quit(); App.ui.msg('Забег прерван.'); return; }
    if (t.id === 'p-end') { App.game.end(); return; }
    if (t.id === 'start') { st.dur = durOf(scen()); App.game.setRank(rankDur(scen(), st.sel.level)); App.sfx.init(); $('msg').hidden = true; App.game.setBest(bestLine(scen(), st.sel.level)); App.game.start(scen(), st.sel.level); return; }
    if (t.id === 'reset') {
      if (!resetArm) { resetArm = true; renderStats(); return; }
      st.runs = []; resetArm = false; lastRes = null; App.save(); renderStats();
    }
  });
  document.addEventListener('input', e => {
    const el = e.target;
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
    if (el.dataset.learn) { st.learn = learnOpts(); st.learn[el.dataset.learn] = el.checked; App.save(); return; }
    if (el.dataset.prof) { st.learn = learnOpts(); st.learn.profile = el.dataset.prof; App.save(); return; }
    if (el.dataset.fps) { st.showFps = el.checked; App.save(); return; }
    if (el.dataset.snd) { st.snd = st.snd || {}; st.snd[el.dataset.snd] = el.value; App.save(); App.sfx.init(); playDemo(el.dataset.snd); return; }
    if (el.dataset.mouse) { const v = clamp(); if (v == null) return; st.mouse[el.dataset.mouse] = v; App.save(); $('cmtext').textContent = cmText(); }
    if (el.dataset.dur) { return; }
    if (el.dataset.eparam && editor) {
      const v = el.tagName === 'SELECT' ? el.value : clamp(); if (v == null) return;
      editor.params[el.dataset.eparam] = v; App.game.preview(scen(), st.sel.level); return;
    }
    if (el.dataset.vaa) { st.video.aa = el.checked; App.save(); renderSettings(); return; }
    if (handleCreatorChange(el)) return;
    if (el.dataset.elearn && editor) { editor.learn[el.dataset.elearn] = el.checked; return; }
    if (el.dataset.eprof && editor) { editor.learn.profile = el.dataset.eprof; return; }
  });

  App.ui = {
    show(res) {
      if (res) {
        $('msg').hidden = true;
        const sc = App.findScenario(res.s);
        if (res.ranked !== false) {
          const rs = runsOf(res.s, res.l), prev = bestOf(rs), last10 = rs.slice(-10);
          res.first = !prev; res.best = !!prev && res.score > prev.score;
          res.prevBest = prev ? prev.score : null;
          res.prevAvg = last10.length ? last10.reduce((a, b) => a + b.score, 0) / last10.length : null;
          const rec = Object.assign({}, res); delete rec.tl;
          st.runs.push(rec);
          if (st.runs.length > 1000) st.runs.splice(0, st.runs.length - 1000);
          App.save();
          if (res.best) App.sfx.record();
        }
        lastRes = res;
        if (sc) { st.sel.scen = sc.id; st.sel.level = res.l; }
        tab = 'play';
      }
      $('ui').hidden = false; $('hud').hidden = true; $('pause').hidden = true; $('xh').style.display = 'none';
      render();
      const s = $('start'); if (s) s.focus();
    },
    hide() { $('ui').hidden = true; $('pause').hidden = true; $('hud').hidden = false; $('xh').style.display = ''; },
    pause() { $('pmsg').textContent = 'Забег остановлен, время не идёт.'; $('pause').hidden = false; $('xh').style.display = 'none'; $('p-resume').focus(); },
    pauseMsg(t) { $('pmsg').textContent = t; },
    msg(t) { const m = $('msg'); m.textContent = t; m.hidden = false; }
  };
  App.ui.show(null);
})();
