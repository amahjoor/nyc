import test from 'node:test';
import assert from 'node:assert/strict';
import {drivingCity} from './fixtures/parked-cab.js';
import {GUN} from '../dist/player-moves.js';

function driving(){
  const s=drivingCity({bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},
    roads:[],buildings:[],spawn:{x:0,z:0,angle:0},missionPoints:[{x:56,z:11,name:'Park'}]});
  assert.ok(s.interact());
  s.cars=[s.vehicle];
  assert.ok(s.equipSlot(1));
  return s;
}

const sight={shoulder:{x:.18,y:1.06,z:3.71},muzzle:{x:.29,y:1.12,z:4.3}};

test('the seated shot starts at the fitted arm and leaves controls and reloading independent',()=>{
  const s=driving(),p=s.player,car=s.vehicle;
  assert.equal(s.fire(),false,'never fire from the centre of an unloaded car');
  assert.ok(s.fire(sight));
  assert.equal(s.fire(sight),false);
  const event=s.moveEvents.at(-1);
  assert.equal(event.kind,'shot');
  assert.equal(event.vehicle,car.id);
  assert.deepEqual({x:event.x,y:event.y,z:event.z},sight.shoulder);
  assert.equal(event.sight.muzzle,sight.muzzle);
  for(let i=0;i<15;i++)s.step({forward:1,turn:.38},.05);
  assert.ok(car.speed>1 && Math.abs(car.angle)>.001);
  assert.equal(p.angle,car.angle);
  assert.ok(s.fire(sight));
  assert.equal(p.rounds,GUN.rounds-2);
  assert.ok(s.reload());
  for(let i=0;i<40;i++){
    if(i===24)assert.equal(s.fire(sight),false);
    s.step({forward:.4},.05);
  }
  assert.equal(p.rounds,GUN.rounds);
  assert.ok(s.fire(sight));
  assert.ok(s.interact());
  assert.equal(p.armed,false);
  assert.equal(s.fire(sight),false);
});

test('passengers use their own magazine and cannot fire while moving seats or being pulled out',()=>{
  const s=driving(),p=s.player;
  p.mode='passenger';
  assert.equal(s.vehicle,null);
  for(const field of ['seatTransfer','cabinWater','move','reaction']){
    p[field]={};assert.equal(s.fire(sight),false,field);
    p[field]=null;
  }
  p.duckAmount=.6;assert.equal(s.fire(sight),false);
  p.duckAmount=0;assert.equal(s.fire({...sight,blocked:true}),false);
  assert.ok(s.fire(sight));
  assert.ok(s.reload());
  for(let k=0;k<40;k++)s.step({},.05);
  assert.equal(p.rounds,GUN.rounds);
  s.police.arrest=.37;
  assert.equal(s.fire(sight),false);
  s.step({},.02);
  assert.equal(p.armed,false);
  s.police.arrest=0;s.cars=[];
  assert.equal(s.draw(),false);
});
