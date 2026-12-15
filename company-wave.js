import {markSamples,smooth,resizeSurface} from './mark-paths.js';

const canvas=document.querySelector('.company-wave');
const ctx=canvas.getContext('2d');
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const {sin,cos,PI}=Math;
const cols=126,rows=48;
const samples=[];
let seed=3739;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
// Every point in the relief has a matching position on one of the folded
// logo strokes. Keep its identity while scrolling in either direction.
for(let j=0;j<rows;j++){
  const band=j%3;
  for(let i=0;i<cols;i++){
    const u=i/(cols-1),v=j/(rows-1),k=Math.floor(j/3);
    const line=k<12?k/11:k%2;
    samples.push({
      a:markSamples[band](u,line,k<12?1:1-(k-11)*.5),
      u,v,band,r:rand()
    });
  }
}
let raf=0,visible=true,start=0,last=0,morph=-1;
function request(){
  if(visible && !document.hidden && !raf)raf=requestAnimationFrame(draw);
}
function draw(ms){
  raf=0;
  if(!visible || document.hidden)return;
  if(!start)start=ms;
  const t=reduce.matches?0:(ms-start)/1000;
  const dt=last?Math.min(.15,(ms-last)/1000):0;
  last=ms;
  const day=document.documentElement.dataset.appearance==='light';
  const w=canvas.clientWidth,h=canvas.clientHeight,box=canvas.getBoundingClientRect();
  const target=reduce.matches?0:Math.max(1-smooth(0,1.52,t),smooth(.05,.71,(114-box.top)/h));
  if(morph<0||reduce.matches)morph=target;
  else morph+=(target-morph)*(1-Math.exp(-dt*12.5));
  const size=Math.min(w/34,h/26),cx=w*(innerWidth<=800?.5:.566),cy=h*.416;
  const yaw=-.32+.17*sin(.57*t),c=cos(yaw),s=sin(yaw);
  ctx.clearRect(0,0,w,h);
  const ink=day?'#017368':'#35ead2';
  const shine=day?'#00a492':'#c3fff4';
  ctx.strokeStyle=ink;
  const palette=day?['#00624f','#047b6d','#06858a']:['#63ffcd','#30ded4','#30c5df'];
  let id=0;
  for(let j=0;j<rows;j++){
    const v=j/(rows-1);
    ctx.beginPath();
    for(let i=0;i<cols;i++){
      const {a,u,band,r}=samples[id++];
      const ridge=sin(u*7.7+v*3.7-t*.45)*.064 + cos(u*11-v*3+t*.58)*.039;
      const x=u*w,y=h*(.59+v*.31+ridge-.083*sin(5*u+v*4-t*.36));
      ctx.lineTo(x,y);
      const f=smooth(.03+.25*r,.7+.3*r,morph);
      const arc=sin(f*PI);
      const z=a[2]*c-a[0]*s;
      const scale=size*38/(38-z);
      const mx=cx+(a[0]*c+a[2]*s)*scale;
      const my=cy-(a[1]+z*.12+.26*sin(t*.71+band*2.094))*scale;
      const px=mx+(x-mx)*f+arc*size*(r-.5)*8;
      const py=my+(y-my)*f-arc*size*(1+r*4)*sin(2*v+u*4);
      const gleam=(.5+.5*cos(u*8+v*.6-t*1.72))**12;
      const d=Math.max(.82,size*(.085+.059*r+.048*gleam))*(1-.28*f);
      ctx.globalAlpha=(.44+.5*r)*(1-.18*arc);
      ctx.fillStyle=gleam>.66?shine:palette[band];
      ctx.fillRect(px-d/2,py-d/2,d,d);
    }
    ctx.lineWidth=.85;
    ctx.globalAlpha=(.12+.085*sin(v*13+t*.61))*(1-.4*morph);
    ctx.stroke();
  }
  ctx.globalAlpha=1;
  if(!reduce.matches)request();
}
if(ctx){
  new ResizeObserver(()=>{resizeSurface(canvas);request()}).observe(canvas);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()}).observe(canvas);
  new MutationObserver(request).observe(document.documentElement,{attributes:true,attributeFilter:['data-appearance']});
  reduce.addEventListener('change',request);
  document.addEventListener('visibilitychange',request);
}