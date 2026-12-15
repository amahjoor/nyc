import test from 'node:test';
import assert from 'node:assert/strict';
import {drinkStyles} from '../dist/food-catalog.js';
import {coffeeVessel,fitDrink,lipPosition} from '../dist/drink-motion.js';
import {diningPlace,platePosition} from '../dist/dining-place.js';
import {setDown} from '../dist/facility-visits.js';
import {roomPoint} from '../dist/room.js';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {createHuman} from '../dist/human.js';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {sheetSeats} from '../dist/seating.js';
import {fitDiner,fitDelivery,fitCheck,fitPlayerBite} from '../dist/dining-motion.js';
import {qrot,qinv} from '../dist/body.js';
import {pinchOffset} from '../dist/hand-poses.js';
import {limbFit} from '../dist/limb-fit.js';
const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url));
const binary=name=>Uint8Array.from(read(name)).buffer;
const meta=JSON.parse(read('motion.json'));
const motion=writeMovements(createMotion(meta,new Int16Array(binary('motion.bin'))));
const human=createHuman(JSON.parse(read('human/human.json')),binary('human/body.bin'),
  binary('human/parts.bin'),meta,name=>binary('human/'+name+'.bin'));

test('service lowers a held dish to its exact table mark on skew and mirrored lots',()=>{
  const rig=human.build({height:1.73},{detail:'far'}).rig;
  const table={a:2.36,b:3.8,w:1.157,d:1.011,h:.748,y:0,plateOffset:-.394};
  for(const tx of [-1,1])for(const skew of [-.47,0,.47]){
    const room={x:-831,z:621,tx,tz:0,nx:0,nz:1,skew,place:{kind:'korean'},finish:{noodle:'galbi'}};
    const floor=10.7,seat={a:table.a,b:table.b-.83};
    const place=diningPlace(room,floor,table,seat,{name:'Kimbap'});
    const goal=platePosition(room,table,place);
    assert.ok(Math.abs(goal.a-table.a)>.38 && goal.b>table.b-.32);
    const server={carry:'plate-kimbap'};
    const job=setDown({plan:room,floor},server,'service',table,place),end=job.delivery;
    const [x,z]=roomPoint(room,goal.a,goal.b);
    assert.equal(x,end.x);
    assert.equal(z,end.z);
    assert.equal(place.utensil,'sticks');
    const matrix=new Matrix4().makeRotationY(tx*1.57).setPosition(x-.61*tx,floor,z);
    let last;
    for(let i=0;i<=40;i++){
      job.time=end.duration*(1-i/40);
      const pose=fitPose(motion,rig,motion.sample('idle',i/40),undefined,null,server.carry);
      const {point}=fitDelivery(rig,pose,job,matrix);
      if(last)assert.ok(point.distanceTo(last)<.055);
      assert.ok(point.y>=end.y-.0001);
      last=point;
    }
    assert.ok(last.distanceTo(new Vector3(x,floor+goal.y,z))<1e-5);
  }
});

test('both hands can close the utensil on the food, meet the lips and withdraw empty',()=>{
  for(const height of [1.51,1.77,1.95]){
    const rig=human.build({height},{detail:'far'}).rig;
    for(const [x,z,style,utensil] of [[0,.464,'roll','sticks'],[.394,.53,'roll','sticks'],
      [0,.443,'soup','spoon'],[-.394,.57,'bite','fork'],[0,.477,'noodles','sticks']]){
      const meal={x,y:.344,z,level:2,style,utensil,duration:4};
      const clip='seatBooth';
      let loaded=false,tasted=false,down=false;
      for(let i=0;i<=120;i++){
        const pose=fitPose(motion,rig,motion.sample(clip,i/51),undefined,sheetSeats[clip]);
        const items=[];
        const step=fitDiner(rig,pose,{meal,time:4-i/30},new Matrix4(),{
          add(id,point,angle,q){
            assert.ok(point.toArray().every(Number.isFinite)&&Number.isFinite(angle));
            assert.ok(Math.abs(q.length()-1)<.0001);
            items.push(id);
          }
        });
        const {tip,lips,plate,lift,reach,side,open}=step;
        const handles=utensil==='sticks'?2:1;
        assert.equal(items.length,handles+(step.load>0?1:0));
        if(utensil==='sticks')assert.ok(items[0]==='prepChopstick' && items[1]===items[0]);
        if(lift===1 && open>.9){assert.ok(tip.distanceTo(lips)<.012);tasted=true;}
        if(reach===1){assert.ok(tip.distanceTo(plate)<.06);down=true;}
        if(step.load>.9)loaded=true;
        const chain=limbFit(rig,pose);
        const joint=n=>chain.frame(rig.index.get(n+'_'+side)).p;
        const h=joint('hand'),e=joint('lowerarm'),a=joint('middle_01');
        assert.ok(h.clone().sub(e).angleTo(a.sub(h))<.69);
      }
      assert.ok(loaded && tasted && down);
    }
  }
});

