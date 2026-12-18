import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {createSubway} from '../dist/subway.js';
import {Simulation} from '../dist/simulation.js';
import {figureOf} from '../dist/crowd.js';
import {platformAt,worldPoint} from '../dist/subway-space.js';
import {platformAct,carAct,stepAct,nearbyLine,offer,tip} from '../dist/subway-acts.js';
import {subwayScore} from '../dist/subway-score.js';
import {fitSubwayAct,cascade} from '../dist/subway-motion.js';
import {fitSubwayTip,tipAt,tipDuration} from '../dist/subway-tip.js';
import {handProbe} from './hand-probe.js';

const network=createSubway(JSON.parse(readFileSync(new URL('../dist/transit.json',import.meta.url))));
const noon=43200;
const stop=id=>network.table.stationAt(id);

test('performances rotate by shift and are occasional outside the hubs',()=>{
  const count=at=>network.stations.filter(s=>platformAct(s,at)?.act.score).length;
  const day=count(noon);
  assert.ok(day>29 && day<97);
  assert.ok(count(3*3600)<day*.45);
  const here=stop('D17'),a=platformAct(here,noon);
  assert.equal(a.act.kind,'pails');
  assert.equal(platformAct(stop('G14'),noon).act.kind,'pan');
  assert.equal(figureOf(a.look),figureOf(platformAct(here,noon+455).look));
  const cast=Array.from({length:24},(_,i)=>platformAct(here,i*1800+9*3600)?.act.kind);
  assert.ok(cast.includes('pan') && cast.includes('pails') && cast.includes(undefined));
  const trains=network.table.departures(here,noon);
  const guests=trains.map(s=>carAct(s)?.act.kind);
  assert.ok(guests.includes('change') && guests.includes('juggle') && guests.filter(Boolean).length<trains.length*.5);
});

test('a musician keeps their spot and outfit, leaves the aisle open and accepts one cash tip',()=>{
  const station=stop('D17');
  const entrance={station,stop:'D17',x:station.x,y:9,z:station.z,open:false,kind:0,angle:.52};
  const sim=new Simulation({spawn:{...entrance},roads:[],buildings:[],
    bounds:{minX:-40000,maxX:40000,minZ:-40000,maxZ:40000},sampleSurface:()=>({elevation:9})});
  sim.cars=[];sim.cash=10;
  const f=platformAt(network.table.platforms.D17,entrance,9);
  const group={position:f,rotation:{y:f.angle},visible:true};
  const requests=[],payments=[],dialogue=[];
  const view={update(){},station:group,train:{...group,visible:false},acts:actor=>requests.push(actor)};
  const prompt={};
  const visit=sim.subway=network.visit(entrance,noon,{sim,$:()=>prompt,interaction:{},view,
    pay:label=>payments.push(label),reply:(actor,line)=>dialogue.push(line),
    turnCamera(){},chime(){},resolveExit:()=>entrance});
  const j=visit.journey;
  j.enterPaidArea();j.remaining=56;
  const expected=platformAct(station,noon);
  j.x=.37;j.z=expected.localZ;
  Object.assign(sim.player,worldPoint(f,j.x,0,j.z),{angle:f.angle+Math.PI/2,grounded:true});
  sim.step({},1/60);
  const ready=id=>id===figureOf(expected.look);
  visit.draw({ready:()=>false});
  assert.equal(requests.at(-1),null);
  assert.equal(visit.musician,null);
  visit.draw({ready});
  const actor=visit.musician;
  assert.equal(actor,requests.at(-1));
  assert.ok(actor?.act.score && actor.look.variant);
  assert.equal(j.platformClear(1.59,j.z),false,'solid case');
  assert.equal(j.platformClear(.29,j.z),true,'unobstructed aisle');
  assert.match(prompt.textContent,/Tip \$1 cash/);
  sim.player.angle-=Math.PI;
  assert.notEqual(visit.seatAction(),'TIP $1');
  sim.player.angle+=Math.PI;
  assert.equal(visit.seatAction(),'TIP $1');
  sim.cash=.83;
  visit.interact();
  assert.equal(sim.cash,.83);
  assert.equal(payments.length,0);
  sim.cash=10;
  visit.interact();
  assert.equal(sim.cash,9);
  assert.deepEqual(payments,['Subway tip']);
  assert.ok(j.gift && j.gift.actor===actor);
  assert.equal(dialogue[0],actor.act.thanks);
  tip(actor,sim);
  assert.equal(sim.cash,9);
  const time=actor.act.time;
  j.waitForTrain();sim.step({},.1);visit.draw({ready});
  assert.equal(visit.musician,actor);
  assert.ok(actor.act.time>time && actor.act.time<time+.2);
  assert.notEqual(visit.seatAction(),'TIP $1');
});

