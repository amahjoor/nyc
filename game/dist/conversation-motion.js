// Match a listener in the visible crowd only. The actor still owns the
// simulation, errands, seat and path. A voiced exchange always wins. In a
// quiet café, a facing pair at the same table can take alternate turns.
import {responseMotion} from './dialogue-mood.js';
import {Vector3} from './vendor/three.module.min.js';
import {qaxis,qmul,qinv,qslerp} from './body.js';
import {limbFit} from './limb-fit.js';
import {clearStride} from './arm-swing.js';
import {fingerPose} from './hand-poses.js';

const {sin,cos,PI}=Math;
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
const pulse=(x,t,d)=>ease((x-t)/(.34*d))*(1-ease((x-t-.45*d)/(.55*d)));
const available=a=>!a.gone && !a.escape && !a.talkingTo && !a.reaction && !a.onPhone &&
  !a.preparation && !a.serviceOwner && !a.suspendCarry && !a.busPassenger && !a.onTransport &&
  !a.airborne && !a.grappled && !a.dead && !a.visit?.haircut && !a.replicaHaircut;

function across(a,b){
  if(a.room!==b.room || a.sitting!==b.sitting)return;
  const p=a.actor,q=b.actor;
  // Seats at separate tables can face each other across a narrow aisle.
  // Public benches without assigned tables still use distance and gaze.
  if(a.sitting && (p.diningTable??p.visit?.table)!==(q.diningTable??q.visit?.table))return;
  if(!a.sitting && (!p.run || p.run!==q.run))return;
  const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz);
  if(!(d>.8 && d<(a.sitting?1.85:2.03)) || Math.abs((p.y||0)-(q.y||0))>.25)return;
  const cosine=a.sitting?.72:.29;
  if((sin(p.heading)*dx+cos(p.heading)*dz)<cosine*d ||
      (sin(q.heading)*dx+cos(q.heading)*dz)>-cosine*d)return;
  return d;
}

