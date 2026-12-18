import test from 'node:test';
import assert from 'node:assert/strict';
import {fitAngledLots} from '../dist/room-fit.js';
import {indexFootprints,solveFrontages} from '../dist/places.js';
import {hasRoom,planRoom,roomDepth} from '../dist/interiors.js';
import {roomPoint} from '../dist/room.js';

// Survey outlines in the doorway frame, rounded to millimetres.
const downtown=[[-4.12,0],[3.5,0],[2.259,22.012],[2.049,25.728],[-5.568,25.681],[-5.335,21.554]];
const bushwick=[[-5.229,0],[3.5,0],[10.89,15.545],[3.784,18.958]];
function mapped(polygon,holes=[],hand=1){
  const building={polygon:hand<0?[...polygon].reverse():polygon,holes};
  const ix=indexFootprints([building]);
  const place={id:'q',name:'Poke Bowl',kind:'asian',group:'food',x:.44,z:-.45};
  const [door]=solveFrontages([place],ix,(_,z)=>z<0);
  return {door,inside:(x,z)=>ix.at(x,z)===building};
}

test('a restaurant fits the measured party wall without moving its address or opening a side window',()=>{
  for(const outline of [downtown,bushwick])for(const hand of [-1,1]){
    const {door,inside}=mapped(outline,[],hand);
    const old={...door,skew:0,maxDepth:13};
    assert.ok(!hasRoom(old,inside));
    assert.ok(hasRoom(door,inside));
    assert.ok(Math.abs(door.x)<.001 && Math.abs(door.z)<.001);
    assert.equal(door.width,7);
    assert.ok(!door.returns);
    const r=planRoom(door,inside);
    assert.equal(r.depth,12);
    assert.equal(r.finish.quick,'poke');
    for(let z=.1;z<12.01;z+=.1)for(const x of [-3.498,-1,0,1,3.498]){
      assert.ok(inside(...roomPoint(r,x,z)));
    }
  }
});

test('a narrow courtyard between metre samples truncates the new room before the void',()=>{
  const hole=[[-.19,6.21],[.19,6.21],[.19,6.37],[-.19,6.37]];
  const {door,inside}=mapped(downtown,[hole]);
  assert.equal(roomDepth(door,inside),6);
  assert.ok(planRoom(door,inside).depth<6.21);
  const blocked=mapped(downtown,[hole.map(([x,z])=>[x,z-4])]);
  assert.equal(hasRoom(blocked.door,blocked.inside),false);
});

test('a taper cannot displace another tenant, change a return or borrow the adjoining lot',()=>{
  const {door}=mapped(downtown);
  const building={polygon:[[-11,0],[3.5,0],[2.6,16],[-11,16]]};
  const a={...door,building,skew:undefined,maxDepth:undefined};
  const b={...a,x:-7};
  const free={...a};
  fitAngledLots([free]);
  assert.ok(free.skew<0);
  fitAngledLots([a,b]);
  assert.equal(a.skew,undefined);
  assert.equal(b.skew,undefined);
  const corner={...door,skew:.12,returns:[{side:-1,length:4}]};
  fitAngledLots([corner]);
  assert.equal(corner.skew,.12);
  const narrow=mapped([[-3.6,0],[3.5,0],[1,15],[-2.48,15]]);
  assert.equal(hasRoom(narrow.door,narrow.inside),false);
  const straight=mapped([[-3.7,0],[3.5,0],[3.5,15],[-3.7,15]]);
  assert.equal(straight.door.skew,undefined);
});

test('the fitted plan follows a rotated lot and can run along the opposite shear',()=>{
  const angle=2.81,dx=Math.cos(angle),dz=Math.sin(angle);
  const world=([u,v])=>[4300+u*dx-v*dz,2000+u*dz+v*dx];
  for(const side of [-1,1]){
    const polygon=bushwick.map(([x,z])=>world([side*x,z]));
    const front={x:4300,z:2000,tx:dx,tz:dz,nx:dz,nz:-dx,width:7,building:{polygon}};
    fitAngledLots([front]);
    assert.ok(side*front.skew>.3 && side*front.skew<.4);
    const ix=indexFootprints([front.building]);
    for(const lane of [-3.499,3.499])for(let z=.1;z<=13;z+=.13){
      assert.equal(ix.at(...roomPoint(front,lane,z)),front.building);
    }
  }
});

