import test from 'node:test';
import assert from 'node:assert/strict';
import {scores} from '../dist/recital-scores.js';
import {pianoKey,FIRST_KEY,LAST_KEY} from '../dist/piano-layout.js';

test('each note of the two piano scores has one finger and a playable key',()=>{
  let whites=0;
  for(let k=FIRST_KEY;k<=LAST_KEY;k++){
    const p=pianoKey(k);
    if(k!==FIRST_KEY)assert.ok(pianoKey(k-1).x>p.x);
    if(!p.black)whites++;
  }
  assert.equal(whites,52);
  assert.ok(pianoKey(75).black && !pianoKey(76).black);
  for(const piece of scores){
    for(const hand of [piece.left,piece.right]){
      const active=new Map();
      let last=-1;
      for(const [at,up,key,finger,volume,off] of hand){
        assert.ok(last<=at && at<up && up<=off && at<piece.duration);
        assert.ok(volume>0 && volume<=127);
        assert.ok(pianoKey(key) && finger>=1 && finger<=5);
        assert.ok((active.get(finger)??-1)<=at);
        active.set(finger,up);
        last=at;
      }
    }
  }
});

test('both Beethoven repeats and the overlapping bass of the Bach prelude survive transcription',()=>{
  const [elise,bach]=scores;
  const keys=(list,a,n)=>list.slice(a,a+n).map(e=>e[2]);
  assert.deepEqual(keys(elise.right,0,9),[76,75,76,75,76,71,74,72,69]);
  assert.deepEqual(keys(elise.left,0,6),[45,52,57,40,52,56]);
  assert.equal(elise.left.length+elise.right.length,1041);
  assert.equal(bach.left.length+bach.right.length,549);
  assert.deepEqual(keys(bach.right,0,6),[67,72,76,67,72,76]);
  assert.deepEqual(keys(bach.left,0,4),[60,64,60,64]);
  assert.ok(bach.left[0][1]>bach.left[1][0]);
});
