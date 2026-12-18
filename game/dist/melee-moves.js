// Seconds from the start of the game action to contact and the end of recovery.
export const meleeMoves = {
  bodyHook:  {contact:.22, seconds:.51, sweep:.22, reaction:'foldBack'},
  elbowTurn: {contact:.24, seconds:.52, reaction:'reelLeft'},
  palmPush:  {contact:.19, seconds:.48, reaction:'foldBack'},
  stepJab:   {contact:.18, seconds:.43},
  longCross: {contact:.25, seconds:.57, reaction:'reelLeft'},
  shovelLeft:{contact:.23, seconds:.50, sweep:-.23, reaction:'foldBack'},
  roundKick: {contact:.35, seconds:.82, reaction:'reelRight'},
  pushKick:  {contact:.31, seconds:.76, reaction:'foldBack'},
  jab:       {contact:.13, seconds:.34},
  cross:     {contact:.13, seconds:.34},
  hookRight: {contact:.24, seconds:.53, sweep:.31, reaction:'reelLeft'},
  slap:      {contact:.17, seconds:.42, reaction:'reelLeft'},
  uppercut:  {contact:.26, seconds:.56},
  hookLeft:  {contact:.22, seconds:.50, sweep:-.31, reaction:'reelRight'},
  backhand:  {contact:.21, seconds:.48, reaction:'reelRight'},
  kick:      {contact:.27, seconds:.72},
  sideKick:  {contact:.34, seconds:.80},
  leadKick:  {contact:.23, seconds:.62},
  lowKick:   {contact:.27, seconds:.72},
  lowSweep:  {contact:.30, seconds:.70},
  stompRight:{contact:.32, seconds:.69},
  stompLeft: {contact:.32, seconds:.69},
};

// The two recorded punches extend early and then stay extended. Map their
// first extension to game contact, and spend the recovery drawing back
// into guard. Both the full body and the cheaper crowd pose use this clock.
export function strikeSample(clip,age){
  if(clip!=='jab' && clip!=='cross')return age;
  const jab=clip==='jab', {contact,seconds}=meleeMoves[clip];
  const load=jab ? .038:.082, hit=jab ? .188:.235;
  if(age<=contact)return load+(hit-load)*Math.max(0,age)/contact;
  const back=jab ? .46:.61,rest=jab ? .79:.94;
  if(age<contact+.055)return hit+(back-hit)*(age-contact)/.055;
  return back+(rest-back)*Math.min(1,(age-contact-.055)/(seconds-contact-.055));
}

// Contact marker on the attacking rig and height on the receiving character.
const leftLimb = new Set(['jab','hookLeft','stepJab','shovelLeft','leadKick','pushKick','lowSweep']);
const footClips = new Set(['kick','sideKick','leadKick','roundKick','pushKick','lowKick','lowSweep']);
export function strikeContact(clip) {
  const low=clip==='lowKick' || clip==='lowSweep';
  const foot=footClips.has(clip), elbow=clip==='elbowTurn',straight=clip==='jab'||clip==='cross';
  const body=['bodyHook','shovelLeft','palmPush'].includes(clip);
  return {
    side:leftLimb.has(clip) ? 'l' : 'r',
    limb:elbow ? 'elbow' : foot ? 'foot' : 'hand',
    joint:foot ? 'pelvis' : body ? 'spine_03' : 'neck_01',
    height:low ? .13 : foot ? .55 : body ? .68 : .83,
    gap:elbow ? .46 : low ? .69 : foot ? .86 : straight ? .85 : .68,
    step:straight ? .355:.48, straight, low,
  };
}

export const handStrikes=['jab','cross','hookRight','slap','uppercut','hookLeft','backhand'];
export const closeStrikes=['bodyHook','slap','elbowTurn','shovelLeft','palmPush','backhand'];
export const movingStrikes=['stepJab','longCross','jab','shovelLeft'];
export const standingKicks=['kick','sideKick','leadKick','roundKick','pushKick'];
export function handGroup(speed,gap=Infinity) {
  if (gap<1.05) return 'close';
  return Math.abs(speed)>1.2?'moving':'hand';
}
// Keep a quick second strike on the opposite arm. A new encounter or a
// change of target resumes the normal set of attacks.
export function followThrough(prior,target,now,gap){
  if(!target || prior?.target!==target || !prior.committed || !prior.point ||
    prior.touched===false || prior.profile.limb==='foot' || prior.clip==='palmPush' ||
    now-prior.started>prior.timing.seconds+.085)return null;
  if(prior.profile.side==='r')return gap>.83 ? 'jab':'shovelLeft';
  return gap>.83 ? 'cross':'hookRight';
}

const choices={heavy:['bodyHook','uppercut','longCross'],hand:handStrikes,close:closeStrikes,moving:movingStrikes,kick:standingKicks,low:['lowKick','lowSweep'],roof:['stompRight','stompLeft']};

export function nextStrike(actor,group) {
  const counts=actor.strikeCounts ??= {};
  const options=choices[group], index=counts[group] || 0;
  counts[group]=(index+1)%options.length;
  return options[index];
}

// Only motion into the strike contributes to its drive. A sprint away
// or sideways used to be worth the same as running into the receiver.
export function closingSpeed(p,target){
  const dx=target?.x-p.x,dz=target?.z-p.z,gap=Math.hypot(dx,dz);
  if(!gap)return 0;
  return Math.min(8,((p.velocityX||0)*dx+(p.velocityZ||0)*dz)/gap);
}

const weight={
  jab:.78,stepJab:.94,cross:1.09,longCross:1.13,bodyHook:1.02,
  hookLeft:1.06,hookRight:1.12,shovelLeft:1.03,uppercut:1.09,
  backhand:.76,slap:.58,palmPush:.88,elbowTurn:1.12
};
// Relative to a planted, straight punch at a stationary adult. The
// distance actually covered during the plant matters at long range.
// Avoid amplifying a heavy strike twice.
export function transfer(action,target){
  if(!action?.clip)return 1;
  const profile=action.profile;
  const plant=profile?.step?Math.min(1,(action.stepped||0)/profile.step):0;
  const load=1+.13*plant+.055*Math.max(-3,Math.min(1.5,action.momentum||0));
  const bulk=Math.max(.8,Math.min(1.25,(target.look?.height||1.76)/1.76*(target.look?.build||1)));
  const intent=action.heavy?1:weight[action.clip]??1;
  return intent*load/Math.sqrt(bulk);
}

// Compress at contact for a fraction of a second, locally on this rig.
// Recover on the original clock. No global slow motion or input delay.
export function recoveryAge(action,age){
  const {timing}=action,t=age-timing.contact;
  if(!action.landed || t<=0 || t>=timing.seconds-timing.contact)return age;
  const rest=timing.seconds-timing.contact;
  const press=action.heavy || action.profile.limb==='foot'?.052:.032;
  return timing.contact+Math.max(0,t-press)*rest/(rest-press);
}
