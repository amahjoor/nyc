import test from 'node:test';
import assert from 'node:assert/strict';
import {streetStance} from '../dist/street-stance.js';
import {designOf} from '../dist/human-cast.js';
import {frozenGrip} from '../dist/frozen-servings.js';
import {packedDrink} from '../dist/drink-profile.js';
import {drinkStyles} from '../dist/food-catalog.js';
import {coffeeVessel,sipCycle,drinkRhythm,fitDrink,fitGlassDelivery,fitTableSip,tableSip,lipPosition} from '../dist/drink-motion.js';
import {diningPlace,platePosition} from '../dist/dining-place.js';
import {fitOrderPad} from '../dist/order-pad.js';
import {prepTool} from '../dist/prep-tools.js';
import {setDown,setGlass,noteOrder} from '../dist/facility-visits.js';
import {roomPoint} from '../dist/room.js';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose,gripOffsetFor,sitDown} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {createHuman} from '../dist/human.js';
import {Matrix4,Vector3,Ray} from '../dist/vendor/three.module.min.js';
import {atTable} from '../dist/dining.js';
import {cupPlace,sugarPlace,marbleHeight} from '../dist/cafe-furniture.js';
import {seatSupport,sheetSeats} from '../dist/seating.js';
import {restOnLap} from '../dist/seated-rest.js';
import {fitStreetPhone} from '../dist/street-phone.js';
import {fitClearing} from '../dist/clearing-motion.js';
import {clearingLoad} from '../dist/clearing.js';
import {fitDiner,fitDelivery,supportPlate,fitCheck,fitPlayerBite,fitGuestPayment} from '../dist/dining-motion.js';
import {qrot,qinv} from '../dist/body.js';
import {pinchOffset,chopstickGrip} from '../dist/hand-poses.js';
import {handProbe} from './hand-probe.js';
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
      if(i%5===0){
        const empty=fitPose(motion,rig,motion.sample('idle',i/40),undefined,null,server.carry+'@0');
        const lift=fitDelivery(rig,empty,{time:end.duration*i/40,delivery:{...end,collect:true}},matrix);
        assert.ok(point.distanceTo(lift.point)<.0001,'return trip follows the rim of the same dish');
      }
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
      const center=sticks?chopstickGrip(rig,side,.011).offset:pinchOffset(rig,side);
      const pinch=hand.p.add(new Vector3(...qrot(hand.q,center)));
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

test('every menu drink meets the lips at the rim, lid or straw, in either hand',()=>{
  const styles=[...drinkStyles,...drinkStyles.filter(id=>packedDrink(id)).map(id=>'togo-'+id)];
  for(const height of [1.5,1.78,1.96]){
    const rig=human.build({height},{detail:'far'}).rig;
    for(const clip of ['seatChair','seatStool','idle'])for(const id of styles)for(const side of [1,-1]){
      const key='drink-'+id,vessel=coffeeVessel(key),seat=sheetSeats[clip];
      assert.ok(vessel,id);
      const pose=fitPose(motion,rig,motion.sample(clip,.3),undefined,seat,seat?null:key);
      const table=seat?{x:side*.267,y:.318,z:.514,phase:.5}:null;
      const {position,rotation}=fitDrink(rig,pose,vessel,{time:1.2,table,lift:1,tilt:1,seated:Boolean(seat)});
      const local=lipPosition(rig,limbFit(rig,pose)).sub(position).applyQuaternion(rotation.invert());
      const gap=vessel.straw?local.distanceTo(new Vector3(...vessel.straw)):
        id.startsWith('togo-')?Math.hypot(local.x,local.z+vessel.radius,local.y-vessel.height):
        Math.hypot(Math.hypot(local.x,local.z)-vessel.radius,local.y-vessel.height);
      assert.ok(gap<.005,id);
    }
  }
});

