import test from 'node:test';
import assert from 'node:assert/strict';
import {createCrowd, dress, seeded} from '../dist/crowd.js';
import {DANGERS, BACK_PACE, temperament, safeDistance, glimpses, reactionTimes, choosePlan, flightCourse, catchesFright} from '../dist/street-threat.js';
import {pedestrianSituation} from '../dist/street-reactions.js';
import {walkingCompany} from '../dist/walking-pairs.js';

const angleBetween=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
// Forty different people: the same wardrobe, their own heights, builds and voices.
const cast=Array.from({length:40},(_,i)=>({id:i,bold:i%5<3,look:dress('casual',seeded(100+i))}));

test('people differ in nerve, and the same person is the same every time',()=>{
  const nerves=cast.map(person=>temperament(person).nerve);
  assert.ok(Math.max(...nerves)-Math.min(...nerves)>.5);
  for(const person of cast){
    const t=temperament(person);
    assert.strictEqual(temperament(person),t);
    for(const value of Object.values(t))assert.ok(value>=0 && value<=1);
    const safe=safeDistance(person,'shot');
    assert.ok(safe>=DANGERS.shot.safe[1] && safe<=DANGERS.shot.safe[0]);
  }
  const bold=cast.filter(p=>p.bold), timid=cast.filter(p=>!p.bold), mean=list=>list.reduce((sum,p)=>sum+temperament(p).nerve,0)/list.length;
  assert.ok(mean(bold)>mean(timid)+.2);
  assert.ok(temperament({bold:true,look:{height:1.2,voiceKey:'kid'}}).nerve<temperament({bold:true,look:{height:1.8,voiceKey:'kid'}}).nerve);
});

test('a gun is made out sooner up close, in front and when it is raised, and never on a line',()=>{
  const lowered={kind:'gun',raised:false}, raised={kind:'gun',raised:true};
  // Right beside it there is no missing it, whichever way they face.
  assert.ok(glimpses(lowered,3,-1,{chance:.99}));
  // Behind somebody's back it goes unseen, and so does a lowered pistol from across the avenue.
  assert.ok(!glimpses(lowered,9,-.8,{chance:0}));
  assert.ok(!glimpses(lowered,24,1,{chance:0}));
  assert.ok(glimpses(raised,24,1,{chance:.05}));
  // The share of glances that catch it falls away with distance instead of stopping at a ring.
  const share=(danger,d,options)=>{let seen=0;for(let i=0;i<200;i++)if(glimpses(danger,d,1,{...options,chance:(i+.5)/200}))seen++;return seen/200;};
  const near=share(lowered,5), mid=share(lowered,9), far=share(lowered,13);
  assert.ok(near>.7 && mid>.25 && mid<near-.2 && far>.05 && far<mid-.1,[near,mid,far].join());
  assert.ok(share(lowered,9,{aimed:true})>mid+.3);
  assert.ok(share(lowered,9,{distracted:true})<mid*.5);
  // Held down it has to be nearer to be made out at all than when it is up.
  assert.equal(share(lowered,17),0);
  assert.ok(share(raised,17)>.3);
});

test('a shot starts people before they think, and a rumour takes longest',()=>{
  for(const person of cast){
    const shot=reactionTimes(person,'shot',10,{chance:.9}), gun=reactionTimes(person,'gun',10,{chance:.9});
    const word=reactionTimes(person,'gun',10,{hearsay:true,chance:.9});
    assert.ok(shot.start>.1 && shot.start<.4 && shot.act>shot.start+.25 && shot.act<1.3);
    assert.ok(gun.start>shot.start-.05 && gun.act>gun.start && gun.act<1.5);
    assert.ok(word.start>gun.start);
  }
  // Sound takes a moment to arrive from the far end of the block.
  assert.ok(reactionTimes(cast[0],'shot',68,{chance:.9}).start>reactionTimes(cast[0],'shot',0,{chance:.9}).start+.15);
  // Not everybody starts on the same frame, and a few are rooted to the spot.
  const starts=new Set(cast.map(p=>reactionTimes(p,'gun',8,{chance:.9}).start.toFixed(2)));
  assert.ok(starts.size>20);
  const rooted=cast.filter(p=>reactionTimes(p,'gun',8,{chance:.1}).act-reactionTimes(p,'gun',8,{chance:.9}).act>.8);
  assert.ok(rooted.length>0 && rooted.length<cast.length/4 && rooted.every(p=>temperament(p).nerve<.14));
});

test('what people do depends on how close it is and whether it is on them',()=>{
  const plans=(kind,d,options)=>cast.map((person,i)=>choosePlan(person,kind,d,{...options,chance:(i*.37)%1}));
  const count=(list,plan)=>list.filter(p=>p===plan).length;
  // Covered at close range most people stop where they are, and the rest run.
  const covered=plans('gun',4,{aimed:true,raised:true});
  const stopped=count(covered,'comply')+count(covered,'kneel')+count(covered,'freeze');
  assert.ok(stopped>cast.length*.4 && count(covered,'bolt')>0 && stopped+count(covered,'bolt')===cast.length);
  // Beside it and not covered: back off or run. Nobody stands there.
  const beside=plans('gun',2.5,{raised:true});
  assert.ok(count(beside,'backoff')>5 && count(beside,'backoff')+count(beside,'bolt')===cast.length);
  assert.ok(plans('gun',15,{raised:true}).every(p=>p==='bolt') && plans('gun',30,{raised:true}).every(p=>p==='bolt'));
  // A shot close by puts a few on the ground. From the next block people hurry off without running.
  const close=plans('shot',6);
  assert.ok(count(close,'duck')>0 && count(close,'duck')<cast.length/2 && count(close,'duck')+count(close,'bolt')===cast.length);
  assert.ok(plans('shot',30).every(p=>p==='bolt') && plans('shot',70).every(p=>p==='leave'));
  // A scuffle is something to step back from and look at.
  assert.ok(plans('fight',2).every(p=>p==='backoff') && plans('fight',6).every(p=>p==='leave') && plans('fight',11).every(p=>p==='watch'));
  for(const kind of Object.keys(DANGERS))for(const d of [1,5,20,60])
    assert.ok(['comply','backoff','bolt','duck','leave','watch','mind','object'].includes(choosePlan(cast[3],kind,d,{chance:.5})));
});

test('a gun pointed at people gets different answers from different people',()=>{
  const crowdOf=Array.from({length:600},(_,i)=>({id:'a'+i,bold:i%5<3,look:dress('casual',seeded(1700+i))}));
  const plans=(d,options)=>crowdOf.map((person,i)=>choosePlan(person,'gun',d,{raised:true,...options,chance:(i*.37)%1}));
  const share=(list,plan)=>list.filter(p=>p===plan).length/list.length;
  // Covered from a few metres: hands up for most of those who stop, knees for the most frightened, and some
  // cannot move at all. The rest run. Nobody is out of reach of it and goes for it.
  const covered=plans(5,{aimed:true});
  assert.ok(share(covered,'comply')>.25 && share(covered,'comply')>share(covered,'kneel') && share(covered,'comply')>share(covered,'freeze'));
  assert.ok(share(covered,'kneel')>.04 && share(covered,'freeze')>.04 && share(covered,'bolt')>.15,[share(covered,'kneel'),share(covered,'freeze'),share(covered,'bolt')].join());
  assert.equal(share(covered,'grab'),0);
  assert.ok(covered.every(p=>['comply','kneel','freeze','bolt'].includes(p)));
  // It is the timid who kneel and the slow who freeze: the same person gives the same kind of answer every time.
  for(const [i,person] of crowdOf.entries()){
    if(covered[i]==='kneel')assert.ok(temperament(person).nerve<.22);
    if(covered[i]==='freeze')assert.ok(temperament(person).quick>.8);
  }
  // Within arm's reach of it, now and then somebody with the nerve goes for it.
  const reach=plans(1.8,{aimed:true});
  assert.ok(share(reach,'grab')>0 && share(reach,'grab')<.08,'going for the gun is rare: '+share(reach,'grab'));
  for(const [i,person] of crowdOf.entries())if(reach[i]==='grab')assert.ok(temperament(person).nerve>.86);
  // Pointed their way from across the street, some get down where they are and the rest run.
  const across=plans(14,{aimed:true});
  assert.ok(share(across,'duck')>.08 && share(across,'duck')<.4 && share(across,'duck')+share(across,'bolt')===1);
  // Not pointed their way, nobody gets down: they go.
  assert.ok(plans(14).every(p=>p==='bolt'));
});

