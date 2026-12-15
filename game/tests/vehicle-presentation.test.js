import test from 'node:test';
import assert from 'node:assert/strict';
import {updateRide,updateChaseHeight,clearTraffic} from '../dist/vehicle-presentation.js';

test('a low walking camera clears a car roof immediately and settles without affecting aim',()=>{
  const aim={x:0,y:1.6,z:0},chase={},eye={x:0,y:1.7,z:-4.4};
  const roof=(car,x,z)=>Math.abs(x-car.x)<1 && Math.abs(z-car.z)<1?car.y+1.84:null;
  const look=cars=>{eye.y=1.7;clearTraffic(eye,aim,chase,cars,roof,1/30);return eye.y;};
  assert.equal(look([{x:0,y:7,z:-4.4},{x:3,y:0,z:-4.4}]),1.7);
  const raised=look([{x:0,y:0,z:-4.4}]);
  assert.ok(raised>2 && raised<2.6);
  assert.ok(look([])<raised && eye.y>1.7);
  for(let i=0;i<60;i++)look([]);
  assert.ok(Math.abs(eye.y-1.7)<.001);
  assert.deepEqual(aim,{x:0,y:1.6,z:0});
});

test('entering the cabin carries the walking camera smoothly to the axle line',()=>{
  const car={id:'parked',x:27,z:-12,y:3},key='car:'+car.id;
  const p={x:28.7,z:-12.6,y:3,angle:0};
  const chase=updateChaseHeight(null,p,0,'walk');
  const dt=1/60;
  const motion={weight:0,seat:0,yaw:0};
  p.move={car:car.id,kind:'door',access:{motion}};
  for(let i=0;i<=60;i++){
    const t=i/60;
    Object.assign(motion,{weight:t,seat:t,x:1.7-1.29*t,z:-.6+.52*t});
    p.x=car.x+motion.x;p.z=car.z+motion.z;
    const {x,z}=chase;
    assert.equal(updateChaseHeight(chase,p,dt,'walk'),chase);
    assert.ok(Math.hypot(x-chase.x,z-chase.z)<.055);
    assert.equal(chase.fromSeat,t);
  }
  assert.equal(chase.x,car.x);assert.equal(chase.z,car.z);
  assert.equal(updateChaseHeight(chase,car,dt,key),chase);
  const aim={x:27,y:4,z:-12},eye={x:27,y:4.3,z:-17};
  const roof=(c,x,z)=>Math.abs(c.z-z)<1.7?4.6:null;
  clearTraffic(eye,aim,chase,[car],roof,dt,car.id);
  assert.equal(eye.y,4.3);
  clearTraffic(eye,aim,chase,[car,{id:'passing',x:27,z:-16}],roof,dt,car.id);
  assert.ok(eye.y>4.6);
});

test('leaving a rolling vehicle carries the chase boom through release and follows the landing',()=>{
  for(const fps of [12,30,60,120]){
    const dt=1/fps;
    const p={x:0,y:0,z:0},car=updateChaseHeight(null,p,dt,'car:7');
    p.move={kind:'bail'};
    let previous=1;
    for(let i=0;i<fps;i++){
      if(i/fps>.33){
        p.move=null;
        p.reaction={fall:true,angle:Math.PI/2,recover:0};
      }
      p.z+=13*dt;
      const chase=updateChaseHeight(car,p,dt,'walk');
      assert.equal(chase,car);
      assert.ok(chase.fromSeat<=previous && previous-chase.fromSeat<1.7*dt);
      previous=chase.fromSeat;
    }
    assert.equal(previous,0);
    assert.ok(car.lower>.99);
    const before=car.lower;
    p.reaction.recover=1.5;
    updateChaseHeight(car,p,0,'walk');
    assert.equal(car.lower,before);
    for(let i=0;i<fps;i++)updateChaseHeight(car,p,dt,'walk');
    assert.equal(car.lower,0);
  }
});

test('terrain ripple is absorbed by the body without changing physical support values',()=>{
  let ride, previousRaw=0,previousVisual=0,rawVariation=0,visualVariation=0;
  for(let i=0;i<300;i++){
    const car={x:0,z:i/6,y:20+.12*Math.sin(i/60*8*Math.PI*2),pitch:.09*Math.sin(i/60*8*Math.PI*2),roll:0};
    const raw={...car};ride=updateRide(ride,car,1/60);
    if(i>60){rawVariation+=Math.abs(car.pitch-previousRaw);visualVariation+=Math.abs(ride.pitch-previousVisual);}
    assert.deepEqual(car,raw);assert.ok(Math.abs(ride.height-car.y)<=.1800001);
    previousRaw=car.pitch;previousVisual=ride.pitch;
  }
  assert.ok(visualVariation<rawVariation*.3);
});

