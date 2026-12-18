// Street-distance versions of the dressed figures and rails. Same poses,
// anchors and silhouettes as the fitting-room models in shop-scene-models.
// One fetch for the city, no scene nodes, textures or extra draw calls.
import {roomPoint} from './room.js';
import {checkoutAxes} from './checkout-model.js';

export function readDisplays(buffer){
  const entries=new Map(),view=new DataView(buffer),decoder=new TextDecoder();
  if(view.getUint32(0)!==0x434a5731)throw Error('Bad display library');
  for(let i=4;i<buffer.byteLength;){
    const nameLength=view.getUint8(i),n=view.getUint8(i+1),count=view.getUint16(i+2,true);
    const min=[],span=[];
    for(let k=0;k<3;k++){
      min.push(view.getFloat32(i+4+k*4,true));
      span.push(view.getFloat32(i+16+k*4,true)-min[k]);
      if(!Number.isFinite(span[k])||span[k]<=0)throw Error('Invalid display bounds');
    }
    i+=28;
    const name=decoder.decode(new Uint8Array(buffer,i,nameLength));
    i+=nameLength;
    const packed=new Uint8Array(buffer,i,n*6);
    const indices=new Uint8Array(buffer,i+n*6,count);
    if(!n||!count||count%3||indices.some(j=>j>=n))throw Error('Invalid display indices');
    const vertices=new Float32Array(n*6);
    for(let j=0;j<n*6;j+=6)for(let k=0;k<3;k++){
      vertices[j+k]=min[k]+span[k]*packed[j+k]/255;
      vertices[j+k+3]=(packed[j+k+3]/255)**2.2;
    }
    entries.set(name,{indices,vertices,span});
    i+=packed.length+count;
  }
  return entries;
}

let displays,loading;
export function prepareDisplays(){
  if(typeof window==='undefined')return;
  loading??=fetch(new URL('./assets/shop-scenes/lookbook.bin',import.meta.url))
    .then(response=>response.ok?response.arrayBuffer():null)
    .then(buffer=>{if(buffer)displays=readDisplays(buffer);})
    .catch(()=>{}); // Standard shop props remain usable offline or during an update.
  return loading;
}

export function streetDisplays(room,y,position,color,library=displays){
  if(!library || !room.finish?.house)return;
  // Grouped racks replace all three shirts together. Put their triangles
  // in the first fixture range so the ordinary visibility switch hides
  // them atomically once the detailed rack is ready.
  const slots=new Map();
  for(const item of room.shopScenes){
    const mesh=library.get(item.id);
    if(!mesh)continue;
    const [first,...others]=item.fixtures||[item.fixture];
    slots.set(first,{item,mesh});
    for(const other of others)slots.set(other,null);
  }
  return thing=>{
    const slot=slots.get(thing);
    if(!slot)return slot===null;
    const {item:p,mesh:{vertices,indices,span}}=slot;
    const [x,z]=roomPoint(room,p.a,p.b),up=y+p.y;
    const {va,vb}=checkoutAxes(room,...p.face);
    const [a,b]=roomPoint(room,p.a+va,p.b+vb);
    const size=p.size??span,sx=size[0]/span[0],sy=size[1]/span[1],sz=size[2]/span[2];
    const sin=a-x,cos=b-z;
    for(const index of indices){
      const i=index*6,u=vertices[i]*sx,v=vertices[i+2]*sz;
      position.push(x+cos*u+sin*v,up+vertices[i+1]*sy,z+cos*v-sin*u);
      color.push(vertices[i+3],vertices[i+4],vertices[i+5]);
    }
    return true;
  };
}
