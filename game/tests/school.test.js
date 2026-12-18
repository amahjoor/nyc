import {Simulation} from '../dist/simulation.js';
import {roomLocal,roomPoint} from '../dist/room.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {schoolPlan} from '../dist/school-plan.js';
import {schoolSite} from '../dist/school-site.js';
import {schoolDoors,schoolDoorMotion} from '../dist/school-doors.js';

// Flood from the cross hall at just over the character radius. Check
// the last metre inside every door, not just the corridor outside.
function access(f,step=.28){
  const s=schoolSite(f),width=Math.floor(f.width/step),depth=Math.floor(f.depth/step);
  const ox=f.lo+step/2;
  const bad=[];
  for(let t of f.floors){
    const queue=[],marks=new Uint8Array(width*depth);
    const mark=(i,j)=>{
      if(i<0||j<0||j>=depth||i>=width)return;
      const key=j*width+i;if(marks[key])return;
      const a=ox+step*i,b=step*j;
      marks[key]=1;
      if(s.contact(a,b,.41,t.y,1.7))return;
      marks[key]=2;queue.push(key);
    };
    mark(Math.round((f.stair.mid-ox)/step),Math.round((f.cross.start+1.16)/step));
    for(let i=0;i<queue.length;i++){
      const el=queue[i],x=el%width,b=Math.floor(el/width);
      mark(x+1,b);mark(x-1,b);mark(x,b-1);mark(x,b+1);
    }
    function hit(a,b,name=0){
      const x=Math.round((a-ox)/step),z=Math.round(b/step);
      if(marks[z*width+x]!==2)bad.push([t.k,name,a.toFixed(1),b.toFixed(1)]);
    }
    if(!t.k)hit(0,.5,'entry');
    if(f.levels>1)for(let sign of [-1,1])if(sign<0?t.k!==f.levels-1:!!t.k){
      const a=f.stair.mid+sign*f.stair.half*.5;
      hit(a,f.stair.turn+.68,'stair');
    }
    for(let r of t.rooms){
      if(r.type==='gallery'||r.atrium)continue;
      const a=r.face===Math.PI/2?r.l+1:r.face===-Math.PI/2?r.r-1:r.center;
      const b=r.face===Math.PI?r.end-1:r.face===0?r.start+1:r.door;
      hit(a,b,r.id);
    }
  }
  return bad;
}

function building(width,depth,center=0,height=22,name='P.S. 130 Hernando de Soto',x=0){
  return {x,z:0,nx:0,nz:-1,tx:1,tz:0,width:Math.min(10,width-2*Math.abs(center)),
    place:{id:'school-'+x,name,x,z:0,kind:'school',bin:1003086},
    building:{id:'lot-'+x,height,polygon:[[x+center-width/2,0],[x+center+width/2,0],[x+center+width/2,depth],[x+center-width/2,depth]]}};
}
function schoolWalk(f,rate=60){
 const s=schoolSite(f),[x,z]=roomPoint(f,0,-2);
 let sim;
 sim=new Simulation({bounds:{minX:x-90,minZ:z-90,maxX:x+90,maxZ:z+90},roads:[],buildings:[f.building],spawn:{x,z,angle:f.stair.angle},sampleSurface:(x,z,opts)=>sim?.sites.surfaceAt(x,z,opts)??{elevation:f.street}});
 sim.sites.set([s]);sim.moves=true;sim.cars=[];
 const p=sim.player,S=f.stair;
 let max=0, flights=0;
 function walk(a,b,level){
   const [x,z]=roomPoint(f,a,b);
   for(let i=0;i<rate*17;i++){
     const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);
     if(d<.083)break;
     const y=p.y;
     sim.step({moveX:dx/Math.max(d,.36),moveZ:dz/Math.max(d,.36)},1/rate);
     max=Math.max(max,Math.abs(p.y-y));
     if(sim.fireFlight())flights++;
   }
   for(let i=0;i<rate*.37;i++)sim.step({},1/rate);
   const {a:va,b:vb}=roomLocal(f,p.x,p.z);
   if(Math.hypot(va-a,vb-b)>.23 || Math.abs(p.y-f.floor-level*f.rise)>.062)throw Error('Walk missed '+[a,b,level]+' at '+[va,vb,p.y-f.floor]);
 }
 const entry=S.mid-S.half*.5,exit=S.mid+S.half*.5,bottom=S.start-1.45,top=S.turn+.83;
 walk(0,bottom,0);
 for(let k=0;k<f.levels-1;k++){walk(entry,bottom,k);walk(entry,top,k+.5);walk(exit,top,k+.5);walk(exit,bottom,k+1);}
 for(let k=f.levels-1;k>=1;k--){walk(exit,bottom,k);walk(exit,top,k-.5);walk(entry,top,k-.5);walk(entry,bottom,k-1);}
 walk(0,bottom,0);walk(0,-2,(f.street-f.floor)/f.rise);
 return {max,flights};
}

