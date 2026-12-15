import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {Simulation} from '../dist/simulation.js';
import {planRoom} from '../dist/interiors.js';
import {createHotelStays} from '../dist/hotel-stay.js';
import {keptEdition} from '../dist/city-gifts.js';
import {roomPoint} from '../dist/room.js';

function visit(saved,online=false){
  const scene=new THREE.Scene(),sales=[],saves=[],clock={minute:1301};
  const sim=new Simulation({bounds:{minX:-500,maxX:500,minZ:-500,maxZ:500},roads:[],buildings:[],
    spawn:{x:10,z:0,angle:0},missionPoints:[]});
  const front={place:{name:'Wythe Hotel',kind:'hotel',id:'hotel.123',x:10,z:1,bin:3335591},
    x:10,z:0,nx:0,nz:1,tx:1,tz:0,width:7.5,skew:-.183,building:{baseElevation:13.2,height:27.3}};
  const lobby={plan:planRoom(front),front,floor:14.1,actors:[],occupied:new Set()};
  let list,closed=false;
  const menu={openList(title,rows,pick,options){list={title,rows,pick,options};}};
  const stays=createHotelStays({sim,scene,menu:()=>menu,now:()=>clock.minute,shared:()=>online,
    advance:t=>clock.minute+=t,closed:()=>closed,save:()=>saves.push(stays.record()),
    sale:(...args)=>sales.push(args),transition(){},notice(){}});
  stays.restore(saved);
  Object.assign(sim,{doorway:lobby,cash:790,health:52,heat:1});
  assert.ok(sim.enterRoom(lobby.plan));
  function move(a,b){
    const r=sim.room;
    const [x,z]=roomPoint(r,a,b);
    Object.assign(sim.player,{x,z,y:r.floor});
    Object.assign(r,{a,b});
  }
  function desk(){
    const t=lobby.plan.things.find(t=>t.counter==='checkIn');
    move(t.a,t.b-1.13);
    assert.ok(stays.interact());
    return list;
  }
  function book(index=0){
    const options=desk();
    options.pick(options.rows[index]);
  }
  function lift(animate=false){
    move(lobby.plan.finish.lifts[0].a,lobby.plan.depth-.712);
    const act=stays.interact();
    if(!animate)stays.update(5);
    return act;
  }
  function hall(){
    const p=sim.room;
    move(p.exit.a,p.depth-.731);
    const act=stays.interact();
    stays.update(5);
    return act;
  }
  function bedside(){
    const p=sim.room;
    move(p.bed.a-p.side*(p.bed.w/2+.51),p.bed.b);
  }
  return {sim,clock,sales,saves,scene,stays,lobby,book,desk,lift,move,bedside,hall,
    list:()=>list,close:()=>closed=true};
}

function elapse(sim,stays,seconds=3){
  for(let i=0;i<seconds*30;i++){sim.step({},1/30);stays.update(1/30);}
}

test('choose a numbered floor, keep the key while exploring and rest at the bed once',()=>{
  const {sim,clock,stays,lobby,sales,scene,book,lift,hall,bedside,list}=visit();
  book(2);
  assert.equal(sales.length,1);
  assert.deepEqual(sales[0],[lobby.plan.place,280,'cash']);
  assert.deepEqual([sim.cash,sim.spent,sim.health,sim.heat],[510,280,52,1]);
  const card=stays.record()[0];
  assert.equal(card.level,6);
  assert.equal(card.until,clock.minute+1440);
  assert.ok(lift());
  assert.equal(sim.room.number,card.number);
  assert.equal(sim.doorway,stays.active);
  assert.equal(sim.player.y,stays.active.floor);
  assert.ok(sim.player.y>lobby.floor+15.1);
  assert.equal(scene.children.length,1);
  const entry=sim.room.entry;
  for(let i=0;i<12;i++)sim.step({},1/60);
  assert.ok(Math.abs(sim.room.a-entry.a)<.001&&Math.abs(sim.room.b-entry.b)<.001);
  assert.ok(hall());
  assert.equal(sim.doorway,lobby);
  assert.equal(sim.player.y,lobby.floor);
  assert.equal(scene.children.length,0);
  assert.ok(lift());
  assert.equal(sim.room.number,card.number);
  bedside();
  assert.equal(stays.touch,'LIE DOWN');
  assert.ok(stays.interact());
  assert.ok(sim.seat.bed);
  elapse(sim,stays);
  assert.equal(clock.minute,1301,'lying down alone does not skip time');
  assert.equal(stays.touch,'SLEEP');
  assert.ok(stays.interact(true));
  const rest=list();
  assert.equal(stays.holdClock,true);
  const eight=rest.rows.find(r=>r.minutes===480);
  assert.match(eight.note,/5:41 AM tomorrow/);
  rest.pick(eight);rest.pick(eight);
  assert.equal(clock.minute,1301,'dim before the jump');
  stays.update(.27);
  assert.ok(stays.fade>0 && stays.fade<1);
  stays.update(.3);rest.pick(eight);
  assert.equal(clock.minute,1301+480);
  assert.ok(sim.pep>0 && !stays.holdClock);
  assert.ok(stays.interact());
  elapse(sim,stays);
  assert.equal(sim.seat,null);
  assert.deepEqual([sim.cash,sim.health,sim.heat],[510,100,0]);
  assert.equal(stays.record()[0].rested,true);
  assert.ok(hall());
  assert.equal(sales.length,1);
});

