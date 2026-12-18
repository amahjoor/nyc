import {test} from 'node:test';
import assert from 'node:assert/strict';
import {claimSeat,nearestPassengerSeat} from '../dist/car-seats.js';
import {validSeat} from '../dist/shared-scene.js';

const id='taxi',front=[id,-1,0],back=[id,1,-.76],other=[id,-1,-.76];
const at=(x=0)=>({space:'street',x,y:1,z:0,seat:null});
test('retained seats tolerate a handoff but cannot be created away from the vehicle',()=>{
  const a=at(),b=at(),driver=at();
  const people=[a,b,driver];
  driver.ride=[id,'police'];
  a.seat=claimSeat(a,front,people,230);
  assert.deepEqual(a.seat,front);
  b.seat=claimSeat(b,front,people,231);
  assert.deepEqual(b.seat,other);
  assert.deepEqual(claimSeat(b,back,people,232),other);
  assert.equal(claimSeat(at(42),back,people,236),null);
  driver.ride=null;
  assert.deepEqual(claimSeat(b,front,people,12230),other);
  assert.equal(claimSeat(at(),back,people,2120),null);
  assert.equal(claimSeat(b,front,people,12300),null);
});

test('only real doors are seats and a reserved rear seat cannot fill up on the way to pickup',()=>{
  for(const seat of [front,back,other])assert.ok(validSeat(seat));
  for(const seat of [[id,1,0],[id,0,-.76],[id,-1,-1],[id,-1,.01]])assert.ok(!validSeat(seat));
  const rider=at(),driver=at(),people=[rider,driver];
  driver.cab=[id,'taxi',0,1,0,0,3,'','','','','','',32];
  assert.equal(claimSeat(rider,back,people,135),null);
  driver.cab[6]=0;driver.cab[13]=33;
  assert.deepEqual(claimSeat(rider,back,people,231),other);
  const cab={x:0,z:0,angle:Math.PI/2};
  assert.deepEqual(nearestPassengerSeat(cab,{x:0,z:-2},[[-1,0],[-1,-.76]]),{side:1,along:-.76});
  assert.equal(nearestPassengerSeat(cab,at(),[[-1,0],[-1,-.76],[1,-.76]]),null);
});

test('a roadster has one passenger seat, even when two players request it together',()=>{
  const driver=at(),first=at(),second=at(),people=[driver,first,second];
  const car={x:0,z:0,angle:0,identity:{make:'Mazda',model:'MX-5'}};
  driver.ride=[id,'sedan',0,0,0,0,0,'#007799','coupe','Mazda','MX-5',1990];
  assert.deepEqual(nearestPassengerSeat(car,{x:2,z:-1}),{side:-1,along:0});
  first.seat=claimSeat(first,back,people,100);
  assert.deepEqual(first.seat,front);
  assert.equal(nearestPassengerSeat(car,second,[[-1,0]]),null);
  assert.equal(claimSeat(second,other,people,101),null);
  driver.ride[9]='Ford';driver.ride[10]='Mustang Convertible';
  assert.deepEqual(claimSeat(second,back,people,102),back);
});
