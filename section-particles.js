import {smooth} from './mark-paths.js';

// Sample the actual type and transparent partner assets. Keep the originals in
// the document so links, selection, layout and fallback rendering never change.
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const clamp = t => Math.max(0, Math.min(1, t));
const mix = (a,b,t) => a+(b-a)*t;
const one = selector => document.querySelector(selector);
const bounds = el => el.getBoundingClientRect();
const buffer = document.createElement('canvas').getContext('2d',{willReadFrequently:true});

function seeded(n) {
  return () => (n = Math.imul(1664525,n)+1013904223 >>> 0) / 4294967296;
}

function readPixels(rect, frame, paint, dots) {
  const scale = Math.min(1.5, 800 / rect.width);
  buffer.canvas.width = Math.ceil(rect.width * scale);
  buffer.canvas.height = Math.ceil(rect.height * scale);
  const {width,height} = buffer.canvas;
  if (!width || !height) return;
  buffer.setTransform(scale,0,0,scale,0,0);
  paint(buffer);
  const rgba = buffer.getImageData(0,0,width,height).data;
  for (let i=3;i<rgba.length;i+=4) {
    if (rgba[i]<78) continue;
    const k=i>>2;
    dots.push({x:rect.left+(k%width+.5)/scale, y:rect.top-frame+((k/width|0)+.5)/scale});
  }
}

// Range accounts for responsive line breaks and alignment. The baseline uses
// the same font metrics as the DOM, including the space above capital letters.
function textDots(el,frame,dots) {
  const c=getComputedStyle(el), node=el.firstChild;
  if (node?.nodeType!==Node.TEXT_NODE) return;
  const text=node.data;
  const range=new Range();
  const lines=[];
  for(let i=0;i<text.length;i++) {
    range.setStart(node,i);
    range.setEnd(node,i+1);
    const r=range.getBoundingClientRect();
    if (!r.width) continue;
    const row=lines[lines.length-1];
    if (!row || Math.abs(row.top-r.top)>2) {
      lines.push({left:r.left,top:r.top,height:r.height,text:text[i]});
    } else row.text+=text[i];
  }
  for(const row of lines) {
    const rect={...row,left:row.left-3,width:el.offsetWidth+10};
    readPixels(rect,frame,ctx=>{
      ctx.font=c.fontWeight+' '+c.fontSize+' '+c.fontFamily;
      ctx.letterSpacing=c.letterSpacing;
      const str=c.textTransform==='uppercase'?row.text.toUpperCase():row.text;
      const m=ctx.measureText(str);
      const baseline=(row.height+m.fontBoundingBoxAscent-m.fontBoundingBoxDescent)*.5;
      ctx.fillText(str,3,baseline);
    },dots);
  }
}

function logoDots(grid,frame,dots) {
  for(const img of grid.querySelectorAll('img')) {
    if(!img.complete || !img.naturalWidth) return false;
    const r=bounds(img);
    const scale=Math.min(r.width/img.naturalWidth,r.height/img.naturalHeight);
    const width=img.naturalWidth*scale, height=img.naturalHeight*scale;
    const left=r.left+(r.width-width)/2, top=r.top+(r.height-height)/2;
    readPixels({left,top,width,height},frame,ctx=>ctx.drawImage(img,0,0,width,height),dots);
  }
  return true;
}

function sample(dots,count,rand) {
  // Sort just the particles we'll draw. Nearby pieces travel as small groups.
  const sorted=[];
  for(let i=0;i<count;i++) {
    const p=dots[Math.floor((i+rand())*dots.length/count)];
    sorted.push({...p,order:p.x+rand()*19});
  }
  return sorted.sort((a,b)=>a.order-b.order);
}

