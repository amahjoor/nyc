import assert from 'node:assert/strict';
import test from 'node:test';
import {Simulation} from '../dist/simulation.js';
import {indexFootprints} from '../dist/footprints.js';
import {registerRoofs,roofAt,roofSurface} from '../dist/roof-walk.js';
import {fireEscape} from '../dist/fire-escape.js';
import {onPlatform} from '../dist/street-platforms.js';
import {roofGrip} from '../dist/player-moves.js';
import {decodeI3S} from '../dist/city-stream.js';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

function deck(z0,z1,h,h1=h,x0=-6,x1=6){
  const a=[x0,h,z0],b=[x0,h1,z1],c=[x1,h1,z1],d=[x1,h,z0];
  return [...a,...b,...c,...a,...c,...d];
}
function block(id,z0,z1,height,faces=deck(z0,z1,height)){
  const building={featureId:id,polygon:[[-6,z0],[-6,z1],[6,z1],[6,z0]],height};
  registerRoofs({buildings:[building],positions:new Float32Array(faces),
    anchors:[{featureId:id,start:0,end:faces.length/3,elevation:0}]});
  return building;
}
function game(...buildings){
  const s=new Simulation({bounds:{minX:-120,maxX:120,minZ:-120,maxZ:120},roads:[],buildings,
    spawn:{x:0,z:-5,angle:0},sampleSurface:()=>({elevation:0})});
  s.moves=true;
  s.cars=[];
  const p=s.player;
  Object.assign(p,{x:0,y:0,z:-.8,angle:0,grounded:true});
  const tick=(n,input={})=>{for(let i=0;i<n;i++)s.step(input,1/120);};
  return {s,p,tick};
}

test('walking stops at a penthouse within one footprint and a second climb gains its roof',()=>{
  const building=block(1,0,10,4,[...deck(0,10,2.55),...deck(4,8,4)]);
  const {s,p,tick}=game(building);
  assert.equal(s.isBlocked(0,.6,.3,{baseHeight:0}),true);
  assert.equal(s.isBlocked(0,.6,.3,{baseHeight:2.55,onRoof:true}),false);
  tick(1,{handbrake:true});
  assert.equal(p.move.kind,'climb');
  tick(340);
  assert.ok(p.grounded && Math.abs(p.y-2.55)<1e-5);
  for(let i=0;i<398;i++){
    tick(1,{moveZ:1});
    assert.ok(p.z>.48 && p.z<3.61 && Math.abs(p.y-2.55)<1e-5);
  }
  assert.ok(p.z>3.55);
  tick(1,{handbrake:true});
  assert.equal(p.move.kind,'climb');
  tick(360);
  assert.ok(p.z>4.41 && p.y===4 && p.grounded);
  tick(155,{moveZ:-1});tick(160);
  assert.ok(p.z<4 && Math.abs(p.y-2.55)<1e-5 && p.grounded);
});

test('a running jump crosses a gap, can catch a reachable lip and falls short of a tall roof',()=>{
  for(const h of [6,7.35,8,9.9]){
    const {p,tick}=game(block(1,-20,0,6),block(2,1.7,19,h));
    Object.assign(p,{z:-3.3,y:6});
    const ahead={run:true,moveZ:1};
    tick(66,ahead);
    tick(75,{...ahead,handbrake:true});
    assert.equal(!!p.move?.high,h>6 && h<9);
    tick(400);
    assert.ok(p.grounded && Math.abs(p.y-(h>9?0:h))<.001);
    assert.ok(h>9 ? p.z<1.7 : p.z>2.1);
  }
});

test('an obstructed approach, an attic and a gap cannot act as landing pads',()=>{
  const attic=block(1,0,8,10,[...deck(0,8,1.9),...deck(0,8,2,10)]);
  assert.equal(roofAt(attic,0,.1),null);
  assert.ok(roofAt(attic,0,.1,true)>2);
  assert.equal(roofGrip(game(attic).s),undefined);
  const hindered=game(block(2,0,8,2.6),block(3,-.34,-.25,8));
  assert.equal(roofGrip(hindered.s),undefined);
  const thin=block(4,0,10,2,deck(0,.2,2));
  assert.equal(roofGrip(game(thin).s),undefined);
  assert.equal(roofSurface(indexFootprints([thin]),0,.6,2),null);
});

test('streamed SoHo terraces follow the local survey triangles and terrain rebase',()=>{
  const idx=JSON.parse(readFileSync('dist/city-index.json'));
  const tile=idx.nodes.find(n=>n.resource===4341);
  const b=gunzipSync(readFileSync('tests/fixtures/i3s-soho.bin.gz'));
  const data=decodeI3S(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),tile,idx.origin,{heightAt:()=>7});
  registerRoofs(data);
  const building=data.buildings.find(f=>f.featureId==='488236');
  const anchor=data.anchors.find(f=>f.featureId===building.featureId);
  const x=139.2,z=-87;
  const index=indexFootprints(data.buildings);
  const y=roofAt(building,x,z);
  assert.ok(Math.abs(y-31.44)<.01 && building.height+7-y>1.4);
  assert.equal(roofSurface(index,x,z,y-.4),null);
  assert.equal(roofSurface(index,x,z,y+.3).elevation,y);
  // The streamer updates these positions in place as terrain arrives.
  for(let i=anchor.start;i<anchor.end;i++)data.positions[i*3+1]+=.5;
  anchor.elevation+=.5;
  assert.ok(Math.abs(roofAt(building,x,z)-y-.5)<1e-5);
});

test('take a parked car, ladder and switchbacks to the roof and climb both ladders back down',()=>{
  for(const floors of [3,4]){
    const levels=Array.from({length:floors},(_,i)=>i*3+5),height=levels.at(-1)+5;
    const building=block(1,0,14,height);
    const {s,p,tick}=game(building);
    const wall={x:-3,z:0,tx:1,tz:0,from:0,to:6,length:6,top:height};
    const d=fireEscape({...wall,roofHeight:(x,z)=>roofAt(building,x,z)},0,6,levels);
    assert.ok(d.exit && d.exit.steps>4);
    s.streetObjects.platforms.replace('wall',[d]);
    Object.assign(p,onPlatform(d,d.ladder,d.b+.7,1.48-d.y),{standing:{id:14}});
    tick(1,{handbrake:true});
    assert.equal(p.move?.kind,'climb');
    assert.ok(p.move.steps<4 && !p.standing);
    tick(600);
    assert.equal(p.y,d.y);
    assert.ok(s.toggleEscape());
    tick(5250);
    assert.ok(p.grounded && p.y===levels.at(-1));
    assert.equal(s.climbPrompt(),'Roof ladder');
    if(floors===3)tick(1,{handbrake:true});
    else tick(45,{moveZ:1});
    assert.equal(p.move?.steps,d.exit.steps);
    tick(920);
    assert.ok(p.grounded && p.y===height && p.z>.6);
    assert.equal(s.escapePrompt(),'Climb down');
    assert.ok(s.toggleEscape());
    assert.ok(p.move?.descending);
    tick(920);
    assert.ok(p.grounded && p.y===levels.at(-1) && p.z<-.4);
    assert.ok(s.toggleEscape());
    tick(5250);
    assert.ok(p.grounded && !p.move && p.y===0);
    for(const invalid of [null,-Infinity,height+1.2]){
      const empty=fireEscape({...wall,roofHeight:(x,z)=>z>1?invalid:height},0,6,levels);
      assert.equal(empty.exit,undefined);
    }
  }
});
