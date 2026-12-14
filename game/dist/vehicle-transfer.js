import * as THREE from './vendor/three.module.min.js';

// Keep typed arrays intact across the thread boundary. This also sends
// material channels, per-triangle door assignments and culling bounds.
export function packVehicle({body,lamps,...profile}){
  const transfer=new Set();
  function pack(g){
    const attributes={};
    for(const [key,a] of Object.entries(g.attributes)){
      transfer.add(a.array.buffer);
      attributes[key]={array:a.array,size:a.itemSize,unit:a.normalized};
    }
    const index=g.index.array,panels=g.userData.panels;
    transfer.add(index.buffer);
    if(panels)transfer.add(panels.buffer);
    const {center,radius}=g.boundingSphere;
    return {attributes,index,panels,center:center.toArray(),radius};
  }
  const result={...profile,body:pack(body),lamps:pack(lamps)};
  return {result,transfer:[...transfer]};
}

export function unpackVehicle({body,lamps,...profile}){
  function unpack({attributes,index,panels,center,radius}){
    const geometry=new THREE.BufferGeometry();
    for(const [key,a] of Object.entries(attributes))
      geometry.setAttribute(key,new THREE.BufferAttribute(a.array,a.size,a.unit));
    geometry.setIndex(new THREE.BufferAttribute(index,1));
    geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(...center),radius);
    if(panels)geometry.userData.panels=panels;
    return geometry;
  }
  return {...profile,body:unpack(body),lamps:unpack(lamps)};
}
