import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {populateShop,inviteCustomer,stepRoomInjury,fleeShop} from '../dist/shop-life.js';
import {receiveImpulse} from '../dist/character-physics.js';
import {stepServiceJobs,startCounterOrder,done,ask} from '../dist/facility-visits.js';
import {roomPoint,roomLocal} from '../dist/room.js';
import {ShopDoor} from '../dist/room.js';
import {updateClerk} from '../dist/register.js';
import {Simulation} from '../dist/simulation.js';

function room(kind,width=8,x=0,build=false) {
  const plan=planRoom({place:{id:kind,kind,name:kind,x,z:0},x,z:0,width,tx:1,tz:0,nx:0,nz:1},(x,z)=>z<0 && z>-12);
  assert.ok(plan);
  const group=build?buildRoom(plan):{userData:{updateTill(){}}};
  const view={plan,group,floor:2,door:new ShopDoor(),actors:[],occupied:new Set()};
  populateShop(view);
  const player={mode:'walk',x:0,z:2,y:2,velocityX:7,velocityZ:0};
  const sim={player,room:plan,doorway:view,elapsed:20,bystanders:[],police:{fieldOfficers:[]}};
  return {view,sim};
}

function bump(sim,person,a=0){
  const nx=-Math.cos(a),nz=-Math.sin(a);
  sim.player.velocityX=-nx*7;sim.player.velocityZ=-nz*7;
  Simulation.prototype._bumpPerson.call(sim,{person,nx,nz});
}
const work={isClosed:()=>false};

test('a hard bump gives the regular their own chair back from either side of the table',()=>{
  for(const [kind,index] of [['bar',0],['coffee',4],['library',2],['bakery',2]])for(let i=0;i<8;i++){
    const {view,sim}=room(kind,7+index%4,1.4*index);
    const cast=view.actors.filter(p=>p.sitting),a=cast[index%cast.length];
    const {seat,x,z,heading}=a;
    bump(sim,a,i*Math.PI/4);
    assert.ok(a.reaction?.fall && !a.sitting && view.occupied.has(seat));
    let halfway=false;
    for(let j=0;j<300 && a.backToSeat;j++){
      sim.elapsed+=.05;
      const px=a.x,pz=a.z;
      updateClerk(view,sim,0,0,.05,work);
      assert.ok(Math.hypot(a.x-px,a.z-pz)<.28,kind+' avoids snapping to the chair');
      if(a.seat?.weight>.1 && a.seat.weight<.9)halfway=true;
    }
    assert.ok(halfway && a.sitting && !a.backToSeat && a.seat===seat,kind+' completes the descent');
    assert.ok(Math.hypot(a.x-x,a.z-z)<.001 && Math.cos(a.heading-heading)>.99);
  }
});

test('an evacuation frees the original chair during recovery',()=>{
  const {view,sim}=room('coffee'),a=view.actors.find(p=>p.sitting);
  const seat=a.seat;
  bump(sim,a);
  assert.ok(view.occupied.has(seat));
  fleeShop(view,a,.3);
  assert.ok(!a.backToSeat && a.escape && !view.occupied.has(seat));
});

function runVisit(kind,a=0,block=false){
 const {sim,view}=room(kind,7,0,true),p={state:'walk',run:{},age:5,look:{pace:1.5},x:-.42,z:2,y:2,phase:0};
 let sales=0,seen=false,before,returned=0,delay,spot,prior;
 try{
  for(let i=0;i<3000;i++){
    sim.elapsed+=.05;view.door.step(.05);
    inviteCustomer(view,seen?[]:[p],sim.elapsed,()=>sales++);
    if(!p.visit)break;
    seen=true;
    const v=p.visit;
    if(!before && p.sitting && p.seat.weight===1 && v.phase!=='sitting down'){
      before=v.task;prior=p.seat;spot=v.spot;
      bump(sim,p,a);delay=i;
    }
    if(before && !returned){assert.equal(v.task,before);assert.ok(view.occupied.has(spot));}
    if(!stepRoomInjury(view,p,.05))v.step(p,.05,sim.elapsed,sim.player);
    if(before && !returned && !p.backToSeat){
      returned=i-delay;
      assert.ok(p.sitting && prior===p.seat && v.task===before);
    }
    if(block && before && i-delay<120)view.player={mode:'walk',x:prior.x,y:prior.y,z:prior.z};else view.player=null;
  }
  assert.ok(returned>=(block?120:1),kind+' waits for a clear path');
  assert.equal(sales,1);
  assert.equal(p.visit,null);
  assert.ok(!view.occupied.has(spot));
 }finally{view.group.userData.dispose();}
}

test('a visitor resumes the interrupted service, pays once and frees the chair on departure',()=>{
  for(const kind of ['american','chinese','coffee','pizza','bar','barber'])runVisit(kind,2,true);
});