test('a recessed library can fit a reading hall without crossing its alcove or leaving the frontage',()=>{
  const building={polygon:[[12.594,20.659],[-15.636,27.756],[-25.378,18.261],[-13.182,11.027],
    [-4.139,5.664],[-.776,3.669],[-4.689,0],[4.689,0],[8.365,9.608]]};
  const front={building,x:0,z:0,tx:1,tz:0,nx:0,nz:-1,width:9.378,place:{kind:'library',name:'Hudson Park Library'}};
  const ix=indexFootprints([building]),inside=(x,z)=>ix.at(x,z)===building;
  assert.ok(!hasRoom(front,inside));
  fitAngledLots([front]);
  assert.ok(front.x>0 && front.x+front.width/2<=4.689);
  assert.ok(front.width>5.15);
  const room=planRoom(front,inside);
  assert.ok(room.seats.some(s=>s.reading));
  for(let z=.1;z<room.depth;z+=.1){
    for(const x of [-room.width/2,0,room.width/2])assert.ok(inside(...roomPoint(room,x,z)));
  }
});

test('a neighboring lease or a courtyard can block the last bay of a library',()=>{
  const polygon=[[-4,0],[4,0],[4,15],[-4,15],[-4,4],[-1,3]];
  const building={polygon,holes:[[[1,2],[2,2],[2,3],[1,3]]]};
  const front={building,x:0,z:0,tx:1,tz:0,nx:0,nz:-1,width:8,place:{kind:'library'}};
  fitAngledLots([front]);
  assert.equal(front.maxDepth,undefined);
  assert.equal(front.width,8);
  building.holes=[];
  const adjacent={...front,x:3.2,z:0,width:4,place:{kind:'books'}};
  fitAngledLots([front,adjacent]);
  assert.equal(front.maxDepth,undefined);
  assert.equal(front.x,0);
});
test('gym floor surveys can reach the back of a deep lot and stop before a narrow light well',()=>{
  const door={width:9,x:0,z:0,nx:0,nz:1,tx:1,tz:0,place:{kind:'gym',id:'west',name:'West Gym'}};
  const inside=(x,z)=>z>=-28;
  assert.equal(planRoom(door,inside).depth,23.6);
  assert.equal(roomDepth({...door,place:{kind:'coffee'}},inside),13);
  const polygon=[[-5,0],[5,0],[5,-28],[-5,-28]];
  // The entire shaft fits between the sample points at successive metres.
  const holes=[[[1,-16.3],[1.2,-16.3],[1.2,-16.7],[1,-16.7]]];
  const building={polygon,holes};
  assert.equal(roomDepth({...door,building},inside),16);
  assert.equal(planRoom({...door,building},inside).depth,15.6);
});

test('opposing gyms share a deep lease without overlapping or depending on tile order',async()=>{
  const {shareFloor,furnishedOverlap}=await import('../dist/room-fit.js');
  function pair(reverse){
    const a={width:9,x:0,z:0,nx:0,nz:1,tx:1,tz:0,place:{kind:'gym',id:'a',name:'A'}};
    const b={...a,z:-40,nz:-1,place:{...a.place,id:'b',name:'B'}};
    shareFloor(reverse?[b,a]:[a,b],()=>true);
    return [planRoom(a),planRoom(b)];
  }
  const [a,b]=pair(false);
  assert.ok(Math.min(a.depth,b.depth)>18 && a.depth+b.depth<=40);
  assert.equal(furnishedOverlap(a,b),false);
  assert.deepEqual(pair(true).map(r=>r.depth),[a.depth,b.depth]);
});
