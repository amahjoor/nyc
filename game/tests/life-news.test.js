import test from 'node:test';
import assert from 'node:assert/strict';
import {characterFor,personalTurn} from '../dist/npc-character.js';
import {advanceRelationship,readRelationship} from '../dist/phone-relationships.js';
import {reachOut,suggestedResponse} from '../dist/friend-messages.js';
import {playerUpdate} from '../dist/life-news.js';

test('good news and difficult days lead to two different follow-ups for each specific memory',()=>{
  const character=characterFor('maya');
  const examples=['I got a new job','I got laid off','I just rented a place','I released my first song','I had a rough day','I got a raise'];
  const prompts=new Set(),other=readRelationship(null);
  for(const text of examples){
    const rows=[{who:'me',text}];
    const first=personalTurn(character,other,rows,28);
    const bond=advanceRelationship(other,first,rows);
    const next=reachOut({character},bond,{count:0},{},()=>[]);
    assert.equal(next.outreach,'checkin');prompts.add(next.text);
    const choices=suggestedResponse(next,{social:true});
    assert.equal(choices.length,2);
    const answers=choices.map(text=>personalTurn(character,bond,[{...next,who:'them'},{who:'me',text}],28).text);
    assert.notEqual(...answers);
    const duplicate=personalTurn(character,bond,rows,28);
    assert.equal(duplicate.event,'ordinary');
    assert.notEqual(duplicate.text,first.text);
  }
  assert.equal(prompts.size,examples.length);
  assert.equal(playerUpdate(other),undefined);
  for(const text of ['My friend got a promotion','I almost got a job','I got a job?','I did not get a job']){
    assert.equal(personalTurn(character,other,[{who:'me',text}],28),null);
  }
});
