import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {populateShop,inviteCustomer,stepRoomInjury,fleeShop} from '../dist/shop-life.js';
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
