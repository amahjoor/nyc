import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation } from '../dist/simulation.js';

function street(city={}){
  const sim=new Simulation({bounds:{minX:-30000,maxX:30000,minZ:-30000,maxZ:30000},
    spawn:{x:0,z:0,angle:0},roads:[],buildings:[],...city});
  sim.cars=[];
  return sim;
}
function advance(sim,seconds,input={},fps=60){
  for(let i=0;i<Math.ceil(seconds*fps);i++)sim.step(input,1/fps);
}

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
