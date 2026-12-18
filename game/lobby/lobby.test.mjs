import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash, scryptSync} from 'node:crypto';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join as joinPath} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {openAccounts} from './accounts.mjs';
import {accountMailer} from './account-mail.mjs';
import {createLobby} from './server.mjs';
import {packActor,packCar} from '../dist/shared-scene.js';
import {planRoom} from '../dist/interiors.js';
import {pizzaVenue} from '../dist/slice-venue.js';
import {roomPoint} from '../dist/room.js';
import {pathsFromDoor} from '../dist/room-walk.js';
import {withinCheckoutReach} from '../dist/checkout-model.js';
import {createSliceSessions} from './slice-sessions.mjs';
import {PROTOCOL,SPRINT} from '../dist/lobby-protocol.js';
import WebSocket from 'ws';

function wait(ws, condition) {
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>{ws.off('message',read);reject(Error('Lobby message timed out'));},3000);
    function read(bytes){const msg=JSON.parse(bytes);if(condition(msg)){clearTimeout(timeout);ws.off('message',read);resolve(msg);}}
    ws.on('message',read);
  });
}
test('two clients meet, move, signal, change interiors, race and disconnect',async t=>{
  let clock=0;
  const lobby=createLobby({limit:2,clock:()=>clock});t.after(()=>lobby.close());
  lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const url='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  const a=new WebSocket(url,PROTOCOL),b=new WebSocket(url,PROTOCOL);
  await Promise.all([a,b].map(ws=>wait(ws,m=>m.type==='welcome')));
  const state=(ws,x,z,mode=0,space='street')=>ws.send(JSON.stringify(['state',x,3,z,0,mode,space,2]));
  const arrival=wait(a,m=>m.type==='news' && m.items.some(item=>item[0]==='joined' && item[1]===2));
  state(a,10,20);state(b,12,20,2);
  // Each player is told when another arrives, with the colour they have on the map.
  assert.deepEqual((await arrival).items.find(item=>item[1]===2),['joined',2,'Mulberry 2',2,'']);
  const nearby=await wait(a,m=>m.near?.length===1);
  assert.equal(nearby.online,2);assert.equal(nearby.near[0][6],2);
  b.send('["signal",0]');await wait(a,m=>m.near?.[0]?.[8]===0);
  state(b,12,20,0,'room/o1');await wait(a,m=>m.near?.length===0);
  state(b,10000,20000);await wait(a,m=>m.near?.length===0);
  // Too far for a nearby row. The map still learns where everyone is.
  const everyone=await wait(a,m=>m.type==='roster' && m.players.some(row=>row[2]===10000));
  assert.deepEqual(everyone.players,[[1,'Canal 1',10,20,2],[2,'Mulberry 2',10000,20000,2]]);
  b.send('["sprint"]');await wait(b,m=>m.type==='race' && m.gate===0);
  state(b,SPRINT[0].x,SPRINT[0].z);await wait(b,m=>m.type==='race' && m.gate===1);
  state(b,SPRINT[1].x,SPRINT[1].z);await wait(b,m=>m.type==='race' && m.interrupted);
  b.send('["sprint"]');await wait(b,m=>m.type==='race' && m.gate===0);
  const finished=wait(a,m=>m.type==='news' && m.items.some(item=>item[0]==='sprint'));
  for(const [i,p] of SPRINT.entries()){
    clock+=10000;
    state(b,p.x,p.z);await wait(b,m=>i===SPRINT.length-1?m.type==='finish':m.type==='race'&&m.gate===i+1);
  }
  assert.deepEqual((await finished).items.find(item=>item[0]==='sprint'),['sprint',2,'Mulberry 2',2,20000]);
  // A wasted player is named to the whole lobby once, however long they stay down.
  const down=wait(a,m=>m.type==='news' && m.items.some(item=>item[0]==='wasted'));
  b.send(JSON.stringify(['motion',null,null,true,0,1,null]));b.send(JSON.stringify(['motion',null,null,true,0,1,null]));
  assert.equal((await down).items.filter(item=>item[0]==='wasted').length,1);
  b.close();await wait(a,m=>m.online===1 && m.best?.ms===20000);
  const bad=once(a,'close');a.send('["state",null,0,0,0,0,"street",0]');assert.equal((await bad)[0],1008);
});

