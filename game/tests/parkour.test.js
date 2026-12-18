import assert from 'node:assert/strict';
import test from 'node:test';
import {Simulation} from '../dist/simulation.js';
import {tryVault,stepMove} from '../dist/player-moves.js';

function street(){
  const sim=new Simulation({bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},roads:[],buildings:[],spawn:{x:0,z:0,angle:0}});
  sim.cars=[];sim.moves=true;
  Object.assign(sim.player,{x:0,y:0,z:0,angle:0,grounded:true});
  return sim;
}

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
