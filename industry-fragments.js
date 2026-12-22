(() => {
  const detail = document.querySelector('#industries .industry-detail');
  if (!detail) return;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const activeImage = () => detail.querySelector('[role=tabpanel]:not([hidden]) img');
  let current = activeImage(), layer, frame;

  function finish() {
    cancelAnimationFrame(frame);
    layer?.remove();
    layer = null;
  }

  // Match object-fit: cover and each photograph's individual focal point.
  function crop(image, width, height) {
    const surface = document.createElement('canvas');
    surface.width = width;
    surface.height = height;
    const ctx = surface.getContext('2d');
    if (!ctx) return null;
    if (image instanceof HTMLCanvasElement) {
      ctx.drawImage(image, 0, 0, width, height);
    } else {
      const ratio = Math.max(width / image.naturalWidth, height / image.naturalHeight);
      const w = image.naturalWidth * ratio, h = image.naturalHeight * ratio;
      const [x, y] = getComputedStyle(image).objectPosition.split(' ').map(value => Number.parseFloat(value));
      ctx.drawImage(image, (width - w) * x / 100, (height - h) * y / 100, w, h);
    }
    return surface;
  }

  function transition(before, after) {
    const rect = after.getBoundingClientRect();
    if (reduce.matches || document.hidden || !before?.naturalWidth || !after.naturalWidth ||
        rect.bottom <= 0 || rect.top >= innerHeight || !rect.width) return finish();

    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(900000 / (rect.width * rect.height)));
    const width = Math.round(rect.width * scale), height = Math.round(rect.height * scale);
    // On repeated key presses, split the frame already on screen.
    const source = crop(layer || before, width, height), target = crop(after, width, height);
    finish();
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', {alpha: false});
    if (!ctx || !source || !target) return;
    canvas.width = width;
    canvas.height = height;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'grid-area:1/1;place-self:start;pointer-events:none;position:relative;';
    canvas.style.width = rect.width + 'px';
    canvas.style.height = rect.height + 'px';
    canvas.style.borderRadius = getComputedStyle(after).borderRadius;
    layer = canvas;
    detail.append(canvas);
    ctx.drawImage(source, 0, 0);

    const palette = getComputedStyle(after);
    const backdrop = palette.getPropertyValue('--tint') || palette.backgroundColor;
    const highlight = palette.getPropertyValue('--mint-bright');
    const columns = [];
    const step = Math.max(Math.round(4 * scale), Math.ceil(Math.sqrt(width * height / 4600)));
    const random = Math.random;
    for (let x = 0; x < width; x += step) {
      const u = x / width;
      const column = {x, start: 1, end: 0, pieces: []};
      for (let y = 0; y < height; y += step) {
        const v = y / height;
        const lag = .41 * u + .08 * v + .09 * random() + .02 * Math.sin(u * 7 + v * 5);
        const arc = .64 + .14 * Math.sin(9 * u + v * 3) + .09 * Math.cos(13 * u - 4 * v);
        const spark = random() < .22;
        const drift = (.02 + .06 * random()) * width;
        const lift = spark ? arc - v : (arc - v) * (.22 + .76 * random()) + (random() - .5) * .2;
        column.start = Math.min(column.start, lag);
        column.end = Math.max(column.end, lag + .4);
        column.pieces.push({
          y, lag, dx: drift, dy: height * lift, spark,
          size: .15 + random() * .35, swap: .38 + random() * .24
        });
      }
      columns.push(column);
    }

    const start = performance.now();
    function paint(now) {
      const t = (now - start) / 1050;
      if (t >= 1) return finish();
      ctx.fillStyle = backdrop;
      ctx.fillRect(0, 0, width, height);
      ctx.beginPath();
      for (const column of columns) {
        const left = column.x;
        // Outside the travelling wave, draw the whole strip in a single pass.
        if (t <= column.start || t >= column.end) {
          ctx.drawImage(t <= column.start ? source : target, left, 0, step, height, left, 0, step, height);
          continue;
        }
        for (const p of column.pieces) {
          const phase = (t - p.lag) / .4;
          const photo = phase > p.swap ? target : source;
          const flight = phase > 0 && phase < 1 ? Math.sin(Math.PI * phase) ** 2 : 0;
          const x = left + step / 2 + flight * p.dx;
          const y = p.y + step / 2 + flight * p.dy;
          const s = step * (1 - flight * (1 - p.size));
          ctx.drawImage(photo, left, p.y, step, step, x - s / 2, y - s / 2, s, s);
          if (p.spark && flight > .4) {
            const r = (flight - .4) * step * p.size;
            ctx.moveTo(x + r, y);
            ctx.arc(x, y, r, 0, Math.PI * 2);
          }
        }
      }
      ctx.fillStyle = highlight;
      ctx.fill();
      frame = requestAnimationFrame(paint);
    }
    frame = requestAnimationFrame(paint);
  }

  // projects.js owns the tab state, keyboard handling and initial deep link.
  new MutationObserver(() => {
    const next = activeImage();
    if (!next || next === current) return;
    const previous = current;
    current = next;
    transition(previous, next);
  }).observe(detail, {subtree: true, attributeFilter: ['hidden']});
  reduce.addEventListener('change', finish);
  document.addEventListener('visibilitychange', finish);
  window.addEventListener('resize', finish);
})();
