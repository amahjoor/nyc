import test from 'node:test';
import {temperament} from '../dist/street-threat.js';
import assert from 'node:assert/strict';
import { buildRoom, planRoom } from '../dist/interiors.js';
import { beginRegisterTake, registerAction, updateClerk } from '../dist/register.js';
import { fleeShop, inviteCustomer, populateShop, roomOccupantHit } from '../dist/shop-life.js';
import { roomLocal, roomPoint } from '../dist/room.js';
import { pathsFromDoor } from '../dist/room-walk.js';
import { createCrowd, dress, seeded } from '../dist/crowd.js';
import { checkoutAxes, CHECKOUT_DEPTH, CHECKOUT_WIDTH } from '../dist/checkout-model.js';
import { menuFor } from '../dist/menu.js';
import { Simulation } from '../dist/simulation.js';
import { CityAudio } from '../dist/audio.js';
import { Work } from '../dist/work.js';

function fixture(kind='clothes', front={}, inside) {
  const place={id:'fixture',kind,name:'Costume Shop',x:0,z:0};
  const plan=planRoom({place,x:0,z:0,width:9,tx:1,tz:0,nx:0,nz:1,...front},inside);
  const view={plan,group:buildRoom(plan),floor:0,actors:[],occupied:new Set()};
  view.door=view.group.userData.door;
  populateShop(view);
  const reports=[], notices=[];
  const sim={room:{...plan},doorway:view,player:{mode:'walk',armed:false,y:0},cash:0,elapsed:50,
    offence:(type,info)=>reports.push([type,info]),_say:msg=>notices.push(msg)};
  const work=new Work({sim,counter:()=>registerAction(sim)?place:null,save(){}});
  const till=plan.register;
  function stand(a,b){[sim.player.x,sim.player.z]=roomPoint(plan,a,b);}
  function side(direction){stand(till.a+direction*.95*till.da,till.b+direction*.95*till.db);}
  const look=()=>Math.atan2(view.clerk.x-sim.player.x,view.clerk.z-sim.player.z);
  const escaped=[];
  function tick(dt,heading=look(),pitch=0){
    sim.elapsed+=dt;
    updateClerk(view,sim,heading,pitch,dt,work,{outside:actor=>escaped.push(actor),firstPerson:true});
  }
  return {place,sim,work,view,side,stand,look,tick,escaped,reports,notices};
}

function walkToDrawer(f) {
  return pathsFromDoor(f.view.plan,.0625,.4).some(point=>{
    f.stand(point.a,point.b);
    return registerAction(f.sim)==='drawer';
  });
}

test('a pet shop has a working cash drawer even with no purchase menu',()=>{
  const f=fixture('pets');
  try {
    assert.deepEqual(menuFor(f.place),[]);
    assert.ok(f.view.group.getObjectByName('Register drawer'));
    assert.ok(walkToDrawer(f));
    const amount=f.work.balance(f.place);
    assert.ok(amount>0 && beginRegisterTake(f.sim,f.work));
    f.tick(1.4);
    assert.equal(f.sim.cash,amount);
  } finally {f.view.group.userData.dispose();}
});

test('one payment gets one tap, and leaving the register ends it immediately',()=>{
  const f=fixture('butcher');
  try{
    const {work,view,place,tick}=f,c=view.clerk;
    work.sale(place,5.95,'card');
    tick(.05);
    assert.ok(c.keying?.confirm);
    const tap=c.keying;
    tick(.4);
    assert.equal(c.keying,tap);
    tick(1.24);
    assert.equal(c.keying,null);
    tick(.05);
    assert.equal(c.keying,null);
    work.sale(place,8,'cash');
    tick(.1);
    assert.ok(c.keying?.confirm);
    c.x+=.21;
    tick(.05);
    assert.equal(c.keying,null);
    c.x-=.21;
    tick(.05);
    assert.equal(c.keying,null);
    c.serviceOwner={};
    work.sale(place,3);
    tick(.05);
    assert.equal(c.keying,null);
    c.serviceOwner=null;
    tick(.1);
    assert.equal(c.keying,null);
  }finally{f.view.group.userData.dispose();}
});

