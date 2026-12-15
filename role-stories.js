import { createWave } from './role-flow.js';

(() => {
  const tabs = document.querySelector('.role-hero .sample-choices');
  const canvas = document.querySelector('.transfer-dots');
  if (!tabs || !canvas) return;
  const scene = canvas.parentElement;
  const replay = document.querySelector('.transfer-replay');
  const context = canvas.getContext('2d');
  if (!context) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const W = canvas.width, H = canvas.height;
  const stages = tabs.querySelectorAll('[role="tab"]').length;
  const duration = 1390;
  const streams = createWave(context, redraw);
  let intro = !motion.matches;
  let from = 0, to = 0, position = 0, clock = 0, start = 0;
  let visible = false, auto = !motion.matches, frame, last, light;
  const PI = Math.PI;
  const clamp = t => Math.max(0, Math.min(1,t));
  const ease = t => t*t*(3-2*t);
  const mix = (a,b,t) => a+(b-a)*t;
  function fit() {
    const k = Math.max(1, Math.min(2.5, (devicePixelRatio || 1) * canvas.clientWidth / W));
    canvas.width = Math.round(k*W);
    canvas.height = Math.round(k*H);
    context.setTransform(k,0,0,k,0,0);
    redraw();
  }
  function select(index, automatic) {
    if (!automatic) auto = intro = false;
    if (index === to && !automatic) {redraw(); return;}
    from = position;
    to = index;
    start = clock;
    tabs.removeAttribute('data-arrived');
    redraw();
  }
  function show(n) {
    tabs.dispatchEvent(new CustomEvent('showstage',{detail:n}));
  }
  function redraw() {
    if (!visible || document.hidden || frame) return;
    frame = requestAnimationFrame(paint);
  }
  function paint(now) {
    frame = 0;
    if (!visible || document.hidden) return;
    clock += last == null ? 0 : Math.min(64,now-last);
    last = now;
    light = document.documentElement.dataset.appearance === 'light';
    const elapsed = clock-start;
    const t = motion.matches ? 1 : clamp(elapsed/(duration*Math.max(1, Math.abs(to-from))));
    position = mix(from,to,ease(t));
    context.clearRect(0,0,W,H);
    render(position, motion.matches ? 0 : clock/1000);
    if (to===2 && t===1 && !tabs.hasAttribute('data-arrived')) tabs.setAttribute('data-arrived','');
    if (auto && elapsed > (to===0 ? 3200 : 3300)) {
      if (to < stages-1) show(to+1);
      else auto = false;
    }
    if (!motion.matches) redraw();
    else last=null;
  }
  function setup() {
    tabs.addEventListener('stagechange', e=>select(e.detail.index,e.detail.automatic));
    tabs.addEventListener('focusin',()=>{auto=false});
    scene.addEventListener('click',event=>{
      auto = intro = false;
      const box = canvas.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - .5;
      const y = (event.clientY - box.top) / box.height - .5;
      const axis = x - y;
      show(axis < -.17 ? 0 : axis > .17 ? 2 : 1);
    });
    scene.addEventListener('pointermove', e=>{
      const r=canvas.getBoundingClientRect();
      target=2*(e.clientX-r.left)/r.width-1;
    });
    scene.addEventListener('pointerleave',()=>{target=0});
    if (replay) {
      replay.hidden = motion.matches;
      replay.addEventListener('click',()=>{
        intro=false;
        position=0;
        show(0);
        auto = !motion.matches;
        start=clock-2130;
      });
    }
    motion.addEventListener('change',()=>{
      auto=false;
      if(replay) replay.hidden = motion.matches;
      if(motion.matches) {from = to;intro=false;}
      redraw();
    });
    new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      last=null;
      redraw();
    },{rootMargin:'35% 0px 0px'}).observe(scene.closest('.role-hero'));
    document.addEventListener('visibilitychange',()=>{last=null;redraw()});
    new MutationObserver(redraw).observe(document.documentElement,{attributes:true,attributeFilter:['data-appearance']});
    new ResizeObserver(fit).observe(scene);
    fit();
  }

  // Two interlocking links. Uniform arc length gives the straight sections
  // and the round ends the same distance between particles.
  const rings = [];
  const { cos, sin } = Math;
  const radius = 89, half = 62, tube = 32;
  const arc = PI * radius;
  const perimeter = 2*arc + 4*half;
  for (const side of [-1,1]) {
    const roll = side*.81;
    const c=cos(roll), s=sin(roll);
    for(let i=0;i<174;i++){
      const u=i/174;
      let a=u*perimeter, x,y,nx,ny;
      if(a<arc || (a>=arc+half*2 && a<2*arc+half*2)){
        const sign=a<arc ? 1 : -1;
        const angle=(a-(sign===1?0:arc+2*half))/radius - PI/2;
        nx=sign*cos(angle); ny=sign*sin(angle);
        x=sign*half+radius*nx;
        y=radius*ny;
      } else {
        const sign=a<2*arc+half*2 ? 1 : -1;
        nx=0; ny=sign;
        x=sign*(half-(a-(sign===1 ? arc : 2*arc+2*half)));
        y=sign*radius;
      }
      for(let j=0;j<39;j++) {
        const v=2*PI*j/39;
        const dx=nx*cos(v), dy=ny*cos(v), dz=sin(v);
        const yy=y+tube*dy, zz=tube*dz;
        rings.push({
          x:x+side*111+tube*dx, y:c*yy-s*zz, z:s*yy+c*zz,
          nx:dx,ny:c*dy-s*dz,nz:s*dy+c*dz,
          side, u, v
        });
      }
    }
  }
  rings.sort((a,b)=>a.z-b.z);
  const dark=['#17bcdf','#30d7ed','#79eaff','#21d6a5','#53f8bc','#a5ffdf','#e3ffff','#ffcc7b'];
  const day=['#005966','#007888','#00a4a8','#015747','#00765a','#00a479','#17c5a2','#ad5d05'];
  let hover = 0, target = 0;
  function render(at,time) {
    const flying=streams.begin(W,H,time,light,!intro || motion.matches);
    if(flying===1) return;
    const ink=light?day:dark;
    hover += (target-hover)*.08;
    const turn = motion.matches?0:.19*sin(time*.8)+hover*.31;
    const yaw = motion.matches?0:.17*cos(time*.66);
    const cy=cos(yaw),sy=sin(yaw),cr=cos(turn),sr=sin(turn);
    const angle = -.758 + .048*sin(time*.51);
    const ca=cos(angle), sa=sin(angle);
    const phase=time*2.15;
    for(const p of rings){
      const zz=p.z*cr+p.y*sr;
      const x=p.x*cy+zz*sy;
      const y=p.y*cr-p.z*sr;
      const z=zz*cy-p.x*sy;
      const k=1.08*1500/(1500-z);
      const px=320+k*(x*ca-y*sa), py=303+k*(x*sa+y*ca);
      const facing = (p.nz*cr+p.ny*sr)*cy-p.nx*sy;
      const gloss = Math.max(0,.29*p.nx-.58*p.ny+.76*facing);
      const streak=(.5+.5*cos(p.u*PI*4+p.v*.19-phase))**13;
      const signal=at<1 ? mix(-236,0,at) : mix(0,236,at-1);
      const distance=Math.abs(x-signal);
      const band=1-ease(clamp(distance/52));
      const front=clamp((facing+.09)*1.7);
      const edge=p.side===1 ? 3 : 0;
      const shine=gloss*.72+streak*.6;
      const color=ink[band>.8 && facing>.2 ? 7 : shine>.87 ? 6 : edge+(shine>.52?2:shine>.22?1:0)];
      const size=(2.65+front*.84+shine*.62+band*.55)*k;
      context.fillStyle=color;
      context.globalAlpha=(.16+.74*front)*(.79+.21*streak);
      streams.dot(px,py,size);
    }
    context.globalAlpha=1;
  }
  setup();
})();
