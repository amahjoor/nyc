import test from 'node:test';
import assert from 'node:assert/strict';
import {planRoom} from '../dist/interiors.js';
import {tableForSeat} from '../dist/dining-place.js';
import {roomPoint} from '../dist/room.js';
import {pathsFromDoor} from '../dist/room-walk.js';
import {createCafeQuestions} from '../dist/cafe-questions.js';
import {seatedCheck} from '../dist/seated-phone.js';
import {createReaderAttention} from '../dist/reader-attention.js';
import {sipElapsed} from '../dist/service-timing.js';
import {typeReply} from '../dist/handset-text.js';
import {readerScroll} from '../dist/handset-scroll.js';

function tableAt(cycle=3,age=1.24){
  const mark={duration:3.7,interval:12.55,offset:0};
  const guest={sitting:true,seat:{},x:0,y:0,z:0,heading:0,carry:'drink-espresso',
    tableGlass:mark,look:{member:16,height:1.577618098047}};
  const player={mode:'walk',x:0,y:0,z:1.33,angle:Math.PI};
  const room={place:{id:'local'},finish:{cafe:'espresso'},a:1,b:4,register:{a:3,b:1}};
  const captions=[],lines=[];
  const sim={player,room,shopping:{},doorway:{actors:[guest],plan:room},_say:s=>captions.push(s)};
  const work={speak:(...args)=>lines.push(args)};
  const figures={seatedTime:cycle*mark.interval+mark.duration+.24+age};
  const cafe=createCafeQuestions(),readers=createReaderAttention();
  const ask=()=>cafe.ask(sim,figures);
  function step(dt,voice){
    const t=figures.seatedTime+=dt;
    const cue=seatedCheck(guest,guest.look,t);
    readers.begin(player,0);
    if(cue)readers.notice(guest,cue,0,.46,0,guest.heading+(guest.cafeQuestion?.swivel||0),guest.look.height,0);
    cafe.advance(sim,figures,work,voice);
    return cue;
  }
  return {guest,player,room,mark,sim,figures,cafe,lines,captions,step,ask};
}

test('ask a regular from the aisle and keep all ordering and seating controls',()=>{
  const {sim,cafe,figures,room,guest,player}=tableAt();
  const prompt=()=>cafe.prompt(sim,figures);
  assert.equal(prompt(),'G · Ask about the espresso');
  for(const [object,vars] of [
    [sim,{seat:{}}],[sim.shopping,{eating:{},order:{},basket:{}}],[player,{mode:'sit',angle:0,z:3}],
    [sim.doorway,{closed:true,handoff:{}}],[figures,{tableMate:()=>({})}],
    [guest,{reading:{},laptop:{},reaction:{},escape:{},talkingTo:{},visit:{},sitting:false,heading:Math.PI}],
    [guest.seat,{leaving:true,weight:.71}],[room,{register:{a:1,b:4}}],[guest.tableGlass,{timed:true}],
  ])for(const [key,value] of Object.entries(vars)){
    const old=object[key];object[key]=value;
    assert.equal(prompt(),undefined,key);
    assert.equal(cafe.ask(sim,figures),false,key);
    object[key]=old;
  }
  assert.ok(prompt());
});

test('the bakery aisle uses the same guest interaction while the register stays available',()=>{
  const {sim,cafe,figures,room,guest}=tableAt();
  room.finish={bakery:'gelato'};
  guest.carry='drink-cappuccino';
  assert.equal(cafe.prompt(sim,figures),'G · Ask about the cappuccino');
  room.register={a:room.a,b:room.b};
  assert.equal(cafe.ask(sim,figures),false);
  room.register=null;
  assert.ok(cafe.ask(sim,figures));
});

test('the speaker finishes a sip before replying and looks back after a delayed voice',()=>{
  const {guest,mark,player,figures,lines,captions,step,ask}=tableAt(0,-2.22);
  const slow={replyingTo:a=>a===guest};
  assert.ok(ask());
  assert.match(captions[0],/espresso/);
  for(let i=0;i<52;i++)step(1/30,slow);
  assert.equal(lines.length,0);
  assert.equal(mark.heldAt,undefined);
  for(let i=0;i<174;i++)step(1/30,slow);
  assert.equal(guest.talkingTo,player);
  assert.ok(mark.heldAt<figures.seatedTime);
  assert.equal(lines.length,1);
  assert.equal(lines[0][0],guest);
  const signal=lines[0][3];
  assert.ok(!signal.aborted);
  assert.equal(captions[1],'“'+lines[0][1]+'”');
  for(let i=0;i<30;i++)step(1/30);
  assert.equal(guest.talkingTo,undefined);
  assert.ok(mark.heldAt!=null);
  for(let i=0;i<30;i++)step(1/30);
  assert.equal(guest.cafeQuestion,undefined);
  assert.equal(mark.heldAt,undefined);
  assert.ok(sipElapsed(mark,figures.seatedTime)>mark.duration);
});