test('typing during a walk-in sale follows each digit and never books an extra payment',()=>{
  const f=fixture('butcher');
  try{
    const {view,sim,work}=f;
    const person={x:0,z:2,state:'walk',run:{},age:4,phase:0,look:{pace:1.6}};
    const sales=[],keys=[],totals=[],lit=[];
    const update=view.group.userData.updateTill;
    view.group.userData.updateTill=(...args)=>{
      update(...args);
      const entry=args[7];
      if(!entry)return;
      if(entry.text!==totals.at(-1))totals.push(entry.text);
      if(entry.key && !lit.at(-1))keys.push(entry.key.label);
      lit.push(!!entry.key);
    };
    view.menu=[{price:12.95}];
    inviteCustomer(view,[person],sim.elapsed,(shop,price)=>{sales.push(price);work.sale(shop,price,'cash');});
    assert.ok(person.visit);
    let active=0;
    for(let j=0;j<1640 && person.visit;j++){
      person.visit.step(person,.025,sim.elapsed);
      f.tick(.025);
      const entry=view.clerk.keying;
      if(entry){
        assert.ok(person.visit?.wait>0);
        assert.equal(entry.confirm,false);
        active++;
      }
    }
    assert.ok(active>50);
    assert.deepEqual(totals,['0.00','1','12','12.','12.9','12.95']);
    assert.deepEqual(keys,['1','2','·','9','5']);
    assert.deepEqual(sales,[12.95]);
    assert.equal(view.clerk.keying,null);
    assert.equal(view.tillInput,null);
    assert.equal(person.visit,null);
  }finally{f.view.group.userData.dispose();}
});

test('a narrow corner clothing store keeps a walkable aisle to its drawer',()=>{
  const f=fixture('clothes',{width:4.4,skew:-.24,returns:[{side:-1,length:3}]},(_x,z)=>z>=-7);
  try {
    assert.ok(f.view.group.getObjectByName('Register drawer'));
    assert.ok(walkToDrawer(f));
  } finally {f.view.group.userData.dispose();}
});

test('a public library keeps its reception desk and a post office has a cash drawer',()=>{
  const front={x:0,z:0,width:9,tx:1,tz:0,nx:0,nz:1};
  const library=planRoom({...front,place:{id:'library',kind:'library',name:'Library'}});
  const post=planRoom({...front,place:{id:'postoffice',kind:'postoffice',name:'Post Office'}});
  assert.ok(library.staff.length);
  assert.equal(library.register,null);
  assert.ok(post.register);
});

test('reaching into the drawer opens it and taking the notes pays exactly once',()=>{
  const f=fixture();try {
    f.side(-1);assert.equal(beginRegisterTake(f.sim,f.work),false);
    f.side(1);const amount=f.work.balance(f.place);
    assert.ok(beginRegisterTake(f.sim,f.work));const take=f.view.take;
    assert.ok(beginRegisterTake(f.sim,f.work));assert.equal(f.view.take,take);
    f.tick(.3);const drawer=f.view.group.getObjectByName('Register drawer'), cash=f.view.group.getObjectByName('Cash from clerk');
    assert.ok(drawer.position.distanceTo(cash.position)<.15);
    assert.ok(f.view.group.getObjectByName('Reaching hand').visible);
    const atDrawer=cash.position.clone();
    f.tick(.8);assert.ok(atDrawer.distanceTo(cash.position)>.15);assert.equal(f.sim.cash,0);
    f.tick(.3);assert.equal(f.sim.cash,amount);assert.equal(cash.visible,false);
    assert.equal(f.view.group.getObjectByName('Reaching hand').visible,false);
    assert.equal(f.reports.length,1);assert.equal(registerAction(f.sim),null);
    f.work.restore(structuredClone(f.work.record));assert.ok(f.work.isClosed(f.place));
    assert.equal(f.work.balance(f.place),0);
  } finally {f.view.group.userData.dispose();}
});

test('leaving during a reach cancels the transaction',()=>{
  const f=fixture();try {
    f.side(1);beginRegisterTake(f.sim,f.work);f.tick(.6);f.stand(0,1);f.tick(.9);
    assert.equal(f.view.take,null);assert.equal(f.sim.cash,0);assert.ok(f.work.balance(f.place)>0);
  } finally {f.view.group.userData.dispose();}
});

