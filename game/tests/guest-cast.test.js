import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GUESTS,guestVenue,guestBill} from '../dist/guest-cast.js';
import {createHuman} from '../dist/human.js';
import {lookOf} from '../dist/human-looks.js';
import {KIT,GUEST_MEMBERS,MEMBERS,OFFICERS,responseAppearance,memberInfo,designOf,castAge,guestLook,guestFor,chooseVariant,clothesFor} from '../dist/human-cast.js';
import {barberCuts} from '../dist/barber-cuts.js';
import {nightRoom} from '../dist/nightlife.js';
import {nearestShotActor} from '../dist/weapon-aim.js';
import {characterFor,romanceAllowed} from '../dist/npc-character.js';

const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url));
const meta=JSON.parse(read('human/human.json'));
const {parts}=meta;
const has=(kind,id)=>parts.some(part=>part.kind===kind && part.id===id) || (kind==='hair' && barberCuts.some(cut=>cut.id===id));

test('each guest has a number of their own after the uniforms and is drawn as they were made',()=>{
  assert.equal(GUEST_MEMBERS.length,GUESTS.length);
  assert.ok(GUEST_MEMBERS[0]>OFFICERS.at(-1) && GUEST_MEMBERS.at(-1)<MEMBERS);
  assert.deepEqual(GUEST_MEMBERS,[148,149,150,151],'guest contacts retain their saved IDs');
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
    if(id==='che')assert.equal(design.top,'none');
    else assert.ok(has('garment',design.top),id+' top '+design.top);
    assert.ok(has('garment',design.bottom),id+' bottom '+design.bottom);
    assert.ok(has('shoes',design.shoes),id+' shoes '+design.shoes);
    assert.ok(has('brows',design.brows),id+' brows '+design.brows);
    for(const [key,value] of Object.entries(design.dials)){
      assert.ok(Math.abs(value)<=1);
      assert.ok(meta.body.dials.find(d=>d.id===key)?.[value>0?'high':'low'],id+' '+key);
    }
  }
  // One of them wears the barber's fifth cut: a full head of loose curls, with ringlets all the way down.
  const curls=barberCuts.find(cut=>cut.id==='loose-curls');
  assert.equal(curls.groom,'curl');
  assert.equal(curls.full,true);
  assert.ok(barberCuts.filter(cut=>cut.full).length===1);
  assert.equal(GUESTS[0].design.hair,'loose-curls');
});

test('guest details fit both the lab and street meshes without changing shared cuts',async()=>{
  const bin=name=>Uint8Array.from(read('human/'+name+'.bin')).buffer;
  const human=createHuman(meta,bin('body'),bin('parts'),JSON.parse(read('motion.json')),bin);
  for(const [i,guest] of GUESTS.entries()){
    const design=designOf(GUEST_MEMBERS[i],human);
    const {wear,look}=lookOf(design,human);
    assert.equal(look.guestStyle,guest.design.guestStyle);
    await human.ready(wear);
    const dressed={...design,wear};
    const close=human.build(dressed);
    const near=human.build(dressed,{detail:'near',movingHat:true});
    const extra=body=>body.pieces.find(p=>p.kind==='trim' && p.id===design.guestStyle);
    const mesh=extra(close);
    assert.ok(mesh,guest.id);
    assert.deepEqual(extra(near).position,mesh.position);
    assert.equal(mesh.palette.length,8);
    const count=mesh.position.length/3;
    assert.ok(mesh.index.length>0 && mesh.index.every(j=>j<count));
    assert.ok(mesh.position.every(Number.isFinite) && mesh.normal.every(Number.isFinite));
    assert.ok(mesh.uv.every(v=>v>=0 && v<1));
    for(let j=0;j<count*4;j+=4){
      assert.ok(Math.abs(mesh.skinWeight[j]+mesh.skinWeight[j+1]-1)<1e-6);
      assert.ok(mesh.skinIndex[j]<close.rig.bones.length);
    }
    assert.equal(extra(human.build({...dressed,guestStyle:undefined})),undefined);
    assert.equal(extra(human.build(dressed,{skinOnly:true})),undefined);
    if(guest.id==='che'){
      assert.ok(!near.pieces.some(p=>p.slot==='top'));
      assert.ok(near.pieces.some(p=>p.slot==='bottom'));
      assert.ok(guestLook(guest.id).kit & KIT.longHair);
    }
  }
  assert.ok(guestLook('dj-rennessy').kit & KIT.cap);
  assert.ok(guestLook('nettspend').kit & KIT.longHair);
  assert.equal(guestLook('nettspend').hair,0xf0dcb2);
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

test('medical and recovery pairs have fitted civilian jackets without inheriting a guest or police role',()=>{
  const ids=new Set();
  for(const role of ['medical','examiner','recovery'])for(const seat of [0,1]){
    const look=responseAppearance('response-23',seat,role);
    const info=memberInfo(look.member);
    assert.ok(look.member>GUEST_MEMBERS.at(-1) && look.member<MEMBERS);
    assert.equal(info.wardrobe,role);assert.equal(info.officer,false);
    assert.equal(guestFor(look),null);assert.equal(look.outfit,'service');
    assert.equal(look.member,responseAppearance('response-23',seat,role).member);
    ids.add(look.member);
  }
  assert.equal(ids.size,6);
});
