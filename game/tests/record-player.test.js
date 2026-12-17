import {strict as assert} from 'node:assert';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {RecordPlayer,listenAtDeck,records} from '../dist/record-player.js';
import {browseShop} from '../dist/shop-preview.js';
import {albums} from '../dist/shop-stock.js';

const place={kind:'music',id:'lp',name:'Test Records'};
const floor=()=>({x:2,z:5,nx:0,nz:1,tx:1,tz:0,place,floor:7,
  things:[{a:.3,b:4,h:1,more:{type:'turntable'}}]});
function setup(){
  const param=()=>({value:0,setTargetAtTime(x){this.value=x;}});
  const node=()=>({gain:param(),frequency:param(),pan:param(),connect(other){return other;}});
  const c={currentTime:0,createGain:node,createBiquadFilter:node,createStereoPanner:node,createMediaElementSource:node};
  const world={c,background:node(),position:()=>({pan:.6,gain:.69,cutoff:13000})};
  const audio={paused:true,currentTime:2,n:0,play(){this.n++;this.paused=false;},pause(){this.paused=true;}};
  const room=floor(),sim={room,doorway:{plan:room,actors:[]}};
  return {sim,c,audio,deck:new RecordPlayer(world,()=>audio)};
}

test('six complete, credited local recordings can play with no external requests',()=>{
  const path=id=>new URL('../dist/assets/audio/records/'+id,import.meta.url);
  const credits=readFileSync(path('credits.md'),'utf8');
  assert.equal(new Set(records.map(t=>t.id)).size,6);
  for(const track of records){
    assert.ok(track.bpm>60 && track.bpm<180);
    const file=track.id+'.mp3';
    assert.ok(credits.includes(file) && credits.includes(track.title));
    assert.ok(readFileSync(path(file)).length>1e6);
  }
});

test('a DJ, a seated listener, and a closing door share one streamed source',()=>{
  const {sim,c,audio,deck}=setup(),view=sim.doorway;
  deck.update(sim,true);assert.equal(deck.audio,undefined);
  view.plan.finish={console:true,seed:3,dance:true};
  const actor={dj:{}};view.actors=[actor];
  deck.update(sim,true);
  const initial=audio.src,loud=deck.gain.gain.value;
  assert.ok(actor.dj.beat>3 && loud>0 && deck.pan.pan.value>0);
  assert.ok(initial.endsWith('/dancing.mp3'));
  audio.onended();deck.update(sim,true);
  assert.notEqual(audio.src,initial);
  sim.room=null;view.door={angle:.38};c.currentTime+=1;
  deck.update(sim,true);assert.ok(!audio.paused && deck.gain.gain.value<loud*.5);
  assert.ok(deck.tone.frequency.value<2000);
  view.door.angle=0;deck.update(sim,true);
  assert.ok(audio.paused && actor.dj.beat==null);
  sim.room=view.plan;deck.update(sim,true);assert.ok(!audio.paused);
  actor.escape={};deck.update(sim,true);assert.ok(audio.paused);
});

test('turntable previews use the floor and cabinet coordinates, pause, change and end once',()=>{
  const {sim,deck,audio}=setup();
  assert.ok(listenAtDeck(sim,records[3]));
  const {x,y,z}=sim.room.listening;
  assert.deepEqual([x,y,z],[2.3,8,1]);
  for(let i=0;i<10;i++)deck.update(sim,true);
  assert.equal(audio.n,1);
  deck.update(sim,false);assert.ok(audio.paused);
  deck.update(sim,true);assert.equal(audio.n,2);
  listenAtDeck(sim,records[1]);deck.update(sim,true);
  assert.equal(audio.n,3);assert.ok(audio.src.endsWith('/dancing.mp3'));
  audio.onended();
  for(let i=0;i<10;i++)deck.update(sim,true);
  assert.equal(audio.n,3);
  sim.room=null;deck.update(sim,true);assert.ok(audio.paused);
});

test('a customer can flip through sleeves and switch songs without buying a record',()=>{
  const {sim}=setup();
  Object.assign(sim,{shopping:{charges:()=>0},cash:50});
  let pick;
  const interaction={openList(title,rows,onpick){
    pick=test=>{const row=rows.find(test);assert.ok(row && !row.disabled,title);onpick(row);};
  }};
  browseShop({sim,interaction,menu:albums,title:place.name,available:()=>true,$:()=>({}),getLook:()=>({})});
  pick(r=>r.item===albums[0]);
  pick(r=>r.action==='listen');
  assert.equal(sim.room.listening.track,records[0]);
  pick(r=>r.action==='next');pick(r=>r.action==='listen');
  assert.equal(sim.room.listening.track,records[1]);
  pick(r=>r.action==='stop');
  assert.equal(sim.room.listening,null);
  assert.equal(sim.cash,50);
});
