import test from 'node:test';
import assert from 'node:assert/strict';
import {Work} from '../dist/work.js';
import {episodes} from '../dist/city-episodes.js';
import {readOutcome} from '../dist/city-conversation.js';

const crew={server:'server',cook:'cook',bartender:'bartender',counter:'cashier',barber:'barber',barista:'barista'};
function scene(id,place='street'){
  const p={x:1,y:0,z:3,id,look:{member:5,height:1.74}};
  const sim={elapsed:1,player:{x:0,y:0,z:3,mode:'walk',age:27}};
  const w=new Work({sim,phone:()=>null,hours:()=>15,save(){}});
  if(place==='rain')w.outsideWeather=()=>({rain:.8});
  if(place==='bench')p.sitting=true;
  if(place==='court')p.hoops=true;
  if(place==='train')p.subway=true;
  if(place==='book')p.reading=true;
  if(['street','bench','book','train','rain','court'].includes(place))return {p,w};
  const spot={a:1,b:3,da:0,db:1,role:crew[place]};
  const dining=['desk','coffee','meal','bar'].includes(place);
  const plan={x:0,z:0,tx:1,tz:0,nx:0,nz:-1,width:7,depth:8,
    place:{id:place,kind:place==='desk'?'coffee':place==='music'?'records':place},things:dining?[{shape:'table',a:1,b:3.74,w:1,d:1,h:.76,solid:true}]:[],
    kind:place==='bar'?'bar':dining||['barista','server','cook'].includes(place)?'eat':'shop',
    staff:crew[place]?[spot]:[],seats:dining?[spot]:[]};
  p.spot=spot;p.sitting=dining;p.laptop=place==='desk';p.machine=place==='barista';
  sim.room={...plan};
  sim.doorway={actors:[p],plan,occupied:new Set(plan.seats),floor:0};
  return {p,w};
}

function accessible(){
  const found=new Map(),byText=new Map(episodes.map(e=>[e.question,e]));
  for(const place of ['street','bench','train','rain','court','book','meal','coffee','bar','desk','barber','barista','server','cook','counter','bartender','gym','music','shop']){
    for(let id=1;id<=185;id++){
      const {w,p}=scene(id,place);
      for(const line of w.chatOptions(p)){
        const e=byText.get(line);
        if(e && !found.has(e))found.set(e,{id,place});
      }
    }
  }
  return found;
}

test('every sequence can be reached using a real menu and every branch has its own ending',()=>{
  const found=accessible();
  assert.deepEqual(episodes.filter(e=>!found.has(e)).map(e=>e.id),[]);
  const paths=new Set(),ids=new Set();
  for(const [e,{id,place}] of found){
    assert.ok(!ids.has(e.id));ids.add(e.id);
    assert.equal(new Set(e.returning.slice(1)).size,3,e.id);
    const endings=new Set();
    for(let i=0;i<3;i++)for(let j=0;j<2;j++){
      const {w,p}=scene(id,place);
      assert.ok(w.chatOptions(p).includes(e.question));
      const first=w.spokenTurn(p,e.question);
      assert.equal(first.text,e.start);
      const lines=w.chatOptions(p);
      assert.deepEqual(lines.slice(0,3),e.paths.map(a=>a[0]));
      assert.deepEqual(lines,w.chatOptions(p));
      const mid=w.spokenTurn(p,lines[i]);
      assert.equal(mid.text,e.paths[i][1]);
      const choices=w.chatOptions(p);
      assert.deepEqual(choices.slice(0,2),[e.paths[i][2],e.paths[i][4]]);
      const end=w.spokenTurn(p,choices[j]);
      const authored=e.paths[i][3+j*2];
      assert.ok(end.text===authored || i===2 && j===1 && end.text.startsWith(authored+' '),e.id);
      endings.add(end.text);
      assert.equal(end.event,i===2?j?'hurt':'repair':j?'ordinary':'connection');
      const history=w.record.conversations[0];
      assert.equal(history.rows.length,6);
      assert.deepEqual(history.outcome,{id:e.id,path:i,end:j});
      const saved=JSON.parse(JSON.stringify(w.record));
      const next=scene(id);
      next.w.restore(saved);
      const contact=next.w.record.conversations[0];
      assert.deepEqual(contact.outcome,history.outcome);
      assert.ok(!next.w.chatOptions({...next.p,id:id+1000}).includes(e.returning[0]));
      if(i===2){
        assert.ok(contact.relationship.tension>0);
        assert.ok(!next.w.chatOptions(next.p).includes(e.returning[0]));
        for(let n=0;n<4 && contact.relationship.tension;n++)next.w.quickTurn(next.p,'apology');
        assert.equal(contact.relationship.tension,0);
        next.w.sim.elapsed+=36;
      }
      assert.equal(next.w.chatOptions(next.p)[0],e.returning[0]);
      const reply=next.w.quickTurn(next.p,'greet');
      assert.equal(reply.text,e.returning[i===2?3:j?2:1]);
      assert.ok(!contact.outcome);
      paths.add(history.rows.map(r=>r.text).join(' / '));
    }
    assert.equal(endings.size,6,e.id);
  }
  assert.equal(paths.size,episodes.length*6);
});

test('no malformed memory, stale room or injury may inject a reply',()=>{
  for(const bad of [null,'street',{id:'pencil',path:5,end:0},{id:'__proto__',path:0,end:0},{id:'cup',path:0,end:'1'}])
    assert.equal(readOutcome(bad),undefined);
  const {w,p}=scene(4,'desk');
  const question=w.chatOptions(p).find(line=>episodes.some(e=>e.question===line));
  w.spokenTurn(p,question);
  const next=w.chatOptions(p)[0];
  p.wound={};
  assert.ok(!w.chatOptions(p).includes(next));
  delete p.wound;
  w.sim.room=w.sim.doorway=null;
  assert.ok(!w.chatOptions(p).includes(next));
});
test('a succession of strangers in the same setting can each tell a different story',()=>{
  const {w}=scene(0,'train');
  const seen=[];
  for(let id=1;id<=35;id++){
    const {p}=scene(id,'train');
    const options=w.chatOptions(p);
    assert.deepEqual(w.chatOptions(p),options);
    const question=options.find(q=>episodes.some(e=>e.question===q));
    assert.ok(question,id);
    assert.ok(!seen.slice(-12).includes(question),question);
    const opening=w.spokenTurn(p,question);
    assert.ok(opening.thread);
    seen.push(question);
  }
});
