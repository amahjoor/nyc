import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import { roomPoint, ShopDoor, shopWindowPanes, WINDOW_SILL, WINDOW_HEAD } from '../dist/room.js';
import { homeDetail } from '../dist/home-detail.js';
import { homeFixtures } from '../dist/home-light.js';
import { homePlan, garagePlan, showroomPlan } from '../dist/home-plans.js';
import { createShopLens, seesStreet, renderEnclosedShop, doorwayFraming, createRoomCamera } from '../dist/shop-view.js';

test('passing a shop does not zoom the camera into the player',()=>{
  const r={x:20,z:-7,nx:.6,nz:.8};
  const across=Math.atan2(.6,.8),along=across+Math.PI/2;
  const at=(a,b)=>({x:20+b*.6+a*.8,z:-7+b*.8-a*.6});
  for(const side of [-1,1])for(const out of [.38,.86,1.51]){
    for(let a=-3;a<3;a+=.1)assert.ok(doorwayFraming(at(a,out),r,along+side*.12)>4);
    assert.ok(Math.abs(doorwayFraming(at(0,out),r,across+Math.PI)-out)<1e-4);
  }
  assert.ok(doorwayFraming(at(0,0),r,along)<.001);
  assert.ok(doorwayFraming(at(0,.05),r,across)<.051);
  assert.equal(doorwayFraming(at(0,.62),null,along),Infinity);
});

test('only the inward swing between a chase camera and the player blocks the view',()=>{
  for(const mirror of [1,-1])for(const skew of [-.3,0,.3]){
    const room={x:260,z:-20,tx:mirror*.6,tz:mirror*.8,nx:-.8,nz:.6,skew};
    const at=(a,b)=>{const [x,z]=roomPoint(room,a-b*skew,b);return {x,z};};
    const door=new ShopDoor(),eye=at(0,.16),player=at(0,2.26);
    assert.ok(!door.coversView(room,eye,player));
    door.angle=.84;
    assert.ok(door.coversView(room,eye,player));
    assert.ok(!door.coversView(room,at(0,.93),player));
    assert.ok(!door.coversView(room,at(1.05,.18),at(1.05,1.6)));
    door.angle=-.84;
    assert.ok(!door.coversView(room,eye,player));
    door.angle=1.56;
    assert.ok(!door.coversView(room,eye,player));
  }
});

test('street visibility keeps side glass, a glimpse of the front at the edge and views from outside',()=>{
  const camera=new THREE.PerspectiveCamera(60,1.5,.025,6500);
  for(const tx of [-1,1])for(const skew of [-.55,0,.55]){
    const plan={x:250,z:-45,tx,tz:0,nx:0,nz:1,width:7,depth:12,skew,returns:[]};
    const view={plan,floor:4};
    const at=(a,b)=>{const [x,z]=roomPoint(plan,a,b);return new THREE.Vector3(x,5.6,z);};
    camera.position.copy(at(0,3));
    camera.lookAt(at(0,-1));assert.ok(seesStreet(view,camera));
    // The forward vector is along the middle of the aisle.
    camera.lookAt(at(0,8));assert.equal(seesStreet(view,camera),false);
    // Aim a few degrees beyond the far right jamb, with the jamb itself
    // still inside the frame regardless of the lot's angle.
    camera.lookAt(at(4.3,0));assert.ok(seesStreet(view,camera));
    camera.position.copy(at(0,7));
    camera.lookAt(at(-3,7));
    plan.returns=[{side:-1,length:8}];
    assert.ok(seesStreet(view,camera));
    camera.position.copy(at(0,-.1));camera.lookAt(at(0,3));assert.ok(seesStreet(view,camera));
  }
});

