import test from 'node:test';
import assert from 'node:assert/strict';
import {cafeDraft,deskSession,drafts,keyPressure,keys} from '../dist/cafe-draft.js';
import {drinkAtSeat} from '../dist/service-timing.js';
import {tableSip} from '../dist/drink-motion.js';
import {roomLocal} from '../dist/room.js';
import {tableForSeat} from '../dist/dining-place.js';
import {seatedCheck} from '../dist/seated-phone.js';
import {planRoom} from '../dist/interiors.js';
import {populateShop} from '../dist/shop-life.js';
import {createConversation} from '../dist/conversation-motion.js';
import {workCorner} from '../dist/cafe-desk.js';
const cafes=['AOKO MATCHA','COFFEE ROASTERS','ESPRESSO','BRUNCH','VIVI BUBBLE TEA','DAILY PRESS'];
function* shops(){
  for(const name of cafes)for(let i=0;i<60;i++){
    const kind=name==='DAILY PRESS'?'juice':'coffee',x=i*371.123-41,z=i%4*83.3;
    const tx=i%2?1:-1,skew=.3*Math.sin(1.61*i),width=[4,5.2,6.68,7.32,8.7][i%5];
    const plan=planRoom({place:{kind,name,id:'test/'+name+i,x,z},width,x,z,tx,tz:0,nx:0,nz:1,skew},(_,v)=>v>=z-13);
    const view={plan,actors:[],floor:3.7,occupied:new Set()};
    populateShop(view);yield view;
  }
}

test('a solitary guest can open the computer without hanging it over an edge or taking a second place',()=>{
  const found=new Set();
  let total=0,workers=0;
  for(const view of shops()){
    const room=view.plan,regulars=view.actors.filter(a=>a.tableGlass);
    total+=regulars.length;
    const before=view.occupied.size;
    const writer=workCorner(view);
    const interval=writer?.tableGlass.interval;
    assert.equal(workCorner(view)?.tableGlass.interval,interval);
    if(!writer)continue;
    workers++;
    assert.ok(regulars.length>1);
    assert.equal(view.occupied.size,before);
    assert.equal(view.actors.filter(a=>a.laptop).length,1);
    const {laptop:desk,tableGlass:mark,spot}=writer;
    assert.equal(mark.y,desk.y);
    const table=tableForSeat(room,spot);
    const c=Math.cos(desk.heading),s=Math.sin(desk.heading);
    for(const x of [-.16,.16])for(const z of [-.108,.108]){
      const p=roomLocal(room,desk.x+x*c+z*s,desk.z+z*c-x*s);
      assert.ok(Math.abs(p.a-table.a)<table.w/2);
      assert.ok(Math.abs(p.b-table.b)<table.d/2);
    }
    const cup=(mark.x-desk.x)*c-(mark.z-desk.z)*s;
    assert.ok(Math.abs(cup)>.236);
    for(let t=0;t<40;t++)assert.ok(!seatedCheck(writer,writer.look,t));
    found.add(room.finish.cafe);
  }
  assert.equal(found.size,cafes.length);
  assert.ok(workers>total*.05 && workers<total*.2);
});

test('each letter appears on its own keypress and the entire draft fits between sips',()=>{
  const desk={index:0};
  const mark={...drinkAtSeat({x:0,y:0,z:0}),offset:0,interval:19.47,duration:3.15};
  for(const [i,draft] of drafts.entries()){
    let written='';
    const at=t=>cafeDraft(desk,mark,t+i*mark.interval+mark.duration);
    assert.equal(at(.86).touch,1);
    assert.equal(at(1.17).draft,draft);
    let prev=0;
    for(const stroke of draft.strokes){
      const now=stroke.at,frame=at(now+.0001);
      const [page,count,id,pressure]=frame.screen;
      assert.equal(page,i);
      assert.equal(Math.floor(at(now-.001).screen[1]),written.length);
      written+=keys[id].name;
      assert.equal(Math.floor(count),written.length);
      assert.equal(keyPressure(stroke,now),1);
      assert.equal(pressure,1);
      assert.equal(frame.amount,1);
      assert.ok(now>prev+.15);
      prev=now;
    }
    assert.equal(written,draft.line);
    assert.equal(at(14).review,1);
    assert.equal(at(16.68).draft,draft);
    assert.equal(Math.floor(at(16.68).screen[1]),written.length);
    for(let t=0;t<mark.interval;t+=.017){
      if(!tableSip(mark,t))continue;
      const frame=cafeDraft(desk,mark,t+i*mark.interval);
      assert.ok(!frame.amount && !frame.screen[3]);
    }
  }
});

