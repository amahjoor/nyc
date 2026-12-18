import test from 'node:test';
import assert from 'node:assert/strict';
import { nearestShotActor, shotObstruction, traceShopShot } from '../dist/weapon-aim.js';
import { roomRayDistance } from '../dist/room.js';
import { Simulation } from '../dist/simulation.js';

test('a 3D shot hits the closest actor on the ray across different elevations', () => {
  const origin = { x: 0, y: 1.5, z: 0 };
  const direction = { x: 2 / 3, y: 1 / 3, z: 2 / 3 };
  const below = { x: 4, y: 0, z: 4 };
  const person = { x: 6, y: 3.5, z: 6 };
  const officer = { x: 8, y: 4.5, z: 8 };
  const hit = nearestShotActor(origin, direction, 30, [below, person], [officer]);
  assert.equal(hit.actor, person);
  assert.equal(hit.officer, false);
  assert.ok(hit.distance > 8.5 && hit.distance < 9);
  assert.equal(nearestShotActor(origin, { x: 0, y: -1, z: 0 }, 30, [below], []), null);
  assert.equal(nearestShotActor({ x: 8, y: 10, z: 8 }, { x: 0, y: -1, z: 0 }, 20, [], [officer]).actor, officer);
});

test('terrain stops a downward shot at the correct height', () => {
  const origin = { x: 0, y: 1.4, z: 0 };
  const ground = (_x, y) => y <= 0;
  assert.ok(Math.abs(shotObstruction(origin, { x: .6, y: -.8, z: 0 }, 10, ground) - 1.75) < .01);
  assert.equal(shotObstruction(origin, { x: .6, y: .8, z: 0 }, 10, ground), 10);
});

test('indoor shots stop at thin cover, walls and the floor at the room elevation', () => {
  const room={x:0,z:0,nx:0,nz:-1,tx:1,tz:0,width:8,depth:6,floor:4,
    things:[{a:0,b:3,w:3,d:.08,h:1.55,y:0,solid:true}]};
  const forward={x:0,y:0,z:1};
  assert.ok(Math.abs(roomRayDistance(room,{x:0,y:5.4,z:1},forward,15)-1.96)<1e-8);
  assert.equal(roomRayDistance(room,{x:0,y:6,z:1},forward,15),5);
  assert.equal(roomRayDistance(room,{x:0,y:5.5,z:1},{x:0,y:-1,z:0},15),1.5);
  assert.equal(roomRayDistance(room,{x:0,y:5.5,z:1},forward,.4),.4);
});

test('shots cross shop windows in either direction while the frames and cover stop them', () => {
  const building = {id:'shop',polygon:[[-4,0],[4,0],[4,6],[-4,6]],height:10};
  const sim = new Simulation({bounds:{minX:-30,minZ:-30,maxX:30,maxZ:30},spawn:{x:0,z:-8},buildings:[building]});
  const plan = {x:0,z:0,nx:0,nz:-1,tx:1,tz:0,width:8,depth:6,returns:[{side:1,length:4}],things:[]};
  const inside = {x:2.8,z:3,y:4}, outside = {x:2.8,z:-3,y:4};
  const view = {plan,floor:4,front:{building},actors:[inside],door:{angle:0}};
  const forward = {x:0,y:0,z:1}, back = {x:0,y:0,z:-1};
  const streetBlocked = (x,y,z,apertureBuildings)=>sim.isBlocked(x,z,.04,{baseHeight:y,height:0,apertureBuildings});
  const fire = (x,y,z,ray=forward)=>traceShopShot({x,y,z},ray,15,{views:[view],people:[outside],officers:[],streetBlocked});
  const entering = fire(2.8,5.5,-2);
  assert.equal(entering.actor,inside);
  assert.deepEqual(entering.panes.map(pane=>pane.id),['front:1']);
  const leaving = fire(2.8,5.5,2,back);
  assert.equal(leaving.actor,outside);
  assert.deepEqual(leaving.panes.map(pane=>pane.id),['front:1']);
  assert.deepEqual(fire(6,5.5,1,{x:-1,y:0,z:0}).panes.map(pane=>pane.id),['side:1']);
  assert.equal(fire(2.24,5.5,-2).panes.length,0,'mullion');
  assert.equal(fire(2.8,4.3,-2).panes.length,0,'sill');
  assert.equal(fire(1.5,5.5,3,forward).distance,3,'back wall');
  plan.things.push({a:2.8,b:1.5,w:.6,d:.1,h:1.7,solid:true});
  assert.equal(fire(2.8,5.5,-2).actor,undefined);
  assert.equal(fire(2.8,5.5,2,back).panes.length,0,'cover before pane');
  assert.deepEqual(fire(0,5.5,-2).panes.map(pane=>pane.id),['door']);
  assert.equal(fire(.52,5.5,-2).panes.length,0,'door jamb');
  view.door.angle=Math.PI/2;
  assert.equal(fire(0,5.5,-2).panes.length,0,'open doorway');
  assert.equal(fire(0,5.5,-2).distance,8);
});