test('a gun that is only being carried is not run from: people step back, walk off, look on or carry on',()=>{
  const crowdOf=Array.from({length:400},(_,i)=>({id:'c'+i,bold:i%5<3,look:dress('casual',seeded(900+i))}));
  const plans=(d,options)=>crowdOf.map((person,i)=>choosePlan(person,'gun',d,{...options,chance:(i*.37)%1}));
  const share=(list,plan)=>list.filter(p=>p===plan).length/list.length;
  for(const d of [1,2.5,5,8,12,14])for(const facing of [false,true])
    assert.ok(plans(d,{aimed:facing}).every(p=>['backoff','leave','watch','mind','object'].includes(p)),'nobody bolts, ducks or puts their hands up');
  // Beside it: a step back, or straight off.
  const beside=plans(2.5);
  assert.ok(share(beside,'backoff')>.5 && share(beside,'backoff')+share(beside,'leave')===1);
  // A few metres off most walk away, some carry on with an eye on it, and now and then somebody says something.
  const close=plans(6);
  assert.ok(share(close,'leave')>.5 && share(close,'mind')>.1 && share(close,'mind')<.35,[share(close,'leave'),share(close,'mind')].join());
  assert.ok(share(close,'object')>0 && share(close,'object')<.08,'objecting is rare: '+share(close,'object'));
  // Nobody stops to look from this close: the curious do that once they are far enough off.
  assert.equal(share(close,'watch'),0);
  const far=plans(13);
  assert.ok(share(far,'mind')>share(close,'mind')+.2 && share(far,'watch')>0 && share(far,'object')===0);
  // With whoever holds it turned their way, fewer carry on.
  assert.ok(share(plans(6,{aimed:true}),'mind')<share(close,'mind')-.05);
  // It is something to keep a few metres from, not the length of the block.
  for(const person of cast){
    const room=safeDistance(person,'gun',false);
    assert.ok(room>=7.5 && room<=16 && room<safeDistance(person,'gun')-20);
  }
  // It gets a second look before anybody does anything, and that look is not a start.
  for(const person of cast){
    const carried=reactionTimes(person,'gun',8,{raised:false,chance:.1}), up=reactionTimes(person,'gun',8,{raised:true,chance:.9});
    assert.ok(carried.act-carried.start>=.45 && carried.act-carried.start<1.4 && carried.act-carried.start>up.act-up.start);
  }
  // Somebody walking away from one alarms nobody who has not seen it for themselves.
  const walker={state:'flee',fear:{stage:'act',gen:0,level:.42,kind:'gun',plan:'leave'}};
  for(let i=0;i<50;i++)assert.equal(catchesFright(walker,3,1,i/50),false);
});

test('nobody runs towards it: flight takes open ground away and bends for cover',()=>{
  const open=()=>9, fear={x:0,z:0,course:null};
  for(const person of cast){
    for(const [x,z] of [[0,10],[7,7],[-12,3],[2,-30],[.5,-1.5]]){
      const at={...person,x,z,heading:Math.atan2(-x,-z)}, away=Math.atan2(x,z);
      const course=flightCourse(at,fear,open);
      assert.ok(angleBetween(course,away)<.56,'in the open, away from it within one line of choice, even when they were walking at it');
    }
  }
  // A wall straight behind: along it, whichever way is clear, and still not back past the gun.
  const walled=(heading,reach)=>Math.cos(heading)>.2 ? .6 : reach;
  for(const person of cast){
    const course=flightCourse({...person,x:0,z:10,heading:0},fear,walled);
    assert.ok(Math.cos(course)<=.2 && Math.cos(course)>-.45,'sideways along the wall');
  }
  // Hemmed in on every side but the one it is on: nowhere to go.
  assert.equal(flightCourse({...cast[0],x:0,z:10,heading:0},fear,heading=>Math.cos(heading)<-.5 ? 9 : .4),null);
  // A side street that would put a building between them and it is worth leaving the straight line for.
  const corridor=(heading,reach)=>{
    for(let t=.5;t<=reach;t+=.5){
      const x=2+Math.sin(heading)*t, z=8+Math.cos(heading)*t;
      if(x<0 || x>4 && (z<10 || z>14))return t-.5;
    }
    return reach;
  };
  const hidden=(x,z)=>x>4.5;
  let turned=0;
  for(const person of cast){
    const at={...person,x:2,z:8,heading:0};
    const straight=flightCourse(at,{x:2,z:0,course:null},corridor);
    assert.ok(angleBetween(straight,0)<.56);
    const covered=flightCourse(at,{x:2,z:0,course:null},corridor,{hidden});
    assert.ok(Math.cos(covered)>.2);
    if(Math.sin(covered)>.35)turned++;
  }
  assert.ok(turned>cast.length*.7,turned+' took the corner');
  // Once on a line they hold it instead of zigzagging between two equal ways out.
  const left=flightCourse({...cast[0],x:0,z:10,heading:0},{x:0,z:0,course:-Math.PI/2},walled);
  const right=flightCourse({...cast[0],x:0,z:10,heading:0},{x:0,z:0,course:Math.PI/2},walled);
  assert.ok(Math.sin(left)<0 && Math.sin(right)>0);
});

test('fright passes from person to person and weakens as it goes',()=>{
  const runner=(gen,level=.8)=>({state:'flee',fear:{stage:'act',gen,level}});
  const share=(other,d,facing)=>{let n=0;for(let i=0;i<200;i++)if(catchesFright(other,d,facing,(i+.5)/200))n++;return n/200;};
  assert.ok(share(runner(0),3,1)>share(runner(0),11,1)+.2);
  assert.ok(share(runner(0),3,1)>share({state:'cower',fear:{stage:'act',gen:0,level:.8}},3,1));
  assert.equal(share(runner(3),3,1),0,'not past the third hand');
  assert.equal(share(runner(0,.3),3,1),0,'a scuffle does not empty the next block');
  assert.equal(share(runner(0),9,-.6),0,'out of earshot behind them');
  assert.ok(share(runner(0),4,-.6)>0,'running feet carry a little way');
  assert.equal(share({state:'walk',fear:{stage:'notice',gen:0,level:.8}},3,1),0,'somebody who has not reacted yet gives nothing away');
  assert.equal(share({state:'walk'},3,1),0);
});

// A sidewalk 3.6 m deep along +z with the carriageway on the -x side and a wall on the other.
function block(perMetre=.16,options={}){
  const depth=3.6,length=240;
  const run={id:'block',points:[[0,0],[0,length]],normals:[[-1,0]],lengths:[0,length],length,depth};
  const crowd=createCrowd({life:{crowding:()=>perMetre,wardrobe:()=>({casual:1})},random:seeded(11),
    blocked:(x,z)=>x>depth+.05,isRoad:x=>x<0,capacity:200,range:150,...options});
  const player={x:1.8,z:120,y:0,mode:'walk',angle:0,armed:false,velocityX:0,velocityZ:0};
  const frame={walks:[run],focus:{x:1.8,z:120},hours:13,junctions:[],cars:[],time:0,player};
  let glance=0;
  const gap=p=>Math.hypot(p.x-player.x,p.z-player.z);
  return {crowd,player,frame,gap,run,
    tick(seconds,each){
      for(let i=0;i<Math.round(seconds*30);i++){
        frame.time+=1/30;crowd.update(1/30,frame);
        if(player.armed && (glance-=1/30)<=0){
          glance=.4;
          crowd.alarm(player.x,player.z,player.raised?36:20,.65,{kind:'gun',angle:player.angle,raised:player.raised,y:0,sight:()=>true,time:frame.time});
        }
        each?.();
      }
    }};
}