test('looking across the long café table only exposes the street once a pane is in view',()=>{
  const camera=new THREE.PerspectiveCamera(70,1366/768,.07,4200);
  const plan={x:0,z:0,tx:1,tz:0,nx:0,nz:-1,width:7.463,depth:12};
  const view={plan,floor:0},half=plan.width/2;
  for(const side of [-1,1]){
    const post=new THREE.Vector3(-side*half,1.64,.04);
    const pane=new THREE.Vector3(-side*(half-.22),1.64,.04);
    camera.position.set(side*1.714,1.64,7.426);
    const aim=b=>{
      camera.lookAt(camera.position.clone().add(new THREE.Vector3(-side,0,-b)));
      camera.updateMatrixWorld();
    };
    aim(.054);
    assert.ok(Math.abs(post.clone().project(camera).x)<1);
    assert.ok(Math.abs(pane.clone().project(camera).x)>1.01);
    assert.equal(seesStreet(view,camera),false);
    assert.ok(seesStreet({...view,premises:true,plan:{...plan,ceiling:3.1}},camera));
    aim(.059);
    assert.ok(Math.abs(pane.clone().project(camera).x)>1.003);
    assert.equal(seesStreet(view,camera),false);
    aim(.068);
    assert.ok(Math.abs(pane.clone().project(camera).x)<1);
    assert.ok(seesStreet(view,camera));
  }
});

test('the street stays live through high windows and corner glass in private rooms',()=>{
  const camera=new THREE.PerspectiveCamera(25,1,.025,6500);
  const orientation={x:23,z:-68,tx:.6,tz:.8,nx:.8,nz:-.6},floor=32;
  for(const corner of [-1,1]){
    const home={width:9,depth:12,layout:'corner',beds:2,rise:3.5,floor:10,variant:7,stories:1,corner};
    const plan=Object.assign(homePlan(home),orientation),view={privateRoom:true,premises:true,plan,floor};
    const at=(a,b,h=1.55)=>{const [x,z]=roomPoint(plan,a,b);return new THREE.Vector3(x,floor+h,z);};
    camera.position.copy(at(0,3));
    camera.lookAt(at(0,5));assert.ok(!seesStreet(view,camera));
    camera.lookAt(at(corner*5,3));assert.ok(seesStreet(view,camera));
    camera.lookAt(at(-corner*5,3));assert.ok(!seesStreet(view,camera));
    camera.position.copy(at(0,.53));
    camera.lookAt(at(0,0,2.57));assert.ok(seesStreet(view,camera));
    camera.lookAt(at(0,7));assert.ok(!seesStreet(view,camera));
    // Hotel mirrors use a second view, so continue rendering the street.
    assert.ok(seesStreet({...view,premises:false},camera));
    camera.position.copy(at(0,3));
    camera.lookAt(at(0,0));
    view.plan=Object.assign(garagePlan(2),orientation);
    assert.ok(!seesStreet(view,camera));
    view.plan=Object.assign(showroomPlan(),orientation);
    assert.ok(seesStreet(view,camera));
  }
});

test('a solid wall can cover the whole street view, a gap by the hall or above a divider keeps it live',()=>{
  const camera=new THREE.PerspectiveCamera(65,1.76,.025,6500);
  const plan={x:23,z:-68,tx:.6,tz:.8,nx:.8,nz:-.6,width:6,depth:14,ceiling:3.2};
  const view={privateRoom:true,premises:true,plan,floor:7};
  const at=(a,b)=>{const [x,z]=roomPoint(plan,a,b);return new THREE.Vector3(x,8.55,z);};
  camera.position.copy(at(0,13.5));camera.lookAt(at(0,0));
  const wall={a:-.55,b:12,w:4.9,d:.11,h:3.1};
  plan.walls=[wall];
  assert.equal(seesStreet(view,camera),false);
  wall.h=1.67;assert.ok(seesStreet(view,camera));
  wall.h=3.1;wall.w=1.4;assert.ok(seesStreet(view,camera));
  wall.w=4.9;camera.position.copy(at(2.45,13.5));
  camera.lookAt(at(2.45,0));assert.ok(seesStreet(view,camera));
  camera.position.copy(at(0,12.07));camera.lookAt(at(0,0));
  assert.ok(seesStreet(view,camera));
});

