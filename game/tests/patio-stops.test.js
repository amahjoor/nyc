import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrowd,dress,seeded } from '../dist/crowd.js';
import {drinkRhythm,sidewalkCoffee,tableSip,streetCups} from '../dist/drink-motion.js';
import { createPatioStops } from '../dist/patio-stops.js';
import {portionBase,portionLevel} from '../dist/food-catalog.js';
import {createCafeQuestions} from '../dist/cafe-questions.js';
import {createReaderAttention} from '../dist/reader-attention.js';
import {typeReply} from '../dist/handset-text.js';
import { seatedCheck } from '../dist/seated-phone.js';
import { seatedRest } from '../dist/seated-rest.js';
import { StreetObjects } from '../dist/street-objects.js';
function scene({rate=30,member=4,way=1,side=1,z=-.8,isOpen=()=>true,carryingCoffee}={}){
 const table={propId:'t',baseX:1,baseZ:0,x:1,y:0,z:0};
 const chair={seatHeight:.47,seatKind:'chair',x:1,y:0,z:-.58,baseX:1,baseZ:-.58,nx:1,nz:0,heading:0,propId:'a',table,venue:'coffee'};
 const mate={...chair,z:.58,baseZ:.58,heading:Math.PI,propId:'b'};
 const street=new StreetObjects(),sim={streetObjects:street,player:{x:6,y:0,z:2},elapsed:0};
 const items=[table,chair,mate].map(q=>({kind:q===table?'cafe-table':'chair',x:q.x,y:0,z:q.z,height:.7,radius:q===table?.28:.213,id:q.propId}));
 street.replace('patio',items);
 const life={crowding:()=>0,wardrobe:()=>({casual:1})};
 const run={id:'park',points:[[3.6,-30],[3.6,30]],normals:[[1,0]],lengths:[0,60],length:60,depth:3.6};
 const crowd=createCrowd({life,random:seeded(8),blocked:(x,z,y,r)=>!!street.contact(x,z,r,y,null)});
 const frame={walks:[run],focus:sim.player,hours:15,junctions:[],cars:[],time:0};
 crowd.update(0,frame);crowd.people.length=0;
 const actor={x:chair.x+side,z,y:0,look:{...dress('casual',seeded(4)),height:1.72,build:1,member,pace:1.4},s:30+z,run,lane:2.6-side,age:3.2,state:'walk',phase:.8,sample:1,forwardPace:1.4,walkSpeed:1.4,way,heading:way>0?0:Math.PI,shove:[0,0]};
 crowd.people.push(actor);
 const seats=[chair,mate],stops=createPatioStops(isOpen,carryingCoffee);
 stops.refresh(seats,[]);crowd.update(0,frame);
 function step(dt=1/rate){
   sim.elapsed+=dt;frame.time=sim.elapsed;
   stops.update(dt,sim,frame.hours,crowd,true);crowd.update(dt,frame);
 }
 return {actor,chair,mate,table,street,items,sim,crowd,stops,frame,step,seats,rate,run};
}

test('a walker turns, takes a seat, checks one message and returns to the same walking line',()=>{
  for(const rate of [12,30,60,120]){
    const {step,sim,crowd,actor,chair,mate,stops}=scene({rate,member:3});
    try{
      step();
      assert.ok(stops.occupied(chair) && !stops.occupied(mate));
      const {fromX,fromZ}=actor.seat;
      let checks=0,held=false,rest=false,down=false;
      for(let i=0;i<rate*30 && actor.patioStop;i++){
        const {x,z}=actor;
        step();
        assert.ok(Math.hypot(actor.x-x,actor.z-z)<1.65/rate);
        const phone=seatedCheck(actor,actor.look,sim.elapsed);
        if(phone){
          assert.equal(phone.mode,'text');
          assert.ok(phone.atTable && phone.seated);
          assert.equal(actor.seat.weight,1);
          assert.equal(actor.seat.progress,1);
          assert.ok(Math.hypot(actor.x-chair.x,actor.z-chair.z)<.001);
          if(!held)checks++;
        }
        held=!!phone;
        down ||= actor.seat?.leaving;
        rest ||= !!seatedRest(actor,sim.elapsed,2,phone);
      }
      assert.ok(rest && down);
      assert.equal(checks,1);
      assert.ok(!actor.patioStop && !actor.seat && !actor.sitting);
      assert.ok(Math.hypot(actor.x-fromX,actor.z-fromZ)<.001);
      for(let i=0;i<rate*3;i++)step();
      assert.ok(actor.state==='walk' && actor.z>fromZ+3);
      assert.ok(!stops.occupied(chair));
    }finally{crowd.dispose();}
  }
});