test('spoken to, people answer by temperament: a greeting stops them, a taunt sends them off, earns a word or a square-up',()=>{
  const {crowd,player,tick}=block();
  try{
    tick(6);
    const walking=crowd.people.filter(person=>person.state==='walk' && !person.fear && !person.calling);
    assert.ok(walking.length>12);
    const [first,...rest]=walking;
    assert.equal(crowd.social(first,'greet',player),'greets');
    assert.equal(first.state,'rest'); assert.equal(first.eyesOn.follow,player); assert.equal(crowd.hostile(first),false);
    const seen=new Map();
    for(const person of rest){
      const nerve=temperament(person).nerve, result=crowd.social(person,'taunt',player);
      assert.equal(result,nerve<.3 ? 'leaves' : nerve<.72 ? 'objects' : 'squares');
      if(result==='leaves')assert.equal(person.fear.plan,'leave');
      if(result==='objects')assert.equal(crowd.hostile(person),false);
      if(result==='squares')assert.equal(crowd.hostile(person),true);
      if(!seen.has(result))seen.set(result,person);
    }
    assert.ok(seen.has('objects') && seen.has('squares'),'the street has people of each kind: '+[...seen.keys()]);
    // Taunted a second time, the one who only said something walks off.
    assert.equal(crowd.social(seen.get('objects'),'taunt',player),'leaves');
    // Squared up, a greeting is ignored. A word may calm them; another taunt starts the fight.
    const bold=seen.get('squares');
    assert.equal(crowd.social(bold,'greet',player),'ignores');
    const calmed=crowd.social(bold,'defuse',player);
    assert.ok(calmed==='calms' || calmed==='refuses');
    assert.equal(crowd.hostile(bold),calmed==='refuses');
    if(calmed==='calms')assert.equal(crowd.social(bold,'taunt',player),'squares');
    assert.equal(crowd.social(bold,'provoke',player),'fights');
    assert.equal(bold.state,'fight'); assert.equal(crowd.hostile(bold),true);
    assert.equal(crowd.social(first,'provoke',player),'ignores','nobody fights over a hello');
    assert.equal(crowd.social(first,'defuse',player),'ignores');
    tick(2);
  }finally{crowd.dispose?.();}
});

test('a gun raised on a busy sidewalk empties it outwards, and nobody closes on it at a run',()=>{
  const {crowd,player,gap,tick}=block();
  try{
    tick(20);
    const before=crowd.people.filter(p=>gap(p)<30).length;
    assert.ok(before>=8,before+' people about');
    player.armed=true;player.raised=true;
    const last=new Map(), noticed=new Map();
    let ranAtIt=0, time=0;
    tick(25,()=>{
      time+=1/30;
      for(const p of crowd.people){
        const d=gap(p), was=last.get(p);
        if(was!==undefined && d<40 && (was-d)*30>2)ranAtIt++;
        last.set(p,d);
        if(p.fear && !noticed.has(p))noticed.set(p,time);
      }
    });
    assert.equal(ranAtIt,0);
    // They do not all start on the same frame: the first within a second, the last many seconds later.
    const times=[...noticed.values()].sort((a,b)=>a-b);
    assert.ok(times.length>=8 && times[0]<1 && times.at(-1)-times[0]>3 && new Set(times.map(t=>t.toFixed(1))).size>=6);
    const near=crowd.people.filter(p=>gap(p)<25);
    assert.ok(near.every(p=>p.state==='cower' || p.state==='flee' || p.fear || p.avoid),'nobody strolls about within 25 m of it');
    assert.ok(near.length<=before/3,near.length+' of '+before+' left near it');
    // Put away, the street stays wary: those who ran do not turn round and walk back through it.
    player.armed=false;
    const ran=[...noticed.keys()].filter(p=>crowd.people.includes(p)), where=new Map(ran.map(p=>[p,gap(p)]));
    tick(12);
    const settled=ran.filter(p=>crowd.people.includes(p) && p.state==='walk');
    assert.ok(settled.length>=3 && settled.every(p=>p.avoid && gap(p)>=Math.min(where.get(p),p.avoid.keep)-3));
  }finally{crowd.dispose();}
});

test('a gun carried down a busy sidewalk gets looks and room, and a stampede only when it comes up',()=>{
  const {crowd,player,gap,tick}=block();
  try{
    tick(20);
    player.armed=true;
    const plans=new Set(), eyed=new Set(), carriedOn=new Set(), marks=new Map();
    let frames=0, fastest=0;
    tick(16,()=>{
      // How far each of them has got in the last second.
      const second=++frames%30===0;
      for(const p of crowd.people){
        if(gap(p)>30){marks.delete(p);continue;}
        if(p.fear?.plan)plans.add(p.fear.plan);
        if(p.eyesOn)eyed.add(p);
        if(p.avoid?.gun && p.state==='walk')carriedOn.add(p);
        if(!second)continue;
        const was=marks.get(p);
        if(was && (p.fear || p.avoid?.gun))fastest=Math.max(fastest,Math.hypot(p.x-was[0],p.z-was[1]));
        marks.set(p,[p.x,p.z]);
      }
    });
    assert.ok(fastest>1 && fastest<2.5,'nobody runs from it: the quickest covered '+fastest.toFixed(2)+' m in a second');
    assert.ok(plans.has('leave') && !plans.has('bolt') && !plans.has('duck') && !plans.has('comply'),[...plans].join());
    assert.ok(eyed.size>=5,eyed.size+' kept an eye on it');
    assert.ok(carriedOn.size>=2,carriedOn.size+' carried on, keeping their distance');
    // Those keeping their distance know where it is now, not where they first saw it.
    player.z+=6;
    tick(1.5);
    const keeping=crowd.people.filter(p=>p.avoid?.gun && gap(p)<14);
    assert.ok(keeping.length>0 && keeping.every(p=>Math.hypot(p.avoid.x-player.x,p.avoid.z-player.z)<.1));
    // It comes up, and now they run.
    player.raised=true;
    tick(3);
    const running=crowd.people.filter(p=>p.fear?.plan==='bolt' && p.state==='flee');
    assert.ok(running.length>=3,running.length+' ran once it was raised');
    assert.ok(running.every(p=>p.fear.level>=.8 && !p.eyesOn));
  }finally{crowd.dispose();}
});

test('shots clear the block: a start, then everyone in earshot runs and keeps running while it goes on',()=>{
  const {crowd,player,gap,tick}=block();
  try{
    tick(20);
    const about=crowd.people.filter(p=>gap(p)<60);
    const walking=new Map(about.map(p=>[p,gap(p)]));
    assert.equal(crowd.alarm(player.x,player.z,80,.85,{kind:'shot',y:0}),crowd.people.filter(p=>gap(p)<=80).length);
    assert.ok(about.every(p=>p.fear?.stage==='notice' && p.state!=='flee'));
    // Within a third of a second the nearest have ducked or started. Nobody has gone anywhere yet.
    tick(.34);
    const started=about.filter(p=>p.fear.stage!=='notice');
    assert.ok(started.length>=3 && started.length<about.length && started.every(p=>p.state==='cower'));
    tick(1.4);
    assert.ok(about.every(p=>p.fear.stage!=='notice'));
    crowd.alarm(player.x,player.z,80,.85,{kind:'shot',y:0});
    tick(6);
    // Each of them further off than they were, and the ground round the shooter is bare but for anyone lying low.
    const still=about.filter(p=>crowd.people.includes(p));
    assert.ok(still.every(p=>gap(p)>walking.get(p)+4 || p.fear?.plan==='duck'),'everyone has put distance behind them');
    // Whoever is still near it is lying low, or has just got up from lying low and is on their way.
    assert.ok(crowd.people.filter(p=>gap(p)<20).every(p=>p.fear?.plan==='duck' || p.state==='flee' && p.fear?.plan==='bolt'));
    assert.ok(still.filter(p=>p.state==='flee').length>still.length*.6,'and most are still going');
    // Ten quiet seconds later the nearest have slowed to a walk, none of them towards it.
    tick(16);
    const after=about.filter(p=>crowd.people.includes(p));
    assert.ok(after.length>0 && after.every(p=>gap(p)>45));
  }finally{crowd.dispose();}
});

test('backing away keeps the eyes on it and covers ground at the pace the feet are drawn at',()=>{
  const {crowd,player,gap,tick,run}=block(0);
  try{
    tick(.1);
    const look={...dress('casual',seeded(5)),height:1.76,build:1,pace:1.4};
    // Walking up behind somebody who turns out to be holding a pistol.
    const person={run,s:118,way:1,lane:1.8,x:1.8,z:118,y:0,look,state:'walk',age:3,sample:1,shove:[0,0],phase:0,heading:0,bold:true,voiceKey:'backs'};
    crowd.people.push(person);
    player.armed=true;player.raised=true;
    let backing=0, travelled=0, facing=0, was=gap(person);
    tick(6,()=>{
      if(person.fear?.plan!=='backoff' || person.state!=='flee'){was=gap(person);return;}
      backing+=1/30;travelled+=gap(person)-was;was=gap(person);
      facing+=Math.cos(person.heading-Math.atan2(player.x-person.x,player.z-person.z))/30;
    });
    if(backing){
      assert.ok(backing>.5 && backing<2.2);
      assert.ok(Math.abs(travelled/backing-BACK_PACE)<.12,'no faster than the steps');
      assert.ok(facing/backing>.9,'facing it all the while');
    }
    assert.ok(gap(person)>8 && person.state==='flee' && person.fear.plan==='bolt');
    assert.ok(Math.cos(person.heading)<-.8,'turned and running the other way');
    // A paused game still draws them, mid-stride, without moving anybody.
    person.haste=null;
    const held=[person.x,person.z];
    crowd.update(0,{walks:[run],focus:{x:1.8,z:120},junctions:[],cars:[],time:0,player});
    assert.deepEqual([person.x,person.z],held);
  }finally{crowd.dispose();}
});

