import test from 'node:test';
import assert from 'node:assert/strict';
import {chaseVehicle} from '../dist/car-camera.js';
import {updateChaseHeight} from '../dist/vehicle-presentation.js';
import {Simulation} from '../dist/simulation.js';
import {DECK} from '../dist/deck-structure.js';

function street(){
  const sim=new Simulation({bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},
    spawn:{x:0,z:0,angle:0},buildings:[],roads:[]});
  sim.cars=[];
  return sim;
}

test('the driving camera passes below the same deck going forward, backing up and orbiting',()=>{
  const decks={surfacesAt:(x,z)=>z>=0 && z<=18 ? [{elevation:4.85,triangle:{id:'over'}}]:[]};
  for(const hz of [10,30,60,120])for(const velocityZ of [15,-15])for(const angle of [0,Math.PI*.5]){
    const eye={},sim=street(),car={velocityZ};
    const a={x:0,z:velocityZ>0?-24:50,height:0};
    let previous,under=0;
    for(let i=0;i<6*hz;i++){
      chaseVehicle(eye,a,car,sim,decks,()=>0,angle,.38,9.3,1/hz,false);
      if(previous!==undefined)assert.ok(Math.abs(eye.y-previous)*hz<5.4,'smooth descent under a deck');
      if(eye.z>=0 && eye.z<=18){
        assert.ok(eye.y<4.85-DECK.slab);
        under++;
      }
      previous=eye.y;
      a.z+=velocityZ/hz;
    }
    assert.ok(under>hz);
    assert.ok(eye.y>4.94);
  }
});

test('the camera clears low or slender props, respects a wall and eases back out',()=>{
  const eye={},sim=street(),a={x:0,z:0,height:0};
  const tick=()=>chaseVehicle(eye,a,{},sim,null,()=>0,0,.38,9.3,1/60,false);
  for(const [height,radius,y] of [[.46,.6,0],[1.05,.63,0],[6,.125,0],[.8,1.1,4.5]]){
    sim.streetObjects.replace('post',[{x:0,z:-3,y,height,radius,id:'prop'}]);
    tick();
    assert.equal(eye.z,-9.3);
    assert.ok(sim.isBlocked(0,-3,.2),'the camera exception leaves gameplay collisions intact');
  }
  sim.streetObjects.replace('wall',[{x:0,y:0,z:-5,radius:.7,height:12,id:'wall'}]);
  tick();
  assert.ok(eye.z>-4.1 && eye.z<-3.94);
  sim.streetObjects.replace('wall',[]);
  const last=eye.z;
  tick();
  assert.ok(eye.z<last && eye.z>last-.5);
  for(let i=0;i<120;i++)tick();
  assert.ok(eye.z<-9.29);
});

test('a steady descent and passing traffic cannot pump the boom at changing frame times',()=>{
  const sim=street(),eye={},p={x:0,y:12,z:0,angle:0,velocityZ:17};
  const traffic={x:1,y:p.y,z:-6,angle:0};
  sim.cars=[traffic];
  const hill=(x,z)=>12-z*.1;
  let anchor=null;
  for(let i=0;i<360;i++){
    const dt=[1/32,1/60,1/120][i%3];
    p.z+=17*dt;p.y=hill(0,p.z);traffic.z=p.z-6;
    traffic.x=Math.sin(i/9)*2;traffic.y=p.y;
    anchor=updateChaseHeight(anchor,p,dt,'car:7');
    chaseVehicle(eye,anchor,p,sim,null,hill,0,.38,9.3,dt,false);
    assert.ok(Math.abs(eye.z-p.z+9.3)<1e-6);
    assert.ok(Math.abs(eye.y-anchor.height-(1.55+Math.sin(.38)*9.3))<1e-6);
  }
});

test('the chase camera crosses the surface with the cabin and respects the bottom and dry bank',()=>{
  const eye={},anchor={x:0,z:0,height:1.8},car={flood:{entered:true,level:0}};
  let bed=-7;
  const sim={isBlocked:()=>false,city:{waterColumn:()=>bed?{bed}:null}};
  const update=()=>chaseVehicle(eye,anchor,car,sim,null,()=>.3,0,.46,9,1/60,false);
  update();assert.ok(eye.y>3);
  for(let i=0;i<300;i++){
    anchor.height-=.02;update();
    if(i===200)assert.ok(eye.y<-.04);
  }
  assert.ok(eye.y<-2);
  bed=-1;update();assert.ok(eye.y>=-.65);
  bed=null;update();assert.ok(eye.y>.64);
});
