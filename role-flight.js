import { smooth, resizeSurface } from './mark-paths.js';
import { textDots, seeded } from './particle-type.js';

const clamp = (x,lo,hi) => Math.max(lo,Math.min(x,hi));
const mix = (a,b,t) => a+(b-a)*t;

// Keep the coordinates of the original sparks. The page and the
// overlay use different coordinate systems, but never different particles.
export function createFlight(source, request) {
  const hero = source.closest('.role-hero');
  const scene = source.closest('.role-inner') || hero;
  const overview = hero.querySelector('.centre-audiences h2');
  const overlay = document.createElement('canvas');
  overlay.className = 'role-flight';
  overlay.setAttribute('aria-hidden','true');
  const ctx = overlay.getContext('2d');
  const small = matchMedia('(max-width:800px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let title, shape, points = [], last = 0, progress = -1;
  let dst, origin, wall, scaleX, scaleY, scale, light, seam, carry, mobile;
  let width, height, opacityIn, opacityOut;
  const batches = new Map();
  function queue(color, alpha, x, y, radius) {
    const level = Math.round(Math.min(1,alpha)*12);
    if (!level) return;
    const key = color + ':' + level;
    let batch = batches.get(key);
    if (!batch) {
      batch = {color, alpha:level/12, dots:[]};
      batches.set(key,batch);
    }
    batch.dots.push(x,y,radius);
  }
  function flush() {
    // Draw the points together by color and opacity so that the browser
    // receives a few paths per frame instead of a fill for every spark.
    for (const {color,alpha,dots} of batches.values()) {
      ctx.fillStyle = color;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (let i=0;i<dots.length;i+=3) {
        const x=dots[i],y=dots[i+1],radius=dots[i+2];
        ctx.moveTo(x+radius,y);
        ctx.arc(x,y,radius,0,Math.PI*2);
      }
      ctx.fill();
    }
    batches.clear();
  }
  function findTitle() {
    return overview || document.querySelector('#scope .scope-lead h2');
  }
  function reset() {
    overlay.remove();
    title?.style.removeProperty('opacity');
    title = findTitle();
    shape = null;
    points = [];
    progress = -1;
    last = 0;
    request();
  }
  function prepare() {
    const dots = [];
    textDots(title, dst.top, dots);
    if (!dots.length) return false;
    shape = dots.map(p=>({x:p.x-dst.left,y:p.y}));
    // Fixed seeds keep both the path and the arrival pixel on reversal.
    const rng = seeded(476);
    for(let i=0;i<16000;i++) {
      const goal = shape[Math.floor(rng()*shape.length)];
      const a = rng(), b = rng();
      points.push({goal, seed:a, dx:Math.cos(b*8+a*3), dy:Math.sin(3*a+b*5), trail:rng()});
    }
    return true;
  }
  function begin(w,h,day) {
    const bounds = scene.getBoundingClientRect();
    origin = source.getBoundingClientRect();
    dst = title.getBoundingClientRect();
    const vh = Math.min(innerHeight, bounds.height);
    // Match the opening scene's scroll distance and damped follow.
    // On phones the immediate destination is the heading below the art.
    mobile = small.matches;
    const travel = mobile
      ? Math.min(scrollY, Math.max(0, vh*.82-origin.bottom))
      : Math.max(0, vh-bounds.bottom);
    const raw = reduce.matches ? 0 : clamp(travel/(vh*(mobile ? .63 : .93)),0,1);
    const now = performance.now();
    const dt = last ? Math.min(.06,(now-last)/1000) : .016;
    last = now;
    if (progress<0 || reduce.matches || bounds.bottom < -vh*.35) progress=raw;
    else {
      const pull = (raw-progress)*(1-Math.exp(-dt*8));
      progress=clamp(progress+clamp(pull,-dt*1.6,dt*1.36),raw-.63,raw+.72);
    }
    if (Math.abs(raw-progress)<.002) progress=raw;
    if (!origin.width || !origin.height || progress<=0 || progress>=1) {
      if (overlay.isConnected) overlay.remove();
      title.style.removeProperty('opacity');
      return progress>=1 ? 1 : 0;
    }
    if (!shape && !prepare()) return 0;
    if (!overlay.isConnected) {
      document.body.append(overlay);
      resizeSurface(overlay);
    }
    carry=(mobile ? origin.height*.16 : vh*.56)*progress*(1-progress*.34);
    scaleX=origin.width/w;
    scaleY=origin.height/h;
    scale=Math.min(origin.width/25,origin.height/21);
    light=day;
    seam=bounds.bottom;
    wall=!small.matches ? hero.querySelector('.role-intro').getBoundingClientRect() : null;
    width=overlay.clientWidth;
    height=overlay.clientHeight;
    ctx.clearRect(0,0,width,height);
    opacityIn=smooth(0,.12,progress);
    opacityOut=1-(overview ? smooth(.63,.9,progress) : smooth(.77,.98,progress));
    const opacity = smooth(.78,.97,progress);
    // Keep a subtle impression of the heading legible on a paused scroll.
    const minInk = overview ? .68 : .55;
    title.style.opacity=String(Math.max(minInk,1-smooth(.02,.23,progress),opacity));
    return progress;
  }
  function draw(x,y,d,color,alpha,index,density) {
    const p = points[index % points.length];
    const f = smooth(.04+p.seed*.26,.68+p.seed*.31,progress);
    const fly = Math.sin(Math.PI*f);
    const sx=origin.left+x*scaleX;
    const sy=origin.top+y*scaleY + carry;
    const ex=dst.left+p.goal.x, ey=dst.top+p.goal.y;
    let px = mix(sx,ex,f) + fly*(p.dx*scale*4+width*.066);
    let py = mix(sy,ey,f) + fly*scale*(p.dy*4-3);
    if (mobile) {
      // The title immediately follows the illustration on narrow screens.
      // Let the stream approach it from above, clear of the paragraph and tabs.
      py=mix(sy,ey,f) - fly*scale*(2.5+p.dy*2.35);
      px=mix(sx,ex,f) + fly*p.dx*scale*2.15;
    }
    if (wall) {
      // Bend the stream just below the description, before it flows left.
      // The sweep reaches the seam before it crosses the copy.
      const band = dst.top-seam;
      const arc = smooth(0,.71,f);
      const rise = smooth(.56,1,f);
      // On the centre page a second heading shares the row. Stay above it.
      const lane = overview ? seam - scale*(1.15+p.trail) : seam + band*(.08+.45*p.trail);
      px = mix(sx,ex,smooth(.32,1,f)) + fly*(p.dx*scale*2.9+width*.038);
      py = mix(mix(sy,lane,arc),ey,rise) + fly*(p.dy*scale*1.6);
      const around = smooth(wall.right+width*.25,wall.right,px);
      const near = smooth(dst.right+width*.16,dst.right-28,px);
      py = mix(py, lane + band*(p.dy*.15-.18)*fly,
        around*(1-near)*smooth(.07,.46,f));
    }
    if (px<0 || px>width || py<0 || py>height) return;
    const dotSize = mix(d*scaleX,mobile?1.08:1.75,f)*(1-.48*fly);
    const coverage = opacityIn*mix(alpha,.42+p.trail*.55,fly)*opacityOut*density;
    const ink = ((!overview && py>=seam) || light) && f>.05
      ? (p.trail>.48?'#02695c':'#078477') : color;
    if (p.trail>.978 && f<.9) queue(ink,coverage*.09,px,py,dotSize*2.7);
    queue(ink,coverage,px,py,dotSize*.48);
  }
  window.addEventListener('scroll',request,{passive:true});
  window.addEventListener('resize',reset);
  window.addEventListener('pagehide',reset);
  reduce.addEventListener('change',reset);
  document.fonts.ready.then(reset).catch(() => {
    console.error("Не удалось обновить отображение после загрузки шрифтов");
  });
  title = findTitle();
  return {begin,draw,flush,reset};
}