// The last few rows of the source break up into small cells. A single mask
// slides through the edge, so no frame of the underlying video is replaced.
function edge(el,depth,rand,frame,width) {
  const rect=bounds(el);
  const left=Math.max(rect.left,0), right=Math.min(rect.right,width);
  if(right-left<2 || !rect.height) return;
  const tear=Math.round(Math.min(rect.height*.38,depth));
  const top=rect.bottom-frame;
  const mask=document.createElement('canvas');
  mask.width=Math.ceil(rect.width);
  mask.height=Math.ceil(rect.height)+tear;
  const g=mask.getContext('2d');
  if(!g)return;
  g.fillRect(0,0,mask.width,mask.height-tear);
  for(let x=0;x<mask.width;x+=3) {
    const wave=Math.sin(x*.021)*.08+.07*Math.cos(x*.047);
    for(let y=0;y<tear;y+=3){
      const density=1-smooth(.06,.94,y/tear+wave);
      if(rand()<density)g.fillRect(x,mask.height-tear+y,3,3);
    }
  }
  const picture=el instanceof HTMLImageElement?el:el.querySelector('video');
  let pixels;
  if(picture){
    const w=picture.naturalWidth||picture.videoWidth, h=picture.naturalHeight||picture.videoHeight;
    if(w && h){
      const k=Math.max(rect.width/w,rect.height/h);
      buffer.canvas.width=72;buffer.canvas.height=1;
      buffer.drawImage(picture,(w-rect.width/k)/2,(h+rect.height/k)/2-.5*tear/k,rect.width/k,1,0,0,72,1);
      const data=buffer.getImageData(0,0,72,1).data;
      pixels=Array.from({length:72},(_,x)=>{
        const i=x*4;
        return 'rgb('+data[i]+','+data[i+1]+','+data[i+2]+')';
      });
    }
  }
  const url='url('+mask.toDataURL()+')';
  return {
    el, span:right-left, top, left, tear,
    tint(x) {
      return pixels?.[Math.min(71,Math.floor((x-rect.left)*72/rect.width))];
    },
    cut(amount) {
      if(amount<=.001) {el.style.removeProperty('mask');return;}
      if(!el.style.maskImage)el.style.mask=url+' no-repeat 0 0';
      el.style.maskPosition='0 -'+(amount*tear).toFixed(1)+'px';
    }
  };
}
function origins(edges,count,rand) {
  const width=edges.reduce((w,edge)=>w+edge.span,0);
  const dots=[];
  for(let i=0;i<count;i++) {
    let x=(i+rand())/count*width;
    for(const edge of edges) {
      if(x>edge.span) {x-=edge.span; continue;}
      x+=edge.left;
      dots.push({x,y:edge.top-edge.tear*rand()*.63,color:edge.tint(x)});
      break;
    }
  }
  return dots;
}