test('covered at close range the timid kneel, the slow freeze, and now and then somebody goes for the gun',()=>{
  const look={...dress('casual',seeded(5)),height:1.76,build:1,pace:1.4};
  const find=want=>{
    for(let i=0;i<6000;i++){const who={id:'t'+i,bold:i%2===0,look};if(want(temperament(who),who))return who;}
    throw new Error('nobody like that');
  };
  // Each stands on the sidewalk a little way up it from the gunman, who is facing them, and was walking towards him.
  const scene=(who,ahead)=>{
    const made=block(0,{random:()=>.3}), {crowd,player,run}=made;
    made.tick(.1);
    Object.assign(who,{run,s:120+ahead,way:-1,lane:1.8,x:1.8,z:120+ahead,y:0,state:'walk',age:3,sample:1,shove:[0,0],phase:0,heading:Math.PI});
    crowd.people.push(who);
    player.armed=true;player.raised=true;
    return made;
  };
  {
    const timid=find(t=>t.nerve>.14 && t.nerve<.2), {crowd,player,gap,tick}=scene(timid,4.4);
    try{
      tick(2.5);
      assert.equal(timid.fear.plan,'kneel');assert.equal(timid.state,'cower');assert.equal(timid.fear.pose,'kneel');assert.equal(timid.held,true);
      const where=gap(timid);
      // They stay down for as long as it is on them.
      tick(8);
      assert.equal(timid.fear.plan,'kneel');assert.ok(Math.abs(gap(timid)-where)<.05);
      // It swings away: a moment more on their knees, then up and gone.
      player.angle=Math.PI/2;
      tick(1.2);assert.equal(timid.fear.plan,'kneel');
      tick(2.5);
      assert.equal(timid.state,'flee');assert.equal(timid.fear.plan,'bolt');assert.equal(timid.held,false);assert.ok(gap(timid)>where+2);
    }finally{crowd.dispose();}
  }
  {
    const slow=find(t=>t.quick>.8 && t.nerve>.3 && t.nerve<.8), {crowd,gap,tick}=scene(slow,4.4);
    try{
      let frozen=0,up=0;
      tick(6,()=>{if(slow.fear?.plan==='freeze' && slow.fear.pose==='frozen')frozen+=1/30;if(slow.fear?.plan==='comply' && slow.fear.pose==='handsUp')up+=1/30;});
      assert.ok(frozen>1 && frozen<3.6,'rooted for '+frozen.toFixed(1)+' s');
      assert.ok(up>.5,'and then the hands come up');
      assert.ok(gap(slow)>3 && gap(slow)<5);
    }finally{crowd.dispose();}
  }
  {
    const bold=find((t,who)=>who.bold && t.nerve>.86 && t.curious>.4), {crowd,player,gap,tick}=scene(bold,1.7);
    try{
      let knocked=0,fought=0,scared=0;
      tick(5,()=>{
        if(bold.state==='fight')fought+=1/30;
        if(bold.fear && fought)scared++;
        if(crowd.disarmed){knocked++;player.armed=false;}
      });
      assert.ok(fought>.3,'they come at whoever holds it');
      assert.equal(knocked,1,'and get a hand to it once');
      assert.equal(scared,0,'the sight of it does not put them off while they are going for it');
      assert.equal(bold.grabbed,true);
      // Drawn again and put in their face, they do not try it twice.
      player.armed=true;
      tick(4);
      assert.notEqual(bold.state,'fight');
    }finally{crowd.dispose();}
  }
});

test('somebody who saw it stops, turns and phones it in, and a gun turned on them or a blow ends the call',()=>{
  const look={...dress('casual',seeded(5)),height:1.76,build:1,pace:1.4};
  const made=block(0,{random:()=>.3}), {crowd,player,gap,tick,run}=made;
  try{
    tick(.1);
    const witness=(id,ahead)=>{
      const who={id,run,s:120+ahead,way:-1,lane:1.8,x:1.8,z:120+ahead,y:0,look,state:'walk',age:3,sample:1,shove:[0,0],phase:0,heading:Math.PI};
      crowd.people.push(who);return who;
    };
    // Twelve metres up the street, walking this way: they saw it.
    const first=witness('caller',12);
    assert.equal(crowd.callIn(player.x,player.z,26,{y:0,exclude:first}),null,'nobody else is about');
    assert.equal(crowd.callIn(player.x,player.z,26,{y:0}),first);
    assert.equal(crowd.callIn(player.x,player.z,26,{y:0}),null,'one call each');
    const call=first.calling;
    assert.ok(call && !call.active && !call.done);
    tick(.5);assert.equal(call.active,false,'a moment to get the phone out');
    tick(2.5);
    assert.equal(call.active,true);assert.equal(first.state,'rest');
    assert.equal(pedestrianSituation(first),'calling');
    assert.ok(Math.cos(first.heading-Math.atan2(player.x-first.x,player.z-first.z))>.95,'turned to where it happened');
    const stood=gap(first);
    let finished=null;
    tick(6,()=>{if(call.done && finished===null)finished=gap(first);});
    assert.equal(call.done,true);assert.ok(Math.abs(finished-stood)<.3,'stood there for it');
    tick(3);
    assert.equal(first.calling,null);assert.equal(first.state,'walk');
    // The next one has the gun turned on them while they are talking.
    const second=witness('covered',11);
    first.gone=true;
    assert.equal(crowd.callIn(player.x,player.z,26,{y:0}),second);
    tick(3);assert.equal(second.calling.active,true);
    player.armed=true;player.raised=true;
    tick(1.5);
    assert.equal(second.calling?.dropped ?? true,true,'the phone goes down');
    assert.notEqual(pedestrianSituation(second),'calling');
    player.armed=false;player.raised=false;
    // And one who is knocked down before they have said it.
    second.gone=true;
    tick(.2);
    const third=witness('struck',10);
    assert.equal(crowd.callIn(player.x,player.z,26,{y:0}),third);
    tick(1);
    Object.assign(third,{state:'down',down:3});
    tick(.2);
    assert.equal(third.calling.dropped,true);
    // Somebody with their back to it who was not frightened by it saw nothing to report.
    const away=witness('unaware',14);
    Object.assign(away,{way:1,heading:0});third.gone=true;
    assert.equal(crowd.callIn(player.x,player.z,26,{y:0}),null);
  }finally{crowd.dispose();}
});

