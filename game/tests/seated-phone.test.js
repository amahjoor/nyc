import test from 'node:test';
import assert from 'node:assert/strict';
import {readerScroll,scrollPage} from '../dist/handset-scroll.js';
import {createPhoneChecks} from '../dist/street-phone.js';
import {drinkAtSeat} from '../dist/service-timing.js';
import {tableSip} from '../dist/drink-motion.js';
import {phoneBreak,pocketPhone,seatedCheck,phoneHabit} from '../dist/seated-phone.js';

const look={member:6,height:1.73};
test('patrons with a drink can read, text, scroll or just watch the room between sips',()=>{
  const modes=new Set(),phones=createPhoneChecks();
  let full=0,sips=0,quiet=0,frames=0;
  for(let i=0;i<12;i++){
    const mark=drinkAtSeat({x:3.6*i,z:22});
    const actor={seat:{weight:1},sitting:true,tableGlass:mark};
    const sample=t=>phones(actor,look,'seatStool',t,i%2?0:-1,false);
    for(let j=0;j<1800;j++){
      const t=j/30,check=sample(t);
      frames++;
      if(tableSip(mark,t)){
        assert.equal(check,undefined);
        sips++;
      }else if(!check)quiet++;
      else{
        modes.add(check.mode);
        if(check.mode==='read')assert.equal(check.typing,0);
        if(check.lift===1)full++;
        if(j%30===0)assert.deepEqual(sample(t+34),createPhoneChecks()(actor,look,'seatStool',t+34,0,false));
      }
    }
  }
  assert.deepEqual(modes,new Set(['read','text','scroll']));
  assert.ok(full>frames*.16 && full<frames*.54 && quiet>frames*.13 && sips>frames*.2);
});

test('a solitary waiting guest leaves their hands free for company, other activities and standing',()=>{
  const base={sitting:true,seat:{},spot:{}},checks=createPhoneChecks();
  const get=(args,t,busy=false)=>checks({...base,...args},look,'seatBench',t,0,busy);
  let t=0;
  while(t<100 && get({},t)?.lift!==1)t+=.1;
  assert.ok(t<100);
  assert.equal(get({},t,true),undefined);
  for(const key of ['player','escape','suspendCarry','serviceOwner','onTransport','reaction','talkingTo','piano','manicure','reading','rising']){
    assert.equal(get({[key]:true},t),undefined,key);
  }
  for(const seat of [{leaving:true},{weight:.6},null])assert.equal(get({seat},t),undefined);
  assert.equal(get({visit:{mode:'barber'}},t),undefined);
});

test('the plate can interrupt a reply, leaving just enough time to put the phone away',()=>{
  const view={lastServiceTime:25};
  const visit={mode:'restaurant',number:0,view,person:{look}};
  const actor={visit,sitting:true,seat:{}};
  visit.phoneBreak=phoneBreak(visit);
  const at=time=>{
    view.lastServiceTime=time;
    return seatedCheck(actor,look,0);
  };
  assert.ok(at(25.1).pocket<1);
  assert.equal(at(27).mode,'text');
  pocketPhone(visit);
  assert.equal(at(27.1).mode,'text');
  assert.ok(at(27.1).lift>.82);
  assert.ok(at(27.3).lift<.5);
  assert.equal(at(27.5).typing,0);
  assert.equal(at(27.7),undefined);
  visit.interrupted=true;
  assert.equal(at(26.9),undefined);
});

test('a bus rider can finish a reply and pocket the phone before their own stop',()=>{
  let readers=0,quiet=0,completed=0;
  const modes=new Set();
  for(let i=0;i<54;i++){
    const look={member:i,height:1.574+.007*i};
    const seat={seatKind:'chair',seatHeight:.456,weight:1};
    const busTrip={scheduled:45.81},rider={look,busTrip,seat,contactActor:{look},sitting:true,onTransport:true};
    const check=createPhoneChecks();
    let last=0,held=0;
    for(let tick=0;tick<=1940;tick++){
      const t=tick/40;
      busTrip.age=t-1;
      busTrip.remaining=46.81-t;
      const sample=()=>check(rider,look,'seatChair',t,-1,false);
      const cue=sample(),lift=cue?.lift||0;
      assert.ok(Math.abs(lift-last)<.09);
      if(cue)modes.add(cue.mode);
      if(tick%23===0){
        const other=seatedCheck(rider,look,9996);
        assert.deepEqual(other,cue,'the world position and city clock do not drive a seat animation');
      }
      if(lift===1)held++;
      if(t<1.72 || busTrip.remaining<=.42)assert.equal(cue,undefined);
      if(cue?.mode==='text' && cue.time>4.65 && lift===1)completed++;
      last=lift;
    }
    if(held)readers++;
    else quiet++;
    Object.assign(busTrip,{age:5.85,remaining:100,scheduled:3.5});
    assert.equal(seatedCheck(rider,look,4),undefined,'a late bus never starts partway into a check');
    busTrip.scheduled=65;
    for(const changed of [{busTrip:null},{seat:{...seat,weight:.86}},{seat:{...seat,leaving:true}},{sitting:false,seat:null}]){
      assert.equal(check({...rider,...changed},look,'seatChair',20,-1,false),undefined);
    }
  }
  assert.ok(readers && quiet && completed);
  assert.deepEqual(modes,new Set(['read','scroll','text']));
});

