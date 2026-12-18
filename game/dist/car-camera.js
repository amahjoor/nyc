import { DECK } from './deck-structure.js';

const ease=(a,b,rate,dt)=>a+(b-a)*-Math.expm1(-rate*dt);
const difference=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

// At an underpass, keep the lens on the same level as the cab. Include
// the near approach and start lowering the eye before reaching the slab.
function overhead(decks,car,x,z,height,sites){
  let top=sites?.headroom(x,z,height)??Infinity;
  if(!decks?.surfacesAt)return top;
  const levels=decks.surfacesAt(x,z,'walk');
  for(const {elevation,triangle} of levels){
    if(elevation<height+2.25 || car?.transportId!=null && triangle.id===car.transportId)continue;
    const slab=triangle.subtype==='pedestrian bridge'?DECK.footSlab:DECK.slab;
    top=Math.min(top,elevation-height-slab-.31);
  }
  return top;
}

// Only the arm length and orientation lag behind steering. Filtering the
// absolute eye position also makes following distance depend on acceleration,
// frame rate and which side of a turn the camera happens to be on.
export function chaseVehicle(eye,anchor,car,sim,decks,terrain,angle,pitch,distance,dt,snap){
  const {x,z,height}=anchor;
  const state=anchor.chase??={angle,pitch,reach:distance,ceiling:Infinity};
  const response=snap ? 1:-Math.expm1(-13*dt);
  state.angle+=difference(angle,state.angle)*response;
  state.pitch+=(pitch-state.pitch)*response;
  const sx=Math.sin(state.angle),sz=Math.cos(state.angle);
  const ramp=Math.sin(state.pitch);
  // As the cabin goes under, bring the lens through the surface before
  // reflections completely hide the roof. Preserve the normal land boom.
  const w=car?.flood;
  const sinking=w?.entered ? Math.max(0,Math.min(1,(w.level-height-.74)/1.35)) : 0;
  // On a climbing ramp the road under the lens may be a full floor
  // below the axle sample. Ease closer before the first hanging sign.
  const sites=sim.sites?.active.size?sim.sites:null;
  const f=sites?.at?.(x,z,height)?.site.plan;
  const deck=f?.incline;
  const reachTarget=deck?Math.min(distance,Math.max(4.35,1.39*f.clearHeight)):distance;
  if(deck || state.garageReach!=null){
    state.garageReach=snap?reachTarget:ease(state.garageReach??distance,reachTarget,8.4,dt);
    distance=Math.min(distance,state.garageReach);
    if(!deck && Math.abs(reachTarget-state.garageReach)<.01)delete state.garageReach;
  }
  const roadHeadroom=1.55+distance*ramp;
  const headroom=roadHeadroom+(1.73+.53*ramp-roadHeadroom)*sinking;
  let limit=headroom, entering=headroom;
  if(decks?.surfacesAt || sites){
    const vx=car?.velocityX||0,vz=car?.velocityZ||0;
    const n=Math.ceil(distance/1.65);
    for(let i=0;i<=n;i++){
      const d=i*distance/n;
      const cap=overhead(decks,car,x-sx*d,z-sz*d,height,sites);
      limit=Math.min(limit,cap);
    }
    // In reverse the lens reaches the bridge before the player. Sample
    // both ends of the arm so a sideways orbit works as well.
    if(Math.hypot(vx,vz)>.1){
      for(const t of [.18,.36,.54,.72]){
        const px=x+vx*t,pz=z+vz*t;
        entering=Math.min(entering,overhead(decks,car,px,pz,height,sites),
          overhead(decks,car,px-sx*distance,pz-sz*distance,height,sites));
      }
    }
  }
  const previous=state.ceiling;
  limit=Math.max(1.73,limit);
  const target=Math.max(1.73,Math.min(limit,entering));
  const rate=target<previous ? 8.5:5.8;
  state.soffit=snap ? target : ease(state.soffit??target,target,rate,dt);
  state.ceiling=snap || !Number.isFinite(previous) ? target :
    Math.min(limit,ease(previous,state.soffit,rate,dt));
  const origin=height+1.1;
  const options={ignoreWater:true,carCamera:true,baseHeight:origin,height:.24};
  const blocked=d=>{
    options.baseHeight=origin+Math.min(Math.max(0,state.ceiling-1.1),(.45/distance+ramp)*d)-.12;
    return sim.isBlocked(x-sx*d,z-sz*d,.21,options);
  };
  let clear=distance;
  // Refine the first obstruction. Even on a smooth turn whole probe
  // intervals used to be visible as jumps in the length of the boom.
  for(let d=.5;d<distance+.5;d+=.5){
    const end=Math.min(distance,d);
    if(blocked(end)){
      let lo=d-.5,hi=end;
      for(let j=0;j<5;j++){
        const mid=(lo+hi)/2;
        if(blocked(mid))hi=mid;else lo=mid;
      }
      clear=Math.max(.24,lo-.08);
      break;
    }
  }
  const reach=state.reach=snap ? clear:Math.min(clear,ease(state.reach,clear,5,dt));
  eye.x=x-sx*reach;
  eye.z=z-sz*reach;
  const close=Math.max(0,1-reach/3.1);
  const lift=Math.min(state.ceiling,1.55+reach*ramp+close*1.16);
  const bed=w?.entered ? sim.city.waterColumn?.(eye.x,eye.z)?.bed : null;
  eye.y=Math.max(height+lift,(bed??terrain(eye.x,eye.z))+.35);
  return lift;
}
