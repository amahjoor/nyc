import {displayLibrary,sharedDisplay,attachDisplay} from './display-library.js';
import {fittingSheets,sheetOffset,serviceTexture} from './service-art.js';
import {roomModel} from './room-model.js';

const sheet=26;
export function readFootwear(buffer){
  return displayLibrary(buffer,0x4e594631,'shoe',10,(data,p,count)=>{
    const position=new Float32Array(count*3),uv=new Float32Array(count*2);
    let height=0,width=0;
    for(let i=0;i<count;i++,p+=10){
      const x=data.getInt16(p,true)*.0001,y=data.getInt16(p+2,true)*.0001,z=data.getInt16(p+4,true)*.0001;
      position.set([x,y,z],3*i);
      uv.set([data.getUint16(p+6,true)/65535,data.getUint16(p+8,true)/65535],2*i);
      height=Math.max(height,y);
      width=Math.max(width,2*Math.abs(x));
    }
    return {position,uv,print:'full',height,width};
  });
}

const load=sharedDisplay(new URL('./assets/footwear.bin',import.meta.url),readFootwear);
const natural=()=>[0xffffff,32];
export function shoeDisplay(room,y,slots,models,mask){
  const m=roomModel(room,y,sheet);
  const skew=room.skew||0;
  for(const {a,b,up,id,face:[da,db],angle=0,clearance=Infinity} of slots){
    const shoe=models.get(id);
    if(!shoe)continue;
    // A shoe can turn on a slanted shelf without stretching with the wall.
    // Short shelves in a small branch take a smaller sample size.
    const theta=angle+Math.atan2(da,db-da*skew),c=Math.cos(theta),s=Math.sin(theta);
    const size=Math.min(1,clearance/shoe.height);
    m.indexed(shoe,shoe.index,(x,h,z)=>{
      const v=size*(z*c-x*s);
      return [a+size*(x*c+z*s)-skew*v,b+v,up+size*h];
    },natural);
  }
  const display=m.mesh(mask);
  if(display)display.name='Fitted samples';
  return display;
}

export function fillShoes(furniture,room,y,slots,mask,source=load()){
  const swatches=fittingSheets[sheet-sheetOffset];
  serviceTexture(swatches);
  return attachDisplay(furniture,Promise.all([source,swatches.loaded]).then(([models])=>models),
    models=>shoeDisplay(room,y,slots,models,mask));
}