test('under fire, people near a standing car get down behind the far side of it and stay while it shields them',()=>{
  const look={...dress('casual',seeded(5)),height:1.76,build:1,pace:1.4};
  // Always the choice to take cover when there is any, so that the test is about where and for how long.
  const made=block(0,{random:()=>.05}), {crowd,player,gap,tick,run,frame}=made;
  try{
    // A car parked at the kerb, nose up the street, eight metres on from the shooter.
    const car={id:'parked',x:-1.25,z:128,y:0,angle:0,parked:true,speed:0};
    frame.cars=[car];
    tick(.1);
    const who={id:'covers',run,s:125,way:1,lane:1.8,x:1.8,z:125,y:0,look,state:'walk',age:3,sample:1,shove:[0,0],phase:0,heading:0};
    crowd.people.push(who);
    const fire=()=>crowd.alarm(player.x,player.z,80,.85,{kind:'shot',y:0});
    fire();
    let nearest=Infinity, towards=0, was=gap(who);
    tick(5,()=>{nearest=Math.min(nearest,gap(who));if(gap(who)<was-.02)towards++;was=gap(who);});
    assert.equal(who.fear.plan,'cover');assert.equal(who.state,'cower');assert.equal(who.fear.pose,'cower');
    assert.equal(towards,0,'getting there never took them nearer the gun');
    // Down beyond the far end of it, with the car between them and where the shots came from.
    assert.ok(who.z>car.z+2.3 && Math.abs(who.x-car.x)<1.2,'at '+who.x.toFixed(1)+', '+who.z.toFixed(1));
    assert.ok((who.x-car.x)*(player.x-car.x)+(who.z-car.z)*(player.z-car.z)<0);
    // More shots: they stay where they are.
    const spot=[who.x,who.z];
    for(let i=0;i<4;i++){fire();tick(2);}
    assert.equal(who.fear.plan,'cover');assert.ok(Math.hypot(who.x-spot[0],who.z-spot[1])<.05);
    // The shooter walks round to their side of it: no cover any more, and they are off.
    player.x=-1.25;player.z=136;fire();
    tick(1.5);
    assert.equal(who.fear.plan,'bolt');assert.equal(who.state,'flee');
    const second=gap(who);
    tick(2);
    assert.ok(gap(who)>second+3,'running from where the gun is now');
    // They do not go back behind it.
    assert.equal(who.fear.covered,true);
  }finally{crowd.dispose();}
  // Quiet for a while behind it, they get up and leave. With no car about, nobody waits for one.
  const calm=block(0,{random:()=>.05});
  try{
    calm.frame.cars=[{id:'parked',x:-1.25,z:128,y:0,angle:0,parked:true,speed:0}];
    calm.tick(.1);
    const who={id:'covers',run:calm.run,s:125,way:1,lane:1.8,x:1.8,z:125,y:0,look,state:'walk',age:3,sample:1,shove:[0,0],phase:0,heading:0};
    const open={id:'runs',run:calm.run,s:108,way:-1,lane:1.8,x:1.8,z:108,y:0,look,state:'walk',age:3,sample:1,shove:[0,0],phase:0,heading:Math.PI};
    calm.crowd.people.push(who,open);
    calm.crowd.alarm(calm.player.x,calm.player.z,80,.85,{kind:'shot',y:0});
    calm.tick(5);
    assert.equal(who.fear.plan,'cover');
    assert.notEqual(open.fear.plan,'cover','the nearest car is too far to be any use');
    calm.tick(14);
    assert.ok(who.state!=='cower' && calm.gap(who)>12,'up and away once it has been quiet');
  }finally{calm.crowd.dispose();}
});

test('a round going past somebody puts them on the ground, and one that goes wide of them does not',()=>{
  const look={...dress('casual',seeded(5)),height:1.76,build:1,pace:1.4};
  // A draw that would send everybody running: nobody here gets down unless a round makes them.
  const made=block(0,{random:()=>.9}), {crowd,player,gap,tick,run}=made;
  try{
    tick(.1);
    const stand=(id,x,ahead)=>{
      const who={id,run,s:120+ahead,way:1,lane:x,x,z:120+ahead,y:0,look,state:'walk',age:3,sample:1,shove:[0,0],phase:0,heading:0};
      crowd.people.push(who);return who;
    };
    // Three people up the street. The round goes straight up it from the gun: past the first at arm's length, into
    // the second, and nowhere near the third, who is across the pavement.
    const grazed=stand('grazed',2.6,12), struck=stand('struck',1.8,20), wide=stand('wide',-2.4,12);
    const fire=()=>crowd.alarm(player.x,player.z,80,.85,{kind:'shot',y:0,line:{x:0,z:1,reach:20,hit:struck}});
    fire();
    tick(2.5);
    assert.equal(grazed.fear.plan,'duck');assert.equal(grazed.state,'cower');
    assert.equal(wide.fear.plan,'bolt');assert.equal(wide.state,'flee');
    assert.notEqual(struck.fear.plan,'duck','whoever it hit is dealt with by the wound, not by the fright of a miss');
    const where=gap(grazed);
    // More rounds past them keep them down. They do not get up into it.
    for(let i=0;i<3;i++){fire();tick(1.5);}
    assert.equal(grazed.fear.plan,'duck');assert.ok(Math.abs(gap(grazed)-where)<.2);
    // It stops: a few seconds later they are up and away.
    tick(6);
    assert.equal(grazed.state,'flee');assert.ok(gap(grazed)>where+3);
    // Somebody already running who has one go past their ear drops where they are.
    const runner=stand('runner',1.8,9);
    crowd.alarm(player.x,player.z,80,.85,{kind:'shot',y:0});
    tick(2);
    assert.equal(runner.fear.plan,'bolt');
    crowd.alarm(player.x,player.z,80,.85,{kind:'shot',y:0,line:{x:0,z:1,reach:60,hit:null}});
    assert.equal(runner.fear.plan,'duck');
    // A round that stopped short of them went past nobody.
    const beyond=stand('beyond',1.8,30);
    crowd.alarm(player.x,player.z,80,.85,{kind:'shot',y:0,line:{x:0,z:1,reach:6,hit:null}});
    tick(2.5);
    assert.equal(beyond.fear.plan,'bolt');
  }finally{crowd.dispose();}
});

test('somebody shot while crouched down, on their knees or sitting goes over from there, never from standing',()=>{
  const look={...dress('casual',seeded(5)),height:1.76,build:1,pace:1.4};
  const made=block(0,{random:()=>.9}), {crowd,player,gap,tick,run}=made;
  try{
    tick(.1);
    const stand=(id,ahead)=>{
      const who={id,run,s:120+ahead,way:1,lane:1.8,x:1.8,z:120+ahead,y:0,look,state:'walk',age:3,sample:1,shove:[0,0],phase:0,heading:0};
      crowd.people.push(who);return who;
    };
    // On their feet: the fall starts upright.
    const upright=stand('upright',8);
    assert.equal(crowd.hitByShot(upright,{x:0,z:1},'head','head'),true);
    assert.ok(upright.reaction.fall && upright.reaction.angle<.2);
    // Put on the ground by a round going past, then hit in the head: they go over from the crouch.
    const low=stand('low',12);
    crowd.alarm(player.x,player.z,80,.85,{kind:'shot',y:0,line:{x:0,z:1,reach:40,hit:null}});
    tick(2.5);
    assert.equal(low.fear.pose,'cower');assert.equal(low.state,'cower');
    assert.equal(crowd.hitByShot(low,{x:0,z:1},'head','head'),true);
    assert.ok(low.reaction.fall && low.reaction.angle>.9,'already most of the way down: '+low.reaction.angle.toFixed(2));
    // The same crouch, hit in the arm: a wound that would leave anybody standing tips them over, and they are up
    // again and running within a few seconds.
    const grazed=stand('grazed',16);
    crowd.alarm(player.x,player.z,80,.85,{kind:'shot',y:0,line:{x:0,z:1,reach:40,hit:null}});
    tick(2.5);
    assert.equal(grazed.fear.pose,'cower');
    assert.equal(crowd.hitByShot(grazed,{x:0,z:1},'arms','arm_l'),false);
    assert.equal(grazed.state,'down');assert.ok(grazed.reaction.fall && grazed.reaction.angle>.9);
    const where=gap(grazed);
    tick(7);
    assert.ok(!grazed.dead);assert.equal(grazed.state,'flee');assert.ok(gap(grazed)>where+3,'up and away');
    // On their knees with their hands behind their head.
    const kneeling=stand('kneeling',5);
    Object.assign(kneeling,{state:'cower',held:true,mad:9,fear:{kind:'gun',x:player.x,z:player.z,y:0,level:.8,stage:'act',plan:'kneel',pose:'kneel',planned:0,seen:1e9,aimed:true,raised:true,safe:60,patience:1e9}});
    assert.equal(crowd.hitByShot(kneeling,{x:0,z:1},'head','head'),true);
    assert.ok(kneeling.reaction.angle>.5 && kneeling.reaction.angle<.7);
    // Off a bench.
    const seated=stand('seated',20);
    seated.fromSeat=true;
    assert.equal(crowd.hitByShot(seated,{x:0,z:1},'head','head'),true);
    assert.ok(seated.reaction.angle>.75 && seated.reaction.angle<.85);assert.equal(seated.fromSeat,false);
    // With their hands up they are standing, and fall like anybody standing.
    const held=stand('held',24);
    Object.assign(held,{state:'cower',held:true,mad:9,fear:{kind:'gun',x:player.x,z:player.z,y:0,level:.8,stage:'act',plan:'comply',pose:'handsUp',planned:0,seen:1e9,aimed:true,raised:true,safe:60,patience:1e9}});
    assert.equal(crowd.hitByShot(held,{x:0,z:1},'head','head'),true);
    assert.ok(held.reaction.angle<.2);
  }finally{crowd.dispose();}
});