test('friends share one street scene, retain it on late join and elect a new publisher on departure',async t=>{
  const lobby=createLobby({clock:()=>5000});t.after(()=>lobby.close());
  lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const url='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  async function join(){
    const ws=new WebSocket(url,PROTOCOL);
    const {id}=await wait(ws,m=>m.type==='welcome');
    return {ws,id,send:(...parts)=>ws.send(JSON.stringify(parts))};
  }
  const car=['patrol-A','police',12,3,20,.1,4,'#ccddee','suv','Ford','Explorer',2020,'patrol',4|1<<16|1<<17,0,0,0,0,1,0,0,0,'','suv'];
  const actor=[10,3,21,.1,230,1.8,0,0,0,0,0,'walk',.3,.7,.8,8,'',1,0];
  const van=packCar({id:'service-A',type:'sedan',unit:'medical',color:'#eeeeee',shape:'van',x:17,y:3,z:25,
    _crewOut:true,rearAccess:.84,parked:true});
  const carrier=packActor({x:17,y:3,z:21,look:{height:1.74},responseRole:'medical',task:'carry',clip:'walk',
    contact:{side:.165,forward:.28,y:.92,engage:1}},152,2);
  const scene={cars:[car,van],actors:[actor,carrier],bikes:[],air:[0,60,20,.1,2,0,11,25,0],
    aid:[['service-A-lift','chair',17,3.92,21.75,0,.02,.23]],
    doors:[['shop42',.5,.2]],glass:[['shop42','door']],equipment:[['unit1','motor',10,3,20,.3]],props:[]};
  const a=await join();a.send('state',10,3,20,0,0,'street',0);
  await wait(a.ws,m=>m.type==='city' && m.host===a.id);
  a.send('appearance',{v:2,height:1.97,topColour:'#191919'});
  a.send('scene',scene);
  const b=await join();
  const first=wait(b.ws,m=>m.type==='scene'), design=wait(b.ws,m=>m.type==='appearance');
  b.send('state',13,3,20,0,0,'street',1);
  assert.deepEqual((await first).frame,scene);assert.equal((await design).design.height,1.97);
  const action=wait(a.ws,m=>m.type==='contact');
  b.send('contact',a.id,['door','shop42',1,.2,'']);assert.equal((await action).source.x,13);
  // Street intervention uses the lobby identity, on foot and within the
  // same neighborhood. An invalid vector cannot take up the valid slot.
  const help=wait(a.ws,m=>m.type==='contact' && m.event[0]==='intervene');
  b.send('contact',a.id,['intervene',2,0,0,'STOP']);
  b.send('contact',a.id,['intervene',2,0,1,'SHOUT']);
  const report=await help;
  assert.deepEqual(report.source,{x:13,y:3,z:20,id:b.id});
  assert.deepEqual(report.event,['intervene',2,0,1,'SHOUT']);
  // A player opens a door before taking a seat. This conveys no claim to drive the car.
  const hinge=[car[0],-1,.84];
  b.send('motion',null,null,true,0,0,null,null,null,0,hinge);
  const entry=await wait(a.ws,m=>m.type==='city' && m.motion.some(row=>row[8]));
  assert.deepEqual(entry.motion.find(row=>row[0]===b.id).slice(2),[null,0,null,null,null,0,hinge]);
  b.send('motion',null,null,true,0,0,null,null,null,0,[car[0],1,1.8]);
  await wait(a.ws,m=>m.type==='city' && m.motion.some(row=>row[0]===b.id && row.length===8));
  const pose=[0,0,0,0,0,0,0,'AA=='];
  b.send('motion',pose,null,true,0,0,null,null,null,0,null,12);
  const preview=await wait(a.ws,m=>m.type==='city' && m.motion.some(row=>row[9]===12));
  assert.deepEqual(preview.motion.find(row=>row[0]===b.id).slice(8),[null,12]);
  b.send('motion',pose,null,true,0,0,null,null,null,0,null,{text:'private'});
  await wait(a.ws,m=>m.type==='city' && m.motion.some(row=>row[0]===b.id && row.length===8));
  const spin=[-.08,.05,.74,1.04,3.14,52.2,-3.1,1];
  b.send('state',13,3,20,0,4,'street',0);
  b.send('motion',pose,null,true,0,0,null,null,null,0,null,0,null,spin);
  const riding=await wait(a.ws,m=>m.type==='city' && m.motion.some(row=>row[11]));
  assert.deepEqual(riding.motion.find(row=>row[0]===b.id).slice(8),[null,0,null,spin]);
  b.send('motion',pose,null,true,0,0,null,null,null,0,null,0,null,[...spin,99]);
  await wait(a.ws,m=>m.type==='city' && m.motion.some(row=>row[0]===b.id && row.length===8));
  b.send('state',13,3,20,0,0,'street',0);
  b.send('motion',null,car,true,0);
  const motion=await wait(a.ws,m=>m.type==='city' && m.motion.some(row=>row[2]));
  assert.deepEqual(motion.motion[0][2],car);assert.equal(motion.seconds,0);
  const denied=wait(a.ws,m=>m.type==='occupied');a.send('motion',null,car,true,0);
  assert.equal((await denied).car,car[0]);
  // A cab on its way to the player who booked it is passed on though nobody is in it yet. One reported
  // from across town is not.
  const cab=['ride-k3-1','taxi',60,3,20,.1,6,'#f2c400','sedan','Ford','Crown Victoria',2011,'',32,0,0,0,0,1,0,0,0,'','sedan'];
  b.send('motion',null,null,true,0,0,null,null,cab);
  const summoned=await wait(a.ws,m=>m.type==='city' && m.motion.some(row=>row[6]));
  assert.deepEqual(summoned.motion.find(row=>row[0]===b.id).slice(2),[null,0,null,null,cab,0]);
  b.send('motion',null,null,true,0,0,null,null,cab.with(2,900));
  await wait(a.ws,m=>m.type==='city' && m.motion.some(row=>row[0]===b.id && row[6]===null));
  b.send('state',13,3,20,0,0,'room/shop42',1);
  await wait(b.ws,m=>m.type==='city' && m.host===b.id && m.space==='room/shop42');
  const returning=wait(b.ws,m=>m.type==='scene' && m.host===a.id);
  b.send('state',13,3,20,0,0,'street',1);assert.deepEqual((await returning).frame,scene);
  a.ws.close();await wait(b.ws,m=>m.type==='city' && m.host===b.id);
  const c=await join();const second=wait(c.ws,m=>m.type==='scene');
  b.send('scene',{...scene,cars:[]});c.send('state',11,3,20,0,0,'street',1);
  assert.deepEqual((await second).frame.cars,[]);
});

test('one player flies a craft the whole lobby sees, a second rides along, and it rests or goes home for everyone',async t=>{
  const lobby=createLobby({clock:()=>5000});t.after(()=>lobby.close());
  lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const url='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  async function join(){
    const ws=new WebSocket(url,PROTOCOL);
    const {id}=await wait(ws,m=>m.type==='welcome');
    const send=(...parts)=>ws.send(JSON.stringify(parts));
    return {ws,id,send,at:(x,y,z)=>send('state',x,y,z,0,0,'street',0),craft:value=>send('motion',null,null,true,0,0,null,value)};
  }
  // The tour helicopter: where it is, its heading, speed and climb, and whether it is on the ground.
  const row=(x,y,z,grounded=1,speed=0,vy=0)=>['pier6',x,y,z,.55,0,0,speed,vy,grounded,0];
  const a=await join(), b=await join(), far=await join();
  a.at(-622,3,2474);b.at(-620,3,2474);far.at(9000,3,9000);
  const took=wait(far.ws,m=>m.type==='news' && m.items.some(item=>item[0]==='craft'));
  a.craft(row(-622,3,2474));
  assert.deepEqual((await took).items.find(item=>item[0]==='craft'),['craft',a.id,'Canal 1',0,'pier6']);
  // Whoever is near hears a pilot ten times a second. Everyone hears where each craft is once a second.
  const near=await wait(b.ws,m=>m.type==='city' && m.motion.some(r=>r[0]===a.id && r[5]?.length===11));
  assert.deepEqual(near.motion.find(r=>r[0]===a.id)[5],row(-622,3,2474));
  assert.deepEqual((await wait(far.ws,m=>m.type==='crafts' && m.rows.length===1)).rows,[[a.id,...row(-622,3,2474)]]);

  // A second pilot is refused and told who has it. They ride along instead, and the lobby hears of both.
  const refused=wait(b.ws,m=>m.type==='craftTaken'), riding=wait(far.ws,m=>m.type==='news' && m.items.some(item=>item[0]==='with'));
  b.craft(row(-622,3,2474));
  assert.deepEqual(await refused,{type:'craftTaken',craft:'pier6',pilot:a.id,row:row(-622,3,2474)});
  b.craft(['pier6']);
  assert.deepEqual((await riding).items.find(item=>item[0]==='with'),['with',b.id,'Mulberry 2',0,'Canal 1']);
  await wait(a.ws,m=>m.type==='city' && m.motion.some(r=>r[0]===b.id && r[5]?.length===1));

  // In the air neither of them has a street to share with anyone.
  a.at(-600,80,2500);b.at(-600,80,2500);a.craft(row(-600,80,2500,0,30,2));
  await Promise.all([a,b].map(p=>wait(p.ws,m=>m.type==='city' && m.host===0)));

  // The pilot drops out in the air. It stays for the passenger, who takes the controls.
  a.ws.close();
  assert.deepEqual((await wait(b.ws,m=>m.type==='crafts' && m.rows[0]?.[0]===0)).rows,[[0,...row(-600,80,2500,0,0,0)]]);
  b.craft(row(-600,80,2500,0,10,0));
  await wait(far.ws,m=>m.type==='crafts' && m.rows[0]?.[0]===b.id);

  // Landed and left, it rests where it is for everyone.
  b.at(-500,3,2600);b.craft(row(-500,3,2600));b.craft(null);
  assert.deepEqual((await wait(far.ws,m=>m.type==='crafts' && m.rows[0]?.[0]===0)).rows[0].slice(1,5),['pier6',-500,3,2600]);

  // A game that still shows it on its pad cannot take it from there.
  far.at(-622,3,2474);
  const elsewhere=wait(far.ws,m=>m.type==='craftTaken');
  far.craft(row(-622,3,2474));
  assert.deepEqual(await elsewhere,{type:'craftTaken',craft:'pier6',pilot:0,row:row(-500,3,2600)});

  // Sent home, it can be taken from the pad again.
  far.send('craft','home','pier6');
  await wait(far.ws,m=>m.type==='crafts' && m.rows.length===0);
  far.craft(row(-622,3,2474));
  await wait(b.ws,m=>m.type==='crafts' && m.rows[0]?.[0]===far.id);

  // Left in the air with nobody aboard, it goes back by itself.
  far.craft(row(-622,90,2474,0,20,0));
  await wait(b.ws,m=>m.type==='crafts' && m.rows[0]?.[10]===0 && m.rows[0][3]===90);
  far.ws.close();
  await wait(b.ws,m=>m.type==='crafts' && m.rows.length===0);

  // A craft cannot be reported far from the player, and a malformed report is ignored.
  b.craft(row(4000,3,4000));b.craft(['pier6',1,2]);b.craft(['../pad']);
  await wait(b.ws,m=>m.type==='crafts');
  assert.deepEqual((await wait(b.ws,m=>m.type==='crafts')).rows,[]);
});

