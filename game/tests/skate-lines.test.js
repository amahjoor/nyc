import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from '../dist/vendor/three.module.min.js';
import {recoverBoard} from '../dist/skate-physics.js';
import { Simulation } from '../dist/simulation.js';
import { createSkateParks } from '../dist/skate-parks.js';
import { SKATE_SITES, sitePoint, addSkatePlaces, skateArrival } from '../dist/skate-sites.js';
import { createPlaceIndex } from '../dist/local-search.js';
import { createPlaceLayer } from '../dist/map-places.js';
import { StreetObjects } from '../dist/street-objects.js';

function street(city={}){
  const sim=new Simulation({bounds:{minX:-30000,maxX:30000,minZ:-30000,maxZ:30000},
    spawn:{x:0,z:0,angle:0},roads:[],buildings:[],...city});
  sim.cars=[];
  return sim;
}
function advance(sim,seconds,input={},fps=60){
  for(let i=0;i<Math.ceil(seconds*fps);i++)sim.step(input,1/fps);
}

test('a flip lands directly in a pressure-controlled manual and can pop again',()=>{
  for(const fps of [30,120])for(const pressure of [-.8,.35]){
    const sim=street(),p=sim.player;
    sim.toggleSkateboard();p.speed=5;
    sim.step({skateTrick:'kickflip',charge:1},1/fps);
    for(let frame=0;!p.grounded && frame<fps*2;frame++){
      assert.equal(p.board.manual,0);
      sim.step({manual:pressure},1/fps);
    }
    assert.ok(p.grounded);assert.match(p.board.last,/Kickflip/);
    assert.equal(p.board.manual,pressure);
    advance(sim,.4,{manual:pressure},fps);
    assert.ok(Math.abs(p.board.pop+.15*pressure)<.001);
    sim.step({skateTrick:'nollie',charge:.8,manual:pressure},1/fps);
    assert.equal(p.board.trick,'nollie');assert.equal(p.board.manual,0);
    assert.equal(p.grounded,false);
  }
});

test('walking and skating both stop at a pedestrian and a posted officer, even at 10 FPS',()=>{
  for(const skating of [false,true])for(const posted of [false,true]){
    const sim=street(),p=sim.player,actor={x:0,y:0,z:1.25,heading:0,look:{height:1.76}};
    if(posted)sim.police.fieldOfficers.push(actor);else sim.setWalkers([], [actor]);
    if(skating){sim.toggleSkateboard();p.speed=2;}
    advance(sim,.6,skating?{}:{moveZ:1},10);
    const body=posted ? sim.police.officers[0] : actor;
    assert.ok(p.z>0 && body.z-p.z>=.64);
    assert.ok(body?.reaction || body?.playerBumpUntil>0);
    assert.equal(p.mode,skating?'skate':'walk');
  }
});

test('a hard board impact knocks both actors down once and a person on another floor is clear',()=>{
  for(const fps of [10,60,120]){
    const sim=street(),p=sim.player,person={x:0,y:0,z:2},upstairs={x:0,y:4,z:.85};
    let bumps=0;
    sim.onPedestrianBump=()=>bumps++;sim.setWalkers([],[upstairs,person]);sim.toggleSkateboard();p.speed=8;
    advance(sim,.28,{},fps);
    assert.ok(p.reaction?.fall && person.reaction?.fall);
    assert.ok(person.reaction.vz>0);assert.equal(p.mode,'walk');
    assert.equal(upstairs.reaction,undefined);assert.equal(bumps,1);
  }
});

test('a displaced diner uses the same street handoff as a vehicle impact',()=>{
  const sim=street(),diner={x:0,y:0,z:1.3,sitting:true};
  sim.bystanders=[diner];sim.peopleReact=true;sim.toggleSkateboard();sim.player.speed=7;
  advance(sim,.2);
  assert.equal(sim.player.mode,'walk');
  const hits=sim.moveEvents.filter(e=>e.kind==='bystanderHit');
  assert.equal(hits.length,1);assert.equal(hits[0].actor,diner);
  assert.ok(hits[0].vz>0 && diner.absentUntil>sim.elapsed);
});

