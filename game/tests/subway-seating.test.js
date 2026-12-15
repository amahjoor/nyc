import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {CAR_ROWS,PLATFORM_ROWS} from '../dist/subway-seating.js';
import {DOORS,TRAIN_X} from '../dist/subway-service.js';
import {createSubwayRiders} from '../dist/subway-riders.js';
import {seatedCheck} from '../dist/seated-phone.js';
import {fitSubwaySeats} from '../dist/subway-furniture.js';

test('a fitted place has a solid seat under it, faces the aisle and stays out of the doorway',()=>{
  const station=new THREE.Group(),train=new THREE.Group(),paint=new THREE.MeshStandardMaterial({vertexColors:true});
  fitSubwaySeats(station,train,paint);
  assert.equal(train.children.length,2);
  assert.equal(station.children.length,1);
  for(const [group,rows] of [[station,PLATFORM_ROWS],[train,CAR_ROWS]]){
    group.updateMatrixWorld();
    assert.equal(group.children.reduce((n,part)=>n+part.count,0),rows.length);
    for(const row of rows){
      for(const seat of row.seats){
        const {x,z,seatHeight,heading}=seat;
        assert.ok((TRAIN_X-x)*Math.sin(heading)>0);
        const probe=new THREE.Raycaster(new THREE.Vector3(x,1.2,z),new THREE.Vector3(0,-1,0));
        const surface=probe.intersectObjects(group.children)[0];
        assert.ok(surface && Math.abs(surface.point.y-seatHeight)<.012);
        assert.ok(surface.face.normal.y>.96);
      }
    }
    for(const mesh of group.children){
      const {geometry}=mesh;
      assert.ok(geometry.index.count/3<2400);
      const matrix=new THREE.Matrix4(),point=new THREE.Vector3();
      const {position,normal}=geometry.attributes;
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);
        for(let j=0;j<position.count;j++){
          assert.ok(Math.abs(point.fromBufferAttribute(normal,j).length()-1)<.001);
          const {x,y,z}=point.fromBufferAttribute(position,j).applyMatrix4(matrix);
          assert.ok(y>=-1e-5 && y<2.2);
          if(group===train){
            assert.ok(Math.abs(x-TRAIN_X)>.81 && Math.abs(x-TRAIN_X)<1.4);
            assert.ok(DOORS.every(door=>Math.abs(door-z)>.8));
          }else assert.ok(x>1.84 && x<2.55);
        }
      }
      mesh.dispose();geometry.dispose();
    }
  }
  paint.dispose();
});

function dwell(x,z){
  const station={index:23},service={base:213540};
  const j={x,z,service,platform:{},nextPlatform:{},phase:'dwell'};
  const crowd=createSubwayRiders();
  const view={train:new THREE.Group(),station:new THREE.Group()};
  const step=t=>{
    j.remaining=8-t;j.doorsOpen=t>=.7 && j.remaining>.7;
    crowd.step(j,station,1/30);crowd.draw(view,{belowGrade:true});
  };
  step(0);
  return {view,step,crowd,j,station};
}

test('people on both sides of a train doorway step clear if the player blocks their crossing',()=>{
  for(const door of [18,32])for(let x=-4.75;x<-2.2;x+=.05){
    const {crowd,step}=dwell(x,door);
    const waiting=crowd.visible.find(a=>!a.aboard && a.localZ===17.4);
    const leaving=crowd.visible.find(a=>a.aboard && !a.sitting);
    for(let i=1;i<=240;i++)step(i/30);
    for(const a of [waiting,leaving]){
      assert.ok(Math.abs(a.localX-TRAIN_X-1.45)>.34);
      assert.ok(Math.hypot(a.localZ-door,a.localX-x)>.51);
    }
  }
});

test('the same solo riders text, look up and keep their seats through a turning train',()=>{
  const {j,station,view,crowd,step}=dwell(0,7);
  const seated=crowd.visible.filter(a=>a.sitting);
  const seats=new Set(seated.map(a=>a.seat));
  assert.equal(seats.size,seated.length);
  assert.equal(seated.filter(a=>!a.aboard).length,3);
  assert.ok(seated.filter(a=>a.aboard).length>=6);
  const active=new Set();
  for(const a of seated){
    const {seat,look}=a;
    assert.equal(a.localHeading,seat.heading);
    assert.ok(!crowd.clear(seat.x+.65*Math.sign(seat.heading),seat.z,a.aboard));
    if(a.aboard)assert.ok(crowd.clear(TRAIN_X,seat.z,true));
    for(let i=0;i<720;i++){
      const check=seatedCheck(a,look,i/10);
      active.add((a.aboard?'train':'station')+' '+(check?.mode??'rest'));
    }
  }
  for(const area of ['train','station'])for(const mode of ['text','scroll','rest']){
    assert.ok(active.has(area+' '+mode));
  }
  for(let i=1;i<=240;i++)step(i/30);
  assert.ok(seated.every(a=>a.seat && a.sitting && seats.has(a.seat)));
  let aboard=seated.filter(a=>a.aboard);
  const phases=aboard.map(a=>a.idlePhase);
  j.phase='running';j.doorsOpen=false;view.station.visible=false;
  view.train.position.set(259,-7,340);view.train.rotation.y=Math.PI/2;
  crowd.step(j,{index:station.index+1},1/30);crowd.draw(view,{belowGrade:true});
  for(const [i,a] of aboard.entries()){
    assert.ok(crowd.visible.includes(a));
    assert.equal(a.idlePhase,phases[i]);
    assert.ok(Math.hypot(a.x-259-a.seat.z,a.z-340+a.seat.x)<1e-8);
    assert.ok(Math.abs(a.heading-a.seat.heading-Math.PI/2)<1e-8);
  }
});