test('a question between keystrokes releases the finger, keeps the word and returns to the same bubble',()=>{
  for(const hz of [15,30,60,120]){
    const {guest,player,figures,cafe,sim,mark,lines,captions,step,ask}=tableAt();
    assert.ok(ask());
    let held,looks=0,next=false,last;
    for(let i=0;i<hz*6;i++){
      const cue=step(1/hz),time=cue.screenTime??cue.time;
      const finger=typeReply(time,cue.thread);
      assert.equal(cue.mode,'text');
      if(i===hz)assert.ok(ask());
      if(guest.cafeQuestion?.age>.05){
        held??=finger.panel;
        assert.equal(finger.contact,0);
        assert.equal(finger.panel,held);
        if(cue.glance?.head>.97)looks++;
      }else if(held && finger.panel>held)next=true;
      if(last)assert.ok(time>=last-1e-8 && time-last<1/hz+1e-7);
      last=time;
    }
    assert.ok(held && next && looks>hz*2);
    assert.equal(lines.length,1);
    assert.equal(mark.heldAt,undefined);
    assert.match(cafe.prompt(sim,figures),/regular/);
    assert.ok(ask());
    assert.equal(captions.at(-1),'“Do you come here often?”');
    for(let i=0;i<hz*2;i++)step(1/hz);
    assert.equal(lines.length,2);
    player.z=3;
    step(1/hz);
    assert.ok(lines[1][3].aborted);
    player.z=1.33;
    for(let i=0;i<hz*7;i++)step(1/hz);
    assert.equal(ask(),false);
    assert.equal(guest.cafeQuestion,undefined);
  }
});

test('a guest finishes the drag, gives one answer, then returns to the same line',()=>{
  const {guest,mark,step,lines,ask}=tableAt(2,1.71);
  assert.ok(ask());
  let panel,down=false,resumed=false;
  for(let i=0;i<480;i++){
    const cue=step(1/60);
    const touch=readerScroll(cue);
    if(!guest.cafeQuestion?.reading && !panel && touch.contact===1)down=true;
    if(guest.cafeQuestion?.reading){
      assert.equal(touch.contact,0);
      panel??=touch.panel;
      assert.equal(touch.panel,panel);
    }
    if(!guest.cafeQuestion && panel && touch.panel!==panel)resumed=true;
  }
  assert.ok(down && panel && resumed);
  assert.equal(mark.heldAt,undefined);
  assert.equal(lines.length,1);
});

test('answering replaces the automatic glance and preserves the progress of a half typed word',()=>{
  for(const delay of [.02,.27,.52,.9]){
    const {guest,step,ask}=tableAt(3,.7);
    let cue;
    for(let i=0;i<120;i++){
      cue=step(1/60);
      if(cue.glance)break;
    }
    assert.ok(cue?.glance);
    for(let i=0;i<delay*60;i++)step(1/60);
    assert.ok(ask());
    let last,responded=false,back=false,previous=0;
    for(let i=0;i<351;i++){
      const next=step(1/60),time=next.screenTime??next.time;
      const head=next.glance?.head||0;
      if(i>0)assert.ok(Math.abs(head-previous)<.1);
      previous=head;
      if(last)assert.ok(time-last>=-1e-6 && time-last<1/60+1e-5);
      last=time;
      if(guest.cafeQuestion?.age>.8)responded=true;
      if(responded && !guest.cafeQuestion){
        assert.ok(head<.001);
        back=true;
      }
    }
    assert.ok(back);
  }
});

