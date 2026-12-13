import {Vector3,Vector4} from './vendor/three.module.min.js';

// Keep soft contacts local to the same shop as the character. Most
// rooms have none. A live counter shares one small array between all
// its batches, and needs neither a shadow pass nor another texture.
const limit=10,byRoom=new WeakMap(),active=[];
const pt=new Vector3();

function contacts(plan){
  let slot=byRoom.get(plan);
  if(!slot){
    slot={count:{value:0},spots:{value:Array.from({length:limit},()=>new Vector4())}};
    byRoom.set(plan,slot);
  }
  return slot;
}

export function beginCounterShades(){
  for(const batch of active)batch.slot.count.value=0;
  active.length=0;
}

export function lightCounter(plan,floor){
  active.push({plan,floor,slot:contacts(plan)});
}

export function bindCounterShades(shader,plan){
  const slot=contacts(plan);
  shader.uniforms.handCount=slot.count;
  shader.uniforms.handShades=slot.spots;
}

// Negative room IDs identify people in the street or off-camera.
export function counterShade(room,point,radius){
  const batch=active[room];
  if(!batch)return;
  const {plan:r,floor,slot:{count,spots}}=batch;
  const y=point.y-floor;
  if(count.value>=limit || y<.394 || y>1.85)return;
  const x=point.x-r.x,z=point.z-r.z,b=-x*r.nx-z*r.nz;
  const a=x*r.tx+z*r.tz-b*(r.skew||0);
  spots.value[count.value++].set(a,y,b,radius);
}

export function counterHands(room,rig,world,matrix){
  if(!active[room])return;
  for(const side of ['l','r']){
    const palm=world[rig.index.get('middle_01_'+side)].p;
    counterShade(room,pt.fromArray(palm).applyMatrix4(matrix),.059);
    const wrist=world[rig.index.get('hand_'+side)].p;
    counterShade(room,pt.fromArray(wrist).applyMatrix4(matrix),.066);
  }
}

export const COUNTER_UNIFORMS=/* glsl */`
uniform int handCount;
uniform vec4 handShades[${limit}];
`;

export const COUNTER_SHADE=/* glsl */`
if(handCount>0 && N.y>.22 && p.y>.315 && p.y<1.82){
  float coverage=0.;
  for(int j=0;j<${limit};j++){
    if(j>=handCount)break;
    vec4 source=handShades[j];
    vec3 delta=source.xyz-p;
    delta.x+=delta.z*roomSkew;
    float gap=max(0.,delta.y-source.w*.53);
    float size=source.w+gap*.53;
    float range2=dot(delta.xz,delta.xz)/(size*size);
    float strength=smoothstep(-source.w*.45,.006,delta.y);
    float shadow=strength*exp2(-range2*1.13-gap*10.5);
    coverage+=shadow*(1.-.61*coverage);
  }
  outgoingLight*=1.-.55*min(1.17,coverage)*smoothstep(.22,.88,N.y);
}
`;
