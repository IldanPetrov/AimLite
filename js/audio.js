// Звуки синтезируются Web Audio на лету — без файлов. App.sfx.init() вызывать по клику (требование браузеров).
// Для каждого события есть несколько вариантов (App.SOUNDS), выбор хранится в App.state.snd.
// Звуки с позицией (спавн, слом щита) идут через HRTF-панораму: слышно, откуда.
(() => {
  let ctx = null, master = null, trk = null, nbuf = null, lastListen = 0;
  const vol = () => (App.state.vol == null ? 0.6 : App.state.vol);

  const SOUNDS = {
    shot: { label: 'Выстрел', def: 'soft', opts: [['soft', 'Мягкий хлопок'], ['thump', 'Глухой удар'], ['tap', 'Тихий тап'], ['off', 'Выкл.']] },
    hit: { label: 'Попадание', def: 'ding', opts: [['ding', 'Дзынь'], ['pop', 'Поп'], ['chime', 'Колокольчик'], ['off', 'Выкл.']] },
    miss: { label: 'Промах', def: 'buzz', opts: [['buzz', 'Гудок вниз'], ['thud', 'Глухой'], ['blip', 'Короткий блип'], ['off', 'Выкл.']] },
    late: { label: 'Опоздание / упущен', def: 'fall', opts: [['fall', 'Нисходящий тон'], ['thud', 'Глухой'], ['off', 'Выкл.']] },
    track: { label: 'Трекинг', def: 'flutter', opts: [['flutter', 'Фр-фр'], ['grain', 'Треск'], ['hum', 'Гул'], ['off', 'Выкл.']] },
    shield: { label: 'Слом щита', def: 'crackle', opts: [['crackle', 'Треск-фырк'], ['thump', 'Шорох с ударом'], ['glass', 'Стекло'], ['off', 'Выкл.']] },
    spawn: { label: 'Появление цели (объёмный)', def: 'whoosh', opts: [['whoosh', 'Вжух'], ['pop', 'Поп'], ['bell', 'Звоночек'], ['off', 'Выкл.']] },
    coach: { label: 'Подсказки тренера (Learning)', def: 'tones', opts: [['tones', 'Тоны'], ['off', 'Выкл.']] },
    tick: { label: 'Последние 10 с', def: 'click', opts: [['click', 'Тик'], ['beep', 'Бип'], ['off', 'Выкл.']] }
  };
  const pick = k => ((App.state.snd || {})[k]) || SOUNDS[k].def;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = vol(); master.connect(ctx.destination);
    } catch (e) { ctx = null; }
  }
  function setVol() { if (master) master.gain.value = vol(); }
  function env(g, t, a, d, peak) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function noise() {
    if (!nbuf) {
      nbuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = nbuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return nbuf;
  }
  // Куда подключать звук: в общий выход или через панораму в точке pos = {x, y, z} (мировые координаты, игрок в 0,0,0).
  function dest(pos) {
    if (!pos) return master;
    const p = ctx.createPanner();
    p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 8; p.rolloffFactor = 0.5;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; }
    else p.setPosition(pos.x, pos.y, pos.z);
    p.connect(master);
    return p;
  }
  function tone(out, type, f0, f1, dur, peak, delay = 0) {
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, 0.004, dur, peak);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  function burst(out, dur, peak, type, freq, q = 1, delay = 0, f1 = 0) {
    const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    env(g, t, 0.002, dur, peak);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  const V = {
    shot: {
      soft: o => { burst(o, 0.09, 0.35, 'lowpass', 1100, 0.7); tone(o, 'sine', 150, 50, 0.09, 0.32); },
      thump: o => { burst(o, 0.07, 0.3, 'lowpass', 600, 0.7); tone(o, 'sine', 100, 40, 0.1, 0.4); },
      tap: o => { burst(o, 0.025, 0.25, 'bandpass', 1200, 2); }
    },
    hit: {
      ding: o => { tone(o, 'sine', 880, 1320, 0.11, 0.4); tone(o, 'triangle', 1760, 0, 0.2, 0.14, 0.035); },
      pop: o => { tone(o, 'sine', 500, 950, 0.07, 0.45); burst(o, 0.04, 0.2, 'highpass', 3000); },
      chime: o => { tone(o, 'triangle', 1320, 0, 0.25, 0.3); tone(o, 'triangle', 1980, 0, 0.3, 0.18, 0.06); }
    },
    miss: {
      buzz: o => { tone(o, 'sawtooth', 230, 80, 0.2, 0.22); burst(o, 0.12, 0.14, 'lowpass', 450); },
      thud: o => { tone(o, 'sine', 120, 50, 0.16, 0.45); burst(o, 0.1, 0.2, 'lowpass', 300); },
      blip: o => { tone(o, 'square', 300, 200, 0.06, 0.12); }
    },
    late: {
      fall: o => { tone(o, 'triangle', 520, 240, 0.28, 0.24); },
      thud: o => { tone(o, 'sine', 140, 60, 0.18, 0.4); }
    },
    shield: {
      // Треск-фырк: серия коротких щелчков шума с разной высотой + низкий выдох.
      crackle: o => {
        for (let i = 0; i < 9; i++) burst(o, 0.018 + Math.random() * 0.02, 0.35 + Math.random() * 0.25, 'bandpass', 1800 + Math.random() * 3500, 3, i * 0.026 + Math.random() * 0.012);
        burst(o, 0.22, 0.35, 'lowpass', 900, 0.8, 0.01, 250); tone(o, 'sine', 110, 55, 0.18, 0.25);
      },
      thump: o => { burst(o, 0.22, 0.45, 'bandpass', 1600, 1.2); burst(o, 0.12, 0.25, 'lowpass', 600, 1, 0.02); tone(o, 'sine', 120, 60, 0.15, 0.3); },
      glass: o => { burst(o, 0.28, 0.5, 'bandpass', 3800, 2); tone(o, 'sine', 1250, 2500, 0.14, 0.18); tone(o, 'sine', 1900, 3800, 0.2, 0.1, 0.04); }
    },
    spawn: {
      whoosh: (o, k) => { burst(o, 0.28, 0.6 * k, 'bandpass', 400, 1.5, 0, 1800); },
      pop: (o, k) => { tone(o, 'sine', 300, 700, 0.08, 0.5 * k); burst(o, 0.03, 0.3 * k, 'highpass', 2500); },
      bell: (o, k) => { tone(o, 'sine', 990, 0, 0.35, 0.35 * k); tone(o, 'sine', 1485, 0, 0.25, 0.12 * k, 0.01); }
    },
    // Разные по характеру звуки на каждую ошибку, чтобы различать их на слух, не глядя.
    coach: {
      tones: (o, k) => {
        if (k === 'perfect') { tone(o, 'sine', 1047, 0, 0.18, 0.22, 0.05); tone(o, 'sine', 1319, 0, 0.18, 0.18, 0.09); tone(o, 'sine', 1568, 0, 0.25, 0.16, 0.13); }
        if (k === 'over') { burst(o, 0.22, 0.4, 'bandpass', 800, 2, 0.04, 5000); }                       // «вжик» мимо
        if (k === 'under') { tone(o, 'sine', 160, 110, 0.12, 0.45, 0.04); tone(o, 'sine', 160, 110, 0.12, 0.35, 0.18); } // двойной глухой «тук-тук»
        if (k === 'crooked') { tone(o, 'triangle', 500, 380, 0.25, 0.22, 0.04); tone(o, 'triangle', 520, 400, 0.25, 0.12, 0.06); }
        if (k === 'profile') { tone(o, 'square', 330, 330, 0.08, 0.1, 0.04); tone(o, 'square', 247, 247, 0.12, 0.1, 0.14); }
      }
    },
    tick: {
      // u — последние секунды: ниже и громче («тик-тик-тик», в конце «тук-тук-тук»)
      click: (o, u) => { burst(o, 0.03, u ? 0.5 : 0.35, 'bandpass', u ? 1100 : 2600, 6); tone(o, 'sine', u ? 620 : 1400, 0, 0.05, u ? 0.26 : 0.15); },
      beep: (o, u) => { tone(o, 'sine', u ? 660 : 1320, 0, 0.08, u ? 0.32 : 0.2); }
    }
  };
  function play(kind, pos, arg) {
    if (!ctx) return;
    const v = pick(kind), fn = V[kind] && V[kind][v];
    if (fn) fn(dest(pos), arg == null ? 1 : arg);
  }

  // Непрерывный звук трекинга; prog 0..1 — сколько щита/HP уже снято.
  function track(on, prog = 0) {
    if (!ctx) return;
    if (!trk) {
      const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), am = ctx.createGain(), out = ctx.createGain();
      const lfo = ctx.createOscillator(), depth = ctx.createGain(), osc = ctx.createOscillator(), og = ctx.createGain();
      n.buffer = noise(); n.loop = true; f.Q.value = 0.8;
      am.gain.value = 0.5; lfo.type = 'triangle'; depth.gain.value = 0.5;
      osc.type = 'sine'; og.gain.value = 0;
      lfo.connect(depth); depth.connect(am.gain);
      out.gain.value = 0;
      n.connect(f); f.connect(am); am.connect(out); osc.connect(og); og.connect(out); out.connect(master);
      n.start(); lfo.start(); osc.start();
      trk = { f, out, lfo, depth, osc, og };
    }
    // Обновляем параметры только при заметном изменении: частые setTargetAtTime копят события и вызывают подлагивания.
    const v = pick('track');
    if (trk.on === on && trk.v === v && Math.abs(trk.prog - prog) < 0.04) return;
    trk.on = on; trk.v = v; trk.prog = prog;
    const t = ctx.currentTime, T = (p, x) => { p.cancelScheduledValues(t); p.setTargetAtTime(x, t, 0.03); };
    if (v === 'off') { T(trk.out.gain, 0); return; }
    if (v === 'flutter') { trk.f.type = 'lowpass'; T(trk.f.frequency, 450 + 900 * prog); T(trk.lfo.frequency, 14 + 20 * prog); T(trk.depth.gain, 0.5); T(trk.og.gain, 0); }
    if (v === 'grain') { trk.f.type = 'bandpass'; T(trk.f.frequency, 2000 + 2500 * prog); T(trk.lfo.frequency, 30 + 35 * prog); T(trk.depth.gain, 0.5); T(trk.og.gain, 0); }
    if (v === 'hum') { trk.f.type = 'lowpass'; T(trk.f.frequency, 300); T(trk.lfo.frequency, 6); T(trk.depth.gain, 0.2); T(trk.og.gain, 0.5); T(trk.osc.frequency, 90 + 140 * prog); }
    T(trk.out.gain, on ? 0.35 : 0);
  }
  // Ориентация слушателя = камера (для объёмных звуков).
  function listen(f, u) {
    if (!ctx) return;
    const now = performance.now();
    if (now - lastListen < 30) return;            // 30 раз в секунду достаточно для объёмного звука
    lastListen = now;
    const L = ctx.listener;
    if (L.forwardX) {
      L.forwardX.value = f.x; L.forwardY.value = f.y; L.forwardZ.value = f.z;
      L.upX.value = u.x; L.upY.value = u.y; L.upZ.value = u.z;
    } else if (L.setOrientation) L.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z);
  }

  App.SOUNDS = SOUNDS;
  App.sfx = {
    init, setVol, track, listen, play,
    shot: () => play('shot'), hit: () => play('hit'), miss: () => play('miss'), late: () => play('late'),
    kill: () => play('hit'), shieldBreak: pos => play('shield', pos), spawn: (pos, k) => play('spawn', pos, k),
    tick: u => play('tick', null, u), coach: k => play('coach', null, k),
    record() { if (!ctx || pick('hit') === 'off') return; const o = master; [523, 659, 784, 1047].forEach((f, i) => tone(o, 'triangle', f, 0, 0.22, 0.22, i * 0.09)); tone(o, 'sine', 1568, 0, 0.5, 0.15, 0.4); }
  };
})();
