import {walkingCompany} from './walking-pairs.js';
import {StreetPatrol} from './street-patrol.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const facing=(a,b,yaw)=>((b.x-a.x)*Math.sin(yaw)+(b.z-a.z)*Math.cos(yaw))/Math.max(.01,gap(a,b));
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const unfit=p=>p.dead || p.out || p.gone || p.reaction || p.visit || p.fear || p.grappled ||
  p.talkingTo || p.escape || p.limp || p.wound || p.driverCar || p.socialContact || p.airborne || p.patioStop ||
  p.busWait || p.carry || p.held || p.robbery || p.pest || p.conversationBeat;
const free=p=>p.state==='walk' && p.age>1.5 && p.look?.height>=1.58 && p.run?.depth>=1.55 &&
  !p.run.stair && !p.run.plaza && !p.hop && !p.roadDetour && !p.detour && !p.avoid &&
  !p.streetRole && !p.calling && !p.trafficDodge && !p.resident && !walkingCompany(p) && !unfit(p);

function pair(sim,crowd,yaw){
  const player=sim.player, available=[];
  for(const p of crowd.people){
    if(Math.abs(p.x-player.x)>27 || Math.abs(p.z-player.z)>27 || !free(p))continue;
    const d=gap(p,player);
    if(d<6 || d>27 || Math.abs(p.y-player.y)>2.7 || facing(player,p,yaw)<.59)continue;
    available.push(p);
  }
  let best,score=Infinity;
  for(const a of available)for(const b of available){
    if(a===b || a.run!==b.run || Math.abs(a.y-b.y)>.52)continue;
    const d=gap(a,b);
    if(d<1.1 || d>5.4)continue;
    const cost=Math.abs(gap(a,player)-11)+Math.abs(d-3)+5*(1-facing(player,a,yaw))-
      2*facing(a,b,a.heading);
    if(cost>=score || !sim._hasSight(a,b) || !sim._hasSight(player,b) || !sim._hasSight(player,a))continue;
    score=cost;
    best=[a,b];
  }
  return best;
}

function direct(person,face,clip=null){
  const role=person.streetRole;
  role.clip=clip;
  role.face=face && {x:face.x,z:face.z};
  role.run=0;
  role.walk=null;
}
function handset(seed,time,lift){
  return {seed,time,rose:seed<.29,lift,typing:0};
}

// Both hands reach the same point, independently of render order, rig
// height or actor heading. Only one participant ever draws the handset.
function exchange(from,to,seed,t){
  const amount=ease(t/.45)*ease((1-t)/.44);
  const x=(from.x+to.x)/2,z=(from.z+to.z)/2;
  const y=Math.min(from.y+from.look.height*.71,to.y+to.look.height*.71);
  for(const p of [from,to]){
    const dx=x-p.x,dz=z-p.z,c=Math.cos(p.heading),s=Math.sin(p.heading);
    const held=p===from?t<.5:t>=.5;
    p.streetRole.phone={...handset(seed,t,.72),grasp:amount,empty:!held,pocket:held?1:amount,
      goal:[dx*c-dz*s,y-p.y,dz*c+dx*s]};
  }
}

// At most one encounter. People retain their own collision, reaction,
// traffic and locomotion controllers and are never moved to a staging spot.
export class StreetEncounters {
  constructor(sim,crowd,{speak=()=>{},random=Math.random,neighborhood=()=>null}={}){
    this.sim=sim;
    this.crowd=crowd;
    this.random=random;
    this.speak=speak;
    this.neighborhood=neighborhood;
    this.pending=null;
    this.wait=65+80*random();
    this.active=null;
  }
  say(actor,...lines){
    if(gap(this.sim.player,actor)<32 && !this.sim.room)this.speak(actor,lines[Math.floor(this.random()*lines.length)]);
  }
  begin(yaw){
    const two=pair(this.sim,this.crowd,yaw);
    if(!two)return false;
    const [suspect,owner]=two;
    for(const p of two){
      p.streetRole={};
      p.walkCheck=p.pass=p.nearPass=null;
    }
    this.active={suspect,owner,patrol:new StreetPatrol(this.sim),seed:this.random(),demand:this.random()<.42,
      flight:3.4+this.random()*1.45,age:0,elapsed:0,stage:'approach',stolen:false,shouted:false};
    return true;
  }
  change(stage){
    this.active.stage=stage;
    this.active.elapsed=0;
  }
  finish(){
    const a=this.active;
    if(!a)return;
    if(a.call && !a.call.done){a.call.active=false;a.call.dropped=true;}
    if(a.patrol.access && a.patrol.access.t>a.patrol.access.T*.6)a.suspect.gone=true;
    a.patrol.close();
    for(const p of [a.owner,a.suspect]){
      delete p.streetRole;
      p.footRoute=null;p.blockedFor=0;
      p.walkCheck=null;
      if(!p.gone && p.state==='walk' && !p.roadDetour)this.crowd.resumeWalk(p);
    }
    this.active=null;
    this.wait=260+this.random()*310;
  }
  responding(car){return this.active?.patrol.car===car;}
  drive(car,dt){return this.active.patrol.drive(car,dt);}
  duty(o){
    const a=this.active;
    if(!a || !a.patrol.crew.includes(o))return null;
    const {stage,suspect,owner,patrol,lead}=a;
    if(lead && o!==lead)return {target:owner,hold:1.8,pace:2.8};
    if(stage==='board')return {target:suspect,hold:1.6,pace:1.2};
    if(stage==='escort')return {target:suspect,hold:.94,pace:2.2};
    if(stage==='cuff')return {target:suspect,hold:.72,pace:1.6,cuff:true};
    if(lead)return {target:suspect,hold:1.18,pace:2.3};
    const target=patrol.seen || patrol.report || owner;
    const partner=patrol.crew.length>1 && o===patrol.crew[1] && patrol.outOfSight>1.6;
    return partner ? {target:owner,hold:1.65,pace:3.5} : {target,hold:.89,pace:5.2};
  }