test('either wrist stays behind a walking drink while the elbow absorbs the step',()=>{
  const range=values=>Math.max(...values)-Math.min(...values);
  for(const [member,seed,scale] of [[3,.05,.93],[19,.53,1],[64,.93,1.05]]){
    const rig=human.build({...designOf(member,human),wear:[]},{detail:'near'}).rig;
    for(const side of ['l','r'])for(const kind of ['mug','drink-latte','cup','drink-togo-iced-coffee','drink-water']){
      const vessel=coffeeVessel(kind),label=[member,side,kind].join(' ');
      const shoulder=[],cup=[];
      for(let i=0;i<42;i++){
        const time=i/24;
        const pose=fitPose(motion,rig,motion.sample('walk',time));
        streetStance(rig,pose,time,1);
        const phase=i<24?{}:sipCycle((i-24)*.083,0);
        const held=fitDrink(rig,pose,vessel,{...phase,time,seed,motion:1,scale,cupRight:side==='r'});
        const chain=limbFit(rig,pose),joint=name=>chain.frame(rig.index.get(name+'_'+side)).p;
        const wrist=joint('hand'),forearm=wrist.clone().sub(joint('lowerarm'));
        const bend=forearm.angleTo(joint('middle_01').sub(wrist));
        assert.ok(bend<.68,label+' wrist '+[i,bend]);
        if(i<24){
          shoulder.push(joint('upperarm').y);
          cup.push(held.position.y);
          assert.ok(new Vector3(0,1,0).applyQuaternion(held.rotation).y>.9995,label+' level');
        }
        if(phase.lift===1){
          const lips=lipPosition(rig,chain).sub(held.position).applyQuaternion(held.rotation.invert()).multiplyScalar(scale);
          const gap=vessel.straw?lips.distanceTo(new Vector3(...vessel.straw)):
            Math.hypot(lips.y-vessel.height,Math.hypot(lips.x,lips.z)-vessel.radius);
          assert.ok(gap<.004,label+' at lips '+gap);
        }
      }
      assert.ok(range(cup)<.9*range(shoulder),label+' bounce '+[range(cup),range(shoulder)]);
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

test('servers settle glasses upright at the table mark before releasing them',()=>{
  const floor=12.34,plan={x:-11,z:34,tx:0,tz:1,nx:1,nz:0,skew:.13};
  const view={plan,floor};
  for(const height of [1.51,1.77,1.93]){
    const rig=human.build({height},{detail:'far'}).rig;
    for(const [name,h,dist] of [['beer',1.04,.738],['beer',1.04,.878],['red-wine',1.04,.733],['espresso',1.04,.793],['latte',.75,.655],['espresso',.75,.817]]){
      const spot={a:1.2,b:2.4,y:h,face:[-1,0]};
      const [x,z]=roomPoint(plan,spot.a,spot.b);
      const task=setGlass(view,{carry:'drink-'+name},'Serving',spot);
      assert.deepEqual([task.glass.x,task.glass.y,task.glass.z],[x,floor+h,z]);
      assert.equal(task.clip,'idle');
      const head=.733,scale=height>1.8?1.031:.984;
      const matrix=new Matrix4().makeRotationY(head).scale(new Vector3(scale,scale,scale))
        .setPosition(x-dist*Math.sin(head),floor,z-dist*Math.cos(head));
      const vessel=coffeeVessel(task.actor.carry),target=new Vector3(x,floor+h,z);
      let prior;
      for(let i=0;i<=60;i++){
        const time=i/60;
        const pose=fitPose(motion,rig,motion.sample('idle',time));
        task.time=task.glass.duration*(1-time);
        const result=fitGlassDelivery(rig,pose,vessel,task,matrix,{time,seed:.5});
        if(i%5===0){
          const empty=fitPose(motion,rig,motion.sample('idle',time));
          const pickup={time:task.glass.duration*time,glass:{...task.glass,collect:true}};
          const lift=fitGlassDelivery(rig,empty,vessel,pickup,matrix,{time,seed:.5});
          assert.ok(lift.gripCentre.distanceTo(result.gripCentre)<.0001);
          assert.ok(lift.rotation.angleTo(result.rotation)<.0001);
        }
        const pos=result.position.applyMatrix4(matrix);
        const vertical=new Vector3(0,1,0).applyQuaternion(result.rotation);
        assert.ok(pos.y>=target.y-.0001,'through tabletop '+[name,height,time,pos.y-target.y]);
        assert.ok(vertical.y>.999);
        if(prior)assert.ok(pos.distanceTo(prior)<.064,'jump '+[name,height,time]);
        if(time<.525)assert.ok(result.gripCentre.distanceTo(result.contact)<.009,'early release');
        if(time>=.62)assert.ok(pos.distanceTo(target)<.0001,'final position');
        // The nearest edge of a bar is about 30 cm from the staff.
        // Check both reaching and returning, including the fingertips.
        const chain=limbFit(rig,pose);
        for(const [bone,r] of [['upperarm',.052],['lowerarm',.042],['hand',.033],['middle_03',.009],['index_03',.008]]){
          const p=chain.frame(rig.index.get(bone+'_l')).p.multiplyScalar(scale);
          assert.ok(p.z+r<=.289 || p.y>=h+r,'through counter '+[bone,name,height,time,p.y-h]);
        }
        prior=pos;
      }
    }
  }
});

test('the pen travels with the fingers and touches each ruled line of an order',()=>{
  const single=noteOrder({},'writing',{a:0,b:0});
  const pair=noteOrder({},'writing',{a:0,b:0},2);
  assert.ok(pair.time>single.time);
  for(const name of ['prepOrderPad','prepOrderPen','prepOrderInk']){
    const [[shape]]=prepTool(name);
    assert.ok(shape.attributes.color.count===shape.attributes.position.count);
    assert.ok(shape.boundingSphere.radius>0 && shape.boundingSphere.radius<.124,name);
    shape.dispose();
  }
  for(const height of [1.51,1.73,1.95]){
    const rig=human.build({height},{detail:'far'}).rig,scale=height>1.7?1.041:.967;
    const matrix=new Matrix4().makeRotationY(-.619).scale(new Vector3(scale,scale,scale)).setPosition(752,13.37,-824);
    const notes=new Set();
    let last=0;
    for(let i=0;i<=120;i++){
      const time=i/120;
      const pose=fitPose(motion,rig,motion.sample('idle',time*pair.notes.duration));
      pair.time=(1-time)*pair.notes.duration;
      const parts=[],props={add:(name,p,heading,q)=>parts.push({name,p,q})};
      fitOrderPad(rig,pose,pair,matrix,props);
      if(time<.12 || time>.881){assert.equal(parts.length,0);continue;}
      if(time<.15 || time>.85)continue;
      const pad=parts.find(p=>p.name==='prepOrderPad'),pen=parts.find(p=>p.name==='prepOrderPen');
      assert.ok(pad && pen);
      const place=p=>p.clone().sub(pad.p).applyQuaternion(pad.q.clone().invert());
      const chain=limbFit(rig,pose),hand=chain.frame(rig.index.get('hand_r'));
      const grip=hand.p.add(new Vector3(...qrot(hand.q,pinchOffset(rig,'r')))).applyMatrix4(matrix);
      const shaft=new Vector3(0,.043,0).applyQuaternion(pen.q).add(pen.p);
      assert.ok(shaft.distanceTo(grip)<.001,'pen slipped');
      const ink=parts.filter(p=>p.name==='prepOrderInk');
      assert.ok(ink.length>=last);last=ink.length;
      for(const mark of ink){
        const pt=place(mark.p);
        assert.ok(Math.abs(pt.x)<.047 && Math.abs(pt.z)<.065 && Math.abs(pt.y-.0065)<.0002);
      }
      const tip=place(pen.p);
      if(time>.331 && time<.684 && Math.abs(tip.y-.0065)<.001){
        assert.ok(Math.abs(tip.x)<.048);
        notes.add(tip.z>.04035?1:2);
      }
    }
    assert.deepEqual([...notes],[1,2]);
    assert.equal(last,11);
  }
});

test('a seated reach lifts clear of the bar before moving across it',()=>{
  for(const height of [1.51,1.7,1.92]){
    const rig=human.build({height},{detail:'far'}).rig;
    for(const sign of [-1,1]){
      const side=sign<0?'r':'l',table={x:sign*.278,y:1.04,z:.681};
      let min=Infinity,play=0;
      for(let i=0;i<=100;i++){
        const phase=i/100;
        const pose=fitPose(motion,rig,motion.sample('seatStool',phase*3),undefined,{seatKind:'stool',seatHeight:.756,weight:1});
        const lift=Math.max(0,Math.min(1,(phase-.183)/.31,(.829-phase)/.265));
        const cup=fitDrink(rig,pose,coffeeVessel('drink-beer'),{seated:true,table:{...table,phase},lift,time:phase*3,seed:.42});
        const chain=limbFit(rig,pose);
        for(const [name,r] of [['lowerarm',.04],['hand',.033],['index_03',.009]]){
          const p=chain.frame(rig.index.get(name+'_'+side)).p;
          if(p.z+r>.45 && p.y+r>.98)min=Math.min(min,p.y-r-table.y);
        }
        if(i===19 || i===82)play=Math.max(play,Math.abs(cup.position.z-table.z));
      }
      assert.ok(min>0,'through bar '+[height,sign,min]);
      assert.ok(play<.032,'out of reach '+[height,sign,play]);
    }
  }
});

test('a visitor lifts from a measured tabletop relative to the cushion, then lets go',()=>{
  const rig=human.build({height:1.59},{detail:'far'}).rig;
  const vessel=coffeeVessel('drink-whiskey');
  const mark={offset:.39,interval:10.32,duration:3.55,heading:.632};
  assert.equal(tableSip(mark,5),null);
  assert.equal(tableSip(mark,1.432).lift,1);
  for(const [clip,h,fwd,side] of [['seatLounge',.24,.619,-.17],['seatStool',.284,.681,.278]]){
    const matrix=new Matrix4().makeRotationY(2.173).scale(new Vector3(.974,.974,.974)).setPosition(-430,9.17,1201);
    const base=new Vector3(side,h,fwd).applyMatrix4(matrix);
    Object.assign(mark,base);
    for(const t of [.05,.181,.184,.52,.825,.94]){
      const pose=fitPose(motion,rig,motion.sample(clip,t),undefined,sheetSeats[clip]);
      const sip=tableSip(mark,93,{sip:4,time:4*(1-t)});
      const cup=fitTableSip(rig,pose,vessel,mark,matrix,{time:81,seed:.437},sip);
      if(t===.52){
        const local=lipPosition(rig,limbFit(rig,pose)).sub(cup.position).applyQuaternion(cup.rotation.invert());
        assert.ok(Math.abs(local.y*.974-vessel.height)<.004);
      }else{
        const at=cup.position.applyMatrix4(matrix);
        assert.ok(at.distanceTo(base)<.006,'jump '+[clip,t,at.distanceTo(base)]);
      }
    }
  }
});

test('the guest pinches the edge of the banknote at the measured spot on the check',()=>{
  const matrix=new Matrix4().makeRotationY(-2.13).scale(new Vector3(.974,.974,.974)).setPosition(-430,9.17,1201);
  for(const height of [1.54,1.71,1.94]){
    const {rig}=human.build({height},{detail:'far'});
    for(const [clip,h] of [['seatStool',.234],['seatBooth',.318],['seatChair',.376]]){
      for(const side of [-.364,-.142,.06,.249,.341])for(const z of [.32,.44,.58,.67]){
        const aim=new Vector3(side,h,z).applyMatrix4(matrix);
        const pose=fitPose(motion,rig,motion.sample(clip,1.33),undefined,sheetSeats[clip]);
        let held;
        const exchange={...aim,follow(point,time){held=point;assert.ok(Math.abs(time-.36)<.002);}};
        const task={time:1/3,payment:{duration:1,exchange}};
        const {side:hand}=fitGuestPayment(rig,pose,task,matrix);
        const palm=limbFit(rig,pose).frame(rig.index.get('hand_'+hand));
        const tip=palm.p.add(new Vector3(...qrot(palm.q,pinchOffset(rig,hand)))).applyMatrix4(matrix);
        assert.ok(held.distanceTo(tip)<.0001);
        assert.ok(held.distanceTo(aim)<.005,[clip,height,side,z,held.distanceTo(aim)]);
      }
    }
  }
});

test('the first café sip lifts straight from the carrying hand and settles back on the table',()=>{
  const rig=human.build({height:1.64},{detail:'far'}).rig;
  const matrix=new Matrix4().makeRotationY(.48).setPosition(77,5.43,-51);
  for(const x of [-.222,.222])for(const kind of ['drink-iced-coffee','drink-latte','drink-boba']){
    const vessel=coffeeVessel(kind);
    const mark=Object.assign(new Vector3(x,.307,.462).applyMatrix4(matrix),{heading:.44,timed:true});
    const pose=()=>fitPose(motion,rig,motion.sample('seatChair',1.6),undefined,sheetSeats.seatChair);
    const rhythm={time:53,seed:.62,cupRight:x<0};
    const carried=fitDrink(rig,pose(),vessel,{...rhythm,seated:true});
    const cup=phase=>fitTableSip(rig,pose(),vessel,mark,matrix,rhythm,
      tableSip(mark,53,{sip:4,time:4*(1-phase),fromHand:true}));
    assert.ok(cup(0).position.distanceTo(carried.position)<.0001);
    const up=cup(.5149),down=cup(.5151);
    assert.ok(up.position.distanceTo(down.position)<.0001);
    assert.ok(up.rotation.angleTo(down.rotation)<.0001);
    assert.ok(cup(.925).position.applyMatrix4(matrix).distanceTo(mark)<.005);
  }
});

test('ingredients travel between both chopstick tips from the carton to the lips',async()=>{
  const {biteModel,biteGeometry}=await import('../dist/bite-models.js');
  const rig=human.build({height:1.735},{detail:'near'}).rig;
  for(const food of ['fried-rice','dumplings','bulgogi','nigiri']){
    const key=biteModel(food),model=biteGeometry(key);
    const setting={x:.185,y:.41,z:.527,style:food==='nigiri'?'fish':'bite',utensil:'sticks',food};
    const meal={setting,duration:1.4,start:5.3,until:6.7};
    for(const phase of [.211,.29,.388,.462]){
      const pose=fitPose(motion,rig,motion.sample('seatChair',phase),undefined,sheetSeats.seatChair);
      const parts=[];
      const step=fitPlayerBite(rig,pose,meal,meal.start+meal.duration*phase,new Matrix4(),{
        add:(kind,p,h,q,color,size)=>parts.push({kind,p,q,color,size})
      });
      assert.deepEqual(parts.map(p=>p.kind),['prepChopstick','prepChopstick',key]);
      const bite=parts.at(-1);
      assert.equal(bite.color,null);
      assert.ok(bite.p.distanceTo(step.tip)<.0001);
      assert.equal(bite.size.x,1);
      for(const part of parts.slice(0,2)){
        const tip=new Vector3(0,.148,0).applyQuaternion(part.q).add(part.p);
        tip.sub(bite.p).applyQuaternion(bite.q.clone().invert());
        assert.ok(model.boundingBox.distanceToPoint(tip)<.002,[key,phase,tip.toArray()].join(' '));
      }
    }
    model.dispose();
  }
});

test('the fingers support both sticks as they pivot without crossing behind the hand',()=>{
  const cast=handProbe('seatChair'),hit=new Vector3();
  for(const id of [0,1,7,59,7019,23064,83003]){
    const person=cast(id);
    for(const scale of [.91,1,1.09])for(const sign of [-1,1])for(const t of [.05,.173,.30,.48,.83]){
      const transform=new Matrix4().makeRotationY(-.87*sign)
        .scale(new Vector3(scale,scale,scale)).setPosition(657,.46,3371);
      const plate=new Vector3(.18*sign,.35,.49).applyMatrix4(transform);
      const meal={...plate,style:'bite',utensil:'sticks',level:2,duration:3};
      const side=sign>0?'l':'r',sticks=[],gaps=[{},{}];
      person(t,transform,(rig,pose)=>{
        const step=fitDiner(rig,pose,{meal,time:3*(1-t)},transform,{
          add(kind,point,heading,q){
            if(kind!=='prepChopstick')return;
            const axis=new Vector3(0,1,0).applyQuaternion(q);
            const segment=new Ray(point.clone().addScaledVector(axis,-.081),axis);
            sticks.push({point,axis,segment});
          }
        });
        assert.equal(step.side,side);
        assert.equal(sticks.length,2);
      },(name,p)=>{
        if(!name.endsWith('_'+side))return;
        for(const [k,{point,axis}] of sticks.entries()){
          const digit=name.split('_')[0];
          const dist=p.clone().sub(point),along=dist.dot(axis);
          const radius=Math.max(.002,Math.min(.0038,.00325-.008*along));
          const clearance=dist.addScaledVector(axis,-along).length()-radius;
          gaps[k][digit]=Math.min(gaps[k][digit]??Infinity,clearance);
        }
      },(a,b,c)=>{
        for(const {segment} of sticks){
          if(segment.intersectTriangle(a,b,c,false,hit))
            assert.ok(hit.distanceTo(segment.origin)>.231,'stick went through the hand');
        }
      });
      const ends=sticks.map(({point,axis})=>point.clone().addScaledVector(axis,-.079));
      assert.ok(ends[0].distanceTo(ends[1])>=.0076,'handles crossed');
      for(const [k,digit] of [[0,'ring'],[0,'thumb'],[1,'index'],[1,'middle'],[1,'thumb']]){
        const d=gaps[k][digit];
        assert.ok(Math.abs(d)<.0025,id+' '+digit+' gap '+d);
      }
    }
  }
});

test('a takeaway returns to the walking hand through a second sip without switching arms',()=>{
  const table={x:0,y:0,z:.58},seat={seatKind:'chair',seatHeight:.47,y:0};
  const support=seatSupport(seat,1,true),body=handProbe('seatChair',support),vessel=coffeeVessel('cup');
  for(const [id,scale] of [[4,.91],[6,1],[26,1.06],[23064,1.09],[83003,1.09]]){
    Object.assign(support,seatSupport(seat,scale,true));
    const person=body(id);
    const matrix=new Matrix4().makeScale(scale,scale,scale).setPosition(0,seat.seatHeight,0);
    const mark={x:cupPlace.across,z:.58-cupPlace.along,y:marbleHeight,heading:0,takeaway:true,timed:true,sip:3.55};
    for(const fromHand of [true,false]){
      let last;
      Object.assign(mark,{fromHand,toHand:!fromHand});
      for(let i=0;i<=100;i++){
        const t=i*.01,time=t*mark.sip;
        mark.time=mark.sip-time;
        const sip=tableSip(mark,time);
        if(!sip)continue;
        let centre;
        person(time,matrix,(rig,pose)=>{
          const drink=fitTableSip(rig,pose,vessel,mark,matrix,{time,seed:.52},sip);
          centre=drink.position.clone().applyMatrix4(matrix);
          assert.ok(centre.y>marbleHeight-.005,'base above table');
          if(last)assert.ok(centre.distanceTo(last)<.052,'continuous path at '+id+'/'+t);
          last=centre;
          if(i===52){
            const lip=lipPosition(rig,limbFit(rig,pose)).applyMatrix4(matrix);
            assert.ok(Math.abs(lip.sub(centre).applyQuaternion(drink.rotation.invert()).y-vessel.height)<.006);
          }
          if(fromHand?i===86:i===11)assert.ok(centre.distanceTo(mark)<.002);
        },(name,p)=>{
          // The wrist can rest below the apron. It must go around
          // the rim on both the way to the drink and the return.
          if(name.endsWith('_l') && p.y>.711 && p.y<marbleHeight-.001)
            assert.ok(Math.hypot(p.x,p.z-table.z)>.324,[name,id,t,p.y].join(' '));
        });
      }
    }
  }
});

test('handled drinks clear the table and turn with the forearm in either hand',()=>{
  const body=handProbe('seatChair');
  for(const [id,scale] of [[0,.91],[1,1],[7,1.09],[59,.94],[23064,.968]]){
    const person=body(id),matrix=new Matrix4().makeScale(scale,scale,scale);
    for(const kind of ['drink-espresso','drink-cappuccino','drink-latte','drink-tea','drink-matcha']){
      const cup=coffeeVessel(kind);
      for(const sign of [-1,1])for(const z of [.465,.638]){
        const side=sign>0?'l':'r';
        const mark={x:.261*sign,y:.286,z,heading:(sign>0?0:Math.PI)+.243,offset:0,duration:3.7,interval:12};
        for(const p of [.181,.1821,.357,.53,.842]){
          let lowest=Infinity,thumb=Infinity,index=Infinity,centre,inverse;
          const time=p*mark.duration;
          person(time,matrix,(rig,pose)=>{
            const sip=tableSip(mark,time);
            const result=fitTableSip(rig,pose,cup,mark,matrix,{time,seed:.52},sip);
            centre=result.position.multiplyScalar(scale);inverse=result.rotation.clone().invert();
            const chain=limbFit(rig,pose),joint=n=>chain.frame(rig.index.get(n+'_'+side)).p;
            const wrist=joint('hand');
            const bend=wrist.clone().sub(joint('lowerarm')).angleTo(joint('middle_01').sub(wrist));
            assert.ok(bend<1.28,'wrist '+[id,kind,z,sign,p,bend]);
            if(p===.53){
              const mouth=lipPosition(rig,chain).multiplyScalar(scale).sub(centre).applyQuaternion(inverse);
              assert.ok(Math.abs(mouth.y-cup.height)<.004);
            }
            if(p===.1821)assert.ok(centre.distanceTo(new Vector3(mark.x,mark.y+(cup.saucer?.003:0),z))<.004);
          },(name,v)=>{
            if(!name.endsWith('_'+side))return;
            if(v.z>.316)lowest=Math.min(lowest,v.y-mark.y);
            v.sub(centre).applyQuaternion(inverse);
            const d=Math.hypot(v.x-cup.radius-(cup.reach??.026),v.z,
              Math.max(0,v.y-cup.height*.72,.28*cup.height-v.y));
            if(name.startsWith('index_'))index=Math.min(index,d);
            if(name.startsWith('thumb_'))thumb=Math.min(thumb,d);
          });
          assert.ok(lowest>0,'through table '+[id,kind,z,sign,p,lowest]);
          if(p<=.1821)assert.ok(index<.007 && thumb<.009,'handle '+[id,kind,z,sign,p,index,thumb]);
        }
      }
    }
  }
});

test('the skinned fingers clear the table edge on the way from the lap to either handle',()=>{
  const build=handProbe();
  for(const [id,scale] of [[0,.91],[14,1],[7,1.09],[83003,1]]){
    const sample=build(id),matrix=new Matrix4().makeScale(scale,scale,scale);
    for(const side of ['r','l'])for(const sticks of [false,true]){
      const sign=side==='l'?1:-1;
      const grip=sticks?new Vector3(.052*sign,.391,.461):new Vector3(.154*sign,.302,.461);
      const tip=sticks?new Vector3(-.094*sign,.391,.484):new Vector3(.154*sign,.309,.58);
      const meal={x:0,y:.358,z:.493,style:'noodles',level:0,duration:1,utensil:sticks?'sticks':'fork'};
      let prev;
      for(let i=0;i<=40;i++){
        const task={meal,time:.5,pickup:{grip,tip,blend:1},weight:i/40};
        const mid=new Vector3();
        let nearest=Infinity,count=0;
        const props=[];
        sample(i*.02,matrix,(rig,pose)=>{
          fitDiner(rig,pose,task,matrix,{add:id=>props.push(id)});
        },(name,p)=>{
          if(!name.endsWith('_'+side))return;
          nearest=Math.min(nearest,p.distanceTo(grip));
          mid.add(p);count++;
          if(p.y>.235 && p.y<.293 && Math.abs(p.x)<.35)
            assert.ok(p.z<.275,'fingers through the table edge at frame '+i);
        });
        mid.multiplyScalar(1/count);
        if(prev)assert.ok(prev.distanceTo(mid)<.063,'wrist jumped');
        prev=mid;
        if(i===40)assert.ok(nearest<.011,'missed handle by '+nearest);
        assert.equal(props.length,i===40?(sticks?2:1):0);
      }
    }
  }
});

test('the free palm stays planted as a guest leans over the plate, phone, coffee or bill',()=>{
  const build=handProbe('seatBooth',{...sheetSeats.seatBooth,tableScale:1}),matrix=new Matrix4();
  for(const id of [14,52,6]){
    const pose=build(id),lap={l:[],r:[]};
    pose(.41,matrix,(rig,p)=>restOnLap(rig,p,null),(name,point)=>{
      if(!name.startsWith('hand'))lap[name.at(-1)].push(point);
    });
    for(const sign of [1,-1]){
      const free=sign>0?'r':'l',x=sign*.156,y=.308,z=.526;
      const meal={x:0,y,z:z+.07,style:'bite',utensil:'fork',level:0,duration:1};
      const pickup={grip:{x,y,z},tip:{x,y,z:z+.119},blend:1};
      function check(task,fit){
        let i=0,max=0;
        pose(.41,matrix,fit,(name,point)=>{
          if(!name.endsWith(free) || name.startsWith('hand'))return;
          max=Math.max(max,point.distanceTo(lap[free][i++]));
        });
        assert.ok(i===lap[free].length && i>90 && max<.003,[id,free,task,i,max].join(' '));
      }
      check('fork',(rig,p)=>fitDiner(rig,p,{meal,pickup,time:.305},matrix,{add(){}}));
      for(const distance of [z,.686]){
        check('drink',(rig,p)=>fitDrink(rig,p,coffeeVessel('mug'),{seated:true,table:{x,y,z:distance,phase:.2},time:.8}));
      }
      const payment={duration:1,exchange:{x,y,z,follow(){}}};
      check('payment',(rig,p)=>fitGuestPayment(rig,p,{payment,time:.32},matrix));
      if(sign>0)check('phone',(rig,p)=>fitStreetPhone(rig,p,{time:1.1,seated:true,seed:.55,lift:1,typing:0}));
    }
  }
});

test('the fingers take a short cup from the patio by the rim and clear the sugar dispenser',()=>{
  const table={x:0,y:0,z:.58,heading:Math.PI/2,originalHeading:Math.PI/2,baseX:0,baseZ:.58};
  const seat={seatKind:'chair',seatHeight:.47,x:0,y:0,z:0,heading:0,baseX:0,baseZ:0,
    originalHeading:0,nx:1,nz:0,table};
  const support=seatSupport(seat,1,true),body=handProbe('seatChair',support);
  const sugar=new Vector3(sugarPlace[1],marbleHeight,table.z-sugarPlace[0]);
  for(const [id,scale] of [[4,.91],[6,1],[23064,1.09],[83003,1.09]]){
    Object.assign(support,seatSupport(seat,scale,true));
    const person=body(id);
    const matrix=new Matrix4().makeScale(scale,scale,scale).setPosition(0,seat.seatHeight,0);
    for(const name of ['sake','wheatgrass','green-tea','whiskey','martini','iced-coffee']){
      const guest={seat,sitting:true,carry:'drink-'+name};
      seat.cup=null;
      atTable(guest,1,.016,[],()=>{});
      const mark=guest.tableGlass,vessel=coffeeVessel(guest.carry);
      for(const phase of [.145,.162,.18,.185,.218,.348,.525,.772,.826,.849,.878]){
        const t=phase*mark.duration,sip=tableSip(mark,t,{sip:1,time:1-phase});
        const pads={thumb:1,index:1,middle:1};
        let nearest=1,origin,inverse;
        person(t,matrix,(rig,pose)=>{
          const result=fitTableSip(rig,pose,vessel,mark,matrix,{time:t,seed:.36},sip);
          origin=result.position.applyMatrix4(matrix);
          inverse=result.rotation.invert();
          if(phase===.525 && vessel.height<.095){
            const wrist=limbFit(rig,pose).frame(rig.index.get('hand_r')).p.applyMatrix4(matrix);
            assert.ok(Math.abs(wrist.y-origin.y)<.065);
          }
          if(phase===.18 || phase===.826){
            assert.ok(origin.distanceTo(mark)<.001);
          }
        },(name,p)=>{
          if(!name.endsWith('_r'))return;
          if(Math.hypot(p.x,p.z-table.z)<.324)nearest=Math.min(nearest,p.y-marbleHeight);
          assert.ok(p.y>sugar.y+.131 || Math.hypot(p.x-sugar.x,p.z-sugar.z)>.044);
          if(vessel.sideDish){
            const c=Math.cos(mark.heading),s=Math.sin(mark.heading);
            const x=mark.x-.062*c-.016*s,z=mark.z+.062*s-.016*c;
            assert.ok(p.y>mark.y+.124 || Math.hypot(p.x-x,p.z-z)>.032);
          }
          if(phase!==.18 && phase!==.525)return;
          const finger=name.split('_')[0];
          if(!(finger in pads))return;
          p.sub(origin).applyQuaternion(inverse);
          const gap=Math.max(Math.hypot(p.x,p.z)-vessel.body,-p.y,p.y-vessel.height);
          pads[finger]=Math.min(pads[finger],gap);
        });
        assert.ok(nearest>0,[name,id,phase,nearest].join(' '));
        if((phase===.18 || phase===.525) && vessel.height<.095){
          for(const [finger,gap] of Object.entries(pads)){
            assert.ok(Math.abs(gap)<.006,[name,id,finger,gap].join(' '));
          }
        }
      }
    }
  }
});

test('a guest takes a drink off a high pastry case with the same hand used for the walk',()=>{
  const h=1.152;
  for(const height of [1.51,1.68,1.98]){
    const rig=human.build({height},{detail:'far'}).rig;
    const scale=height<1.6?.974:1.027;
    const matrix=new Matrix4().makeScale(scale,scale,scale);
    const orders=['drink-espresso','drink-shake','mug','cup','plate-togo-ice-cream-cup',
      'plate-togo-soft-serve','plate-togo-sundae','plate-togo-italian-ice'];
    for(const cupRight of [true,false])for(const kind of orders){
      const vessel=frozenGrip(kind)||coffeeVessel(kind);
      const glass={duration:1.52,x:0,y:h,z:.794,heading:1.63,collect:true};
      const actor={visit:{cupRight,phase:'picking up drink',pickupSpot:{y:h}}};
      let prior;
      for(let i=65;i>=0;i--){
        const t=i/65,time=30+(1-t)*glass.duration;
        const rhythm=drinkRhythm(actor,{height,member:23},time,kind);
        const sample=()=>fitPose(motion,rig,motion.sample('idle',time));
        const pose=sample(),task={time:t*glass.duration,glass};
        const result=fitGlassDelivery(rig,pose,vessel,task,matrix,rhythm);
        const world=result.position.clone().applyMatrix4(matrix);
        assert.ok(world.y>=h-.0001);
        if(prior)assert.ok(prior.distanceTo(world)<.05);
        prior=world;
        if(t>.62)assert.ok(world.distanceTo(glass)<.0001);
        if(!i){
          const carried=fitDrink(rig,sample(),vessel,{...rhythm,scale});
          assert.ok(carried.position.distanceTo(result.position)<.0001);
          assert.ok(carried.rotation.angleTo(result.rotation)<.0001);
        }
        const chain=limbFit(rig,pose);
        for(const [bone,r] of [['lowerarm',.042],['hand',.033],['middle_03',.009],['pinky_03',.008]]){
          const p=chain.frame(rig.index.get(bone+(cupRight?'_r':'_l'))).p.multiplyScalar(scale);
          assert.ok(p.z+r<=.31 || p.y>=h+r,'clipped case '+[kind,height,cupRight,bone,i,p.y-h]);
        }
      }
    }
  }
});

test('a cone passes between two grips above the case without losing contact or sliding on tiptoe',()=>{
  const key='plate-togo-cone',floor=6.5,top=1.152;
  const glass={x:1,y:floor+top+frozenGrip(key).clearance,z:2,heading:1,duration:1.12,exchange:key};
  for(const [guest,clerk,near,far] of [[17,18,.65,.61],[30,59,.48,.75],[70,18,.477,.752]]){
    const a=human.build(designOf(guest,human),{skinOnly:true}).rig;
    const b=human.build(designOf(clerk,human),{skinOnly:true}).rig;
    const last=[null,null];
    let up=0;
    for(let i=0;i<=120;i++){
      const collect=i>=60,t=collect?i/60-1:i/60;
      const task={glass:{...glass,collect},time:(1-t)*glass.duration};
      const points=[];
      for(const [n,rig] of [a,b].entries()){
        const serving=n===1,partner=serving===collect;
        const matrix=new Matrix4().makeRotationY(serving?Math.PI:0).setPosition(glass.x,floor,glass.z+(serving?far:-near));
        const cone=frozenGrip(key,serving);
        const time=1.2+i/60;
        const pose=fitPose(motion,rig,motion.sample('idle',time));
        const chain=limbFit(rig,pose),toe=rig.index.get('ball_l'),ankle=rig.index.get('foot_l');
        const before=chain.frame(toe).p,heel=chain.frame(ankle).p;
        const r=fitGlassDelivery(rig,pose,cone,task,matrix,{time,seed:.4},partner);
        assert.ok(chain.frame(toe).p.distanceTo(before)<.001);
        if(!serving)up=Math.max(up,chain.frame(ankle).p.y-heel.y);
        const p=r.position.applyMatrix4(matrix);
        if(!partner){
          assert.ok(p.y>=top+floor+.04);
          assert.ok(r.contact.distanceTo(r.gripCentre)<.012,'missed grip '+[guest,clerk,i,serving]);
        }
        const wrist=chain.frame(rig.index.get('hand_l')).p;
        if(last[n])assert.ok(wrist.distanceTo(last[n])<.059,'jump '+[i,n]);
        last[n]=wrist;
        if(i===60){
          assert.ok(p.distanceTo(glass)<.0001);
          points.push(r.contact.applyMatrix4(matrix));
        }
      }
      if(i===60)assert.ok(points[1].y-points[0].y>.077);
    }
    if(a.height<1.4)assert.ok(up>.031);
  }
});

test('a seated guest keeps the plate level, slides the palm free and lowers it past the near edge',()=>{
  for(const [member,scale] of [[13,.97],[27,1.03],[69,1]]){
    const rig=human.build(designOf(member,human),{skinOnly:true}).rig;
    const support=seatSupport({seatKind:'chair',seatHeight:.451,weight:1},scale,true);
    const matrix=new Matrix4().makeScale(scale,scale,scale).setPosition(0,.451,0);
    for(const side of [-1,1]){
      const centre=new Vector3(.146*side,.74,.457);
      const delivery={...centre,duration:1.85,seated:true,heading:-1.5*Math.PI};
      let wrist,elbow;
      for(let i=0;i<=160;i++){
        const t=i/160;
        const pose=fitPose(motion,rig,motion.sample('seatChair',1+delivery.duration*t),undefined,support,'plate-doughnut');
        const dish=fitDelivery(rig,pose,{delivery,time:delivery.duration*(1-t)},matrix,.082);
        if(t===0)assert.ok(dish.point.y>=centre.y+.099);
        if(t<.4)assert.ok(dish.contact.actual.distanceTo(dish.contact.goal)<.002);
        assert.ok(dish.point.y>=centre.y-1e-5);
        if(t>.667){
          assert.ok(centre.distanceTo(dish.point)<.001);
          assert.ok(Math.abs(Math.sin(dish.heading)-1)<1e-5);
        }
        const chain=limbFit(rig,pose);
        const at=bone=>chain.frame(rig.index.get(bone+'_l')).p.applyMatrix4(matrix);
        const hand=at('hand'),arm=at('lowerarm');
        if(wrist){
          assert.ok(hand.distanceTo(wrist)<.017);
          assert.ok(arm.distanceTo(elbow)<.035);
        }
        wrist=hand;elbow=arm;
        for(const finger of ['index_03','thumb_03','pinky_03']){
          const tip=at(finger);
          if(tip.y>.668 && tip.y<.75)assert.ok(tip.z<.271);
        }
      }
    }
  }
});

test('the dish follows the fitted palm through the entire sit and the first frame of delivery',()=>{
  const seat={seatKind:'chair',seatHeight:.451};
  const base=motion.sample('idle',0),next=motion.sample('seatChair',0);
  for(const member of [13,69]){
    const rig=human.build(designOf(member,human),{skinOnly:true}).rig;
    let last;
    for(let i=0;i<=60;i++){
      seat.weight=i/60;
      const support=seatSupport(seat,1,true);
      const matrix=new Matrix4().makeTranslation(0,seat.weight*.451,0);
      const pose=sitDown(motion,rig,seat,.85,0,base,next,undefined,'plate-bw-cookie',1,support);
      const centre=supportPlate(rig,pose,matrix,.74,seat.weight);
      const palm=limbFit(rig,pose).frame(rig.index.get('hand_l'));
      const grip=new Vector3(...qrot(palm.q,gripOffsetFor(rig,'tray'))).add(palm.p);
      assert.ok(grip.distanceTo(centre)<.001);
      const plate=centre.applyMatrix4(matrix);
      if(last)assert.ok(last.distanceTo(plate)<.028);
      last=plate;
      if(i===60){
        const task={delivery:{x:.146,y:.74,z:.457,heading:Math.PI/2,seated:true,duration:1.85},time:1.85};
        const seated=fitPose(motion,rig,motion.sample('seatChair',.85),undefined,support,'plate-bw-cookie');
        assert.ok(fitDelivery(rig,seated,task,matrix,.085).point.distanceTo(plate)<.001);
      }
    }
  }
});

test('a plate and bowl transfer to the supported stack and a mug travels in the opposite hand',()=>{
  const table={};
  const jobs=['mug','plate-miso','plate-pancakes'].map(key=>({emptyCarry:key+'@0',table,mug:key==='mug'?{}:null}));
  const batch=clearingLoad(jobs,jobs[0],1);
  for(const height of [1.56,1.73,1.93]){
    const rig=human.build({height},{detail:'far'}).rig;
    const matrix=new Matrix4().makeRotationY(1.57).setPosition(-65,4,93);
    const target={x:-64.45,y:4.76,z:93,heading:.25,duration:1};
    let previous=[];
    for(let i=0;i<3;i++){
      batch.index=i;
      for(let f=0;f<=32;f++){
        const pose=fitPose(motion,rig,motion.sample('idle',f/32),undefined,null,'tray');
        const props=[];
        fitClearing(rig,pose,batch,{delivery:target,time:1-f/32},matrix,{add:(key,p)=>props.push({key,p})});
        assert.equal(props.length,i+1);
        assert.equal(props[i].key,batch.entries[i].key);
        if(!f)assert.ok(props[i].p.distanceTo(new Vector3(target.x,target.y,target.z))<.047);
        if(f)for(let j=0;j<props.length;j++)assert.ok(props[j].p.distanceTo(previous[j].p)<.117);
        if(i===2){
          const d=props[1].p.clone().sub(props[0].p);
          assert.ok(Math.abs(d.y-.022)<1e-6 && Math.abs(d.x)+Math.abs(d.z)<1e-6);
          if(f===32){
            const chain=limbFit(rig,pose);
            for(const [side,index] of [['l',0],['r',2]]){
              assert.ok(chain.frame(rig.index.get('hand_'+side)).p.applyMatrix4(matrix).distanceTo(props[index].p)<.223);
            }
            assert.ok(props[2].p.distanceTo(props[0].p)>.27);
          }
        }
        previous=props;
      }
    }
  }
});

test('a server keeps the supporting forearm below the tray when leaning over a full setting',()=>{
  const table={},jobs=['plate-pancakes','plate-miso','mug','drink-red-wine'].map((key,i)=>({emptyCarry:key+'@0',table,mug:i>=2?{}:null}));
  const batch=clearingLoad(jobs,jobs[0],2);batch.index=1;
  for(const height of [1.58,1.78,1.94]){
    const rig=human.build({height},{detail:'far'}).rig;
    for(const z of [.56,.74,.88])for(let f=0;f<=20;f++){
      const pose=fitPose(motion,rig,motion.sample('idle',f/20),undefined,null,'tray');
      let tray;
      fitClearing(rig,pose,batch,{delivery:{x:0,y:.76,z,heading:0,duration:1},time:1-f/20},new Matrix4(),
        {add:(key,p)=>{if(key==='serviceTray')tray=p;}});
      const chain=limbFit(rig,pose),elbow=chain.frame(rig.index.get('lowerarm_l')).p;
      const hand=chain.frame(rig.index.get('hand_l')).p;
      for(let a=0;a<=10;a++){
        const at=hand.clone().lerp(elbow,a/10);
        assert.ok(Math.hypot(at.x-tray.x,at.z-tray.z)>.232 || at.y<tray.y-.018);
      }
    }
  }
});
