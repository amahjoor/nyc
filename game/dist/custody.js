// Only a specific officer can take hold of the suspect. Choosing who
// closes the gap is separate from reaching, turning and securing wrists.
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const heading=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const CUFF_SECONDS=2;

export function releaseHold(police){
  if(police.gripOfficer)police.gripOfficer.cuffing=false;
  police.gripOfficer=null;
  police.gripSide=null;
  police.arrest=0;
}

export function resetCustody(police){
  releaseHold(police);
  police.surrendering=false;
  police.canSurrender=false;
  police.resisting=false;
  police.fightingUntil=0;
}

// Run on every physics tick. Do not accumulate a hold in the gaps
// between punches, or when a player is trying to move but boxed in.
export function custodyIntent(police,input){
  const sim=police.sim,p=sim.player;
  if(sim.ending?.kind==='busted')return;
  const striking=p.swing>0 || p.move?.kind==='kick' || p.fireWait>0 || input.grappling;
  if(striking)police.fightingUntil=sim.elapsed+.38;
  police.resisting=Boolean(striking || input.handbrake || Math.hypot(input.moveX,input.moveZ)>.22 ||
    Number.isFinite(input.aimYaw) || p.slide>0 || p.cover);
  const possible=police.state==='chase' && p.mode==='walk' && !p.water && !p.inPickup &&
    !p.move && !p.reaction && !sim.seat && !sim.ending && p.grounded!==false;
  police.canSurrender=possible && police.officers.some(o=>o.sees && !o.reaction && !o.dead &&
    !o.exiting && gap(o,p)<28 && police._assigned(o));
  const hands=police.canSurrender && Boolean(input.surrender) && !police.resisting && sim.elapsed>=police.fightingUntil;
  if(hands){
    p.armed=false;
    p.reloading=p.guard=0;
    p.stealth=false;
  }
  if(police.surrendering && !hands){
    releaseHold(police);
    police.fightingUntil=sim.elapsed+.32;
  }
  police.surrendering=hands;
}

function available(police){
  const sim=police.sim,p=sim.player;
  return police.state==='chase' && p.mode==='walk' && !sim.seat && !sim.ending && !p.water &&
    !p.inPickup && !p.move && !p.reaction && !p.armed && p.grounded!==false && !p.swing &&
    !police.resisting && sim.elapsed>=police.fightingUntil && Math.abs(p.speed||0)<.66;
}

function eligible(police,o){
  const stop=police.roadside,p=police.sim.player;
  return (!stop || stop.id===o.id && stop.stage==='cuff') && o.sees && !o.reaction && !o.dead &&
    !o.exiting && !o.airborne && !o.roomExit && !(o.health<=0) && police._assigned(o) &&
    Math.abs((o.y||0)-(p.y||0))<.5 && police._canReachSuspect(o);
}

export function chooseLead(police){
  if(police.sim.ending?.kind==='busted')return police.gripOfficer;
  if(!available(police))return null;
  const p=police.sim.player;
  if(police.gripOfficer && police.officers.includes(police.gripOfficer) &&
      gap(p,police.gripOfficer)<=1.01 && eligible(police,police.gripOfficer))return police.gripOfficer;
  let lead=null,nearest=police.surrendering?28:1.65;
  for(const officer of police.officers){
    const d=gap(p,officer);
    if(d>nearest || !eligible(police,officer))continue;
    lead=officer;nearest=d;
  }
  return lead;
}

export function stepCuffs(police,dt){
  const sim=police.sim,p=sim.player;
  const o=police.officers.find(o=>o.cuffing);
  if(!o || !available(police) || !eligible(police,o))return releaseHold(police);
  const facing=heading(o,p),d=gap(o,p);
  if(d>1.01 || Math.abs(delta(o.angle,facing))>.6 || Math.abs(o.speed||0)>1.32)return releaseHold(police);
  if(!sim.room && sim.isBlocked((o.x+p.x)*.5,(o.z+p.z)*.5,.085,
      {baseHeight:Math.max(o.y||0,p.y||0)+.55,height:.78}))return releaseHold(police);
  if(police.gripOfficer!==o){
    releaseHold(police);
    police.gripOfficer=o;
    police.gripSide=delta(p.angle,facing)<0?'r':'l';
  }
  const resistance=police.surrendering ? .71 : sim.fitness?.resistance??1;
  const turn=delta(p.angle,facing);
  if(police.arrest>.16)p.angle+=turn*(1-Math.exp(-dt*6));
  // Do not fast-forward the lock while either body is out of position.
  const ready=d<=.91 && Math.abs(turn)<.33;
  police.arrest=Math.min(ready?1:.63,police.arrest+dt/(CUFF_SECONDS*resistance));
  return police.arrest>=1;
}
