import {responseAppearance} from './human-cast.js';
import {needsTransport} from './incident-reports.js';
import {sendResponseCar,atResponseStop,parkResponseCar,leaveResponseStop} from './incident-vehicles.js';
import {pose,reachPosition,stepPace,workPosition} from './incident-walk.js';
import {carryAisle,carryStreet,handles,stepLitter,frameGrip} from './stretcher.js';
import {crewExits,stepCrewExit,finishExit} from './patrol-exit.js';
import {roomLocal} from './room.js';
import {aroundPeople,shopAisle} from './room-walk.js';
import {waitForTraffic} from './vehicle-path.js';
import {carPoint} from './car-door.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=v=>Math.max(0,Math.min(v,1));
const roles=(file,unit)=>unit==='investigation' ? file.units :
  unit==='medical'?['medical','medical']:['examiner','recovery'];

function stage(team,phase){
  team.phase=phase;team.time=0;
}

function danger(police,file){
  return police.stars && gap(police.lastKnown || police.sim.player,file)<65;
}

function dispatch(police,file,unit,patient) {
  const sim=police.sim,car=sendResponseCar(sim,file,unit);
  if(!car)return null;
  const looks=roles(file,unit).map((role,i)=>responseAppearance(car.id,i,role));
  car.driverAppearance=looks[0];car.partner=looks[1];
  return {file,unit,car,looks,phase:'driving',time:0,patient,people:[],started:sim.elapsed};
}

function getOut(police,team){
  const {sim}=police,{car,looks}=team;
  if(team.nextTry>sim.elapsed)return;
  const exits=crewExits(sim,car,looks.length===1?[-1]:[-1,1],police._nearbyPeople(car,5));
  if(!exits){
    team.nextTry=sim.elapsed+.6;
    return;
  }
  parkResponseCar(car);
  team.walkTime=36+gap(car,team.file)/1.45;
  for(const {x,y,z,side,exiting} of exits){
    const index=side>0?1:0,look=looks[index];
    team.people[index]={id:car.id+'-'+index,carId:car.id,x,y,z,exiting,board:exiting,
      look,heading:car.angle,angle:car.angle,speed:0,stride:0,phase:0,clip:'sit',time:0,
      unit:look.unit,responseRole:look.unit,health:100};
  }
  stage(team,'exiting');
}

function doorMotion(team,a,dt){
  const move=a.exiting;
  stepCrewExit(a,team.car,dt);
  a.heading=a.angle;
  const sitting=move.access.motion.slide>.4;
  pose(a,sitting?'sit':'reach',dt);
  a.sitting=sitting;
  if(!a.exiting && move.returning)a.boarded=true;
}

function orderEntry(team,sim){
  const {people,file:{view}}=team;
  team.first=people[0];
  if(!view || people.length<2)return;
  const aisle=shopAisle(view);
  const open=aroundPeople(view,[sim.player],{a:0,b:.5});
  function distanceFromDoor(a){
    let p={a:0,b:.5},d=0;
    const path=aisle.route(p,a.goal,open) || aisle.route(p,a.goal);
    for(const q of path||[]){d+=Math.hypot(p.a-q.a,p.b-q.b);p=q;}
    return d;
  }
  if(distanceFromDoor(people[1])>distanceFromDoor(people[0]))team.first=people[1];
}

