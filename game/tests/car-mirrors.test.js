import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../dist/vendor/three.module.min.js';
import {createCar,updateCarVisuals} from '../dist/world.js';
import {designFor} from '../dist/vehicle-designs.js';
import {generateVehicle} from '../dist/vehicle-generator.js';
import {packVehicle,unpackVehicle} from '../dist/vehicle-transfer.js';
import {placeDriverCamera} from '../dist/driver-cabin.js';
import {createRearView} from '../dist/rear-view.js';
import {fitMirrors} from '../dist/car-mirrors.js';

const models=[
  ['Honda','Civic',2020,'sedan'],['Chevrolet','Corvette',2023,'coupe'],
  ['Toyota','RAV4',2021,'suv'],['Ford','Transit',2020,'van'],
  ['Mercedes-Benz','G-Class',1990,'suv'],['Hummer','H2',2003,'suv'],
];

test('both mirrors sit within their own door rims and the centre mirror clears the windshield',()=>{
  const camera=new THREE.PerspectiveCamera(76,16/9,.046,300);
  for(const row of models){
    const {result,transfer}=packVehicle(generateVehicle(designFor(...row)));
    const model=unpackVehicle(structuredClone(result,{transfer}));
    const car=createCar({model,shape:row[3]}),rig=fitMirrors(car),detail=car.userData.detail;
    assert.equal(rig.views.length,3,row[1]);
    updateCarVisuals(car,{x:-4,y:3,z:8,angle:.875,speed:0,controlled:true},0);
    placeDriverCamera(camera,car,0,0);
    car.updateMatrixWorld(true);camera.updateMatrixWorld(true);
    const ray=new THREE.Raycaster(),point=new THREE.Vector3();
    for(const {pane,side} of rig.views){
      const {position,uv}=pane.geometry.attributes;
      for(let i=0;i<position.count;i++){
        point.fromBufferAttribute(position,i);
        assert.ok(uv.getX(i)>=0 && uv.getX(i)<=1 && uv.getY(i)>=0 && uv.getY(i)<=1);
        assert.equal(Math.sign(point.x),Math.sign(uv.getX(i)-.5),'a vehicle on the left appears to the left');
        if(side){
          point.add(pane.position);
          const {x,y,z}=model.layout.mirror;
          assert.ok(Math.abs(point.x-side*x)<.10 && Math.abs(point.y-y)<.06);
          assert.ok(Math.abs(point.z+.24*(point.x*side-x)+.0555-z)<1e-6);
          continue;
        }
        point.applyMatrix4(pane.matrixWorld);
        ray.set(camera.position,point.clone().sub(camera.position).normalize());
        ray.far=point.distanceTo(camera.position);
        assert.equal(ray.intersectObject(detail.pieces.windshield).length,0,row[1]);
      }
    }
    rig.dispose();
    assert.equal(rig.group.parent,null);
  }
});

function drive(){
  const model=generateVehicle(designFor(...models[0]));
  const rear=createRearView(),mesh=createCar({model}),eye=new THREE.PerspectiveCamera(76,16/9,.046,300);
  const car={id:1,x:0,y:0,z:0,angle:0,color:'#888899',controlled:true};
  updateCarVisuals(mesh,car,0);placeDriverCamera(eye,mesh,0,0);
  const cars=[car,{id:2,x:1.6,z:-14,y:0,angle:0,color:'#ffdd11'},{id:3,x:0,z:21,y:0,angle:0}];
  const data={mesh,car,cars,modelFor:()=>model,fog:new THREE.Color(0x99bbff),quality:'balanced',time:0};
  const draws=[],targets=new Set();
  const renderer={autoClear:false,current:'previous',
    getRenderTarget(){return this.current;},setRenderTarget(r){this.current=r;},
    render(scene,cam){
      const shells=scene.children.filter(item=>item.visible && item.name==='Following car');
      targets.add(this.current);
      draws.push({name:this.current.texture.name,at:cam.position.clone(),
        poses:shells.map(node=>node.position.clone()),points:shells.map(node=>node.position.clone().project(cam))});
    }
  };
  return {rear,eye,mesh,car,cars,data,draws,renderer,targets};
}