test('a seated reader drags the same line under the pad and can stop between strokes',()=>{
  const span=.144*204/740;
  const directions=new Set();
  for(let i=0;i<=72;i++){
    const rhythm=i/72;
    let last,anchor,strokes=0;
    for(let frame=0;frame<=11*120;frame++){
      const t=frame/120,q=scrollPage(t,rhythm);
      assert.ok(q.panel>=0 && q.panel<=1 && q.contact>=0 && q.contact<=1);
      if(last){
        const d=q.panel-last.panel;
        if(Math.abs(d)>1e-10){
          directions.add(Math.sign(d));
          assert.equal(q.contact,1);
          assert.equal(last.contact,1);
        }
        assert.ok(Math.hypot(q.x-last.x,q.y-last.y)<.002);
      }
      if(q.contact===1){
        if(last?.contact!==1){anchor=q.y-span*q.panel;strokes++;}
        assert.ok(Math.abs(q.y-span*q.panel-anchor)<1e-9);
        assert.equal(scrollPage(q.free,rhythm).contact,0);
      }
      last=q;
    }
    assert.equal(strokes,4);
  }
  assert.deepEqual(directions,new Set([-1,1]));
});

test('a café regular rereads the same exchange after an espresso, even on reentry',()=>{
  const tableGlass={interval:12.55,duration:3.7,offset:0};
  const guest={member:16,height:1.577618098047};
  const check=n=>seatedCheck({seat:{},tableGlass},guest,n*tableGlass.interval+5.3);
  const second=check(4),first=check(3);
  assert.equal(first.mode,'text');
  assert.ok(first.typing);
  assert.equal(second.mode,'read');
  assert.ok(second.reread);
  assert.equal(second.thread,first.thread);
  assert.equal(second.typing,0);
  assert.equal(check(5),undefined);
  assert.equal(check(6).reread,true);
  assert.equal(check(1).reread,false);
  assert.equal(check(10).reread,false);
  assert.deepEqual(check(4),second);
});

test('a regular cannot send the same text twice in the next three breaks',()=>{
  const tableGlass={duration:3.71,interval:12.69,offset:1.3};
  let sent=0,revisits=0;
  for(let i=0;i<40;i++){
    const guest={height:1.56+i*.008,member:i},last=new Map();
    for(let n=0;n<53;n++){
      const at=n*tableGlass.interval+5.8-tableGlass.offset;
      const cue=seatedCheck({seat:{},tableGlass},guest,at);
      if(!cue)continue;
      if(cue.mode==='text'){
        assert.ok(!last.has(cue.thread) || n-last.get(cue.thread)>3);
        last.set(cue.thread,n);sent++;
      }
      if(cue.reread){
        assert.equal(cue.mode,'read');
        assert.equal(cue.typing,0);
        assert.ok(last.has(cue.thread));
        revisits++;
      }
    }
  }
  assert.ok(sent>150 && revisits>75);
});

test('a guest who scrolls with a thumb keeps that habit on other seats and types with a free hand',()=>{
  const choices=new Set();
  let checks=0;
  for(let member=1;member<=40;member++){
    const look={member,height:1.73},v={number:1,mode:'cafe',view:{lastServiceTime:2}};
    const actor={seat:{weight:1},visit:v};
    let preferred;
    for(let i=0;i<30;i++){
      v.phoneBreak={start:0,end:9,duration:9,hash:Math.imul(i,0x45d9f3b)>>>0};
      actor.seat.seatKind=i%2?'chair':'stool';
      const cue=seatedCheck(actor,look,2);
      if(cue.mode!=='scroll'){
        assert.equal(cue.oneHand,false);
        continue;
      }
      if(preferred==null)preferred=cue.oneHand;
      assert.equal(cue.oneHand,preferred);
      choices.add(cue.oneHand);
      checks++;
    }
  }
  assert.ok(checks>100);
  assert.deepEqual(choices,new Set([true,false]));
});