test('only the interior draw can skip exterior objects, even if the draw fails',()=>{
  const group=()=>({visible:true});
  const own={group:group()}, other={group:group()}, roads=group(), dark={visible:false};
  const shadowMap={autoUpdate:true,needsUpdate:true};
  const gfx={renderer:{shadowMap},render(){
    assert.ok(own.group.visible);
    assert.ok(!roads.visible && !other.group.visible && !shadowMap.autoUpdate && !shadowMap.needsUpdate);
    throw new Error('aborted render');
  }};
  assert.throws(()=>renderEnclosedShop(gfx,own,[own,other],[roads,dark]),/aborted render/);
  assert.ok(own.group.visible && other.group.visible && roads.visible && !dark.visible);
  assert.ok(shadowMap.autoUpdate && shadowMap.needsUpdate);
});

test('room framing stays with the player through a handoff, a turn and a change in hand pose',()=>{
  const room={x:5,z:-11,floor:4,width:7,depth:9,tx:1,tz:0,nx:0,nz:1,a:0,b:4,things:[]};
  const [x,z]=roomPoint(room,0,4),p={x,z,y:4,angle:0};
  const camera=new THREE.PerspectiveCamera(),follow=createRoomCamera();
  const sample=()=>{follow(camera,room,p,Math.PI,1,0,1/60);return [camera.fov,...camera.position,...camera.quaternion];};
  const before=sample();
  for(const pose of ['idle','handsUp','giveCash','pickUp','idle']){
    p.clip=pose;p.angle+=.374;
    assert.deepEqual(sample(),before);
  }
  // Pull in before a cabinet. Ease out after it opens up again.
  room.things.push({a:0,b:2.6,w:1,d:.6,h:2,y:0,solid:true});
  sample();
  const close=camera.position.z;
  assert.ok(close-z<1 && close-z>.6);
  room.things.pop();sample();
  assert.ok(camera.position.z>close && camera.position.z<close+.4);
  for(let i=0;i<60;i++)sample();
  assert.ok(Math.abs(camera.position.z-before[3])<.001);
});

test('the seated camera can look along a window wall without looking through the curtain',()=>{
  for(const variant of [0,1]){
    const home={width:5.929,depth:13.6,stories:3,layout:'parlor',beds:3,rise:3.98,floor:1,year:1820,variant};
    const room=Object.assign(homePlan(home),{x:0,z:0,tx:1,tz:0,nx:0,nz:-1,floor:0});
    const seat=room.seats[0],p={x:seat.a,y:0,z:seat.b};
    Object.assign(room,{a:seat.a,b:seat.b});
    const camera=new THREE.PerspectiveCamera(60,16/9,.025,200);
    createRoomCamera()(camera,room,p,variant?-.24:0,.77,0,1/60,seat);
    camera.updateMatrixWorld();
    const model=new THREE.Mesh(homeDetail(room,homeFixtures(room)),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}));
    const ray=new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(),camera);
    const [hit]=ray.intersectObject(model);
    assert.ok(hit.distance>1,variant+' near obstruction at '+hit.distance);
    model.geometry.dispose();model.material.dispose();
  }
});

test('manual orbit follows the room walls on skewed corners, including just inside the door',()=>{
  const follow=createRoomCamera(),camera=new THREE.PerspectiveCamera();
  for(const tx of [1,-1])for(const skew of [-.53,.25])for(const b of [.036,.96,3.8,6.77]){
    const room={x:0,z:1,floor:8,width:4,depth:7,tx,tz:0,nx:0,nz:1,skew,a:0,b,things:[]};
    const [x,z]=roomPoint(room,0,b);
    for(let i=0;i<120;i++){
      follow(camera,room,{x,z,y:8},i*Math.PI/60,.96,i<40?.04:-.022,1/60);
      const depth=room.z-camera.position.z;
      assert.ok(Math.abs(camera.position.x*tx-skew*depth)<2);
      assert.ok(depth>0 && depth<7 && camera.position.y>8 && camera.position.y<11.1);
      assert.ok(camera.quaternion.toArray().every(Number.isFinite));
    }
  }
});