test('leaving, taking a seat or starting service restores the cup and cancels a pending line',()=>{
  for(const leave of [
    ({sim})=>sim.room=null,
    ({sim})=>sim.seat={},
    ({sim})=>sim.shopping.order={},
    ({sim})=>sim.doorway.actors=[],
    ({guest})=>guest.rising=guest.seat.leaving=true,
  ]){
    const state=tableAt(),{step,ask,mark,guest,lines}=state;
    assert.ok(ask());
    for(let i=0;i<60;i++)step(1/60);
    assert.ok(mark.heldAt && lines.length);
    leave(state);
    step(1/60);
    assert.ok(lines[0][3].aborted);
    assert.equal(guest.cafeQuestion,undefined);
    assert.equal(guest.talkingTo,undefined);
    assert.equal(mark.heldAt,undefined);
  }
});

test('a guest lowers their speaking hand before reaching for the phone and does not greet the player twice',()=>{
  for(const hz of [15,30,60,120]){
    const {guest,mark,step,ask,player,figures}=tableAt(3,-2);
    assert.ok(ask());
    let listening=false,lowered,first,lifted=false;
    for(let i=0;i<11*hz;i++){
      const cue=step(1/hz);
      if(guest.talkingTo===player)listening=true;
      else if(listening)lowered??=figures.seatedTime;
      if(!cue)continue;
      if(!first){
        first=cue;
        assert.ok(figures.seatedTime-lowered>=1);
        assert.ok(cue.time<=1/hz+.0001);
        assert.equal(cue.lift,0);
      }
      if(cue.lift===1)lifted=true;
      assert.equal(cue.glance,undefined);
    }
    assert.ok(lifted && listening);
    assert.equal(mark.heldAt,undefined);
  }
});

function sidewalkAt(age){
  const state=tableAt(3,age);
  const {guest,mark,sim,player,figures,cafe,lines}=state;
  delete sim.room;delete sim.doorway;
  sim.bystanders=[guest];mark.patio=true;
  guest.talkingTo=player;
  const readers=createReaderAttention();
  const audio={
    replyingTo:a=>a===guest && audio.speaking,
    reply(...args){lines.push(args);audio.speaking=true;}
  };
  function frame(dt){
    cafe.advance(sim,figures,null,audio,guest.talkingTo?guest:null);
    const cue=seatedCheck(guest,guest.look,figures.seatedTime);
    readers.begin(player,-1);
    if(cue)readers.notice(guest,cue,0,.46,0,0,guest.look.height,-1);
    figures.seatedTime+=dt;
    return cue;
  }
  return {...state,frame,audio};
}

test('G at a sidewalk table holds the phone through several menu choices and the last line',()=>{
  for(const hz of [15,30,60,120]){
    const {guest,mark,lines,frame,audio,cafe}=sidewalkAt(1.37);
    const dt=1/hz;
    let then,responding=false,held;
    for(let k=0;k<hz*6;k++){
      if(k===2)cafe.reply(audio,guest,'Hey.');
      if(k===2*hz)audio.speaking=false;
      if(k===3*hz)cafe.reply(audio,guest,'I’m here every morning.');
      if(k===4*hz)delete guest.talkingTo;
      if(k===5*hz)audio.speaking=false;
      const cue=frame(dt);
      assert.equal(cue?.mode,'text');
      const at=cue.screenTime??cue.time;
      if(k>0)assert.ok(at>=then-1e-6 && at-then<dt+.0001);
      then=at;
      if(mark.heldAt!=null){
        held??=at;
        assert.equal(at,held);
        assert.equal(typeReply(at,cue.thread).contact,0);
      }
      if(k>hz && k<5*hz){
        assert.equal(cue.glance.head,1);
        if(cue.glance.answer!=null)responding=true;
        if(k>2*hz && k<3*hz)assert.equal(cue.glance.answer,undefined);
      }
    }
    assert.ok(responding && then>held);
    assert.equal(guest.cafeQuestion,undefined);
    assert.equal(mark.heldAt,undefined);
    assert.equal(lines.length,2);
    assert.equal(lines[0][0],guest);
    assert.equal(lines[1][1],'I’m here every morning.');
  }
});

test('a quick street greeting waits for the saucer and respects leaving the table or cancelling chat',()=>{
  for(const end of ['leave','cancel','speak']){
    const {guest,sim,mark,figures,frame,lines,cafe,audio}=sidewalkAt(-2.4);
    const signal=new AbortController();
    frame(.033);
    cafe.reply(audio,guest,'Hi there.',undefined,signal.signal);
    for(let i=0;i<54;i++)frame(1/30);
    assert.equal(lines.length,0);
    assert.equal(mark.heldAt,undefined);
    if(end==='cancel')signal.abort();
    if(end==='leave')sim.bystanders.length=0;
    for(let i=0;i<38;i++)frame(1/30);
    assert.equal(lines.length,end==='speak'?1:0);
    if(lines.length){
      assert.ok(sipElapsed(mark,figures.seatedTime)>=mark.duration);
      assert.ok(!lines[0][3].aborted);
      signal.abort();
      assert.ok(lines[0][3].aborted);
    }
    audio.speaking=false;delete guest.talkingTo;
    for(let i=0;i<40;i++)frame(1/30);
    assert.equal(guest.cafeQuestion,undefined);
    assert.equal(mark.heldAt,undefined);
  }
});

