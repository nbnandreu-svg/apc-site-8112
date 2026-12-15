import * as T from './vendor/three.module.min.js';
import {sculpture} from './prism.js';
import {fibreCanvas} from './fibre-canvas.js';
import {resizeSurface} from './mark-paths.js';

const hero=document.querySelector('.harvest'), stage=hero.querySelector('.sculpture');
const control=stage.querySelector('.morph');
let canvas=document.getElementById('harvest-canvas');
const map=document.querySelector('#scale .atlas');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=T.MathUtils.clamp;
const light=()=>document.documentElement.dataset.appearance==='light';
let raf=0,render,renderer,last=0,view=1,time=0,phase=1,spin=0,tilt=0,drag=null,turn=0;
let progress=-1,cleared=false,lastTap=-10;
const choices=Array.from(control.querySelectorAll('button'));
const params=new URL(location.href).searchParams;
const compare=params.get('compare')==='1';
const param=compare?params.get('scene'):null;
control.hidden=!compare;
let chosen=choices.some(b=>b.dataset.scene===param)?param:'threads';
let kind=chosen==='mark'?'threads':chosen,activate=null;
const holdSeconds={threads:2,mark:8};
const morphSeconds={mark:1.4,threads:1.65};
let held=0;
view=phase=chosen==='mark'?0:1;
function select(next,updateURL=true){
  chosen=next;
  held=0;
  choices.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.scene===next)));
  if(!compare){
    stage.setAttribute('aria-label',next==='mark'?'Вернуть плетение':'Собрать плетение в знак Агропромцифры');
  }else if(updateURL){
    const url=new URL(location.href);
    url.searchParams.set('scene',next);
    history.replaceState(history.state,'',url);
  }
  turn=Math.round(spin/(Math.PI*2))*Math.PI*2;
  activate=null;
  request();
}
let x=-999,y=-999,h=0,v=0,touch=0,heat=0;
function fallback(){
  const surface=canvas.cloneNode(false);
  canvas.replaceWith(surface);
  canvas=surface;
  renderer=null;
  render=fibreCanvas(surface,request);
  if(render){resize();return;}
  canvas.hidden=true;control.hidden=true;
  stage.removeAttribute('tabindex');
  stage.removeAttribute('role');
  stage.removeAttribute('aria-label');
  hero.classList.add('still');
  stage.style.setProperty('--frame','url("assets/mark.svg")');
  map.style.setProperty('--settled',1);map.style.setProperty('--linked',1);
}
function boot(){
  try{
    const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
    if(!gl){fallback();return;}
    renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
    renderer.setClearColor(0,0);
    render=sculpture(renderer);hero.classList.remove('still');canvas.hidden=false;resize();
  } catch(e){console.error(e);fallback();}
}
function resize(){
  if(!render)return;
  if(!renderer){resizeSurface(canvas);request();return;}
  const w=canvas.clientWidth,H=canvas.clientHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.7,Math.sqrt(2950000/(w*H))));
  renderer.setSize(w,H,false);request();
}
function request(){
  if(!raf && render && !document.hidden)raf=requestAnimationFrame(draw);
}
function draw(){
  raf=0;if(!render || document.hidden)return;
  // Ignore shader compilation and the stale RAF timestamp of a busy first frame.
  const ms=performance.now();
  const elapsed=last?(ms-last)/1000:0;
  const dt=Math.min(.13,elapsed);
  last=ms;
  const heroRect=hero.getBoundingClientRect(),a=stage.getBoundingClientRect(),b=map.getBoundingClientRect();
  // On short screens the last controls start below the fold. Let them
  // scroll fully into view before dismantling the model.
  const visibleHeight=Math.min(heroRect.height,window.innerHeight);
  const travel=Math.max(0,visibleHeight-heroRect.bottom);
  const raw=clamp(travel/Math.max(1,visibleHeight*.93),0,1);
  if (progress<0 || reduce.matches || -heroRect.top>heroRect.height*1.35) progress=raw;
  else {
    // Keep fine trackpad movement responsive but let the fragments travel
    // across a large wheel step, even on a busy first frame after a pause.
    const frame=Math.min(.06,dt);
    const pull=(raw-progress)*(1-Math.exp(-frame*8));
    // On a whole-screen jump the source may already be out of view.
    // Start in flight rather than leaving the destination empty.
    progress=clamp(progress+clamp(pull,-frame*1.6,frame*1.36),raw-.63,raw+.72);
  }
  if(Math.abs(raw-progress)<.002)progress=raw;
  const p=reduce.matches?0:progress;
  const done=progress>=1;
  const settled=reduce.matches?1:clamp((p-.76)/.215,0,1);
  const linked=reduce.matches?1:clamp((p-.79)/.195,0,1);
  if(map.style.getPropertyValue('--settled')!==String(settled))map.style.setProperty('--settled',settled);
  if(map.style.getPropertyValue('--linked')!==String(linked))map.style.setProperty('--linked',linked);
  if(done){if(!cleared){
    if(renderer)renderer.clear();
    else canvas.getContext('2d').clearRect(0,0,canvas.clientWidth,canvas.clientHeight);
    // At this point all particles belong to the map. Reset the invisible
    // source so scrolling back up rebuilds the weave without a visible cut.
    if(!compare){
      phase=view=1;
      turn=spin=tilt=h=v=touch=heat=0;
      select('threads',false);
    }
  }cleared=true;return;}
  cleared=false;
  if(!reduce.matches)time+=dt;
  const dt2=reduce.matches?1:1-Math.exp(-dt*5.2);
  spin+=(turn+h-spin)*dt2;
  tilt+=(v-tilt)*dt2;heat+=(touch-heat)*dt2;
  // The dwell begins only after the previous transformation has finished.
  // Never run the cycle in the model picker or while the map is taking over.
  const atRest=chosen==='threads' ? phase===1 : phase===0;
  if(!compare && !reduce.matches && atRest && !drag && raw<.035 && progress<.035 &&
     a.top+a.height*.5<innerHeight){
    held+=elapsed;
    if(held>=holdSeconds[chosen])select(chosen==='threads'?'mark':'threads',false);
  }
  // Other pairs pass through the same sign as the original two-way morph.
  const changing=chosen!=='mark'&&chosen!==kind;
  if(changing && (phase===0||reduce.matches))kind=chosen;
  view=chosen===kind?1:0;
  const step=!compare ? elapsed/morphSeconds[chosen] : dt*(changing?1.86:1.04);
  phase+=clamp(view-phase,-step,step);
  if(reduce.matches)phase=view;
  const f=phase*phase*(3-2*phase);
  const width=canvas.clientWidth,height=canvas.clientHeight;
  const solid=kind!=='threads';
  const modelWidth=kind==='farm'?23.25:kind==='cells'?25.55:26.55;
  const modelHeight=kind==='farm'?19.4:kind==='cells'?22.4:23.9;
  const space=a.height-(compare?80:32);
  const s=Math.min(a.width/(24.2+f*(modelWidth-24.2)),(space-8)/(21.4+f*(modelHeight-21.4)));
  const cx=a.left+a.width*.485,cy=a.top+space*.512;
  const fading=clamp((p-.06)*5,0,1);
  const show=control.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
  control.style.opacity=show?'1':String(1-fading);
  control.style.visibility=!show&&fading===1?'hidden':'';
  // Keep the solid weave on the hero side of the seam during a fast
  // swipe. Only fragments should still fly over the map as it arrives.
  const carry=Math.min(travel,visibleHeight*(p+.08));
  const centerY=cy+(reduce.matches?0:carry*.62*(1-p*.34));
  const drift=reduce.matches?0:.24*Math.sin(time*.49);
  // Settle into a nearly frontal view so the three strokes line up.
  const mark=kind==='threads'?1-f:0;
  const active=heat;
  const flat=!renderer && solid && phase===1;
  if(stage.classList.contains('poster')!==flat)stage.classList.toggle('poster',flat);
  render({width,height,centerX:cx,centerY,scale:s,time,
    spin:spin+drift*(solid?1-.56*f:1-.63*mark)-.32+(solid?.32:.17)*f+.23*mark,
    tilt:tilt-.18+.085*Math.cos(time*.61)+f*.18+.135*mark,
    kind,activate,reduced:reduce.matches,
    phase:f,scroll:p,light:light(),atlas:[b.left,b.top,b.width/900,b.height/476],
    mouseX:x,mouseY:y,energy:active});
  if(!elapsed)last=performance.now();
  if(activate)lastTap=time;
  activate=null;
  if(!reduce.matches && (!flat||time-lastTap<1.75||progress!==raw||chosen!==kind))request();
}
if(!compare){
  stage.setAttribute('role','button');
  stage.tabIndex=0;
  stage.addEventListener('keydown',e=>{
    if(e.key!=='Enter'&&e.key!==' ')return;
    e.preventDefault();
    if(!e.repeat && render)select(chosen==='mark'?'threads':'mark');
  });
  // Assistive technology may dispatch a click without pointer events.
  stage.addEventListener('click',e=>{
    if(!e.detail && render)select(chosen==='mark'?'threads':'mark');
  });
}
if(compare)for(const button of choices)button.addEventListener('click',()=>{
  const next=button.dataset.scene;
  if(next===chosen && view && kind!=='threads'){
    const a=stage.getBoundingClientRect();
    activate=[a.left+a.width*.485,a.top+(a.height-80)*.512];
    request();
  }else select(next);
});
stage.addEventListener('pointerdown',e=>{
  if(e.target.closest('.morph')||e.button!==0||!e.isPrimary||!render)return;
  held=0;
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,start:turn};
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove',e=>{
  x=e.clientX;y=e.clientY;
  if(drag && drag.id===e.pointerId){
    turn=drag.start+(x-drag.x)*5/stage.clientWidth;
    request();
  }else if(!reduce.matches){
    const box=stage.getBoundingClientRect();
    h=((x-box.left)/box.width-.5)*.49;
    v=((y-box.top)/box.height-.5)*.45;
    touch=1;
  }
});
stage.addEventListener('pointerleave',()=>{touch=h=v=0;});
stage.addEventListener('pointerup',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dist=Math.hypot(e.clientX-drag.x,e.clientY-drag.y);
  drag=null;
  if(dist<6){
    if(chosen==='mark')select(kind);
    else if(kind==='threads')select('mark');
    else activate=[e.clientX,e.clientY];
  }
  else if(!reduce.matches)turn=Math.round(turn/(Math.PI*2))*Math.PI*2;
  request();
});
stage.addEventListener('lostpointercapture',()=>{drag=null;});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()});
window.addEventListener('scroll',request,{passive:true});
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{last=0;request()});
reduce.addEventListener('change',()=>{last=held=0;request()});
new MutationObserver(request).observe(document.documentElement,{attributes:true,attributeFilter:['data-appearance']});
new ResizeObserver(request).observe(hero);
select(chosen,false);
boot();
