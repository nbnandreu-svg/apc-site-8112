import * as T from './vendor/three.module.min.js';
import { bands } from './mark-paths.js';

const pi=Math.PI, tau=2*pi;
const {sin,cos,abs}=Math;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const chalk=0xfafff7, pearl=0xddece8, chrome=0x9ab8bc, graphite=0x173844;
const glass=0x326577, mint=0x04bfaa, teal=0x05786f, cyan=0x50fce0;
const grass=0xa7cb78, fir=0x1c7763, gold=0xf5bd51, light=0xffdb82;

function group(parent,x=0,y=0,z=0,turn=0){
  const o=new T.Group();
  o.position.set(x,y,z); o.rotation.y=turn; parent.add(o);
  return o;
}

export function makeDairy(){
  const root=new T.Group(), tiles=[], shapes=new Map();
  let seed=217;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const enamel=new T.MeshPhongMaterial({vertexColors:true,specular:0x273432,shininess:35});
  const lit=new T.MeshBasicMaterial({vertexColors:true});
  const pane=new T.MeshPhongMaterial({vertexColors:true,specular:0xffffff,shininess:38,
    transparent:true,opacity:.4,depthWrite:false,side:T.DoubleSide});
  pane.forceSinglePass=true;
  const shade=new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false});

  // Pack static parts by tile and surface, retaining independent hinges for motion.
  function part(p,g,c,x,y,z,w=1,h=1,d=1,mat=enamel){
    const o=new T.Object3D();
    o.shape=g; o.tint=new T.Color(c); o.surface=mat;
    o.position.set(x,y,z); o.scale.set(w,h,d); p.add(o);
    return o;
  }
  function bake(p){
    p.updateWorldMatrix(true,true);
    const inverse=p.matrixWorld.clone().invert(),m=new T.Matrix4(),n=new T.Matrix3(),pt=v();
    const sets=new Map();
    p.traverse(o=>{
      if(!o.shape)return;
      if(!sets.has(o.surface))sets.set(o.surface,{pos:[],normal:[],color:[],ix:[]});
      const {pos,normal,color,ix}=sets.get(o.surface),g=o.shape;
      const a=g.attributes.position,b=g.attributes.normal,base=pos.length/3;
      m.multiplyMatrices(inverse,o.matrixWorld);
      n.getNormalMatrix(m);
      for(let j=0;j<a.count;j++){
        pt.fromBufferAttribute(a,j).applyMatrix4(m);
        if(o.surface===shade){
          const reach=Math.max(abs(pt.x),abs(pt.z)*cos(pi/6)+.5*abs(pt.x));
          if(reach>3.055){
            pt.x*=3.055/reach;
            pt.z*=3.055/reach;
          }
        }
        pos.push(pt.x,pt.y,pt.z);
        pt.fromBufferAttribute(b,j).applyNormalMatrix(n); normal.push(pt.x,pt.y,pt.z);
        color.push(o.tint.r,o.tint.g,o.tint.b);
        if(o.surface===shade)color.push(g.attributes.alpha.getX(j));
      }
      if(g.index)for(const k of g.index.array)ix.push(k+base);
      else for(let j=0;j<a.count;j++)ix.push(base+j);
    });
    p.clear();
    for(const [mat,s] of sets){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(s.pos,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(s.normal,3));
      g.setAttribute('color',new T.Float32BufferAttribute(s.color,mat===shade?4:3));
      g.setIndex(s.ix);
      const mesh=new T.Mesh(g,mat);
      mesh.castShadow=mesh.receiveShadow=mat===enamel;
      if(mat===shade)mesh.renderOrder=-2;
      p.add(mesh);
    }
    return p;
  }
  function geo(key,make){
    if(!shapes.has(key))shapes.set(key,make());
    return shapes.get(key);
  }
  const box=(p,c,x,y,z,w,h,d,m)=>part(p,geo('b',()=>new T.BoxGeometry()),c,x,y,z,w,h,d,m);
  const cyl=(p,c,x,y,z,r,h,k=1,sides=16,m)=>part(p,geo([k,sides].join(),()=>new T.CylinderGeometry(k,1,1,sides)),c,x,y,z,r,h,r,m);
  const ball=(p,c,x,y,z,w,h=w,d=w,m)=>part(p,geo('s',()=>new T.SphereGeometry(1,12,8)),c,x,y,z,w,h,d,m);
  function bar(p,c,a,b,r=.028,m){
    const start=v(...a),end=v(...b),mid=start.clone().lerp(end,.5),dir=end.sub(start);
    const rod=cyl(p,c,mid.x,mid.y,mid.z,r,dir.length(),1,7,m);
    rod.quaternion.setFromUnitVectors(v(0,1,0),dir.normalize());return rod;
  }
  function ring(p,c,x,y,z,r,w=.024,m){
    const g=geo('r'+[w,r],()=>new T.TorusGeometry(r,w,6,r>1?72:28));
    const o=part(p,g,c,x,y,z,1,1,1,m); o.rotation.x=-pi/2; return o;
  }
  function shadow(p,x,z,w,d,y=.012){
    const g=geo('shadow',()=>{
      const geom=new T.PlaneGeometry(2,2,8,8),a=geom.attributes.position,arr=[];
      for(let j=0;j<a.count;j++)arr.push(.52*Math.max(0,1-a.getX(j)**2-a.getY(j)**2)**2);
      geom.setAttribute('alpha',new T.Float32BufferAttribute(arr,1));return geom;
    });
    part(p,g,0x103538,x,y,z,w,d,1,shade).rotation.x=-pi/2;
  }
  function tree(p,x,z,h,c=fir,pine=false){
    const t=group(p,x,0,z,rand()*tau);
    shadow(t,0,0,h*.45,h*.41);
    cyl(t,0x594e39,0,h*.27,0,h*.036,h*.54,.64,7);
    if(pine){
      for(let j=0;j<3;j++)
        cyl(t,c,0,h*(.45+.16*j),0,h*(.245-.042*j),h*(.5-.033*j),.025,10);
    }else{
      const leaf=geo('leaf',()=>new T.IcosahedronGeometry(1,1));
      part(t,leaf,c,0,.65*h,0,.22*h,.39*h,.235*h);
      part(t,leaf,c,.14*h,.52*h,0,.18*h,.245*h,.17*h);
      part(t,leaf,c,-.115*h,.6*h,.11*h,.153*h,.25*h,.156*h);
    }
  }
  function rail(p,x,z,x1,z1,h=.58){
    const count=Math.ceil(Math.hypot(x1-x,z1-z)/.76);
    for(let i=0;i<=count;i++)box(p,chalk,x+(x1-x)*i/count,h/2,z+(z1-z)*i/count,.079,h,.079);
    for(const y of [.36*h,.83*h])bar(p,pearl,[x,y,z],[x1,y,z1],.035);
  }
  const land=[0xc4ded9,0xc0d9b3,0xc7d6ca,0x91bb80,0xa0cc95,0xc5c771,grass];
  const layers=[];
  for(let i=0;i<7;i++){
    const a=(i-1)*pi/3;
    const tile=group(root,i?-6.66*cos(a):0,0,i?-6.66*sin(a):0),p=group(tile);
    tiles.push(tile);layers.push(p);
    for(const [base,top,r,r1,c] of [
      [-1.65,-1.47,3.21,3.43,chrome],[-1.47,-1.18,3.43,3.43,graphite],
      [-1.18,-1.07,3.46,3.46,mint],[-1.07,-.92,3.49,3.65,pearl],
      [-.92,-.13,3.65,3.65,chalk],[-.13,-.04,3.65,3.57,pearl],[-.04,0,3.48,3.46,land[i]]
    ])cyl(p,c,0,(base+top)/2,0,r,top-base,r1/r,6);
    for(let j=0;j<6;j++){
      const side=group(p,0,0,0,(j+.5)*pi/3);
      box(side,chrome,0,-.55,3.154,1.22,.16,.026);
      box(side,teal,0,-.55,3.17,1.13,.098,.03);
      box(side,cyan,0,-.55,3.191,.75,.062,.015,lit);
    }
  }

  const core=layers[0];
  shadow(core,0,0,3.03,3.04);
  for(const [y,h,r,c] of [[.095,.19,2.54,chalk],[.27,.16,2.38,graphite],[.41,.12,2.3,chalk],
    [.525,.11,2.01,teal],[.59,.05,1.84,graphite],[.63,.045,1.53,glass]]){
    cyl(core,c,0,y,0,r,h,1,72);
  }
  ring(core,cyan,0,.288,0,2.38,.043,lit);
  ring(core,cyan,0,.606,0,1.71,.033,lit);
  for(let j=0;j<6;j++){
    const port=group(core,0,0,0,(j+.5)*pi/3);
    box(port,chrome,0,.036,2.78,.53,.072,.77);
    box(port,teal,0,.076,2.77,.315,.035,.775);
    box(port,cyan,0,.104,2.77,.1,.032,.765,lit);
    for(let k=0;k<6;k++){
      const tick=group(port,0,0,0,(k-2.5)*.09);
      box(tick,chrome,0,.48,2.145,.05,.025,.12);
    }
  }
  const mark=group(tiles[0],0,2.45,0);
  const front=new T.MeshBasicMaterial({vertexColors:true}),side=new T.MeshPhongMaterial({color:0x057665,shininess:28});
  for(const [i,[outer,inner]] of bands.entries()){
    const points=[...outer,...inner.slice().reverse()].map(([x,y])=>new T.Vector2((x-14.815)*.181,(8-y)*.181));
    const shape=new T.Shape(points);
    const g=new T.ExtrudeGeometry(shape,{depth:.38,bevelSize:.019,bevelThickness:.022,bevelSegments:2});
    const a=g.attributes.position,cols=[],start=new T.Color(0x0ec539),end=new T.Color(0x2df9fc);
    for(let j=0;j<a.count;j++){
      const x=a.getX(j)/.181+14.815,y=8-a.getY(j)/.181;
      const t=i===2?((x-14.71)*2.42+(y-9.55)*8.57)/79.3:((x-9.51)*9.52+(y-.28)*15.89)/343;
      cols.push(...start.clone().lerp(end,T.MathUtils.clamp(t,0,1)).toArray());
    }
    g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
    const strip=new T.Mesh(g,[front,side]);strip.castShadow=true;strip.position.z=-.19+i*.008;mark.add(strip);
  }
  const rotor=group(tiles[3],.38,3.61,-1.02,-.48);
  rotor.rotation.order='YXZ';
  const heads=[];
  // Dairy shed. Raised ridge vent, folded metal roof and sliding doors.
  const yard=layers[1],shed=group(yard,-.22,0,-.45,.42);
  shadow(shed,0,0,3.3,1.98);
  box(shed,pearl,0,.68,0,4.52,1.36,2.1);
  box(shed,graphite,0,.92,0,4.56,.64,2.14);
  for(const s of [-1,1]){
    for(let i=0;i<9;i++){
      const x=-2.04+.51*i;
      box(shed,i%3?glass:light,x,.92,s*1.077,.41,.42,.034);
      box(shed,chalk,x-.245,.82,s*1.1,.068,1.64,.077);
    }
    const slope=group(shed,0,1.76,s*.62);
    slope.rotation.x=.533*s;
    box(slope,0x048c84,0,0,0,4.97,.145,1.47);
    for(let i=0;i<=16;i++)box(slope,0x52c5b2,-2.43+i*.304,.087,0,.03,.046,1.455);
    for(const k of [-1,1])box(slope,chalk,k*2.466,.007,0,.087,.164,1.48);
    const end=group(shed,s*2.27,0,0,s*pi/2);
    const face=new T.Shape([new T.Vector2(-1.07,1.35),new T.Vector2(1.07,1.35),new T.Vector2(0,2.04)]);
    part(end,new T.ExtrudeGeometry(face,{depth:.045,bevelEnabled:false}),pearl,0,0,-.027);
    box(end,graphite,0,.64,.04,1.4,1.28,.074);
    for(const k of [-1,1]){
      const door=group(end,.54*k,0,.096);
      box(door,teal,0,.61,0,.71,1.22,.076);
      for(const d of [-1,1])bar(door,chalk,[-.32*d,.048,.056],[.32*d,1.167,.056],.034);
    }
    box(end,chrome,0,1.31,.11,2,.079,.12);
    box(end,light,0,1.607,.026,.55,.189,.067,lit);
  }
  box(shed,graphite,0,2.15,0,3.4,.29,.45);
  box(shed,chalk,0,2.32,0,3.62,.105,.69);
  for(let i=-5;i<=5;i++)box(shed,chrome,i*.294,2.16,0,.048,.21,.484);
  tree(yard,-2.39,1.4,1.87); tree(yard,-1.85,1.86,1.25,0x75af57);
  rail(yard,-.98,2.43,1.85,.846);
  for(let i=0;i<3;i++)box(yard,0xb7c9bd,1.42+.41*i,.033,-.74+.26*i,.27,.055,.7).rotation.y=-.52;

  // Feed storage with roof caps, ladders and an elevated conveyor.
  const grain=layers[2];
  function silo(x,z,r,h){
    const t=group(grain,x,0,z,.33);
    shadow(t,0,0,r*1.5,r*1.5);
    cyl(t,chrome,0,.12,0,r*1.07,.24,1,32);
    cyl(t,pearl,0,h/2+.1,0,r,h-.2,1,36);
    for(let j=.36;j<h;j+=.36)cyl(t,chrome,0,j,0,r+.017,.032,1,36);
    cyl(t,teal,0,h-.23,0,r+.03,.29,1,36);
    cyl(t,mint,0,h+.228,0,r+.105,.495,.16,36);
    cyl(t,graphite,0,h+.53,0,r*.18,.152,1,16);
    for(const d of [-1,1])bar(t,graphite,[d*.115,.08,r+.068],[d*.115,h+.144,r+.068],.022);
    for(let j=.26;j<h+.12;j+=.217)box(t,chrome,0,j,r+.069,.26,.033,.052);
    for(let j=0;j<12;j++){
      const a=group(t,0,h,0,tau*j/12);
      bar(a,teal,[0,0,r+.11],[0,.49,.14],.016);
    }
  }
  silo(-1.17,-.55,1.03,3.44);silo(.97,-.76,.94,4.15);silo(.63,1.18,.82,2.49);
  bar(grain,chrome,[-1.17,4.11,-.55],[.97,4.82,-.76],.1);
  bar(grain,graphite,[.97,4.82,-.76],[.63,3.15,1.18],.078);
  tree(grain,2.35,.8,1.99,fir,true);tree(grain,2.21,1.49,1.29,0x58ab75,true);
  tree(grain,-1.75,1.54,1.26,0x79b95c);

  const energy=layers[3],mast=group(energy,.55,0,-1.34,-.48);
  shadow(mast,0,0,.8,.82);
  cyl(mast,chrome,0,.16,0,.455,.32,.71,24);
  cyl(mast,chalk,0,1.88,0,.219,3.44,.55,18);
  box(mast,pearl,0,3.6,-.087,.398,.333,.795);
  ball(rotor,mint,0,0,0,.183,.183,.23);
  for(let j=0;j<3;j++){
    const blade=group(rotor); blade.rotation.z=j*tau/3;
    const profile=new T.Shape([[-.058,.09],[-.145,.48],[-.032,1.76],[.026,1.76],[.077,.42],[.052,.09]].map(q=>new T.Vector2(...q)));
    part(blade,new T.ExtrudeGeometry(profile,{depth:.058,bevelEnabled:false}),chalk,0,0,-.029);
    box(blade,mint,-.011,1.526,0,.088,.134,.069);
  }
  bake(rotor);
  const panels=group(energy,-.13,0,.66,.2);
  for(let i=-1;i<=1;i++)for(let j=0;j<=1;j++){
    const rack=group(panels,i*1.43,0,j*1.22-.38);
    shadow(rack,0,0,1.03,.86);
    box(rack,chrome,0,.295,0,.17,.59,.22);
    const pv=group(rack,0,.594,0);pv.rotation.x=.47;
    box(pv,pearl,0,0,0,1.396,.09,1.08);
    for(let a=-2;a<=2;a++)for(let b=-1;b<=1;b++)
      box(pv,(a+b+i)%3?0x20496a:0x266284,a*.267,.055,b*.336,.249,.023,.31);
  }
  tree(energy,-2.19,-1.16,1.79,fir,true);tree(energy,-1.51,-1.84,2.13,0x43a479,true);
  tree(energy,2.1,-1.42,1.72,fir,true);

  // Twin glasshouses, hydroponic beds visible through the glazing.
  const nursery=layers[4],houses=group(nursery,.18,0,-.12,-.45);
  for(const x of [-1,1]){
    const h=group(houses,x,0,0);
    shadow(h,0,0,1.3,2.65);
    box(h,pearl,0,.104,0,1.76,.208,4.05);
    for(let k=-1;k<=1;k++){
      box(h,0x876b42,k*.53,.23,0,.45,.18,3.69);
      for(let j=0;j<10;j++)ball(h,j%2?0x68b638:0x1e9250,k*.53,.421,j*.365-1.67,.235,.213,.222);
    }
    for(const d of [-1,1]){
      box(h,0x5de6de,d*.86,.699,0,.03,1.2,4.05,pane);
      const roof=group(h,d*.432,1.52,0);roof.rotation.z=-d*.56;
      box(roof,0x69dfe3,0,0,0,1.012,.03,4.02,pane);
      for(let j=-4;j<=4;j++){
        box(roof,chalk,0,0,j*.5,1.057,.069,.061);
        box(h,chalk,d*.86,.684,j*.5,.073,1.22,.062);
      }
      box(h,teal,d*.86,1.24,0,.082,.08,4.15);
      box(h,0x66e8e3,0,.73,d*2,1.67,1,.022,pane);
      box(h,teal,0,.71,d*2.03,.57,1.09,.044);
      box(h,glass,0,.81,d*2.06,.43,.69,.031);
    }
    box(h,chalk,0,1.794,0,.105,.098,4.13);
  }
  tree(nursery,2.57,.96,1.8);tree(nursery,2.25,1.67,1.34,0x7ab846);
  tree(nursery,-2.38,-1.1,1.29,0x359666);
  const field=layers[5],rows=group(field,0,0,0,-pi/3);
  for(let i=-8;i<=8;i++){
    const x=i*.32,depth=6.43-1.155*abs(x),cut=i>1;
    box(rows,cut?0xc69746:0x84973e,x,.023,0,.307,.045,depth);
    if(cut){
      box(rows,0xecbb57,x,.068,0,.23,.093,depth-.08);
    }else{
      box(rows,i%2?0xa9bb3a:0xb8c739,x,.163,0,.285,.312,depth-.14);
      for(let j=.18;j<depth-.12;j+=.182){
        const y=.32+rand()*.082;
        cyl(rows,rand()>.5?0xffde63:0xe9b631,x+rand()*.093-.046,y,j-depth/2,.132,.308,.32,5).rotation.z=.26;
      }
    }
  }
  function hay(p,x,z,a){
    const roll=group(p,x,0,z,a);
    shadow(roll,0,0,.75,.72,.127);
    cyl(roll,gold,0,.584,0,.444,.84,1,24).rotation.x=pi/2;
    for(const s of [-1,1]){
      ring(roll,0xfde19b,0,.584,.25*s,.446,.024).rotation.x=0;
      for(const r of [.119,.254,.377])ring(roll,0xcd8c33,0,.584,.421*s,r,.017).rotation.x=0;
    }
  }
  hay(rows,1.31,-1.34,.53);hay(rows,1.33,-.12,.47);hay(rows,2.25,.84,.83);
  for(const [x,z,h] of [[-2.44,-.89,2.57],[-2.2,-1.62,1.8],[-1.59,-1.98,2.07],[-.99,-2.36,1.53],[-2.63,-.17,1.46]]){
    tree(rows,x,z,h,rand()>.5?0x277f58:0x185f51,true);
  }

  const meadow=layers[6];
  for(let j=0;j<130;j++){
    const x=rand()*5.6-2.8,z=(rand()-.5)*(6.41-1.155*abs(x));
    cyl(meadow,rand()>.5?0x7cb455:0xc2dc6d,x,.046,z,.052,.095+rand()*.06,.035,4).rotation.z=.36;
  }
  tree(meadow,-2.44,-.76,2.41);tree(meadow,-1.93,-1.59,2.09,0x68ae55);
  tree(meadow,-1.35,-1.95,1.61,0x48a06c);
  rail(meadow,-1.1,-2.33,0,-2.99);rail(meadow,0,-2.99,2.62,-1.48);
  rail(meadow,2.62,-1.48,2.62,1.43);rail(meadow,-2.6,.02,-2.6,1.46);
  rail(meadow,-2.6,1.46,-.42,2.72,.46);
  const black=0x172427,pink=0xf2ab90;
  function cow(x,z,turn,size){
    const b=group(meadow,x,0,z,turn),head=group(tiles[6],x,0,z,turn);
    b.scale.setScalar(size);head.scale.setScalar(size);
    const neck=group(head,.48,.742,0);
    shadow(b,.09,.04,1.27,.59);
    ball(b,chalk,0,.645,0,.682,.383,.343);
    ball(b,black,-.389,.706,0,.321,.333,.339);
    ball(b,black,.23,.751,.027,.207,.304,.317);
    ball(b,black,.027,.834,.185,.217,.202,.123);
    ball(b,pink,-.246,.366,0,.215,.146,.175);
    for(const s of [-1,1]){
      for(const d of [-1,1]){
        const u=.42*s+.055*d;
        cyl(b,chalk,u,.27,.189*d,.066,.451,1.48,8);
        cyl(b,black,u,.064,.189*d,.083,.128,.85,8);
      }
      ball(neck,black,.302,.173,.206*s,.097,.054,.135).rotation.x=-s*.49;
      ball(neck,light,.336,.114,.281*s,.038,.057,.024,lit);
      ball(neck,graphite,.478,.094,.145*s,.038);
      ball(neck,black,.674,-.123,.081*s,.022);
    }
    ball(neck,chalk,.108,.042,0,.323,.269,.23);
    ball(neck,black,.334,.059,0,.221,.231,.193);
    ball(neck,chalk,.478,.072,0,.107,.194,.073);
    ball(neck,pink,.551,-.148,0,.151,.117,.161);
    bar(b,chalk,[-.627,.816,0],[-.784,.335,.092],.031);
    ball(b,black,-.785,.274,.092,.048,.103,.057);
    bake(neck);heads.push(neck);
  }
  cow(-.77,-.513,-.2,1.07);cow(1.13,-1.39,3.8,.82);
  cow(-1.28,1.048,-.372,.78);cow(1.12,.637,3.57,1.05);cow(.286,1.934,.21,.65);

  layers.forEach(bake);
  shapes.clear();
  // Keep the signal independent of the raycast targets and the map samples.
  function effect(parent,o,order){
    o.material.userData.pulse=true;
    o.material.transparent=true;
    o.material.opacity=0;
    o.material.depthWrite=false;
    o.material.depthTest=false;
    o.material.toneMapped=false;
    o.renderOrder=order;
    o.raycast=()=>{};
    o.visible=false;
    parent.add(o);
    return o;
  }
  const outline=new T.RingGeometry(.957,1,6,1,pi/6);
  const waves=tiles.map(tile=>{
    const mesh=effect(tile,new T.Mesh(outline,new T.MeshBasicMaterial({
      color:0xffcb50,side:T.DoubleSide})),6);
    mesh.rotation.x=-pi/2; mesh.position.y=.078;return mesh;
  });
  const stream=effect(tiles[0],new T.InstancedMesh(new T.SphereGeometry(1,9,7),
    new T.MeshBasicMaterial(),44),8);
  stream.frustumCulled=false;
  const haloPixels=new Uint8Array(64*64*4);
  for(let i=0;i<64*64;i++){
    const r=Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/32;
    const alpha=Math.max(0,1-r);
    haloPixels.set([255,255,255,255*Math.min(1,alpha*alpha*(1+alpha))],4*i);
  }
  const glowMap=new T.DataTexture(haloPixels,64,64);
  glowMap.magFilter=T.LinearFilter;glowMap.needsUpdate=true;
  const flare=effect(tiles[0],new T.Sprite(new T.SpriteMaterial({map:glowMap,color:0xffb120})),7);
  const spark=effect(tiles[0],new T.Sprite(new T.SpriteMaterial({map:glowMap,color:0xfffee0})),9);
  const arrival=effect(tiles[0],new T.Mesh(new T.RingGeometry(.975,1,72),
    new T.MeshBasicMaterial({color:0xffdf85,side:T.DoubleSide})),7);
  const stamp=new T.Matrix4(),point=v(),source=v(),dest=v(),arch=v();
  const tint=new T.Color(),amber=new T.Color(0xff9a0b);
  const white=new T.Color(0xffffd6);
  const originHeight=[.78,1.99,2.4,1.28,1.65,.78,1.02];
  const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);
  function signal(index,t,opacity){
    const enabled=tiles[index] && t>0 && t<1 && opacity>0;
    for(let i=0;i<waves.length;i++){
      const wave=waves[i];
      wave.visible=!!enabled && index===i;
      if(wave.visible){
        wave.scale.setScalar(3.21+.46*ease(0,.62,t));
        wave.material.opacity=opacity*.92*ease(0,.09,t)*(1-ease(.48,.85,t));
      }
    }
    stream.visible=flare.visible=spark.visible=arrival.visible=false;
    if(!enabled)return;
    source.copy(tiles[index].position).sub(tiles[0].position);
    source.y+=originHeight[index];
    dest.copy(mark.position);dest.z+=.24;
    arch.lerpVectors(source,dest,.5);
    arch.y+=index===0?.45:2.3;
    arch.z+=.58;
    const travel=ease(.035,.65,t),burst=ease(.57,.69,t)*(1-ease(.69,.94,t));
    const visible=opacity*ease(0,.065,t)*(1-ease(.67,.89,t));
    function along(u){
      point.copy(source).multiplyScalar((1-u)*(1-u));
      point.addScaledVector(arch,2*u*(1-u)).addScaledVector(dest,u*u);
    }
    const extent=index===0?.63:.36;
    let count=0;
    for(let i=43;i>=0;i--){
      const f=i/44,u=travel-f*extent*(1-ease(.58,.8,t));
      if(u<0)continue;
      along(u);
      const radius=.145*(1-f)**.66;
      stamp.makeScale(radius,radius,radius).setPosition(point);
      stream.setMatrixAt(count,stamp);
      stream.setColorAt(count,tint.copy(amber).lerp(white,Math.max(0,1-f*4)));
      count++;
    }
    stream.count=count;stream.visible=visible>0;
    stream.material.opacity=visible;
    stream.instanceMatrix.needsUpdate=true;
    stream.instanceColor.needsUpdate=true;
    flare.position.copy(point);spark.position.copy(point);
    flare.visible=spark.visible=visible>0||burst>0;
    flare.scale.setScalar(1.7+2.14*burst);spark.scale.setScalar(.52+.77*burst);
    flare.material.opacity=.84*Math.max(visible,opacity*burst);
    spark.material.opacity=Math.max(visible,opacity*burst);
    if(t>.62){
      const age=(t-.62)/.38;
      arrival.visible=true;arrival.position.copy(dest);
      arrival.scale.setScalar(.22+2.46*(1-(1-age)**2));
      arrival.quaternion.copy(root.quaternion).invert();
      arrival.material.opacity=opacity*.92*ease(0,.16,age)*(1-ease(.17,1,age));
    }
  }
  function update(time,activeIndex=-1,pulse=0,opacity=1){
    rotor.rotation.z=-time*.57;
    const amplitude=sin(Math.PI*pulse);
    mark.rotation.order='YXZ';
    mark.rotation.set(-.42+.035*cos(time*.75),-.24+.105*sin(.84*time),0);
    mark.position.y=2.38+.104*sin(time*1.48)+(activeIndex===0?.34*amplitude:0);
    heads.forEach((head,i)=>{
      head.rotation.z=-.48+.515*sin(time*(.78+i*.06)+i*2.19);
      head.rotation.y=.17*sin(time*.95+i*2.71);
    });
    signal(activeIndex,pulse,opacity);
  }
  update(0,-1,0);
  return {root,tiles,update};
}

