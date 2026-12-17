import test from 'node:test';
import assert from 'node:assert/strict';
import {socialPrompts, SOCIAL_KEYS, SOCIAL_RANGE, OFFICER_LINES} from '../dist/social-focus.js';

const labels=about=>socialPrompts(about).map(row=>row.label+' '+row.key);

test('turned to somebody with nothing in hand: greet and taunt, and the longer menu where there is one',()=>{
  assert.deepEqual(labels({}),['Greet E','Taunt T']);
  assert.deepEqual(labels({more:true}),['Greet E','Taunt T','More G']);
  assert.deepEqual(socialPrompts({more:true}).map(row=>row.action),['greet','taunt','more']);
  assert.ok(SOCIAL_RANGE>=4 && SOCIAL_RANGE<=8);
  assert.equal(new Set(Object.values(SOCIAL_KEYS)).size,3);
});

test('somebody who has squared up is offered a word to calm them or one to rile them',()=>{
  assert.deepEqual(labels({hostile:true,more:true}),['Defuse E','Provoke T']);
  assert.deepEqual(socialPrompts({hostile:true}).map(row=>row.action),['defuse','provoke']);
});

test('an officer is greeted or taunted, talked to at one star, and past talking from two',()=>{
  assert.deepEqual(labels({officer:true,more:true}),['Greet E','Taunt T'],'no longer menu for an officer');
  assert.deepEqual(labels({officer:true,stars:1}),['Defuse E','Provoke T']);
  assert.deepEqual(labels({officer:true,stars:2}),[]);
  assert.deepEqual(labels({officer:true,stars:6}),[]);
  // A passer-by is still a passer-by while the player is wanted.
  assert.deepEqual(labels({stars:3}),['Greet E','Taunt T']);
  for(const lines of Object.values(OFFICER_LINES))assert.ok(lines.length>=2 && lines.every(line=>/[.?]$/.test(line)));
});

test('with a gun out the button aims and nothing is offered',()=>{
  assert.deepEqual(labels({armed:true}),[]);
  assert.deepEqual(labels({armed:true,hostile:true}),[]);
  assert.deepEqual(labels({armed:true,officer:true,stars:1}),[]);
});