test('the folio meets the tabletop and retraces the gesture when the server collects it',()=>{
  for(const height of [1.55,1.77,1.94]){
    const rig=human.build({height},{detail:'far'}).rig;
    const matrix=new Matrix4().makeRotationY(height).setPosition(46,3.75,-123.446);
    for(const [distance,h,heading] of [[.586,.75,1.32],[.758,1.04,-2.89],[.865,.74,2.61],[1.02,.74,.86]]){
      const target=new Vector3(0,h,distance).applyMatrix4(matrix);
      target.heading=heading;
      const book={target,spot:{w:.122,d:.192},place(){}},path=[];
      for(const phase of ['place','collect']){
        let last;
        for(let i=0;i<=64;i++){
          const p=(phase==='place'?i:64-i)/64;
          const task={time:1-i/64,receipt:{phase,duration:1,book}};
          const pose=fitPose(motion,rig,motion.sample('idle',p));
          const {point,hold,heading:angle}=fitCheck(rig,pose,task,matrix);
          if(last)assert.ok(point.distanceTo(last)<.053);
          assert.ok(point.y>target.y-.0001,height+' '+p+' '+h+' '+point.y);
          if(phase==='place')path.push(point);
          else assert.ok(point.distanceTo(path[64-i])<1e-5);
          if(p>=.75){
            assert.ok(point.distanceTo(target)<.0001);
            assert.ok(Math.cos(angle-heading)>.999);
          }
          if(p<.22)assert.ok(hold.actual.distanceTo(hold.goal)<.025);
          last=point;
        }
      }
    }
  }
});

test('seated players lift exactly one mouthful from their own dish, even at the end of a serving',()=>{
  const rig=human.build({height:1.73},{detail:'far'}).rig;
  for(const [style,utensil,morsel] of [
    ['roll','sticks','prepMaki'],['noodles','sticks','prepNoodles'],['soup','spoon','prepBroth'],['bite','fork','prepBite']
  ]){
    const matrix=new Matrix4().makeRotationY(-1.166).setPosition(-360,5.616,12);
    const local=new Vector3(.05,.344,.484);
    const setting={...local.clone().applyMatrix4(matrix),style,utensil};
    const meal={setting,duration:1.4,start:5.3,until:6.7};
    let opened=false,count=0;
    for(let frame=0;frame<101;frame++){
      const t=frame*.01;
      const pose=fitPose(motion,rig,motion.sample('seatBooth',t),undefined,sheetSeats.seatBooth);
      const items=[];
      meal.level=t>=.54?0:2/3;
      const step=fitPlayerBite(rig,pose,meal,meal.start+meal.duration*t,matrix,{
        add(id,point,heading,q){
          assert.equal(heading,0);
          assert.ok(point.length()<2 && Math.abs(q.length()-1)<.0001);
          items.push(id);
        }
      });
      if(t>=.18 && t<.21)assert.ok(step.tip.distanceTo(local)<.059);
      if(step.open>.94){
        if(!opened)count++;
        opened=true;
      }else opened=false;
      if(t===.5){
        assert.equal(items.at(-1),morsel);
        assert.equal(items.length,utensil==='sticks'?3:2);
        assert.ok(step.tip.distanceTo(step.lips)<.013);
      }
      if(t>.54)assert.ok(!items.includes(morsel));
      if(t>.6 && t<.72)assert.ok(step.chew>0);
      if(t===0 || t===1)assert.deepEqual(items,[]);
    }
    assert.equal(count,1);
  }
});