function beginWork(police,team,patient){
  const {file,people,unit,car}=team;
  const view=file.view,site=patient || file.point;
  team.patient=patient;
  team.at={x:site.x,y:site.y,z:site.z};
  team.planning=null;team.path=null;
  const transport=unit!=='investigation';
  if(transport){
    // A player at the end of the counter can close an entire aisle.
    // Include that occupied spot without editing or caching it in the shop.
    const p=police.sim.player;
    let plan=view?.plan;
    if(plan && Math.abs(p.y-view.floor)<1.6){
      const at=roomLocal(plan,p.x,p.z);
      if(at.b>0 && at.b<plan.depth && Math.abs(at.a)<plan.width/2){
        plan={...plan,things:[...plan.things,{...at,w:.64,d:.64,solid:true}]};
      }
    }
    const aisle=view && carryAisle({plan},site);
    if(view && !aisle)return false;
    team.aisle=aisle;
    team.planning=carryStreet(police.sim,car,view?aisle.at(-1):site,!!view);
  }
  let first;
  for(const a of people){
    a.task=a.contact=null;
    const witness=police.sim.player;
    a.witness=a.unit==='homicide' && view && police.sim.doorway===view &&
      Math.abs(witness.y-view.floor)<1.4 && roomLocal(view.plan,witness.x,witness.z).b>0 && gap(site,witness)<10 ? witness : null;
    a.goal=workPosition(police,a,a.witness||site,view,first);
    if(!a.goal)return false;
    first??=a.goal;
    a.ready=false;a.footRoute=a.roomRoute=a.checkedApproach=null;
  }
  orderEntry(team,police.sim);
  stage(team,'approaching');
  return true;
}

function travel(police,team,dt){
  const {file,people,patient,unit,at}=team;
  if(team.planning){
    const result=team.planning.next();
    if(result.done){
      team.planning=null;
      if(result.value){
        team.path=team.aisle ? team.aisle.concat(result.value) : result.value;
        const spots=handles(team.path[0],file.view,(x,z)=>police.sim.groundHeight(x,z));
        for(let i=0;i<people.length;i++){
          people[i].goal=spots[i];
          people[i].roomRoute=null;
          people[i].ready=false;
        }
        orderEntry(team,police.sim);
      }
    }
  }
  const pace=unit==='medical'?2.72:1.62;
  const both=people.every(a=>a.ready);
  if(both && !team.planning){
    stage(team,'examining');return;
  }
  for(const a of people){
    // On a single-file approach the second position can block the first.
    // Let the person going furthest in clear the doorway before following.
    const wait=a!==team.first && (file.view?!team.first.room && team.time<18:team.time<.78);
    if(a.ready || wait){pose(a,'idle',dt,patient||at);continue;}
    if(a.witness && a.room===file.view && gap(a,a.witness)<1.63 &&
       shopAisle(file.view).clear(roomLocal(file.view.plan,a.x,a.z),roomLocal(file.view.plan,a.witness.x,a.witness.z),.08)){
      a.ready=true;pose(a,'idle',dt,a.witness);continue;
    }
    // Pick a free side of the counter at the threshold. Waiting for a
    // collision to reroute can trap a carrier in a single-file aisle once
    // their partner is at the opposite end.
    if(file.view && a.room===file.view && a.checkedApproach!==a.goal){
      a.checkedApproach=a.goal;
      const {sim}=police,player=sim.player;
      if(!a.witness && Math.abs(player.y-file.view.floor)<1.5){
        const at=roomLocal(file.view.plan,a.x,a.z);
        const open=aroundPeople(file.view,[player],at);
        const path=shopAisle(file.view).route(at,a.goal,open);
        if(path)a.roomRoute={goal:a.goal,open,path,until:sim.elapsed+18};
      }
    }
    const reach=team.path?.length ? .17 : .3;
    a.ready=reachPosition(police,a,a.goal,file.view,pace,dt,reach);
  }
}

function returnToCar(team){
  for(const a of team.people){
    a.ready=false;a.footRoute=a.roomRoute=null;
    a.task=a.contact=null;
  }
  stage(team,'returning');
}

