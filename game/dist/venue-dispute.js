import {roomHasSight,roomUnderFire} from './room.js';
import {fleeShop,roomOccupantHit} from './shop-life.js';
import {shopWitness} from './witness-phone.js';
import {stepInside,recoil} from './venue-fight.js';
import {temperament} from './street-threat.js';
import {staffName} from './guest-check.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const available=p=>p && !p.dead && !p.gone && !p.escape && !p.reaction && !p.wound && !p.calling?.active;
const employee=(v,p)=>v.clerk===p || v.plan.staff?.includes(p.spot) || p.serviceOwner || p.dj || p.piano;
const leaveIt='Let’s leave it. I was out of line.';
const stepOut='All right. Let’s step outside.';
const stayIn='Right here, then.';
const askHelp='Could someone give us a hand over here?';
const callOff='I’m done. Neither of us needs this.';
const choices={positive:'Back down',negative:'Step outside',threaten:false};
const here={positive:'Call it off',negative:'Push them',threaten:false};

function bystander(view,person){
  let best=null,d=11;
  for(const a of view.actors||[]){
    if(!available(a) || a===person || a.dj || a.piano || !employee(view,a))continue;
    const gap=distance(a,person);
    if(gap<d && roomHasSight(view,a,person)){
      best=a;d=gap;
    }
  }
  return best;
}

const warning=[
  'You two, take it outside. I’m not cleaning up another mess.',
  'Either sit down and cool off or go outside. Both of you.',
  'I’ve got a room full of people here. Take it outside.',
  'Easy. You want to argue, do it out on the sidewalk.'
];
const objections=[
  'I’ve had a long day. I’m not getting into this with you.',
  'You can have the table. I’m going.',
  'I’m getting up now. Please don’t follow me.',
  'I came here to get away from people like you.'
];
const offer=[
  'You’ve got plenty to say in here. Want to step outside?',
  'Let’s take a walk. Out front. Just us.',
  'You want to keep going? There’s a whole sidewalk out there.',
  'Look, we can drop this right now. Or we can take it outside.'
];
const cool=[
  'Good. Let’s give each other some space.',
  'Okay. I was about to do something stupid too.',
  'All right. I’m still mad. Give me a few minutes.',
  'We’re done, then. Enjoy your night.'
];
const outside=[
  'Fine. I’ll meet you out front.',
  'Don’t make a scene in here. Come on.',
  'I’ll be outside. You can still walk away.',
  'After you. Or stay here if you change your mind.'
];
const defiant=[
  'In here? Fine. Get up.',
  'You really want everybody in here to see this?',
  'All right. Last chance to walk away.',
  'Fine by me. Back up.'
];
function line(d,lines){
  const i=(d.seed+d.count)%lines.length;
  return lines[i];
}
function resolution(ctx,player,text,calm=false){
  return {player,text,name:ctx.identity.name,event:calm?'repair':'ordinary',sharp:!calm,
    intent:calm?'apology':'provoke',result:calm?'greets':'objects'};
}

function diner(view,p){
  return view && ['eat','bar'].includes(view.plan.kind) && !view.closed && !view.handoff && !view.take &&
    p!==view.companion && !employee(view,p) && !p.post && !p.guest && !p.vehicleSeat &&
    !p.look?.child && (p.look?.height??1.75)>=1.52 && (p.visit?.view===view || view.actors?.includes(p));
}

// An argument belongs to a particular pair in a particular room. A prior
// breach can shorten someone's patience, but it never starts a fight by
// itself. The two live inputs are words here, physical blows in venue-melee.
export class VenueDisputes {
  constructor(sim){
    this.sim=sim;
    this.history=new WeakMap();
    this.current=null;
    this.pending=[];
  }

  staff(view,actor,text,priority=false){
    if(!actor || actor.dead || actor.gone || actor.escape)return;
    this.pending=this.pending.filter(s=>s.actor!==actor || s.view!==view);
    const row={view,actor,text,until:this.sim.elapsed+10};
    if(priority)this.pending.unshift(row);
    else this.pending.push(row);
    this.pending.length=Math.min(3,this.pending.length);
  }

  hear(){
    const sim=this.sim;
    while(this.pending.length){
      const {view,actor,text,until}=this.pending.shift();
      if(sim.elapsed>until || !available(actor) || sim.doorway!==view || !sim.room || distance(actor,sim.player)>13)continue;
      return {person:actor,turn:{name:staffName(view,actor),text}};
    }
  }

  offerFor(p){
    const d=this.current;
    if(!d || d.actor!==p || d.until<=this.sim.elapsed || this.sim.player.armed)return;
    if(d.phase==='inside' && !p.reaction && this.sim.doorway===d.view)return {...here,lines:[callOff,'That’s all you’ve got?']};
    if(d.phase==='waiting' && !this.sim.room)return {...here,lines:[callOff,'You still want to do this?']};
    if(d.phase==='offer' && this.sim.room && this.sim.doorway===d.view && available(p))
      return {...choices,lines:[leaveIt,stepOut,stayIn,...(available(d.staff)?[askHelp]:[])]};
  }

