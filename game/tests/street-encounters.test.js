import test from 'node:test';
import assert from 'node:assert/strict';
import {createOnlineCity} from '../dist/online-city.js';
import {validScene} from '../dist/shared-scene.js';
import {Simulation} from '../dist/simulation.js';
import {createCrowd,dress,seeded} from '../dist/crowd.js';
import {StreetEncounters} from '../dist/street-encounters.js';
import {createPhoneChecks} from '../dist/street-phone.js';

function street({witness=false,carAt=null,draw=.53,dt=.025}={}){
  const lane={id:'avenue',name:'Avenue',width:10,oneway:false,kind:'residential',roadwayType:1,
    fromLevel:13,toLevel:13,points:[[0,-240],[0,240]]};
  const sim=new Simulation({bounds:{minX:-250,maxX:250,minZ:-250,maxZ:250},roads:[lane],buildings:[],
    spawn:{x:6.7,z:0,angle:0},missionPoints:[{x:0,z:140,name:'A'},{x:0,z:65,name:'B'}]});
  sim.cars=[];
  const patrol=carAt==null?null:sim._makeCar('patrol','police',{x:1.65,z:carAt},0);
  if(patrol){sim.cars.push(patrol);sim.police._rebind(patrol);patrol.parked=false;patrol._wait=3;}
  const crowd=createCrowd({life:{crowding:()=>0},random:seeded(8),sees:(a,b)=>sim._hasSight(a,b)});
  const run={points:[[5,-190],[5,190]],normals:[[-1,0]],lengths:[0,380],length:380,depth:3.4,id:'walk'};
  const frame={walks:[run],focus:sim.player,time:0,cars:sim.cars,player:sim.player,junctions:[],officers:sim.police.officers};
  crowd.update(0,frame);
  const walker=(z,way=1,x=6.7)=>{
    const p={x,z,y:0,s:190+z,way,lane:x-5,run,age:6,shove:[0,0],heading:way>0?0:Math.PI,
      state:'walk',walkSpeed:1.3,wait:0,sample:0,look:{...dress('casual',seeded(z)),height:1.74,pace:1.3}};
    crowd.people.push(p);return p;
  };
  const suspect=walker(10),owner=walker(13),observer=witness?walker(23,-1,7.7):null;
  sim.setWalkers([],crowd.people);
  const lines=[];
  const e=sim.police.encounters=new StreetEncounters(sim,crowd,{random:()=>draw,speak:(p,l)=>lines.push([p,l])});
  e.wait=0;
  const history=new Set();
  const tick=(seconds,until=()=>false)=>{
    for(let step=0;step<Math.ceil(seconds/dt);step++){
      sim.step({},dt);
      e.step(dt,0);
      crowd.update(dt,{...frame,time:sim.elapsed});
      history.add(e.active?.stage);
      if(until())return true;
    }
    return false;
  };
  return {sim,crowd,e,suspect,owner,observer,patrol,lines,history,tick};
}

test('every participant was already walking in view, and the handset changes hands once without giving the witness stars',()=>{
  const {sim,crowd,e,suspect,owner,tick,history}=street();
  assert.equal(e.begin(Math.PI),false);
  owner.busWait={};
  assert.equal(e.begin(0),false);
  owner.busWait=null;
  const check=createPhoneChecks(),seen=[];
  tick(19,()=>{
    if(e.active?.stage==='take' && e.active.elapsed>.08){
      const hands=[owner,suspect].map(p=>check(p,p.look,'idle',sim.elapsed,-1,false));
      assert.equal(hands.filter(h=>h && !h.empty).length,1);
      seen.push(hands.findIndex(h=>!h.empty));
      assert.equal(hands[0].rose,hands[1].rose);
    }
  });
  assert.deepEqual([...new Set(seen)],[0,1]);
  assert.ok(history.has('run'));
  assert.ok(Math.abs(suspect.z-owner.z)>20);
  assert.equal(e.active,null);
  assert.equal(sim.heat,0);
  assert.equal(sim.police.calls.length,0);
  assert.equal(crowd.count,2);
  assert.equal(sim.reputation.score,0);
  crowd.dispose();
});

