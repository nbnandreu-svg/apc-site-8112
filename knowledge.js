import { resizeSurface } from './mark-paths.js';
import { createWave } from './role-flow.js?v=3';

// The open book and the seedling share one coordinate system. The rows on
// the pages start at the binding, where they meet the stem.
const canvas = document.querySelector('.knowledge canvas');
const ctx = canvas.getContext('2d');
const wave = createWave(ctx, request);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const { sin, cos, PI, pow } = Math;
const particles = [];
function add(x, y, z, band, along, alpha, size, bend = 0) {
  particles.push({x, y, z, band, along, alpha, size, bend});
}
for (const side of [-1, 1]) {
  // A fan of pages with a slightly thicker cover and a curved spine.
  for (let layer = 0; layer <= 5; layer++) {
    const cover = layer === 5;
    const spread = layer / 5;
    for (let i = 0; i <= 49; i++) {
      if (!i && side === -1) continue;
      const u = i / 49;
      const x = side * (230 + spread * 34) * u;
      const rise = (1 - (1 - u)**3) * (47 - spread * 18);
      const arch = sin(u * PI) * (46 - 25 * spread);
      const y = rise + arch - 24 * spread;
      for (let j = -18; j <= 18; j++) {
        const rim = Math.abs(j) === 18 || i === 49;
        if (layer && !rim) continue;
        const v = j / 18;
        const z = (118 + spread * 14) * v;
        const strength = rim ? .94 : (.29 + .31 * pow(cos((u - .4) * PI), 2));
        const phase = side * u * 2.4 + v * .72 + spread * .9;
        add(x, y, z, layer ? 2 : 1, phase, strength, rim ? 3.65 : 3.05);
        if (rim && cover) add(x, y - 6, z, 2, phase, .78, 3.45);
      }
    }
  }
}

function stem(v) { return 12 * sin(v * 5.2) - 6 * v; }
for (let i = 0; i <= 44; i++) {
  const v = i / 44;
  for (let j = -2; j <= 2; j++) {
    add(stem(v) + j * (3.4 - 1.5 * v), v * 201 + 3, 0, 0, v * 3 + j * .2, .95, 3.5, v);
  }
}

// Curved leaf blades. Varying depth across the midrib makes each half
// catch the light separately as the view turns.
function leaf(side, base, length, height, radius) {
  const root = stem(base);
  const steps = side === 1 ? 46 : 36;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const width = radius * pow(sin(PI * u), .8) * (1.16 - .32 * u);
    const dx = length * u - 16 * sin(PI * u);
    const dy = height * u + 20 * sin(PI * u);
    const n = Math.round(width / 5.2);
    for (let j = -n; j <= n; j++) {
      const v = n ? j / n : 0;
      const ridge = !j || Math.abs(j) === n;
      const sweep = width * Math.abs(v) * .39;
      const x = root + side * (dx - v * width * .58 + sweep * .76);
      const y = (base + .015) * 201 + dy + v * width * .89 + sweep * .64;
      const z = (18 * sin(u * PI) - Math.abs(v) * width * .4) + v * width * side * .17;
      add(x, y, z, v < 0 ? 1 : 0, 2 + u * 3 - v * .17, ridge ? .99 : v > 0 ? .8 : .64,
        ridge ? 3.98 : 3.34, base + u);
    }
  }
}
leaf(-1, .69, 156, 142, 49);
leaf(1, .94, 171, 171, 58);

const night = ['#63ffcd', '#30ded4', '#30c5df', '#c3fff4'];
const day = ['#00624f', '#047b6d', '#06858a', '#00ac8b'];
let frame, last, time = 0, visible = false;
function request() {
  if (visible && !document.hidden && !frame) frame = requestAnimationFrame(draw);
}
function draw(ms) {
  frame = 0;
  if (!visible || document.hidden) return;
  if (last) time += Math.min(64, ms - last) / 1000;
  last = ms;
  const t = reduced.matches ? 0 : time;
  const light = document.documentElement.dataset.appearance === 'light';
  const ink = light ? day : night;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const scale = Math.min(w / 610, h / 510);
  const yaw = -.17 + .13 * sin(t * .58);
  const c = cos(yaw), s = sin(yaw);
  const wind = 3.3 * sin(t * 1.17);
  ctx.clearRect(0, 0, w, h);
  if (wave.begin(w, h, time, light, reduced.matches) === 1) return;
  for (const p of particles) {
    const z = p.z * c - p.x * s;
    const k = 1450 / (1450 - z);
    const x = k * (p.x * c + p.z * s + p.bend * wind);
    const y = k * (z * .49 - p.y * .89);
    const shine = pow(.5 + .5 * cos(p.along - t * 1.48), 16);
    const size = k * (p.size + .85 * shine) * Math.max(1, .75 / scale);
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = ink[shine > .65 ? 3 : p.band];
    wave.dot(w*.5 + x*scale, h*.5 + (105+y)*scale, size*scale);
  }
  ctx.globalAlpha = 1;
  if (!reduced.matches) request();
}
if (ctx) {
  new ResizeObserver(() => {resizeSurface(canvas); request()}).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = 0;
    request();
  }, {rootMargin:'35% 0px 0px'}).observe(canvas.closest('.role-inner'));
  new MutationObserver(request).observe(document.documentElement, {attributes:true, attributeFilter:['data-appearance']});
  reduced.addEventListener('change', request);
  document.addEventListener('visibilitychange', () => {last = 0; request()});
}