function examine(police,team,dt) {
  const {file,unit,people,time,patient,at}=team;
  for(const [i,a] of people.entries()){
    const notes=unit==='investigation' && (file.units[i]!=='scene' && file.units[i]!=='collision');
    if(notes){
      a.task=time<2?'survey':time<5?'interview':'notes';
      pose(a,time<2?'idle':time<5?'talk':'reach',dt,a.witness || patient || at);
    }else{
      const camera=unit==='investigation' && (time<2 || time>6);
      a.task=camera?'photograph':unit==='investigation'?'evidence':unit==='medical'?'treat':'check';
      pose(a,camera?'reach':'crouch',dt,patient||at);
    }
  }
  if(time<(unit==='medical'?6.8:unit==='recovery'?4.8:8.3))return;
  if(unit==='investigation'){
    if(patient)(file.reviewed??=new Set()).add(patient);
    const more=file.patients.find(p=>needsTransport(p) && !file.reviewed?.has(p));
    if(more && beginWork(police,team,more))return;
    file.surveyed=police.sim.elapsed;
    returnToCar(team);return;
  }
  // If a narrow aisle will not take the full frame, leave the person
  // attended in place. Never remove someone on a failed route.
  if(!team.path || !needsTransport(patient) || gap(at,patient)>1.5){
    file.retry=police.sim.elapsed+45;
    returnToCar(team);return;
  }
  team.frame={...team.path.shift(),y:patient.y,lift:0,patient};
  stage(team,'lifting');
}

function takePatient(police,team) {
  const {patient,frame}=team;
  patient.transported=patient.gone=true;
  const i=police.downOfficers.indexOf(patient);
  if(i>=0)police.downOfficers.splice(i,1);
  if(team.file.handoff?.patient===patient){
    frame.figure=team.file.handoff.frame.figure;
    team.file.handoff=null;
  }
  frame.loaded=true;
}

function stepCarry(police,team,dt) {
  const {frame,people,patient,car,file,time}=team;
  let arrived=false;
  if(team.phase==='lifting'){
    if(!frame.loaded && !needsTransport(patient)){
      team.frame=null;returnToCar(team);return;
    }
    frame.lift=clamp((time-.52)/1.37);
    if(!frame.loaded && time>=.52)takePatient(police,team);
    if(frame.lift===1){
      for(const a of people){a.clip='idle';a.from=null;a.fade=0;}
      stage(team,'carrying');
    }
  }else if(team.phase==='carrying'){
    const next=team.path.find(p=>gap(frame,p)>2.12)||team.path.at(-1);
    const wait=next && people.some(a=>!a.room && waitForTraffic(police.sim,a,
      {x:a.x+next.x-frame.x,z:a.z+next.z-frame.z},1.34));
    if(!wait)arrived=stepLitter(frame,team.path,dt);
  }else{
    frame.load=clamp((time-.64)/1.96);
    car.rearAccess=clamp((3.25-time)/.58);
    if(time>3.25){
      team.frame=null;team.delivered=true;
      returnToCar(team);return;
    }
  }
  const {sim}=police;
  const spots=handles(frame,file.view,(x,z)=>sim.groundHeight(x,z));
  if(team.phase==='carrying' && gap(frame,car)<6)car.rearAccess=clamp((6-gap(frame,car))/1.45);
  frame.y=(spots[0].y+spots[1].y)/2;
  frame.tilt=Math.atan2(spots[0].y-spots[1].y,gap(spots[0],spots[1]));
  const grip=frameGrip(frame);
  for(const [i,a] of people.entries()){
    const prev={x:a.x,z:a.z},spot=spots[i],prior=file.view && roomLocal(file.view.plan,a.x,a.z);
    const k=team.phase==='lifting'?clamp(time/.36):1;
    a.x+=(spot.x-a.x)*k;a.z+=(spot.z-a.z)*k;a.y=spot.y;
    if(file.view){
      const view=file.view,skew=view.plan.skew||0;
      if(Math.abs(spot.b)<1.14)view.door?.push(prior.a+skew*prior.b,prior.b,spot.a+skew*spot.b,spot.b,.32,dt);
      if(spot.b<-.3)a.room=null;
    }
    a.task='carry';
    if(team.phase==='loading'){
      const off=carPoint(car,i?.79:-.79,-3.98-i*.44),away=clamp(time/.64);
      a.x+=(off.x-a.x)*away;a.z+=(off.z-a.z)*away;
    }
    a.contact={side:grip.side,forward:grip.forward,y:grip.y+(i?grip.rise:-grip.rise),
      engage:team.phase==='loading'?1-clamp(time/.52):clamp((time-.17)/.35)};
    if(team.phase==='carrying' || team.phase==='loading'){
      stepPace(a,prev,dt,team.phase==='loading'?car:frame);
    }else{
      pose(a,'crouch',dt,frame);
      // The standing pose rises at the same rate as the handles.
      if(frame.lift>0){
        a.from='idle';a.fromTime=a.time;
        a.fade=frame.lift*frame.lift*(3-2*frame.lift);
      }
    }
  }
  if(arrived)stage(team,'loading');
}