test('the clerk notices a visible weapon off-axis and picks up and extends the same bundle',()=>{
  const f=fixture();try {
    f.side(-1);f.tick(.1);assert.equal(f.view.handoff??null,null);
    f.sim.player.armed=true;f.tick(.1,f.look()+1.1,.6);
    assert.equal(f.view.clerk.clip,'handsUp');assert.equal(f.reports.length,0);
    f.tick(.6,f.look()+.7);assert.equal(f.view.clerk.clip,'pickUp');
    const cash=f.view.group.getObjectByName('Cash from clerk'), inDrawer=cash.position.clone();
    f.tick(.65);assert.ok(cash.position.distanceTo(inDrawer)>.12);
    f.tick(.25);assert.equal(f.view.handoff.phase,'giving');assert.equal(f.view.clerk.clip,'giveCash');
    f.tick(.8);assert.equal(f.view.handoff.phase,'offered');assert.ok(cash.visible);
    f.sim.player.armed=false;f.tick(.1);
    assert.equal(registerAction(f.sim),'collect');assert.ok(beginRegisterTake(f.sim,f.work));
    const amount=f.work.balance(f.place);f.tick(.5);assert.equal(f.sim.cash,0);
    f.tick(.5);assert.equal(f.sim.cash,amount);assert.equal(f.reports.length,1);assert.equal(cash.visible,false);
    f.sim.room=null;f.tick(.1);assert.equal(f.view.clerk.clip,'jog');
    for(let i=0;i<200&&!f.view.clerk.gone;i++)f.tick(.05);
    assert.ok(f.escaped.includes(f.view.clerk));assert.ok(roomLocal(f.view.plan,f.view.clerk.x,f.view.clerk.z).b < -1);
    assert.ok(f.work.isClosed(f.place));
  } finally {f.view.group.userData.dispose();}
});

test('counter motions ease out of the pose on screen, through contact and back to rest',()=>{
  const f=fixture();
  try{
    f.side(-1);
    const {clerk}=f.view;
    const start=clerk.heading=f.look()-.83;
    Object.assign(clerk,{clip:'walk',time:.32});
    f.view.handoff={phase:'startled',age:0,safeTime:0};
    f.tick(.02);
    assert.equal(clerk.from,'walk');assert.equal(clerk.fromTime,.32);
    assert.ok(clerk.fade>.97 && clerk.fade<1);
    assert.ok(Math.abs(clerk.heading-start)<.13);
    f.tick(.49);assert.equal(clerk.fade,0);
    f.tick(.05);assert.equal(clerk.from,'handsUp');assert.ok(clerk.fade>.9);
    f.tick(.83);assert.equal(clerk.fade,0);
    f.view.handoff.safeTime=0;
    f.tick(.09);assert.equal(clerk.from,'pickUp');assert.ok(clerk.fade>.7);
    f.tick(.88);assert.equal(clerk.fade,0);
    const p=f.sim.player,source=f.view.cashPoint;
    const heading=Math.atan2(source.x-p.x,source.z-p.z);
    p.angle=heading+Math.PI*2-.94;
    assert.ok(beginRegisterTake(f.sim,f.work));
    const take=f.view.take;
    f.tick(.016);assert.ok(take.reach>0 && take.reach<.03);
    assert.ok(Math.abs(p.angle-take.heading)<.015);
    f.tick(.478);assert.equal(take.reach,1);
    assert.ok(Math.abs(take.heading-heading-2*Math.PI)<.001);
    assert.deepEqual(take.hand,source);
    f.tick(.44);assert.ok(take.reach>0 && take.reach<.03);
    f.tick(.02);assert.equal(f.view.take,null);assert.equal(take.reach,0);
  }finally{f.view.group.userData.dispose();}
});

