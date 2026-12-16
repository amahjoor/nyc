import {Vector3,Vector4} from './vendor/three.module.min.js';

// Keep soft contacts local to the same shop as the character. Most
// rooms have none. A live counter shares one small array between all
// its batches, and needs neither a shadow pass nor another texture.
const limit=10,byRoom=new WeakMap(),active=[];
const pt=new Vector3();

function contacts(plan){
  let slot=byRoom.get(plan);
  if(!slot){
    slot={count:{value:0},phone:{value:new Vector4()},top:{value:0},spots:{value:Array.from({length:limit},()=>new Vector4())}};
    byRoom.set(plan,slot);
  }
  return slot;
}

export function beginCounterShades(){
  for(const {slot} of active){slot.count.value=0;slot.top.value=0;}
  active.length=0;
}

export function lightCounter(plan,floor){
  active.push({plan,floor,slot:contacts(plan)});
}

export function bindCounterShades(shader,plan){
  const slot=contacts(plan);
  shader.uniforms.phoneTop=slot.top;
  shader.uniforms.phoneRest=slot.phone;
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

// Only one regular per room leaves a phone out. Keep the actual
// footprint separate from the round hand contacts so a busy till
// can't steal the contact under the case.
export function tablePhoneShade(room,spot){
  const batch=active[room];
  if(!batch)return;
  const {plan:r,floor,slot}=batch;
  const x=spot.x-r.x,z=spot.z-r.z,s=Math.sin(spot.heading),c=Math.cos(spot.heading);
  slot.phone.value.set(x*r.tx+z*r.tz,-x*r.nx-z*r.nz,s*r.tx+c*r.tz,-s*r.nx-c*r.nz);
  slot.top.value=spot.y-floor;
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
uniform vec4 phoneRest;
uniform float phoneTop;
uniform int handCount;
uniform vec4 handShades[${limit}];
`;

export const COUNTER_SHADE=/* glsl */`
if(phoneTop>0. && abs(p.y-phoneTop)<.012 && N.y>.22){
  vec2 delta=vec2(p.x+p.z*roomSkew,p.z)-phoneRest.xy;
  if(dot(delta,delta)<.016){
    vec2 along=phoneRest.zw;
    float forward=dot(along,delta);
    vec2 edge=abs(vec2(dot(vec2(along.y,-along.x),delta),forward))-vec2(.029,.068);
    float sd=length(max(edge,0.))+min(max(edge.x,edge.y),0.)-.008;
    // The rim sits flush at the near end. Under the camera the
    // shell rises by about seven millimetres and the shadow softens.
    float gap=clamp(.0037+forward*.049,0.,.0075);
    float contact=1.-smoothstep(-.004-gap,.006+gap*2.,sd);
    float soft=.17*(1.-smoothstep(-.018,.031,sd));
    outgoingLight*=1.-(.67*contact+soft)*smoothstep(.22,.88,N.y);
  }
}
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
