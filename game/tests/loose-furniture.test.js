import test from 'node:test';
import assert from 'node:assert/strict';
import {StreetObjects} from '../dist/street-objects.js';
import {drivingCity} from './fixtures/parked-cab.js';

const chair=()=>({kind:'chair',id:'A',x:15.96,z:1.3,y:3,height:.87,radius:.209});
function run(items,n=480,hit=()=>null){
  for(let i=0;i<n;i++)items.step(1/120,hit,()=>3,i/120);
}

test('a walking nudge turns an upright chair and moves its contact across a cell boundary',()=>{
  const items=new StreetObjects(),body=chair();
  items.replace('cafe',[body]);
  const actor={mode:'walk'};
  const hit=items.contact(body.x-.38,body.z,.26,3,actor,0);
  const kept=items.strike(hit,actor,1.49,.85,false,0);
  assert.ok(kept>.84 && kept<1);
  run(items);
  const p=body.pose;
  assert.ok(p.settled && p.dx>.23 && p.dx<.61 && p.yaw<-.1);
  assert.equal(p.tilt,0);
  assert.equal(items.moving.size,0);
  assert.equal(items.contact(body.x,body.z,.01,3),null);
  assert.equal(items.contact(body.x+p.dx,body.z+p.dz,.01,3).body,body);
  assert.equal(items.strike({body,nx:1,nz:0},actor,.8,0,false,5),null,'leaving the chair alone');
});

test('a wall can catch a backrest and a streamed-out chair finishes tumbling and comes back at rest',()=>{
  for(const wall of [false,true]){
    const items=new StreetObjects(),body=chair();
    items.replace('row',[body]);
    items.strike({body,nx:-1,nz:0},{id:3},7,1,true,0);
    run(items,4);
    assert.ok(body.pose.air>0 && body.pose.tilt>0);
    if(wall){
      run(items,480,(x,z,r)=>x+r>16.98?{nx:-1,nz:0}:null);
      const tip=body.x+body.pose.dx+body.radius+Math.sin(body.pose.tilt)*body.height;
      assert.ok(tip<=17 && body.pose.tilt<Math.PI/2);
    }else{
      items.replace('row',[]);
      run(items);
      let drawn;
      items.replace('row',[{...chair(),draw:p=>drawn=p}]);
      assert.equal(drawn,body.pose);
      assert.equal(drawn.tilt,Math.PI/2);
      assert.equal(drawn.lift,body.radius);
    }
    assert.ok(body.pose.settled && !items.moving.size);
  }
});

test('cars scatter a whole row, including off-centre hits and a table pushed by its chairs',()=>{
  for(const speed of [3,4,8,20,30])for(const angle of [0,.65,1.57])for(const offset of [0,-.29,.95]){
    const sim=drivingCity({bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},roads:[],buildings:[],spawn:{x:0,z:0,angle:0}});
    sim.interact();
    const car=sim.vehicle;
    sim.cars=[car];Object.assign(car,{x:0,z:0,angle:0,speed,velocityZ:speed,velocityX:0});
    const bodies=[-.58,0,.58].map((d,i)=>({
      id:String(i),kind:i===1?'cafe-table':'chair',x:offset+d*Math.sin(angle),y:0,z:4+d*Math.cos(angle),
      height:i===1 ? .747:.87,radius:i===1 ? .275:.208
    }));
    sim.streetObjects.replace('patio',bodies);
    for(let i=0;i<390;i++)sim.step({},1/120);
    assert.ok(car.speed>speed*.87-1.21 && car.z>6,'no rigid wall or repeated snags');
    assert.ok(sim.streetObjects.damage.size);
    for(const {pose} of bodies)if(pose){
      assert.ok(pose.settled && Math.hypot(pose.dx,pose.dz)<15);
    }
    assert.ok(sim.moveEvents.length<8,'contact should not fire once per frame');
  }
});