test('the first step into a chair and the last one out keep the incoming pose',()=>{
  for(const rate of [24,60]){
    const {actor,crowd,step}=scene({rate,member:41,carryingCoffee:()=>true});
    const frames=[];
    actor.clip='walk';actor.time=.48;
    crowd.setFigures({group:{},begin(){},end(){},dispose(){},seconds:()=>1,
      add(id,x,y,z,heading,height,look,distance,clip,time,from,fromTime,fade,carry,reaction,who){
        if(who===actor)frames.push({clip,time,from,fromTime,fade,stop:Boolean(who.patioStop)});
        return true;
      }});
    try{
      for(let i=0;i<rate*36;i++){
        step();
        if(!actor.patioStop)break;
      }
      const first=frames[0],last=frames.at(-1);
      assert.ok(first.stop && !last.stop);
      assert.ok(first.clip==='walk' && first.time>=.48 && first.fade<.2);
      const turn=frames.at(-2);
      assert.ok(turn.stop && turn.from==='idle' && turn.fade>.84);
      assert.ok(last.clip==='idle' || last.from==='idle' && last.fade>.72);
      const clock=last.clip==='idle'?last.time:last.fromTime;
      assert.ok(Math.abs(clock-turn.fromTime-1/rate)<.00001);
      for(let i=1;i<frames.length-1;i++)
        assert.ok(Math.abs(frames[i].fromTime-frames[i-1].fromTime-1/rate)<.00001);
    }finally{crowd.dispose();}
  }
});

// With the current phone habits, member 41 takes coffee and leaves the
// phone in a pocket. Member 220 both carries a drink and writes a message.
const textingRegular=220;
test('a walker brings a takeaway to the left half, texts between sips and leaves holding the same cup',()=>{
  for(const rate of [12,30,60])for(const way of [-1,1]){
    const {actor,crowd,frame,step,sim,chair,stops,seats}=scene({member:textingRegular,rate,way,carryingCoffee:()=>true});
    try{
      assert.ok(sidewalkCoffee(actor,actor.look,'walk',null,0,-1));
      step();
      const {cup,sip,duration}=actor.patioStop;
      assert.ok(cup?.takeaway && cup.x>chair.x);
      const phases=[];
      let last,changed=false,handingBack=false;
      for(let i=0;i<rate*36 && actor.patioStop;i++){
        const age=actor.patioStop.age;
        assert.equal(actor.carry,'cup');
        const mark=actor.tableGlass;
        const drink=mark && tableSip(mark,sim.elapsed);
        const check=seatedCheck(actor,actor.look,sim.elapsed);
        if(mark){
          assert.equal(mark,cup);
          assert.equal(actor.seat.progress,1);
          assert.ok(age<duration && !actor.seat.leaving);
          const phase=drink?age<sip?'first':'last':check?'text':'rest';
          if(phase!==last)phases.push(phase);
          last=phase;
          if(check){
            assert.ok(!drink && age>sip && age<duration-sip);
            assert.equal(check.mode,'text');
            if(!changed){
              const top={...chair.table,y:.028};
              const height=cup.y;
              const next=seats.map(t=>({...t,table:top}));
              stops.refresh(next,[]);
              assert.ok(Math.abs(cup.y-height-top.y)<1e-5);
              assert.equal(chair.cup,null);
              assert.equal(next[0].cup,cup);
              changed=true;
            }
          }
          if(drink?.toHand)handingBack=true;
        }
        step();
      }
      assert.ok(changed && handingBack && !actor.patioStop && !actor.tableGlass);
      assert.deepEqual(phases,['first','rest','text','rest','last']);
      assert.ok(!actor.carry && sidewalkCoffee(actor,actor.look,'walk',null,0,-1));
      assert.equal(drinkRhythm(actor,actor.look,frame.time,'cup').lift,0);
    }finally{crowd.dispose();}
  }
});