export function createConversation(){
  let tick=0,now=0,dt=0,nextPairing=0;
  const memory=new WeakMap(),waiting=[];
  let player,where;
  function begin(step,visitor,room){
    player=visitor;where=room;
    dt=Math.min(.1,step);
    tick++;
    now+=dt;
    if(dt<=0 || now<nextPairing)return;
    nextPairing=now+.23;
    // Candidates register once per search and drop away the moment a
    // chair empties or a walker leaves. No global scan of distant crowds.
    for(const a of waiting){
      a.queued=false;
      if(a.tick<tick-1 || !available(a.actor))a.tick=-1;
      if(a.other && (a.tick===-1 || a.other.tick<tick-1 || !available(a.other.actor) || !across(a,a.other))){
        a.other.other=null;a.other=null;
      }
    }
    for(let i=0;i<waiting.length;i++){
      const a=waiting[i];
      if(a.tick<0 || a.other)continue;
      let best,d=Infinity;
      for(let j=i+1;j<waiting.length;j++){
        const b=waiting[j];
        if(b.tick<0 || b.other)continue;
        const score=across(a,b);
        if(score<d){best=b;d=score;}
      }
      if(!best)continue;
      const phase=now-a.seed*3.2;
      a.other=best;best.other=a;
      a.joined=best.joined=now;
      a.start=best.start=phase;
      a.first=true;best.first=false;
      a.length=best.length=8.1+3.4*best.seed;
    }
    waiting.length=0;
  }

  function visiting(actor,room){
    if(!player || where!==room)return false;
    const dx=player.x-actor.x,dz=player.z-actor.z,d=Math.hypot(dx,dz);
    return d>.6 && d<3.9 && sin(actor.heading)*dx+cos(actor.heading)*dz>d*.4;
  }

  function cue(actor,member,room,spoken,partner,company){
    partner??=actor.conversationBeat?.target;
    let state=memory.get(actor);
    const seated=!!actor.sitting;
    const candidate=!partner && available(actor) && (seated?
      actor.seat && !actor.seat.leaving && (actor.seat.weight??1)>.99:actor.state==='rest');
    const strolling=company?.group?.chat && !partner && !spoken && available(actor) &&
      available(company.friend) && actor.state==='walk' && company.friend.state==='walk' &&
      !actor.nearPass && !actor.trafficDodge && !actor.fear;
    const staff=actor.spot && !seated && !actor.spot.treadmill;
    if(!state && !candidate && !strolling && !spoken && !partner && !actor.talkingTo && !staff)return;
    if(!state){
      const seed=Math.abs(sin(member*56.13+(actor.phase||actor.x*.12+actor.z*.31||0))*1233.588)%1;
      state={actor,seed,side:seed<.28?1:-1,lift:0,lean:0,talk:0,hello:0,lastGreeting:-60,started:now,seen:false,tick:-1};
      memory.set(actor,state);
    }
    state.room=room;
    state.sitting=seated;
    if(candidate){
      state.tick=tick;
      if(!state.queued){waiting.push(state);state.queued=true;}
    }else if(state.other){state.other.other=null;state.other=null;}
    const other=state.other;
    if(other && !available(other.actor)){other.other=null;state.other=null;}
    const paired=!!state.other;
    const target=actor.talkingTo || partner || (strolling?company.friend:state.other?.actor);
    // Keep the same arm on the way down if a passer interrupts the turn.
    state.walking=!!strolling || (!target && !!state.walking && state.lift>.004);
    state.look=0;
    const seed=state.seed;
    const saying=responseMotion(state,actor,now,dt,spoken);
    const speaking=!!(spoken || saying);
    let talk=speaking?1:0,amplitude=0,nod=state.agree,beat=0,blend=0;
    if((paired || strolling) && !spoken){
      // Both walkers read the same clock, even when only one is in
      // view. It stops at a crossing or when they go single file.
      const pair=strolling?company.group:null;
      const first=pair?company.first:state.first;
      const length=pair?pair.length:state.length;
      const age=pair?pair.time:now-state.joined;
      const clock=pair?age+length*pair.seed:now-state.start;
      const t=clock%length;
      const rhythm=pair?sin(Math.floor(clock/length)*2.31+pair.seed*4.2):0;
      const split=length*(.49+.069*rhythm);
      const from=first ? .16 : split;
      const to=first?split-length*.064:length*(.868-.051*rhythm);
      const u=t-from;
      talk=ease(u/.19)*ease((to-t)/.23)*ease(age/.43);
      const answer=t-(first?length*.79:split-length*.14);
      nod=sin(answer*11.6)*pulse(answer,-.08,.77);
      blend=pulse(u,.18,1.27)+.72*pulse(u,1.56,1.24);
      beat=sin(u*5.19+seed)*.79+sin(u*7.14)*.21;
      amplitude=talk*Math.max(0,.3+sin(19.4*u)*.32+.38*sin(13.3*u)+.15*cos(34*u));
      if(pair){
        // Brief sideways looks at a point of emphasis and the reply.
        // Between them, both walkers can look where they're going.
        const side=(target.x-actor.x)*cos(actor.heading)-(target.z-actor.z)*sin(actor.heading);
        state.toward=side>0?1:-1;
        const listen=first?split:.16;
        const exchange=rhythm>-.32 ? pulse(t,listen+.66+seed*.24,1.21) : 0;
        state.look=Math.max(exchange,pulse(u,.06+seed*.39,1.42+seed*.59),pulse(answer,-.81,1.56));
        blend*=.68+.19*seed;
      }
    }else if(speaking){
      if(!state.wasSpeaking)state.started=now;
      const u=(now-state.started)%(2.9+.69*seed);
      blend=.17+.81*pulse(u,-.15,1.17)+.55*pulse(u,1.15,.81);
      if(!spoken)amplitude=Math.max(0,.32+sin(19.4*u)*.32+.38*sin(13.3*u)+.15*cos(34*u));
      beat=.62*sin(u*6.52)+Math.min(1,Math.abs(spoken?.[0]??amplitude)*2.3)*.38;
    }
    state.wasSpeaking=speaking;
    // A single acknowledgement per arrival at the counter. A restocked
    // shelf, a turned head or a blink cannot retrigger it every second.
    const watching=staff && visiting(actor,room) && available(actor) && !target && !spoken;
    if(watching && !state.seen && now-state.lastGreeting>13+seed*7)state.lastGreeting=now;
    state.seen=!!watching;
    const elapsed=now-state.lastGreeting;
    const hello=staff && !target && !spoken && seed<.61?pulse(elapsed,.24,1.17):0;
    const follow=(from,want,rate)=>from+(want-from)*(1-Math.exp(-dt*rate));
    const ward=state.guarded*(.23+.66*pulse(now-state.listened,.08,1.47));
    const amount=Math.min(1,hello+blend*talk+ward);
    state.lift=follow(state.lift,amount,amount>state.lift?7.8:5.6);
    const lean=strolling ? .1+.72*state.look : target ? (talk ? .87 : .36) : 0;
    state.lean=follow(state.lean,lean+.19*state.warm-.48*state.guarded-.78*state.recoil,5);
    state.hello=follow(state.hello,hello,8.1);
    state.talk=follow(state.talk,talk,8);
    state.beat=follow(state.beat||0,beat,13);
    state.nod=nod;
    state.target=target;
    state.mouth=amplitude;
    state.wave=sin(11.6*elapsed)*hello;
    state.accent=sin(now*(3.14+seed)+13*seed);
    if(target || state.lean>.01 || state.lift>.005 || spoken)return state;
  }
  // Only a pair in the most recent pose can start an audible exchange.
  // Once started it can continue behind the listener.
  function tableMate(actor){
    const a=memory.get(actor),b=a?.other;
    if(b && a.sitting && a.tick===tick && b.tick===tick && b.other===a &&
      actor.diningTable && actor.diningTable===b.actor.diningTable)return b.actor;
  }
  return {begin,cue,tableMate};
}

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const neutral=[0,Math.SQRT1_2,Math.SQRT1_2,0];

