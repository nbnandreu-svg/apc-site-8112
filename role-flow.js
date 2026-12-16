import * as T from './vendor/three.module.min.js';
import {smooth} from './mark-paths.js';
import {createFlight} from './role-flight.js?v=7';
import {opticalModel} from './optical-model.js';
import {glassArtist} from './optical-glass.js';
import {canvasArtist} from './optical-canvas.js';

const {sin,cos,PI}=Math;
const {lerp,clamp}=T.MathUtils;

// Same projection as optical-glass.js, for the scroll handoff and 2D fallback.
// Coordinates stay in CSS pixels until the last step on either canvas.
function project(p) {
  const {w,h,cx,cy,scale,turn,eyeZ,time,assembly,signal}=this;
  const {u,v,section,seed,ribbon}=p;
  const m=turn.elements;
  let {x,y,z}=p;
  if(this.mark) {
    const shift=sin(time*.81+section*2.094)*.23;
    z+=shift+(section-1)*.22;
    y+=shift*.48;
  }
  const depth=m[2]*x+m[5]*y+m[8]*z;
  const k=scale*eyeZ/(eyeZ-depth);
  let px=cx+(m[0]*x+m[3]*y+m[6]*z)*k;
  let py=cy-(m[1]*x+m[4]*y+m[7]*z)*k;
  let opacity=p.alpha;
  const sweep=u-time*.114+section*.19+v*.085;
  const streak=Math.exp(-24*Math.abs(sweep-Math.floor(sweep)-.55));
  const peak=(.5+.5*cos(u*18+v*10-time*1.6))**7;
  const pulse=1-smooth(0,2.1,Math.abs(x-signal));
  const power=.47+streak*1.17+.25*peak+.18*sin(u*13+v*7+time)+1.2*pulse;
  let size=Math.max(1,(.62+1.51*seed*seed+(seed>.935?1.17:0)+1.68*streak+1.28*pulse)*clamp(scale/26,.58,1.5));
  if(assembly<1) {
    const a=smooth(.04+.14*ribbon+.06*u,.78+.21*ribbon,assembly),arc=sin(PI*a);
    const waveY=.50+.24*(ribbon-.5)+.095*sin(7.7*u+3.7*ribbon-.45*time)
      +.042*cos(11*u-3*ribbon+.58*time)-.084*sin(5*u+4*ribbon-.36*time)
      +.026*(seed-.5)+.088*seed**6*sin(u*331+ribbon*716);
    px=lerp(w*u,px,a)+arc*w*.047*sin(7*ribbon+seed);
    py=lerp(h*waveY,py,a)-arc*h*.108*sin(2*ribbon+u*4);
    opacity*=lerp(.74*smooth(0,.115,Math.min(u,1-u)),1,a);
    size*=lerp(.77,1,a);
  }
  return {x:px,y:py,z:depth,power,size,opacity};
}

function drawFlight(flight,dots,frame) {
  const dark=['#24f1bf','#29e1d7','#32c7ff','#bafff9'];
  const day=['#007360','#007773','#087184','#18a590'];
  const colors=frame.light?day:dark;
  // Keep the bright sparks and thin out the quiet ones as the figure opens.
  // The positions of all remaining particles stay the same on reversal.
  const trail = 1-smooth(.09,.24,frame.split);
  for(let index=0;index<dots.length;index++) {
    const p=dots[index];
    const vivid = p.seed>.52;
    if(!vivid && trail===0)continue;
    const density = vivid ? 1+.17*(1-trail) : trail;
    const {x,y,size,opacity,power}=frame.project(p);
    const color=colors[power>.96 ? 3:Math.round(p.section)];
    flight.draw(x,y,size,color,opacity*(.42+.41*p.seed)*(.74+power*.22),index,density);
  }
  flight.flush();
}