test('a home is shown to the friends standing in it as the player who holds it furnished it',async t=>{
  const lobby=createLobby({clock:()=>5000});t.after(()=>lobby.close());
  lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const url='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  async function join(){
    const ws=new WebSocket(url,PROTOCOL);
    const {id}=await wait(ws,m=>m.type==='welcome');
    const send=(...parts)=>ws.send(JSON.stringify(parts));
    return {ws,id,send,into:space=>send('state',10,3,20,0,0,space,0)};
  }
  const home='room/home-1004840026-12-0', rows=[['loungeSofa',1,2,2.08,.86,.86,0,0,-1],['good:nyc-mug-0',1,2,.12,.08,.1,0,.86,0],['good:nyc-frame-0',-4.326,1.5,.04,.45,.51,3,1.25,-2]];
  const owner=await join(), guest=await join(), neighbour=await join();
  owner.into(home);guest.into(home);neighbour.into('room/home-1004840026-13-0');
  const shown=wait(guest.ws,m=>m.type==='decor');
  owner.send('decor',rows);
  assert.deepEqual(await shown,{type:'decor',space:home,rows});
  // Someone who walks in later is shown it too. Someone in another home is not.
  const late=await join(), arriving=wait(late.ws,m=>m.type==='decor');
  let leaked=false;neighbour.ws.on('message',bytes=>{if(JSON.parse(bytes).type==='decor')leaked=true;});
  late.into(home);assert.deepEqual((await arriving).rows,rows);
  // A change is passed on. What cannot be a furnished floor, or is said from the street, is not.
  const moved=wait(guest.ws,m=>m.type==='decor' && m.rows[0][1]===3);
  owner.send('decor',[['loungeSofa',3,2,2.08,.86,.86,0,0,-1]]);await moved;
  let again=false;guest.ws.on('message',bytes=>{if(JSON.parse(bytes).type==='decor')again=true;});
  owner.send('decor',[['loungeSofa',3,2,2.08,.86,.86,7,0,-1]]);owner.send('decor',[['../sofa',3,2,2,1,1,0,0,-1]]);owner.send('decor','sofa');
  neighbour.into('street');neighbour.send('decor',rows);
  await wait(guest.ws,m=>m.type==='snapshot');await wait(guest.ws,m=>m.type==='snapshot');
  assert.equal(again,false);assert.equal(leaked,false);
});

test('players hurt each other: a round or a blow reaches whoever it landed on, a shot is heard, and a kill is named',async t=>{
  const lobby=createLobby({clock:()=>5000});t.after(()=>lobby.close());
  lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const url='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  async function join(){
    const ws=new WebSocket(url,PROTOCOL);
    const {id}=await wait(ws,m=>m.type==='welcome');
    const send=(...parts)=>ws.send(JSON.stringify(parts));
    const got=[];ws.on('message',bytes=>got.push(JSON.parse(bytes)));
    return {ws,id,send,got,at:(x,z,space='street')=>send('state',x,3,z,0,0,space,0)};
  }
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const hits=player=>player.got.filter(m=>m.type==='hit');
  const a=await join(), b=await join(), far=await join();
  a.at(10,20);b.at(30,20);far.at(10,2000);
  await wait(a.ws,m=>m.near?.length===1);await wait(far.ws,m=>m.type==='snapshot');
  // A round says the way it was going and where it landed, and who fired it.
  const shot=wait(b.ws,m=>m.type==='hit');
  a.send('hit',b.id,'shot',1,0,'torso');
  assert.deepEqual(await shot,{type:'hit',from:a.id,name:'Canal 1',kind:'shot',x:1,z:0,zone:'torso'});
  // Sooner than a pistol fires again, a blow from across the street, a part nobody has, and someone out of range: none arrive.
  a.send('hit',b.id,'shot',1,0,'head');a.send('hit',b.id,'strike',0,0,'');
  await pause(160);a.send('hit',b.id,'shot',1,0,'wing');a.send('hit',far.id,'shot',1,0,'torso');
  // The shot is heard by whoever is in earshot.
  const heard=wait(b.ws,m=>m.type==='fire');
  a.send('fire',[10,4.4,20,30,4.2,20]);
  assert.deepEqual(await heard,{type:'fire',from:a.id,row:[10,4.4,20,30,4.2,20]});
  // At arm's length a blow lands: the way the attacker faced, and that it was a heavy one.
  const blow=wait(b.ws,m=>m.type==='hit' && m.kind==='strike');
  a.at(29,20);a.send('hit',b.id,'strike',1.57,1,'');
  assert.deepEqual(await blow,{type:'hit',from:a.id,name:'Canal 1',kind:'strike',x:1.57,z:1,zone:''});
  // The pistol in a player's hand is shown to the others.
  a.send('motion',null,null,true,0,0,null,null,null,1);
  await wait(b.ws,m=>m.type==='city' && m.motion.some(row=>row[0]===a.id && row[7]===1));
  // Wasted by another player: the lobby says whose doing it was.
  const news=wait(far.ws,m=>m.type==='news' && m.items.some(item=>item[0]==='killed'));
  b.send('slain',a.id);b.send('motion',null,null,true,0,1,null);
  assert.deepEqual((await news).items.find(item=>item[0]==='killed'),['killed',a.id,'Canal 1',0,'Mulberry 2']);
  // Down, they take nothing more. Back from hospital they are left alone for a few seconds, until they fire themselves.
  await pause(160);a.send('hit',b.id,'shot',1,0,'torso');
  b.send('motion',null,null,true,0,0,null);
  await pause(160);a.send('hit',b.id,'shot',1,0,'torso');
  await wait(b.ws,m=>m.type==='snapshot');await wait(b.ws,m=>m.type==='snapshot');
  assert.equal(hits(b).length,2);assert.equal(hits(far).length,0);assert.equal(far.got.some(m=>m.type==='fire'),false);
  b.send('fire',[30,4.4,20,29,4.4,20]);
  const again=wait(b.ws,m=>m.type==='hit' && m.zone==='legs');
  await pause(160);a.send('hit',b.id,'shot',1,0,'legs');await again;
});