// A weight shift into the listener leads the hand. The palm opens as it
// rises and relaxes from the little finger inward while the elbow drops.
export function gesture(rig,pose,cue,holding=false,weight=1){
  if(!cue || weight<=0)return;
  const {seed,beat,accent,wave}=cue;
  const side=holding?-1:cue.walking?cue.toward:cue.side,key=side>0?'l':'r';
  const s=rig.stride||1,chain=limbFit(rig,pose);
  const lift=weight*cue.lift,lean=weight*cue.lean;
  function rotate(name,axis,amount){
    const id=rig.index.get(name),q=chain.frame(rig.bones[id].parent).q;
    pose.q[id]=qmul(qmul(qmul(qinv(q),qaxis(axis,amount)),q),pose.q[id]);
  }
  rotate('spine_02',X,(.044+.024*accent)*lean+.022*lift);
  rotate('spine_03',Y,cue.walking?cue.toward*.135*lean:side*(.031*accent*lean-.074*lift));
  rotate('spine_03',Z,side*(.015*lean+.042*lift));
  if(lift<.004)return;
  const upper=rig.index.get('upperarm_'+key),elbow=rig.index.get('lowerarm_'+key),hand=rig.index.get('hand_'+key);
  const original=[upper,elbow,hand].map(i=>pose.q[i]);
  const greet=Math.max(ease(cue.hello*1.42),.68*(cue.guarded||0));
  const pinch=seed>.64;
  const outward=side*(.017+.047*accent+.087*greet+.041*wave);
  const raised=(cue.sitting?-.128:-.197)+.121*seed+.056*beat+.13*greet;
  const forward=(cue.sitting?.255:.314)+.048*beat-.077*greet;
  const goal=chain.frame(upper).p.add(new Vector3(outward*s,raised*s,forward*s));
  const open=.57+.42*accent;
  const pitch=-.15-.156*beat-.963*greet;
  const roll=side*(greet*1.148-(1-greet)*(.27+open*.97));
  const q=qmul(qaxis(Y,side*(.078*accent-.34+.22*wave)),
    qmul(qaxis(X,pitch),qmul(qaxis(Z,roll),neutral)));
  chain.solve(upper,elbow,hand,goal,q,new Vector3(side*(.49+.34*seed),-1,-.35));
  chain.pronate(elbow,hand);
  for(const [k,id] of [upper,elbow,hand].entries())pose.q[id]=qslerp(original[k],pose.q[id],lift);
  const shape=fingerPose(rig,pinch?'point':'support',key);
  const curl=fingerPose(rig,'ball',key);
  const flex=(1-greet)*(.18+.19*(1-accent));
  for(let k=0;k<shape.length;k++){
    const [id,opened]=shape[k];
    pose.q[id]=qslerp(pose.q[id],qslerp(opened,curl[k][1],flex),lift);
  }
  // The hand can pass through a rising knee halfway between the
  // arm swing and the gesture even when both end poses are clear.
  if(cue.walking)clearStride(rig,pose,chain,key,ease(lift*6));
}