test('outdoor menu choices follow the actual order and stop after the follow-up',()=>{
  const {guest,cafe}=sidewalkAt(1.74);
  for(const [carry,label,flavor] of [
    ['drink-lassi','mango lassi',/cardamom|curry/],
    ['drink-egg-cream','egg cream',/seltzer|chocolate/],
    ['drink-shake','shake',/straw|ice cream/],
    ['drink-iced-tea','iced tea',/lemon|ice/],
    ['mug','coffee',/train|cup/],
    ['drink-green-juice','green juice',/apple|ginger/],
  ]){
    const person={...guest,carry};
    const topic=cafe.tableTopic(person);
    assert.equal(topic.name,'How’s the '+label+'?');
    assert.equal(cafe.tableTopic(person).name,topic.name);
    assert.match(topic.answer(),flavor);
    const next=cafe.tableTopic(person);
    assert.equal(next.name,'Do you come here often?');
    assert.ok(next.answer().length>14);
    assert.equal(cafe.tableTopic(person),undefined);
  }
  const pending=cafe.tableTopic(guest);
  guest.rising=true;
  assert.equal(pending.answer(),undefined);
  assert.equal(cafe.tableTopic(guest),undefined);
  guest.rising=false;
  assert.equal(cafe.tableTopic(guest).name,pending.name);
  guest.tableGlass.patio=false;
  assert.equal(cafe.tableTopic(guest),undefined);
});

test('the question stays visible through the sip and leaving never opens a delayed reply',()=>{
  for(const leave of [false,true]){
    const {guest,lines,cafe,frame,audio}=sidewalkAt(-2.55);
    frame(.03);
    let shown=0;
    cafe.reply(audio,guest,'Good with the curry.').whenReady(()=>shown++);
    for(let k=0;k<36;k++)frame(1/30);
    assert.equal(shown,0);
    if(leave)delete guest.talkingTo;
    for(let k=0;k<67;k++){
      frame(1/30);
      assert.equal(shown,lines.length);
    }
    assert.equal(shown,leave?0:1);
    if(leave)assert.equal(guest.cafeQuestion,undefined);
  }
});

test('the aisle across an empty place on the long East Coffee table is within speaking range',()=>{
  const {sim,cafe,figures,guest,player}=tableAt();
  const x=187.6272,z=-50.7003,h=-.5687,tx=Math.sin(h),tz=Math.cos(h);
  const plan=planRoom({place:{kind:'coffee',name:'EAST COFFEE',id:'mercer-coffee',x,z},
    x,z,tx,tz,nx:tz,nz:-tx,width:7.463});
  const seat=plan.seats.find(s=>s.da===1 && Math.abs(s.b-7.3335)<.01);
  guest.diningTable=tableForSeat(plan,seat);
  [guest.x,guest.z]=roomPoint(plan,seat.a,seat.b);
  guest.heading=h;
  sim.doorway.plan=plan;
  sim.room={...plan};
  let spots=0;
  for(const {a,b} of pathsFromDoor(plan,.125,.4)){
    [player.x,player.z]=roomPoint(plan,a,b);
    player.angle=Math.atan2(guest.x-player.x,guest.z-player.z);
    Object.assign(sim.room,{a,b});
    if(!cafe.prompt(sim,figures))continue;
    const d=Math.hypot(player.x-guest.x,player.z-guest.z);
    assert.ok(d>2 && d<2.38);
    spots++;
  }
  assert.ok(spots>10);
  // An arriving customer can take the chair between them.
  const [cx,cz]=roomPoint(plan,seat.a+1.446,seat.b);
  const blocker={sitting:true,x:cx,z:cz};
  [player.x,player.z]=roomPoint(plan,seat.a+2.18,seat.b);
  player.angle=h+Math.PI;
  Object.assign(sim.room,{a:seat.a+2.18,b:seat.b});
  sim.doorway.visitors=new Set([blocker]);
  assert.equal(cafe.prompt(sim,figures),undefined);
  sim.doorway.visitors.clear();
  guest.diningTable={};
  assert.equal(cafe.prompt(sim,figures),undefined);
  guest.diningTable=tableForSeat(plan,seat);
  assert.ok(cafe.ask(sim,figures));
});