test('a shelf blocks sight and turning away long enough lets the clerk escape',()=>{
  const f=fixture();try {
    f.side(-1);f.sim.player.armed=true;
    const staff=f.view.plan.staff[f.view.plan.register.clerk], at=roomLocal(f.view.plan,f.sim.player.x,f.sim.player.z);
    const wall={a:(at.a+staff.a)/2,b:(at.b+staff.b)/2,w:.3,d:.3,h:2,y:0,solid:true};
    f.view.plan.things.push(wall);f.tick(.1);assert.equal(f.view.handoff??null,null);
    f.view.plan.things.pop();f.tick(.1);f.tick(.4,f.look()+Math.PI);
    assert.equal(f.view.handoff.phase,'startled');
    f.tick(1.2,f.look()+Math.PI);assert.equal(f.view.handoff.phase,'escaping');
    assert.equal(f.sim.cash,0);assert.ok(f.work.balance(f.place)>0);assert.equal(f.reports.length,0);
  } finally {f.view.group.userData.dispose();}
});

test('a customer waiting to pay leaves the shop when the clerk raises their hands',()=>{
  const f=fixture();
  try {
    const {view,sim}=f;
    view.door=view.group.userData.door;
    const person={x:0,z:2,state:'walk',run:{},age:4,phase:0,look:{pace:1.6}};
    const sales=[];
    inviteCustomer(view,[person],sim.elapsed,(shop,amount)=>sales.push(amount));
    assert.ok(person.visit);
    const walk=()=>{sim.elapsed+=.05;person.visit.step(person,.05,sim.elapsed);};
    for(let i=0;i<800&&person.visit&&!person.visit.wait;i++)walk();
    assert.ok(person.visit?.wait>0);
    f.side(-1);sim.player.armed=true;f.tick(.1);
    assert.equal(view.clerk.clip,'handsUp');
    for(let i=0;i<800&&person.visit;i++)walk();
    assert.deepEqual(sales,[]);
    assert.equal(person.state,'flee');
    assert.equal(view.visitor,null);
    assert.ok(person.robbery);
    assert.ok(roomLocal(view.plan,person.x,person.z).b < -1);
  } finally {f.view.group.userData.dispose();}
});

test('a café alarm interrupts drink preparation and diners react at different times', () => {
  const f=fixture('coffee');
  try {
    const {view,sim}=f, {clerk}=view;
    // Put the barista in the active service pose. Between orders they idle.
    clerk.serviceOwner={};clerk.clip='reach';
    f.side(1); f.tick(.1);
    assert.equal(clerk.machine.shape,'espresso');
    assert.equal(clerk.clip,'reach');
    const diners=view.actors.filter(actor=>actor.sitting);
    assert.ok(diners.length>=2);
    const before=diners.map(actor=>[actor.x,actor.z]);
    assert.ok(beginRegisterTake(sim,f.work));
    f.tick(.02);
    assert.equal(clerk.clip,'cower');
    assert.deepEqual(diners.map(actor=>[actor.x,actor.z]),before);
    assert.ok(new Set(diners.map(actor=>actor.escape.delay)).size > 1);
    sim.room=null; sim.player.x=100;
    for(let i=0;i<350;i++) f.tick(.05);
    assert.ok([clerk,...diners].every(actor=>f.escaped.filter(a=>a===actor).length===1));
    assert.equal(view.occupied.size,0);
    assert.equal(clerk.clip,'jog');
  } finally { f.view.group.userData.dispose(); }
});

test('gunfire scatters the café staff and diners with the player unarmed', () => {
  const f=fixture('coffee'), {sim,view}=f;
  try {
    const diners=view.actors.filter(actor=>actor.sitting);
    assert.ok(diners.length>0);
    f.side(1);
    view.gunfireAt=sim.elapsed;
    f.tick(.05);
    assert.equal(view.handoff??null,null);
    assert.ok([view.clerk,...diners].every(actor=>actor.escape));
    sim.room=null;sim.player.x=100;
    for(let i=0;i<360;i++)f.tick(.05);
    assert.ok([view.clerk,...diners].every(actor=>f.escaped.includes(actor)));
  } finally {view.group.userData.dispose();}
});

