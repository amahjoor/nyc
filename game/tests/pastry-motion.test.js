import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Triangle,Vector3} from '../dist/vendor/three.module.min.js';
import {lipPosition} from '../dist/drink-motion.js';
import {isPastry,plateStyles} from '../dist/food-catalog.js';
import {limbFit} from '../dist/limb-fit.js';
import {fitPastry} from '../dist/pastry-motion.js';
import {seatSupport} from '../dist/seating.js';
import {servingGeometry} from '../dist/serving-models.js';
import {handProbe} from './hand-probe.js';

function seated(member,scale=1,yaw=0){
  const seat={seatKind:'chair',seatHeight:.451,weight:1};
  const pose=handProbe('seatChair',seatSupport(seat,scale,true))(member);
  const matrix=new Matrix4().makeRotationY(yaw).scale(new Vector3(scale,scale,scale)).setPosition(-12,4.451,7);
  return (style,side,level,t,check,skin=()=>{})=>{
    const heading=yaw+Math.PI/2,angle=Math.atan2(Math.sin(heading),Math.cos(heading));
    const point=new Vector3(side*.146/scale,.289/scale,.457/scale).applyMatrix4(matrix);
    const meal={...point,heading:angle,pastry:'plate-hand-'+style,seed:.37,level,duration:4.7};
    pose(1+t*meal.duration,matrix,(rig,sample)=>{
      const held=fitPastry(rig,sample,{meal,time:meal.duration*(1-t)},matrix);
      check(held,limbFit(rig,sample),rig,matrix,point);
    },skin);
  };
}

function distanceToCrust(held,lips){
  const p=lips.sub(held.point).applyQuaternion(held.rotation.clone().invert());
  const a=servingGeometry(held.key).attributes.position.array;
  const triangle=new Triangle(),near=new Vector3();
  let distance=Infinity;
  for(let i=0;i<a.length;i+=9){
    triangle.a.fromArray(a,i);triangle.b.fromArray(a,i+3);triangle.c.fromArray(a,i+6);
    triangle.closestPointToPoint(p,near);
    distance=Math.min(distance,near.distanceTo(p));
  }
  return distance;
}

test('each whole pastry and its new cut edge reach the lips for the two bites',()=>{
  for(const [member,scale,yaw,side] of [[13,.97,2.63,-1],[27,1.03,-1.62,1]]){
    const sample=seated(member,scale,yaw);
    for(const style of plateStyles.filter(isPastry))for(const level of [2,1]){
      sample(style,side,level,.5,(held,chain,rig,matrix)=>{
        assert.equal(held.key,'plate-hand-'+style+(level===1?'@1':''));
        assert.ok(held.open>.97 && held.chew===0);
        const lips=lipPosition(rig,chain).applyMatrix4(matrix);
        const gap=distanceToCrust(held,lips);
        assert.ok(gap<.003,style+' '+level+' gap '+gap);
        assert.ok(held.contact.distanceTo(held.goal)<.002);
      });
    }
  }
});

test('both hands lift and return the cookie without rolling it round the long way on a rotated street',()=>{
  const sample=seated(69,1,2.9);
  for(const side of [-1,1])for(const level of [2,1]){
    const name=side>0?'l':'r';
    let last,elbow,orientation,chewing=false;
    for(let i=0;i<=100;i++){
      const t=i/100;
      sample('bw-cookie',side,level,t,(held,chain,rig,matrix,plate)=>{
        const hand=chain.frame(rig.index.get('hand_'+name)).p;
        const arm=chain.frame(rig.index.get('lowerarm_'+name)).p;
        if(last){
          assert.ok(hand.distanceTo(last)<.065);
          assert.ok(arm.distanceTo(elbow)<.092);
          assert.ok(orientation.angleTo(held.rotation)<.043);
        }
        last=hand;elbow=arm;orientation=held.rotation;
        if(t<.23 || t>.79 && level===2)assert.ok(held.point.distanceTo(plate)<1e-5);
        if(held.key && t>.23 && t<.78)assert.ok(held.goal.distanceTo(held.contact)<.003);
        const expected=level===2 && t<.516?'plate-hand-bw-cookie':
          level===2 || t<.544?'plate-hand-bw-cookie@1':null;
        assert.equal(held.key,expected);
        if(t>.57 && held.chew>.8)chewing=true;
      },(bone,p)=>{
        if(!bone.endsWith('_'+name))return;
        const localZ=(p.x+12)*Math.sin(2.9)+(p.z-7)*Math.cos(2.9);
        if(localZ>.282)assert.ok(p.y>4.739 || p.y<4.681,'finger through table at '+t);
      });
    }
    assert.ok(chewing);
  }
});

test('a short guest leans in far enough to grip both halves at table height',()=>{
  const sample=seated(10,.94,-2.87);
  for(const level of [2,1])for(const side of [-1,1])for(const t of [.23,.27,.48]){
    sample('doughnut',side,level,t,held=>{
      assert.ok(held.contact.distanceTo(held.goal)<.002);
    });
  }
});

test('the thumb and opposing fingers touch the cookie even after half is gone',()=>{
  const sample=seated(27);
  for(const side of [-1,1])for(const level of [2,1])for(const t of [.23,.38,.5]){
    let object,inv;
    const gap={thumb:1,fingers:1};
    sample('bw-cookie',side,level,t,held=>{
      object=held;
      inv=held.rotation.clone().invert();
    },(bone,p)=>{
      if(!bone.endsWith(side>0?'_03_l':'_03_r') || !/^(thumb|index|middle)/.test(bone))return;
      const finger=bone.startsWith('thumb')?'thumb':'fingers';
      const point=p.sub(object.point).applyQuaternion(inv);
      const pos=servingGeometry(object.key).attributes.position.array;
      for(let i=0;i<pos.length;i+=3){
        const dx=pos[i]-point.x,dy=pos[i+1]-point.y,dz=pos[i+2]-point.z;
        gap[finger]=Math.min(gap[finger],dx*dx+dy*dy+dz*dz);
      }
    });
    for(const d of Object.values(gap))assert.ok(Math.sqrt(d)<.004);
  }
});
