import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import { createStorefronts } from '../dist/storefronts.js';
import { planRoom } from '../dist/interiors.js';
import { roomPoint,roomLocal } from '../dist/room.js';
import { planShopEntrance,treadHeight,shopStairRoute,customerApproach } from '../dist/shop-entrance.js';
import { followRoute,roomWalkStep,yieldShopDoor } from '../dist/room-walk.js';
import {StreetObjects} from '../dist/street-objects.js';
import { Simulation } from '../dist/simulation.js';

function front(mirror,skew){
  const c=Math.cos(.64),s=Math.sin(.64);
  return {place:{id:'steps',kind:'chinese',name:'Hillside Kitchen',x:0,z:0},x:4,z:2,
    width:8,tx:mirror*c,tz:mirror*s,nx:-s,nz:c,skew};
}
function canvas(){return {getContext:()=>null};}

test('a planter pushed into the doorway blocks a new step but permits backing out',()=>{
  const plan={x:0,z:0,tx:1,tz:0,nx:0,nz:1,width:6,depth:8,things:[]};
  const streetObjects=new StreetObjects(),view={plan,streetObjects,floor:1};
  const person={x:0,y:1,z:1.53,look:{height:1.72}};
  const planter={id:1,kind:'patio-planter',x:0,z:1,y:1,radius:.21,height:.6};
  streetObjects.replace('patio',[planter]);
  roomWalkStep(view,person,0,-.5,.08,[]);
  assert.ok(person.z>=1.53);
  // A passing car has moved the planter against the shopper's back.
  streetObjects.replace('patio',[{...planter,z:1.61}]);
  roomWalkStep(view,person,0,0,.08,[]);
  assert.ok(person.z<1.5);
});

test('a customer waits for a safe approach if the only detour is in the road',()=>{
  for(const mirror of [-1,1]){
    const plan=front(mirror,.26),start={a:-2.85,b:-1.52};
    const [x,z]=roomPoint(plan,start.a,start.b);
    const [px,pz]=roomPoint(plan,-1.84+1.05*plan.skew,-1.05);
    const person={x,y:1,z},streetObjects=new StreetObjects();
    const occupied={id:1,kind:'patio-planter',x:px,z:pz,y:1,
      tx:plan.nx,tz:plan.nz,radius:.197,half:.391,height:.6};
    const view={plan,streetObjects,clearApproach:(x,z)=>roomLocal(plan,x,z).b> -1.89};
    streetObjects.replace('patio',[occupied]);
    assert.equal(customerApproach(view,person,start,true),null);
    view.clearApproach=(x,z)=>roomLocal(plan,x,z).b> -2.46;
    const route=customerApproach(view,person,start,true);
    assert.equal(route.length,2);
    const along=point=>point.a+point.b*plan.skew;
    assert.ok(Math.abs(along(route[0])-along(start))<.001);
    assert.ok(Math.abs(along(route[1]))<.001);
    streetObjects.replace('patio',[]);
    assert.ok(customerApproach(view,person,start,true).length<2);
  }
});

test('a player coming out gets the centre of the door, then the shopper can come in',()=>{
  for(const mirror of [-1,1]){
    const plan={...front(mirror,.28),depth:8,things:[]},floor=1;
    function at(a,b){
      const [x,z]=roomPoint(plan,a-plan.skew*b,b);
      return {x,z,y:floor};
    }
    const player={...at(.56,1.08),mode:'walk'};
    const view={plan,floor,player},actor={...at(-.06,-.35),look:{pace:1.3}};
    const task={phase:'entering',path:[{a:0,b:0},{a:0,b:1.8}],at:0};
    for(let i=0;i<60;i++)followRoute(view,actor,task,1/60);
    assert.equal(task.at,0);
    assert.ok(Math.hypot(actor.x-plan.x,actor.z-plan.z)>1);
    Object.assign(player,at(0,-.45));
    assert.ok(yieldShopDoor(view,actor,1/60));
    Object.assign(player,at(0,-1.8));
    for(let i=0;i<240 && task.at<task.path.length;i++)followRoute(view,actor,task,1/60);
    assert.equal(task.at,task.path.length);
    Object.assign(actor,at(.25,-.58));
    for(const pose of [at(-1,.7),{...at(.1,.8),y:floor+3},{...at(0,.8),mode:'car'}]){
      Object.assign(player,pose);
      assert.equal(yieldShopDoor(view,actor,1/60),false);
    }
  }
});

test('a shopper clears the near side of a passing runner without doubling back into them',()=>{
  for(const dir of [-1,1])for(const start of [.31,1.12,1.76]){
    const plan={x:0,z:0,tx:dir,tz:0,nx:0,nz:1,width:8,depth:8,things:[]};
    const player={x:-6*dir,z:.7,y:0,mode:'walk',velocityX:dir*8,velocityZ:0};
    const view={player,plan,floor:0},actor={x:0,y:0,z:start,look:{pace:1.35}};
    const route={phase:'entering',path:[{a:0,b:0},{a:0,b:1.3}],at:0};
    for(let i=0;i<100;i++){
      followRoute(view,actor,route,.05);
      assert.ok(Math.hypot(actor.x-player.x,actor.z-player.z)>.65);
      player.x+=player.velocityX*.05;
    }
    assert.equal(route.at,route.path.length);
  }
});

