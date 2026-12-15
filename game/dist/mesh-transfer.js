import { BufferAttribute,BufferGeometry,Sphere,Vector3 } from './vendor/three.module.min.js';

// Send the original typed arrays, including normalized colour channels
// and culling bounds. The caller owns the list of buffers to detach.
export function packMesh(geometry,transfer){
  const attributes={};
  for(const [key,a] of Object.entries(geometry.attributes)){
    transfer.add(a.array.buffer);
    attributes[key]={array:a.array,size:a.itemSize,unit:a.normalized};
  }
  const index=geometry.index?.array??null;
  if(index)transfer.add(index.buffer);
  if(!geometry.boundingSphere)geometry.computeBoundingSphere();
  const {center,radius}=geometry.boundingSphere;
  return {attributes,index,center:center.toArray(),radius};
}

export function unpackMesh({attributes,index,center,radius}){
  const geometry=new BufferGeometry();
  for(const [key,a] of Object.entries(attributes))
    geometry.setAttribute(key,new BufferAttribute(a.array,a.size,a.unit));
  if(index)geometry.setIndex(new BufferAttribute(index,1));
  geometry.boundingSphere=new Sphere(new Vector3(...center),radius);
  return geometry;
}