function createTransfer(link) {
  const {mode,source,target}=link;
  const from=[...document.querySelectorAll(source)];
  const to=[...document.querySelectorAll(target)];
  if(mode==='type' && innerWidth<=730) to.splice(1);
  // Only cards touching the next section contribute. On narrow screens
  // the platform cards stack and the upper ones are not on this boundary.
  if(mode==='tasks' && from.length) {
    const bottom=bounds(from[from.length-1]).bottom;
    for(let i=from.length-2;i>=0;i--)if(bounds(from[i]).bottom<bottom-5)from.splice(i,1);
  }
  if(!from.length || !to.length) return;
  const width=document.documentElement.clientWidth;
  const small=width<=730;
  const destY=bounds(to[0]).top;
  const rand=seeded(1671);
  const material=[],shape=[];
  const edges=[];
  if(mode==='type') {
    // Don't sample the competence heading while it is still offstage.
    const r=bounds(from[0]);
    if(r.left< -6 || r.right>width+6) return;
    textDots(from[0],destY,material);
    if(!material.length) return;
  } else {
    for(const el of from) {
      const strip=edge(el,small?link.depth*.62:link.depth,rand,destY,width);
      if(strip) edges.push(strip);
    }
    if(!edges.length) return;
  }
  if(mode==='logos') {
    if(!logoDots(to[0],destY,shape))return;
  } else {
    for(const el of to) textDots(el,destY,shape);
  }
  if(!shape.length)return;
  const n=small?2550:Math.min(9400,Math.round(width*6.25));
  const start=mode==='type'?sample(material,n,rand):origins(edges,n,rand);
  const finish=sample(shape,n,rand);
  const spread=Math.min(1,width/1060);
  const top=Math.floor(Math.min(...from.map(el=>bounds(el).top-destY),-40));
  const bottom=Math.ceil(Math.max(...to.map(el=>bounds(el).bottom-destY)));
  const y0=mode==='type'?top-72:Math.floor(edges[0].top-link.depth-85);
  const height=bottom-y0+85;
  if(height<1 || height>innerHeight*2.7)return;
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  canvas.className='section-transfer';
  canvas.dataset.transfer=mode;
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const scale=Math.min(devicePixelRatio,1.8,Math.sqrt(2450000/(height*width)));
  canvas.width=width*scale;
  canvas.height=height*scale;
  canvas.style.cssText='position:absolute;left:0;pointer-events:none;z-index:5;width:100%;height:'+height+'px;top:'+(scrollY+destY+y0)+'px';
  ctx.setTransform(scale,0,0,scale,0,-y0*scale);
  const points=start.map((s,i)=>{
    const dest=finish[i], u=i/n;
    const z=rand();
    const lag=.021+.22*z+.075*u;
    const arc=6.9*u+z*2.7;
    const depth=rand();
    const out=mode==='photo'?-1:mode==='type'?(dest.x>width*.5?1:-1):1;
    const dist=spread*(mode==='photo'?145:80);
    return {
      s,dest,lag,travel:.578+.08*rand(),u,
      swell:out*dist*(.47+Math.cos(arc))+(rand()-.5)*spread*52,
      lift:(.5+.5*spread)*((Math.sin(arc-1.6)*.65-.36)*78+(rand()-.5)*26),
      depth, size:(small?.57:.68)+1.55*depth**3,
      tone:Math.floor(rand()*5)
    };
  });
  const light=document.documentElement.dataset.appearance==='light';
  const inks=light && mode!=='type' ? ['#005b55','#047870','#169e86','#43beb1','#144744'] :
                     ['#16ceb6','#c3fff4','#67ead9','#41978f','#20afaa'];
  const paper=['#0a534d','#088f83','#119283','#37bbaa','#286d6b'];
  const seam=mode==='type'?bounds(one('#routes')).top-destY:0;
  // Use local exclusion areas instead of placing fragments over text.
  const exclusions={
    type:'#routes .side small, #manifestoBottom .manifesto-note',
    logos:'#clients .partner-top h3, #clients .partner-top a',
    photo:'.industry-list, .industry-detail [role=tabpanel]:not([hidden]) p, .industry-detail [role=tabpanel]:not([hidden]) a',
  };
  const safe=exclusions[mode]?[...document.querySelectorAll(exclusions[mode])].map(el=>{
    const r=bounds(el);
    return {left:r.left-4,right:r.right+4,top:r.top-destY-4,bottom:r.bottom-destY+4};
  }):[];
  const photoBox=mode==='photo'?bounds(from[0]):null;
  const stacked=photoBox && photoBox.left<width*.3;
  const margin=stacked ? Math.min(photoBox.left,width-photoBox.right) : 0;
  const gutter=photoBox && !stacked ? bounds(one('.industry-list')).right : 0;
  const endSize=Math.min(small?2.45:3.85,Math.sqrt(shape.length/n)*1.44);
  const atStart=mode==='type'?Math.min(4.5,Math.sqrt(material.length/n)*1.66):1;
  const halo=document.createElement('canvas');
  halo.width=halo.height=32;
  const glow=halo.getContext('2d');
  const stops=glow.createRadialGradient(16,16,0,16,16,16);
  stops.addColorStop(0,'rgba(63,255,215,.54)');
  stops.addColorStop(1,'rgba(0,231,186,0)');
  glow.fillStyle=stops;glow.fillRect(0,0,32,32);
  document.body.append(canvas);

  return {
    paint(p) {
      const leave=smooth(.01,.21,p), arrive=smooth(.71,.96,p);
      if(mode==='type') from[0].style.opacity=1-leave*(1-smooth(.76,1,p));
      for(const el of to) el.style.opacity=1-smooth(0,.14,p)*(1-arrive);
      const rip=smooth(0,.24,p)*(1-smooth(.32,.75,p));
      for(const e of edges)e.cut(rip);
      ctx.clearRect(0,y0,width,height);
      const fade=leave*(1-arrive);
      for(const dot of points){
        const {s,dest,depth,size,tone}=dot;
        const t=smooth(0,dot.travel,p-dot.lag);
        const fly=Math.sin(Math.PI*t);
        let x=mix(s.x,dest.x,t)+fly*dot.swell;
        const y=mix(s.y,dest.y,t)+fly*dot.lift;
        // Steer around the industry description and its action.
        if(mode==='photo'){
          // Follow the actual gap between columns, or the two clear gutters
          // when the photo and copy stack. Stay visible beside the text.
          const inset=Math.max(2,margin*(.13+.48*depth));
          const rail=stacked ? (dot.u<.5?inset:width-inset)
                             : mix(gutter,photoBox.left,.18+.64*depth);
          const weight=smooth(edges[0].top-28,edges[0].top+26,y)*(1-smooth(-120,-30,y));
          x=mix(x,rail,weight);
        }
        const factor=mode==='type'?1:.56+.44*smooth(0,.16,t);
        let opacity=fade*factor*(.44+depth*.51);
        for(const box of safe){
          const distance=Math.max(box.left-x,x-box.right,box.top-y,y-box.bottom);
          const padding=stacked?4:14;
          if(distance<padding)opacity*=.04+.96*smooth(0,padding,distance);
        }
        const startSize=mode==='type'?atStart:s.color?3:1.75;
        const d=mix(mix(startSize,endSize,t),size,fly);
        const onPaper=mode==='type'?(y>=seam ? x>=width*.5 && !small : light) :
                      mode==='tasks' && y>edges[0].top+link.depth;
        if(!light && !onPaper && depth>.989 && fly>.1){
          ctx.globalAlpha=opacity*fly*.68;
          ctx.drawImage(halo,x-6,y-6,12,12);
        }
        ctx.globalAlpha=opacity;
        ctx.fillStyle=s.color && t<depth*.34?s.color:onPaper?paper[tone]:inks[tone];
        ctx.fillRect(x-d*.5,y-d*.5,d,d);
      }
    },
    remove() {
      canvas.remove();
      for(const el of to)el.style.removeProperty('opacity');
      if(mode==='type')from[0].style.removeProperty('opacity');
      for(const e of edges)e.cut(0);
    }
  };
}