test('a board pushes a loose garbage bag, takes a harder hit from a metal bin, and stops at a fixed post',()=>{
  for(const kind of ['bag','basket','lamp']){
    const sim=street(),p=sim.player;
    const body={kind,id:kind,x:0,z:1.2,y:0,height:.8,radius:.21,fixed:kind==='lamp'};
    sim.streetObjects.replace('props',[body]);sim.toggleSkateboard();p.speed=9;
    advance(sim,.2);
    if(kind==='bag'){
      assert.equal(p.mode,'skate');assert.ok(p.speed<8 && body.pose.dz>0);
    }else{assert.ok(p.reaction?.fall);assert.equal(p.mode,'walk');}
    if(kind==='basket')assert.ok(body.pose?.vz>0);
    if(kind==='lamp')assert.equal(body.pose,undefined);
  }
});

test('a held grind still checks the people in its path',()=>{
  const sim=street(),p=sim.player;
  sim.setWalkers([], [{x:0,y:0,z:1.1}]);
  sim.streetObjects.replace('track',[{kind:'rail',id:'rail',x:0,z:0,tx:0,tz:1,half:8,y:0,height:.7,radius:.03}]);
  sim.toggleSkateboard();Object.assign(p,{speed:6,velocityZ:6,grounded:false,y:.7});
  p.board.grind={x:0,y:.7,z:0,angle:0};
  advance(sim,.22);
  assert.ok(p.reaction?.fall);assert.equal(p.mode,'walk');
});

test('a quarter turn catches a boardslide and a steered pop-out lands rolling in either direction',()=>{
  for(const fps of [30,60,120])for(const direction of [-1,1]){
    const sim=street(),p=sim.player;
    sim.streetObjects.replace('track',[{kind:'rail',id:'flatbar',x:0,z:0,tx:0,tz:1,half:4,y:0,height:.6,radius:.03}]);
    sim.toggleSkateboard();
    Object.assign(p,{x:.05,z:-6*direction,angle:direction===1 ? 0 : Math.PI,speed:6});
    sim.step({skateTrick:'ollie',charge:1},1/fps);
    advance(sim,.29,{turn:direction},fps);
    advance(sim,.65,{},fps);
    assert.equal(p.board?.grind?.label,'Boardslide');
    assert.ok(Math.abs(p.board.spin+direction*Math.PI/2)<.001);
    assert.ok(p.velocityZ*direction>4 && Math.abs(p.velocityX)<.001);
    sim.step({skateTrick:'ollie',charge:1},1/fps);
    advance(sim,.29,{turn:-direction},fps);
    advance(sim,1,{},fps);
    assert.equal(p.mode,'skate');assert.ok(p.grounded && !p.board.grind);
    assert.equal(p.board.switch,false);assert.ok(p.velocityZ*direction>3);
  }
});

test('crossing a rail sideways to its length cannot redirect travel into a grind',()=>{
  const sim=street(),p=sim.player;
  sim.streetObjects.replace('track',[{kind:'rail',id:'flatbar',x:0,z:0,tx:0,tz:1,half:3,y:0,height:.6,radius:.03}]);
  sim.toggleSkateboard();
  Object.assign(p,{x:-.08,z:0,angle:Math.PI/2,speed:4,grounded:false,y:.67,vy:-1});
  p.board.spin=-Math.PI/2;
  sim.step({},1/60);
  assert.ok(!p.board.grind);assert.ok(p.velocityX>3.9);
});

test('the same sloped handrail gains speed downhill and loses speed uphill',()=>{
  for(const direction of [-1,1]){
    const sim=street(),p=sim.player;
    sim.streetObjects.replace('track',[{kind:'rail',id:'handrail',x:0,z:0,tx:0,tz:1,half:3,y:0,height:1.3,slope:.30,radius:.03}]);
    sim.toggleSkateboard();
    Object.assign(p,{y:1.35,vy:-1,grounded:false,speed:3,angle:direction===1 ? 0 : Math.PI});
    advance(sim,.4);
    assert.equal(p.board.grind?.id,'handrail');
    assert.ok(direction===1 ? p.speed<2 : p.speed>3.4);
    assert.ok(Math.abs(p.y-1.3-p.z*.3)<.001);
  }
});

