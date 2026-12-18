import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Simulation} from '../dist/simulation.js';
import {createSubway,createSubwayEntrances} from '../dist/subway.js';
import {DOOR,OCULUS,HALL_GATES} from '../dist/oculus-plan.js';
import {JOIN,localPoint} from '../dist/subway-space.js';
import {SUBWAY_LAYER} from '../dist/subway-light.js';

const data=JSON.parse(readFileSync(new URL('../dist/transit.json',import.meta.url)));
const heightAt=x=>6.8+.024*(x-OCULUS.x);
const subway=createSubway(data);
const bounds={minX:-60000,maxX:60000,minZ:-60000,maxZ:60000};
function hub(t){
  const stairs=createSubwayEntrances({heightAt});
  t.after(()=>stairs.dispose());
  stairs.update(subway,OCULUS);
  return stairs;
}

function visit(stairs,side){
  const door=stairs.portals.find(e=>e.oculus===side);
  const sim=new Simulation({roads:[],buildings:[],bounds,spawn:door,sampleSurface:x=>({elevation:heightAt(x)})});
  sim.cars=[];
  const view={root:{visible:true}},ui={};
  const interaction={open:false,openList(title,rows,pick){
    this.open=true;this.rows=rows;
    this.choose=row=>{this.open=false;pick(row);};
  }};
  const v=sim.subway=subway.visit(door,43200,{sim,$:id=>ui[id]??={},interaction,turnCamera(){},
    view,heightAt,chime(){},stairSurface:()=>null,exit(){v.dispose();sim.subway=null;}});
  const tick=(n=1,controls={})=>{
    for(let i=0;i<n && sim.subway;i++){
      const {x,y,z}=sim.player;
      sim._walk({moveX:0,moveZ:0,...controls},1/60);
      const moved=Math.hypot(sim.player.x-x,sim.player.z-z);
      assert.ok(moved<.24 && Math.abs(sim.player.y-y)<.23,JSON.stringify({x,y,z,moved,to:sim.player.y,hall:v.hall}));
    }
  };
  return {v,ui,sim,interaction,tick,view};
}

test('two moving street doors share one visit, one preloaded hall, no fares and no regular stairwell',t=>{
  const stairs=hub(t);
  const doors=stairs.portals.filter(e=>e.oculus);
  assert.equal(doors.length,2);
  assert.equal(stairs.approach(doors[0],true)?.oculus,undefined);
  const inside=stairs.prepareHub(doors[0],subway.table);
  assert.equal(inside.visible,false);
  assert.equal(stairs.prepareHub(doors[1],subway.table),undefined);
  assert.ok(inside.children.length<=6);
  for(const piece of inside.children){
    assert.ok(piece.layers.isEnabled(SUBWAY_LAYER));
    assert.ok(piece.geometry.attributes.position.array.every(Number.isFinite));
  }
  for(const side of [-1,1]){
    const {sim,v,interaction,ui,tick,view}=visit(stairs,side);
    assert.equal(v.section,'oculus');assert.ok(v.enclosed);
    assert.equal(view.root.visible,false);assert.equal(inside.visible,true);
    v.draw();assert.match(ui['subway-location'].textContent,/Oculus/);
    v.interact();interaction.choose(interaction.rows.find(row=>row.goal.street && row.goal.side===-side));
    assert.equal(v.seatAction(),'STOP');tick(25);
    tick(1,{moveX:1});assert.equal(v.guiding,false);
    v.interact();interaction.choose(interaction.rows.find(row=>row.goal.street && row.goal.side===-side));
    tick(7900);assert.equal(Boolean(sim.subway),false);
    assert.equal(stairs.oculus.active,false);
    assert.equal(inside.visible,false);
    const q=localPoint(stairs.oculus.plan,sim.player);
    assert.ok(-side*q.x>DOOR && Math.abs(q.z)<.5);
    assert.equal(sim.heat,0);
  }
  stairs.update(subway,{x:2000,z:50});
  assert.equal(inside.parent,null);
});

