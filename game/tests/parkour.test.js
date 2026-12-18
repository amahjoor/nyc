import assert from 'node:assert/strict';
import test from 'node:test';
import {Simulation} from '../dist/simulation.js';
import {tryVault,stepMove} from '../dist/player-moves.js';

import {createShedMesh,SHED} from '../dist/sheds.js';
import {createStreetProps,SETBACK} from '../dist/street-props.js';
import {createStandMesh} from '../dist/stands.js';

function street(){
  const sim=new Simulation({bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},roads:[],buildings:[],spawn:{x:0,z:0,angle:0}});
  sim.cars=[];sim.moves=true;
  Object.assign(sim.player,{x:0,y:0,z:0,angle:0,grounded:true});
  return sim;
}

function advance(sim,seconds,controls={}){
  for(let i=0;i<Math.round(seconds*120);i++)sim.step(controls,1/120);
}

test('the same steel shelter sits overhead at street level and supports a climb from the pavement',()=>{
  const sim=street(),p=sim.player,ledges=sim.streetObjects.platforms;
  const props=createStreetProps({physics:sim.streetObjects,data:{shelters:[19.5,-4]}});
  props.update([{id:'walk',points:[[0,-4],[40,-4]],normals:[[0,1]],length:40,depth:3}],p);
  const z=-4-SETBACK.shelter;
  Object.assign(p,{x:19.5,z,y:0,angle:Math.PI});
  assert.equal(ledges.floor(p.x,p.z,0),null);
  assert.equal(tryVault(sim),false);
  advance(sim,.04,{handbrake:true});
  for(let i=0;i<130;i++){
    sim.step({},1/120);
    assert.ok(p.y+1.76<2.44);
  }
  assert.equal(p.y,0);
  p.z+=1.38;
  assert.ok(tryVault(sim));
  assert.equal(p.move.to.y,2.5685);
  advance(sim,2.6);
  assert.equal(p.grounded,true);
  assert.equal(p.y,2.5685);
  assert.equal(sim.groundHeight(p.x,p.z),0);
  advance(sim,2,{moveZ:1});
  assert.ok(p.grounded && p.y===0);
  props.dispose();
  assert.equal(ledges.cells.size,0);
});

test('climb onto a rotated newsstand, clear its lip, and stay up through a mesh refresh',()=>{
  for(const angle of [0,.83,-1.3,2.72]){
    const sim=street(),p=sim.player;
    const stand=createStandMesh({physics:sim.streetObjects});
    const tx=Math.cos(angle),tz=-Math.sin(angle),nx=Math.sin(angle),nz=Math.cos(angle);
    const run={x:0,z:0,tx,tz,nx,nz,kind:'newsstand',place:{id:32}};
    stand.update([run]);
    Object.assign(p,{x:-nx*1.68,z:-nz*1.68,angle});
    assert.ok(tryVault(sim));
    assert.equal(p.move.grip.y,2.62);
    advance(sim,2.5);
    stand.update([run]);advance(sim,.45);
    assert.ok(p.grounded && p.y===2.62);
    assert.equal(sim.streetObjects.platforms.groups.size,1);
    stand.dispose();
    assert.equal(sim.streetObjects.platforms.cells.size,0);
  }
});

test('a car gives enough height for a sidewalk shed and the parapet keeps walking players on the deck',()=>{
  const sim=street(),p=sim.player;
  const shed=createShedMesh({physics:sim.streetObjects});
  const run={ax:-6,az:0,bx:6,bz:0,length:12,nx:0,nz:1};
  shed.update([run],p);
  Object.assign(p,{x:0,z:3.03,angle:Math.PI});
  assert.ok(!tryVault(sim),'the parapet is beyond a jump from the street');
  p.y=1.5;p.standing={id:'parked'};
  assert.ok(tryVault(sim));
  assert.ok(Math.abs(p.move.grip.y-(SHED.deck+SHED.parapet+.12))<1e-6);
  assert.ok(!p.standing);
  advance(sim,2.5);
  assert.equal(p.y,SHED.deck+.12);
  advance(sim,1.2,{moveZ:1});
  assert.ok(p.z<2.3 && p.grounded);
  advance(sim,.04,{moveZ:1,handbrake:true});
  advance(sim,2,{moveZ:1});
  assert.ok(p.z>3.5 && p.y===0);
  shed.dispose();
  assert.ok(!sim.streetObjects.platforms.groups.size);
});

test('vaults take the near section of a sloping rail, even with its midpoint well off to one side',()=>{
  for(const x of [-5,-2,0,2,5]){
    const sim=street();
    sim.streetObjects.replace('edge',[{id:'railing',kind:'rail',x,y:0,z:.82,tx:1,tz:0,
      half:5.2,radius:.035,height:1.02,slope:.033}]);
    assert.ok(tryVault(sim));
    const {grip}=sim.player.move;
    assert.ok(Math.abs(grip.x)<.01 && Math.abs(grip.z-.82)<.01);
    assert.ok(Math.abs(grip.y-(1.02-x*.033))<.001);
    for(let i=0;i<140 && sim.player.move;i++)stepMove(sim,1/90);
    assert.ok(sim.player.grounded && sim.player.z>1.4);
  }
});

test('approach loose furniture where it came to rest and only use clear landings',()=>{
  for(const kind of ['cafe-table','plaza furniture','street-scan','patio-planter','skate-wall']){
    const sim=street(),o=sim.streetObjects;
    o.replace('fixtures',[{kind,id:'piece',x:2,y:0,z:.87,height:.83,radius:.27}]);
    const move=rest=>o.applyPose('piece',[-2,0,0,0,1,0,0,0,0,0,0,0,rest]);
    move(0);assert.ok(!tryVault(sim));
    move(1);
    sim.bystanders=[{x:0,y:0,z:2}];
    assert.ok(!tryVault(sim));
    sim.bystanders[0].y=5;
    assert.ok(tryVault(sim));
    assert.equal(sim.player.move.grip.x,0);
  }
});

test('a tall barrier or a rail pointing directly down the path is not a shortcut through it',()=>{
  for(const [height,tx,tz] of [[1.78,1,0],[1,0,1]]){
    const sim=street();
    sim.streetObjects.replace('edge',[{kind:'rail',x:0,y:0,z:tz?4:.81,tx,tz,half:3.4,radius:.045,height}]);
    assert.ok(!tryVault(sim));
  }
});