test('a shout attracts a bystander, closing the distance recovers the phone and earns credit only on return',()=>{
  const {sim,crowd,e,owner,suspect,tick}=street({witness:true});
  assert.ok(tick(4,()=>e.active?.stage==='run'));
  assert.equal(e.prompt(Math.PI),null);
  assert.equal(e.prompt(0)?.touch,'SHOUT');
  assert.ok(e.intervene(0));
  assert.equal(e.prompt(0),null);
  assert.ok(e.active.call);
  assert.equal(sim.reputation.goodTurns,0);
  sim.player.z=suspect.z-1.68;
  sim.player.x=suspect.x;
  assert.equal(e.prompt(0)?.touch,'STOP');
  assert.ok(e.intervene(0));
  assert.ok(!e.intervene(0));
  assert.ok(tick(5,()=>e.active?.stage==='return'));
  assert.equal(sim.reputation.goodTurns,0);
  tick(1.6);
  assert.equal(sim.reputation.goodTurns,1);
  assert.equal(sim.reputation.last,'intervene');
  assert.ok(owner.streetRole.phone);
  tick(4);
  assert.ok(!e.active && !owner.streetRole && !suspect.streetRole);
  assert.equal(sim.heat,0);
  assert.equal(sim.police.officers.length,0);
  crowd.dispose();
});

test('a bystander physically calls for a patrol, and dropping the call before finishing prevents dispatch',()=>{
  for(const drop of [false,true]){
    const {sim,crowd,e,observer,tick}=street({witness:true,draw:.25});
    assert.ok(tick(6,()=>observer.calling?.active));
    assert.equal(e.active.witness,observer);
    assert.equal(e.active.patrol.report,null);
    if(drop){observer.state='down';observer.down=20;observer.out=true;}
    tick(6);
    assert.equal(!!e.active?.patrol.report,!drop);
    assert.ok(!sim.heat && !sim.police.calls.length);
    crowd.dispose();
  }
});

test('a nearby patrol sees the theft, stops, gets out, detains the suspect and uses a real rear door',()=>{
  const {sim,crowd,e,patrol,owner,suspect,tick,history}=street({carAt:6});
  const doors=[];
  const states=[];
  tick(32,()=>{
    if(e.active?.stage!==states.at(-1)?.[0] || states.at(-1)?.[1]+2<sim.elapsed)states.push([e.active?.stage,+sim.elapsed.toFixed(2),
      +suspect.x.toFixed(1),+suspect.z.toFixed(1),+patrol.x.toFixed(1),+patrol.z.toFixed(1),
      ...sim.police.officers.map(o=>[+o.x.toFixed(2),+o.z.toFixed(2)])]);
    if(patrol.doorRear)doors.push(patrol.doorOpen);
    assert.equal(sim.heat,0);
    assert.equal(sim.police.calls.length,0);
    assert.equal(sim.police.shotsFired,0);
    if(e.active?.stage==='cuff' && e.active.elapsed>.2)assert.ok(e.active.lead.cuffing);
  });
  assert.ok(history.has('cuff') && history.has('board'),JSON.stringify(states));
  assert.ok(doors.some(x=>x>.3) && !patrol.doorOpen);
  assert.ok(!crowd.people.includes(suspect) && crowd.people.includes(owner));
  assert.equal(sim.police.officers.length,0);
  assert.equal(sim.reputation.goodTurns,0);
  assert.equal(sim.cars.length,1);
  crowd.dispose();
});

test('a posted officer must have sight and is the one who steps off the post',()=>{
  const {sim,crowd,e,tick,suspect}=street({draw:.23});
  const officer={id:'beat',post:{unit:{activity:'foot'},x:8,y:0,z:11},x:8,y:0,z:11,heading:0,unit:'patrol'};
  sim.police.fieldOfficers.push(officer);
  const view=sim._hasSight.bind(sim);
  sim._hasSight=(a,b)=>a!==officer && view(a,b);
  assert.ok(tick(4,()=>e.active?.stage==='demand' && e.active.elapsed>.5));
  assert.equal(e.active.patrol.crew.length,0);
  assert.equal(e.active.patrol.report,null);
  sim._hasSight=view;
  assert.ok(tick(1,()=>e.active?.lead));
  assert.equal(e.active.lead.fieldActor,officer);
  assert.ok(!sim.police.fieldOfficers.includes(officer));
  assert.ok(Math.hypot(officer.x-suspect.x,officer.z-suspect.z)<3);
  assert.equal(sim.heat,0);
  sim.police.clear();
  assert.equal(e.active,null);
  assert.equal(suspect.streetRole,undefined);
  crowd.dispose();
});