test('nobody runs at a gun in the doorway: they stay down inside until the way out is clear', () => {
  const f=fixture('coffee'), {sim,view,stand,tick}=f, plan=view.plan;
  try {
    // The gunman fires from the threshold and stays standing in it.
    stand(0,.3);
    sim.player.armed=true;
    view.gunfireAt=sim.elapsed;
    const inside=view.actors.filter(actor=>!actor.gone && roomLocal(plan,actor.x,actor.z).b>1.8);
    assert.ok(inside.length>=2);
    const where=new Map(inside.map(actor=>[actor,[actor.x,actor.z]]));
    for(let i=0;i<80;i++)tick(.05);
    const depth=actor=>roomLocal(plan,actor.x,actor.z).b;
    for(const actor of inside){
      assert.ok(actor.escape && !actor.gone,'they want out, and cannot get there');
      const [x,z]=where.get(actor), moved=Math.hypot(actor.x-x,actor.z-z);
      // Somebody getting up from a table or off a machine finishes that. Nobody comes down the room at the gun.
      assert.ok(moved<1.6 && depth(actor)>1.3,'kept back at '+depth(actor).toFixed(1)+' m from the door');
      if(!actor.sitting)assert.equal(actor.clip,'cower');
    }
    assert.equal(f.escaped.length,0);
    // The gunman walks to the back of the room: they go for the door behind them.
    const far=Math.max(...inside.map(depth));
    stand(plan.width/2-.6,Math.min(plan.depth-.5,far+1.5));
    view.gunfireAt=sim.elapsed;
    for(let i=0;i<400 && inside.some(actor=>!actor.gone);i++)tick(.05);
    assert.ok(inside.every(actor=>actor.gone) && inside.every(actor=>f.escaped.includes(actor)),'everybody is out');
  } finally {view.group.userData.dispose();}
});

test('with the gun in the room between them and the door, the timid get down and stay down and the rest get out', () => {
  const f=fixture('coffee'), {sim,view,stand,tick}=f, plan=view.plan;
  try {
    const depth=actor=>roomLocal(plan,actor.x,actor.z).b;
    const inside=view.actors.filter(actor=>!actor.gone && actor!==view.clerk && depth(actor)>3.2).sort((a,b)=>depth(b)-depth(a));
    assert.ok(inside.length>=2);
    // Who somebody is goes with them: one of these two is among the most timid, and the other is not.
    const idWhere=want=>{for(let i=0;i<4000;i++){if(want(temperament({resident:{id:70000+i},look:{}}).nerve))return 70000+i;}};
    const [timid,steady]=inside;
    timid.resident={id:idWhere(nerve=>nerve<.2)};steady.resident={id:idWhere(nerve=>nerve>.45)};
    assert.ok(temperament(timid).nerve<.34 && temperament(steady).nerve>.34);
    // The gunman has come a little way in and fired: nearer the door than either of them, and not standing in it.
    stand(0,2.6);
    sim.player.armed=true;
    view.gunfireAt=sim.elapsed;
    const at=[timid.x,timid.z];
    for(let i=0;i<240 && !steady.gone;i++)tick(.05);
    assert.ok(steady.gone && f.escaped.includes(steady),'the steady one went round and out');
    assert.ok(!timid.gone && timid.escape?.pinned,'the timid one is still in there');
    assert.ok(Math.hypot(timid.x-at[0],timid.z-at[1])<1.6);
    if(!timid.sitting)assert.equal(timid.clip,'cower');
    // The gun goes to the back of the room, past them: the door is behind them now, and they take it.
    stand(plan.width/2-.6,Math.min(plan.depth-.5,depth(timid)+1.5));
    for(let i=0;i<400 && !timid.gone;i++)tick(.05);
    assert.ok(timid.gone && f.escaped.includes(timid));
  } finally {view.group.userData.dispose();}
});

test('an injured clerk falls inside and escapes after getting back up', () => {
  const f=fixture('coffee'), {sim,view}=f, {clerk}=view;
  // A round in the shin that leaves the leg able to take weight again: one in five does not.
  const crowd=createCrowd({random:()=>.5});
  try {
    sim.room=null;sim.player.x=100;
    fleeShop(view,clerk);
    assert.equal(crowd.hitByShot(clerk,{x:1,z:0},'legs'),false);
    roomOccupantHit(view,clerk);
    f.tick(.5);
    assert.equal(clerk.state,'down');
    assert.ok(clerk.reaction?.fall && !clerk.gone);
    assert.equal(clerk.y,view.floor);
    for(let i=0;i<540&&!clerk.gone;i++)f.tick(.05);
    assert.ok(f.escaped.includes(clerk));
  } finally {crowd.dispose();view.group.userData.dispose();}
});