test('campus levels occupy actual parcels and the two programs share common facilities',()=>{
  const front=building(56,34,0,29,'Chelsea Career and Technical');
  const sibling={...front,place:{...front.place,id:'z',name:'NYC iSchool'}};
  const f=schoolPlan(front,[front,sibling]);
  assert.equal(f.campus.length,2);
  assert.equal(f.style,'stone');
  assert.equal(f.program,'technical');
  assert.equal(f.levels,3);
  assert.ok(f.width>=50 && f.depth>32 && f.ceiling<front.building.height);
  assert.equal(f.floors[0].rooms.filter(r=>r.type==='gym').length,1);
  assert.equal(f.floors[1].rooms.filter(r=>r.atrium).length,1);
  assert.ok(f.floors[2].rooms.some(r=>r.type==='lab'));
  assert.ok(f.floors[1].seats.some(t=>t.y>4));
  assert.equal(schoolPlan(building(9,28)),undefined);
  assert.equal(schoolPlan(building(32,12)),undefined);
  assert.equal(schoolPlan(building(25,19,0,3)),undefined);
  assert.equal(schoolPlan(front,[],(x,z)=>Math.max(z-4,0)*.12),undefined);
});

test('nearly centred and corner school doors lead to all student spaces at full walking width',()=>{
  for(let i=0;i<54;i++){
    const w=14+(i*3.781)%46,d=15+(i*1.698)%22,c=(i*1257.31%2-1)*(w*.5-2.45);
    const f=schoolPlan(building(w,d,c,10.83+i%6,['Arts Academy','NYC Academy','PS 130'][i%3],i));
    assert.ok(f);
    assert.ok(f.floors[0].rooms.filter(r=>r.type==='hall'||r.type==='gym').length<=1);
    assert.deepEqual(access(f,.29),[],f.place.name+' at '+[w,d,c]);
  }
});

test('ascend both flights on each storey and descend to the original street without floating',()=>{
  for(const hz of [15,30,60,144]){
    const f=schoolPlan(building(52,17.31,1,25),[],(x,z)=>9.52+z*.017);
    const {flights,max}=schoolWalk(f,hz);
    assert.ok(flights>5*hz);
    assert.ok(max<.19);
  }
});

test('a ground-floor visitor cannot walk up the wrong side or cross through the stair rail',()=>{
  const f=schoolPlan(building(41,29)),s=schoolSite(f),t=f.stair;
  assert.ok(s.contact(t.mid+1,t.start-.09,.4,0,1.7));
  assert.ok(s.contact(t.mid,t.start+2,.4,1,1.7));
  assert.equal(s.contact(t.mid,t.turn+.66,.4,f.rise/2,1.7),null);
  assert.equal(s.floorAt(0,2,f.floor).elevation<f.floor,true);
  assert.ok(s.contact(0,.1,.8,0,1.7,{controlled:true}));
  assert.equal(s.contact(0,.1,.4,0,1.7),null);
  assert.ok(s.contact(0,.1,.4,f.rise,1.7));
});

test('window benches face into the upper hall and each player can stand up toward it',()=>{
  for(const angle of [0,.61,-1.79]){
    const front=building(54,28);
    const u=Math.cos(angle),v=Math.sin(angle);
    Object.assign(front,{tx:u,tz:v,nx:v,nz:-u});
    front.building.polygon=front.building.polygon.map(([x,z])=>[x*u-z*v,x*v+z*u]);
    const plan=schoolPlan(front),site=schoolSite(plan);
    const seats=plan.floors.flatMap(f=>f.seats).filter(s=>s.fixture.type==='bench' && !s.fixture.room);
    assert.ok(seats.length>0);
    for(const seat of seats){
      const end={x:seat.x+Math.sin(seat.heading)*.78,z:seat.z+Math.cos(seat.heading)*.78};
      const {b}=roomLocal(plan,end.x,end.z);
      assert.ok(b>seat.fixture.b+.77);
      assert.ok(site.clearSeatPath(seat,seat,end));
    }
  }
});

