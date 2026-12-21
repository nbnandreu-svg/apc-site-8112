// One material palette for the home sculpture and the three interior illustrations.
import * as T from './vendor/three.module.min.js';
import {bands,bandPoint} from './mark-paths.js';

export function foldedBand(i){
    const [outer,inner]=bands[i];
    const between=(k,v)=>bandPoint(i,k,v);
    const coords=outer.map((_,k)=>between(k,.07)).concat(inner.map((_,k)=>between(k,.93)).reverse());
    const outline=new T.Shape(coords.map(pt=>new T.Vector2(...pt)));
    const shape=new T.ExtrudeGeometry(outline,{steps:1,depth:1.9,bevelEnabled:true,bevelThickness:.112,bevelSize:.108,bevelSegments:6});
    shape.translate(0,0,-.95);
    return shape;
}

export const crystalFS=`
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

export const threadFS=`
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

