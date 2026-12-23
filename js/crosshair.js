// Перекрестие рисуется на canvas в реальных пикселях экрана, чтобы линии были чёткими.
(() => {
  const XH_PRESETS = [
    { name: 'Точка-крест', c: { color: '#2ee6d6', th: 1, len: 2, gap: 0, ol: 1, olA: 0.6, dot: 0 } },
    { name: 'Плотная точка-крест', c: { color: '#2ee6d6', th: 2, len: 1, gap: 0, ol: 1, olA: 0.6, dot: 0 } },
    { name: 'Точка', c: { color: '#2ee6d6', th: 2, len: 0, gap: 0, ol: 1, olA: 0.6, dot: 0 } },
    { name: 'Классика', c: { color: '#2ee6d6', th: 2, len: 5, gap: 3, ol: 1, olA: 0.8, dot: 0 } }
  ];

  // Возвращает прямоугольники крестика в координатах canvas размера n×n.
  function rects(c) {
    const th = Math.max(1, Math.round(c.th)), len = Math.max(0, Math.round(c.len));
    const gap = Math.max(0, Math.round(c.gap)), ol = Math.max(0, Math.round(c.ol));
    const dot = Math.max(0, Math.round(c.dot));
    const R = Math.max(gap + len, Math.ceil(dot / 2)) + ol + 1;
    const n = 2 * R + th, o = R, list = [];
    if (len > 0) {
      list.push([o - gap - len, o, len, th], [o + th + gap, o, len, th]);
      list.push([o, o - gap - len, th, len], [o, o + th + gap, th, len]);
    }
    if (gap === 0 || len === 0) list.push([o, o, th, th]);
    if (dot > 0) { const d0 = o + th / 2 - dot / 2; list.push([Math.round(d0), Math.round(d0), dot, dot]); }
    return { n, list, ol };
  }

  function paint(ctx, c, x0, y0, s) {
    const { list, ol } = rects(c);
    if (ol > 0) {
      ctx.fillStyle = `rgba(0,0,0,${c.olA})`;
      for (const [x, y, w, h] of list) ctx.fillRect(x0 + (x - ol) * s, y0 + (y - ol) * s, (w + 2 * ol) * s, (h + 2 * ol) * s);
    }
    ctx.fillStyle = c.color;
    for (const [x, y, w, h] of list) ctx.fillRect(x0 + x * s, y0 + y * s, w * s, h * s);
  }

  // Рисует игровое перекрестие на canvas #xh.
  function draw(c = App.state.xh) {
    const cv = document.getElementById('xh');
    const dpr = window.devicePixelRatio || 1;
    const { n } = rects(c);
    cv.width = n; cv.height = n;
    cv.style.width = n / dpr + 'px'; cv.style.height = n / dpr + 'px';
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, n, n);
    paint(ctx, c, 0, 0, 1);
  }

  // Увеличенное превью поверх тёмного фона и цветов мишени.
  function preview(cv, c = App.state.xh) {
    const W = 240, H = 150;
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#121826'; ctx.fillRect(0, 0, W / 2, H);
    ctx.fillStyle = App.theme ? App.theme.color('base') : '#ff4d6d'; ctx.fillRect(W / 2, 0, W / 4, H);
    ctx.fillStyle = App.theme ? App.theme.color('on') : '#34d399'; ctx.fillRect(W * 3 / 4, 0, W / 4, H);
    const { n } = rects(c), s = Math.max(2, Math.min(10, Math.floor(110 / n)));
    paint(ctx, c, Math.round(W / 4 - n * s / 2), Math.round(H / 2 - n * s / 2), s);
    paint(ctx, c, Math.round(W * 0.625 - n / 2), Math.round(H / 2 - n / 2), 1);
    paint(ctx, c, Math.round(W * 0.875 - n / 2), Math.round(H / 2 - n / 2), 1);
  }

  App.XH_PRESETS = XH_PRESETS;
  App.crosshair = { draw, preview };
  draw();
  matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`).addEventListener?.('change', () => draw());
})();
