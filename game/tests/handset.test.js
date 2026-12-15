import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4} from '../dist/vendor/three.module.min.js';
import {fitStreetPhone} from '../dist/street-phone.js';
import {messages} from '../dist/handset-text.js';
import {handProbe} from './hand-probe.js';

const glass=.00756;

function probeScreen(probe,scale,cue,check){
  let device,rotation;
  probe(cue.time,new Matrix4(),(rig,pose)=>{
    device=fitStreetPhone(rig,pose,cue,scale);
    assert.ok(device.left.actual.distanceTo(device.left.goal)<.001);
    rotation=device.rotation.clone().invert();
  },(name,p)=>{
    p.sub(device.position).multiplyScalar(scale).applyQuaternion(rotation);
    check(name,p);
  });
  return device.screen;
}

test('the holding hand spans the case without obscuring the active display',()=>{
  const body=handProbe('idle');
  for(const id of [1,8,7019,83003,23064]){
    const probe=body(id);
    for(const scale of [.91,1,1.09]){
      let bottom=Infinity,contact=Infinity;
      probeScreen(probe,scale,{time:2,seed:.36,typing:1,lift:1},(name,{x,y,z})=>{
        if(!name.endsWith('_l'))return;
        assert.ok(Math.abs(x)>=.0337 || Math.abs(y)>=.072 || z<glass-.001,name+' covers screen');
        const gap=Math.max(0,Math.abs(x)-.0365,Math.abs(y)-.0755,-.002-z,z-glass);
        if(name.startsWith('pinky'))bottom=Math.min(bottom,gap);
        contact=Math.min(contact,gap);
      });
      assert.ok(contact<.001 && bottom<.003);
    }
  }
});

test('seated guests press each key with the index pad while the curled fingers clear the glass',()=>{
  for(const [id,scale,clip] of [[1,1,'seatChair'],[7019,.91,'seatStool'],[23064,1.09,'seatBooth']]){
    const probe=handProbe(clip)(id);
    for(const [thread,{taps}] of messages.entries())for(const {at,point} of taps){
      const cue={seated:true,mode:'text',thread,time:at,seed:.533,lift:1,typing:1};
      const px=(point[0]/352-.5)*.0674,py=(.5-point[1]/740)*.144;
      let closest=Infinity;
      const [u,v,contact]=probeScreen(probe,scale,cue,(name,{x,y,z})=>{
        if(!name.endsWith('_r'))return;
        if(name==='index_03_r')closest=Math.min(closest,Math.hypot(x-px,y-py,z-glass));
        else if(Math.abs(x)<.0337 && Math.abs(y)<.072)assert.ok(z>glass,name+' in the screen');
      });
      assert.equal(contact,1);
      assert.ok(Math.abs(u*352-point[0])<.001 && Math.abs((1-v)*740-point[1])<.001);
      assert.ok(closest<.0025,id+' missed '+point+' by '+closest);
    }
  }
});