test('a seated view can miss a long window at the corner of the frame',()=>{
  const camera=new THREE.PerspectiveCamera(70,16/9,.035,6500);
  for(const tx of [-1,1]){
    const plan={x:11,z:13,tx,tz:0,nx:0,nz:1,width:6.296,depth:8.6};
    const at=(a,b,h)=>{const [x,z]=roomPoint(plan,a,b);return new THREE.Vector3(x,h,z);};
    const view={plan,floor:0};
    camera.position.copy(at(1.598,2.435,1.254));
    for(const pitch of [.702,1.03]){
      camera.lookAt(at(2.598,2.435,1.254-Math.tan(pitch)));
      assert.equal(seesStreet(view,camera),false,'only the table, floor and side wall are in view');
    }
    camera.lookAt(at(2.598,1.552,.55));
    assert.ok(seesStreet(view,camera),'turning to look at the next diner reveals a window');
    camera.fov=16;camera.updateProjectionMatrix();
    camera.position.copy(at(1.91,1,.25));
    camera.lookAt(at(1.91,0,.25));
    assert.ok(!seesStreet(view,camera),'below the display window');
    camera.position.copy(at(0,1,.25));camera.lookAt(at(0,0,.25));
    assert.ok(seesStreet(view,camera),'the door extends to the floor');
    camera.fov=70;camera.updateProjectionMatrix();
  }
});

test('no visible point on a shop opening loses the street on skewed lots or in portrait views',()=>{
  const camera=new THREE.PerspectiveCamera(70,1,.035,6500);
  const point=new THREE.Vector3();
  const lens=createShopLens(),combined=new THREE.Matrix4(),street=new THREE.Frustum(),far=new THREE.Vector3();
  let open=0,closed=0,crops=0,rays=0;
  for(const sign of [-1,1])for(const skew of [-.58,.12,.51]){
    const plan={x:-1783,z:943,tx:sign*.8,tz:sign*.6,nx:-.6,nz:.8,width:7.56,depth:10,skew,
      returns:[{side:1,length:6},{side:-1,length:3.1}]};
    const floor=9.25,view={plan,floor};
    const portals=shopWindowPanes(plan);
    portals.push({a0:-.55,a1:.55,b0:.04,b1:.04,door:true});
    const samples=[];
    for(const p of portals)for(let j=0;j<=5;j++){
      const [x,z]=roomPoint(plan,p.a0+(p.a1-p.a0)*j/5,p.b0+(p.b1-p.b0)*j/5);
      for(const h of [p.door?0:WINDOW_SILL,1.27,p.door?2.22:WINDOW_HEAD])
        samples.push(new THREE.Vector3(x,floor+h,z));
    }
    for(let i=0;i<120;i++){
      camera.aspect=[.51,1.6,2.33][i%3];
      camera.fov=35+i%50;camera.updateProjectionMatrix();
      const [x,z]=roomPoint(plan,Math.sin(i*2.74)*3.47,.17+(i*1.3%9.56));
      camera.position.set(x,floor+.43+i%17*.094,z);
      camera.rotation.set(Math.sin(5.54*i)*1.41,2.459*i,.14*Math.sin(.95*i),'YXZ');
      camera.updateMatrixWorld();
      const original=camera.projectionMatrix.clone();
      const visible=seesStreet(view,camera),submit=lens({...view,group:{}},camera);
      assert.deepEqual(camera.projectionMatrix,original);
      if(visible)open++;
      else closed++;
      if(submit && submit!==camera){
        crops++;
        street.setFromProjectionMatrix(combined.multiplyMatrices(submit.projectionMatrix,submit.matrixWorldInverse));
      }
      for(const sample of samples){
        point.copy(sample).project(camera);
        if(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))>1)continue;
        assert.ok(visible);
        if(!submit || submit===camera)continue;
        far.subVectors(sample,camera.position).setLength(120).add(camera.position);
        assert.ok(street.containsPoint(far),'even a distant object on this sightline is retained');
        rays++;
      }
    }
  }
  assert.ok(open>50 && closed>50 && crops>75 && rays>100);
});

