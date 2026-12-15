import * as T from './vendor/three.module.min.js';
import {bands,bandPoint} from './mark-paths.js';

const outlines=bands.map(([band],i)=>{
  const ks=band.map((_,k)=>k);
  return ks.map(k=>bandPoint(i,k,0)).concat(ks.reverse().map(k=>bandPoint(i,k,1)));
});
function inside(path,x,y){
  let hit=false;
  path.forEach(([a,b],k)=>{
    const [c,d]=path[(k+1)%path.length];
    if((b>y)!==(d>y) && x<(c-a)*(y-b)/(d-b)+a) hit=!hit;
  });
  return hit;
}

// A bevel and a fine dark gap separate the enamel cap from the aluminium base.
function hexagon(){
  const ring=[[0,-1.4],[.88,-1.4],[1,-1.33],[1,-.28],[.95,-.22],[.95,-.16],[1,-.14],[1,-.057],[.92,0],[0,0]];
  const faces=[],colors=[];
  const point=(side,[r,y])=>[r*Math.sin(side*Math.PI/3),y,r*Math.cos(side*Math.PI/3)];
  for(let i=0;i<6;i++) for(let j=1;j<ring.length;j++){
    const a=point(i,ring[j-1]),b=point(i+1,ring[j-1]);
    const c=point(i+1,ring[j]),d=point(i,ring[j]);
    faces.push(...a,...b,...c,...a,...c,...d);
    const k=[0,.12,.19,.54,.27,.12,1.15,.84,1.23,1][j];
    for(let n=0;n<6;n++)colors.push(k,k,k);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(faces,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  return geo;
}
export function makeHive(){
  const root=new T.Group(),tiles=[];
  const pitch=.781,spacing=Math.sqrt(3)*pitch/2;
  let seed=846;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let j=-15;j<=15;j++)for(let i=-16;i<=16;i++){
    const x=(i+.5*(j%2))*pitch,z=j*spacing;
    const r=Math.hypot(x,z);
    if(r>10.9||r>9.75&&rand()<(r-9.75)*.88)continue;
    const part=outlines.findIndex(p=>inside(p,x/.829,(.48-z)/.829));
    const logo=part>=0;
    const tone=new T.Color();
    if(logo)tone.setHSL(.445+.057*(j+10)/20,.98,.18+rand()*.094);
    else tone.set(0xddede9).lerp(new T.Color(0x84b9bf),rand()**3*.62);
    const y=logo?.93+rand()*.29:-.62+rand()*.23+.48*Math.max(0,r-8)*rand();
    tiles.push({x,y,z,logo,tone,phase:rand()*Math.PI*2});
  }
  const cells=new T.InstancedMesh(hexagon(),new T.MeshStandardMaterial({
    metalness:.16,roughness:.36,vertexColors:true
  }),tiles.length);
  cells.castShadow=cells.receiveShadow=true;root.add(cells);
  const transform=new T.Object3D(),color=new T.Color(),lime=new T.Color(0x36ffcb);
  const peak=v=>Math.exp(-v*v);
  function update(time,active,pulse){
    const from=tiles[active];
    tiles.forEach(({x,y,z,logo,tone,phase},i)=>{
      const wave=from && pulse>0 && pulse<1?
        peak((Math.hypot(x-from.x,z-from.z)-pulse*26)*.67)*Math.sin(Math.PI*Math.min(1,pulse*1.65+.08)):0;
      const sweep=peak(1.02*(x-.42*z-((time*4)%32-16)));
      const lift=wave*1.47+sweep*.32+.079*Math.cos(time*1.92+phase)+.15*Math.sin(.53*x+time*1.48+.38*z);
      transform.position.set(x,y+lift,z);
      transform.scale.set(.425,logo?2.16:1.04,.425);
      transform.updateMatrix();
      cells.setMatrixAt(i,transform.matrix);
      color.copy(tone).lerp(lime,.76*wave+(logo?.22:.045)*sweep);
      cells.setColorAt(i,color);
    });
    cells.instanceMatrix.needsUpdate=cells.instanceColor.needsUpdate=true;
  }
  update(0,-1,0);
  return {root,tiles,update};
}