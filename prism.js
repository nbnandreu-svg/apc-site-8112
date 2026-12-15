import * as T from './vendor/three.module.min.js';
import {makeModels} from './models.js';
import atlasDots from './targets.js';

import {bands,bandPoint,markSamples} from './mark-paths.js';
const shared=`
uniform vec2 viewport,center,ang,mouse;
uniform vec4 atlas;
uniform float time,scale,phase,scroll,light,dpr,energy;
varying float section;
mat3 orient(){
 float ax=ang.x,ay=ang.y;
 float c=cos(ax),s=sin(ax),b=cos(ay),d=sin(ay);
 return mat3(c,d*s,-b*s, 0.,b,d, s,-d*c,b*c);
}
vec2 project(vec3 p) {
 return center + vec2(1.,-1.)*p.xy*scale*36./(36.-p.z);
}
vec4 clipPosition(vec2 p,float depth){
 return vec4((p/viewport*2.-1.)*vec2(1.,-1.),-depth*.018,1.);
}
vec3 shift(vec3 p,float piece) {
 float offset=sin(time*.81+piece*2.094)*.23;
 p.z+=offset + (piece-1.)*.22;
 p.y+=offset*.48;
 p.xy+=vec2(piece==0.?0.:piece==1.?-.7:.7,piece==0.?1.:-.5)*sin(phase*3.14159)*3.;
 return p;
}
`;
const crystalVS=shared+`
uniform float piece;
varying vec3 N,P,S;
void main(){
 section=piece;
 vec3 p=position;
 S=p;
 p=shift(p,piece);
 P=orient()*p;
 N=orient()*normal;
 gl_Position=clipPosition(project(P),P.z);
}`;
const crystalFS=`
uniform float time,light,phase,scroll,energy;
varying vec3 N,P,S;
varying float section;
float beam(float x,float w){return exp(-abs(x)*w);}
void main(){
 vec3 n=normalize(N), eye=normalize(vec3(0.,0.,36.)-P);
 vec3 r=reflect(-eye,n);
 float fres=pow(1.-abs(dot(n,eye)),2.);
 float z=clamp(.5+S.z*.4,0.,1.);
 float b=.55*P.x+.31*P.y+time*.65;
 float env=.45+.35*sin(b)+.19*sin(2.2*b+section);
 float soft=beam(r.x-.57*r.y-.07*P.x+.33*sin(.78*time),5.);
 float edge=beam(r.x-.37*r.y-.05*P.x+.25*sin(.74*time),38.);
 float rim=beam(abs(S.z)-1.0,12.);
 float strip=beam(mod((P.x+P.y*.55)*.045-time*.095+.5,1.)-.5,26.);
 float sides=smoothstep(.35,.91,abs(normalize(N).z));
 vec3 tint=mix(vec3(.045,.76,.63),vec3(.11,.64,.85),section*.42);
 if(section<.5)tint=vec3(.068,.84,.59);
 vec3 core=mix(vec3(.008,.08,.105),vec3(.018,.28,.28),env);
 vec3 dark=core+tint*(.16*z+.24*env+.35*fres+.23*rim+.26*strip);
 dark+=vec3(.74,1.,.98)*(.57*soft+.7*edge+.41*fres)*(.26+.74*env);
 vec3 white=mix(vec3(.006,.12,.19),tint,.115+.48*env);
 white+=vec3(.56,.81,.76)*(.55*soft+.88*edge+.29*fres+.23*strip+.13*rim);
 vec3 color=mix(dark,white,light);
 float opacity=(1.-smoothstep(.0,.47,phase))*(1.-smoothstep(.075,.4,scroll));
 gl_FragColor=vec4(color,(.89-.24*sides+.07*light)*opacity);
}`;
// Three linked lengths of optical fibre. The material and the free strands
// use the same moving frame so they separate without a jump.
const braid=`
const float TAU=6.28318530718;
vec3 braidPoint(float a,float b,float radius,out vec3 n){
 float t=a*TAU;
 float z=3.12+.32*sin(time*.78);
 vec3 c=vec3(3.12*(sin(t)+2.*sin(2.*t)),3.12*(-cos(t)+2.*cos(2.*t))-.75,-z*sin(3.*t));
 vec3 tangent=normalize(vec3(3.12*(cos(t)+4.*cos(2.*t)),3.12*(sin(t)-4.*sin(2.*t)),-3.*z*cos(3.*t)));
 vec3 u=normalize(vec3(tangent.y,-tangent.x,0.));
 vec3 v=cross(tangent,u);
 float angle=b*TAU+2.*t+.28*time+.36*cos(3.*t-.45*time);
 n=cos(angle)*u+sin(angle)*v;
 return c+radius*n;
}
`;
const opticVS=shared+braid+`
varying vec3 N,P;
varying vec2 path;
void main(){
 path=uv;
 vec3 n;
 vec3 p=braidPoint(uv.x,uv.y,1.51,n);
 P=orient()*p;
 N=orient()*n;
 gl_Position=clipPosition(project(P),P.z);
}`;
const opticFS=`
uniform float phase,scroll,time,light;
varying vec3 N,P;
varying vec2 path;
void main(){
 vec3 n=normalize(N), eye=normalize(vec3(0.,0.,36.)-P);
 vec3 r=reflect(-eye,n);
 float edge=pow(1.-clamp(abs(dot(n,eye)),0.,1.),2.);
 float glow=.5+.5*dot(n,normalize(vec3(-.6,.8,.24)));
 float band=pow(.5+.5*cos(6.2831853*(path.y*16.+.06*sin(path.x*18.85))),5.);
 float beam=exp(-abs(r.x+.28*r.y+.31*r.z-.2*sin(time*.6+P.x*.42))*8.);
 float flare=pow(.5+.5*cos(18.84956*path.x-time*1.35+sin(6.28318*path.y)*.45),12.);
 float layer=.55+.45*cos(path.x*6.2831853+.3);
 float lit=glow*.76+.24*layer;
 vec3 body=mix(vec3(.005,.08,.113),vec3(.023,.53,.45),lit*lit);
 body+=vec3(.04,.44,.49)*(.42*flare+edge+.35*band);
 body+=vec3(.62,1.,.92)*(.42*beam+.15*glow*band);
 body*=.65+.35*smoothstep(-3.,3.,P.z);
 float opacity=smoothstep(.77,1.,phase)*(1.-smoothstep(.0,.24,scroll));
 if(opacity<.001)discard;
 gl_FragColor=vec4(body,opacity);
}`;
const threadVS=shared+braid+`
attribute vec4 flow;
attribute vec3 surface;
uniform vec4 modelData;
uniform float modelAlpha;
attribute vec2 aim;
attribute float seed;
uniform float mode;
varying float power,fade,arrival;
varying float facing;
void main(){
 section=flow.w;
 float u=flow.x,v=flow.y;
 float phaseLag=smoothstep(.025+.16*v,.81+.185*v,phase);
 vec3 p=shift(position,section);
 vec3 n;
 // Top loop to the cap, left and right loops to their matching folds.
 float a=(section<.5?1.+u:section<1.5?3.-u:1.-u)/3.;
 float b=v*3.-section;
 float sweep=.5+.5*sin(a*37.6991-1.6*time+b*6.283);
 float loosen=pow(seed,5.)*(mode<.5?.6:2.9);
 float radius=1.57+.14*sweep+loosen*(.66+.34*sin(b*6.283+time));
 vec3 fibre=braidPoint(a,b,radius,n);
 p=mix(p,fibre,phaseLag);
 p.y+=sin(phaseLag*3.14159)*sin(v*11.+time+u*5.)*.98;
 vec3 w=orient()*p;
 vec2 screen=project(w);
 if(modelData.w>.5){
   float cp=cos(modelData.x),sp=sin(modelData.x);
   float cy=cos(modelData.y),sy=sin(modelData.y);
   vec2 xy=vec2(surface.x*cy+surface.z*sy,
       surface.y*cp-(surface.z*cy-surface.x*sy)*sp-modelData.z);
   vec2 from=project(orient()*shift(position,section));
   screen=mix(from,center+xy*scale*vec2(1.,-1.),phaseLag);
   screen+=vec2(sin(seed*20.+u),cos(8.*u+time))*scale*2.7*sin(phaseLag*3.14159);
 }
 float touch=exp(-length((mouse-screen)/scale)*.49)*energy;
 facing=dot(orient()*n,normalize(vec3(0.,0.,36.)-w));
 screen+=phaseLag*normalize(screen-mouse+vec2(.1))*scale*.6*touch;
 float s=scroll;
 float t=smoothstep(.04+seed*.26,.68+.31*seed,s);
 vec2 destination=atlas.xy+aim*atlas.zw;
 vec2 flight=mix(screen,destination,t);
 flight.x+=sin(3.14159*t)*(cos(8.*v+seed*3.)*scale*4.+viewport.x*.078);
 flight.y+=sin(3.14159*t)*scale*(sin(3.*seed+v*5.)*4.-3.);
 float wave=fract(mix(u-time*.114+section*.19+v*.085,3.*a-time*.24+b*.055,phaseLag));
 float streak=exp(-24.*abs(wave-.55));
 float peak=pow(.5+.5*cos(u*18.+v*10.-time*1.6),7.);
 power=.47+streak*1.17+.25*peak+.18*sin(u*13.+v*7.+time)+touch*1.4;
 power=mix(power,.38+.38*facing+.17*sweep+1.15*streak+touch*.83,phaseLag);
 if(mode<.5){
   fade=(.14+.24*power)*(.61+phaseLag*.42)*(1.-smoothstep(.07,.33,s));
   fade*=mix(1.,.95+power*.69,phaseLag);
   gl_Position=clipPosition(screen,w.z);
 }else{
   float mainDot=step(.5,mode)*(1.-step(1.5,mode));
   float spark=step(.935,seed);
   float size=(.62+1.51*seed*seed+1.17*spark+1.68*streak+touch*3.)*clamp(scale/26.,.6,1.5);
   size=mix(size,atlas.z*3.9,t);
   gl_PointSize=dpr*max(1.,size);
   fade=(.42+.41*seed)*(.74+power*.22);
   fade*=mix(1.-smoothstep(.08,.47,s),1.-smoothstep(.79,1.,s),mainDot);
   if(mode>1.5)flight=screen;
   if(mode>2.5){
     gl_PointSize=dpr*(16.+26.*seed+22.*streak)*clamp(scale/26.,.6,1.5);
     fade*=.37;
   }
   gl_Position=clipPosition(flight,w.z);
 }
 if(modelData.w>.5){
   if(mode<.5)fade*=1.-smoothstep(.0,.32,phase);
   else fade*=1.-modelAlpha;
 }
 arrival=t;
}`;
const threadFS=`
uniform float mode,phase,light;
varying float power,fade,section,arrival,facing;
void main(){
 float a=fade;
 if(mode<.5 && phase>.5)a*=.86;
 if(mode>.5){
   float d=length(gl_PointCoord-.5)*2.;
   if(d>1.)discard;
   a*=mode>2.5?pow(1.-d,3.):1.-smoothstep(.51,1.,d);
 }
 vec3 color=mix(vec3(.08,.99,.78),vec3(.22,.77,1.),section*.47);
 float k=clamp(power,0.,1.);
 color=mix(color,vec3(.89,1.,.99),clamp(power-.43,0.,1.));
 if(phase>.02)color=mix(color,vec3(.75,1.,.56),phase*.5*k);
 vec3 day=mix(vec3(.012,.19,.23),vec3(.94,1.,.98),smoothstep(.45,.94,power));
 day=mix(day,vec3(.01,.39,.33)+vec3(.01,.18,.1)*k,max(phase,arrival));
 color=mix(color,day,light);
 vec3 threads=mix(vec3(.00,.37,.45),vec3(.05,.94,.75),smoothstep(.1,.78,power));
 threads=mix(threads,vec3(.88,1.,.98),smoothstep(.7,1.26,power));
 if(mode>.5){
   threads=mix(threads,vec3(.98,1.,.96),.25);
   if(light>.5 && mode>2.5)threads=vec3(.01,.76,.62);
 }
 color=mix(color,threads,smoothstep(.35,1.,phase)*(1.-smoothstep(.01,.39,arrival)));
 gl_FragColor=vec4(color,a);
}`;