test('only visible mirrors draw, track moving traffic behind us, then release the seat view',()=>{
  const {rear,eye,mesh,cars,car,data,draws,renderer,targets}=drive();
  assert.equal(rear.render(renderer,eye,data),2);
  const [centre,left]=draws;
  assert.equal(centre.name,'Rear view');
  assert.equal(left.name,'Left mirror');
  assert.equal(centre.poses.length,1);
  assert.equal(centre.poses[0].z,-14);
  assert.ok(centre.points[0].x>0,'left rear projects to the mirrored left');
  assert.ok(left.at.x>.9);
  assert.equal(left.poses.length,2,'the door view includes the side of our own car');
  assert.equal(renderer.autoClear,false);
  assert.equal(renderer.current,'previous');
  data.time=.02;
  assert.equal(rear.render(renderer,eye,data),0);
  data.time=.1;
  cars[1].x=-2;
  car.missingDoors=1;
  assert.equal(rear.render(renderer,eye,data),1);
  assert.ok(draws.at(-1).points[0].x<0);
  placeDriverCamera(eye,mesh,-1,0);
  rear.render(renderer,eye,data);
  assert.equal(draws.at(-1).name,'Right mirror');
  let freed=0;
  for(const t of targets)t.addEventListener('dispose',()=>freed++);
  rear.render(renderer,eye,null);
  assert.equal(freed,3);
  assert.equal(mesh.getObjectByName('Driver mirrors'),undefined);
  rear.dispose();
  assert.equal(freed,3);
});

test('an interrupted rear draw restores the game render target and auto clear',()=>{
  const {rear,eye,data,renderer}=drive();
  renderer.render=()=>{throw Error('interrupted');};
  assert.throws(()=>rear.render(renderer,eye,data),/interrupted/);
  assert.equal(renderer.autoClear,false);assert.equal(renderer.current,'previous');
  rear.dispose();
});

test('mirrors use nearby road widths and the streamed wall count, with bounded traffic',()=>{
  const {rear,eye,data,renderer}=drive();
  data.roads=[{width:11.2,oneway:'yes',points:[[0,-40],[0,45]]},
    {width:17,points:[[120,650],[122,770]]}];
  data.wallCount=152;
  data.people=[{x:0,z:-4,y:0}];
  data.buses=[{x:2,z:-22,y:0,angle:0}];
  for(let i=0;i<90;i++)data.cars.push({id:i+50,x:0,z:-6-i/2,y:0,angle:0});
  renderer.render=scene=>{
    const walls=scene.getObjectByName('Rear walls');
    assert.equal(walls.geometry.instanceCount,152);
    const {pavingCount,roadShape}=scene.getObjectByName('Rear street').material.uniforms;
    assert.equal(pavingCount.value,1);
    assert.ok(Math.abs(roadShape.value[1]-5.6)<.001);
    assert.equal(scene.children.filter(c=>c.name==='Following car').length,18);
    assert.ok(scene.getObjectByName('Mirror tires and pedestrians').count>18*9);
  };
  rear.render(renderer,eye,data);
  rear.dispose();
});

test('parked cars stagger the next door view behind the centre, even with a slow frame',()=>{
  const {rear,eye,data,renderer,draws}=drive();
  rear.render(renderer,eye,data);
  data.time=.09;
  assert.equal(rear.render(renderer,eye,data),1);
  assert.equal(draws.at(-1).name,'Rear view');
  data.time=.13;
  assert.equal(rear.render(renderer,eye,data),1);
  assert.equal(draws.at(-1).name,'Left mirror');
  data.time=.22;
  rear.render(renderer,eye,data);
  data.time=.4;
  assert.equal(rear.render(renderer,eye,data),2,'the side view cannot starve');
  rear.dispose();
});

test('a narrow glimpse of the passenger mirror refreshes at the edge of the screen',()=>{
  const {rear,mesh,eye,data,renderer,draws}=drive();
  rear.render(renderer,eye,data);
  assert.ok(!draws.some(d=>d.name==='Right mirror'));
  placeDriverCamera(eye,mesh,-.04,0);
  data.time=.01;
  assert.equal(rear.render(renderer,eye,data),1);
  assert.equal(draws.at(-1).name,'Right mirror');
  const pane=mesh.getObjectByName('Right mirror');
  eye.updateMatrixWorld();
  const a=pane.geometry.attributes.position,p=new THREE.Vector3();
  let visible=0;
  for(let i=0;i<a.count;i++){
    if(pane.localToWorld(p.fromBufferAttribute(a,i)).project(eye).x<1)visible++;
  }
  assert.ok(visible>0 && visible<a.count);
  rear.dispose();
});