test('the guest finishes the first sip before answering and clears the table when interrupted',()=>{
  const {actor,crowd,chair,sim,step}=scene({member:41,carryingCoffee:()=>true});
  const cafe=createCafeQuestions(),figures={seatedTime:0},audio={replyingTo:()=>false};
  try{
    for(let i=0;i<210 && !actor.tableGlass;i++)step();
    const {cup,sip}=actor.patioStop;
    assert.equal(chair.cup,cup);
    Object.assign(sim.player,{x:2,z:.36});
    actor.talkingTo=sim.player;
    assert.equal(cafe.tableTopic(actor).name,'How’s the coffee?');
    for(let i=0;i<180;i++){
      figures.seatedTime+=1/30;
      cafe.advance(sim,figures,null,audio,actor);
      if(actor.patioStop.age<sip)assert.equal(actor.patioStop.heldAt,undefined);
      step();
    }
    assert.ok(actor.patioStop.heldAt>0 && actor.patioStop.age>=sip);
    assert.equal(tableSip(cup,figures.seatedTime),null);
    actor.talkingTo=null;
    for(let i=0;i<42;i++){
      figures.seatedTime+=1/30;
      cafe.advance(sim,figures,null,audio,null);
      step();
    }
    assert.ok(!actor.cafeQuestion);
    chair.tipped=true;
    step();
    assert.equal(actor.tableGlass,null);
    assert.equal(chair.cup,null);
  }finally{crowd.dispose();}
});

test('a conversation cannot keep a cup floating over a vanished patio',()=>{
  const {actor,crowd,sim,stops,chair,step}=scene({member:41,carryingCoffee:()=>true});
  try{
    for(let i=0;i<300 && !actor.tableGlass;i++)step();
    const stop=actor.patioStop;
    assert.ok(actor.tableGlass && stop);
    actor.talkingTo=sim.player;
    stop.heldAt=sim.elapsed;
    stops.refresh([],[]);
    step();
    assert.equal(chair.cup,null);
    assert.equal(actor.tableGlass,null);
    assert.ok(actor.seat.leaving);
    assert.equal(actor.carry,'cup');
  }finally{crowd.dispose();}
});

test('a lost or raised takeaway cannot start a coffee break',()=>{
  const {actor,step,crowd}=scene({member:41,carryingCoffee:()=>false});
  try{step();assert.ok(!actor.patioStop && !actor.carry);}finally{crowd.dispose();}
});

test('a free table can also be a place to rest without taking the phone out',()=>{
  const {step,actor,crowd,sim}=scene({member:11});
  try{
    for(let i=0;i<300;i++){
      step();
      assert.ok(!seatedCheck(actor,actor.look,sim.elapsed));
    }
    assert.ok(seatedRest(actor,sim.elapsed,2));
    const before=actor.patioStop.age;
    step(0);
    assert.equal(actor.patioStop.age,before);
    actor.talkingTo=sim.player;
    for(let i=0;i<410;i++)step();
    assert.equal(actor.patioStop.age,before);
    actor.talkingTo=null;
    for(let i=0;i<420;i++)step();
    assert.equal(actor.state,'walk');
  }finally{crowd.dispose();}
});