test('street compaction leaves the original lens intact and skips auxiliary views',()=>{
  const camera=new THREE.PerspectiveCamera(75,1.5,.035,1600);
  const plan={x:0,z:0,nx:0,nz:-1,tx:1,tz:0,width:6,depth:9};
  const view={plan,group:{},floor:0},lens=createShopLens();
  camera.position.set(0,1.5,8);
  const submit=lens(view,camera);
  assert.ok(submit && submit!==camera);
  const street=new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(submit.projectionMatrix,submit.matrixWorldInverse));
  assert.ok(street.containsPoint(new THREE.Vector3(0,1,-60)));
  assert.ok(!street.containsPoint(new THREE.Vector3(55,1,-60)),'van parked behind the wall');
  assert.ok(new THREE.Vector3(55,1,-60).project(camera).x<1);
  for(const extra of [{privateRoom:true},{premises:{}},{plan:{...plan,style:'salon'}},{group:null}])
    assert.equal(lens({...view,...extra},camera),null);
  camera.position.x=2.91;
  assert.ok(lens(view,camera),'solid wall behind the chase camera');
  assert.equal(lens({...view,plan:{...plan,returns:[{side:1,length:9}]}},camera),null);
  camera.position.z=.12;
  assert.equal(lens(view,camera),null);
});

test('the room camera clears the mounted machine and respects a second machine behind it',()=>{
  const bike={a:0,b:4,w:.56,d:1.14,h:1.17,shape:'spinBike',solid:true};
  const others={...bike,b:2.3,shape:'treadmill',h:1.65};
  const room={x:5,z:-11,floor:4,width:7,depth:9,tx:1,tz:0,nx:0,nz:1,a:0,b:4,things:[bike,others]};
  const [x,z]=roomPoint(room,0,4),p={x,z,y:4,angle:Math.PI};
  const camera=new THREE.PerspectiveCamera(),follow=createRoomCamera();
  const set={machine:bike,blend:1,drill:{id:'ride'}};
  follow(camera,room,p,Math.PI,.94,0,1/60,null,false,set);
  assert.ok(camera.position.z-z>.84 && camera.position.z-z<1.2);
  const before=camera.position.y;
  set.machine.shape='weightBench';
  follow(camera,room,p,Math.PI,.94,0,1/60,null,false,set);
  assert.ok(camera.position.y<before);
  room.things.pop();
  for(let i=0;i<60;i++)follow(camera,room,p,Math.PI,.94,0,1/60,null,false,set);
  assert.ok(camera.position.z-z>2.63);
});

test('mounted camera uses the open aisle and keeps that choice when a person walks through',()=>{
  const machine={a:-3.4,b:4,w:.56,d:1.14,h:1.17,shape:'spinBike',solid:true};
  const room={x:0,z:0,width:9,depth:9,floor:0,tx:1,tz:0,nx:0,nz:1,a:-3.4,b:4,things:[machine]};
  const p={x:-3.4,z:-4,y:0,angle:Math.PI};
  const view={actors:[]};
  const set={view,machine,spot:{a:-3.4,b:4,up:0,angle:Math.PI},blend:1,drill:{id:'ride'}};
  const camera=new THREE.PerspectiveCamera(),follow=createRoomCamera();
  const update=()=>follow(camera,room,p,Math.PI/2,.94,0,1/60,null,false,set);
  update();
  const first=camera.position.clone();
  assert.ok(first.x>=-4.37 && first.distanceTo(new THREE.Vector3(p.x,1,p.z))>2);
  view.actors.push({x:first.x,z:first.z});
  for(let i=0;i<30;i++)update();
  assert.ok(camera.position.distanceTo(first)<.001);
  const next=createRoomCamera();
  next(camera,room,p,Math.PI/2,.94,0,1/60,null,false,{...set});
  assert.ok(camera.position.distanceTo(first)>.5);
  for(let i=0;i<90;i++)next(camera,room,p,Math.PI/2,.94,0,1/60,null,false,null);
  assert.ok(Math.abs(camera.position.z-p.z)<.21);
});

