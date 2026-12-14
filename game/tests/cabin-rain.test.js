import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {createCar,updateCarVisuals} from '../dist/world.js';
import {designFor} from '../dist/vehicle-designs.js';
import {generateVehicle} from '../dist/vehicle-generator.js';
import {PANEL} from '../dist/vehicle-damage.js';

function setup(...row){
  const mesh=createCar({model:generateVehicle(designFor(...row)),shape:row[3]});
  const car={id:2,x:0,y:0,z:0,angle:.3,speed:9,controlled:true};
  const detail=mesh.userData.detail;
  const run=(dt,view={rain:1})=>updateCarVisuals(mesh,car,dt,view);
  const get=()=>mesh.getObjectByName('Moving windshield wipers');
  return {mesh,car,detail,run,get};
}

test('flexible blades follow the glass of a coupe, sedan, van and upright SUV',()=>{
  for(const row of [['Chevrolet','Corvette',2023,'coupe'],['Honda','Civic',2019,'sedan'],
    ['Ford','Transit',2020,'van'],['Honda','CR-V',2017,'suv'],['Mercedes-Benz','G-Class',1990,'suv']]){
    const {run,get,detail}=setup(...row);
    const g=detail.pieces.windshield.geometry,a=g.attributes.position;
    const triangles=[];
    const point=i=>new THREE.Vector3().fromBufferAttribute(a,g.index.getX(i));
    for(let i=0;i<g.index.count;i+=3)triangles.push(new THREE.Triangle(point(i),point(i+1),point(i+2)));
    const p=new THREE.Vector3(),near=new THREE.Vector3();
    run(0);
    assert.ok(!detail.combined.visible && !detail.pieces.wipers.visible);
    const motion=get().geometry.attributes.position,initial=motion.array.slice();
    for(let step=0;step<12;step++){
      run(.09);
      for(let i=0;i<motion.count;i+=2){
        p.fromBufferAttribute(motion,i);
        let error=Infinity;
        for(const tri of triangles)error=Math.min(error,tri.closestPointToPoint(p,near).distanceTo(p));
        assert.ok(error<=.0181,row[1]+' blade clearance '+error);
      }
    }
    assert.notDeepEqual(motion.array,initial);
    const paused=motion.array.slice();
    run(0);assert.deepEqual(motion.array,paused);
    run(.1,{rain:0});
    assert.ok(!get() && detail.combined.visible && detail.pieces.wipers.visible);
  }
});

test('removing the glass, leaving the seat or unloading the car releases the wet view',()=>{
  const {mesh,car,run,get,detail}=setup('Honda','Civic',2019,'sedan');
  run(.1);
  const first=get();
  let freed=0;
  first.geometry.addEventListener('dispose',()=>freed++);
  car.brokenGlass=PANEL.front;
  run(.1);
  assert.ok(!get() && !detail.pieces.wipers.visible);
  assert.equal(freed,1);
  car.brokenGlass=0;
  run(.1);assert.ok(get());
  run(.1,null);assert.ok(!get());
  run(.1);
  const scene=new THREE.Scene();
  scene.add(mesh);scene.remove(mesh);
  assert.ok(!get() && !detail.wipers);
});

test('drops stick to moving door glass and disappear with just the lost pane',()=>{
  const {mesh,car,detail,run}=setup('Honda','Civic',2019,'sedan');
  const post={targets:{scene:{texture:{},depthTexture:{}}},
    composite:{uniforms:{uPixel:{value:{}},uExposure:{value:1},uContrast:{value:1},uSaturation:{value:1}}}};
  let drops;
  const renderer={autoClear:true,render(scene){assert.equal(this.autoClear,false);drops=scene;}};
  const draw=()=>{
    run(.1);mesh.updateMatrixWorld(true);
    detail.wipers.render(renderer,{},post);
    assert.equal(renderer.autoClear,true);
    return drops.getObjectByName('Rain on leftGlass');
  };
  const pane=draw(),start=pane.matrix.clone(),wind=pane.material.uniforms.wind.value;
  assert.ok(pane.visible);
  assert.equal(pane.geometry.attributes.windowSide.getX(0),1);
  assert.equal(drops.getObjectByName('Rain on rightGlass').geometry.attributes.windowSide.getX(0),-1);
  car.doorOpen=1;car.doorSide=1;
  draw();
  assert.notDeepEqual(pane.matrix,start);
  assert.deepEqual(pane.matrix,detail.pieces.leftGlass.matrixWorld);
  assert.ok(pane.material.uniforms.wind.value>wind);
  car.brokenGlass=PANEL.left;
  draw();
  assert.equal(pane.visible,false);
  assert.ok(drops.getObjectByName('Rain on rightGlass').visible);
  renderer.render=()=>{throw Error('draw error');};
  assert.throws(draw,/draw error/);
  assert.equal(renderer.autoClear,true);
});
