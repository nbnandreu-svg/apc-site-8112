import * as T from './vendor/three.module.min.js';
import {crystalFS, threadFS} from './prism-glass.js';

const common=`
uniform vec2 viewport,center;
uniform mat3 turn;
uniform float time,scale,assembly,scroll,dpr,eyeZ,isMark,signal,light;
varying float section;

vec3 rotatePoint(vec3 p,float piece) {
  if(isMark>.5) {
    float shift=sin(time*.81+piece*2.094)*.23;
    p.z+=shift+(piece-1.)*.22;
    p.y+=shift*.48;
  }
  return turn*p;
}
vec2 project(vec3 p) {
  return center+vec2(1.,-1.)*p.xy*scale*eyeZ/(eyeZ-p.z);
}
vec4 clipPosition(vec2 p,float depth) {
  return vec4((p/viewport*2.-1.)*vec2(1.,-1.),-depth*.018,1.);
}
`;

const bodyVS=common+`
uniform float piece;
varying vec3 N,P,S;
void main(){
  section=piece;
  S=position;
  P=rotatePoint(position,piece);
  N=turn*normal;
  gl_Position=clipPosition(project(P),P.z);
}
`;

// Keep the exact glass and strand shading used by the home mark. Only
// the position along the opening wave and the scroll destination differ.
const strandVS=common+`
attribute vec4 attr;
attribute vec2 sheet;
uniform float mode;
varying float power,fade,arrival,facing;
void main(){
  float u=attr.x,v=attr.y,seed=attr.z;
  section=attr.w;
  float row=sheet.x;
  vec3 p=rotatePoint(position,section);
  vec2 screen=project(p);
  float k=smoothstep(.04+.14*row+.06*u,.78+.21*row,assembly);
  float arch=sin(k*3.141593);
  float edge=smoothstep(.0,.115,min(u,1.-u));
  float waveY=.50+.24*(row-.5)+.095*sin(7.7*u+3.7*row-.45*time)
              +.042*cos(11.*u-3.*row+.58*time)-.084*sin(5.*u+4.*row-.36*time);
  if(mode>.5) waveY+=.026*(seed-.5)+.088*pow(seed,6.)*sin(u*331.+row*716.);
  vec2 wave=viewport*vec2(u,waveY);
  screen=mix(wave,screen,k)+arch*viewport*vec2(.047*sin(7.*row+seed),-.108*sin(2.*row+u*4.));
  float sweep=fract(u-time*.114+section*.19+v*.085);
  float streak=exp(-24.*abs(sweep-.55));
  float peak=pow(.5+.5*cos(u*18.+v*10.-time*1.6),7.);
  float pulse=1.-smoothstep(.0,2.1,abs(position.x-signal));
  power=.47+streak*1.17+.25*peak+.18*sin(u*13.+v*7.+time)+1.2*pulse;
  float unit=clamp(scale/26.,.58,1.5);
  facing=1.;
  arrival=light*(1.-.9*k);
  if(mode<.5) {
    fade=(.14+.24*power)*.61*(1.-smoothstep(.06,.28,scroll));
    fade*=mix(.82,1.,k);
    if(light>.5)fade*=.84;
  } else {
    float size=(.62+1.51*seed*seed+1.17*step(.935,seed)+1.68*streak+1.28*pulse)*unit;
    gl_PointSize=dpr*max(1.,size)*mix(.77,1.,k);
    fade=(.42+.41*seed)*(.74+power*.22)*(1.-smoothstep(0.,.12,scroll));
    if(mode>2.5) {
      gl_PointSize=dpr*(16.+26.*seed+22.*streak)*unit;
      fade*=.33*mix(.44,1.,k);
    }
  }
  fade*=mix(.74*edge,1.,k)*sheet.y;
  // A small depth allowance lets the strands remain visible within the glass.
  gl_Position=clipPosition(screen,p.z+(mode<.5?.06:.33));
}
`;

function strandGeometry(points) {
  const pos=[],attr=[],sheet=[];
  for(const p of points) {
    pos.push(p.x,p.y,p.z);
    attr.push(p.u,p.v,p.seed,p.section);
    sheet.push(p.ribbon,p.alpha);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('attr',new T.Float32BufferAttribute(attr,4));
  geo.setAttribute('sheet',new T.Float32BufferAttribute(sheet,2));
  return geo;
}

export function glassArtist(canvas,context,model,kind) {
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
  const scene=new T.Scene(), camera=new T.Camera();
  const U={viewport:{value:new T.Vector2()},center:{value:new T.Vector2()},turn:{value:null},
    time:{value:0},scale:{value:1},assembly:{value:0},scroll:{value:0},dpr:{value:1},
    eyeZ:{value:36},light:{value:0},isMark:{value:kind==='mark'?1:0},signal:{value:-30}};
  const bodies=model.bodies.map(({geometry,section,opacity},i)=>{
    const mat=new T.ShaderMaterial({
      uniforms:{...U,piece:{value:section},phase:{value:0},energy:{value:0}},
      vertexShader:bodyVS,fragmentShader:crystalFS,
      transparent:true,depthWrite:false,side:T.DoubleSide
    });
    const body=new T.Mesh(geometry,mat);
    body.frustumCulled=false;
    body.renderOrder=i;
    scene.add(body);
    return {body,opacity};
  });
  const lines=strandGeometry(model.threads.flat()),indices=[];
  let offset=0;
  for(const thread of model.threads) {
    for(let i=1;i<thread.length;i++)indices.push(offset+i-1,offset+i);
    offset+=thread.length;
  }
  lines.setIndex(indices);
  const layers=[];
  for(const [mode,geometry] of [
    [0,lines],[1,strandGeometry(model.dots)],[3,strandGeometry(model.dots.filter(p=>p.seed>.982))]
  ]) {
    const mat=new T.ShaderMaterial({uniforms:{...U,mode:{value:mode},phase:{value:0}},
      vertexShader:strandVS,fragmentShader:threadFS,transparent:true,depthWrite:false});
    const item=mode===0 ? new T.LineSegments(geometry,mat) : new T.Points(geometry,mat);
    item.frustumCulled=false;
    item.renderOrder=bodies.length+mode;
    scene.add(item);
    layers.push(item);
  }
  let width,height;
  return f=>{
    if(width!==canvas.width || height!==canvas.height) {
      width=canvas.width; height=canvas.height;
      renderer.setSize(width,height,false);
    }
    U.viewport.value.set(f.w,f.h);
    U.center.value.set(f.cx,f.cy);
    U.turn.value=f.turn;
    for(const key of ['time','scale','assembly','eyeZ','dpr','signal']) U[key].value=f[key];
    U.light.value=f.light ? 1:0;
    U.scroll.value=f.split;
    for(const {body,opacity} of bodies) {
      body.visible=f.assembly>.63 && f.split<.28;
      body.material.uniforms.phase.value=.47*(1-Math.min(1,(f.assembly-.63)/.37)*opacity);
      body.material.depthWrite=kind==='links' && f.assembly>.96 && f.split<.045;
    }
    layers.forEach((layer,i)=>{
      layer.material.blending=f.light || i===0 ? T.NormalBlending:T.AdditiveBlending;
      layer.visible=f.split<(i===0 ? .28 : .12);
    });
    renderer.render(scene,camera);
  };
}
