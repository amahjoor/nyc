import {displayLibrary,sharedDisplay,attachDisplay} from './display-library.js';
import { roomModel } from './room-model.js';

// A few millimetres of garnish can matter in a display case. The builder
// simplifies each dish with vertex colour and contact shading attached.
export function readCaseDishes(buffer) {
  return displayLibrary(buffer,0x4e594433,'dish',8,(data,p,vertices)=>{
    const position=new Float32Array(vertices*3), color=new Uint32Array(vertices), tile=new Uint8Array(vertices);
    let low=Infinity, radius=0;
    for(let i=0;i<vertices;i++,p+=8){
      const xy=data.getUint32(p,true),surface=data.getUint16(p+3,true);
      const x=((xy&4095)-2048)*.0001,y=(((xy>>>12)&4095)-2048)*.0001,z=((surface&4095)-2048)*.0001;
      position.set([x,z,y],i*3);
      low=Math.min(low,y);radius=Math.max(radius,Math.hypot(x,z));
      color[i]=data.getUint32(p+4)&0xffffff;
      tile[i]=(surface>>>12)+8;
    }
    return {position,color,tile,low,radius};
  });
}

const load=sharedDisplay(new URL('./assets/case-dishes.bin',import.meta.url),readCaseDishes);

// A skewed lot shears the case. Use an orthogonal frame within it so bowls
// stay round, with a little space at the front for their handwritten tickets.
export function caseDisplay(room,y,slots,models,mask) {
  const m=roomModel(room,y);
  for(const {dish,a,b,up,face,pitch,depth,seed} of slots){
    const model=models.get(dish);
    if(!model)continue;
    const {color,tile,index,low,radius}=model;
    const [da,db]=face, skew=room.skew||0;
    const phi=Math.atan2(-da,db-da*skew)+.21*Math.sin(seed*.71);
    const c=Math.cos(phi),s=Math.sin(phi);
    const span=Math.min(.312,pitch-.017,(depth-.131)/Math.hypot(1,skew));
    const scale=Math.min(1.19,span/(2*radius));
    m.indexed(model,index,(x,z,h)=>{
      const v=(x*s+z*c)*scale;
      return [a+(x*c-z*s)*scale-skew*v,b+v,up+(h-low)*scale];
    },i=>[color[i/3],tile[i/3]]);
  }
  const mesh=m.mesh(mask);
  if(mesh){
    mesh.name='Plated counter dishes';
    mesh.material.defines={...mesh.material.defines,PLATED_MEAL:1};
  }
  return mesh;
}

// One optional download for all kitchens. Keep the ticketed trays if
// offline, and do not attach late results to a block that has streamed out.
export function fillCase(furniture,room,y,slots,mask,source=load()) {
  return attachDisplay(furniture,source,models=>caseDisplay(room,y,slots,models,mask));
}