test('both grips leave the last page still as a guest gets ready for the next sip',()=>{
  const grips=new Set();
  for(let i=0;i<64;i++){
    const tableGlass=drinkAtSeat({x:3.6*i,z:22});
    const start=tableGlass.duration+.24-tableGlass.offset;
    const person={member:i,height:1.71},actor={seat:{},tableGlass};
    for(let k=0;k<6;k++){
      const t=start+tableGlass.interval*k;
      const first=seatedCheck(actor,person,t+.1);
      if(first?.mode!=='scroll')continue;
      let last,drags=0;
      for(let j=1;j/60<first.time+first.left;j++){
        const cue=seatedCheck(actor,person,t+j/60);
        if(!cue)break;
        const page=readerScroll(cue);
        if(last && Math.abs(page.panel-last.panel)>1e-9){
          assert.equal(cue.typing*page.contact,1);
          assert.equal(last.contact,1);
          assert.ok(Math.abs(page.panel-last.panel)<.08);
          drags++;
        }
        if(cue.left<.85)assert.equal(page.contact,0);
        last=page;
      }
      assert.ok(drags>12);
      grips.add(first.oneHand);
    }
  }
  assert.equal(grips.size,2);
});

test('a plate arriving halfway through a drag stops on the visible line',()=>{
  const view={lastServiceTime:0};
  const visit={mode:'restaurant',view,person:{look},number:2};
  const actor={visit,sitting:true,seat:{}};
  visit.phoneBreak=phoneBreak(visit);
  view.lastServiceTime=2.06;
  const cue=seatedCheck(actor,look,0);
  assert.equal(cue.mode,'scroll');
  const {panel,contact}=readerScroll(cue);
  assert.equal(contact,1);
  assert.ok(panel>0 && panel<1);
  pocketPhone(visit);
  for(let j=0;j<38;j++){
    view.lastServiceTime+=1/60;
    const page=readerScroll(seatedCheck(actor,look,0));
    assert.ok(Math.abs(page.panel-panel)<1e-8);
  }
});

test('regulars can leave phones alone for an entire stay or alternate frequent and occasional checks',()=>{
  const guests=[];
  for(let i=0;i<96;i++){
   const look={member:i,height:1.575+.0036*i};
   const actor={seat:{weight:1},sitting:true,spot:{},look};
   let on=0,checks=0,begin=null,shortest=Infinity,longest=0;
   for(let frame=0;frame<2400;frame++){
    const cue=seatedCheck(actor,look,frame/10);
    if(cue && begin==null){checks++;begin=frame;}
    if(cue)on++;
    if(!cue && begin!==null){
      const span=(frame-begin)/10;
      if(begin>0){shortest=Math.min(shortest,span);longest=Math.max(longest,span);}
      begin=null;
    }
   }
   guests.push({look,checks,on,shortest,longest});
  }
  const quiet=guests.filter(p=>!p.checks);
  assert.ok(quiet.length>9 && quiet.length<34);
  assert.ok(guests.filter(p=>p.checks>=10).length>=8);
  assert.ok(guests.some(p=>p.shortest<4) && guests.some(p=>p.longest>11));
  assert.ok(guests.every(p=>p.on<1800));
  // Occasional users may go a whole stay without checking, too.
  const unplugged=guests.filter(p=>!phoneHabit(p.look).chance);
  assert.ok(unplugged.length>=10 && unplugged.every(p=>!p.checks));
  for(const {look} of unplugged){
    const check=createPhoneChecks();
    const person={look,run:{},state:'rest'};
    for(let n=0;n<6;n++){
      assert.equal(check(person,look,'idle',n*12,-1,false),undefined);
      assert.equal(phoneBreak({mode:'cafe',number:n,view:{lastServiceTime:n},person}),undefined);
    }
    person.calling={active:true};
    assert.ok(check(person,look,'idle',180,-1,false),'a witness can still report an incident');
  }
});

test('an unexpected conversation lowers the active handset and still allows an emergency call',()=>{
  const sample=createPhoneChecks(),actor={sitting:true,seat:{weight:1},spot:{}};
  let t=0;
  while(t<100 && sample(actor,look,'seatChair',t,0,false)?.lift!==1)t+=.1;
  assert.ok(t<100);
  const beat=actor.conversationBeat={elapsed:0};
  const check=elapsed=>{beat.elapsed=elapsed;return sample(actor,look,'seatChair',t+elapsed,0,true);};
  assert.equal(check(0).lift,1);
  assert.ok(check(.25).lift<.6 && check(.25).lift>.3);
  assert.equal(check(.52).lift,0);
  assert.equal(check(.8),undefined);
  actor.calling={shop:true,active:true,spoken:2,talk:4};
  assert.equal(check(2).call,1);
});
