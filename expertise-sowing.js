// One band represents a single shift. No real farm data is used.
(() => {
  const panel = document.querySelector('#sowing');
  const figure = panel.querySelector('.season-map');
  const canvas = panel.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const later = panel.querySelector('input[value="17"]');
  const dark = () => document.documentElement.dataset.appearance === 'dark';
  const base = document.createElement('canvas');
  const ground = base.getContext('2d');
  const patch = [];
  if (!ground) return;
  const rain = panel.querySelector('[name="rain"]');
  // The first and second shifts of field B may each become unavailable.
  const plan = () => [Number(later.checked && !rain.checked), Number(later.checked || !rain.checked)];
  let seed, current = plan(), target = current;
  let frame = 0, started = 0, begin = current;
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const range = (n=1) => (random() - .5) * n;
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => x * x * (3 - 2 * x);
  const scatter = (g, x, y, color, radius, alpha) => {
    g.globalAlpha = alpha;
    g.fillStyle = color;
    g.fillRect(x-radius*.5,y-radius*.5,radius,radius);
  };
  function project(right, u, v) {
    // Shared view for the two adjoining parcels, with a dip along the boundary.
    const x = 26 + 157*u + 126*v;
    const y = 124 - 74*u + 82*v - 4.7*Math.sin(u*4+v*1.35) + 3.3*Math.sin(v*5.2-u);
    return [right ? 640-x : x, y];
  }
  function paint() {
    seed=7121;
    patch.length=0;
    const w=2*Math.ceil(figure.getBoundingClientRect().width*Math.min(devicePixelRatio,2)/2);
    if (!w) return;
    const zoom=Math.max(2,w/640);
    canvas.width=base.width=Math.round(640*zoom);
    canvas.height=base.height=Math.round(258*zoom);
    ground.setTransform(zoom,0,0,zoom,0,0);
    ctx.setTransform(zoom,0,0,zoom,0,0);
    const night=dark();
    const teal=night?['#2ff3be','#5bddc8','#49c3b9','#188f84','#afffd6']:['#156250','#288875','#36aa87','#178272','#05594b'];
    const gold=night?['#ffac59','#ffd79a','#eb8f42']:['#b9601d','#924211','#ce7910'];
    const ink=night?'#8affdd':'#037568';
    // Subtle terrain lines behind the field boundaries.
    for(let i=0;i<18;i++){
      ground.beginPath();
      for(let x=0;x<=640;x+=4){
        const y=26+i*13+Math.sin(x*.021+i*.25)*14-20*Math.sin(x*.009-.38*i);
        const dx=(x-320)/320;
        if(y<34+dx*dx*54){ground.moveTo(x,y);continue}
        ground.lineTo(x,y);
      }
      ground.globalAlpha=night ? .095 : .11;
      ground.strokeStyle=ink;
      ground.lineWidth=.68;
      ground.stroke();
    }
    for (const right of [false,true]) {
      // Soft contact shadow and the soil below the cultivated surface.
      const centre=project(right,.5,.5);
      ground.save();
      ground.translate(centre[0],centre[1]+40);
      ground.scale(1,.41);
      const shadow=ground.createRadialGradient(0,0,15,0,0,163);
      shadow.addColorStop(0, night?'#000':'#0a6054');
      shadow.addColorStop(1,'transparent');
      ground.globalAlpha=night ? .58 : .18;
      ground.fillStyle=shadow;ground.fillRect(-165,-165,330,330);
      ground.restore();
      for(let i=0;i<14000;i++){
        const t=random(), v=random();
        const [x,y]=t<.5?project(right,0,v):project(right,v,1);
        const h=random();
        scatter(ground,x+range(1),y+23*h,ink,random()*1.28+.5,(.16+.59*random())*(1-h*.9));
      }
      for(let s=0;s<3;s++){
        const u0=s/3+.012, u1=(s+1)/3-.012;
        const change=right && s>=1;
        const poly=[];
        for(let i=0;i<=36;i++){
          const [x,y]=project(right,u0+(u1-u0)*i/36,0);
          poly.push([x,y]);
        }
        for(let i=0;i<=40;i++)poly.push(project(right,u1,i/40));
        for(let i=0;i<=36;i++)poly.push(project(right,u1-(u1-u0)*i/36,1));
        for(let i=0;i<=40;i++)poly.push(project(right,u0,1-i/40));
        ground.beginPath();
        poly.forEach(([x,y])=>ground.lineTo(x,y));ground.closePath();
        ground.fillStyle=night?'#10443f':'#b0e5d6';ground.globalAlpha=.65;ground.fill();
        ground.strokeStyle=ink;ground.globalAlpha=.8;ground.lineWidth=1;ground.stroke();
        for(let row=0;row<12;row++){
          const u=u0+(.5+row)*(u1-u0)/12;
          for(let index=0;index<92;index++){
            const v=.012+index/94;
            const [px,py]=project(right,u,v);
            const luma = .67+.33*Math.sin(u*9-v*2);
            for(let c=0;c<3;c++){
              const x=px+range(1.7), y=py+range(1.6)-(c===0?2.3:0);
              const size=.75+random()*1.16, a= (.4+.58*random())*(c===0?1:luma);
              const color=teal[c===0?4:Math.floor(random()*4)];
              if(change)patch.push({shift:2-s,x,y,v,a,size,color,amber:gold[Math.floor(random()*3)],z:random(),dx:range(38),dy:range(25)-11});
              else scatter(ground,x,y,color,size,a);
            }
          }
        }
      }
      // A low hedgerow along the outside edge.
      for(let j=0;j<20;j++){
        const t=.1+random()*.83;
        const [x,y]=project(right,t,-.04);
        const h=7+random()*15;
        for(let k=0;k<76;k++){
          const r=Math.sqrt(random()),angle=random()*Math.PI*2;
          const dx=Math.cos(angle)*r*h*.29, dy=Math.sin(angle)*r*h*.52;
          scatter(ground,x+dx,y+dy-h*.48,teal[dx>0?3:1],.75+random()*1.2,.35+random()*.65);
        }
      }
    }
    render(current);
    figure.classList.add('ready');
  }
  function render(mix){
    ctx.clearRect(0,0,640,258);
    ctx.globalAlpha=1;
    ctx.drawImage(base,0,0,640,258);
    for(const p of patch) {
      const t=ease(clamp((mix[p.shift]-p.v*.31-p.z*.17)/.52));
      const drift=4*t*(1-t);
      scatter(ctx,p.x+drift*p.dx,p.y+drift*p.dy,t<.5?p.amber:p.color,p.size,p.a*(1-drift*.54));
    }
  }
  function tick(now){
    const t=motion.matches ? 1 : clamp((now-started)/940);
    current=begin.map((value,i)=>value+(target[i]-value)*t);
    render(current);
    frame=t<1?requestAnimationFrame(tick):0;
  }
  function update(){
    cancelAnimationFrame(frame);
    target=plan();
    if(target.every((value,i)=>current[i]===value)) return;
    begin=current;
    started=performance.now();
    tick(started);
  }
  panel.addEventListener('change',update);
  window.addEventListener('pageshow',update);
  motion.addEventListener('change',update);
  new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['data-appearance']});
  new ResizeObserver(paint).observe(figure);
  paint();
})();