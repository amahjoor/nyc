import test from 'node:test';
import assert from 'node:assert/strict';
import {WorldSounds} from '../dist/world-sounds.js';
import {receiveImpulse,startTumble,stepImpulse} from '../dist/character-physics.js';

function recorder(){
  const played=[];
  const audio=Object.assign(Object.create(WorldSounds.prototype),{
    playing:true,play(key,actor,level){played.push({key,level,dy:actor.y,phase:actor.reaction?.roll?.phase});},
    variation:key=>key,
  });
  return {played,audio};
}

test('player impacts follow ground contact and do not repeat through a pause or recovery',()=>{
  for(const hz of [12,30,60]){
    const {audio,played}=recorder();
    const p={x:0,y:5,z:0,vy:-9,mode:'walk'};
    const r=receiveImpulse(p,1,1,{fall:true});
    for(let i=0;i<4*hz && p.reaction;i++){
      stepImpulse(p,1/hz,(_,x,z)=>({x,z}),()=>0);
      audio.fallContact(p);audio.fallContact(p);
      audio.playing=false;audio.fallContact(p);audio.playing=true;
    }
    assert.equal(r.grounded,true);
    assert.ok(played.every(e=>e.dy===0));
    assert.equal(played.filter(e=>e.key==='fall').length,1);
    assert.equal(played.filter(e=>e.key==='cloth').length,1);
  }
});

test('a shoulder roll has a separate catch, weight transfer and cloth movement',()=>{
  const {audio,played}=recorder(),p={x:0,y:0,z:0,mode:'walk'};
  const r=receiveImpulse(p,0,12,{fall:true});
  startTumble(r,12,-1);
  for(let i=0;i<300 && p.reaction;i++){
    stepImpulse(p,1/60,(_,x,z)=>({x,z}),()=>0);
    audio.fallContact(p);
  }
  assert.deepEqual(played.map(e=>e.key),['bagHit','fall','cloth','cloth']);
  assert.ok(played[0].phase<.31 && played[1].phase>.48 && played[1].phase<.68);
});