test('seated conversation eases onto the open shoulder and keeps both faces separate',()=>{
  for(const side of [-1,1]){
    const camera=new THREE.PerspectiveCamera(60,1.6,.025,6500),update=createRoomCamera();
    const room={x:0,z:0,a:side*2.5,b:3.1,width:6,depth:7,things:[],floor:0,nx:0,nz:-1,tx:1,tz:0};
    const p={x:room.a,z:room.b,y:0},guest={x:p.x,z:p.z+1.56},seat={weight:1};
    for(let i=0;i<80;i++)update(camera,room,p,0,.84,0,1/60,seat,false,null,guest);
    camera.updateMatrixWorld();
    const face=actor=>new THREE.Vector3(actor.x,1.22,actor.z).project(camera);
    assert.ok(side*(p.x-camera.position.x)>.6);
    assert.ok(Math.abs(face(guest).x)<.65 && Math.abs(face(guest).x-face(p).x)>.21);
    for(let i=0;i<80;i++)update(camera,room,p,0,.84,0,1/60,seat);
    assert.ok(Math.abs(camera.position.x-p.x)<.42);
  }
});

test('the dining room orbit keeps both fighters in view without cutting when one steps in',()=>{
  for(const side of [-1,1]){
    const camera=new THREE.PerspectiveCamera(60,1.6,.025,6500),update=createRoomCamera();
    const room={x:0,z:0,a:side*2.5,b:3.1,width:6,depth:7,things:[],floor:0,nx:0,nz:-1,tx:1,tz:0};
    const p={x:room.a,z:room.b,y:0},rival={x:p.x,z:p.z+1.17};
    for(let i=0;i<80;i++){
      update(camera,room,p,0,.98,0,1/60,null,false,null,rival);
      assert.ok(Math.abs(camera.position.x)<room.width/2);
    }
    const face=actor=>new THREE.Vector3(actor.x,1.6,actor.z).project(camera);
    for(const gap of [1.17,.84,.68]){
      rival.z=p.z+gap;
      update(camera,room,p,0,.98,0,1/60,null,false,null,rival);
      camera.updateMatrixWorld();
      assert.ok(Math.abs(face(rival).x)<.8 && Math.abs(face(p).x)<.8);
      assert.ok(Math.abs(face(rival).x-face(p).x)>.14);
    }
    const before=camera.position.clone();
    update(camera,room,p,0,.98,0,1/60);
    assert.ok(camera.position.distanceTo(before)<.54);
  }
});

test('a lamp behind the player allows a shoulder view and a corner cannot push it through a wall',async()=>{
  const {streetShoulder}=await import('../dist/shop-view.js');
  const eye={x:0,z:-.15},person={x:0,z:0},state={};
  const obstacle=(x,z)=>Math.hypot(x,z+.566)<.315 || x>.04;
  assert.ok(streetShoulder(eye,person,0,1,obstacle,state)>0);
  assert.ok(eye.x<0 && Math.hypot(eye.x,eye.z)>1);
  for(let a=0;a<=1;a+=.04)assert.equal(obstacle(eye.x*a,eye.z*a),false);
  const steady={...eye};
  eye.x*=.81;
  streetShoulder(eye,person,0,1,obstacle,state);
  assert.deepEqual(eye,steady);
  assert.equal(streetShoulder(eye,person,0,1,()=>false,state),0);
  eye.x=0;eye.z=-.3;
  assert.ok(streetShoulder(eye,person,0,1,()=>true,state)>1);
  assert.deepEqual(eye,{x:0,z:-.3});
});
