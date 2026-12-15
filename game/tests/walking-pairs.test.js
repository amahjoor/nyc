import test from 'node:test';
import assert from 'node:assert/strict';
import {createCrowd,seeded} from '../dist/crowd.js';
import {createWalkingPairs,walkingCompany} from '../dist/walking-pairs.js';
import {createConversation} from '../dist/conversation-motion.js';
import {createGlances} from '../dist/pedestrian-glance.js';
import {inviteCustomer,populateShop} from '../dist/shop-life.js';
import {planRoom} from '../dist/interiors.js';
import {pedestrianRadius} from '../dist/pedestrian-motion.js';

function block({depth=3.2,blocked,seed=5}={}){
  const street={id:'broadway',points:[[0,0],[0,90]],normals:[[-1,0]],length:90,lengths:[0,90],depth};
  let count=18;
  const life={crowding:()=>count/street.length,wardrobe:()=>({casual:1})};
  const crowd=createCrowd({life,capacity:64,range:120,random:seeded(seed),blocked});
  const frame={walks:[street],focus:{x:2,z:45},time:0,hours:13,cars:[]};
  const step=dt=>{frame.time+=dt;crowd.update(dt,frame);};
  step(0);
  const groups=crowd.people.map(walkingCompany).filter(p=>p?.first).map(p=>p.group);
  function keep(...actors){
    count=actors.length;street.crowdedAt=-1;
    crowd.people.splice(0,crowd.count,...actors);
    step(0);
  }
  return {crowd,street,groups,keep,step};
}

test('friends share a route without extra arrivals, missing stretches, cloned outfits or circular save data',()=>{
  for(const depth of [1.5,2,3.2]){
    let found=0;
    for(let seed=1;seed<=8;seed++){
      const {crowd,groups}=block({depth,seed});
      try{
        assert.equal(crowd.count,18);
        assert.equal(new Set(crowd.people.map(p=>Math.floor(p.s/5))).size,18);
        for(const {a,b} of groups){
          found++;
          assert.equal(walkingCompany(a).friend,b);
          assert.equal(walkingCompany(b).friend,a);
          assert.equal(a.way,b.way);
          assert.ok(Math.abs(a.s-b.s)<.4);
          assert.notEqual(a.look.member,b.look.member);
          assert.ok(Math.abs(a.lane-b.lane)>.78);
          assert.ok(Math.min(a.lane,b.lane)>.46 && Math.max(a.lane,b.lane)<depth-.41);
          assert.doesNotThrow(()=>JSON.stringify(a));
        }
      }finally{crowd.dispose();}
      for(const {a,b} of groups)assert.ok(!walkingCompany(a) && !walkingCompany(b));
    }
    assert.equal(found>0,depth>=2);
  }
});

test('two people go single file around a closure, then return alongside without sliding or overlap',()=>{
  for(const hz of [15,30,60]){
    const blocked=(x,z)=>z>=18 && z<=21 && x<2.36;
    const {crowd,groups,keep,step}=block({blocked});
    try{
      const {a,b}=groups.find(g=>g.a.s<12 && g.a.way===1);
      keep(a,b);
      let narrow=false;
      for(let i=0;i<18*hz;i++){
        const ax=a.x,az=a.z,bx=b.x,bz=b.z;
        step(1/hz);
        const gap=Math.hypot(a.x-b.x,a.z-b.z);
        assert.ok(gap>=pedestrianRadius(a)+pedestrianRadius(b)-.001);
        assert.ok(Math.max(Math.hypot(a.x-ax,a.z-az),Math.hypot(b.x-bx,b.z-bz))<1.9/hz);
        assert.ok(!blocked(a.x,a.z) && !blocked(b.x,b.z));
        if(a.z>18 && b.z<21 && Math.abs(a.x-b.x)<.3){
          narrow=true;
          assert.ok(!walkingCompany(a).group.chat);
        }
      }
      assert.ok(narrow && a.z>31 && b.z>31);
      assert.ok(Math.abs(a.z-b.z)<.35 && Math.abs(a.x-b.x)>.8);
      assert.equal(walkingCompany(a).group.chat,true);
    }finally{crowd.dispose();}
  }
});

test('a blocked placement leaves both original walkers alone and an occupied crossing remains optional',()=>{
  const pairs=createWalkingPairs();
  const run={depth:3.2,length:90};
  const a={run,x:1,z:2,s:2,way:1,lane:1,phase:0,age:0,state:'walk',look:{member:2,pace:1.3}};
  const b={...a,x:2,z:8,s:8,way:-1,look:{member:3,pace:1.4}};
  const place=(actor,s,lane,way)=>({x:lane,z:s,y:0,s,lane,way,look:actor.look});
  const old=JSON.stringify([a,b]);
  assert.equal(pairs.join(a,b,5,5,(p,...args)=>p===a && place(p,...args)),false);
  assert.equal(JSON.stringify([a,b]),old);
  assert.ok(pairs.join(a,b,5,5,place));
  const link={kind:'cross',end:1,run:{}};
  pairs.remember(a,1,link);
  a.state='wait';a.hop=link;
  pairs.update(.05,[a,b]);
  assert.equal(walkingCompany(b).pace,undefined);
  assert.equal(pairs.turn(b,1,[]),undefined);
  assert.equal(pairs.turn(b,1,[{link}]),link);
  assert.equal(b.state,'walk');
  assert.equal(b.hop,undefined);
  b.visit={};
  pairs.update(.05,[a,b]);
  assert.ok(!walkingCompany(a) && !walkingCompany(b));
});