test('reloading preserves the key, checkout works, an expired key never traps the player inside',()=>{
  const v=visit();
  v.book();
  const u=visit(JSON.parse(JSON.stringify(v.stays.record())));
  u.lift();
  assert.equal(u.stays.active.plan.level,8);
  assert.equal(u.sales.length,0);
  u.hall();
  const {rows,pick}=u.desk();
  pick(rows.find(r=>r.name==='Check out'));
  assert.equal(u.stays.record().length,0);
  u.lift();
  assert.equal(u.sim.doorway,u.lobby);
  v.lift();
  v.clock.minute+=1440;
  v.bedside();
  assert.ok(!v.stays.interact());
  assert.match(v.stays.hint,/ended/);
  assert.ok(v.hall());
  assert.equal(v.stays.record().length,0);
  v.lift();
  assert.equal(v.sim.doorway,v.lobby);
});

test('room reservations reject insufficient funds, duplicate taps, stale menus and bad saves',()=>{
  const v=visit([{id:'hotel.123',until:1e38,number:702,level:7},null,{level:-9}]);
  v.sim.cash=55;
  v.book();
  assert.deepEqual(v.stays.record(),[]);
  assert.equal(v.sim.cash,55);
  v.sim.cash=600;
  const menu=v.desk();
  v.move(0,.73);
  menu.pick(menu.rows[0]);
  assert.equal(v.sim.cash,600);
  v.book();
  const booked=v.list();
  booked.pick(booked.rows[0]);
  assert.equal(v.sales.length,1);
  assert.equal(v.sim.cash,320);
  v.lift();
  v.sim.room=null;v.sim.doorway=null;
  v.stays.update();
  assert.equal(v.stays.active,null);
  assert.equal(v.scene.children.length,0);
  const w=visit(),cancel=w.desk();
  w.close();cancel.pick(cancel.rows[0]);
  assert.deepEqual(w.sales,[]);
});

test('the cabin crosses intermediate floors, pauses with the game and allows skipping in either direction',()=>{
  const {stays,sim,book,lift,scene,move,lobby}=visit();
  book();
  assert.ok(lift(true));
  const cabin=stays.active;
  assert.ok(cabin.liftCab);
  assert.equal(cabin.level,1);
  assert.equal(stays.touch,'SKIP');
  stays.update(.83);
  assert.ok(cabin.level>1&&cabin.level<8);
  const y=sim.player.y;
  assert.equal(y,cabin.group.position.y);
  assert.equal(y,sim.room.floor);
  stays.update(0);
  assert.equal(y,sim.player.y);
  stays.interact();
  assert.equal(stays.active.plan.level,8);
  assert.ok(sim.player.y>y);
  assert.equal(cabin.group.parent,null);
  assert.equal(scene.children.length,1);
  move(sim.room.exit.a,sim.room.depth-.71);
  stays.interact();
  assert.equal(stays.active.level,8);
  stays.update(.99);
  assert.ok(stays.active.level<8);
  stays.interact();
  assert.equal(stays.active,null);
  assert.equal(sim.doorway,lobby);
  assert.equal(sim.player.y,lobby.floor);
  assert.equal(scene.children.length,0);
});