test('people get out of the way of a car each in their own manner, not all with the same start',()=>{
  const look={...dress('casual',seeded(5)),height:1.76,build:1,pace:1.4};
  const find=want=>{
    for(let i=0;i<6000;i++){const who={id:'c'+i,bold:i%2===0,look};if(want(temperament(who),who))return who;}
    throw new Error('nobody like that');
  };
  // Somebody on the pavement, and a car driven along it at them from twelve metres off.
  const scene=(who,{speed,facing=true,aside=0})=>{
    const made=block(0,{random:()=>.5}), {crowd,frame,run}=made;
    made.tick(.1);
    Object.assign(who,{run,s:130,way:facing ? -1 : 1,lane:1.8,x:1.8,z:130,y:0,state:'walk',age:3,sample:1,shove:[0,0],phase:0,heading:facing ? Math.PI : 0});
    crowd.people.push(who);
    const car={id:'car',x:1.8+aside,z:118,y:0,angle:0,speed,velocityX:0,velocityZ:speed,mode:'drive',controlled:true};
    frame.cars=[car];frame.player=car;
    return {...made,car,drive(seconds,each){made.tick(seconds,()=>{car.z+=speed/30;each?.();});}};
  };
  const steady=t=>t.nerve>.2 && t.nerve<.4, vocal=t=>t.nerve>.5;
  {
    // Sees it coming at a moderate speed: steps out of its line with their eyes on it. No start, no hands thrown up.
    const who=find(t=>steady(t)), {crowd,car,drive}=scene(who,{speed:6});
    try{
      let clips=new Set(), nearest=Infinity;
      drive(2.5,()=>{clips.add(who.clip);nearest=Math.min(nearest,Math.hypot(who.x-car.x,who.z-car.z));});
      assert.equal(crowd.struck.length,0);assert.ok(!clips.has('flinch'),'no start: '+[...clips]);
      assert.ok(Math.abs(who.x-1.8)>.5 || nearest>1.2,'out of its line');
      assert.equal(who.state,'walk');
    }finally{crowd.dispose();}
  }
  {
    // The same car from behind them: the first they know of it, and they start.
    const who=find(t=>steady(t)), {crowd,drive}=scene(who,{speed:6,facing:false});
    try{
      const clips=new Set();
      drive(1.2,()=>clips.add(who.clip));
      assert.ok(clips.has('flinch'),'a start: '+[...clips]);
    }finally{crowd.dispose();}
  }
  {
    // Fast and almost on them: they throw themselves out of its line, are missed, and get up again.
    const who=find(t=>steady(t) && t.quick<.6), {crowd,car,drive}=scene(who,{speed:13});
    try{
      let dived=false, aside=0;
      drive(1.6,()=>{if(who.state==='down')dived=true;aside=Math.max(aside,Math.abs(who.x-1.8));});
      assert.ok(dived,'off their feet');assert.ok(aside>1,'and '+aside.toFixed(1)+' m out of its line');
      assert.equal(crowd.struck.length,0);assert.ok(!who.dead && !who.out);
      drive(6);
      assert.equal(who.state,'walk','up again and on their way');
    }finally{crowd.dispose();}
  }
  {
    // One of the few who cannot move: rooted where they stand, facing it.
    const who=find(t=>t.nerve<.08), {crowd,drive}=scene(who,{speed:6});
    try{
      let frozen=0, at=null, moved=0;
      drive(.8,()=>{
        if(!who.trafficDodge?.frozen)return;
        frozen++;at??=[who.x,who.z];moved=Math.max(moved,Math.hypot(who.x-at[0],who.z-at[1]));
      });
      assert.ok(frozen>5);assert.ok(moved<.05,'does not move from the spot');
    }finally{crowd.dispose();}
  }
  {
    // Creeping up beside them, not at them: they back off from it with their palms out.
    const who=find(t=>steady(t)), {crowd,drive}=scene(who,{speed:3,aside:1.75});
    try{
      let warding=0;
      drive(3,()=>{if(who.trafficDodge?.ward)warding++;});
      assert.ok(warding>3,'backed away from it');assert.equal(crowd.struck.length,0);
    }finally{crowd.dispose();}
  }
  {
    // Whoever it was, they watch it go; and the ones with something to say about it say it.
    const loud=find(t=>vocal(t) && t.quick<.6), quiet=find(t=>t.nerve>.15 && t.nerve<.4);
    for(const [who,says] of [[loud,true],[quiet,false]]){
      const {crowd,car,drive}=scene(who,{speed:6});
      try{
        let said=false, watched=false;
        drive(1.5,()=>{said||=pedestrianSituation(who)==='nearMiss';watched||=who.eyesOn?.follow===car;});
        assert.equal(said,says);assert.ok(watched);
      }finally{crowd.dispose();}
    }
  }
});

test('two people walking together take fright together, run together, and one does not leave the other lying there',()=>{
  const {crowd,player,gap,tick}=block(.3);
  try{
    tick(25);
    const friendOf=p=>walkingCompany(p)?.friend;
    const pairs=crowd.people.filter(p=>friendOf(p) && p.state==='walk' && gap(p)>8 && gap(p)<60 && crowd.people.indexOf(p)<crowd.people.indexOf(friendOf(p)));
    assert.ok(pairs.length>=3,pairs.length+' pairs walking together');
    const mates=new Map(pairs.map(p=>[p,friendOf(p)]));
    crowd.alarm(player.x,player.z,80,.85,{kind:'shot',y:0});
    // They know it at the same moment, and are each other's company through it.
    for(const [a,b] of mates){
      assert.ok(a.fear && b.fear);assert.equal(a.fear.with,b);assert.equal(b.fear.with,a);
      assert.equal(a.fear.start,b.fear.start);assert.ok(Math.abs(a.fear.act-b.fear.act)<.2);
    }
    tick(2.2);
    crowd.alarm(player.x,player.z,80,.85,{kind:'shot',y:0});
    // Whatever one does, the other does: nobody puts their hands up while their friend runs.
    const same=[...mates].filter(([a,b])=>a.fear?.plan===b.fear?.plan);
    assert.ok(same.length>=mates.size-1,same.length+' of '+mates.size+' pairs doing the same thing');
    tick(3);
    // Running, they keep together on the one line.
    const running=[...mates].filter(([a,b])=>a.state==='flee' && b.state==='flee' && a.fear.plan==='bolt' && b.fear.plan==='bolt');
    assert.ok(running.length>=2);
    const close=running.filter(([a,b])=>Math.hypot(a.x-b.x,a.z-b.z)<7);
    assert.ok(close.length>=running.length-1,close.length+' of '+running.length+' pairs still together');
    // One of them is hit and goes down. The other comes back to them and gets down beside them, and stays.
    const [hurt,friend]=running.find(([a,b])=>temperament(b).nerve>=.2 && Math.hypot(a.x-b.x,a.z-b.z)<7);
    crowd.hitByShot(hurt,{x:0,z:1},'legs','knee_l');
    assert.equal(hurt.state,'down');
    assert.equal(friend.fear.plan,'help');assert.equal(friend.fear.casualty,hurt);
    tick(6);
    crowd.alarm(player.x,player.z,80,.85,{kind:'shot',y:0});
    tick(2);
    assert.equal(friend.fear?.plan,'help','still with them, shooting or no shooting');
    assert.ok(Math.hypot(friend.x-hurt.x,friend.z-hurt.z)<1.6,'down beside them');
    assert.equal(friend.state,'cower');assert.equal(friend.fear.pose,'crouch');
    assert.equal(pedestrianSituation(friend),'injured');
  }finally{crowd.dispose();}
});