export function mountOptics(canvas,kind,build) {
  if(!canvas) return;
  const model=opticalModel(build);
  const mark=kind==='mark', links=kind==='links';
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:true});
  const paint=context ? glassArtist(canvas,context,model,kind) : canvasArtist(canvas,model);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const scene=canvas.closest('.role-inner') || canvas;
  const flight=mark ? null : createFlight(canvas,request);
  const rotation=new T.Matrix4(),angles=new T.Euler();
  const frame={turn:new T.Matrix3(),mark,eyeZ:mark?36:links?60:58};
  frame.project=project.bind(frame);
  let raf=0,visible=false,last=0,clock=0,hover=0,target=0,pulse=1.85,scroll=0;
  let cleared=false;
  function request(){
    if(visible && !document.hidden && !raf)raf=requestAnimationFrame(draw);
  }
  function draw(now){
    raf=0;
    if(!visible || document.hidden)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(devicePixelRatio,2,Math.sqrt(2950000/(w*h)));
    const width=Math.round(w*dpr),height=Math.round(h*dpr);
    if(canvas.width!==width||canvas.height!==height) {
      canvas.width=width;
      canvas.height=height;
      cleared=false;
    }
    const dt=last ? Math.min(.15,(now-last)/1000):0;
    last=now;
    if(!reduce.matches)clock+=dt;
    const t=reduce.matches?0:clock;
    const light=document.documentElement.dataset.appearance==='light';
    const split=flight?.begin(w,h,light) || 0;
    if(split>=1 && cleared)return;

    let scale,cx=w*.5,cy=h*.5,signal=-30;
    let assembly=reduce.matches?1:smooth(.14,1.94,t);
    if(mark){
      const mobile=innerWidth<=800;
      scale=Math.min(w/(mobile?23:27),h/(mobile?21.5:23));
      cx=mobile ? w*.5:w*.566;
      cy=mobile ? h*.5:h*.456;
      const goal=reduce.matches?0:smooth(.05,.71,(114-canvas.getBoundingClientRect().top)/h);
      scroll=(!dt||reduce.matches)?goal:lerp(scroll,goal,1-Math.exp(-dt*12.5));
      assembly=Math.min(assembly,1-scroll);
      angles.set(-.1,-.28+.17*sin(.57*t),0,'XYZ');
    }else if(links){
      scale=Math.min(w/640,h/610)*26.5;
      hover=lerp(hover,target,1-Math.exp(-dt*6));
      const pitch=reduce.matches?0:.19*sin(t*.8)+hover*.31;
      const yaw=reduce.matches?0:.17*cos(t*.66);
      angles.set(-pitch,yaw,.758-.048*sin(t*.51),'ZYX');
      if(!reduce.matches && t>=pulse)signal=lerp(-15.2,15.2,Math.min(1,((t-pulse)%4.8)/2.6));
    }else{
      scale=Math.min(w/610,h/510)*25;
      angles.set(.50,-.15+.13*sin(.58*t),0,'XYZ');
    }
    frame.turn.setFromMatrix4(rotation.makeRotationFromEuler(angles));
    Object.assign(frame,{w,h,cx,cy,scale,time:t,light,dpr,assembly,signal,split});
    if(split<.28 || !cleared)paint(frame);
    cleared=split>=.28;
    if(split>0 && split<1)drawFlight(flight,model.dots,frame);
    if(!reduce.matches && split<1)request();
  }

  if(links) {
    canvas.parentElement.addEventListener('click',()=>{pulse=clock;request()});
    canvas.parentElement.addEventListener('pointermove',e=>{
      const r=canvas.getBoundingClientRect();
      target=clamp(2*(e.clientX-r.left)/r.width-1,-1,1);
    });
    canvas.parentElement.addEventListener('pointerleave',()=>{target=0});
  }
  new ResizeObserver(request).observe(canvas);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;last=0;
    if(!visible)flight?.reset();
    request();
  },{rootMargin:'35% 0px 0px'}).observe(scene);
  new MutationObserver(request).observe(document.documentElement,{attributes:true,attributeFilter:['data-appearance']});
  canvas.addEventListener('webglcontextrestored',()=>{cleared=false;request()});
  document.addEventListener('visibilitychange',()=>{last=0;request()});
  reduce.addEventListener('change',()=>{clock=Math.max(clock,2);last=0;request()});
}
