import {mountOptics} from './role-flow.js?v=7';

function buildLinks(add) {
  const {PI, sin, cos}=Math;
  const radius=89, half=62, arc=PI*radius, length=2*arc+4*half;
  for(const side of [-1,1]) {
    const roll=side*.81,c=cos(roll),s=sin(roll);
    // The two capsule paths tilt in opposite directions at their crossing.
    function point(u,v) {
      const a=u*length;
      const sign=a<arc+2*half ? 1 : -1;
      const t=sign===1 ? a : a-arc-2*half;
      const theta=Math.min(t,arc)/radius-PI/2;
      const nx=sign*cos(theta), ny=sign*sin(theta);
      const tube=32;
      const b=2*PI*v;
      const r=radius+tube*cos(b);
      const x=sign*(half-Math.max(0,t-arc))+r*nx+side*111;
      const y=r*ny, z=tube*sin(b);
      return [x,-c*y+s*z,s*y+c*z];
    }
    add({point,section:side<0 ? 2 : 0,steps:176,across:42,lines:82,count:7100,depth:8});
  }
}

mountOptics(document.querySelector('.transfer-dots'),'links',buildLinks);