test('normal police business, collision reactions and leaving the street release both walkers and the assigned patrol',()=>{
  for(const reason of ['heat','reaction','travel','replica']){
    const {sim,crowd,e,tick,suspect,owner,patrol}=street({carAt:6});
    assert.ok(tick(6,()=>e.active?.patrol.car));
    if(reason==='heat')sim.heat=2;
    if(reason==='reaction')suspect.reaction={clip:'stumble'};
    if(reason==='replica')sim.onlineReplica=true;
    e.step(.03,0,reason!=='travel');
    assert.equal(e.active,null);
    assert.ok(!suspect.streetRole && !owner.streetRole);
    assert.equal(e.responding(patrol),false);
    assert.equal(sim.heat,reason==='heat'?2:0);
    if(reason==='reaction')assert.equal(suspect.reaction.clip,'stumble');
    crowd.dispose();
  }
});

test('a second player sees the live handoff, can help, and only gets credit after the host sees a return',()=>{
  const {sim,crowd,e,tick,suspect}=street({witness:true});
  const friend=street();
  const env=()=>({policeScene:{captureEquipment:()=>[]}});
  const host=createOnlineCity(sim,crowd,{},()=>[],()=>{},env);
  const peer=createOnlineCity(friend.sim,friend.crowd,{},()=>[],()=>{},env);
  const send=()=>{
    const frame=JSON.parse(JSON.stringify(host.capture()));
    assert.equal(validScene(frame),true);
    peer.receive(frame);
    return frame;
  };
  assert.ok(tick(5,()=>e.active?.stage==='take' && e.active.elapsed>.22));
  const exchange=send();
  const hands=peer.actors.map(p=>p.streetRole?.phone).filter(Boolean);
  assert.equal(hands.length,2);
  assert.equal(hands.filter(h=>h.empty).length,1);
  assert.ok(hands.every(h=>h.grasp>0 && h.goal.length===3));
  const cue=exchange.actors.find(row=>row[19]?.length===14)[19];
  for(const [slot,value] of [[2,50],[3,4],[4,-1],[5,2],[9,'bad'],[12,42]]){
    const old=cue[slot];cue[slot]=value;assert.equal(validScene(exchange),false);cue[slot]=old;
  }
  assert.ok(tick(2,()=>e.active?.stage==='run'));
  send();
  const local=friend.sim.player;
  let contact;
  const id=37;
  friend.e.neighborhood=()=>({actors:peer.actors,id,send:event=>{contact=event;}});
  local.x=suspect.x;local.z=suspect.z-2;
  assert.equal(friend.e.prompt(0)?.touch,'STOP');
  assert.ok(friend.e.intervene(0));
  assert.equal(friend.sim.reputation.goodTurns,0);
  for(const source of [{x:340,y:0,z:0,id},{x:local.x,y:11,z:local.z,id},{...local,id:null}]){
    host.contact(contact,source);assert.equal(e.active.helped,undefined);
  }
  host.contact(contact,{x:local.x,y:local.y,z:local.z,id});
  assert.equal(e.active.helped,true);
  assert.ok(tick(6,()=>e.active?.stage==='thanks'));
  for(let i=0;i<4;i++){send();friend.e.step(.05,0);}
  assert.equal(friend.sim.reputation.goodTurns,1);
  assert.equal(sim.reputation.goodTurns,0);
  assert.ok(!sim.heat && !friend.sim.heat);
  tick(4);
  send();
  assert.ok(peer.actors.every(p=>!p.streetRole && !p.replicaCall));
  friend.crowd.dispose();crowd.dispose();
});
