import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Triangle,Vector3} from '../dist/vendor/three.module.min.js';
import {lipPosition} from '../dist/drink-motion.js';
import {isBagel,isPastry,plateStyles,portionKey} from '../dist/food-catalog.js';
import {limbFit} from '../dist/limb-fit.js';
import {qmul,qinv} from '../dist/body.js';
import {fitPlayerBite} from '../dist/dining-motion.js';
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

test('the player grips each new edge at the lips, at a rotated table or eating on the move',()=>{
  const matrix=new Matrix4().makeRotationY(-1.21).setPosition(80,12.46,-315);
  const [tx,tz,nx,nz]=[0,2,8,10].map(i=>matrix.elements[i]);
  const view={plan:{x:80,z:-315,tx,tz,nx:-nx,nz:-nz},floor:12};
  const setting={a:.13,b:.454,surface:.742,face:[1,0]};
  const props={add(name,position,heading,rotation){
    assert.ok(name.startsWith('plate-hand-'));
    assert.ok(position.length()<2 && rotation.isQuaternion);
  }};
  for(const seated of [true,false]){
    const sample=seated?handProbe()(10):handProbe('walk')(27);
    for(const food of plateStyles.filter(isBagel)){
      const base='plate-hand-'+food;
      for(let n=0;n<3;n++){
        const remaining=3-n,carry=portionKey(base,2*remaining/3);
        servingGeometry(carry);
        const order={base,view,table:seated?{}:null,setting,start:0,initial:3,remaining,
          carry,duration:1.4,until:4.2,finish:true};
        const now=(n+.5)*1.4;
        sample(now,matrix,(rig,pose)=>{
          const bite=fitPlayerBite(rig,pose,order,now,matrix,props);
          const lips=lipPosition(rig,limbFit(rig,pose));
          assert.equal(bite.key,carry);
          assert.ok(bite.open>.98);
          assert.ok(distanceToCrust(bite,lips)<.001,carry);
          const hand=rig.index.get(seated?'hand_l':'hand_r');
          const angle=2*Math.acos(Math.min(1,Math.abs(qmul(qinv(rig.bones[hand].q),pose.q[hand])[3])));
          assert.ok(angle<.68,'wrist angle '+angle+' on '+carry);
          const d=bite.contact.distanceTo(bite.goal);
          assert.ok(d<.003,carry+' grip '+d);
        },()=>{});
      }
    }
  }
});

test('pause after one bite settles back on the plate, while finishing keeps a continuous grip',()=>{
  const sample=handProbe()(27),matrix=new Matrix4().makeRotationY(2.24).setPosition(4,6.45,-12);
  const [tx,tz,nx,nz]=[0,2,8,10].map(i=>matrix.elements[i]);
  const view={plan:{x:4,z:-12,tx,tz,nx:-nx,nz:-nz},floor:6};
  const setting={a:-.072,b:.455,surface:.764,face:[1,0]};
  const base='plate-hand-bagel';
  function frame(t,finish){
    const remaining=3-Math.floor(t+.46);
    const carry=portionKey(base,remaining*2/3);
    const order={base,view,table:{},setting,start:0,initial:3,remaining,carry,duration:1.4,until:finish?4.2:1.4,finish};
    let grip;
    servingGeometry(carry);
    sample(1.4*t,matrix,(rig,pose)=>{
      grip=fitPlayerBite(rig,pose,order,1.4*t,matrix,{add(){}});
      grip.wrist=limbFit(rig,pose).frame(rig.index.get('hand_r')).p;
    },()=>{});
    return grip;
  }
  const plate=new Vector3(-.072,.314,.455);
  const returning=frame(.84,false);
  assert.equal(returning.key,portionKey(base,4/3));
  assert.ok(returning.point.distanceTo(plate)<1e-6);
  for(const t of [.54,1,1.54,2]){
    const before=frame(t-.0001,true),after=frame(t+.0001,true);
    assert.ok(after.point.y>plate.y+.1);
    assert.ok(after.point.distanceTo(before.point)<.001);
    assert.ok(after.wrist.distanceTo(before.wrist)<.001);
    assert.ok(after.rotation.angleTo(before.rotation)<.001);
  }
});