test('arrivals clear the landing for departing customers on straight and turning stairs',()=>{
  for(const sidewalk of [2,8]){
    const room={x:0,z:0,tx:1,tz:0,nx:0,nz:1,width:8,depth:8,things:[]};
    const groundAt=()=>0,entry=planShopEntrance(room,1,groundAt,(_x,z)=>z<sidewalk);
    const {stairs,floor}=entry;
    assert.equal(Boolean(stairs.turn),sidewalk===2);
    const start=roomLocal(room,...stairs.point(stairs.toe+.75,0));
    const stairsRoute=shopStairRoute(room,stairs,start);
    const inward={path:[...stairsRoute,{a:0,b:.5},{a:0,b:1.7}],phase:'entering',at:0};
    const outward={path:[...stairsRoute.toReversed(),start],phase:'back to sidewalk',at:0};
    const [x,z]=stairs.point(stairs.toe-.25,0);
    const arriving={x,z,y:.3,look:{pace:1.4},visit:{task:inward}};
    const departing={x:0,z:-.7,y:floor,look:{pace:1.4},visit:{task:outward}};
    const view={plan:room,floor,entry,groundAt,visitors:new Set([arriving,departing])};
    for(let i=0;i<600 && inward.at<inward.path.length;i++){
      followRoute(view,arriving,inward,1/60);
      if(followRoute(view,departing,outward,1/60))departing.visit=null;
    }
    assert.equal(departing.visit,null,'the departing customer reaches the sidewalk');
    assert.equal(inward.at,inward.path.length,'the arriving customer continues inside');
  }
});

test('a grounded walker climbs every rendered tread, pushes the door and walks down the same flight',()=>{
  for(const sidewalk of [2.05,7])for(const mirror of [-1,1]){
    const f=front(mirror,.22),floor=3.04;
    const out=(x,z)=>(x-f.x)*f.nx+(z-f.z)*f.nz;
    const ground=(x,z)=>1.12-out(x,z)*.074+(x-f.x)*f.tx*.021+(z-f.z)*f.tz*.021;
    const polygon=[[-6,0],[6,0],[6,14],[-6,14]].map(([a,b])=>roomPoint(f,a,b));
    let store;
    const sampleSurface=(x,z,opts)=>({elevation:Math.max(ground(x,z),opts?.mode==='walk'?store?.stepHeightAt(x,z,opts.referenceHeight)??-Infinity:-Infinity)});
    const sim=new Simulation({bounds:{minX:-65,maxX:65,minZ:-65,maxZ:65},spawn:{x:0,z:14,angle:0},roads:[],
      buildings:[{id:'b',polygon,holes:[]}],missionPoints:[],sampleSurface});
    const scene=new THREE.Scene(),fronts=[f];
    store=createStorefronts({scene,createCanvas:canvas,roomFor:planRoom,floorFor:()=>floor,groundAt:ground,
      clearApproach:(x,z)=>out(x,z)<sidewalk,physics:sim.streetObjects});
    try{
      store.update(fronts,f,13);
      const view=store.get(f.place.id),stairs=view.entry.stairs;
      assert.ok(stairs && stairs.count>8);
      assert.equal(stairs.turn===0,sidewalk===7);
      assert.equal(view.floor,floor);
      scene.updateMatrixWorld(true);
      const ray=new THREE.Raycaster(),mesh=view.entry.mesh,sampled=[];
      for(let i=0;i<stairs.count;i++){
        const along=i===0?0.1:stairs.landing+(i-.5)*stairs.tread;
        const [x,z]=stairs.point(along,0),h=store.stepHeightAt(x,z);
        ray.set(new THREE.Vector3(x,floor+3,z),new THREE.Vector3(0,-1,0));
        assert.ok(Math.abs(ray.intersectObject(mesh)[0].point.y-h)<.002);
        sampled.push(h);
      }
      const foot=stairs.point(stairs.toe+.22,0);
      Object.assign(sim.player,{x:foot[0],z:foot[1],y:ground(...foot),grounded:true,mode:'walk'});
      sim.doorway=view;
      const heights=new Set();
      function walk([x,z]){
        for(let i=0;i<480;i++){
          const p=sim.player, dx=x-p.x,dz=z-p.z;
          if(Math.hypot(dx,dz)<.038)return;
          const y=p.y;
          view.door.step(1/60);sim.step({moveX:dx*3,moveZ:dz*3},1/60);
          assert.ok(p.grounded,'steady footing');
          assert.ok(Math.abs(p.y-y)<.23,'one tread at a time');
          heights.add(p.y.toFixed(4));
        }
        assert.fail('walk stopped at '+JSON.stringify(roomLocal(f,sim.player.x,sim.player.z)));
      }
      walk(stairs.point(.06,0));walk(roomPoint(f,0,.72));
      assert.equal(sim.room?.place.id,f.place.id);
      assert.ok(sampled.every(h=>heights.has(h.toFixed(4))),'every tread was underfoot');
      heights.clear();
      walk(stairs.point(.06,0));walk(foot);
      assert.equal(sim.room,null);
      assert.ok(sampled.every(h=>heights.has(h.toFixed(4))));
      assert.ok(Math.abs(sim.player.y-ground(sim.player.x,sim.player.z))<.001);
      // A visiting pedestrian also turns onto the flight from the sidewalk.
      const guest={x:foot[0],z:foot[1],y:ground(...foot),look:{pace:1.4}};
      const start=roomLocal(f,guest.x,guest.z),way=shopStairRoute(f,stairs,start);
      for(const p of [...way,{a:0,b:.55},...way.reverse(),start]){
        const [wx,wz]=roomPoint(f,p.a,p.b);
        for(let i=0;i<400 && Math.hypot(wx-guest.x,wz-guest.z)>.01;i++){
          const before=guest.y;
          roomWalkStep(view,guest,wx,wz,.025,[]);
          assert.ok(Math.abs(guest.y-before)<.23);
        }
        assert.ok(Math.hypot(wx-guest.x,wz-guest.z)<.012);
      }
    }finally{store.dispose();}
    assert.equal(scene.children.length,0);
    assert.equal(sim.streetObjects.grid.size,0);
  }
});