  signal(){
    const a=this.active;
    if(!a || a.helped || !['demand','take','run'].includes(a.stage))return 0;
    return (a.stolen?2:1)*(a.shouted?-1:1);
  }
  available(p,t,signal,yaw){
    if(!signal || !t || t.reaction || t.gone || t.dead || this.sim.heat || this.sim.room || this.sim.ending)return null;
    const d=gap(p,t);
    if(d>22 || d>2.7 && (signal<0 || facing(p,t,yaw)<.63) || Math.abs(p.y-t.y)>1.5 ||
        !this.sim._hasSight(p,t))return null;
    return d<=2.7 ? {touch:'STOP',label:Math.abs(signal)===2?'Demand the phone back':'Step in'} :
      {touch:'SHOUT',label:'Call out the thief'};
  }
  prompt(yaw){
    const p=this.sim.player;
    if(p.mode!=='walk' || this.sim.seat || p.water || p.armed || p.move || p.reaction || p.swing || p.grounded===false)return null;
    if(!this.sim.onlineReplica)return this.available(p,this.active?.suspect,this.signal(),yaw);
    const actor=this.neighborhood()?.actors.find(p=>p.streetRole?.signal);
    const ask=this.available(p,actor,actor?.streetRole.signal,yaw);
    return ask && {...ask,actor};
  }
  intervene(yaw){
    const prompt=this.prompt(yaw);
    if(!prompt)return false;
    if(prompt.actor){
      const view=this.neighborhood();
      view.send(['intervene',prompt.actor.sceneId,Math.sin(yaw),Math.cos(yaw),prompt.touch]);
      this.pending={actor:prompt.actor,id:view.id,expires:this.sim.elapsed+18};
      return true;
    }
    this.respond(prompt.touch,this.sim.player);
    return true;
  }
  assist(actor,source,yaw,touch){
    if(!this.active || actor!==this.active.suspect || !Number.isSafeInteger(source?.id) || source.id<=0 ||
      !Number.isFinite(yaw) || ![source.x,source.y,source.z].every(Number.isFinite))return false;
    const prompt=this.available(source,actor,this.signal(),yaw);
    if(!prompt || prompt.touch!==touch)return false;
    this.respond(touch,source);
    return true;
  }
  respond(touch,source){
    const a=this.active;
    const remote=source!==this.sim.player;
    const stop=()=>{
      a.helper=source;
      if(remote)a.helperId=source.id;
      this.standDown();
    };
    if(touch==='SHOUT'){
      a.shouted=true;
      a.hesitate=1.45;
      a.caller=source;
      if(!remote)this.sim._say('“Hey! Leave them alone!”');
      this.report(29);
      if(!a.stolen && this.random()<.58)stop();
    }else stop();
    a.suspect.streetRole.signal=this.signal();
  }
  standDown(){
    const a=this.active;
    a.helped=true;
    a.hesitate=0;
    if(!a.stolen){
      this.say(a.suspect,'All right! I’m going.','Take it easy. I’m out.');
      this.recovered();
    }else{
      this.say(a.suspect,'Okay. Take it back.','Easy. I’ll give it back.');
      this.change('recover');
    }
  }
  recovered(){
    const a=this.active;
    a.stolen=false;
    if(a.helperId)a.suspect.streetRole.credit=a.helperId;
    else if(a.helped)this.sim.reputation.help('intervene');
    this.change('thanks');
  }