test('a visiting diner interrupted mid-seat escapes into the crowd and runs again after a bump', () => {
  const f=fixture('coffee'), {view,sim}=f;
  const crowd=createCrowd();
  try {
    const person={x:0,z:2,y:0,state:'walk',run:{},age:2,look:dress('casual',seeded(4)),
      phase:0,time:0,shove:[0,0],sample:0};
    crowd.people.push(person);
    const sales=[];
    inviteCustomer(view,crowd.people,sim.elapsed,(shop,amount)=>sales.push(amount));
    const frame={walks:[],focus:{x:0,z:0},cars:[],junctions:[]};
    const step=player=>{sim.elapsed+=.025; crowd.update(.025,{...frame,time:sim.elapsed,player});};
    for(let i=0;i<2400 && !(person.sitting && person.seat.weight>.35);i++) step();
    assert.ok(person.sitting && person.seat.weight<1);
    const spot=person.spot, before=[person.x,person.z,person.seat.weight];
    f.side(1); assert.ok(beginRegisterTake(sim,f.work)); f.tick(.01);
    const memory=person.robbery;
    step();
    assert.deepEqual([person.x,person.z,person.seat.weight],before);
    assert.ok(view.occupied.has(spot));
    for(let i=0;i<1200 && person.visit;i++) step();
    assert.equal(view.occupied.has(spot),false);
    assert.equal(view.visitor,null); assert.equal(person.state,'flee');
    assert.ok(roomLocal(view.plan,person.x,person.z).b < -1);
    assert.equal(crowd.people.length,1);
    step({mode:'walk',x:person.x-.25,z:person.z,y:0,velocityX:8});
    assert.equal(person.state,'down');
    for(let i=0;i<600;i++) step();
    assert.strictEqual(person.robbery,memory);
    assert.equal(person.state,'flee');
    assert.ok(Math.abs(person.x)>30);
    assert.equal(sales.length,1);
  } finally { crowd.dispose(); view.group.userData.dispose(); }
});

test('the working terminal sits flat on its support and faces its cashier in mirrored and skewed rooms',()=>{
  for(const kind of ['bank','clothes','jewelry','pharmacy','bodega','coffee','chinese','caribbean','pizza','secondhand','laundromat','salon']){
    for(const [width,depth,skew] of [[4,4,.23],[4.4,7,-.24],[6,8,0],[9,13,.24]])for(const mirror of [-1,1]){
      const f={place:{id:kind,kind,name:kind==='bank'?'Chase Bank':kind,x:0,z:0},
        width,x:0,z:0,tx:mirror,tz:0,nx:0,nz:1,skew};
      const room=planRoom(f,(_x,z)=>z>=-depth), t=room.register,who=room.staff[t.clerk],key=kind+' '+width;
      assert.equal(Math.abs(t.da)+Math.abs(t.db),1,key);
      assert.ok((who.a-t.a)*t.da+(who.b-t.b)*t.db>.23,key);
      assert.ok(Math.hypot(who.a-t.a,who.b-t.b)>=.46 && Math.hypot(who.a-t.a,who.b-t.b)<=1.48,key);
      const axes=checkoutAxes(room,t.da,t.db);
      const [x,z]=roomPoint(room,t.a,t.b),[ux,uz]=roomPoint(room,t.a+axes.ua,t.b+axes.ub),[vx,vz]=roomPoint(room,t.a+axes.va,t.b+axes.vb);
      assert.ok(Math.abs(Math.hypot(ux-x,uz-z)-1)<1e-6 && Math.abs((ux-x)*(vx-x)+(uz-z)*(vz-z))<1e-6,key);
      const ra=(Math.abs(axes.ua)*CHECKOUT_WIDTH+Math.abs(axes.va)*CHECKOUT_DEPTH)/2;
      const rb=(Math.abs(axes.ub)*CHECKOUT_WIDTH+Math.abs(axes.vb)*CHECKOUT_DEPTH)/2;
      if(t.mounted){
        assert.ok(t.da?Math.abs(Math.abs(t.a)+.225-room.width/2)<1e-6:Math.abs(t.b+.225-room.depth)<1e-6,key);
      }else{
        assert.ok(room.things.some(s=>s.solid && s.y===0 && s.h<=t.up+.001 && t.up-s.h<.09 &&
          Math.abs(s.a-t.a)+ra<=s.w/2 && Math.abs(s.b-t.b)+rb<=s.d/2),key);
      }
    }
  }
});

