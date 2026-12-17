import test from 'node:test';
import assert from 'node:assert/strict';
import {readRelationship,advanceRelationship} from '../dist/phone-relationships.js';
import {relationshipView,relationshipChange,drawRelationship} from '../dist/relationship-view.js';

test('a friendship gain, romance and the fallout of an insult are shown independently',()=>{
  const start=readRelationship({closeness:4});
  const turn=(old,event,text)=>advanceRelationship(old,{event},[{who:'me',text}],{inPerson:true});
  const friends=turn(start,'connection','How did the opening go?');
  const mutual=turn(friends,'mutual_flirt','I like you too.');
  const hurt=turn(mutual,'hurt','<bad>');
  assert.deepEqual(relationshipChange(start,friends),{closeness:1});
  assert.deepEqual(relationshipChange(friends,mutual),{chemistry:1,closeness:1});
  assert.deepEqual(relationshipChange(mutual,hurt),{closeness:-2,chemistry:-1,tension:3});
  const box={};
  drawRelationship(box,hurt,true,relationshipChange(mutual,hurt));
  assert.match(box.innerHTML,/Friendship.*4\/10.*Romance.*0\/10.*Tension.*3\/10/);
  assert.doesNotMatch(box.innerHTML,/<bad>/);
  assert.doesNotMatch(relationshipView(start,false),/Romance|Tension/);
  drawRelationship(box,null);
  assert.ok(box.hidden);assert.equal(box.innerHTML,'');
});