test('the act on board speaks once, clears the opening and packs up before the doors open',()=>{
  const rows=network.table.departures(stop('D17'),noon);
  const actors=rows.map(carAct).filter(Boolean);
  for(const kind of ['change','juggle']){
    const guest=actors.find(a=>a.act.kind===kind);
    const j={inside:true,aboard:true,x:-5.09,z:12,phase:'dwell',duration:10,remaining:6};
    const sim={player:{grounded:true},cash:1};
    assert.equal(offer(guest,{...j,aboard:false},sim,-Math.PI/2),null);
    assert.ok(guest.localX<j.x-.87);
    Object.assign(j,{phase:'running',remaining:7});
    for(let i=0;i<60;i++)stepAct(guest,j,1/60);
    assert.ok(nearbyLine(guest,j));
    assert.equal(nearbyLine(guest,j),undefined);
    assert.ok(offer(guest,j,sim,-Math.PI/2));
    if(kind==='juggle'){
      assert.ok(guest.act.juggling>.99);
      const {balls}=cascade(guest.act);
      assert.equal(balls.length,3);
      assert.ok(balls.some(p=>p[1]>1.67));
      j.remaining=1.18;
      for(let i=0;i<67;i++)stepAct(guest,j,1/60);
      assert.equal(guest.act.juggling,0);
    }else{
      tip(guest,sim);
      assert.equal(sim.cash,0);
      assert.equal(offer(guest,j,sim,-Math.PI/2),null);
    }
  }
});

test('a released tip follows its target even as the train turns and the giver steps away',()=>{
  const sample=handProbe('idle',null)(7019);
  const guests=network.table.departures(stop('D17'),noon).map(carAct).filter(Boolean);
  for(const actor of [platformAct(stop('D17'),noon),...guests]){
    const j={x:actor.localX+(actor.aboard?1:-1.7),z:actor.localZ,gift:{actor,t:0,angle:.49}};
    const p={angle:.49+actor.localHeading+Math.PI};
    let placed=null;
    const items={add(id,v,yaw,q){
      assert.equal(id,'cash');
      placed=new Vector3(.044,0,-.017).applyQuaternion(q).add(v);
    }};
    const run=t=>{
      j.gift.t=t;placed=null;
      sample(t,new Matrix4(),(rig,pose)=>fitSubwayTip(rig,pose,j,p,items),()=>{});
    };
    run(.39);
    assert.ok(placed?.y>.87 && placed.z>.17);
    run(.466);
    assert.ok(j.gift.from);
    j.gift.angle+=.71;p.angle+=1.12;j.z+=.33;
    const end=tipDuration(actor.act.kind);
    run(end-.000001);
    const [x,y,z]=tipAt(actor.act),a=actor.localHeading;
    const target=new Vector3(actor.localX-j.x+x*Math.cos(a)+z*Math.sin(a),y,actor.localZ-j.z-x*Math.sin(a)+z*Math.cos(a));
    target.applyAxisAngle(new Vector3(0,1,0),j.gift.angle-p.angle);
    assert.ok(placed.distanceTo(target)<.0001);
    run(end);
    assert.equal(placed,null);
  }
});

test('players with different proportions reach the mallets, catches and cup',()=>{
  const build=handProbe('idle',null);
  for(const [id,size] of [[83003,1.04],[7019,.95],[22072,1.02]]){
    const sample=build(id),matrix=new Matrix4().makeScale(size,size,size);
    for(const kind of ['pan','pails','juggle','change']){
      const score=kind==='pan'||kind==='pails'?subwayScore(kind):null;
      const act={kind,score,juggling:1,ack:0};
      for(let i=0;i<15;i++){
        act.time=act.elapsed=score?score.notes[3*i].at:i*.068;
        sample(act.time,matrix,(rig,pose)=>{
          for(const grip of fitSubwayAct(rig,pose,act,matrix)){
            assert.ok(grip.actual.distanceTo(grip.goal)*size<.009,kind+' '+id+' at '+act.time);
          }
        },()=>{});
      }
    }
  }
});
