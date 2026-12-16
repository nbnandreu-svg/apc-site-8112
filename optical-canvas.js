import {smooth} from './mark-paths.js';

const night=[
  ['#068566','#0cd49d','#23fcc0','#85ffdc','#e4fff8'],
  ['#057a80','#0abcaf','#31edda','#93fff2','#e1fffc'],
  ['#09678c','#0da2c7','#33c9fa','#86e6ff','#deffff']
];
const day=[
  ['#013f38','#02654d','#008862','#06ae80','#61e8c1'],
  ['#003e46','#026766','#008987','#00b5ab','#78efda'],
  ['#03394d','#005c78','#007ea3','#0ca8cd','#7bd6ef']
];

function sprite(color,halo=false){
  const image=document.createElement('canvas');
  image.width=image.height=halo?48:16;
  const ctx=image.getContext('2d'), r=image.width/2;
  const fill=ctx.createRadialGradient(r,r,0,r,r,r);
  fill.addColorStop(0,color);
  if(halo){
    fill.addColorStop(.24,color+'70');
    fill.addColorStop(.56,color+'16');
  }else{
    fill.addColorStop(.5,color);
    fill.addColorStop(.75,color+'80');
  }
  fill.addColorStop(1,color+'00');
  ctx.fillStyle=fill;
  ctx.fillRect(0,0,r*2,r*2);
  return image;
}

// Keep the ends and sharp bends (e.g. page corners) in the sampled path.
function sample(line){
  if(line.length<36)return line;
  const stride=line.length>=85?3:2;
  return line.filter((p,i)=>{
    if(!(i%stride)||i===line.length-1)return true;
    const a=line[i-1], b=line[i+1];
    const dx=a.x+b.x-2*p.x,dy=a.y+b.y-2*p.y,dz=a.z+b.z-2*p.z;
    return dx*dx+dy*dy+dz*dz>.004*((a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2);
  });
}

const shade=power=>Math.min(4,Math.max(0,Math.floor(power*3.5-.3)));

export function canvasArtist(canvas,data){
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  const threads=data.threads.map(sample);
  // Choose the same dust on every frame, retaining all large glints.
  const fraction=Math.min(1,3500/data.dots.length);
  const dots=data.dots.filter((p,i)=>p.seed>=.935 || (Math.imul(i,2654435761)>>>0)/4294967296<fraction);
  let colors,spots,halos;
  return function paint({w,h,dpr,scale,light,split,project}){
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    if(split>=.28)return;
    if(colors!==(light?day:night)){
      colors=light?day:night;
      spots=colors.map(row=>row.map(color=>sprite(color)));
      halos=colors.map(row=>sprite(row[2],true));
    }

    ctx.save();
    ctx.lineJoin=ctx.lineCap='round';
    const fade=1-smooth(.06,.28,split);
    const width=Math.max(.55,Math.min(1,scale*.034));
    // Share endpoints across short runs so illumination can change along
    // each fibre without stroking every individual segment.
    for(const line of threads){
      if(line.length<2)continue;
      ctx.lineWidth=width*(.83+.34*line[0].seed);
      let a=project(line[0]);
      for(let i=1;i<line.length;){
        ctx.beginPath();
        ctx.moveTo(a.x,a.y);
        const end=Math.min(i+5,line.length);
        let b;
        for(;i<end;i++){
          b=project(line[i]);
          ctx.lineTo(b.x,b.y);
        }
        const power=(a.power+b.power)*.5;
        const depth=.94+.014*(a.z+b.z);
        const opacity=fade*(a.opacity+b.opacity)*.5*depth*(.16+.23*power);
        if(opacity>.004){
          ctx.globalAlpha=Math.min(1,opacity);
          ctx.strokeStyle=colors[Math.round(line[i-1].section)][shade(power)];
          ctx.stroke();
        }
        a=b;
      }
    }

    if(split<.12){
      if(!light)ctx.globalCompositeOperation='lighter';
      const dust=1-smooth(0,.12,split);
      const glow=Math.max(.6,Math.min(1.5,scale/26));
      for(const p of dots){
        const {x,y,power,opacity,size}=project(p);
        const alpha=dust*opacity*(.56+.29*p.seed)*(.8+.22*power);
        if(alpha<.004||size<=0||x< -32||x>w+32||y< -32||y>h+32)continue;
        const band=Math.round(p.section);
        if(p.seed>.982){
          const d=(19+15*power)*glow;
          ctx.globalAlpha=Math.min(1,alpha*(light?.2:.34));
          ctx.drawImage(halos[band],x-d*.5,y-d*.5,d,d);
        }
        ctx.globalAlpha=Math.min(1,alpha);
        ctx.drawImage(spots[band][shade(power)],x-size*.5,y-size*.5,size,size);
      }
    }
    ctx.restore();
  };
}
