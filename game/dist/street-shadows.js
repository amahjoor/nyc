import { BufferAttribute, Sphere, Vector3 } from './vendor/three.module.min.js';

// A depth sample in the closest cascade covers 2–19 cm. Tiny details like
// eyelashes or the teeth on a chainring are useful in the main view, but
// their silhouettes can share vertices. Keep the original attributes, UVs,
// joint weights and instance data. Only the triangle list differs.
export function silhouette(position, index, cell, bones=null) {
  const cells=new Map(), inv=1/cell;
  const count=position.length/3, representatives=new Uint32Array(count), error=new Float32Array(count);
  const handle=new Uint32Array(count);
  let used=0;
  for(let i=0;i<count;i++){
    const x=position[i*3]*inv,y=position[i*3+1]*inv,z=position[i*3+2]*inv;
    const a=Math.round(x),b=Math.round(y),c=Math.round(z);
    // These are local (metre-scale) vertices. Never weld an arm onto
    // the torso just because they touch in the binding pose.
    const key=(((bones?bones[i*4]:0)*4096+a)*4096+b)*4096+c;
    const e=(a-x)**2+(b-y)**2+(c-z)**2;
    let slot=cells.get(key);
    if(slot===undefined){
      slot=used++;
      cells.set(key,slot);
      error[slot]=Infinity;
    }
    if(e<error[slot]){error[slot]=e;representatives[slot]=i;}
    handle[i]=slot;
  }
  const size=index?index.length:count;
  const Type=count>=65535?Uint32Array:Uint16Array;
  const result=new Type(size);
  let n=0;
  for(let i=0;i<size;i+=3){
    const a=handle[index?index[i]:i], b=handle[index?index[i+1]:i+1], c=handle[index?index[i+2]:i+2];
    if(a===b || b===c || c===a)continue;
    result[n++]=representatives[a];result[n++]=representatives[b];result[n++]=representatives[c];
  }
  return result.slice(0,n);
}

// All the batches of one model can share the same vertex and index
// buffers. Install the lower-detail range once, before the first upload.
const casters=new WeakMap();
function prepare(g,cell,distant){
  if(g.groups.length||g.drawRange.start||Number.isFinite(g.drawRange.count))return;
  const position=g.attributes.position;
  if(position.isInterleavedBufferAttribute)return;
  const source=g.index?.array, full=source?.length??position.count;
  const small=full>1200 ? silhouette(position.array,source,cell,g.attributes.skinIndex?.array) : null;
  const reduced=small?.length>0 && small.length<full*.86 ? small.length : 0;
  const offset=full+reduced;
  if(reduced||distant){
    const Index=position.count>65535?Uint32Array:Uint16Array;
    const joined=new Index(offset+(distant?.length||0));
    if(source)joined.set(source);
    else for(let i=0;i<full;i++)joined[i]=i;
    if(reduced)joined.set(small,full);
    if(distant)joined.set(distant,offset);
    g.setIndex(new BufferAttribute(joined,1));
    g.setDrawRange(0,full);
  }
  const ranges={full,reduced,cell,far:distant?{offset,count:distant.length,full}:null};
  casters.set(g,ranges);
  return ranges;
}

// A shared geometry still needs the range set and restored on *each*
// instance, including a single moving car and its parked counterparts.
export function streetShadows(mesh, size=.032, distant=null) {
  const g=mesh.geometry;
  const ranges=casters.get(g) || prepare(g,size,distant);
  if(!ranges)return;
  const {full,reduced,cell,far}=ranges;
  // At the city-wide cascade each texel is 0.88 to 7 metres wide.
  // Keep the two street cascades and leave the skyline to large objects.
  mesh.onBeforeShadow=(_renderer,_object,_camera,light)=>{
    const level=light.userData.nycCascade;
    if(level===2)g.setDrawRange(0,0);
    else if(reduced && (level===1||light.userData.metresPerTexel>=cell*.84))g.setDrawRange(full,reduced);
  };
  mesh.onAfterShadow=()=>{g.setDrawRange(0,reduced||far?full:Infinity);};
  if(far)return far;
}

// A skinned pose can be well outside its rest-mesh bounds. Enclose every
// root in the batch with space for a raised arm or a prone body. Culling
// now also works for the people just behind the player who can cast shadows.
const root=new Vector3();
export function actorBounds(mesh) {
  const box=mesh.boundingSphere??=new Sphere();
  box.makeEmpty();
  const transforms=mesh.instanceMatrix.array;
  let longest=0;
  for(let i=0;i<mesh.count;i++){
    const off=i*16;
    root.fromArray(transforms,off+12);
    root.y+=.86;
    box.expandByPoint(root);
    longest=Math.max(longest,Math.hypot(transforms[off],transforms[off+1],transforms[off+2]));
  }
  if(mesh.count)box.radius+=2.7*Math.max(1,longest);
}
