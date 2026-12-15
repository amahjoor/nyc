import {Matrix4,Sphere} from './vendor/three.module.min.js';

export function indexSignature(name,vertices,indices){
  let hash=2166136261;
  for(let i=0;i<indices.length;i++)hash=Math.imul(hash^indices[i],16777619);
  return [name,vertices,indices.length,hash>>>0].join('/');
}

// Read-only index lists refer to the original scan vertices. Missing or
// stale data is harmless. A mismatched primitive uses its full geometry.
export function scanDetails(bytes){
  const size=new DataView(bytes).getUint32(0,true);
  const header=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,4,size)));
  const table=new Map();
  for(const [key,offset,count,error] of header){
    if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(count)||count<=0||count%3||
       !Number.isFinite(error)||error<=0||error>.02)continue;
    table.set(key,{indices:new Uint16Array(bytes,4+size+2*offset,count),error});
  }
  return function detail(name,g){
    if(!g.index||g.index.count<9000)return null;
    const vertices=g.attributes.position.count;
    const part=table.get(indexSignature(name,vertices,g.index.array));
    if(!part||part.indices.some(i=>i>=vertices))return null;
    g.computeBoundingSphere();
    return part;
  };
}

// A mixed batch stays detailed as soon as one instance is close. Hysteresis
// avoids switching back and forth at the same pixel boundary on each step.
const matrix=new Matrix4(),bounds=new Sphere();
export function distantBatch(mesh,camera,screenHeight,error,distant){
  if(!camera?.isPerspectiveCamera||!(screenHeight>0)||!mesh.count)return false;
  const f=.5*screenHeight*camera.projectionMatrix.elements[5];
  const budget=Math.min(distant?190:152,(distant?.92:.70)/error);
  for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix);
    matrix.premultiply(mesh.matrixWorld).premultiply(camera.matrixWorldInverse);
    bounds.copy(mesh.geometry.boundingSphere).applyMatrix4(matrix);
    const near=-bounds.center.z-bounds.radius;
    if(near<=0||2*bounds.radius*f>budget*near)return false;
  }
  return true;
}