function board(police,team,dt) {
  for(const a of team.people){
    if(a.boarded)continue;
    if(a.exiting){doorMotion(team,a,dt);continue;}
    // If both seats share one usable door the far occupant slides
    // across the bench first, in the reverse order of the exits.
    if(!a.board.access.cross && team.people.some(other=>other.board.access.cross && !other.boarded)){
      pose(a,'idle',dt,team.car);continue;
    }
    const door=carPoint(team.car,a.board.access.end.x,a.board.access.end.z);
    if(reachPosition(police,a,door,null,1.78,dt,.25)){
      a.exiting=a.board;
      a.exiting.returning=true;a.exiting.delay=0;
    }
  }
  if(team.people.every(a=>a.boarded)){
    leaveResponseStop(team.car);
    team.finished=true;
  }
}

// An interrupted transfer stays exactly where the carriers set it down.
// The original crowd slot may already have been reused, so keep its look
// and the physical litter in a new dispatch record, without another crime.
function leaveLitter(police,team){
  const {frame,file,unit,patient}=team;
  if(!frame?.loaded || frame.load>=1)return;
  const now=police.sim.elapsed,{x,y,z,angle}=frame;
  const point={x,y,z},plan=file.view?.plan;
  const local=plan && roomLocal(plan,x,z);
  const view=local && local.b>=0 && local.b<=plan.depth && Math.abs(local.a)<plan.width*.5?file.view:null;
  const waiting={...point,look:patient.look,dead:patient.dead,reaction:patient.reaction};
  const id='transfer-'+ ++police._serial;
  const held={...frame,patient:waiting,lift:0,load:0};
  const handoff={frame:held,car:{id,x,y,z,angle},patient:waiting,unit,time:0,people:[]};
  if(police.cases.length>=12)police.cases.shift();
  police.cases.push({id,x:view?plan.x:x,z:view?plan.z:z,y,roomId:view?.plan.place.id,view,
    point,patients:[waiting],handoff,units:[],reported:now,opened:now,retry:now+10});
  team.frame=null;
}

function withdraw(police,team,dt){
  const {sim}=police;
  for(const a of team.people){
    if(a.boarded)continue;
    if(a.dead || a.absentUntil>sim.elapsed || a.downUntil>sim.elapsed){
      a.boarded=true;continue;
    }
    if(a.room){
      const {plan}=a.room;
      reachPosition(police,a,plan,null,2.9,dt);
      continue;
    }
    a.boarded=true;
    sim.moveEvents.push({kind:'responseExit',actor:a});
  }
  return team.people.every(a=>a.boarded);
}

// One examination car and one transport at a time. A second casualty
// stays at the scene until another actual van gets there.
export class IncidentResponse {
  constructor(police){
    this.police=police;
    this.people=[];
    this.teams=[];
    this.next=0;
  }