  report(reach){
    const a=this.active;
    if(a.call || a.patrol.assigned)return;
    // The owner cannot call from the phone somebody just took.
    const p=a.owner;
    const witness=this.crowd.callIn(p.x,p.z,reach,{y:p.y,exclude:a.suspect});
    if(!witness)return;
    a.witness=witness;
    a.call=witness.calling;
    a.call.talk=3.6+this.random()*1.3;
  }
  updateReport(dt){
    const a=this.active,{patrol,suspect,owner,witness,call}=a;
    if(call && !call.dropped && !patrol.report){
      if(call.done){
        const p=gap(witness,suspect)<22 && this.sim._hasSight(witness,suspect)?suspect:owner;
        patrol.report={x:p.x,y:p.y,z:p.z};
        patrol.lookIn=0;
      }else if(witness.calling!==call || witness.gone || !this.crowd.people.includes(witness)){
        call.active=false;call.dropped=true;
      }else if(call.active && call.spoken>1.25 && !a.spoken){
        a.spoken=true;
        this.say(witness,'Yes, I’m here. Someone’s after their phone.','I can see them. It’s a robbery.');
      }
    }
    patrol.scan(dt,suspect,a.elapsed<2.5 && a.stage==='run' || a.stage==='take' || a.stage==='demand' || a.shouted);
    if(patrol.seen && !a.warned){
      const o=patrol.nearest(suspect);
      if(o){
        a.warned=true;
        this.say(o,'Police! Stop right there.','Stop! Let me see your hands.');
      }
    }
  }