test('regulars, the player and closed or shifted furniture keep chairs out of circulation',()=>{
  for(const reason of ['closed','night','seated','regular','approaching','shifted','nearby','phone','other plans']){
    const s=scene({isOpen:()=>reason!=='closed'});
    const {crowd,actor,step,chair,mate,seats,sim,stops,frame}=s;
    try{
      if(reason==='night')frame.hours=23.1;
      if(reason==='seated')sim.seat=mate;
      if(reason==='regular')stops.refresh(seats,[{seat:mate}]);
      if(reason==='approaching')sim.player={x:2,z:-2,y:0};
      if(reason==='shifted')chair.x+=.34;
      if(reason==='nearby')crowd.setExtras([],[{x:1.5,z:-.59,y:0}]);
      if(reason==='phone')actor.onPhone=true;
      if(reason==='other plans')actor.talkingTo=sim.player;
      if(reason==='nearby')crowd.update(0,frame);
      step();
      assert.ok(!actor.patioStop && !stops.occupied(chair),reason);
    }finally{crowd.dispose();}
  }
});

test('an arriving passerby can delay an exit but cannot take the other chair',()=>{
  const {step,crowd,stops,actor,chair,mate,seats}=scene();
  try{
    for(let i=0;i<80;i++)step();
    const visitor={x:actor.seat.fromX,z:actor.seat.fromZ,y:0,look:{height:1.8}};
    crowd.setExtras([],[visitor]);
    const fresh=structuredClone(seats);
    stops.refresh(fresh,[]);
    assert.ok(stops.occupied(fresh[0]) && !stops.occupied(mate));
    for(let i=0;i<900;i++)step();
    assert.equal(actor.seat.weight,1);
    assert.ok(stops.occupied(chair));
    crowd.setExtras([]);
    for(let i=0;i<120;i++)step();
    assert.ok(!actor.sitting && !stops.occupied(chair));
  }finally{crowd.dispose();}
});

test('a side step faces the chair on approach and the sidewalk on exit',()=>{
  for(const way of [-1,1]){
    const {step,actor,crowd}=scene({way,side:1.82,member:1});
    try{
      let inward=false,outward=false;
      for(let i=0;i<840;i++){
        const prev=actor.heading;
        step();
        const turn=actor.heading-prev;
        assert.ok(Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))<.26);
        if(!actor.patioStop)break;
        const seat=actor.seat;
        if(seat.progress>=seat.entry.turn)continue;
        if(!seat.leaving && Math.sin(actor.heading)<-.96)inward=true;
        if(seat.leaving && Math.sin(actor.heading)>.96)outward=true;
      }
      assert.ok(inward && outward);
      assert.equal(actor.state,'walk');
      assert.ok(Math.cos(actor.heading)*way>.999);
    }finally{crowd.dispose();}
  }
});

test('a walker can turn back mid-step when the chair is taken out of service',()=>{
  const {step,actor,chair,crowd,stops}=scene({side:1.94});
  try{
    for(let i=0;i<22;i++)step();
    assert.equal(actor.seat.weight,0);
    chair.tipped=true;
    for(let i=0;i<30;i++){
      const prev=actor.heading;
      step();
      const turn=actor.heading-prev;
      assert.ok(Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn)))<.26);
    }
    assert.equal(actor.state,'walk');
    assert.ok(!stops.occupied(chair));
  }finally{crowd.dispose();}
});

test('a greeting pauses a visitor at the next gap between keystrokes',()=>{
  const {step,crowd,actor,sim}=scene({member:3});
  const cafe=createCafeQuestions(),readers=createReaderAttention();
  const figures={seatedTime:0},audio={replyingTo:()=>false};
  const player=sim.player;
  function frame(){
    figures.seatedTime+=1/30;
    cafe.advance(sim,figures,null,audio,actor.talkingTo?actor:null);
    step();
    const phone=seatedCheck(actor,actor.look,figures.seatedTime);
    readers.begin(player,-1);
    if(phone)readers.notice(actor,phone,actor.x,actor.y+.47,actor.z,actor.heading,actor.look.height,-1);
    return phone;
  }
  try{
    let phone;
    for(let i=0;i<300;i++){
      phone=frame();
      if(phone?.typing>.5 && typeReply(phone.time,phone.thread).contact>0)break;
    }
    assert.ok(phone && typeReply(phone.time,phone.thread).contact>0);
    assert.ok(!cafe.tableTopic(actor),'no drink order at an empty table');
    Object.assign(player,{x:2,z:.5});
    actor.talkingTo=player;
    for(let i=0;i<60 && actor.patioStop.heldAt==null;i++)phone=frame();
    assert.ok(actor.cafeQuestion.reading);
    const at=actor.patioStop.age;
    assert.equal(typeReply(phone.screenTime??phone.time,phone.thread).contact,0);
    for(let i=0;i<132;i++)assert.equal(frame().time,phone.time);
    assert.equal(actor.patioStop.age,at);
    actor.talkingTo=null;
    for(let i=0;i<30;i++)phone=frame();
    assert.ok(!actor.cafeQuestion && actor.patioStop.heldAt==null);
    assert.ok(actor.patioStop.age>at && actor.patioStop.age<at+1);
    assert.ok(phone.greeted && phone.mode==='text');
  }finally{crowd.dispose();}
});

