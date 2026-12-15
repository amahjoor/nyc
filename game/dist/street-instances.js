import { Frustum, Matrix4, Sphere } from './vendor/three.module.min.js';

// A dynamic draw owns the first count rows. During a frame several
// people can add to the same batch before the renderer consumes it.
export function uploadInstances(attribute,count) {
  if(!count)return;
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0,count*(attribute.stride??attribute.itemSize));
  attribute.needsUpdate=true;
}

// Physics keeps its original slot until the next street layout. The GPU
// gets a dense prefix containing the instances the camera can actually see.
const orders=new WeakMap();

export function instanceSlot(mesh,id) {
  return orders.get(mesh)?.slot[id] ?? id;
}

export function layoutInstances(mesh,count) {
  let order=orders.get(mesh);
  if(!order){
    const capacity=mesh.instanceMatrix.count;
    order={slot:new Uint32Array(capacity),id:new Uint32Array(capacity)};
    orders.set(mesh,order);
  }
  for(let i=0;i<count;i++)order.slot[i]=order.id[i]=i;
  order.count=mesh.count=count;
  order.attributes=[mesh.instanceMatrix];
  if(mesh.instanceColor)order.attributes.push(mesh.instanceColor);
  for(const attr of Object.values(mesh.geometry.attributes)){
    if(attr.isInstancedBufferAttribute)order.attributes.push(attr);
  }
  for(const attr of order.attributes)attr.needsUpdate=true;
  mesh.boundingSphere=null;
  mesh.visible=count>0;
}

function exchange(order,a,b) {
  const i=order.id[a],j=order.id[b];
  order.id[a]=j;order.id[b]=i;
  order.slot[i]=b;order.slot[j]=a;
  for(const {array,itemSize} of order.attributes){
    for(let u=a*itemSize,v=b*itemSize,n=0;n<itemSize;n++,u++,v++){
      const t=array[u];array[u]=array[v];array[v]=t;
    }
  }
}

export function streetFrustum() {
  const clip=new Matrix4(),frustum=new Frustum(),matrix=new Matrix4(),sphere=new Sphere();
  const reach=new Float32Array(6);
  let active=false;
  function look(camera,light,maxSlope=Infinity) {
    active=!!camera;
    if(!active)return;
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    // Extrude the test volume toward the light. Keep even offscreen
    // objects if they can cast a shadow into the image.
    for(let i=0;i<6;i++){
      const n=frustum.planes[i].normal;
      if(!light){reach[i]=1;continue;}
      const toward=-(light[0]*n.x+light[1]*n.y+light[2]*n.z);
      reach[i]=Math.min(maxSlope,Math.max(0,toward/Math.max(.001,light[1])));
    }
  }
  function inside(mesh,slot,height,hidden) {
    mesh.getMatrixAt(slot,matrix);
    sphere.copy(mesh.geometry.boundingSphere).applyMatrix4(matrix);
    return visible(sphere.center,sphere.radius,height,hidden);
  }
  // Moving assemblies share one bound so wheels and pedals never
  // disappear separately from the bicycle that carries them.
  function visible(p,r,height,hidden=null) {
    if(!active)return true;
    // A few spare metres also cover wind displacement and wet reflections.
    for(let i=0;i<6;i++){
      if(frustum.planes[i].distanceToPoint(p)<-r-4-height*reach[i])return false;
    }
    return !hidden?.(p.x,p.y,p.z,r);
  }
  function submit(mesh,height,hidden=null) {
    const order=orders.get(mesh);
    if(!order?.count)return;
    let n=order.count,dirty=false;
    if(active){
      if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
      let i=0;
      while(i<n){
        if(inside(mesh,i,height,hidden)){i++;continue;}
        do{n--;}while(n>i && !inside(mesh,n,height,hidden));
        if(n>i){exchange(order,i++,n);dirty=true;}
      }
    }
    if(dirty)for(const attr of order.attributes)attr.needsUpdate=true;
    if(dirty || n!==mesh.count)mesh.boundingSphere=null;
    mesh.visible=n>0;
    mesh.count=n;
  }
  return {look,submit,visible};
}