  // Use the officer's path planner for short walks off the original
  // sidewalk, including the detour around the stopped patrol car.
  approach(p,goal,hold,pace){
    direct(p,goal);
    p.streetRole.walk=dt=>this.sim.police._streetStep(p,goal,Math.min(pace,Math.max(0,gap(p,goal)-hold)*4),dt);
  }
  step(dt,yaw,eligible=true){
    const sim=this.sim;
    if(this.pending){
      const view=sim.onlineReplica && this.neighborhood();
      const {actor,id,expires}=this.pending;
      if(!eligible || !view || id!==view.id || !view.actors.includes(actor) || sim.elapsed>expires)this.pending=null;
      else if(actor.streetRole?.credit===id){
        this.pending=null;
        sim.reputation.help('intervene');
        sim._say('The phone is safe. “Thank you for stepping in.”');
      }
    }
    if(!eligible || sim.onlineReplica || sim.heat>0 || sim.ending || sim.police.calls.length){
      this.finish();
      return;
    }
    if(!(dt>0))return;
    if(!this.active){
      if(sim.player.mode!=='walk' || sim.player.armed || sim.player.water || sim.room || sim.seat || (this.wait-=dt)>0)return;
      if(!this.begin(yaw)){this.wait=4+this.random()*5;return;}
    }
    const a=this.active,{suspect:s,owner:v,patrol,seed}=a;
    if([s,v].some(p=>!this.crowd.people.includes(p) || unfit(p) || !['walk','wait','cross','rest'].includes(p.state)) ||
       gap(s,sim.player)>92 || gap(v,sim.player)>92 || (a.age+=dt)>92){this.finish();return;}
    if(!(a.hesitate>0))a.elapsed+=dt;
    const d=gap(s,v);
    s.streetRole.phone=v.streetRole.phone=null;
    direct(v,s);
    direct(s,v);
    if(a.stage==='approach'){
      const time=a.elapsed;
      if(time>5.4){this.finish();return;}
      v.streetRole.phone={...handset(seed,a.age,ease(a.age/.65)),typing:ease(a.age-.5)};
      this.approach(s,v,.81,1.92);
      if(d<.94 && time>.92 && facing(s,v,s.heading)>.82 && facing(v,s,v.heading)>.82 && sim._hasSight(s,v)){
        this.change(a.demand?'demand':'take');
        if(a.demand)this.say(s,'Give me the phone. Now.','Hand it over. Don’t make a scene.');
      }
      return;
    }
    if(a.stage==='demand' || a.stage==='take' || a.stage==='run' || a.call && !a.lead && !a.call.dropped)this.updateReport(dt);
    if(a.lead && (!sim.police.officers.includes(a.lead) || a.lead.reaction || a.lead.dead)){
      this.finish();return;
    }
    const near=!a.lead && patrol.nearest(s);
    if(near && gap(near,s)<1.44 && !a.helped){
      a.lead=near;
      a.hesitate=0;
      this.change(a.stolen?'recover':'surrender');
    }
    if(a.hesitate>0){
      // Freeze the exchange as well as the feet during a shout.
      a.hesitate-=dt;
      direct(s,a.caller,'flinch');
      (a.stolen?s:v).streetRole.phone=handset(seed,a.age,a.stolen?.1:.65);
      return;
    }
    const time=a.elapsed;
    switch(a.stage){
      case 'demand':
        v.streetRole.phone=handset(seed,a.age,.74);
        s.streetRole.clip='guard';
        if(!a.attempted){a.attempted=true;this.report(16);}
        if(time>1.85)this.change('take');
        break;
      case 'take':
        if(d>1.2 || !sim._hasSight(s,v)){this.finish();return;}
        exchange(v,s,seed,time/.98);
        if(!a.demand && time>.49)v.streetRole.clip='flinch';
        if(time>=.49 && !a.stolen){
          a.stolen=true;
          this.say(v,'Hey! That’s my phone!','Stop! They took my phone!');
          if(!a.attempted && this.random()<.78)this.report(18);
        }
        if(time>=.98){
          s.way=s.s>v.s?1:-1;
          if((s.way>0?s.run.length-s.s:s.s)<6)s.way*=-1;
          this.change('run');
        }
        break;
      case 'run':
        s.streetRole.run=a.flight;
        s.streetRole.face=null;
        if(time<1.9)s.streetRole.phone={...handset(seed,a.age,.7*(1-ease(time/.65))),pocket:1-ease((time-1.4)/.5)};
        if(time<1.65)v.streetRole.clip=!a.demand && time<.18?'flinch':'talk';
        if(time>24 || time>11 && !patrol.assigned || time>14 && patrol.outOfSight>6)this.finish();
        break;
      case 'recover':
        s.streetRole.phone=handset(seed,a.age,.58);
        this.approach(v,s,.81,2.45);
        if(d<.95 && time>.52 && facing(s,v,s.heading)>.85 && facing(v,s,v.heading)>.85 && sim._hasSight(s,v))this.change('return');
        else if(time>10){if(a.lead)this.change('surrender');else this.finish();}
        break;
      case 'return':
        if(d>1.2 || !sim._hasSight(s,v)){this.finish();return;}
        exchange(s,v,seed,time/1.18);
        if(time>1.18)this.recovered();
        break;
      case 'thanks':
        direct(v,a.helper||a.lead,'talk');
        v.streetRole.phone={...handset(seed,a.age,.68*(1-ease((time-1)/.84))),pocket:1-ease((time-1.9)/.71)};
        if(!a.thanked && time>.55){
          this.say(v,'Thank you. My whole life’s on this thing.','I thought that was gone for good. Thank you.');
          a.thanked=true;
        }
        if(!a.lead){
          s.streetRole.run=2.8;
          s.streetRole.face=null;
        }
        if(time>2.7){if(a.lead)this.change('surrender');else this.finish();}
        break;
      case 'surrender':
        if(!a.thanked && !a.stolen)v.streetRole.phone={...handset(seed,a.age,1-ease(time)),pocket:1-ease((time-.9)/.46)};
        direct(s,a.lead,'handsUp');
        if(time>1.36 && gap(s,a.lead)<1.52)this.change('cuff');
        else if(time>5)this.finish();
        break;
      case 'cuff':
        direct(s,{x:2*s.x-a.lead.x,z:2*s.z-a.lead.z},time>.58?'cuffed':'handsUp');
        if(time>2.6)this.change('escort');
        break;
      case 'escort': {
        s.streetRole.escort=true;
        if(!patrol.car && time<5 && !a.tried){a.tried=true;patrol.dispatch(s);}
        if(!a.door && (a.retry=(a.retry??0)-dt)<=0){a.retry=.9;a.door=patrol.rearDoor(s);}
        if(a.door && patrol.car?._crewOut){
          const hold=gap(s,a.lead)>2.8;
          this.approach(s,a.door,.05,hold?0:1.46);
          if(gap(s,a.door)<.21 && !hold){
            if(patrol.load(s,a.door))this.change('board');
            else a.door=null;
          }
        }else s.streetRole.clip='cuffed';
        if(time>45)this.finish();
        break;
      }
      case 'board':
        s.streetRole.escort=false;
        s.streetRole.seated=true;
        if(!patrol.access || !sim.cars.includes(patrol.car) || !sim.police._available(patrol.car)){this.finish();return;}
        if(patrol.board(s,dt)){s.gone=true;this.finish();}
        break;
    }
    if(this.active)s.streetRole.signal=this.signal();
  }
}