  // Called for street focus as well as typed lines. Avoid a stock
  // small-talk reply after somebody has already drawn a boundary.
  reply(p,ctx,kind,text){
    const options=this.offerFor(p);
    if(!options)return;
    const d=this.current,waiting=d.phase==='waiting',fighting=d.phase==='inside';
    const words=(text||'').toLowerCase().replace(/[’']/g,'');
    const help=text===askHelp && available(d.staff);
    const peace=help || ['greet','apology','defuse','compliment'].includes(kind) ||
      /\b(sorry|my bad|leave it|back down|truce|walk away|forget it|my fault|im done|no fight|cool off|never mind|peace|call it off)\b/.test(words);
    if(peace){
      if(help)this.staff(d.view,d.staff,'I heard you. Let’s get some distance between the two of you.',true);
      if(ctx.table){
        ctx.table.m.mood='wary';
        ctx.table.m.patience=0;
      }
      if(this.sim.seat && ctx.table?.together)this.sim.stand();
      this.end(d);
      return resolution(ctx,text||(waiting || fighting?callOff:leaveIt),help?'Fine. I’m going back to my business.':line(d,cool),true);
    }
    if(fighting && (kind==='provoke' || kind==='taunt' || text===options.lines[1])){
      d.ready=Math.min(d.ready,this.sim.elapsed+.2);
      return resolution(ctx,text||options.lines[1],'I gave you a chance to walk away.');
    }
    const inside=kind==='intimidate' || /\b(right here|inside|in here|bring it|do it here|lets fight)\b/.test(words);
    const agreed=kind==='taunt' || /\b(outside|out front|step out|lets go|sidewalk|take it out)\b/.test(words);
    if(!inside && !agreed && text!==options.lines[1])return;
    if(waiting){
      d.engage=true;
      return resolution(ctx,text||options.lines[1],'You’re the one who followed me out here.');
    }
    if(kind==='intimidate')this.sim.reputation?.harm('threat',this.sim.elapsed);
    if(this.sim.seat)this.sim.stand();
    this.depart(d,inside);
    if(inside){
      this.staff(d.view,d.staff,'No fighting in here! Both of you, knock it off!',true);
      const answer=line(d,defiant);
      return resolution(ctx,text||stayIn,!ctx.seated && answer===defiant[0]?defiant[2]:answer);
    }
    return resolution(ctx,text||stepOut,line(d,outside));
  }

  notice(p,ctx,turn){
    if(turn.event==='repair' && this.history.get(p)?.phase==='talk')this.history.delete(p);
    if(!turn.player || !ctx.room || !['insult','threat'].includes(turn.cue) || !available(p))return;
    const {sim}=this,view=sim.doorway;
    if(!sim.room || sim.player.armed || ctx.room!==view?.plan || !diner(view,p) ||
       ctx.character.guest || (ctx.character.age??21)<18 || distance(sim.player,p)>5 || !roomHasSight(view,sim.player,p))return;
    const {nerve,character:c,now}=ctx;
    let d=this.history.get(p);
    if(!d || d.view!==view || d.visit!==p.visit || d.last+28<now){
      d={actor:p,visit:p.visit,view,seed:c.seed,count:0,heat:0,phase:'talk',last:now};
      this.history.set(p,d);
    }
    if(d.phase!=='talk' || this.current && this.current!==d)return;
    d.heat=Math.max(0,d.heat-Math.max(0,now-d.last-9)*.12)+(turn.cue==='threat'?1.55:1);
    d.count++;d.last=now;
    const hot=nerve+.045*c.sensitivity-.055*c.planning;
    const limit=2+(c.warmth===2?.55:0)+(ctx.state.closeness>5?.65:0)+(hot<.4?.4:0);
    const friction=Math.min(.85,(ctx.table?.m.patience||0)*.31+.1*ctx.state.tension);
    if(d.count<2 || d.heat+friction<limit)return;
    d.staff=bystander(view,p);
    if(hot<.29 || ctx.state.dating || p.limp){
      let protest=line(d,objections);
      if(protest===objections[1] && (!ctx.table || ctx.table.counter))protest=objections[0];
      turn.text=turn.outcome?turn.text+' I’m leaving.':protest;
      this.staff(view,d.staff,'Hey. They said enough. Let them be.');
      this.history.delete(p);
      leave(view,p);
      turn.result='leaves';
      return;
    }
    d.phase='offer';d.until=now+22;
    this.current=d;
    turn.text=turn.outcome?turn.text+' Want to take this outside?':line(d,offer);
    this.staff(view,d.staff,line(d,warning));
  }

  // A threat isn't a police report. The house can refuse further service
  // once somebody swings, and an actual free witness can make the call.
  impact(actor,action){
    const {sim}=this,view=sim.doorway;
    if(!view || actor.gone || actor.dead || actor.guest ||
        !(view.actors.includes(actor) || view.visitors?.has(actor) || view.companion===actor))return false;
    const staff=bystander(view,actor);
    const d=this.current?.actor===actor?this.current:null;
    const defending=d?.phase==='inside' && d.hits>0 && !d.retaliated && !actor.reaction?.fall;
    const nearby=staff && roomHasSight(view,staff,sim.player);
    const first=!(view.serviceSuspendedUntil>sim.elapsed);
    if(nearby || employee(view,actor)){
      view.serviceSuspendedUntil=sim.elapsed+60;
      if(first && nearby)this.staff(view,staff,defending?'Break it up! Both of you, out!':
        'That’s it. You’re cut off. Get out of here!',true);
    }
    if(!defending){
      const reporter=nearby && shopWitness(view,actor,11,actor,staff);
      const notify=reporter && !(view.lastCall+10>sim.elapsed);
      if(notify)view.lastCall=sim.elapsed;
      // Do not call on every frame of a combination. The first report
      // still belongs to that witness and can be interrupted.
      if(notify || !(view.lastCall+10>sim.elapsed)){
        sim.offence('assault',{victim:actor,x:actor.x,z:actor.z,y:actor.y,
          localResponse:true,roomView:view,witnessReport:!!notify,reporter:notify?reporter:null,
          message:'A fight was reported inside '+view.plan.place.name+'.'});
      }else sim.reputation?.harm('assault',sim.elapsed,{target:actor});
    }else d.retaliated=true;

    if(d?.phase==='inside'){
      d.swing=null;d.path=null;d.ready=sim.elapsed+.82;
    }else if(d?.phase==='offer' || d?.phase==='leaving'){
      this.depart(d,true);
    }else if(!actor.escape && !this.current && diner(view,actor) && temperament(actor).nerve>=.465){
      const surprise=this.current={actor,view,seed:Math.floor(temperament(actor).quick*4096),count:0};
      this.depart(surprise,true);
    }else if(!actor.escape && !employee(view,actor) && actor!==view.companion){
      fleeShop(view,actor,.28);
    }
    roomOccupantHit(view,actor);
    recoil(actor,sim.player,action,sim.elapsed,sim.fitness?.impact);
    if(actor.visit)actor.roomImpact=true;
    if(actor.reaction.fall && this.current?.actor===actor)this.end(this.current);
    return true;
  }

  depart(d,inside){
    const {actor,view}=d;
    d.phase=inside?'inside':'leaving';
    d.until=this.sim.elapsed+(inside?13:36);
    d.ready=this.sim.elapsed+.8;
    actor.venueDuel=d;
    leave(view,actor);
    if(inside)d.advance=dt=>stepInside(d,this.sim,dt);
  }

  end(d){
    if(this.current===d)this.current=null;
    this.history.delete(d.actor);
    if(d.actor.venueDuel===d)delete d.actor.venueDuel;
    d.phase='over';
    this.pending=this.pending.filter(row=>row.actor!==d.staff || row.view!==d.view ||
      !warning.includes(row.text) && row.text!=='No fighting in here! Both of you, knock it off!');
    if(d.actor.escape)d.actor.escape.path=null;
    if(!d.actor.visit && d.actor.state==='wait')d.actor.returnFromTable=true;
  }

  step(){
    const d=this.current;
    if(!d)return;
    const {sim}=this,{actor,view}=d;
    if(d.until<sim.elapsed || actor.gone || actor.reaction && d.phase==='waiting' || actor.dead || actor.wound || sim.ending || sim.player.armed ||
       view.closed || view.handoff || roomUnderFire(view,sim.elapsed) || distance(actor,sim.player)>26 ||
       d.phase==='offer' && (!sim.room || sim.doorway!==view || !available(actor) || distance(actor,sim.player)>6)){
      this.end(d);
      return;
    }
    if(d.phase==='inside'){
      if(d.punches && !d.warned && available(d.staff) && roomHasSight(view,d.staff,actor)){
        d.warned=true;
        view.serviceSuspendedUntil=sim.elapsed+60;
      }
      if(view!==sim.doorway || !sim.room || (d.stalled||0)>2.25 || sim.player.mode!=='walk' || sim.player.cuffed || sim.player.reaction?.fall ||
         (d.hits||0)>=3 || actor.reaction?.fall || sim.police?.officers.some(o=>o.room===view && !o.dead && !o.reaction && distance(o,actor)<4.5)){
        this.end(d);
      }
      return;
    }
    if(d.phase!=='waiting')return;
    const p=sim.player;
    if(actor.state!=='wait' || actor.fear || d.outFor>19 || p.cuffed || p.reaction?.fall){
      this.end(d);
      return;
    }
    if(sim.room || !d.stopped || p.mode!=='walk' || Math.abs(actor.y-p.y)>1.35 ||
        distance(actor,p)>4.45 || !sim._hasSight(p,actor)){
      d.near=0;
      return;
    }
    // Leave time for both people to see one another and back down.
    if(!d.near)d.near=sim.elapsed;
    if(!d.engage && sim.elapsed-d.near<2.35)return;
    Object.assign(actor,{state:'fight',mad:9,attack:0,strikeDue:null,once:false,
      fightFrom:{x:actor.x,z:actor.z},stomach:2,fights:true});
    this.end(d);
  }
}

function leave(view,p){
  fleeShop(view,p,.24);
  if(!p.escape)return;
  p.escape.pace=1.62;p.escape.composed=true;
  if(!p.sitting)p.clip='idle';
}
