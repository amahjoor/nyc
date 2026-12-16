import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRoutePlanner} from '../dist/route-planner.js';
import {meetingPoints} from '../scripts/build-handset-map.mjs';
import {corners} from '../dist/handset-map-data.js';
import {meetings,closestMeetup,createMeetups,firstCard,mapHeight} from '../dist/handset-map.js';
import {messages,readReply,typeReply} from '../dist/handset-text.js';
import {readerScroll} from '../dist/handset-scroll.js';

test('the saved crops still match the street and transit networks across all five boroughs',()=>{
  const load=name=>JSON.parse(readFileSync(new URL('../dist/'+name+'.json',import.meta.url)));
  const roads=createRoutePlanner(load('navigation-roads')).roads;
  const baked=meetingPoints(roads,load('transit'));
  assert.deepEqual(corners,JSON.parse(JSON.stringify(baked)));
  assert.equal(meetings.length,corners.length);
  assert.equal(new Set(meetings.map(entry=>entry[4])).size,corners.length);
  const boroughs=new Set();
  for(const [i,{x,z,crossing,rails,stops}] of corners.entries()){
    const atCorner=([u,v])=>u===x && v===z;
    const roadsHere=roads.filter(road=>atCorner(road.points[0]) || atCorner(road.points.at(-1)));
    for(const {borough} of roadsHere)boroughs.add(borough);
    assert.equal(closestMeetup(x,z),i);
    assert.ok(crossing.length>=3 && rails.length);
    for(const p of crossing){
      assert.ok(p[0]===0 && p[1]===0 || p.at(-2)===0 && p.at(-1)===0);
    }
    for(const [u,v] of stops)assert.ok(Math.abs(u)<137 && Math.abs(v)<85);
  }
  assert.deepEqual(boroughs,new Set([1,2,3,4,5]));
  assert.equal(closestMeetup(177.8,-38.7),0); // Feather & Rye
  assert.equal(corners[0].stops.length,1); // Prince St
  assert.ok(mapHeight<=2048);
});

test('the pin stays in the same conversation while riding and follows a later check',()=>{
  const open=createMeetups(),a={},b={};
  const page=(person,time,rhythm,id,scroll)=>{
    const {x,z}=corners[id];
    return open(person,{time,rhythm},x,z,scroll);
  };
  assert.equal(page(a,0,.43,1,0),firstCard+2);
  assert.equal(page(a,4,.43,3,1),firstCard+3);
  assert.equal(page(b,4,.43,3,.5),firstCard+6.5);
  assert.equal(page(a,5,.43,3,.5),firstCard+2.5);
  assert.equal(page(a,6,.24,3,0),firstCard+6);
  assert.equal(page(a,.1,.24,4,0),firstCard+8);
});

test('map scrolling fits the spare range without changing music, typing or calls',()=>{
  const open=createMeetups(),actor={},corner=corners.at(-1);
  const page=(cue,value)=>open(actor,cue,corner.x,corner.z,value);
  for(let n=0;n<600;n++){
    const cue={time:n/60,rhythm:.59},offset=readerScroll(cue).panel;
    for(const use of ['rose','film','call'])assert.equal(page({...cue,[use]:true},offset),offset);
    const value=Math.fround(page(cue,offset));
    const index=Math.floor((value-firstCard)/2);
    assert.equal(index,corners.length-1);
    assert.ok(Math.abs(value-firstCard-2*index-offset)<.00001);
    for(const i of messages.keys()){
      for(const {panel} of [typeReply(cue.time,i),readReply(i)]){
        assert.ok(panel>1 && panel<firstCard);
        assert.equal(page(cue,panel),panel);
      }
    }
  }
});