test('an owned keepsake arrives with the guest, changes on the desk and leaves no model on checkout',()=>{
  const {sim,stays,lobby,book,lift,hall}=visit();
  sim.purchases={'nyc-frame-3':1,'nyc-mug-0':1};
  sim.favoriteGift='nyc-frame-3';
  book();lift();
  const room=stays.active;
  const find=view=>view.group.children.find(c=>c.userData.keepsake);
  const first=find(room),frame=keptEdition(sim.favoriteGift);
  assert.equal(first.name,frame.name);
  const uv=first.geometry.attributes.uv;
  assert.ok(uv.array.some(n=>n>0));
  let disposed=0;
  first.geometry.addEventListener('dispose',()=>disposed++);
  first.material.addEventListener('dispose',()=>disposed++);
  room.setKeepsake(frame);
  assert.equal(disposed,0);
  sim.favoriteGift='nyc-mug-0';
  room.setKeepsake(keptEdition(sim.favoriteGift));
  assert.equal(disposed,2);
  const second=find(room);
  assert.equal(second.userData.keepsake,sim.favoriteGift);
  second.material.addEventListener('dispose',()=>disposed++);
  second.geometry.addEventListener('dispose',()=>disposed++);
  assert.ok(hall());
  assert.equal(disposed,4);
  assert.equal(find(room),undefined);
  assert.equal(sim.doorway,lobby);
  assert.equal(lobby.setKeepsake,undefined);
  lift();
  assert.equal(find(stays.active).userData.keepsake,sim.favoriteGift);
  hall();
});

test('a guest can read the clock, cancel, nap twice, and get up after checkout',()=>{
  const {book,lift,bedside,sim,clock,stays,list,hall}=visit();
  book();lift();bedside();
  const {x,z,angle}=sim.player;
  stays.interact();
  elapse(sim,stays,.54);
  assert.ok(sim.seat.progress>0 && sim.seat.progress<1);
  stays.interact();
  elapse(sim,stays);
  assert.deepEqual([sim.player.x,sim.player.z,sim.player.angle],[x,z,angle]);
  stays.interact();elapse(sim,stays);
  stays.interact(true);
  const options=list();
  assert.deepEqual(options.rows.slice(0,12).map(x=>x.minutes),Array.from({length:12},(_,i)=>(i+1)*60));
  options.options.onClose();
  assert.ok(!stays.holdClock && sim.seat.bed);
  stays.interact(true);
  options.pick(options.rows[2]);
  assert.ok(!sim.seat.bed.nap,'an older menu cannot choose a nap');
  const pick=i=>{const menu=list();menu.pick(menu.rows[i]);stays.update(.7);};
  pick(2);
  assert.equal(clock.minute,1301+180);
  clock.minute=stays.record()[0].until-38;
  sim.health=63;
  stays.interact(true);
  assert.equal(list().rows.length,1);
  assert.equal(list().rows[0].minutes,38);
  pick(0);
  assert.equal(sim.health,63,'the stay has one health bonus');
  assert.equal(clock.minute,1301+1440);
  assert.deepEqual(stays.record(),[]);
  assert.match(stays.hint,/check out/);
  stays.interact();
  elapse(sim,stays);
  assert.equal(sim.seat,null);
  assert.ok(hall());
});

test('rest is local in a shared city and travel cancels an unfinished time jump',()=>{
  for(const shared of [true,false]){
    const {book,lift,bedside,sim,clock,stays,list}=visit(undefined,shared);
    book();lift();bedside();
    stays.interact();
    elapse(sim,stays);
    stays.interact(true);
    const {pick,rows}=list();
    if(shared)assert.deepEqual(rows.map(r=>r.minutes),[0]);
    pick(rows[0]);
    if(!shared){sim.room=sim.doorway=null;}
    stays.update(1);
    assert.equal(clock.minute,1301);
    assert.equal(sim.health,shared?100:52);
    assert.equal(stays.fade,0);
    if(!shared)assert.equal(sim.seat,null);
  }
});