test('constant slope settling is independent of refresh rate and pause holds the pose',()=>{
  const results=[];
  for(const hz of [30,60,120,144]){
    let ride=updateRide(null,{x:0,z:0,y:10,pitch:0,roll:0},0);
    for(let i=0;i<hz;i++)ride=updateRide(ride,{x:0,z:0,y:10.1,pitch:.1,roll:-.08},1/hz);
    results.push(ride);
    const saved={...ride};updateRide(ride,{x:0,z:0,y:10.2,pitch:.2,roll:0},0);assert.deepEqual(ride,saved);
  }
  for(const pose of results)assert.ok(Math.abs(pose.pitch-results[0].pitch)<1e-12&&Math.abs(pose.height-results[0].height)<1e-12);
});

test('travel and recovery reset ride and camera elevation rather than easing across the city',()=>{
  const ride=updateRide(null,{x:0,z:0,y:20,pitch:.1},0);
  const next=updateRide(ride,{x:1000,z:5000,y:8,pitch:0},1/60);
  assert.equal(next.height,8);assert.equal(next.pitch,0);
  const height=updateChaseHeight(null,{x:0,z:0,y:20},0,'car:1');
  assert.equal(updateChaseHeight(height,{x:1000,z:5000,y:8},1/60,'car:1').height,8);
  assert.equal(updateChaseHeight(height,{x:0,z:0,y:21},1/60,'walk').height,21);
});

test('shared chase elevation keeps the eye-to-target angle constant across terrain bumps and climbs',()=>{
  for(const hz of [30,60,120,144]){
    let anchor,firstAngle;
    for(let i=0;i<hz*3;i++){
      const t=i/hz,point={x:0,z:0,y:20+t*.5+.2*Math.sin(t*8*Math.PI*2)};
      anchor=updateChaseHeight(anchor,point,1/hz,'car:1');
      const eyeY=anchor.height+5,targetY=anchor.height+1.1;
      const angle=Math.atan2(targetY-eyeY,9.3);firstAngle??=angle;
      assert.ok(Math.abs(angle-firstAngle)<1e-14);
    }
    assert.ok(anchor.height>21.2,'the camera still follows sustained ascent');
  }
});

test('a pitch camera anchor filters fixed-step position changes and resets on a new view',()=>{
  let anchor, previousX=0, largestStep=0;
  for(let frame=0;frame<150;frame++){
    const point={x:Math.floor(frame/2)*.055,y:2,z:0};
    anchor=updateChaseHeight(anchor,point,1/120,'soccer-chase',true);
    if(frame>24)largestStep=Math.max(largestStep,anchor.x-previousX);
    previousX=anchor.x;
  }
  assert.ok(largestStep<.033,'a 60 Hz match moves the 120 Hz camera in smaller increments');
  const next=updateChaseHeight(anchor,{x:10,y:3,z:2},1/120,'walk');
  assert.deepEqual(next,{x:10,height:3,z:2,key:'walk'});
});

test('the chase anchor absorbs foot contact once, independent of render rate and separate from terrain',()=>{
  for(const fps of [10,15,30,60,144]){
    const point={x:0,y:5,z:0};
    let a=updateChaseHeight(null,point,0,'walk'),peak=0;
    for(let i=0;i<=fps/2;i++){
      point.touchdown={impact:4.15,age:i/fps};
      a=updateChaseHeight(a,point,1/fps,'walk');
      peak=Math.max(peak,5-a.height);
      assert.ok(a.height>=4.94 && a.height<=5);
    }
    assert.ok(peak>.05 && peak<.06);
    assert.equal(a.height,5);
    point.touchdown={impact:14,age:.118};
    const hard=updateChaseHeight(a,point,1/fps,'walk');
    assert.ok(hard.height>4.86 && hard.height<4.9);
    point.reaction={fall:true,angle:.5};
    assert.equal(updateChaseHeight(a,point,1/fps,'walk').height,5);
  }
});
