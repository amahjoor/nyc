// The fingertip and the visible strip of the atlas share one curve.
// The screen stays where the reader left it, even if they look away or
// pocket the phone before the next drag. Time is local to this check.
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const span=.144*204/740;

// Reserve the hand's return to the lap. A plate arriving early can
// interrupt an ongoing drag. In that case stop at the line already
// visible, keeping the original deadline for choosing the stroke.
export function readerScroll(cue){
  const time=cue.screenTime??cue.time;
  const left=cue.left??Infinity;
  const deadline=time+(cue.plannedLeft??left)-.85;
  const at=Math.min(time,deadline,time+left-.65);
  return scrollPage(at,cue.rhythm??cue.seed,deadline-at);
}

export function scrollPage(time,rhythm,remaining=Infinity){
  const a=1.38+.57*rhythm;
  const b=a+1.64+.74*(1-rhythm);
  const c=b+2.18+.91*rhythm;
  const d=c+1.71+.72*(1-rhythm);
  const i=time<b-.51?0:time<c-.51?1:time<d-.51?2:3;
  const t=time-(i===0?a:i===1?b:i===2?c:d);
  const pace=(rhythm*5.1+i*.373)%1;
  const duration=.306+.254*pace;
  // Only the last stroke can run out of time. Keep the hand
  // hovering and the page at its previous position instead.
  const finish=t+remaining>=duration+.157;
  const glide=finish?ease(t/duration):0;
  const contact=finish?ease((t+.126)/.096)-ease((t-duration-.038)/.113):0;
  const hover=finish?ease((t+.47)/.326)-ease((t-duration-.161)/.339):0;
  const first=.51+.39*rhythm;
  const second=rhythm>.57?.22:1;
  const third=rhythm>.57?1:.47;
  const from=i===0?0:i===1?first:i===2?second:third;
  const to=i===0?first:i===1?second:i===2?third:.13+.3*rhythm;
  const panel=from+(to-from)*glide;
  const back=rhythm<.288;
  const up=(to>from)!==back;
  const y=(up?-.031:.009)+span*(panel-from)*(back?-1:1);
  const x=-.019+.017*pace+(up?.005:-.004)*glide;
  return {
    x:-.023+hover*(x+.023),y:-.022+hover*(y+.022),
    panel:back?1-panel:panel,contact,
    // A reader can stop in the air at any time, but completes the
    // current stroke if their finger has already touched the glass.
    free:finish && t>-.126 && t<duration+.157?time+duration+.157-t:time,
  };
}