test('session retry restores the run-up after a bail and rejects an occupied marker',()=>{
  const sim=street(),p=sim.player;sim.toggleSkateboard();
  Object.assign(p,{angle:.7,speed:3});p.board.switch=true;
  assert.equal(sim.skateSession(false),true);
  sim.step({skateTrick:'kickflip',charge:1},.1);assert.equal(sim.skateSession(false),false);
  sim.pushPlayer(3,2,{fall:true});p.x=5;
  const person={x:0,y:0,z:0};
  sim.nearbyPeople=()=>[person];assert.equal(sim.skateSession(true),false);assert.equal(p.x,5);
  sim.nearbyPeople=()=>[];assert.equal(sim.skateSession(true),true);
  assert.deepEqual([p.mode,p.x,p.z,p.angle,p.speed,p.board.switch,p.reaction],['skate',0,0,.7,3,true,null]);
  sim.travelTo({x:10,z:10});assert.equal(sim.skateSession(true),false);
});

test('boarding transit prevents mounting or returning to a skate marker',()=>{
  for(const ride of ['busPassenger','subway']){
    const sim=street();
    sim.toggleSkateboard();
    assert.equal(sim.skateSession(false),true);
    sim.toggleSkateboard();
    sim[ride]={};
    assert.equal(sim.toggleSkateboard(),false);
    assert.equal(sim.skateSession(true),false);
    assert.equal(sim.player.mode,'walk');
  }
});

test('both mapped run-ups, riding surfaces and grind rails share the same world coordinates',()=>{
  const data={places:[],kinds:[]};addSkatePlaces(data);
  const search=createPlaceIndex(data),map=createPlaceLayer(data);
  assert.equal(search.search('skate parks').length,2);
  const scene=new Scene(),physics=new StreetObjects();
  let base=7;
  const parks=createSkateParks({scene,physics,heightAt:()=>base});
  for(const site of SKATE_SITES){
    const [x,z]=sitePoint(site,site.start),focus={x,z};
    assert.equal(map.nearest(focus,1,['skateparks']).name,site.name);
    assert.ok(skateArrival(focus).exact);
    parks.update(focus,true,0);
    assert.ok(scene.getObjectByName(site.name));
    const runUpHeight=parks.surfaceAt(x,z).elevation-base;
    assert.ok(runUpHeight>.074 && runUpHeight<.088);
    const bank=site.features.find(f=>f.kind==='bank');
    const [bx,bz]=sitePoint(site,bank.a.map((v,i)=>(v+bank.b[i])/2));
    const floor=parks.surfaceAt(bx,bz);
    assert.ok(floor.normal.y<1 && floor.normal.y>0);
    assert.ok(Math.abs(floor.elevation-base-.075-bank.height/2)<.01);
    const rail=site.features.find(f=>f.kind==='rail');
    const [ax,az]=sitePoint(site,rail.a),[ex,ez]=sitePoint(site,rail.b);
    const rx=(ax+ex)/2,rz=(az+ez)/2,angle=Math.atan2(ex-ax,ez-az);
    const top=base+.075+(rail.low+rail.high)/2;
    assert.ok(physics.skateRail(rx,top,rz,angle));
    assert.equal(physics.skateRail(rx,top,rz,angle+Math.PI/2),null);
    const sim=street({sampleSurface:(x,z)=>parks.surfaceAt(x,z)});
    sim.streetObjects=physics;sim.toggleSkateboard();
    Object.assign(sim.player,{x:rx,z:rz,y:top+.07,angle,speed:3,grounded:false,vy:-1});
    sim.player.board.spin=Math.PI/2;
    sim.step({},1/60);
    assert.equal(sim.player.board.grind?.label,'Boardslide',site.name);
    base+=2;parks.update(focus,true,1);
    assert.equal(physics.skateRail(rx,top,rz,angle),null);
    assert.ok(physics.skateRail(rx,top+2,rz,angle));
  }
  parks.dispose();assert.equal(scene.children.length,0);assert.equal(physics.groups.size,0);
});