test('level sills stay flush and narrowing a sidewalk refits the exterior of a closed shop',()=>{
  const f=front(1,0),ground=()=>4,scene=new THREE.Scene();
  let floor=4.06,walkWidth=8,frontageRoom=10,closed=false;
  const clear=(x,z)=>(x-f.x)*f.nx+(z-f.z)*f.nz<walkWidth && Math.abs((x-f.x)*f.tx+(z-f.z)*f.tz)<frontageRoom;
  const store=createStorefronts({createCanvas:canvas,scene,roomFor:planRoom,floorFor:()=>floor,groundAt:ground,clearApproach:clear,isClosed:()=>closed});
  const fronts=[f];
  try{
    store.update(fronts,f,12);
    assert.equal(store.get('steps').entry.stairs,null);
    floor=5.36;store.update(fronts,f,12,true,1);
    const first=store.get('steps').entry;
    assert.equal(first.stairs.turn,0);
    const mesh=first.mesh;let disposed=false;mesh.geometry.addEventListener('dispose',()=>{disposed=true;});
    const count=first.stairs.count;walkWidth=3.57;frontageRoom=1.6;
    store.update(fronts,f,12,true,2);
    assert.equal(first.stairs.tread,.26);assert.equal(first.stairs.count,count);
    assert.ok(disposed);assert.notEqual(first.mesh,mesh);
    closed=true;walkWidth=1.7;frontageRoom=10;
    store.update(fronts,f,12,true,3,1);
    assert.ok(disposed);assert.equal(store.get('steps'),undefined);
    assert.notEqual(first.stairs.turn,0);
    assert.equal(store.stepHeightAt(...first.stairs.point(0,0)),floor);
    assert.ok(scene.getObjectByName('Shop entrance steps'));
    floor=4.07;store.update(fronts,f,12,true,4,1);
    assert.equal(scene.getObjectByName('Shop entrance steps'),undefined);
    const flush=planShopEntrance(f,8,ground,()=>false);
    assert.ok(flush.floor-ground()<.12);assert.equal(treadHeight(flush.stairs,f.x,f.z),null);
  }finally{store.dispose();}
});

test('a recessed entrance leaves walking clearance past the bottom step beside the neighboring wall',()=>{
  // Chinese Gourmet's 4.9 m frontage faces a sloping 3 m sidewalk. The wall
  // next door projects far enough that a person cannot round the downhill cheek.
  const f={...front(1,0),x:0,z:0,tx:1,tz:0,nx:0,nz:1,width:4.896};
  const ground=(x,z)=>14.667-.036*x-.17*z;
  const clear=(x,z)=>z<3.1 && !(x < -2.45 && z<.70);
  const {floor,stairs}=planShopEntrance(f,15.569,ground,clear);
  assert.equal(floor,15.569);assert.equal(stairs.turn,1);assert.equal(stairs.count,7);
  for(const t of [-.40,0,.40])assert.ok(clear(...stairs.point(stairs.toe+.5,t)));
});

test('the doorway keeps a sidestep inside until the walk to a seat is cancelled',()=>{
  for(const mirror of [-1,1])for(const interrupted of [false,true]){
    const plan={...front(mirror,-.42),depth:8,things:[]};
    const view={plan,floor:1};
    const [x,z]=roomPoint(plan,0,.036);
    const person={x,z,y:1,look:{height:1.72},visit:{task:{phase:'walking to seat'},interrupted}};
    const [dx,dz]=roomPoint(plan,0,-.32);
    roomWalkStep(view,person,dx,dz,.14,[]);
    assert.equal(roomLocal(plan,person.x,person.z).b<0,interrupted);
  }
});