test('a customer can set down their purchase, answer about it and leave with the same drink',()=>{
  for(const [key,name,middle,end] of [
    ['drink-togo-iced-coffee','iced coffee',1.5,1],
    ['drink-togo-latte@1.5','latte',1,.5],
    ['drink-boba','boba',1.5,1],
    ['drink-togo-iced-coffee@0.5','iced coffee',.5,0]
  ]){
    const {actor,crowd,chair,step,sim}=scene({member:textingRegular,carryingCoffee:p=>p.carry===key});
    const cafe=createCafeQuestions();
    try{
      actor.carry=key;step();
      assert.ok(actor.patioStop?.cup);
      let checked=false,first=false,last=false,answer,opening;
      let level=portionLevel(key);
      const changes=[];
      for(let i=0;i<1300 && actor.patioStop;i++){
        assert.equal(portionBase(actor.carry),portionBase(key));
        const mark=actor.tableGlass;
        if(mark){
          const sip=tableSip(mark,sim.elapsed);
          first||=!!sip?.fromHand;
          last||=!!sip?.toHand;
          if(!opening && sip?.fromHand)opening=cafe.tableTopic(actor);
          const current=portionLevel(actor.carry);
          if(current!==level){
            assert.ok(sip?.swallow>.8);
            changes.push(current);
            level=current;
          }
          if(seatedCheck(actor,actor.look,sim.elapsed)){
            assert.equal(sip,null);
            assert.equal(chair.cup,mark);
            checked=true;
            if(!answer){
              assert.equal(level,middle);
              assert.equal(opening?.name,'How’s the '+name+'?');
              answer=opening.answer();
            }
          }
        }
        step();
      }
      assert.ok(first && last && checked && answer);
      assert.ok(!actor.patioStop && !actor.tableGlass && !chair.cup);
      assert.deepEqual(changes,middle===portionLevel(key)?[end]:[middle,end]);
      assert.equal(portionLevel(actor.carry),end);
      assert.equal(actor.state,'walk');
    }finally{crowd.dispose();}
  }
});

test('patio stops exclude empty cups, open barware, unrelated purchases and drinks mid-sip',()=>{
  for(const key of ['drink-togo-tea@0','drink-beer','plate-togo-bagel','drink-water','drink-togo-no-such-drink','drink-togo-latte']){
    const {actor,crowd,step}=scene({member:41,carryingCoffee:()=>key!=='drink-togo-latte'});
    try{
      actor.carry=key;step();
      assert.ok(!actor.patioStop,key);
      assert.equal(actor.carry,key);
    }finally{crowd.dispose();}
  }
});

test('a purchase needs a fresh, lowered grip on that particular drink',()=>{
  const cups=streetCups(),actor={carry:'drink-togo-iced-coffee'};
  cups.followOrder(actor,13,.83);
  assert.ok(!cups.ready(actor,14));
  cups.followOrder(actor,14,.01);
  assert.ok(cups.ready(actor,15));
  assert.ok(!cups.ready(actor,16));
  actor.carry='drink-togo-latte';
  assert.ok(!cups.ready(actor,15));
  actor.carry=null;
  assert.ok(!cups.ready(actor,15));
});