test('choosing a bus at a stop brings the timetable forward for the whole lobby',async t=>{
  const lobby=createLobby({clock:()=>5000});t.after(()=>lobby.close());
  lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const url='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  async function join(){
    const ws=new WebSocket(url,PROTOCOL);
    await wait(ws,m=>m.type==='welcome');
    const send=(...parts)=>ws.send(JSON.stringify(parts));
    return {ws,send,at:(x,z,space='street')=>send('state',x,3,z,0,0,space,0)};
  }
  const rider=await join(), friend=await join();
  rider.at(10,20);friend.at(4000,4000);
  assert.equal((await wait(friend.ws,m=>m.type==='city')).transit,0);
  rider.send('transit',431.2);
  assert.equal((await wait(friend.ws,m=>m.type==='city' && m.transit>0)).transit,432);
  // Not twice in a moment, not backwards, not by more than a week, and not from indoors.
  rider.send('transit',60);friend.send('transit',-5);friend.send('transit',1e9);friend.at(4000,4000,'room/o1');friend.send('transit',60);
  await wait(rider.ws,m=>m.type==='snapshot');await wait(rider.ws,m=>m.type==='snapshot');
  assert.equal((await wait(rider.ws,m=>m.type==='city')).transit,432);
});

const password='sample.test.password';
function mailbox() {
  const messages=[];
  return {messages,sendCode:message=>messages.push(message), get code(){return messages.at(-1)?.code;}};
}
async function register(store,inbox,login) {
  const {challenge}=await store.request('register',{login,email:`${login}@example.com`,password,confirmPassword:password});
  return store.request('verify',{challenge,code:inbox.code});
}

test('an email client can check sign-in availability before submitting credentials',async t=>{
  const unconfigured=openAccounts(':memory:');
  const configured=openAccounts(':memory:',mailbox());
  t.after(()=>{unconfigured.close();configured.close();});
  assert.deepEqual(await unconfigured.request('status',{}),{method:'email-code',emailConfigured:false});
  assert.deepEqual(await configured.request('status',{}),{method:'email-code',emailConfigured:true});
  await assert.rejects(unconfigured.request('register',{
    email:'player@example.test',login:'new_player',password,confirmPassword:password,
  }),{status:503});
});

test('the email sender submits the account code and reports rejected deliveries',async t=>{
  const from='Concrete Jungle <play@example.test>',email='player@example.test';
  assert.equal(accountMailer({ACCOUNT_EMAIL_FROM:from}),undefined);
  const send=accountMailer({ACCOUNT_EMAIL_FROM:from,RESEND_API_KEY:'test-only'});
  const post=t.mock.method(globalThis,'fetch',async()=>Response.json({id:'test-message'}));
  await send({action:'login',email,code:'01234567'});
  const [url,request]=post.mock.calls[0].arguments;
  assert.equal(url,'https://api.resend.com/emails');
  assert.equal(request.method,'POST');
  assert.equal(request.headers.Authorization,'Bearer test-only');
  const body=JSON.parse(request.body);
  assert.equal(body.from,from);
  assert.deepEqual(body.to,[email]);
  assert.match(body.subject,/sign-in/i);
  assert.match(body.text,/01234567/);
  post.mock.mockImplementation(async()=>new Response(null,{status:403}));
  await assert.rejects(send({action:'reset',email,code:'00000001'}),/delivery failed/);
});

test('creation and wardrobe are free, paid edits commit once and accounts survive restart', async t=>{
  const dir=await mkdtemp(joinPath(tmpdir(),'cj-account-'));
  const inbox=mailbox();
  let store=openAccounts(joinPath(dir,'world.db'),inbox);
  t.after(async()=>{store.close();await rm(dir,{recursive:true,force:true});});
  const {token}=await register(store,inbox,'test_player');
  const rpc=(action,body={})=>store.request(action,body,token);
  await assert.rejects(rpc('join'),{status:409});
  const first=await rpc('save',{revision:0,design:{v:2,height:1.65}});
  assert.equal(first.balance,0);
  const change={...first.design,height:1.88};
  await assert.rejects(rpc('save',{revision:1,design:change,acceptPrice:100000,balance:9999999}),{status:409});
  assert.deepEqual(await rpc('profile'),first);
  const clothed=await rpc('save',{revision:1,design:{...first.design,topColour:'#102938'}});
  assert.equal(clothed.revision,2);
  store.reward(store.identify(token),100000);
  await assert.rejects(rpc('save',{revision:2,design:change}),{status:400});
  assert.equal((await rpc('save',{revision:2,design:change,acceptPrice:100000})).balance,0);
  await assert.rejects(rpc('save',{revision:2,design:change,acceptPrice:100000}),{status:409});
  store.close();store=openAccounts(joinPath(dir,'world.db'),inbox);
  assert.equal((await rpc('profile')).design.height,1.88);
  const {challenge}=await store.request('login',{login:'Test_Player',password});
  const fresh=await store.request('verify',{challenge,code:inbox.code});
  assert.equal(fresh.balance,0);
  const ticket=await rpc('join');
  assert.ok(store.redeem(ticket.ticket));assert.equal(store.redeem(ticket.ticket),null);
});