test('somebody stood in their face gets a look, then a question, and then they go or tell them to back up',()=>{
  const look={...dress('casual',seeded(5)),height:1.76,build:1,pace:1.4};
  const find=want=>{
    for(let i=0;i<6000;i++){const who={id:'p'+i,bold:i%2===0,look};if(want(temperament(who),who))return who;}
    throw new Error('nobody like that');
  };
  // Somebody standing on the pavement, and the player a pace away from them.
  const scene=(who,{turned=true,armed=false,gapTo=1}={})=>{
    const made=block(0,{random:()=>.5}), {crowd,player,run}=made;
    made.tick(.1);
    Object.assign(who,{run,s:120+gapTo,way:1,lane:1.8,x:1.8,z:120+gapTo,y:0,state:'rest',wait:60,walkSpeed:0,age:3,sample:1,shove:[0,0],phase:0,heading:0});
    crowd.people.push(who);
    Object.assign(player,{angle:turned ? 0 : Math.PI/2,armed});
    return made;
  };
  const watch=(made,who,seconds)=>{
    const seen={look:null,faced:null,asked:null,went:null,objected:null,fought:null};
    let t=0;
    made.tick(seconds,()=>{
      t+=1/30;
      if(who.eyesOn?.follow===made.player)seen.look??=t;
      if(Math.cos(who.heading-Math.atan2(made.player.x-who.x,made.player.z-who.z))>.9)seen.faced??=t;
      if(pedestrianSituation(who)==='followed')seen.asked??=t;
      if(who.fear?.kind==='pest' && who.state==='flee')seen.went??=t;
      if(who.fear?.kind==='pest' && who.fear.plan==='object')seen.objected??=t;
      if(who.state==='fight')seen.fought??=t;
    });
    return seen;
  };
  {
    // Most people: a look, they turn, they ask, and when it goes on they take themselves off. Nobody runs.
    const who=find(t=>t.nerve>.3 && t.nerve<.7), made=scene(who);
    try{
      const seen=watch(made,who,16);
      assert.ok(seen.look>1 && seen.look<4,'a look after '+seen.look?.toFixed(1)+' s');
      assert.ok(seen.faced>=seen.look && seen.asked>seen.look+1.4,'then the question');
      assert.ok(seen.went>seen.asked+3,'then they go');assert.equal(seen.objected,null);assert.equal(seen.fought,null);
      assert.ok(['leave','backoff','watch'].includes(who.fear?.plan) || who.avoid,'at a walk: '+who.fear?.plan);
      assert.ok(made.gap(who)>2.5);
    }finally{made.crowd.dispose();}
  }
  {
    // The timid do not ask: a look, and they are gone.
    const who=find(t=>t.nerve<.2), made=scene(who);
    try{
      const seen=watch(made,who,10);
      assert.ok(seen.look>0 && seen.went>seen.look);assert.equal(seen.asked,null);
    }finally{made.crowd.dispose();}
  }
  {
    // Somebody with the nerve for it asks, and then says to back up. Given room, that is the end of it.
    const who=find(t=>t.nerve>.8 && t.nerve<.88), made=scene(who);
    try{
      const seen=watch(made,who,13);
      assert.ok(seen.asked>0 && seen.objected>seen.asked+3);assert.equal(seen.went,null);
      assert.equal(pedestrianSituation(who),'fight');
      made.player.z-=6;
      made.tick(3);
      assert.equal(who.fear,null);assert.notEqual(who.state,'fight');
    }finally{made.crowd.dispose();}
  }
  {
    // The hardest of them, crowded for longer still, shove whoever it is off.
    const who=find(t=>t.nerve>.89), made=scene(who);
    try{
      const seen=watch(made,who,24);
      assert.ok(seen.objected>0 && seen.fought>seen.objected+2,'squared up after telling them');
    }finally{made.crowd.dispose();}
  }
  {
    // Stepping away after the look ends it. Standing beside them facing the same way, or holding a gun, is another matter.
    const who=find(t=>t.nerve>.3 && t.nerve<.7), made=scene(who);
    try{
      made.tick(4);
      assert.ok(who.pest?.stage>=1);
      made.player.z-=8;made.tick(4);
      assert.equal(who.pest,null);assert.equal(who.fear ?? null,null);
    }finally{made.crowd.dispose();}
    for(const options of [{turned:false},{armed:true}]){
      const other=find(t=>t.nerve>.3 && t.nerve<.7), beside=scene(other,options);
      try{
        const seen=watch(beside,other,14);
        assert.equal(seen.asked,null);assert.equal(seen.went,null);
      }finally{beside.crowd.dispose();}
    }
  }
});

test('a driver who got out to have it out walks back to the car, and one thrown out of theirs comes after whoever took it',()=>{
  const look={...dress('casual',seeded(5)),height:1.76,build:1,pace:1.4};
  const made=block(0,{random:()=>.5}), {crowd,player,gap,tick,frame}=made;
  try{
    tick(.1);
    // Their car stands at the kerb with its door open, and they are in the player's face.
    const car={id:'theirs',x:-1.25,z:126,y:0,angle:0,parked:true,speed:0,driverEjected:true};
    frame.cars=[car];
    const driver=crowd.fleeOntoStreet({x:1.2,z:121.2,y:0,heading:Math.PI,look});
    Object.assign(driver,{state:'fight',mad:1.5,hp:3,attack:.8,returnsTo:car});
    let reseated=[];
    tick(12,()=>{reseated.push(...crowd.boarded);});
    assert.deepEqual(reseated,[car],'back at the door of their own car, once');
    assert.equal(driver.gone,true);
    // With the car taken in the meantime, they are left on foot.
    const stranded=crowd.fleeOntoStreet({x:1.2,z:121.2,y:0,heading:Math.PI,look});
    Object.assign(stranded,{state:'fight',mad:1.5,hp:3,attack:.8,returnsTo:car});
    car.controlled=true;reseated=[];
    tick(6,()=>{reseated.push(...crowd.boarded);});
    assert.deepEqual(reseated,[],'nobody gets back into a car that has been taken');assert.ok(!stranded.boarding);
    // Thrown out of their car: the one who is not having it is up in a moment and after the player.
    const thrown=crowd.throwOut(1.8,123,0,13,look);
    Object.assign(thrown,{avenges:true,down:2.4});
    let fought=0;
    tick(8,()=>{if(thrown.state==='fight')fought+=1/30;});
    assert.ok(fought>1,'came after them for '+fought.toFixed(1)+' s');
    // Anybody else thrown out gets up and runs.
    const meek=crowd.throwOut(1.8,126,0,13,look);
    let ran=false;
    tick(9,()=>{ran||=meek.state==='flee';if(meek.state==='fight')throw new Error('fought');});
    assert.ok(ran);
  }finally{crowd.dispose();}
});

test('somebody who lives on the block remembers what was done to them, and knows the player at the next meeting',()=>{
  const look={...dress('casual',seeded(5)),height:1.76,build:1,pace:1.4};
  const find=want=>{
    for(let i=0;i<6000;i++){const who={resident:{id:50000+i},bold:i%2===0,look};if(want(temperament(who),who))return who;}
    throw new Error('nobody like that');
  };
  // They walk up the pavement towards the player, who stands in plain view with nothing in their hands.
  const meeting=(who,what,{later=60,armed=false}={})=>{
    const made=block(0,{random:()=>.5}), {crowd,player,run}=made;
    made.tick(.1);
    Object.assign(who,{run,s:131,way:-1,lane:1.8,x:1.8,z:131,y:0,state:'walk',age:3,sample:1,shove:[0,0],phase:0,heading:Math.PI});
    crowd.people.push(who);
    if(what)crowd.remember(who,what);
    // Some other time: long enough after for it to be a meeting and not the same business.
    player.z=-400;made.tick(later);
    Object.assign(who,{s:131,x:1.8,z:131,state:'walk',heading:Math.PI,way:-1});
    player.z=120;player.armed=armed;
    return made;
  };
  const watch=(made,who,seconds)=>{
    const seen={looked:false,said:false,left:false,fought:false,nearest:Infinity};
    made.tick(seconds,()=>{
      seen.looked||=who.eyesOn?.follow===made.player;
      seen.said||=pedestrianSituation(who)==='remembers';
      seen.left||=who.state==='flee' && who.fear?.known===true;
      seen.fought||=who.state==='fight';
      seen.nearest=Math.min(seen.nearest,made.gap(who));
    });
    return seen;
  };
  {
    // Had a gun put on them: they know the player on sight, say so, and go the other way without coming near.
    const who=find(t=>t.nerve>.3 && t.nerve<.6), made=meeting(who,'threatened');
    try{
      assert.equal(made.crowd.grudges.get(who.resident.id).what,'threatened');
      const seen=watch(made,who,8);
      assert.ok(seen.looked && seen.said && seen.left && !seen.fought);
      assert.ok(seen.nearest>7,'kept '+seen.nearest.toFixed(1)+' m off');
      assert.ok(made.gap(who)>13,'and went');
    }finally{made.crowd.dispose();}
  }
  {
    // Struck, and not the kind to take it: back for more.
    const who=find(t=>t.nerve>.7), made=meeting(who,'struck');
    try{
      const seen=watch(made,who,8);
      assert.ok(seen.looked && seen.fought,'comes over to settle it');
    }finally{made.crowd.dispose();}
    // Struck, and the kind to take it: they leave.
    const meek=find(t=>t.nerve<.4), other=meeting(meek,'struck');
    try{
      const seen=watch(other,meek,8);
      assert.ok(seen.left && !seen.fought);
    }finally{other.crowd.dispose();}
  }
  {
    // The worse thing is what is remembered, and the real thing leaves it there: a gun on them is held against the player.
    const who=find(t=>t.nerve>.3 && t.nerve<.6), made=block(0,{random:()=>.5});
    try{
      made.tick(.1);
      Object.assign(who,{run:made.run,s:124,way:-1,lane:1.8,x:1.8,z:124,y:0,state:'walk',age:3,sample:1,shove:[0,0],phase:0,heading:Math.PI});
      made.crowd.people.push(who);
      made.crowd.remember(who,'pest');
      Object.assign(made.player,{armed:true,raised:true});
      made.tick(3);
      assert.equal(made.crowd.grudges.get(who.resident.id).what,'threatened');
      made.crowd.remember(who,'pest');
      assert.equal(made.crowd.grudges.get(who.resident.id).what,'threatened','not overwritten by something lesser');
      made.crowd.hitByShot(who,{x:0,z:1},'arms','arm_l');
      assert.equal(made.crowd.grudges.get(who.resident.id).what,'shot');
    }finally{made.crowd.dispose();}
  }
  {
    // Nothing done to them, or somebody only passing through who will not be seen again: nothing to remember.
    const who=find(t=>t.nerve>.3 && t.nerve<.6), made=meeting(who,null);
    try{
      const seen=watch(made,who,6);
      assert.ok(!seen.said && !seen.left && !seen.fought);
    }finally{made.crowd.dispose();}
    const passer={id:'passing',bold:false,look}, plain=block(0,{random:()=>.5});
    try{
      plain.tick(.1);
      plain.crowd.remember(passer,'shot');
      assert.equal(plain.crowd.grudges.size,0);
    }finally{plain.crowd.dispose();}
  }
  {
    // The same business is not a meeting: a moment after it happened, nobody acts as if recognising them afresh.
    const who=find(t=>t.nerve>.3 && t.nerve<.6), made=meeting(who,'threatened',{later:5});
    try{
      const seen=watch(made,who,4);
      assert.ok(!seen.said);
    }finally{made.crowd.dispose();}
  }
});

