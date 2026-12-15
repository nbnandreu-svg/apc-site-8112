import * as T from './vendor/three.module.min.js';
import {makeHive} from './hive.js';
import {makeDairy} from './dairy.js';
import {smooth} from './mark-paths.js';

// Sample real faces of the model once. Each dot then has a home in the
// miniature as well as a point in the wordmark and its own place on the map.
function sampleObject(object,count){
  const faces=[],areas=[];
  let total=0,seed=3157;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  object.updateMatrixWorld(true);
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  const edge=new T.Vector3(),matrix=new T.Matrix4();
  object.traverse(mesh=>{
    if(!mesh.isMesh||mesh.material.opacity<.35)return;
    const {index,attributes:{position}}=mesh.geometry;
    const vertex=(out,k)=>out.fromBufferAttribute(position,index?index.getX(k):k).applyMatrix4(matrix);
    for(let i=0;i<(mesh.isInstancedMesh?mesh.count:1);i++){
      if(mesh.isInstancedMesh){
        mesh.getMatrixAt(i,matrix);matrix.premultiply(mesh.matrixWorld);
      }else matrix.copy(mesh.matrixWorld);
      for(let j=0;j<(index||position).count;j+=3){
        vertex(a,j);vertex(b,j+1);vertex(c,j+2);
        b.sub(a);c.sub(a);edge.crossVectors(b,c);
        const area=edge.length();
        if(area<.0005 || edge.y<-.9*area)continue;
        total+=area;
        areas.push(total);faces.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
      }
    }
  });
  const result=new Float32Array(count*3);
  for(let i=0;i<count;i++){
    let lo=0,hi=areas.length-1;
    const r=rand()*total;
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(areas[mid]<r)lo=mid+1;else hi=mid;
    }
    const u=Math.sqrt(rand()),v=rand();
    for(let k=0;k<3;k++){
      const j=9*lo+k;
      result[i*3+k]=faces[j]+u*(1-v)*faces[j+3]+u*v*faces[j+6];
    }
  }
  return result;
}

export function makeModels(renderer){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-12,12,12,-12,.1,140);
  camera.position.z=60;
  const key=new T.DirectionalLight(0xfff1d8,2.1);
  key.position.set(-14,19,14);
  key.castShadow=true;
  const shadow=key.shadow;
  Object.assign(shadow.camera,{left:-14,right:14,top:14,bottom:-14,near:.5,far:65});
  shadow.mapSize.set(1024,1024);shadow.normalBias=.013;shadow.bias=-.0002;
  const rim=new T.DirectionalLight(0xbefff7,.86);
  rim.position.set(6,5,-11);
  const sky=new T.HemisphereLight(0xe4f6ff,0xaac6be,1.56);
  scene.add(key,sky,rim);
  renderer.autoClear=false;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const cache={},ray=new T.Raycaster();
  let active=-1,at=-10,previous;
  function model(kind){
    if(cache[kind])return cache[kind];
    const m=kind==='cells'?makeHive():makeDairy();
    m.points=sampleObject(m.root,13000);
    m.materials=new Map();
    m.root.traverse(o=>{
      if(!o.material)return;
      for(const mat of [o.material].flat())m.materials.set(mat,[mat.opacity,mat.transparent]);
    });
    if(kind==='farm')m.base=m.tiles.map(o=>o.position.y);
    return cache[kind]=m;
  }
  function draw({kind,width,height,centerX,centerY,scale,time,phase,scroll,spin,tilt,light,activate,reduced}){
    const m=model(kind);
    const farm=kind==='farm';
    if(previous!==kind){
      if(previous)scene.remove(cache[previous].root);
      scene.add(m.root);previous=kind;active=-1;at=-10;
    }
    const pitch=(farm?.635:1.04)+tilt*.46;
    const yaw=(farm?.26:-.12)+spin;
    const offset=farm?1.16:.15;
    const opacity=smooth(.68,1,phase)*(1-smooth(.015,.23,scroll));
    m.root.rotation.set(pitch,yaw,0);
    m.root.position.y=-offset;
    if(opacity>0){
      camera.left=-centerX/scale;camera.right=(width-centerX)/scale;
      camera.top=centerY/scale;camera.bottom=(centerY-height)/scale;
      camera.updateProjectionMatrix();camera.updateMatrixWorld();
      m.root.updateMatrixWorld(true);
      if(activate){
        ray.setFromCamera({x:2*activate[0]/width-1,y:1-2*activate[1]/height},camera);
        const hit=ray.intersectObject(m.root,true)[0];
        if(hit){
          let part=hit.object;
          while(part.parent!==m.root)part=part.parent;
          active=farm?m.tiles.indexOf(part):hit.instanceId;
          at=time;
        }
      }
      const pulse=reduced?0:Math.min(1,(time-at)/2);
      if(farm)m.tiles.forEach((g,i)=>{
        const lift=pulse<1?Math.sin(Math.PI*smooth(0,1,pulse))*(i===active?1.07:.08):0;
        g.position.y=m.base[i]+lift+(reduced?0:.055*Math.sin(time*1.35+i));
      });
      for(const [mat,[alpha,transparent]] of m.materials){
        mat.opacity=alpha*opacity;
        const blend=transparent||opacity<.999;
        if(mat.transparent!==blend){mat.transparent=blend;mat.needsUpdate=true;}
      }
      m.update(time,active,pulse,opacity);
      sky.intensity=light?1.68:1.08;rim.intensity=light?.88:1.48;
      key.color.set(light?0xfff1db:0xcdfff8);
      renderer.render(scene,camera);
    }
    return {points:m.points,pitch,yaw,offset,opacity};
  }
  return draw;
}