import * as T from './vendor/three.module.min.js';
import {seeded} from './particle-type.js';
import {markSamples} from './mark-paths.js';
import {foldedBand} from './prism-glass.js';

// All optical models use the same units as the home mark. The book and links
// are drafted at 25 units per mark unit.
export function buildMark(add) {
  markSamples.forEach((sample,section) => add({
    section, mesh:foldedBand(section), steps:122, lines:69, count:4167,
    strand(u,v,k) {
      const z=k<42 ? 1.09 : -1+2*(k-42)/26;
      const h=k<42 ? .04+.92*k/41 : k%2 ? .026 : .975;
      return sample(u,h,z);
    },
    dust:(u,v,r)=>sample(u,v,r*2.22-1.11)
  }));
}

// A single, smoothly sampled path drives the surface, filaments and dust.
function sheet({point,steps,across}) {
  const mesh=new T.PlaneGeometry(1,1,steps,across);
  const pos=mesh.attributes.position;
  for(let j=0,k=0;j<=across;j++) for(let i=0;i<=steps;i++,k++) {
    const [x,y,z]=point(i/steps,j/across);
    pos.setXYZ(k,x/25,y/25,z/25);
  }
  mesh.computeVertexNormals();
  return mesh;
}

export function opticalModel(build) {
  const rand=seeded(721);
  const bodies=[], threads=[], dots=[];
  const surfaces=[];
  build(spec=>surfaces.push(spec));
  const total=surfaces.reduce((sum,s)=>sum+s.lines,0);
  for(const s of surfaces) {
    const {steps,section,lines,count,depth=0,opacity=1}=s;
    const geometry=s.mesh || sheet(s);
    bodies.push({geometry,section,opacity});
    const normals=geometry.attributes.normal;
    function sample(u,v,d) {
      const i=Math.round(v*s.across)*(steps+1)+Math.round(u*steps);
      const [x,y,z]=s.point(u,v);
      return [(x+normals.getX(i)*d)/25,(y+normals.getY(i)*d)/25,(z+normals.getZ(i)*d)/25];
    }
    function particle([x,y,z],u,v,seed,ribbon) {
      return {x,y,z,u,v,section,seed,ribbon,alpha:opacity};
    }
    for(let k=0;k<lines;k++) {
      const v=k/Math.max(1,lines-1), seed=rand();
      const path=[];
      for(let j=0;j<=steps;j++) {
        const u=j/steps;
        const p=s.strand ? s.strand(u,v,k) : sample(u,v,0);
        path.push(particle(p,u,s.mesh?(section+v)/3:v,seed,threads.length/total));
      }
      threads.push(path);
    }
    for(let j=0;j<count;j++) {
      const u=rand(),v=rand(),r=rand(),seed=rand();
      const p=s.dust ? s.dust(u,v,r) : sample(u,v,(2*r-1)*depth);
      if(j%8===0) {
        const spread=rand()**3*3.8;
        for(let i=0;i<3;i++) p[i]+=(rand()-.5)*spread;
      }
      const d=particle(p,u,s.mesh?(section+v)/3:v,seed,rand());
      dots.push(d);
    }
  }
  return {bodies,threads,dots};
}
