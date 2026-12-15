import atlasDots from './targets.js';
import {markSamples,bandPoint,bands,smooth} from './mark-paths.js';

// Software rendering path for laptops without WebGL 2. Keep the same
// projected shape, pointer control and individual destinations in the atlas.
export function fibreCanvas(canvas,request){
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  const {sin,cos,PI}=Math, tau=2*PI;
  let seed=873;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const dots=Array.from({length:atlasDots.length/2},(_,id)=>{
    const i=id%3,u=rand(),v=rand(),t=(i===0?1+u:i===1?3-u:1-u)*tau/3;
    const mark=markSamples[i](u,v,rand()*2-1);
    const x=3.12*(sin(t)+2*sin(2*t)),y=3.12*(-cos(t)+2*cos(2*t))-.75;
    const dx=cos(t)+4*cos(2*t),dy=sin(t)-4*sin(2*t),l=Math.hypot(dx,dy);
    return {i,u,v,t,x,y,z:-sin(3*t),nx:dy/l,ny:-dx/l,mark,r:rand(),loose:rand()**5};
  });
  const steps=192;
  const trace=Array.from({length:steps+1},(_,j)=>{
    const a=tau*j/steps;
    return {x:3.12*(sin(a)+2*sin(2*a)),y:3.12*(-cos(a)+2*cos(2*a))-.75,z:-sin(3*a),a};
  });
  const order=Array.from({length:steps},(_,i)=>i);
  // These transparent views are rendered from the same Three.js geometry.
  // Choose occupied pixels only. Particles start inside the silhouette.
  const cards={};
  let touch=null;
  function poster(key){
    if(!cards[key]){
      const img=new Image();
      const card=cards[key]={img};
      img.onload=()=>{
        const surface=document.createElement('canvas');
        surface.width=surface.height=168;
        const pen=surface.getContext('2d');
        pen.drawImage(img,0,0,168,168);
        const data=pen.getImageData(0,0,168,168).data;
        const occupied=[];
        for(let i=0;i<168*168;i++)
          if(data[4*i+3]>100)occupied.push([(i%168-84)/7,(Math.floor(i/168)-84)/7]);
        if(occupied.length){
          card.origin=dots.map(p=>occupied[Math.floor(p.r*occupied.length)]);
          request();
        }
      };
      img.src='assets/'+key+'.webp';
    }
    return cards[key];
  }
  return function({width,height,kind,activate,reduced,spin,tilt,time,scroll,phase,centerX,centerY,scale,atlas,light,mouseX,mouseY,energy}){
    const c=cos(spin),s=sin(spin),b=cos(tilt),d=sin(tilt),depth=3.12+.32*sin(time*.78);
    function project(x,y,z){
      const zz=z*c-x*s,wz=zz*b+y*d,m=scale*36/(36-wz);
      return [centerX+(x*c+z*s)*m,centerY-(y*b-zz*d)*m,wz,m];
    }
    ctx.clearRect(0,0,width,height);
    const card=kind!=='threads'&&phase>0?poster(kind+(light?'-light':'-dark')):null;
    const alpha=card?.origin?smooth(.6,1,phase)*(1-smooth(.015,.23,scroll)):0;
    if(alpha>0){
      const size=24*scale;
      ctx.globalAlpha=alpha;
      ctx.drawImage(card.img,centerX-size*.5,centerY-size*.5,size,size);
      if(activate && !reduced)touch={at:time,kind,x:(activate[0]-centerX)/scale,y:(activate[1]-centerY)/scale};
      if(touch?.kind===kind && time-touch.at<1.6){
        const p=(time-touch.at)/1.6;
        const t=smooth(0,.78,p);
        const x=centerX+touch.x*scale,y=centerY+touch.y*scale;
        ctx.save();
        ctx.globalAlpha=alpha*(1-smooth(.68,1,p));
        ctx.globalCompositeOperation='source-atop';
        ctx.strokeStyle=kind==='farm'?'#ffcd57':'#61ffe0';
        ctx.fillStyle='#ffefb5';
        ctx.lineWidth=Math.max(2,.14*scale);
        ctx.shadowBlur=scale*.7;ctx.shadowColor=ctx.strokeStyle;
        ctx.beginPath();
        if(kind==='farm'){
          const px=x+(centerX-x)*t,py=y+(centerY-y-scale*.81)*t-Math.sin(t*PI)*scale*2.7;
          ctx.moveTo(x,y);
          for(let i=1;i<=26;i++){
            const k=t*i/26;
            ctx.lineTo(x+(centerX-x)*k,y+(centerY-y-scale*.81)*k-sin(k*PI)*scale*2.7);
          }
          ctx.stroke();ctx.beginPath();
          ctx.arc(px,py,scale*(.2+.67*smooth(.7,1,p)),0,tau);
          ctx.fill();
        }else ctx.arc(x,y,scale*20*p,0,tau);
        ctx.stroke();ctx.restore();
      }
      ctx.globalAlpha=1;
      if(alpha===1)return;
    }
    if(!card && phase>.65 && scroll<.26){
      const path=trace.map(p=>project(p.x,p.y,p.z*depth));
      order.sort((i,j)=>path[i][2]-path[j][2]);
      ctx.globalAlpha=smooth(.65,.94,phase)*(1-smooth(.02,.26,scroll));
      ctx.lineCap='round';
      for(const i of order){
        const [x,y,z,m]=path[i],[xx,yy]=path[i+1],dx=xx-x,dy=yy-y;
        const radius=m*1.52,n=radius/(Math.hypot(dx,dy)||1);
        const grad=ctx.createLinearGradient(x-dy*n,y+dx*n,x+dy*n,y-dx*n);
        const g=.52+.19*sin(6*trace[i].a-time*.45);
        grad.addColorStop(0,'#2fd6bd');
        grad.addColorStop(.14,'#043b47');
        grad.addColorStop(g-.075,'#068376');
        grad.addColorStop(g,'#78efda');
        grad.addColorStop(g+.09,'#069d96');
        grad.addColorStop(.93,'#065162');
        grad.addColorStop(1,'#29aeae');
        ctx.lineWidth=2*radius;ctx.strokeStyle=grad;
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.stroke();
      }
    }
    if(phase<.55 && scroll<.32){
      ctx.globalAlpha=(1-smooth(0,.55,phase))*(1-smooth(0,.32,scroll));
      bands.forEach(([outer],i)=>{
        const ids=outer.map((_,k)=>k);
        for(const z of [-1,1]){
          const points=ids.map(k=>bandPoint(i,k,.04)).concat([...ids].reverse().map(k=>bandPoint(i,k,.96)));
          ctx.beginPath();
          points.forEach(([x,y])=>ctx.lineTo(...project(x,y,z).slice(0,2)));
          const g=ctx.createLinearGradient(centerX-10*scale,0,centerX+10*scale,0);
          g.addColorStop(0,'#00927b');g.addColorStop(.43,'#055967');
          g.addColorStop(.67,'#19b790');g.addColorStop(1,'#15757e');
          ctx.fillStyle=z<0?'#03383b':g;ctx.fill();
        }
      });
    }
    const [left,top,sx,sy]=atlas;
    const colors=light?['#02665d','#16aa93','#77efdc','#fff']:['#0fd6af','#48e7db','#98fffd','#fff'];
    for(let id=0;id<dots.length;id++){
      const p=dots[id],r=p.r,v=(p.i+p.v)/3;
      const f=smooth(.025+.16*v,.81+.185*v,phase);
      const angle=p.t*2+p.v*tau+.28*time+.36*cos(3*p.t-.45*time);
      const length=1.61+p.loose*2.35,a=cos(angle)*length;
      let [x,y]=project(p.mark[0]*(1-f)+f*(p.x+p.nx*a),
        p.mark[1]*(1-f)+f*(p.y+p.ny*a)+sin(f*PI)*sin(v*11+time+p.u*5)*.98,
        p.mark[2]*(1-f)+f*(p.z*depth+sin(angle)*length));
      if(card?.origin){
        const [mx,my]=project(...p.mark);
        const [ox,oy]=card.origin[id];
        const split=sin(f*PI)*scale*2.7;
        x=mx+(centerX+ox*scale-mx)*f+split*sin(r*20+p.u);
        y=my+(centerY+oy*scale-my)*f+split*cos(8*p.u+time);
      }
      const t=smooth(.04+r*.26,.68+.31*r,scroll),arc=sin(PI*t);
      const fx=x+(left+atlasDots[id*2]*sx-x)*t+arc*(cos(8*v+r*3)*scale*4+width*.078);
      const fy=y+(top+atlasDots[id*2+1]*sy-y)*t+arc*scale*(sin(3*r+v*5)*4-3);
      const pulse=(.5+.5*cos(p.t*3-time*1.5+p.v*.5))**14;
      const active=energy*Math.max(0,1-Math.hypot(mouseX-x,mouseY-y)/(scale*3.5));
      const size=Math.max(.85,((.68+1.65*r*r+pulse+active*2)*scale/26)*(1-t)+sx*3.8*t);
      ctx.globalAlpha=(1-alpha)*(.42+r*.4)*(1-smooth(.79,1,scroll));
      ctx.fillStyle=colors[Math.min(3,Math.floor((r*2.6+active+pulse)*(1-t)+t*.7))];
      ctx.fillRect(fx-size*.5,fy-size*.5,size,size);
    }
    ctx.globalAlpha=1;
  };
}