test('a shop haircut saves the cut, dye and original hat on the account',async t=>{
  const inbox=mailbox(),store=openAccounts(':memory:',inbox);
  t.after(()=>store.close());
  const {token}=await register(store,inbox,'haircut_guest');
  const save=body=>store.request('save',body,token);
  const first=await save({revision:0,design:{v:2,height:1.75,hat:'fedora01'}});
  const design={...first.design,hair:'short03',hairColour:'#6d4429'};
  const styled=await save({revision:first.revision,service:'haircut',design});
  assert.equal(styled.design.hair,'short03');
  assert.equal(styled.design.hairColour,'#6d4429');
  assert.equal(styled.design.hat,'fedora01');
  assert.equal(styled.balance,first.balance);
  await assert.rejects(save({revision:styled.revision,service:'haircut',design:{...design,height:1.86}}),{status:400});
  const dressed=await save({revision:styled.revision,design:{...design,top:'mercer-flight'}});
  assert.equal(dressed.design.top,'mercer-flight');
  const trimmed=await save({revision:dressed.revision,service:'haircut',design:{...dressed.design,hair:'parted-wave'}});
  assert.equal(trimmed.design.hair,'parted-wave');
  assert.equal(trimmed.design.hat,'fedora01');
  assert.equal(trimmed.design.top,'mercer-flight');
});

test('email verification gates signup and sign-in, and a password reset revokes old access',async t=>{
  const inbox=mailbox();
  let time=0;
  const store=openAccounts(':memory:',{...inbox,now:()=>time});
  t.after(()=>store.close());
  const email='Player@example.com', credentials={login:'test_player',email,password,confirmPassword:password};
  await assert.rejects(store.request('register',{...credentials,confirmPassword:'different password'}),{status:400});
  assert.equal(inbox.messages.length,0);
  const signup=await store.request('register',credentials);
  assert.ok(signup.challenge && !signup.token);
  assert.equal(inbox.messages.at(-1).email,email);
  await assert.rejects(store.request('login',{login:email,password}),{status:401});
  const {token}=await store.request('verify',{...signup,code:inbox.code});
  await assert.rejects(store.request('verify',{...signup,code:inbox.code}),{status:400});
  const duplicate=await store.request('register',{...credentials,login:'another_player',email:email.toLowerCase()});
  await assert.rejects(store.request('verify',{...duplicate,code:inbox.code}),{status:409});

  const timed=await store.request('login',{login:email.toUpperCase(),password});
  time+=10*60000;
  await assert.rejects(store.request('verify',{...timed,code:inbox.code}),{status:400});
  const signIn=await store.request('login',{login:email,password});
  assert.ok(signIn.challenge && !signIn.token);
  const signInCode=inbox.code;
  const wrongCode=signInCode==='11111111'?'22222222':'11111111';
  for(let i=0;i<5;i++)await assert.rejects(store.request('verify',{...signIn,code:wrongCode}),{status:400});
  await assert.rejects(store.request('verify',{...signIn,code:signInCode}),{status:400});
  const pending=await store.request('login',{login:'test_player',password});
  const pendingCode=inbox.code;
  await store.request('save',{revision:0,design:{v:2,height:1.65}},token);
  const {ticket}=await store.request('join',{},token);
  const sent=inbox.messages.length;
  const unknown=await store.request('reset',{email:'unknown@example.com'});
  assert.deepEqual(Object.keys(unknown),['challenge']);
  assert.equal(inbox.messages.length,sent);
  const reset=await store.request('reset',{email});
  const newPassword='sample.changed.password', resetCode=inbox.code;
  await assert.rejects(store.request('verify',{...unknown,code:resetCode,password:newPassword,confirmPassword:newPassword}),{status:400});
  await assert.rejects(store.request('verify',{...reset,code:resetCode,password:newPassword,confirmPassword:password}),{status:400});
  const change={...reset,code:resetCode,password:newPassword,confirmPassword:newPassword};
  const resetResults=await Promise.allSettled([store.request('verify',change),store.request('verify',change)]);
  assert.deepEqual(resetResults.find(result=>result.status==='fulfilled')?.value,{passwordReset:true});
  assert.equal(resetResults.find(result=>result.status==='rejected')?.reason.status,400);
  assert.equal(store.redeem(ticket),null);
  await assert.rejects(store.request('profile',{},token),{status:401});
  await assert.rejects(store.request('verify',{...pending,code:pendingCode}),{status:400});
  await assert.rejects(store.request('login',{login:email,password}),{status:401});
  const fresh=await store.request('login',{login:'test_player',password:newPassword});
  assert.equal((await store.request('verify',{...fresh,code:inbox.code})).design.height,1.65);
});

test('legacy recovery verifies an email without replacing a saved character or balance',async t=>{
  const dir=await mkdtemp(joinPath(tmpdir(),'cj-legacy-account-'));
  const inbox=mailbox(), path=joinPath(dir,'world.db');
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const db=new DatabaseSync(path);
  const digest=value=>createHash('sha256').update(value).digest('hex');
  db.exec(`CREATE TABLE players (id INTEGER PRIMARY KEY, login TEXT UNIQUE NOT NULL, salt TEXT NOT NULL,
    hash BLOB NOT NULL, recovery TEXT NOT NULL, design TEXT, revision INTEGER NOT NULL DEFAULT 0,
    balance INTEGER NOT NULL DEFAULT 0 CHECK(balance >= 0));
    CREATE TABLE sessions (hash TEXT PRIMARY KEY, player INTEGER NOT NULL, expires INTEGER NOT NULL);`);
  const salt='legacy salt', key='a'.repeat(64), oldToken='b'.repeat(64);
  const design={v:2,height:1.88};
  db.prepare('INSERT INTO players VALUES (1,?,?,?,?,?,2,100)').run('old_player',salt,scryptSync(password,salt,64),digest(key),JSON.stringify(design));
  db.prepare('INSERT INTO sessions VALUES (?,1,?)').run(digest(oldToken),Date.now()+60000);
  db.close();
  const store=openAccounts(path,inbox);
  t.after(()=>store.close());
  assert.equal(store.identify(oldToken),undefined);
  assert.deepEqual(await store.request('login',{login:'old_player',password}),{needsEmail:true});
  const update={login:'old_player',email:'old_player@example.com',password,confirmPassword:password};
  await assert.rejects(store.request('link-email',{...update,key:'bad key'}),{status:401});
  const {challenge}=await store.request('link-email',{...update,key});
  const linked=await store.request('verify',{challenge,code:inbox.code});
  assert.deepEqual(await store.request('profile',{},linked.token),{design,revision:2,balance:100});
  assert.equal(store.identify(oldToken),undefined);
  await assert.rejects(store.request('link-email',{...update,key}),{status:401});
});