  schedule(){
    const police=this.police,{sim}=police, now=sim.elapsed;
    this.next=now+.75;
    if(this.teams.length>=2 || sim.onlineReplica || sim.subway?.belowStreet)return;
    for(const file of police.cases){
      if(now<file.retry || gap(sim.player,file)>145 || danger(police,file) ||
          this.teams.some(team=>team.file===file))continue;
      const patients=file.patients.filter(needsTransport);
      const alive=patients.find(p=>!p.dead);
      const review=file.units.length && !(file.surveyed>=file.reported);
      if(!alive && !review && !patients.length)continue;
      const unit=alive?'medical':review?'investigation':'recovery';
      if(now-file.reported<(alive?6:16) || this.teams.some(t=>(t.unit==='investigation')===(unit==='investigation')))continue;
      const patient=alive || patients[0];
      const team=dispatch(police,file,unit,patient);
      if(!team){file.retry=now+5;continue;}
      this.teams.push(team);this.next=now+4;
      return;
    }
  }

  stop(team){
    const {sim}=this.police,{car,file,people}=team;
    if(!team.finished && !car.controlled)car.siren=false;
    car.rearAccess=0;
    for(const a of people)finishExit(a,car);
    if(car._response){
      if(car._crewOut && !car.destroyed && !car.controlled && !car._driven && !car.slumped && !car.driverEjected && car._edge)
        leaveResponseStop(car);
      else {car._response=null;car._crewOut=false;}
    }
    if(!team.finished)file.retry=sim.elapsed+18;
    this.teams.splice(this.teams.indexOf(team),1);
  }

  step(dt){
    if(!(dt>0))return;
    const police=this.police,{sim}=police,now=sim.elapsed;
    if(now>=this.next && police.cases.length)this.schedule();
    if(!this.teams.length)return;
    for(let i=this.teams.length-1;i>=0;i--){
      const team=this.teams[i],{file,car,people,patient}=team;
      const far=gap(car,sim.player)>155 && gap(file,sim.player)>155;
      if(team.phase==='withdraw'){
        if(far || withdraw(police,team,dt))this.stop(team);
        continue;
      }
      if(far || !sim.cars.includes(car) || car.destroyed || car.controlled || car.onlineDriver || car._driven ||
         car.slumped || car.driverEjected || car.burningSince!=null || car._loose>0 ||
         people.some(a=>a.absentUntil>now || a.dead || a.downUntil>now)){
        if(!far && people.length){
          leaveLitter(police,team);
          for(const a of people){
            finishExit(a,car);a.task=a.contact=a.footRoute=a.roomRoute=null;
          }
          // A van without its driver cannot resume normal traffic.
          car._response=null;car.rearAccess=0;
          if(!car.controlled && !car.onlineDriver && !car._driven){
            car.siren=false;car.driverEjected=true;
          }
          stage(team,'withdraw');
          continue;
        }
        this.stop(team);continue;
      }
      team.time+=dt;
      const unsafe=danger(police,file);
      if(team.phase==='driving'){
        // A couple of full light cycles in real traffic can exceed two
        // minutes. Cancel a stalled approach, not one still making progress.
        if(!team.progress || gap(team.progress,car)>12){
          team.progress={x:car.x,z:car.z,at:now};
        }
        if(now-team.progress.at>90 || team.time>270 || !car._edge){
          if(car._edge)car._edge._blockedAt=now;
          this.stop(team);continue;
        }
        if(atResponseStop(car,dt) && !unsafe)getOut(police,team);
      }else if(team.phase==='exiting'){
        for(const a of people)if(a.exiting)doorMotion(team,a,dt);
        if(!people.some(a=>a.exiting) && !beginWork(police,team,patient)){
          file.retry=now+45;returnToCar(team);
        }
      }else if(team.phase==='returning'){
        board(police,team,dt);
        if(team.finished || (team.time>65 && gap(car,sim.player)>65))this.stop(team);
      }else if(team.frame)stepCarry(police,team,dt);
      else if(unsafe || team.time>team.walkTime || (patient && !needsTransport(patient)) ||
        (team.unit==='medical' && patient?.dead)){
        file.retry=now+10;returnToCar(team);
      }else if(team.phase==='approaching')travel(police,team,dt);
      else examine(police,team,dt);
    }
    this.people.length=0;
    for(const team of this.teams)for(const a of team.people)if(!a.boarded)this.people.push(a);
  }
}
