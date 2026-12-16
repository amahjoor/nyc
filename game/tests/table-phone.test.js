import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Vector3,Quaternion} from '../dist/vendor/three.module.min.js';
import {demoSample} from '../dist/demo-samples.js';
import {handProbe} from './hand-probe.js';
import {plainRig} from '../dist/human.js';
import {seatClip,seatSupport} from '../dist/seating.js';
import {limbFit} from '../dist/limb-fit.js';
import {phoneOnTable} from '../dist/table-phone.js';
import {fitStreetPhone} from '../dist/street-phone.js';
import {messages} from '../dist/handset-text.js';
import {qmul,qinv,qrot} from '../dist/body.js';
import {createReaderAttention} from '../dist/reader-attention.js';
import {readerScroll} from '../dist/handset-scroll.js';

test('the back edge and camera rest on the wood at different case and chair angles',()=>{
  const p=new Vector3(),spot={x:171.42,y:9.344,z:-67.51,heading:-.87};
  for(const name of ['slate','rose']){
    const parts=demoSample('street-phone-'+name);
    for(const [heading,scale] of [[.31,.91],[-.91,1.07]]){
      const table=phoneOnTable(spot,171,8.99,-67,heading,scale);
      const world=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),heading);
      const center=table.position.applyQuaternion(world).multiplyScalar(scale).add(new Vector3(171,8.99,-67));
      assert.ok(Math.hypot(center.x-spot.x,center.z-spot.z)<1e-7);
      const rot=world.multiply(table.rotation),gap=[1,1];
      for(const part of parts){
        const positions=part.geometry.attributes.position;
        for(let j=0;j<positions.count;j++){
          p.fromBufferAttribute(positions,j);
          const end=Number(p.y>0);
          gap[end]=Math.min(gap[end],p.applyQuaternion(rot).y+center.y-spot.y);
        }
      }
      for(const height of gap)assert.ok(height>=0 && height<.0001);
    }
  }
});

test('index skin follows the screen while the elbow clears the edge on the way up and down',()=>{
  for(const [id,scale,seatKind,top,edge,x,z] of [
    [1,1,'chair',.29,.312,-.103,.403],[24,1.05,'booth',.288,.281,-.144,.451],
    [36,.95,'booth',.288,.281,-.103,.403],[61,.96,'stool',.273,.312,-.066,.429],
  ]){
    const seat={seatKind,seatHeight:seatKind==='stool'?.733:.451};
    const probe=handProbe(seatClip(seat),seatSupport(seat,scale,true))(id);
    const table=phoneOnTable({x,y:top,z,heading:.11},0,0,0,0,scale);
    const center=table.position.clone().multiplyScalar(scale),inverse=table.rotation.clone().invert();
    const world=new Matrix4().makeScale(scale,scale,scale);
    let previous;
    function sample(time,typing,mode,xy){
      const cue={seated:true,atTable:true,time,mode,thread:id%4,lift:1,typing,pocket:1,seed:.68,rhythm:.63};
      const target=new Vector3();
      let nearest=1;
      probe(time,world,(rig,pose)=>{
        assert.ok(plainRig(rig).indexPad);
        const phone=fitStreetPhone(rig,pose,cue,scale,0,table);
        assert.ok(phone.position.equals(table.position));
        const [u,v,pressure]=phone.screen;
        if(xy){
          assert.equal(pressure,1);
          assert.ok(Math.abs(u*352-xy[0])<.001 && Math.abs((1-v)*740-xy[1])<.001);
          target.set((u-.5)*.0674,(v-.5)*.144,.00761);
        }
        const chain=limbFit(rig,pose);
        const joint=name=>chain.frame(rig.index.get(name+'_r')).p.multiplyScalar(scale);
        const elbow=joint('lowerarm'),hand=joint('hand');
        if(!xy && previous)assert.ok(previous.distanceTo(elbow)<.046);
        previous=xy?null:elbow;
        for(let k=0;k<=8;k++){
          const p=hand.clone().lerp(elbow,k/8);
          assert.ok(Math.max(edge-p.z,top-.054-p.y,p.y-top)>.041);
        }
      },(name,p)=>{
        assert.ok(Math.max(edge-p.z,top-.054-p.y,p.y-top)>.001,name);
        const local=p.sub(center).applyQuaternion(inverse);
        if(name==='index_03_r')nearest=Math.min(nearest,local.distanceTo(target));
        if(Math.abs(local.x)<.0365 && Math.abs(local.y)<.0755)assert.ok(local.z>.00755 || local.z<-.007);
      });
      if(xy)assert.ok(nearest<.0003,nearest);
    }
    for(let i=0;i<=36;i++)sample(.74+.45*i/36,i/36,'text');
    for(const {point,at} of messages[id%4].taps)sample(at,1,'text',point);
    for(const time of [1.79,1.91,2.08]){
      const touch=readerScroll({rhythm:.63,time});
      sample(time,1,'scroll',[(.5-touch.x/.0674)*352,(.5-touch.y/.144)*740]);
    }
    for(let i=36;i>=0;i--)sample(4.7-.45*i/36,i/36,'text');
  }
});

test('a speaking guest keeps sight of the listener through a nod on a turned counter stool',()=>{
  const scale=.96,seat={seatKind:'stool',seatHeight:.733};
  const probe=handProbe('seatStool',seatSupport(seat,scale,true))(61);
  const [x,y,z]=[164.95,8.787,-18.684],heading=.89;
  const player={x:166.155,y:8.054,z:-18.729};
  const origin=new Vector3(x,y,z),toStreet=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),heading);
  const eye=new Vector3(165.949,9.697,-18.767);
  const readers=createReaderAttention(()=>eye);
  const table=phoneOnTable({x:164.586,y:9.06,z:-18.382,heading:-.429},x,y,z,heading,scale);
  const actor={cafeQuestion:{reading:true,release:1,duration:5}};
  for(let frame=0;frame<42;frame++){
    const t=1.45+frame/30;
    actor.cafeQuestion.age=t;
    const cue={mode:'text',seed:.165,rhythm:.187,left:5,thread:0,time:1.8,lift:1,seated:true,typing:1};
    readers.begin(player,0);
    readers.notice(actor,cue,x,y,z,heading,1.725,0);
    probe(t,new Matrix4(),(rig,pose)=>{
      const {eyes}=fitStreetPhone(rig,pose,cue,scale,0,table);
      const j=rig.index.get('Head'),head=limbFit(rig,pose).frame(j),bind=rig.bind[j];
      const rot=qmul(head.q,qinv(bind.q));
      const offset=[0,rig.iris[1],rig.iris[2]].map((v,i)=>v-bind.p[i]);
      const start=new Vector3(...qrot(rot,offset)).add(head.p).multiplyScalar(scale).applyQuaternion(toStreet).add(origin);
      const ray=new Vector3(...qrot(rot,[eyes.eyeYaw,eyes.eyePitch,1])).applyQuaternion(toStreet);
      assert.ok(ray.angleTo(eye.clone().sub(start))<.002);
    },()=>{});
  }
});