test('glass guards and display cases pass shots through their panes and retain solid bases', () => {
  const showcase = {a:0,b:3,w:2,d:.8,h:1.5,y:0,solid:true,shape:'showcase',face:[0,-1]};
  const guard = {a:0,b:2,w:2,d:.02,h:.5,y:1,solid:false,glass:true};
  const plan = {x:0,z:0,nx:0,nz:-1,tx:1,tz:0,width:8,depth:6,things:[showcase,guard]};
  const actor = {x:0,y:0,z:4}, view = {plan,floor:0,actors:[actor]};
  const fire = (x,y)=>traceShopShot({x,y,z:1},{x:0,y:0,z:1},8,
    {views:[view],people:[],officers:[],streetBlocked:()=>false});
  const through = fire(0,1.3);
  assert.equal(through.actor,actor);
  assert.deepEqual(through.panes.map(pane=>pane.id),['fixture:1:0','fixture:0:0','fixture:0:2']);
  const base = fire(0,.85);
  assert.equal(base.actor,undefined);
  assert.equal(base.panes.length,0);
  assert.equal(base.distance,1.6);
  assert.equal(fire(.988,1.3).panes.length,1,'the case post stops the shot after the guard');
});

test('a fallen NPC stops impacts before and after death, with open air above the body',()=>{
  const npc={x:0,y:2,z:5,heading:0,state:'down',hp:0,look:{height:1.8},
    reaction:{fall:true,side:1,forward:0,angle:Math.PI/2}};
  const ray={x:0,y:0,z:1};
  const fire=(x,y)=>nearestShotActor({x,y,z:0},ray,15,[npc],[]);
  assert.equal(fire(1.65,2.32).zone,'head');
  assert.equal(fire(1.1,2.32).zone,'torso');
  assert.equal(fire(.32,2.32).zone,'legs');
  assert.equal(fire(0,3.5),null);
  assert.equal(fire(1.1,2.32).bodyOnly,false);
  npc.dead=true;
  assert.equal(fire(1.1,2.32).bodyOnly,true);
  assert.equal(fire(1.1,2.32).zone,'torso');
  assert.equal(fire(0,3.5),null);
  npc.gone=true;
  assert.equal(fire(1.1,2.32),null);
});

test('a shot entering a shop resolves the visible replica and stops at indoor cover',()=>{
  const room={x:0,z:0,nx:0,nz:-1,tx:1,tz:0,width:8,depth:6,things:[]};
  const near={x:2.8,y:0,z:2}, actor={...near,z:3,sceneId:51,sitting:true,seat:{seatHeight:.45}};
  const view={plan:room,floor:0,actors:[near]};
  const options={views:[view],people:[actor],officers:[],occupants:()=>[],streetBlocked:()=>false};
  const fire=y=>traceShopShot({x:2.8,y,z:-2},{x:0,y:0,z:1},12,options);
  assert.equal(fire(1.3).actor,actor);
  assert.equal(fire(1.3).zone,'head');
  assert.equal(fire(1.65).actor,undefined);
  room.things.push({a:2.8,b:1,w:1,d:.1,h:2,solid:true});
  assert.equal(fire(1.3).actor,undefined);
});

test('a visible fallen person takes a downward impact before the paving or shop floor from each side',()=>{
  const plan={x:0,z:0,tx:1,tz:0,nx:0,nz:-1,width:12,depth:10,things:[]};
  const body={x:-.83,y:5,z:4,angle:0,dead:true,health:0,reaction:{fall:true,side:1,forward:0,angle:Math.PI/2}};
  for(const indoor of [false,true])for(const police of [false,true]){
    const view={plan,floor:5,actors:police?[]:[body]};
    body.room=indoor?view:null;
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const ray={x:.8*Math.sin(a),y:-.6,z:.8*Math.cos(a)};
      const eye={x:-2*ray.x,y:6.46,z:4-2*ray.z};
      const cast=()=>traceShopShot(eye,ray,6,{views:indoor?[view]:[],streetBlocked:(x,y)=>y<=5,
        people:indoor||police?[]:[body],officers:police?[body]:[]});
      const hit=cast();
      assert.equal(hit.actor,body);
      assert.equal(hit.bodyOnly,true);
      assert.equal(hit.officer,police);
      assert.ok(hit.distance<2.2);
      body.gone=true;
      const floor=cast();
      assert.ok(!floor.actor && floor.solid && Math.abs(floor.distance-1.46/.6)<.01);
      body.gone=false;
    }
  }
});

test('a drawn body uses its submitted bones, including a replica, without casting a standing shadow',()=>{
  const body={x:0,y:0,z:2,dead:true,sceneId:52,clip:'fallBack'};
  const other={x:0,y:0,z:4};
  const low={base:{x:.48,y:.18,z:2},up:{x:1,y:0,z:0},length:.72,radius:.14,bone:'pelvis',span:.62,inset:.05,zone:'torso'};
  const shoot=(x,y)=>nearestShotActor({x,y,z:0},{x:0,y:0,z:1},5,[other,body],[],p=>p===body?[low]:null);
  assert.equal(shoot(.87,.18).bodyOnly,true);
  assert.equal(shoot(0,.18).actor,other);
  assert.equal(shoot(0,1.43).actor,other);
  for(const key of ['guest','player','gone']){
    body[key]=true;
    assert.equal(shoot(.87,.18),null);
    delete body[key];
  }
});
