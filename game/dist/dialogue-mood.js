// A reaction belongs to one exchange. Keep it off the saved transcript and
// out of the simulation clock. The renderer blends from the prior pose.
export function reactToLine(person,turn){
  const frightened=turn.result==='leaves' || turn.intent==='intimidate' && turn.result!=='squares';
  const guarded=turn.sharp || turn.event==='hurt' || turn.result==='refuses';
  const warm=turn.commitment || turn.event==='mutual_flirt' || turn.event==='start_dating' || turn.event==='connection';
  const repair=turn.event==='repair';
  person.dialogueMood={
    ease:guarded?0:warm?1:repair?.52:0,
    guard:guarded?1:turn.event==='break_up'?.7:0,
    recoil:frightened?1:guarded?.36:0,
    duration:Math.min(6,.55+(turn.text?.length||0)*.049)
  };
}

export function responseMotion(state,actor,now,dt,spoken){
  const line=(actor.talkingTo || actor.conversationBeat)?actor.dialogueMood:null;
  if(state.listened==null || state.line!==line){
    state.line=line;
    state.listened=now;
    state.replyAt=null;
  }
  const elapsed=now-state.listened;
  const answering=line && (actor.conversationBeat?.answering || spoken || actor.talkingTo && elapsed>.22);
  if(answering && state.replyAt==null)state.replyAt=now;
  const age=state.replyAt==null?-1:now-state.replyAt;
  const fade=line?1-Math.min(1,Math.max(0,age-line.duration)/1.2):0;
  const weight=1-Math.exp(-dt*(line?8:5));
  const follow=(from,to)=>(from||0)+((to||0)*fade-(from||0))*weight;
  state.warm=follow(state.warm,line?.ease);
  state.guarded=follow(state.guarded,line?.guard);
  state.recoil=follow(state.recoil,line?.recoil);
  // Small, non-looping head movement while listening. An explanation can
  // last several seconds without the listener shaking their head forever.
  const u=elapsed*(1.12-.32*state.seed);
  const pulse=u<1.28?Math.sin(Math.PI*u/1.28)**2:0;
  state.shake=state.guarded*pulse*Math.sin(u*12.6)*.137;
  state.agree=state.warm*pulse*Math.sin(u*11)*.88;
  state.replyAge=age;
  return line && age>=0 && age<line.duration;
}
