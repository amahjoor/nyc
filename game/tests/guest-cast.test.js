import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GUESTS,guestVenue,guestBill} from '../dist/guest-cast.js';
import {GUEST_MEMBERS,MEMBERS,OFFICERS,memberInfo,designOf,castAge,guestLook,guestFor,chooseVariant,clothesFor} from '../dist/human-cast.js';
import {barberCuts} from '../dist/barber-cuts.js';
import {nightRoom} from '../dist/nightlife.js';
import {nearestShotActor} from '../dist/weapon-aim.js';
import {characterFor,romanceAllowed} from '../dist/npc-character.js';

const parts=JSON.parse(readFileSync(new URL('../dist/human/human.json',import.meta.url),'utf8')).parts;
const has=(kind,id)=>parts.some(part=>part.kind===kind && part.id===id) || (kind==='hair' && barberCuts.some(cut=>cut.id===id));

test('each guest has a number of their own after the uniforms and is drawn as they were made',()=>{
  assert.equal(GUEST_MEMBERS.length,GUESTS.length);
  assert.ok(GUEST_MEMBERS[0]>OFFICERS.at(-1) && GUEST_MEMBERS.at(-1)===MEMBERS-1);
  GUESTS.forEach((guest,i)=>{
    const id=GUEST_MEMBERS[i],info=memberInfo(id);
    assert.equal(info.guest,i);
    assert.equal(info.officer,false);
    // Whatever outfit the number asks for, a guest wears their own clothes and keeps their own face.
    for(const figure of [id,id+3000]){
      const design=designOf(figure,{dials:[],parts:[],skins:[]});
      for(const key of ['hair','hairColour','tone','top','bottom','shoes','age','height'])assert.equal(design[key],guest.design[key],guest.id+' '+key);
      assert.deepEqual(design.dials,guest.design.dials);
      assert.ok(design.gait && design.walkStyle);
    }
    assert.equal(chooseVariant(id,()=>.1,.9),0);
    assert.equal(clothesFor(id,0),null);
    assert.equal(guestFor(id),guest);
    assert.equal(guestFor({member:id}),guest);
  });
  // The uniforms before them are who they were.
  assert.equal(memberInfo(GUEST_MEMBERS[0]-1).officer,true);
  assert.equal(guestFor(GUEST_MEMBERS[0]-1),null);
  assert.equal(guestFor({member:12}),null);
});

test('a guest wears only what the wardrobe holds',()=>{
  for(const {id,design} of GUESTS){
    assert.ok(has('hair',design.hair),id+' hair '+design.hair);
    assert.ok(has('garment',design.top),id+' top '+design.top);
    assert.ok(has('garment',design.bottom),id+' bottom '+design.bottom);
    assert.ok(has('shoes',design.shoes),id+' shoes '+design.shoes);
    assert.ok(has('brows',design.brows),id+' brows '+design.brows);
    for(const value of Object.values(design.dials))assert.ok(Math.abs(value)<=1);
  }
  // One of them wears the barber's fifth cut: a full head of loose curls, with ringlets all the way down.
  const curls=barberCuts.find(cut=>cut.id==='loose-curls');
  assert.equal(curls.groom,'curl');
  assert.equal(curls.full,true);
  assert.ok(barberCuts.filter(cut=>cut.full).length===1);
  assert.equal(GUESTS[0].design.hair,'loose-curls');
});

test('the guests are grown, and nobody dates them or is given their number',()=>{
  GUESTS.forEach((guest,i)=>{
    assert.ok(guest.design.age>=18);
    assert.equal(castAge(GUEST_MEMBERS[i]),guest.design.age);
    const look=guestLook(guest.id),character=characterFor('walker/'+look.voiceKey,look);
    assert.equal(look.member,GUEST_MEMBERS[i]);
    assert.equal(look.guest,guest.id);
    assert.equal(character.guest,true);
    assert.equal(character.romantic,false);
    assert.equal(romanceAllowed(character,{chemistry:3,dating:true,closeness:9,tension:0},30),false);
  });
  assert.equal(guestLook('nobody'),null);
});

test('the Palladium in Times Square is their room, with a dance floor and decks',()=>{
  assert.equal(guestVenue('PALLADIUM TIMES SQUARE'),true);
  assert.equal(guestVenue(' Palladium Times Square '),true);
  assert.equal(guestVenue('PALLADIUM'),false);
  assert.equal(guestVenue(undefined),false);
  for(let seed=0;seed<40;seed++)assert.equal(nightRoom({name:'PALLADIUM TIMES SQUARE',kind:'club'},seed*9973+11),'dance');
  assert.match(guestBill(),/xaviersobased, Nettspend, Che and DJ Rennessy/);
  assert.equal(GUESTS.filter(guest=>guest.role==='decks').length,1);
});

test('a shot passes a guest by and stops at the next person',()=>{
  const origin={x:0,y:1.4,z:0},direction={x:0,y:0,z:1};
  const guest={x:0,y:0,z:3,guest:'che',look:{height:1.78}},other={x:0,y:0,z:6,look:{height:1.7}};
  assert.equal(nearestShotActor(origin,direction,30,[guest],[],null),null);
  assert.equal(nearestShotActor(origin,direction,30,[guest,other],[],null).actor,other);
});