test('a walking conversation takes turns, makes brief eye contact and yields to a close pass',()=>{
  const {groups:[pair],step,keep,crowd}=block();
  const {a,b}=pair,actors=[a,b];
  keep(a,b);
  const talk=createConversation(),looks=createGlances(),dt=1/30;
  const seated={sitting:true,seat:{weight:1},x:3,y:0,z:0,heading:0};
  const solo={state:'rest',x:4,y:0,z:0,heading:0};
  const count=actors.map(()=>({words:0,lift:0,nod:0,forward:0,across:0}));
  let contact=0;
  const cue=p=>talk.cue(p,p.look.member,-1,null,null,walkingCompany(p));
  try{
    for(let i=0;i<600;i++){
      step(dt);talk.begin(dt,null,-1);looks.begin(dt,null,-1);
      assert.ok(!talk.cue(seated,6,3,null,null,false));
      assert.ok(!talk.cue(solo,7,-1,null,null,null));
      let both=true,otherSpeaking=false;
      for(const [j,p] of actors.entries()){
        const turn=cue(p);
        assert.equal(turn.target,actors[1-j]);
        const aim=looks.pose(p,p.look.member,'walk',p.x,p.y,p.z,p.heading,p.look.height,-1,turn);
        assert.ok(!otherSpeaking || !turn.mouth);
        otherSpeaking=turn.mouth>0;
        if(turn.mouth>.3)count[j].words++;
        if(turn.lift>.4)count[j].lift++;
        if(Math.abs(turn.nod)>.52)count[j].nod++;
        if(Math.abs(aim.yaw)<.18)count[j].forward++;
        const toward=(j?-1:1)*aim.yaw;
        if(toward>.49)count[j].across++;
        if(toward<.35)both=false;
      }
      if(both)contact++;
    }
    assert.ok(contact>5 && contact<120);
    for(const c of count){
      assert.ok(c.forward>330 && c.across>36);
      assert.ok(c.words>60 && c.lift>30 && c.nod>7);
    }
    const at=pair.time;
    a.trafficDodge={};
    step(0);
    assert.equal(pair.chat,false);
    for(let i=0;i<30;i++){
      talk.begin(dt,null,-1);
      for(const p of actors){
        const turn=cue(p);
        assert.ok(!turn?.target && !turn?.mouth);
      }
    }
    assert.equal(pair.time,at);
    assert.ok(!cue(b)?.lift);
  }finally{crowd.dispose();}
});

test('solo errands leave companions together until they go their separate ways',()=>{
  const {groups:[{a,b}],step,keep,crowd,street}=block();
  try{
    keep(a,b);
    for(let i=0;i<18;i++)step(1/30);
    const point={run:street,x:a.x,z:a.z,s:a.s};
    const place={kind:'coffee',name:'Coffee',id:'block',x:0,z:a.z};
    const plan=planRoom({place,x:0,z:a.z,width:8,tx:0,tz:1,nx:1,nz:0});
    const view={plan,floor:a.y,actors:[],occupied:new Set()};
    populateShop(view);
    view.menu=[{name:'Coffee',effect:'pep',price:3}];
    inviteCustomer(view,crowd.people,40,()=>{});
    assert.ok(!a.visit && !b.visit);
    assert.equal(crowd.queueBusRider(point,0),null);
    keep(a);
    assert.ok(!walkingCompany(a));
    assert.equal(crowd.queueBusRider(point,0),a);
    crowd.releaseBusWait(a);
    inviteCustomer(view,crowd.people,43,()=>{});
    assert.equal(view.visitor,a);
    assert.ok(a.visit);
  }finally{crowd.dispose();}
});

test('a refill places only the newcomer, outside view, inside the original catchment',()=>{
  const pairs=createWalkingPairs(),run={depth:2,length:120};
  const a={run,x:1.39,z:20,s:20,y:0,way:1,lane:1.39,heading:0,phase:0,age:2,state:'walk',look:{member:2,pace:1.3}};
  const b={...a,x:1,z:27,s:27,age:0,way:-1,look:{member:3,pace:1.4}};
  const old=JSON.stringify([a,b]);
  const place=(actor,s,lane,way)=>({x:lane,z:s,y:0,s,lane,way,look:actor.look});
  const away=()=>false;
  assert.equal(pairs.refill(b,[a],22,42,away,place),false);
  assert.equal(pairs.refill(b,[a],0,30,p=>p===a,place),false);
  assert.equal(pairs.refill(b,[a],0,30,p=>p.x<.8,place),false);
  assert.equal(pairs.refill(b,[a],0,30,away,()=>null),false);
  assert.equal(JSON.stringify([a,b]),old);
  assert.ok(pairs.refill(b,[a],0,30,away,place));
  assert.deepEqual(a,JSON.parse(old)[0]);
  assert.equal(b.way,a.way);
  assert.equal(walkingCompany(b).friend,a);
  assert.ok(Math.abs(b.x-a.x)>.74 && Math.abs(b.s-a.s)<.2);
  pairs.clear();
});

test('a previously filled block can acquire pairs without exceeding the crowd budget',()=>{
  for(const depth of [1.9,2,3.2]){
    const {crowd,step}=block({seed:1,depth});
    try{
      crowd.people.length=0;
      for(let i=0;i<80;i++){
        const before=crowd.count;
        step(.1);
        assert.ok(crowd.count<=before+1);
      }
      assert.equal(crowd.count,18);
      assert.equal(crowd.people.some(p=>walkingCompany(p)),depth>=2);
    }finally{crowd.dispose();}
  }
});