test('the keyboard, display and lid render as one reusable batch with independent key travel',async()=>{
  const {carriedItems}=await import('../dist/carried-items.js');
  const {KEY_SURFACE,TRAVEL}=await import('../dist/cafe-draft.js');
  const props=carriedItems(8,true);
  try{
    const count=props.group.children.length;
    const frame=[1,7.5,keys.find(k=>k.name==='g').id,1];
    props.begin();
    props.add('cafeLaptop',{x:0,y:.756,z:3},.65,null,null,null,frame);
    props.add('cafeLaptop',{x:.71,y:.756,z:1},-.55,null,null,null,[2,9,-1,0]);
    assert.equal(props.group.children.length,count+1);
    const mesh=props.group.children.at(-1);
    assert.equal(mesh.name,'cafeLaptop');
    assert.equal(mesh.count,2);
    const {position,normal,finish,deskFrame}=mesh.geometry.attributes;
    assert.deepEqual(Array.from(deskFrame.array.slice(0,8)),[...frame,2,9,-1,0]);
    const caps=new Set();
    for(let i=0;i<finish.count;i++){
      const key=keys[finish.getX(i)-10];
      if(!key || normal.getY(i)<.99)continue;
      assert.ok(Math.abs(position.getY(i)-KEY_SURFACE)<.0001);
      assert.ok(Math.abs(position.getX(i)-key.x)<=key.w*.5+.0001);
      assert.ok(Math.abs(position.getZ(i)-key.z)<.0085);
      assert.ok(position.getY(i)-TRAVEL>.0125);
      caps.add(key.id);
    }
    assert.equal(caps.size,keys.length);
    props.begin();
    assert.ok(!mesh.visible && mesh.count===0);
  }finally{props.dispose();}
});

test('opposite guests share a table and leave guests across an aisle alone',()=>{
  let turns=0,otherTables=0;
  for(const view of shops()){
    const c=createConversation();
    const guests=view.actors.filter(p=>p.seat && !p.laptop);
    for(let i=0;i<4;i++){
      c.begin(.1,null,-1);
      for(const guest of guests){
        const partner=c.cue(guest,guest.member||0,0)?.target;
        if(!partner || i<3)continue;
        const table=tableForSeat(view.plan,guest.seat);
        assert.equal(table,tableForSeat(view.plan,partner.seat));
        assert.equal(table,guest.diningTable);
        turns++;
      }
    }
    if(new Set(guests.map(g=>g.diningTable)).size>1)otherTables++;
  }
  assert.ok(turns>300 && otherTables>180);
});

test('an interrupted typist finishes the sip, looks up, then resumes the exact draft',()=>{
  for(const fps of [20,60,120]){
    const mark={interval:11,duration:2,offset:0},desk={index:2};
    let state=deskSession(desk,mark,.1,false);
    for(let i=1;i<=4*fps;i++)state=deskSession(desk,mark,.1+i/fps,true);
    assert.equal(state.draft.listening,1);
    assert.ok(state.clock>=2 && state.clock<2.06);
    assert.ok(!tableSip(mark,state.clock));
    const page=state.draft.screen.slice();
    state=deskSession(desk,mark,45,true);
    assert.deepEqual(state.draft.screen,page);
    assert.equal(state.draft.pressed,null);
    for(let i=1;i<=fps;i++)state=deskSession(desk,mark,45+i/fps,false);
    assert.ok(state.clock>2.5 && state.clock<2.7);
    assert.equal(state.draft.listening,0);
  }
});