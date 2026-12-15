// Parallel paths follow the three folded segments of the APC mark. Source
// coordinates share the viewBox of assets/mark.svg.
export const bands=[
  [[[10.61,4.36],[13.413,-.5],[16.217,-.5],[20.423,6.785]],
   [[12.01,6.785],[14.78,1.928],[14.85,1.928],[19.02,9.214]]],
  [[[17.619,6.785],[9.206,6.785],[5,14.07],[6.4,16.5],[12.01,16.5]],
   [[19.021,9.214],[10.61,9.214],[7.804,14.07],[7.804,14.07],[10.61,14.07]]],
  [[[10.61,14.07],[16.218,14.07],[17.62,16.5],[23.228,16.5],[24.63,14.07],[21.826,9.214]],
   [[12.012,11.643],[17.62,11.643],[19.02,14.07],[21.826,14.07],[21.826,14.07],[19.02,9.214]]]
];

const mix=(a,b,t)=>a+(b-a)*t;
export function bandPoint(i,k,v){
  const [outside,inside]=bands[i];
  return [mix(outside[k][0],inside[k][0],v)-14.815,7.99-mix(outside[k][1],inside[k][1],v)];
}
// Sample along the centerline so the same points can leave the mark and
// arrive at the positions of their counterparts on the map or the relief.
export const markSamples=bands.map(([outer],i)=>{
  const length=[0],last=outer.length-1;
  for(let k=1;k<=last;k++){
    const a=bandPoint(i,k-1,.5),b=bandPoint(i,k,.5);
    length.push(length[k-1]+Math.hypot(a[0]-b[0],a[1]-b[1]));
  }
  return (u,v,z)=>{
    const l=u*length[last];
    let k=1;
    while(k<last && l>length[k]) k++;
    const t=(l-length[k-1])/(length[k]-length[k-1]);
    const a=bandPoint(i,k-1,v),b=bandPoint(i,k,v);
    return [mix(a[0],b[0],t),mix(a[1],b[1],t),z];
  };
});
export function smooth(a,b,n){
  const t=Math.max(0,Math.min(1,(n-a)/(b-a)));
  return t*t*(3-2*t);
}
export function resizeSurface(canvas){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const ratio=Math.min(devicePixelRatio,1.8,Math.sqrt(2950000/Math.max(1,w*h)));
  canvas.width=Math.round(w*ratio);
  canvas.height=Math.round(h*ratio);
  canvas.getContext('2d').setTransform(ratio,0,0,ratio,0,0);
}