test('walk to the right passage from either street, turn back and let G lead through the hall',t=>{
  const stairs=hub(t);
  for(const side of [1,-1])for(const gate of HALL_GATES){
    if(!subway.table.platforms[gate.stop])continue;
    const {v,sim,tick,interaction,view}=visit(stairs,side);
    v.interact();
    interaction.choose(interaction.rows.find(row=>row.goal===gate));
    for(let k=0;k<8000 && v.hall;k++)tick();
    assert.equal(v.section,'passage',JSON.stringify({from:side,to:gate.stop,here:v.hall}));
    assert.equal(v.journey.stop,gate.stop);
    assert.equal(v.journey.inside,false);assert.equal(view.root.visible,true);
    assert.equal(stairs.oculus.active,false);
    const angle=OCULUS.angle+gate.side*Math.PI/2;
    tick(40,{moveX:Math.sin(angle),moveZ:Math.cos(angle)});
    assert.ok(v.journey.z>JOIN);
    v.walkOut();tick(6000);
    assert.ok(!sim.subway,JSON.stringify({from:side,to:gate.stop,here:v.hall}));
    assert.equal(stairs.oculus.active,false);
    const q=localPoint(stairs.oculus.plan,sim.player);
    assert.ok(gate.side*q.x>DOOR);
  }
});

test('commuters move around the player and their contact shadows wait for the character mesh',t=>{
  const stairs=hub(t),{sim,v,tick}=visit(stairs,-1);
  const cast=v.actors;
  assert.ok(cast.length>=30 && cast.length<=60);
  const before=cast.map(a=>({...a}));
  v.draw({ready:()=>false});
  const floor=stairs.group.getObjectByName('Subway floor contacts');
  assert.equal(floor.count,2);
  v.draw({ready:()=>true});
  assert.equal(floor.count,cast.length*2+2);
  tick(300);
  let moved=0;
  for(const [i,a] of cast.entries()){
    assert.ok(Number.isFinite(a.x+a.y+a.z+a.heading+a.phase));
    const d=Math.hypot(a.x-before[i].x,a.z-before[i].z);
    if(d>.03)moved++;
    assert.ok(d<11 || Math.abs(a.localX)>43);
  }
  assert.ok(moved>=cast.length*.6);
  assert.ok(cast.some(a=>!a.stride));
  assert.equal(sim.subway,v);
});

test('following a line sign reaches its actual reader without paying or hopping',t=>{
  const stairs=hub(t);
  for(const gate of HALL_GATES){
    const {v,tick,interaction,sim}=visit(stairs,-gate.side);
    v.interact();
    interaction.choose(interaction.rows.find(row=>row.goal===gate));
    for(let i=0;i<31000 && v.guiding;i++)tick();
    assert.ok(!v.guiding,gate.stop);
    assert.equal(v.journey.stop,gate.stop);
    assert.equal(v.journey.action,'gate');
    assert.ok(!v.journey.entryPaid);
    assert.equal(sim.heat,0);
    v.walkOut();tick(31000);
    assert.ok(!sim.subway,gate.stop);
  }
});

test('walk to the Core counter from either side, leave the showroom and keep the same station visit',async t=>{
  const {concourseShop}=await import('../dist/concourse-shop.js');
  const {Group}=await import('../dist/vendor/three.module.min.js');
  const {populateShop}=await import('../dist/shop-life.js');
  const stairs=hub(t),scene=new Group();
  const shop=concourseShop(scene,v=>populateShop(v));
  t.after(()=>shop.dispose());
  const hall=stairs.oculus.plan;
  for(const side of [1,-1]){
    const {sim,v,tick,interaction}=visit(stairs,side);
    sim.doorway=shop.update(hall,false);
    assert.equal(sim.doorway.menu.filter(t=>t.model==='phone').length,6);
    assert.ok(sim.doorway.clerk.subway);
    v.interact();
    interaction.choose(interaction.rows.find(row=>row.goal.shop));
    for(let k=0;k<8700 && !sim.room;k++)tick();
    assert.equal(sim.room?.place.id,'core-wtc',JSON.stringify(v.hall));
    assert.equal(sim.subway,v);
    assert.equal(sim.room.core.entryY,0);
    const out={moveX:Math.sin(hall.angle),moveZ:Math.cos(hall.angle)};
    tick(55,{moveX:-out.moveX,moveZ:-out.moveZ});
    assert.ok(sim.room.b>1);
    tick(118,out);
    assert.equal(sim.room,null);
    assert.equal(sim.subway,v);
    assert.equal(v.section,'oculus');
    v.walkOut();tick(8000);
    assert.ok(!sim.subway);
  }
  const {sim,v,interaction}=visit(stairs,1);
  sim.doorway=shop.update(hall,true);v.interact();
  assert.ok(!interaction.rows.some(row=>row.goal.shop));
  v.dispose();
});
