// Marks use world metres. Capture the last rendered handoff, including
// stacked dishes and partly extended arms, before an impulse clears carry.
export function rememberGrip(owner,point,heading,rotation=null,offset=0){
  if(!owner)return;
  const g=owner.grip??={};
  g.x=point.x;g.y=point.y;g.z=point.z;
  g.heading=heading;g.offset=offset;
  if(rotation){
    g.rotation??=rotation.clone();
    g.rotation.copy(rotation);
  }else g.rotation=null;
}

export const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
export const crouchAmount=s=>s.stage==='kneel'?smooth(s.progress):s.stage==='rise'?1-smooth(s.progress):1;

// One plan for the wrist, the brush and the dustpan lip. Each pass
// covers a strip of floor. The rag follows a wider overlapping zigzag.
export function cleaningStroke(spill){
  const worker=spill.worker,t=spill.progress,heading=worker.heading;
  const wiping=spill.stage==='wipe'||spill.wet && spill.stage==='rise';
  const gap=Math.hypot(spill.x-worker.x,spill.z-worker.z);
  const depth=Math.max(.33,Math.min(.524,gap));
  const stroke=wiping?t*3.5:Math.min(2.999,t*3);
  const sweep=stroke%1,pass=Math.floor(stroke);
  const blend=crouchAmount(spill);
  const pan={x:.205,z:depth};
  const brush=wiping?
    {x:.142*Math.cos(Math.PI*stroke*2),z:depth-.096+.192*t,h:0}:
    {x:-.19+.278*smooth(sweep/.69)-.278*smooth((sweep-.69)/.31),
      z:depth+(pass-1)*.089*(1-smooth(sweep/.69)),h:sweep<.69?0:.085*Math.sin(Math.PI*(sweep-.69)/.31)};
  return {wiping,pan,brush,heading,blend};
}