test('cutlery stays in the pinch through a lift and returns to the same handle on either side',()=>{
  const rig=human.build({height:1.78},{detail:'far'}).rig;
  for(const side of ['l','r'])for(const sticks of [true,false]){
    const sign=side==='l'?1:-1;
    const grip=sticks?new Vector3(.05*sign,.43,.47):new Vector3(.154*sign,.295,.45);
    const end=sticks?new Vector3(-.1*sign,.43,.49):new Vector3(.154*sign,.302,.568);
    const setting={x:0,y:.343,z:.53,style:'noodles',utensil:sticks?'sticks':'fork'};
    let hidden,axis;
    const utensil={grip,tip:end,hold(value){hidden=value;}};
    const meal={setting,start:.25,duration:1.3,until:1.8,withdraw:.25,utensil};
    for(let i=0;i<=180;i++){
      const pose=fitPose(motion,rig,motion.sample('seatBooth',i/100),undefined,sheetSeats.seatBooth);
      const props=[];
      const step=fitPlayerBite(rig,pose,meal,i/100,new Matrix4(),{add(key){props.push(key);}});
      assert.equal(step.side,side);
      assert.equal(props.length>0,hidden);
      if(!hidden)continue;
      const hand=limbFit(rig,pose).frame(rig.index.get('hand_'+side));
      const pinch=hand.p.add(new Vector3(...qrot(hand.q,pinchOffset(rig,side))));
      const dir=step.tip.clone().sub(pinch).normalize();
      const local=new Vector3(...qrot(qinv(hand.q),dir.toArray()));
      // The handle must never point back through the centre of the palm.
      assert.ok(local.x*sign>.3);
      axis??=local;
      assert.ok(local.distanceTo(axis)<.001);
      if(i===25 || i===155){
        assert.ok(pinch.distanceTo(grip)<.012);
        assert.ok(step.tip.distanceTo(end)<.012);
      }
    }
    assert.ok(axis && !hidden);
  }
});

test('every menu drink meets the lips at its rim or straw, in either hand',()=>{
  for(const height of [1.5,1.78,1.96]){
    const rig=human.build({height},{detail:'far'}).rig;
    for(const clip of ['seatChair','seatStool','idle'])for(const id of drinkStyles)for(const side of [1,-1]){
      const key='drink-'+id,vessel=coffeeVessel(key),seat=sheetSeats[clip];
      assert.ok(vessel,id);
      const pose=fitPose(motion,rig,motion.sample(clip,.3),undefined,seat,seat?null:key);
      const table=seat?{x:side*.267,y:.318,z:.514,phase:.5}:null;
      const {position,rotation}=fitDrink(rig,pose,vessel,{time:1.2,table,lift:1,tilt:1,seated:Boolean(seat)});
      const local=lipPosition(rig,limbFit(rig,pose)).sub(position).applyQuaternion(rotation.invert());
      const gap=vessel.straw?local.distanceTo(new Vector3(...vessel.straw)):
        Math.hypot(Math.hypot(local.x,local.z)-vessel.radius,local.y-vessel.height);
      assert.ok(gap<.005,id);
    }
  }
});

test('a mug turns from its place on the table into the holding hand without swapping sides',()=>{
  const rig=human.build({height:1.71},{detail:'far'}).rig;
  const vessel=coffeeVessel('mug');
  for(const sign of [1,-1]){
    const table={x:.267*sign,y:.318,z:.514,phase:0,angle:sign<0?Math.PI:0};
    for(const lift of [0,.5,1]){
      table.phase=.2+.25*lift;
      const pose=fitPose(motion,rig,motion.sample('seatChair',.3),undefined,sheetSeats.seatChair);
      const {rotation}=fitDrink(rig,pose,vessel,{time:1.2,table,lift,tilt:lift,seated:true});
      const handle=new Vector3(1,0,0).applyQuaternion(rotation);
      assert.ok(sign*handle.x>.91);
      if(!lift)assert.ok(Math.abs(handle.z)<1e-4);
    }
  }
});