test('working animals have ground-level contact at their rendered position',async()=>{
  const {animalBody,animalGeometry}=await import('../dist/police-equipment.js');
  const {Group,Mesh}=await import('../dist/vendor/three.module.min.js');
  const {readFileSync}=await import('node:fs');
  for(const animal of ['dog','horse']){
    const model=new Group();model.position.set(4,.2,1);model.rotation.y=Math.PI/2;
    const data=JSON.parse(readFileSync(new URL('../dist/assets/police/'+animal+'.json',import.meta.url)));
    model.userData.animal=new Mesh(animalGeometry(data));
    const body=animalBody(model,{id:'post'});
    const sim=street(),p=sim.player;
    sim.streetObjects.replace('animal',[body]);sim.toggleSkateboard();
    Object.assign(p,{x:body.x,z:body.z-1.6,speed:7,y:body.y});
    advance(sim,.3);
    assert.equal(p.mode,'walk');assert.ok(p.reaction?.fall);
    model.visible=false;assert.equal(animalBody(model,{id:'post'}),null);
  }
});

test('coasting up a bank rolls back fakie while the nose keeps pointing uphill',()=>{
  const sim=street({sampleSurface:(x,z)=>({elevation:z*.35,normal:{x:0,y:1,z:-.35}})});
  sim.toggleSkateboard();sim.player.speed=1.1;
  advance(sim,1);
  assert.ok(sim.player.board.switch && sim.player.velocityZ<0 && sim.player.speed>1);
  assert.ok(Math.cos(sim.player.angle+Math.PI)>.99);
});

test('mapped kerbs grind in either direction and release at the end',async()=>{
  const {indexKerbs,grindCurb}=await import('../dist/street-props.js');
  const kerbs=indexKerbs([{points:[[0,0],[0,5]],normals:[[1,0]]}]);
  const snap=(z,y,angle,streets={surfaceAt:x=>x>0?'road':'sidewalk'})=>
    grindCurb(kerbs,streets,()=>.16,.08,y,z,angle);
  assert.equal(snap(2,.18,0).angle,0);
  assert.equal(snap(2,.18,Math.PI).angle,Math.PI);
  assert.equal(snap(5.01,.18,0),null);
  assert.equal(snap(2,.18,Math.PI/2),null);
  assert.equal(snap(2,2,0),null);
  assert.equal(snap(2,.18,0,{surfaceAt:()=>'sidewalk'}),null);
});

test('a sustained descent carries the deck beyond pushing pace with both feet aboard',()=>{
  function hill(grade,hz){
    const sim=street({sampleSurface:(x,z)=>({elevation:z*grade,normal:{x:0,y:1,z:-grade}})});
    sim.toggleSkateboard();
    const p=sim.player;
    let strokes=0;
    for(let i=0;i<hz*12;i++){
      sim.step({forward:1},1/hz);
      assert.ok(p.grounded);
      if(p.board.pushing)strokes++;
    }
    return {sim,p,strokes:strokes/hz};
  }
  for(const hz of [10,60,120]){
    const flat=hill(0,hz),up=hill(.08,hz),down=hill(-.08,hz),steep=hill(-.14,hz);
    assert.ok(down.p.speed>10 && down.p.z>flat.p.z+10);
    assert.ok(down.strokes<flat.strokes*.6 && down.strokes<up.strokes*.35);
    assert.ok(steep.p.speed>13 && steep.p.speed<17 && steep.p.board.crouch>.8);
    assert.equal(steep.p.board.pushing,false);
    const initial=steep.p.speed;
    advance(steep.sim,.4,{},hz);
    assert.ok(steep.p.speed>initial,'gravity alone adds momentum');
    advance(steep.sim,.3,{forward:1,pushFoot:-1},hz);
    assert.ok(steep.p.speed>initial && !steep.p.board.pushing,'a tap never clamps a fast descent');
    advance(steep.sim,3,{forward:-1},hz);
    assert.equal(steep.p.speed,0);
  }
});

