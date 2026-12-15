// Fractions of an action's duration shared by the rig and the mixer.
// Collection traverses the placement curves in the opposite direction.
export const plateContact=.731;
export const glassContact=.612;
export const cupDown=.826;
export const wineStream={start:.303,end:.739};
export const writing={start:.331,span:.353,stroke:.819};

// A seat has its own rhythm even if it leaves view for a while. Never
// consume the random stream used to cast the room or dress a guest.
export function drinkAtSeat(target){
  const phase=Math.sin(target.x*12.9898+target.z*78.233)*43758.5453;
  const seed=phase-Math.floor(phase);
  return {...target,duration:3.15+.84*seed,interval:8.77+5.76*seed,offset:seed*37};
}

export function sipElapsed(mark,time){
  return (((mark.heldAt??time)+mark.offset)%mark.interval+mark.interval)%mark.interval;
}