// Scrub between neighboring sections. A short pause finishes the transfer
// instead of leaving a heading or logo half formed at a resting scroll position.
const links=[
  {mode:'type', source:'#manifestoBottom .role-title', target:'#routes .side h2', begin:.86, end:.48},
  {mode:'photo', source:'.industry-detail [role=tabpanel]:not([hidden]) img', target:'#pt', depth:108, begin:.97, end:.48},
  {mode:'logos', source:'#cases .case', target:'#clients .logos', depth:48, begin:.91, end:.41},
  {mode:'tasks', source:'#products .panel', target:'#tasks h2', depth:27, begin:.97, end:.47}
];
let raf=0,last=0,previousY=scrollY,lastScroll=0;
function reset(link) {
  link.effect?.remove();
  link.effect=null;
}
function stop() {
  cancelAnimationFrame(raf);
  raf=last=0;
  for(const link of links) {reset(link);link.value=undefined;}
}
function wake() {
  if(!raf && motion.matches && !document.hidden) raf=requestAnimationFrame(step);
}
function step(now) {
  raf=0;
  const dt=Math.min(.06,(now-last)/1000 || .016);
  last=now;
  const dy=scrollY-previousY;
  if(dy) {lastScroll=now;previousY=scrollY;}
  const idle=now-lastScroll>155;
  let moving=false;
  for(const link of links) {
    const rect=bounds(link.anchor);
    const raw=(link.begin-rect.top/innerHeight)/(link.begin-link.end);
    const p=clamp(raw);
    if(link.value===undefined || rect.top+rect.height<0 || rect.top>innerHeight*1.16 || Math.abs(dy)>innerHeight*1.1) {
      reset(link);
      link.value=p<.48?0:1;
      link.goal=link.value;
      link.last=p;
      continue;
    }
    const change=p-link.last;
    link.last=p;
    if(change>0 && p>.055) link.goal=1;
    if(change<0 && p<.95) link.goal=0;
    if(!link.effect && link.value===link.goal)continue;
    if(!link.effect) {
      if(link.mode==='type' && Number(one('#manifesto').style.getPropertyValue('--second'))>.001){
        // The large incoming title has its own entrance animation.
        if(p>0 && rect.top>innerHeight*.18 && now-lastScroll<2200){moving=true;continue;}
        link.value=link.goal;
        continue;
      }
      link.effect=createTransfer(link);
      if(!link.effect) {link.value=link.goal;continue;}
    }
    const direction=link.goal?1:-1;
    const distance=Math.max(0,direction*(p-link.value));
    const rate=(idle ? .88 : .38)+distance*3.85;
    link.value=clamp(link.value+direction*dt*rate);
    if(link.value===link.goal) {reset(link);continue;}
    link.effect.paint(link.value);
    moving=true;
  }
  if(moving)wake();
}
function invalidate() {stop();wake();}
if(buffer && 'fontBoundingBoxAscent' in buffer.measureText('A')) {
  for(const link of links)link.anchor=one(link.target);
  window.addEventListener('scroll',wake,{passive:true});
  window.addEventListener('resize',invalidate);
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',invalidate);
  motion.addEventListener('change',invalidate);
  const theme=new MutationObserver(invalidate);
  theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-appearance']});
  function settle(mode){
    const link=links.find(item=>item.mode===mode);
    if(link?.effect){reset(link);link.value=link.goal;}
  }
  one('#cases .gallery').addEventListener('scroll',()=>settle('logos'),{passive:true});
  one('#industries').addEventListener('click',()=>settle('photo'));
  one('#products .panels').addEventListener('click',()=>settle('tasks'));
  document.addEventListener('focusin',e=>{
    for(const link of links) {
      if(link.effect && (e.target.closest(link.source) || e.target.querySelector(link.target))) {
        reset(link);
        link.value=link.goal;
      }
    }
  });
  document.fonts.ready.then(wake);
}