test('only the touched gate swings, stays off the walker, and closes after the threshold clears',()=>{
  const f=schoolPlan(building(54,28)),leaves=schoolDoors(f);
  const walk=schoolDoorMotion(f,leaves),[left,right]=leaves;
  const sim={player:{mode:'walk'}};
  function at(a,b,open=true){
    const [x,z]=roomPoint(f,a,b);
    Object.assign(sim.player,{x,z,y:f.street});
    walk(sim,1/60,open);
  }
  at(-2,-.6);at(-1,-.6);at(0,-.6);at(.8,-.6);at(.8,-.412);
  assert.ok(leaves.every(l=>!l.angle));
  at(.8,-.31);at(.8,-.16);at(.8,.1);
  assert.ok(right.angle>.5 && right.angle<1.57);
  assert.equal(left.angle,0);
  const before=right.angle;
  for(let i=0;i<150;i++)at(.8,.1);
  assert.ok(right.angle>=before);
  for(let i=0;i<182;i++)at(.8,2.27);
  assert.equal(right.angle,0);
  at(-.05,1);at(0,.01);
  assert.ok(right.angle<0 && left.angle<0 && left.angle*left.turn>0 && right.angle*right.turn<0);
  for(let i=0;i<162;i++)at(0,-2);
  at(0,-.1,false);
  assert.ok(leaves.every(l=>!l.angle));
});

test('a visitor pushes individual classroom leaves from either side, on their own floor only',()=>{
  const f=schoolPlan(building(54,34)),leaves=schoolDoors(f);
  const visitor={onlinePeer:'partner'},sim={player:{x:-300,z:-300}};
  const walk=schoolDoorMotion(f,leaves);
  assert.ok(leaves.some(l=>l.vertical));
  for(const leaf of leaves.filter(l=>!l.entry))for(const direction of [1,-1]){
    const u=leaf.hinge+leaf.dir*leaf.length*.48;
    const tick=dist=>{
      const v=leaf.wall+dist*direction;
      const [x,z]=leaf.vertical?roomPoint(f,v,u):roomPoint(f,u,v);
      walk(sim,.05,true,[{...visitor,x,z,y:f.floor+leaf.y}]);
    };
    tick(-1);tick(-.54);tick(.19);
    assert.ok(leaf.angle*direction>.4);
    assert.ok(leaves.every(l=>l===leaf || l.y===leaf.y || !l.angle));
    for(let i=0;i<54;i++)walk(sim,.05,true);
    assert.ok(leaves.every(l=>l.angle===0));
  }
});

function atRail(sign,storey,fromTurn){
  const f=schoolPlan(building(52,29)),site=schoolSite(f),S=f.stair;
  const a=S.mid-sign*.73,b=S.turn-fromTurn,[x,z]=roomPoint(f,a,b);
  let sim;
  sim=new Simulation({bounds:{minX:-90,minZ:-90,maxX:90,maxZ:90},roads:[],buildings:[f.building],
    spawn:{x,z,angle:0},sampleSurface:(x,z,opts)=>sim?.sites.surfaceAt(x,z,opts)??{elevation:f.street}});
  sim.sites.set([site]);sim.moves=true;sim.cars=[];
  const feet=f.floor+(storey+1)*f.rise-.3;
  const y=site.floorAt(a,b,feet).elevation;
  Object.assign(sim.player,{x,y,z,grounded:true});
  return {sim,f,site,a,b,y};
}

test('jumping across reachable school rails braces on the rail and lands on the opposite tread',()=>{
  for(const floor of [0,1])for(const [sign,gap] of [[1,.19],[-1,.19],[-1,1.1]]){
    const {sim,f,site,y}=atRail(sign,floor,gap),p=sim.player;
    sim.step({moveX:sign,handbrake:true},1/60);
    assert.equal(p.move?.kind,'vault',JSON.stringify({floor,sign,gap,y}));
    const {grip,to}=p.move;
    assert.ok((f.stair.mid-roomLocal(f,grip.x,grip.z).a)*sign>0);
    let high=y;
    for(let i=0;i<95;i++){
      sim.step({},1/60);high=Math.max(high,p.y);
      const {a,b}=roomLocal(f,p.x,p.z);
      if(Math.abs(a-f.stair.mid)<.43)assert.ok(!site.contact(a,b,.26,p.y-f.floor,1.3));
    }
    assert.ok(high>grip.y && p.grounded);
    assert.ok((roomLocal(f,p.x,p.z).a-f.stair.mid)*sign>.45);
    assert.ok(Math.abs(p.y-to.y)<.025);
  }
});

test('walking, a high return flight and an occupied landing do not start a rail vault',()=>{
  const {sim,f}=atRail(1,0,.56);
  for(let i=0;i<12;i++)sim.step({moveX:1},1/60);
  assert.ok(roomLocal(f,sim.player.x,sim.player.z).a<f.stair.mid-.47);
  const low=atRail(1,0,1.62);
  low.sim.step({moveX:1,handbrake:true},1/60);
  assert.notEqual(low.sim.player.move?.kind,'vault');
  const waiting=atRail(1,1,.15);
  waiting.sim.nearbyPeople=()=>[waiting.site.vault(waiting.a,waiting.b,waiting.y,1,0).to];
  waiting.sim.step({moveX:1,handbrake:true},1/60);
  assert.notEqual(waiting.sim.player.move?.kind,'vault');
});