test('public lobby uses saved characters, tracks sprint cash, and resists client-side appearance overrides',async t=>{
  const inbox=mailbox();
  const accounts=openAccounts(':memory:',inbox);
  let clock=0;
  const lobby=createLobby({accounts,limit:2,clock:()=>clock});
  t.after(()=>lobby.close());lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const base='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  const stranger=new WebSocket(base,PROTOCOL);
  assert.equal((await once(stranger,'close'))[0],4401);
  async function enter(login,height) {
    const {token}=await register(accounts,inbox,login);
    await accounts.request('save',{revision:0,design:{v:2,height}},token);
    const {ticket}=await accounts.request('join',{},token);
    const ws=new WebSocket(base,[PROTOCOL,'cj-ticket.'+ticket]);
    await wait(ws,m=>m.type==='welcome');
    return {ws,token,send:(...args)=>ws.send(JSON.stringify(args))};
  }
  const a=await enter('player_a',1.56),b=await enter('player_b',2.05);
  const lookA=wait(a.ws,m=>m.type==='appearance'),lookB=wait(b.ws,m=>m.type==='appearance');
  for(const client of [a,b])client.send('state',10,3,21,.1,0,'street',1);
  assert.equal((await lookA).design.height,2.05);
  assert.equal((await lookB).design.height,1.56);
  a.send('appearance',{v:2,height:1.90});
  a.send('sprint');await wait(a.ws,m=>m.type==='race');
  for(const [i,p] of SPRINT.entries()){
    clock+=10000;a.send('state',p.x,3,p.z,0,0,'street',1);
    await wait(a.ws,m=>i===2?m.type==='finish' && m.balance===5000:m.type==='race' && m.gate===i+1);
  }
  assert.equal((await accounts.request('profile',{},a.token)).balance,5000);
  const saved=await accounts.request('profile',{},a.token);
  assert.equal(saved.design.height,1.56);
  const changed=wait(b.ws,m=>m.type==='appearance' && m.design.topColour==='#536281');
  const response=await fetch('http://127.0.0.1:'+lobby.server.address().port+'/account/save',{
    method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+a.token},
    body:JSON.stringify({revision:saved.revision,design:{...saved.design,topColour:'#536281'}})
  });
  assert.equal(response.status,200);
  assert.equal((await changed).design.height,1.56);
  const disconnected=once(a.ws,'close');
  await accounts.request('logout',{},a.token);
  assert.equal((await disconnected)[0],4401);
});

function neighborhoodPizzeria(){
  const place={id:'0,0:43',name:'NY FRESH PIZZA',kind:'pizza',group:'food',x:56,z:603};
  const plan=planRoom({place,x:56,z:603,nx:0,nz:-1,tx:1,tz:0,width:7},(x,z)=>z<=613);
  return pizzaVenue(plan,4);
}
test('clock-in checks the licensed shop, actual register and native room before opening a shift',()=>{
  const sent=[],ws={readyState:1,bufferedAmount:0},p={id:1,ws,seen:true,mode:0,space:'street',x:56,y:4,z:603};
  const session=createSliceSessions({send:(_,m)=>sent.push(structuredClone(m)),players:new Map([[p.id,p]])});
  const v=neighborhoodPizzeria();
  function clock(venue,now){session.message(p,['pizzaShift','clock',venue],now);}
  clock(v,1000);assert.ok(sent.at(-1).error);
  p.space='room/0,0:0';clock({...v,id:'0,0:0'},2000);assert.ok(sent.at(-1).error);
  p.space=v.oven.space;Object.assign(p,{x:500,z:400});clock({...v,register:{...v.register,sx:500,sz:400}},3000);
  assert.ok(sent.at(-1).error);assert.ok(!p.sliceRoom);
  Object.assign(p,{x:v.register.sx,z:v.register.sz});clock(v,4000);const initial=sent.at(-1).state;
  assert.equal(initial.cooks.length,1);
  const act=(rev,now)=>session.message(p,['pizzaShift','act',initial.run,rev,'stretch',1],now);
  p.space='street';act(initial.revision,4300);assert.equal(sent.at(-1).state.tickets[0].stage,'waiting');
  p.space=v.board.space;Object.assign(p,{x:v.board.sx,z:v.board.sz});ws.bufferedAmount=70000;
  act(initial.revision,4700);assert.equal(sent.at(-1).state.tickets[0].stage,'waiting');
  ws.bufferedAmount=0;session.advance(.1,5000);assert.equal(sent.at(-1).state.tickets[0].stage,'dough');
});
test('two signed-in cooks in the same city pizzeria share a pie and each receives exactly one account payout',async t=>{
  const inbox=mailbox(),accounts=openAccounts(':memory:',inbox),lobby=createLobby({accounts,clock:()=>performance.now()*12});
  t.after(()=>lobby.close());lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const url='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  const place={id:'-1,0:363',name:'PIZZA TWIST',kind:'pizza',group:'food',x:-192,z:367};
  const plan=planRoom({place,x:place.x,z:place.z,nx:0,nz:-1,tx:1,tz:0,width:7,skew:.32},(x,z)=>z<=place.z+10);
  const v=pizzaVenue(plan,4),till=plan.register;
  const approaches=pathsFromDoor(plan,.25,.35).filter(n=>withinCheckoutReach(till,n))
    .map(n=>({...n,along:(n.a-till.a)*till.da+(n.b-till.b)*till.db,d:Math.hypot(n.a-till.a,n.b-till.b)}))
    .sort((a,b)=>b.d-a.d);
  async function cook(login){
    const {token}=await register(accounts,inbox,login);await accounts.request('save',{revision:0,design:{v:2,height:1.74}},token);
    const {ticket}=await accounts.request('join',{},token),ws=new WebSocket(url,[PROTOCOL,'cj-ticket.'+ticket]);
    assert.equal((await wait(ws,m=>m.type==='welcome')).pizzaShift,2);
    const send=(...m)=>ws.send(JSON.stringify(m));
    return {ws,token,send,stand:q=>send('state',q.sx,q.floor,q.sz,0,0,q.space,0)};
  }
  const a=await cook('baker_one'),b=await cook('runner_two');
  for(const [c,side] of [[a,-1],[b,1]]){
    const at=approaches.find(n=>side*n.along>.34);
    assert.ok(at);
    const [sx,sz]=roomPoint(plan,at.a,at.b);
    c.stand({...v.register,sx,sz});const clocked=wait(c.ws,m=>m.type==='pizzaShift' && m.state);c.send('pizzaShift','clock',v);await clocked;
  }
  let shared;
  async function act(c,key,op,want){
    c.stand(v[key]);
    await new Promise(r=>setTimeout(r,250));
    const got=wait(b.ws,m=>m.type==='pizzaShift' && m.state?.tickets[0].stage===want);
    c.send('pizzaShift','act',1,shared?.revision||2,op,1);shared=(await got).state;
  }
  for(const [op,stage] of [['stretch','dough'],['sauce','sauced'],['cheese','cheesed'],['top','prepared']])await act(a,'board',op,stage);
  await act(b,'board','lift','raw');await act(b,'oven','load','oven');
  shared=(await wait(b.ws,m=>m.type==='pizzaShift' && m.state?.tickets[0].rang)).state;
  await act(a,'oven','unload','baked');await act(a,'pass','box','boxed');await act(b,'pass','take','carrying');
  const paid=Promise.all([a,b].map(c=>wait(c.ws,m=>m.type==='pizzaPay')));
  await act(b,'register','serve','served');const balances=(await paid).map(m=>m.balance);
  assert.deepEqual(balances,[shared.earned*8,shared.earned*8]);assert.equal(shared.served,1);
  const again=wait(b.ws,m=>m.type==='pizzaShift' && m.state);b.send('pizzaShift','act',1,shared.revision,'serve',1);await again;
  assert.equal((await accounts.request('profile',{},a.token)).balance,balances[0]);
  assert.equal((await accounts.request('profile',{},b.token)).balance,balances[1]);
  const remaining=wait(b.ws,m=>m.type==='pizzaShift' && m.state?.cooks.length===1);a.ws.close();await remaining;
  assert.equal(shared.venue.id,v.id);b.ws.close();
});