export function sculpture(renderer) {
 const scene=new T.Scene(),camera=new T.Camera();
 const U={
  modelData:{value:new T.Vector4()},modelAlpha:{value:0},
  viewport:{value:new T.Vector2()},center:{value:new T.Vector2()},ang:{value:new T.Vector2()},
  mouse:{value:new T.Vector2(-999,-999)},atlas:{value:new T.Vector4()},energy:{value:0},
  time:{value:0},phase:{value:0},scale:{value:1},light:{value:0},scroll:{value:0},dpr:{value:1}
 };
 let r=721;
 const rand=()=>((r=Math.imul(1664525,r)+1013904223>>>0)/4294967296);
 const lerp=T.MathUtils.lerp;
 const arr=()=>({pos:[],flow:[],seeds:[],aim:[]});
 const strands=arr(),dots=arr(),glints=arr(),fine=arr();
 function add(data,p,u,v,z,i,seed,x=0,y=0){
   data.pos.push(...p);data.flow.push(u,v,z,i);data.seeds.push(seed);data.aim.push(x,y);
 }
 bands.forEach(([outer,inner],i)=>{
    const between=(k,v)=>bandPoint(i,k,v);
    const coords=outer.map((_,k)=>between(k,.07)).concat(inner.map((_,k)=>between(k,.93)).reverse());
    const outline=new T.Shape(coords.map(pt=>new T.Vector2(...pt)));
    const shape=new T.ExtrudeGeometry(outline,{steps:1,depth:1.9,bevelEnabled:true,bevelThickness:.112,bevelSize:.108,bevelSegments:6});
    shape.translate(0,0,-.95);
    const mat=new T.ShaderMaterial({uniforms:{...U,piece:{value:i}},vertexShader:crystalVS,
      fragmentShader:crystalFS,transparent:true,depthWrite:false,side:T.DoubleSide});
    const piece=new T.Mesh(shape,mat);piece.frustumCulled=false;piece.renderOrder=i;scene.add(piece);
    const sample=markSamples[i];
    for(let k=0;k<69;k++){
      const v=k/68,z=k<42?1.09:lerp(-1,1,(k-42)/26);
      const h=k<42?lerp(.04,.96,k/41):k%2?.026:.975;
      const seed=rand();
      for(let j=0;j<122;j++){
        for(let l=j;l<=j+1;l++){
          const u=l/122;
          add(strands,sample(u,h,z),u,(i+v)/3,z,i,seed);
        }
      }
    }
 });
 const targets=Array.from({length:atlasDots.length/2},(_,i)=>i);
 for(let i=targets.length-1;i>0;i--){
   const j=Math.floor(rand()*(i+1));[targets[i],targets[j]]=[targets[j],targets[i]];
 }
 for(let j=0;j<12500;j++){
   const i=j%3,u=rand(),v=rand(),z=rand()*2.22-1.11,seed=rand(),target=targets[j];
   let p=markSamples[i](u,v,z);
   if(j%8===0){
     const dist=rand()**3*3.8;
     p=p.map(n=>n+(rand()-.5)*dist);
   }
   const data=j<targets.length?dots:fine;
   add(data,p,u,(i+v)/3,z,i,seed,atlasDots[target*2],atlasDots[target*2+1]);
   if(seed>.982)add(glints,p,u,(i+v)/3,z,i,rand());
 }
 const glass=new T.ShaderMaterial({uniforms:U,vertexShader:opticVS,fragmentShader:opticFS,
    transparent:true,depthWrite:true,side:T.DoubleSide});
 // Plane UVs wrap around the closed spline and its circular cross-section.
 const cable=new T.Mesh(new T.PlaneGeometry(1,1,360,48),glass);
 cable.frustumCulled=false;cable.renderOrder=3;scene.add(cable);
 const mats=[],buffers=[];
 const models=makeModels(renderer);
 let current;
 [strands,dots,fine,glints].forEach((a,i)=>{
   const geo=new T.BufferGeometry();
   for(const [key,value,len] of [['position',a.pos,3],['flow',a.flow,4],['aim',a.aim,2],['seed',a.seeds,1]])
     geo.setAttribute(key,new T.Float32BufferAttribute(value,len));
   const mat=new T.ShaderMaterial({uniforms:{...U,mode:{value:i}},vertexShader:threadVS,fragmentShader:threadFS,
      transparent:true,depthWrite:false,depthTest:true});
   mats.push(mat);
   geo.setAttribute('surface',new T.BufferAttribute(new Float32Array(a.pos.length),3));
   buffers.push(geo.attributes.surface);
   const item=i?new T.Points(geo,mat):new T.LineSegments(geo,mat);
   item.frustumCulled=false;item.renderOrder=i+4;scene.add(item);
 });

 return function render(frame){
   const {width,height,centerX,centerY,scale,time,spin,tilt,phase,scroll,light,atlas,mouseX,mouseY,energy,kind}=frame;
   renderer.clear();
   const solid=kind!=='threads' && phase>0;
   if(solid){
     const m=models(frame);
     if(m.opacity===1)return;
     if(current!==kind){
       let j=0;
       for(const attribute of buffers.slice(1)){
         attribute.array.set(m.points.subarray(j,j+attribute.array.length));
         j+=attribute.array.length;
         attribute.needsUpdate=true;
       }
       current=kind;
     }
     U.modelData.value.set(m.pitch,m.yaw,m.offset,1);
     U.modelAlpha.value=m.opacity;
     renderer.clearDepth();
   }else U.modelData.value.w=0;
   U.time.value=time;U.dpr.value=renderer.getPixelRatio();U.viewport.value.set(width,height);
   U.ang.value.set(spin,tilt);U.center.value.set(centerX,centerY);U.phase.value=phase;
   U.scale.value=scale;U.scroll.value=scroll;U.light.value=light?1:0;
   U.atlas.value.set(...atlas);U.energy.value=energy;U.mouse.value.set(mouseX,mouseY);
   mats.forEach((m,i)=>{m.blending=light||i===0?T.NormalBlending:T.AdditiveBlending;});
   cable.visible=!solid && phase>.77 && scroll<.24;
   glass.depthWrite=phase>.92 && scroll<.075;
   renderer.render(scene,camera);
 };
}
