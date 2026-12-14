// All permanent graphics on one vehicle use a single decal sheet. Build
// these in world-facing local coordinates, outside the mirrored body.
import * as THREE from './vendor/three.module.min.js';

export function busGraphics(root,createCanvas) {
  const canvas=createCanvas(),w=canvas.width=768,h=canvas.height=224;
  const ctx=canvas.getContext('2d');
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=4;
  const material=new THREE.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.48});
  const points=[],uv=[];
  function mark(x,y,z,angle,width,height,u,v,du,dv) {
    const right=Math.cos(angle)*width,back=Math.sin(angle)*width;
    for(const [s,t] of [[0,0],[1,0],[1,1],[1,1],[0,1],[0,0]]){
      points.push(x+(s-.5)*right,y+(t-.5)*height,z-(s-.5)*back);
      uv.push((u+s*du)/w,1-(v+(1-t)*dv)/h);
    }
  }
  for(const s of [-1,1]){
    mark(s*1.324,.749,.074,s*Math.PI/2,1.796,.221,0,0,684,84);
    mark(s*1.294,1.157,5.145,s*Math.PI/2,.399,.146,0,98,224,82);
    mark(s*1.294,1.149,3.114,s*Math.PI/2,.163,.163,686,0,82,82);
  }
  mark(-.909,1.155,6.058,-.056,.411,.15,0,98,224,82);
  mark(.861,2.711,-6.006,Math.PI,.45,.165,0,98,224,82);
  mark(.927,1.163,6.059,.056,.32,.157,231,96,238,118);
  mark(.614,.418,-6.108,Math.PI,.32,.157,231,96,238,118);
  mark(0,1.011,6.081,0,.987,.22,482,95,282,64);
  mark(0,1.206,6.083,0,.121,.121,488,164,56,56);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='Transit livery';
  root.add(mesh);
  const ink='#f4f7fa',blue='#0c3374';
  function type(x,y,size,width,word,color=ink,weight='bold'){
    ctx.fillStyle=color;ctx.font=weight+' '+size+'px Arial, sans-serif';
    ctx.fillText(word,x,y,width);
  }
  ctx.textAlign='center';ctx.textBaseline='middle';
  type(342,46,76,673,'New York City Bus');
  type(623,131,54,278,'⚡︎ HYBRID',ink,'italic 900');
  type(516,192,49,50,'◉');
  ctx.fillStyle=ink;ctx.fillRect(691,3,74,75);
  ctx.fillStyle=blue;ctx.fillRect(694,6,68,69);
  type(728,44,61,65,'♿︎',ink,'normal');
  // White plate with two small contrasting bars. A reused vehicle changes
  // both the plate and the fleet number when assigned another trip.
  ctx.fillStyle=ink;ctx.fillRect(232,97,236,116);
  ctx.fillStyle='#dfb347';ctx.fillRect(232,203,236,10);
  type(350,114,31,188,'NEW YORK',blue);
  let last;
  return {write(id){
    if(last===id)return;
    last=id;
    ctx.clearRect(0,94,225,96);
    type(112,143,85,213,String(id));
    ctx.fillStyle=ink;ctx.fillRect(232,133,236,70);
    type(350,168,66,224,'B '+id,blue);
    map.needsUpdate=true;
  },dispose(){geometry.dispose();map.dispose();material.dispose();}};
}