for(const sport of ['soccer','basketball'])test('two real clients share pickup '+sport+' and the server rejects a remote join',async t=>{
  const {courts}=JSON.parse(readFileSync(new URL('../dist/courts.json',import.meta.url)));
  const id=courts.findIndex(c=>c.sport===sport),court=courts[id];
  const lobby=createLobby({limit:2});t.after(()=>lobby.close());
  lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const url='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  const a=new WebSocket(url,PROTOCOL),b=new WebSocket(url,PROTOCOL);
  const [one,two]=await Promise.all([a,b].map(ws=>wait(ws,m=>m.type==='welcome')));
  assert.ok(one.pickup && two.pickup);
  const send=(ws,row)=>ws.send(JSON.stringify(row));
  send(a,['state',0,0,0,0,0,'street',0]);
  send(a,['pickup','join',id]);
  await wait(a,m=>m.type==='pickup' && m.error);
  // The lobby is told when a shared game starts. A friend at the court then joins it.
  send(b,['state',court.x,0,court.z,0,0,'street',0]);
  await wait(b,m=>m.type==='snapshot' && m.space==='street');
  const told=wait(b,m=>m.type==='news' && m.items.some(item=>item[0]==='court')), opened=wait(a,m=>m.court===id);
  send(a,['state',court.x,0,court.z,0,0,'street',0]);
  send(a,['pickup','join',id]);
  assert.deepEqual((await told).items.find(item=>item[0]==='court'),['court',one.id,one.name,0,sport]);
  const first=await opened, joined=wait(b,m=>m.court===id);
  send(b,['pickup','join',id]);
  const second=await joined;
  assert.notEqual(first.state.players[first.slot].team,second.state.players[second.slot].team);
  const shared=await wait(a,m=>m.court===id && m.state.phase==='play' && m.state.players[second.slot].user===two.id);
  assert.equal(shared.state.players[first.slot].user,one.id);
  const before=shared.state.players[first.slot].v;
  send(a,['pickup','input',[0,1,0,0,1,0,0,0,0]]);
  await wait(b,m=>m.court===id && m.state.players[first.slot].v>before+.06);
  b.close();
  const after=await wait(a,m=>m.court===id && m.state.players[second.slot].user===null);
  assert.deepEqual(after.state.score,[0,0]);
});

test('three friends play with three regulars while a fourth watches without a slot',async t=>{
  const {courts}=JSON.parse(readFileSync(new URL('../dist/courts.json',import.meta.url)));
  const id=courts.findIndex(c=>c.sport==='basketball'),court=courts[id];
  const lobby=createLobby({limit:5});t.after(()=>lobby.close());
  lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const url='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  const clients=Array.from({length:5},()=>new WebSocket(url,PROTOCOL));
  const who=await Promise.all(clients.map(ws=>wait(ws,m=>m.type==='welcome')));
  const [one,two,three,four,far]=clients,send=(ws,...row)=>ws.send(JSON.stringify(row));
  let distant=0;
  far.on('message',bytes=>{if(JSON.parse(bytes).watch)distant++;});
  for(const ws of clients)send(ws,'state',court.x+(ws===far?100:0),0,court.z,0,0,'street',0);
  for(const ws of [one,two,three]){
    const ready=wait(ws,m=>m.court===id && m.slot!=null);
    send(ws,'pickup','join',id);
    await ready;
  }
  const full=m=>m.court===id && m.state.players.filter(q=>q.user!=null).length===3;
  const [play,watch]=await Promise.all([wait(one,full),wait(four,full)]);
  assert.equal(watch.watch,true);
  assert.equal(watch.slot,undefined);
  assert.deepEqual(watch.state,play.state);
  assert.deepEqual(new Set(watch.state.players.map(q=>q.user)),new Set([null,...who.slice(0,3).map(p=>p.id)]));
  const joined=wait(four,m=>m.court===id && m.slot!=null);
  send(four,'pickup','join',id);
  const next=await joined;
  assert.equal(next.state.players[next.slot].user,who[3].id);
  assert.equal(next.watch,undefined);
  send(four,'pickup','leave');
  assert.ok((await wait(four,m=>m.watch)).state.players.every(q=>q.user!==who[3].id));
  assert.equal(distant,0);
});

test('a backlog delivered at once is absorbed and only a sustained flood ends the session',async t=>{
  const lobby=createLobby({limit:2});t.after(()=>lobby.close());
  lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const url='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  const a=new WebSocket(url,PROTOCOL),b=new WebSocket(url,PROTOCOL);
  await Promise.all([a,b].map(ws=>wait(ws,m=>m.type==='welcome')));
  b.send('["state",12,3,20,0,0,"street",1]');
  // Four seconds of walking and motion reports arrive together after a stalled connection recovers.
  for(let i=0;i<80;i++){
    a.send(JSON.stringify(['state',10+i/100,3,20,0,0,'street',2]));
    a.send('["motion",null,null,true,0]');
  }
  const seen=await wait(b,m=>m.near?.[0]?.[2]===10.8);
  assert.equal(seen.online,2);
  assert.equal(a.readyState,WebSocket.OPEN);
  const closed=once(a,'close');
  for(let i=0;i<2000;i++)a.send('["cancel"]');
  assert.equal((await closed)[0],1008);
});