test('a shopper inside stays in when shots come from the street, and a witness leaves away from the gun',()=>{
  const crowd=createCrowd({life:{crowding:()=>0,wardrobe:()=>({casual:1})},random:seeded(3)});
  const front={id:'front',points:[[0,0],[120,0]],normals:[[0,-1]],lengths:[0,120],length:120,depth:3};
  const frame={walks:[front],focus:{x:60,z:1},junctions:[],cars:[],time:0};
  try{
    crowd.update(0,frame);
    // A room behind the shop front at x = 60: `b` is depth into it from the door.
    const room={x:60,z:3,tx:1,tz:0,nx:0,nz:-1,width:8,depth:10};
    let stepped=0;
    const look=dress('casual',seeded(9));
    const shopper={x:60,z:7,y:0,heading:0,look,state:'shopping',shove:[0,0],age:3,sample:1,phase:0,run:front,s:60,way:1,lane:1,
      visit:{room,view:{},path:[],at:0,step(){stepped++;}}};
    crowd.people.push(shopper);
    for(let i=0;i<10;i++){frame.time+=1/30;crowd.update(1/30,frame);}
    assert.equal(stepped,10);
    // Shots on the sidewalk outside the door.
    assert.equal(crowd.alarm(60,-1,80,.85,{kind:'shot',y:0}),1);
    assert.ok(!shopper.visit.scared && shopper.visit.shelter>0);
    for(let i=0;i<60;i++){frame.time+=1/30;crowd.update(1/30,frame);}
    assert.equal(stepped,10,'they stay put instead of walking out into it');
    assert.equal(shopper.state,'shopping');assert.ok(Math.hypot(shopper.x-60,shopper.z-7)<.01);
    // It has gone quiet: they carry on.
    for(let i=0;i<400;i++){frame.time+=1/30;crowd.update(1/30,frame);}
    assert.ok(stepped>10);
    // Two witnesses come out of a door onto this front. The gun is out to the east of one and the west of the other.
    for(const [gunX,sign] of [[75,-1],[45,1]]){
      const witness=crowd.fleeOntoStreet({x:60,z:1.2,y:0,heading:Math.PI,look:dress('casual',seeded(7)),robbery:{x:60,z:3,heading:Math.PI/2}});
      const player={x:gunX,z:1.5,y:0,mode:'walk',armed:true,angle:0};
      for(let i=0;i<90;i++){frame.time+=1/30;crowd.update(1/30,{...frame,player});}
      assert.ok((witness.x-60)*sign>6,'runs along the front away from the gun, at x='+witness.x.toFixed(1));
      witness.gone=true;
    }
    // A shot inside the room itself is a different matter: out, the way they came in.
    crowd.alarm(61,6,80,.85,{kind:'shot',y:0});
    assert.equal(shopper.visit.scared,true);
  }finally{crowd.dispose();}
});

test('somebody running from a gun does not turn to mind a scuffle, and a shot is the same gun',()=>{
  const {crowd,player,gap,tick,run}=block(0);
  try{
    tick(.1);
    const look={...dress('casual',seeded(5)),height:1.76,build:1,pace:1.4};
    const person={run,s:132,way:-1,lane:1.8,x:1.8,z:132,y:0,look,state:'walk',age:3,sample:1,shove:[0,0],phase:0,heading:Math.PI,voiceKey:'runs'};
    crowd.people.push(person);
    player.armed=true;player.raised=true;
    tick(3);
    assert.equal(person.state,'flee');
    assert.ok(Math.hypot(person.fear.x-player.x,person.fear.z-player.z)<.1);
    // A scuffle breaks out a few metres ahead of them, up the street.
    const ahead=person.z+4;
    crowd.alarm(1.8,ahead,9,.75,{kind:'fight',y:0});
    assert.ok(Math.hypot(person.fear.x-player.x,person.fear.z-player.z)<.1,'it is still the gun they are running from');
    assert.equal(person.fear.kind,'gun');
    const from=gap(person);
    tick(2);
    assert.ok(gap(person)>from+4 && person.z>ahead-1,'and they keep going, past it');
    // A shot from the same gun makes it worse, and moves with the gunman.
    player.z+=3;
    crowd.alarm(player.x,player.z,80,.85,{kind:'shot',y:0});
    assert.equal(person.fear.kind,'shot');
    assert.ok(Math.hypot(person.fear.x-player.x,person.fear.z-player.z)<.1);
    tick(.5);
    assert.ok(Math.hypot(person.fear.x-player.x,person.fear.z-player.z)<.1,'the gun still in sight keeps them told where');
  }finally{crowd.dispose();}
});

test('a threat can clear the way or invite a challenge without forcing a fight',()=>{
  const {crowd,player,tick}=block();
  try{
    tick(6);
    const seen=new Set();
    for(const person of crowd.people.filter(a=>a.state==='walk' && !a.fear && !a.calling)){
      const result=crowd.social(person,'intimidate',player);
      seen.add(result);
      assert.equal(result,temperament(person).nerve>.67?'squares':'leaves');
      assert.notEqual(person.state,'fight');
      if(result==='leaves'){
        assert.equal(person.fear.kind,'pest');
        assert.equal(crowd.social(person,'apology',player),'calms');
        assert.equal(person.fear,null);
        assert.equal(person.taunted,0);
      }else{
        assert.equal(crowd.social(person,'provoke',player),'fights');
      }
    }
    assert.equal(seen.size,2);
  }finally{crowd.dispose();}
});

test('willing listeners face the player for a long exchange and leave without interpreting attention as a threat',()=>{
  for(const release of ['finished','walk away','danger']){
    const {crowd,player,tick,gap}=block(.035);
    try{
      tick(5);
      const first=crowd.people.find(a=>a.state==='walk' && !a.fear && !a.calling && !a.partner);
      assert.ok(first);
      player.x=first.x;player.z=first.z+1.8;
      first.heading=Math.PI;
      assert.equal(crowd.social(first,'greet',player),'greets');
      first.conversationBeat={target:player,listening:true};
      tick(7);
      assert.equal(first.state,'rest');
      assert.ok(Math.cos(first.heading)>.95);
      assert.ok(gap(first)<2.2);
      assert.ok(!first.pest && !first.fear);
      if(release==='finished')first.conversationBeat=null;
      else if(release==='walk away')player.z+=10;
      else player.armed=true;
      tick(1.35);
      if(release==='danger')assert.ok(first.fear || first.state!=='rest');
      else assert.equal(first.state,'walk');
    }finally{crowd.dispose?.();}
  }
});