test('a completed cash payment opens the drawer for change and a card payment keeps it closed',()=>{
  const f=fixture();try{
    const drawer=f.view.group.getObjectByName('Register drawer'),start=drawer.position.clone();
    f.work.sale(f.place,3.25,'card');f.tick(.30);
    assert.ok(drawer.position.distanceTo(start)<.001);
    f.work.sale(f.place,4.50,'cash');f.tick(.30);
    assert.ok(drawer.position.distanceTo(start)>.19);
    f.tick(1.1);assert.ok(drawer.position.distanceTo(start)<.001);
  }finally{f.view.group.userData.dispose();}
});

test('a shoulder check at work leaves the same meal and job in the server’s hands',()=>{
  const {view,sim,tick,stand}=fixture('american');
  stand(0,1);
  const spot={role:'server'}, task={phase:'delivering the entree'};
  const person={x:0,y:0,z:-2,heading:0,spot,carry:'large-plate',serviceOwner:task};
  view.actors.push(person);view.plan.staff.push(spot);
  Object.assign(sim.player,{velocityX:4.7,velocityZ:0});
  Simulation.prototype._bumpPerson.call(sim,{person,nx:-1,nz:0});
  tick(.16);
  assert.ok(person.nearPass.amount>.65);
  tick(.5);
  assert.equal(person.nearPass,null);
  assert.equal(person.carry,'large-plate');
  assert.equal(person.serviceOwner,task);
  assert.ok(!person.reaction && !person.escape);
  const seat={a:.1,b:3},diner={x:.1,z:-3,seat,spot:seat,sitting:true};
  view.actors.push(diner);view.occupied.add(seat);
  Simulation.prototype._bumpPerson.call(sim,{person:diner,nx:-1,nz:0});
  assert.ok(diner.sitting && view.occupied.has(seat));
  view.gunfireAt=sim.elapsed;
  tick(.2);
  assert.ok(person.escape);
});

test('the same brush sounds different at the register, in an aisle and at a dining seat',()=>{
  const calls=[],audio={enabled:true,world:{bump:(...args)=>calls.push(args)}};
  const view={clerk:{spot:{a:0,b:4},x:0,z:-4},plan:{kind:'eat',staff:[],
    x:0,z:0,tx:1,tz:0,nx:0,nz:1,register:{a:0,b:3.2}}};
  const diner={sitting:true,seat:{station:{shape:'table'}}},server={spot:{role:'server'},carry:'plate',serviceOwner:{}};
  view.plan.staff.push(server.spot);
  for(const actor of [view.clerk,diner,server]){
    CityAudio.prototype.bump.call(audio,actor,3,2,view);
    CityAudio.prototype.bump.call(audio,actor,3,2.2,view);
    CityAudio.prototype.bump.call(audio,actor,3,4,view);
  }
  assert.deepEqual(calls.map(c=>c[2]),['brush','repeat','brush','repeat','brush','repeat']);
  assert.deepEqual([view.clerk,diner,server].map(p=>p.streetContact.setting),['behindCounter','table','dishes']);
  assert.match(calls[1][3],/front|other side/);
  assert.match(calls[3][3],/table|room here/);
  assert.match(calls[5][3],/dishes|put these down/);
  view.clerk.z=-.4;
  CityAudio.prototype.bump.call(audio,view.clerk,3,9,view);
  assert.equal(view.clerk.streetContact.setting,'idle','an employee away from the register should not defend the counter');
  CityAudio.prototype.bump.call(audio,server,3,9);
  assert.equal(calls.at(-1)[3],undefined);
});
