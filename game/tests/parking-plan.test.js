import test from 'node:test';
import assert from 'node:assert/strict';
import {roomLocal,roomPoint} from '../dist/room.js';
import {garagePlan,parkingRates,parkingFee} from '../dist/parking-plan.js';
import {inFootprint} from '../dist/footprints.js';

function lot(width=22,depth=23,yaw=0){
  const nx=-Math.sin(yaw),nz=-Math.cos(yaw);
  const frame={x:1,z:-.2,tx:-nz,tz:nx,nx,nz};
  const ring=coords=>coords.map(([a,b])=>roomPoint(frame,a,b));
  const building={id:'b',height:23,polygon:ring([[-width/2,0],[width/2,0],[width/2,depth],[-width/2,depth]])};
  const place={id:'lot',kind:'parking',name:'Main Street',x:1,z:0,bin:1007548};
  const front={...frame,building,width:Math.min(width,7),place};
  return {building,front,ring};
}

test('the charge uses completed days, partial hours, intermediate caps and the mapped borough',()=>{
  const manhattan=parkingRates({bin:1007548}),brooklyn=parkingRates({bin:3000115});
  assert.deepEqual([0,60,60.1,132,580,601,1440,1500,2882].map(t=>parkingFee(manhattan,t)),
    [16,16,24,28,40,50,50,66,116]);
  assert.equal(parkingFee(brooklyn,62),6.75);
});

test('a narrow entrance flares behind adjacent stores without crossing a light well',()=>{
  const {front,building,ring}=lot(32,32,.428);
  building.holes=[ring([[-15,18],[-13,18],[-13,24],[-15,24]])];
  const neighbors=[-1,1].map(side=>{
    const [x,z]=roomPoint(front,side*7,0);
    return {...front,x,z,place:{id:String(side),kind:'bakery'}};
  });
  const f=garagePlan(front,neighbors);
  assert.ok(f.joint>=12 && f.width>25);
  for(const part of f.parts)for(let i=0;i<=10;i++)for(let j=1;j<=18;j++){
    const [x,z]=roomPoint(part,part.width*(i/10-.5),part.depth*j/18);
    assert.ok(inFootprint(building,x,z));
    const {a,b}=roomLocal(f,x,z);
    if(b<12)assert.ok(Math.abs(a)<3.51);
  }
  assert.equal(garagePlan(lot(3.4,25).front),undefined);
  assert.equal(garagePlan(lot(10,5).front),undefined);
});