function windowAt(side){
  const room=tableAt(),{guest,player}=room;
  guest.diningTable={shelf:true};
  guest.seat.seatKind='stool';
  guest.tablePhone={x:.19,z:.43};
  Object.assign(player,{x:side*1.09,z:-.55,angle:Math.atan2(-side*1.09,.55)});
  return room;
}

test('either side of a window stool allows a turn once the fingertip clears the counter',()=>{
  for(const side of [-1,1]){
    const {guest,player,mark,lines,step,ask}=windowAt(side);
    guest.seat.seatKind='chair';
    assert.equal(ask(),false);
    guest.seat.seatKind='stool';
    const place={...player};
    Object.assign(player,{x:0,z:-1,angle:0});
    assert.equal(ask(),false);
    Object.assign(player,place);
    assert.ok(ask());
    const voice={replyingTo:a=>a===guest};
    let peak=0,last=0,watching=0,returned=false;
    for(let i=0;i<9*60;i++){
      const cue=step(1/60,i<372?voice:null);
      const turn=guest.cafeQuestion,angle=(turn?.swivel||0)*side;
      assert.ok(angle>=0 && angle<=1.59 && Math.abs(angle-last)<.067);
      if(angle>0)assert.equal(turn.release,1);
      if(angle>1.25 && Math.abs(cue.glance?.yaw*side-.718)<.03)watching++;
      if(peak>1 && !angle && turn?.release>0)returned=true;
      assert.equal(guest.heading,0);
      assert.deepEqual(guest.tablePhone,{x:.19,z:.43});
      peak=Math.max(peak,angle);
      last=angle;
    }
    assert.ok(peak>1.29 && watching>240 && returned);
    assert.equal(lines.length,1);
    assert.equal(guest.cafeQuestion,undefined);
    assert.equal(mark.heldAt,undefined);
  }
});

test('walking on during the turn or the reply lets the window guest settle naturally',()=>{
  for(const after of [.78,1.8]){
    const {guest,player,mark,lines,step,ask}=windowAt(1);
    assert.ok(ask());
    for(let i=0;i<60*after;i++)step(1/60);
    let last=guest.cafeQuestion.swivel;
    assert.ok(last>0);
    player.x=4;
    step(1/60);
    assert.equal(lines.length,after>1?1:0);
    if(lines.length)assert.ok(lines[0][3].aborted);
    assert.ok(guest.cafeQuestion.swivel>0);
    for(let i=0;i<80;i++){
      step(1/60);
      const angle=guest.cafeQuestion?.swivel||0;
      assert.ok(angle<=last && last-angle<.067);
      last=angle;
    }
    assert.equal(mark.heldAt,undefined);
    assert.equal(guest.cafeQuestion,undefined);
    assert.equal(lines.length,after>1?1:0);
  }
});

test('leaving a shared desk during a reply brings the hand back before the next tap',()=>{
  const {guest,mark,player,step,ask,lines}=tableAt();
  guest.tablePhone={x:.23,z:.39};
  assert.ok(ask());
  for(let i=0;i<60;i++)step(1/60);
  assert.equal(guest.cafeQuestion.release,1);
  player.z=3;
  let previous=1;
  for(let i=0;i<40;i++){
    step(1/60);
    const current=guest.cafeQuestion?.release||0;
    assert.ok(previous>=current && previous-current<.07);
    previous=current;
  }
  assert.ok(lines[0][3].aborted);
  assert.equal(guest.cafeQuestion,undefined);
  assert.equal(mark.heldAt,undefined);
});

test('walking straight back to a desk cannot restart an interrupted answer',()=>{
  const {guest,mark,player,step,ask,lines}=tableAt();
  guest.tablePhone={x:.23,z:.39};
  assert.ok(ask());
  for(let i=0;i<60 && !(guest.cafeQuestion.release>0);i++)step(1/60);
  player.z=3;
  step(1/60);
  player.z=1.33;
  for(let i=0;i<60;i++)step(1/60);
  assert.equal(lines.length,0);
  assert.equal(mark.heldAt,undefined);
  assert.equal(ask(),true);
});
