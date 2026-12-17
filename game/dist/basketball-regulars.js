import {dress,seeded} from './crowd.js';
import {courtSeed} from './court-paint.js';

export const PICKUP_COLORS=[0x60aeec,0xffac66];
const groups=new WeakMap();

// A place owns the people. A match borrows them by slot. Use the surveyed
// location, not array order or arrival time, so other clients see the same
// person, down to the shoes, when a human joins, quits or reconnects.
export function courtRegulars(court){
  let group=groups.get(court);
  if(group)return group;
  const seed=courtSeed(court),random=seeded(seed+81);
  const count=7+Math.floor(random()*4);
  const used=new Set();
  group=Array.from({length:count},(_,slot)=>{
    let look;
    for(let tries=0;tries<18;tries++){
      look=dress('athletic',random);
      if(!used.has(look.member))break;
    }
    used.add(look.member);
    if(slot<6){look.top=PICKUP_COLORS[slot<3?0:1];look.variant=1;}
    return {slot,id:'playground-'+seed+'-'+slot,look,phase:random()*17};
  });
  groups.set(court,group);
  return group;
}