test('rider and board separate, bounce, settle and reunite only on remount',()=>{
  for(const speed of [3.2,9,14])for(const fps of [10,120]){
    const sim=street(),p=sim.player;
    sim.toggleSkateboard();
    p.speed=speed;
    sim.pushPlayer(0,speed*.65,{fall:true,lift:.6,rest:.42});
    assert.equal(Boolean(p.reaction.roll),speed>6);
    assert.ok(p.reaction.fall && !p.board && p.mode==='walk');
    const b=sim.looseBoard;
    assert.ok(b && b.vy>.45 && b.vz>p.reaction.vz);
    let peak=b.y;
    for(let i=0;i<fps*5;i++){
      sim.step({},1/fps);
      assert.ok(b.y>.03 && b.y<1.5);
      peak=Math.max(peak,b.y);
    }
    assert.ok(peak>.14);
    if(speed>6)assert.ok(b.taps>0);
    assert.ok(b.settled && !p.reaction && Math.abs(b.x-p.x)>.6 && b.z-p.z>1);
    const at=[b.x,b.y,b.z,b.roll];
    advance(sim,.1);
    assert.deepEqual([b.x,b.y,b.z,b.roll],at);
    assert.ok(sim.toggleSkateboard());
    assert.ok(p.board && !sim.looseBoard);
  }
});

test('a loose deck can rebound off the post that threw its rider',()=>{
  const sim=street(),p=sim.player;
  sim.streetObjects.replace('lamp',[{id:'post',x:0,z:1.7,y:0,radius:.22,height:6}]);
  sim.toggleSkateboard();p.speed=10;
  advance(sim,.25);
  const deck=sim.looseBoard;
  assert.ok(deck && deck.taps>0 && deck.vz<0);
  advance(sim,5);
  assert.ok(deck.settled && deck.z<p.z && !p.reaction);
  sim.travelTo({x:50,z:12});assert.ok(!sim.looseBoard);
});

function loose(sim,overrides={}){
  sim.looseBoard={settled:true,x:.2,y:.096,z:2.62,pitch:0,angle:1.1,roll:0,...overrides};
  return sim.looseBoard;
}

test('a walk or sprint over either rail picks up a settled skateboard without remounting',()=>{
  for(const fps of [10,30,120])for(const run of [false,true])for(const side of [-1,1]){
    const sim=street(),p=sim.player,b=loose(sim,{x:.33*side,roll:run?Math.PI:0});
    advance(sim,.8);
    assert.equal(b.pickup,undefined);
    advance(sim,3.2,{moveZ:1,run},fps);
    assert.ok(b.pickup?.held);
    assert.equal(sim.looseBoard,null);
    assert.ok(p.z>4 && p.speed>1 && !p.board && p.mode==='walk');
    assert.ok(sim.toggleSkateboard() && p.board);
  }
});

test('recovery waits until the rider is ready and the deck is clear on the same floor',()=>{
  const sim=street(),p=sim.player,b=loose(sim,{x:0,z:.69});
  for(const field of ['busy','armed','carry','standing','move','reaction','guard','water']){
    const target=field==='busy'?b:p;
    target[field]=true;
    recoverBoard(sim,.1);
    assert.ok(!b.pickup,field);
    target[field]=null;
  }
  p.grounded=false;recoverBoard(sim,.1);assert.ok(!b.pickup);p.grounded=true;
  b.y=2.3;advance(sim,.8);assert.ok(!b.pickup);
  b.y=-.42;advance(sim,.8);assert.ok(!b.pickup);
  b.y=.096;
  sim.streetObjects.replace('fixture',[{id:'post',x:0,y:0,z:.51,height:2,radius:.091}]);
  advance(sim,.65);
  assert.ok(!b.pickup);
  sim.streetObjects.replace('fixture',[]);
  advance(sim,.2);assert.ok(b.pickup && !b.pickup.held);
  p.armed=true;advance(sim,.2);assert.ok(!b.pickup);
  p.armed=false;advance(sim,.53);assert.ok(b.pickup.held);
  p.armed=true;advance(sim,.1);assert.equal(sim.looseBoard,null);
});