test('a returning player replaces their own silent session while an active one refuses a second device',async t=>{
  const inbox=mailbox();
  const accounts=openAccounts(':memory:',inbox);
  const lobby=createLobby({accounts,limit:2,staleMs:150});
  t.after(()=>lobby.close());lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const base='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  const {token}=await register(accounts,inbox,'player_a');
  await accounts.request('save',{revision:0,design:{v:2,height:1.7}},token);
  async function connect() {
    const {ticket}=await accounts.request('join',{},token);
    return new WebSocket(base,[PROTOCOL,'cj-ticket.'+ticket]);
  }
  const first=await connect();
  const name=(await wait(first,m=>m.type==='welcome')).name;
  first.send('["state",10,3,20,0,0,"street",1]');
  const second=await connect();
  assert.equal((await once(second,'close'))[0],4409);
  assert.equal(first.readyState,WebSocket.OPEN);
  const replaced=once(first,'close');
  await new Promise(resolve=>setTimeout(resolve,200));
  const third=await connect();
  assert.equal((await wait(third,m=>m.type==='welcome')).name,name);
  assert.equal((await replaced)[0],4409);
  third.send('["state",10,3,20,0,0,"street",1]');
  assert.equal((await wait(third,m=>m.type==='snapshot')).online,1);
});

async function carParty(t,count){
  const lobby=createLobby({limit:count+1});t.after(()=>lobby.close());
  lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const url='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  const clients=[];
  for(let i=0;i<count;i++){
    const ws=new WebSocket(url,PROTOCOL);
    const {id}=await wait(ws,m=>m.type==='welcome');
    const send=(...parts)=>ws.send(JSON.stringify(parts));
    const at=(x=12,space='street')=>send('state',x,3,20,0,0,space,1);
    const ride=(seat=null,ride=null,cab=null)=>send('motion',null,ride,true,0,0,seat,null,cab);
    const rows=match=>wait(ws,m=>m.type==='city' && match(m.motion));
    at();clients.push({ws,id,send,at,ride,rows});
  }
  const car=['patrol-A','police',12,3,20,.1,0,'#ccddee','suv','Ford','Explorer',2020,'patrol',4,0,0,0,0,1,0,0,0,'','suv'];
  const taxi=car.with(0,'cab-a').with(1,'taxi').with(12,'').with(13,33);
  return {car,taxi,clients};
}

test('the lobby resolves a rush for one door, frees a disconnected seat and rejects a fourth passenger',async t=>{
  const {car,clients:[driver,a,b,c,last]}=await carParty(t,5);
  const asked=[car[0],-1,0];
  driver.ride(null,car);await a.rows(rows=>rows.some(r=>r[2]?.[0]===car[0]));
  // Everyone saw an empty seat in the same snapshot.
  const replies=[b,c].map(p=>wait(p.ws,m=>m.type==='seatChange'));
  // The first claim wins. Listen only on the other two connections.
  a.ride(asked);await driver.rows(rows=>rows.some(r=>r[0]===a.id && r[4]));
  b.ride(asked);c.ride(asked);
  const seats=(await Promise.all(replies)).map(m=>m.seat);
  assert.equal(new Set([asked,...seats].map(s=>s.join())).size,3);
  for(const p of [b,c])p.ride(asked);
  const frame=await driver.rows(rows=>rows.filter(r=>r[4]).length===3);
  assert.deepEqual(frame.motion.filter(r=>r[4]).map(r=>r[4][2]).sort(),[-.76,-.76,0]);
  const denied=wait(last.ws,m=>m.type==='seatChange');last.ride(asked);
  assert.deepEqual((await denied).seat,null);
  a.ws.close();await driver.rows(rows=>!rows.some(r=>r[0]===a.id));
  last.ride(asked);
  await driver.rows(rows=>rows.some(r=>r[0]===last.id && r[4]?.[2]===0));
  last.ride([car[0],1,0]); // Cannot claim the wheel as a passenger.
  await driver.rows(rows=>rows.some(r=>r[0]===last.id && r[4]?.[1]===-1));
});

test('a waiting cab has two guest seats and room left for the caller',async t=>{
  const {taxi,clients:[caller,a,b]}=await carParty(t,3);
  const behind=[taxi[0],1,-.76];
  caller.ride(null,null,taxi);
  await a.rows(rows=>rows.some(r=>r[6]));
  const correction=wait(a.ws,m=>m.type==='seatChange');a.ride(behind);
  assert.deepEqual((await correction).seat,[taxi[0],-1,-.76]);
  b.ride([taxi[0],-1,0]);caller.ride(behind,taxi);
  const frame=await a.rows(rows=>rows.every(r=>r[4]) && rows.some(r=>r[2]));
  assert.deepEqual(frame.motion.find(r=>r[0]===caller.id)[4],behind);
});

test('only a seated street cab guest can offer a stop and only the passengers see its name',async t=>{
  const {taxi,clients:[payer,guest,outside]}=await carParty(t,3);
  const key='trip-1',back=[taxi[0],1,-.76];
  const send=(phase,name)=>payer.send('motion',null,taxi,true,0,0,back,null,null,0,null,0,[key,phase,57,620,name]);
  send('choosing','');
  await guest.rows(rows=>rows.some(r=>r[10]?.[1]==='choosing'));
  const requests=[];
  payer.ws.on('message',b=>{const m=JSON.parse(b);if(m.type==='cabDestination')requests.push(m);});
  const ask=(p,name,id=key)=>p.send('cabDestination',id,[37,8,name]);
  ask(outside,'Wrong person');
  guest.ride([taxi[0],-1,-.76]);
  await payer.rows(rows=>rows.some(r=>r[4]));
  ask(guest,'Old cab','trip-0');ask(guest,'Bad\nstop');
  const pending=wait(payer.ws,m=>m.type==='cabDestination');
  ask(guest,'Spring Street');
  const result=await pending;
  assert.equal(result.key,key);assert.deepEqual(result.point,[37,8,'Spring Street']);
  ask(guest,'Repeat');
  send('traveling','Spring Street');
  const inside=await guest.rows(rows=>rows.some(r=>r[10]?.[1]==='traveling'));
  assert.equal(inside.motion.find(r=>r[0]===payer.id)[10][4],'Spring Street');
  const street=await outside.rows(rows=>rows.some(r=>r[10]?.[1]==='traveling'));
  assert.deepEqual(street.motion.find(r=>r[0]===payer.id)[10],[key,'traveling',57,0,'']);
  outside.ride([taxi[0],-1,0]);
  await payer.rows(rows=>rows.filter(r=>r[4]).length===2);
  ask(outside,'Change an active trip');
  await guest.rows(()=>true);assert.deepEqual(requests,[result]);
});

test('vendor clothes and accessories survive an account round trip without a character rebuild',async t=>{
  const {vendorWear}=await import('../dist/street-goods.js');
  const inbox=mailbox(),store=openAccounts(':memory:',inbox);
  t.after(()=>store.close());
  const {token}=await register(store,inbox,'street_visitor');
  const rpc=(method,data={})=>store.request(method,data,token);
  let player=await rpc('save',{revision:0,design:{v:2}});
  for(const item of vendorWear){
    await rpc('save',{revision:player.revision,design:{...player.design,...item.design},acceptPrice:0});
    player=await rpc('profile');
    for(const [key,value] of Object.entries(item.design))assert.equal(player.design[key],value,item.name);
    assert.equal(player.balance,0);
  }
});