test('a service interruption leaves movement to the fall and only surviving staff take new tickets',()=>{
  const {view,sim}=room('bakery',7);
  const clerk=view.clerk;
  const [x,z]=roomPoint(view.plan,clerk.spot.a-.66,clerk.spot.b);
  Object.assign(clerk,{x,z,dead:true,escape:null,returning:true});
  receiveImpulse(clerk,0,0,{fall:true,rest:Infinity});
  const ticket={employee:clerk};
  clerk.serviceOwner=ticket;
  view.actors=[clerk];
  const at=roomLocal(view.plan,clerk.x,clerk.z);
  done(ticket);
  // The gunfire timer and the service postponement can both expire
  // while a body is still present behind the counter.
  view.gunfireAt=15;
  for(let i=0;i<440;i++){
    sim.elapsed+=.05;
    stepRoomInjury(view,clerk,.05);
    stepServiceJobs(view,sim.elapsed);
  }
  const now=roomLocal(view.plan,clerk.x,clerk.z);
  assert.ok(Math.abs(now.a-at.a)<.08,JSON.stringify({at,now}));
  assert.ok(!clerk.returning && !clerk.chore && !clerk.serviceOwner);
  assert.equal(clerk.floor,view.floor);
  assert.equal(ask({view,room:view.plan}).next().value,null);
  assert.equal(startCounterOrder({...sim,shopping:{}},view,{basket:true}),false);
});

test('a short stumble pauses the trip back to the register and a recovered worker finishes it',()=>{
  const {view,sim}=room('bakery',7);
  const clerk=view.clerk;
  const [x,z]=roomPoint(view.plan,clerk.spot.a-.59,clerk.spot.b);
  Object.assign(clerk,{x,z,returning:true,reaction:{clip:'stumble',fall:false}});
  for(let i=0;i<16;i++)stepServiceJobs(view,sim.elapsed+=.05);
  assert.equal(clerk.x,x);assert.equal(clerk.z,z);
  assert.ok(clerk.returning);
  clerk.reaction=null;
  for(let i=0;i<160 && clerk.returning;i++)stepServiceJobs(view,sim.elapsed+=.05);
  const at=roomLocal(view.plan,clerk.x,clerk.z);
  assert.ok(!clerk.returning && Math.abs(at.a-clerk.spot.a)<.12);
});

test('a worker falls along a narrow run between a pastry case and the rack, away from the fixture',()=>{
  for(const skew of [-.2,0,.19]){
    const room={width:7,depth:3.6,x:2,z:-1,tx:1,tz:0,nx:0,nz:-1,skew,things:[
      {a:.395,b:2.047,w:4.65,d:.817,solid:true},
      {a:0,b:3.382,w:6.85,d:.389,solid:true}
    ]};
    for(let dir=0;dir<16;dir++){
      const angle=dir*Math.PI/8,[x,z]=roomPoint(room,.68,2.78);
      const a={x,y:2,z,heading:Math.PI*.8};
      const r=receiveImpulse(a,Math.sin(angle)*1.17,Math.cos(angle)*1.17,{fall:true,rest:Infinity});
      for(let frame=0;frame<75;frame++)stepRoomInjury({plan:room,floor:2},a,.025);
      const toward=a.heading+Math.atan2(r.side,r.forward);
      for(const reach of [-.5,0,.63,.89]){
        const p=roomLocal(room,a.x+reach*Math.sin(toward),a.z+reach*Math.cos(toward));
        assert.ok(p.b>=2.52 && p.b<=3.14,JSON.stringify({skew,dir,p,reach}));
      }
    }
  }
});

test('a sliding server stops at a chair even with a clear path for the pelvis',()=>{
  for(const skew of [0,.31,-.24])for(const yaw of [0,1.43])for(const side of [1,-1]){
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const chair={a:0,b:4,w:.53,d:.49,solid:true};
    const plan={x:341,z:128,width:7,depth:9,tx:c,tz:s,nx:s,nz:-c,skew,things:[chair]};
    const [x,z]=roomPoint(plan,-1.88*side,4);
    const person={x,y:11.34,z,heading:-.74};
    const r=receiveImpulse(person,8.1*side*c,8.1*side*s,{fall:true,rest:4,lift:1.65});
    for(let i=0;i<95;i++){
      stepRoomInjury({plan,floor:11.34},person,.028);
      const angle=person.heading+Math.atan2(r.side,r.forward);
      for(const reach of [0,.36,.58,.74,.93]){
        const p=roomLocal(plan,person.x+reach*Math.sin(angle),person.z+reach*Math.cos(angle));
        assert.ok(Math.abs(p.a)>.43 || Math.abs(p.b-4)>.41,JSON.stringify({p,skew,yaw,side,i,reach}));
      }
    }
    const travel=roomLocal(plan,person.x,person.z).a*side+1.88;
    assert.ok(travel>.42 && travel<.62,'retain motion until shoulder contact, got '+travel);
    assert.ok(Math.hypot(r.vx,r.vz)<.005);
  }
});
