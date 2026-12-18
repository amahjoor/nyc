import {seatGrip,CabinAim} from '../dist/cabin-aim.js';
import {doorMotion,DOOR_TIME} from '../dist/car-door.js';
import {doorFrame,doorGrip} from '../dist/door-hardware.js';
import {fitDoorPose} from '../dist/car-door-pose.js';
import {steeringGrip} from '../dist/hand-poses.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {qrot} from '../dist/body.js';
import {measureCabin,fitCabinPose,rimPoint} from '../dist/cabin-fit.js';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {createHuman} from '../dist/human.js';
import {Vector3,DataUtils,Quaternion,Euler} from '../dist/vendor/three.module.min.js';
import {limbFit} from '../dist/limb-fit.js';
import {writeSkinRow} from '../dist/human-crowd.js';
const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url));
const binary=name=>Uint8Array.from(read(name)).buffer;
const meta=JSON.parse(read('motion.json'));
const motion=writeMovements(createMotion(meta,new Int16Array(binary('motion.bin'))));
const human=createHuman(JSON.parse(read('human/human.json')),binary('human/body.bin'),
 binary('human/parts.bin'),meta,name=>binary('human/'+name+'.bin'));
import {designFor} from '../dist/vehicle-designs.js';
import {generateVehicle,EXTERIOR_PARTS} from '../dist/vehicle-generator.js';
import {exteriorSupport} from '../dist/vehicle-assets.js';
const roster=[['Chevrolet','Corvette',2024,'coupe'],['Ford','Mustang',2023,'coupe'],['Honda','Civic',2020,'sedan'],['Toyota','Camry',2019,'sedan'],['Toyota','RAV4',2018,'suv'],['Ford','F-150',2022,'pickup'],['Nissan','NV200',2018,'minivan'],['Mercedes-Benz','Sprinter',2018,'van'],['Porsche','911',2022,'coupe'],['Mazda','MX-5',2016,'coupe'],['Mazda','MX-5',1990,'coupe'],['Ford','Mustang Convertible',2021,'coupe'],['MINI','Cooper Convertible',2019,'coupe'],['Porsche','911 Cabriolet',2020,'coupe'],['MINI','Cooper',2016,'hatchback'],['Ford','F-250',1999,'pickup'],['Hummer','H2',2003,'suv'],['Land Rover','Defender',1990,'suv']];

// Measure the posed skin against the same triangles that form the roof
// and glass, including the rounding in the crowd shader's half-float rows.
function clearance(body,pose,profile,drop,passenger,rear,shell){
  const {rig,pieces}=body,world=[],rows=new Uint16Array(12*rig.bones.length);
  writeSkinRow(rig,pose,rig.bones.map((_,i)=>i),world,rows,0);
  const m=Float32Array.from(rows,DataUtils.fromHalfFloat);
  const hip=world[rig.index.get('pelvis')].p;
  const x=(passenger?-1:1)*profile.sx*.39-hip[0],y=profile.y+drop-hip[1],z=profile.z-(rear?.76*profile.sz:0)-hip[2];
  let gap=Infinity,n=0;
  for(const {position:p,skinIndex:I,skinWeight:W} of pieces){
    for(let i=0,j=0;i<p.length;i+=3,j+=4){
      if(p[i+1]<rig.height*.84)continue;
      let a=x,b=y,c=z;
      for(let k=j;k<j+4;k++){
        if(!W[k])continue;
        const o=I[k]*12;
        a+=W[k]*(m[o]*p[i]+m[o+1]*p[i+1]+m[o+2]*p[i+2]+m[o+3]);
        b+=W[k]*(m[o+4]*p[i]+m[o+5]*p[i+1]+m[o+6]*p[i+2]+m[o+7]);
        c+=W[k]*(m[o+8]*p[i]+m[o+9]*p[i+1]+m[o+10]*p[i+2]+m[o+11]);
      }
      // The roof test shoots straight down. In an open car that ray
      // reaches the underbody. Check head space to the frame and deck
      // in the direction of travel instead.
      if(shell.aperture){
        const {front,back,width}=shell.aperture;
        // Ducking can carry the crown under the sloped windshield, but
        // it must remain below the actual triangles and the header lip.
        const under=(shell.top(a,c+.024)??0)-b-.05;
        gap=Math.min(gap,Math.max(front-c,under),c-back,width-Math.abs(a));
      }else gap=Math.min(gap,(shell.top(a,c)??0)-b);
      n++;
    }
  }
  assert.ok(n>300);
  return gap;
}

test('the roof and sloping glass clear short and tall drivers, leaning drivers and both passenger rows',()=>{
  const bodies=[1.55,1.76,2.02,2.15].map(height=>human.build({height},{detail:'near'}));
  for(const model of roster){
    const spec=designFor(...model),car=generateVehicle(spec),shell=exteriorSupport(car.body);
    if(car.layout.openTop){
      const {seatZ,singleCab,width}=car.layout;
      const position=car.body.attributes.position,panels=car.body.userData.panels;
      let edge=Infinity;
      for(let i=0;i<panels.length;i++)if(EXTERIOR_PARTS[panels[i]]==='windshield')
        for(let j=0;j<3;j++)edge=Math.min(edge,position.getZ(car.body.index.getX(3*i+j)));
      assert.ok(Number.isFinite(edge));
      shell.aperture={front:edge-.073,back:seatZ-(singleCab?.39:1.06),width:width-.12};
    }
    const profile=measureCabin(car.body,car.layout);
    assert.equal(measureCabin(car.body,car.layout),profile);
    for(const body of bodies){
      const {rig}=body;
      for(const [clip,t,rear] of [['drive',.1,false],['sit',.4,false],['sit',.4,true],['driveDuck',.56,false],['driveDuck',1,false]]){
        if(rear && car.layout.singleCab)continue;
        const passenger=clip==='sit',duck=clip==='driveDuck'?t:0;
        const pose=fitPose(motion,rig,motion.sample(clip,t));
        const drop=fitCabinPose(rig,pose,profile,{passenger,rear,duck});
        const gap=clearance(body,pose,profile,drop,passenger,rear,shell);
        const where=[model[1],rig.height,clip,t,rear].join(' ');
        assert.ok(gap>.008,where+' gap '+gap);
        const arm=limbFit(rig,pose),hip=arm.frame(rig.index.get('pelvis')).p;
        for(const side of ['l','r']){
          const foot=arm.frame(rig.index.get('foot_'+side)).p.sub(hip);
          assert.ok(foot.y+profile.y+drop>.11 && foot.z>.27,where+' foot '+foot.toArray());
        }
      }
    }
  }
});

test('both hands turn with the rim without folding the wrists or pushing the elbows through the doors',()=>{
  const bodies=[1.55,1.76,2.02].map(height=>human.build({height},{detail:'near'}).rig);
  for(const model of [roster[0],roster[2],roster[3],roster[4],...roster.slice(-3),['Ford','Transit',2020,'van']]){
    const car=generateVehicle(designFor(...model));
    const profile=measureCabin(car.body,car.layout);
    for(const rig of bodies)for(const turn of [-1.62,-1.17,-.82,-.4,0,.37,.79,1.14,1.62]){
      const pose=fitPose(motion,rig,motion.sample('drive',.3));
      const drop=fitCabinPose(rig,pose,profile,{turn});
      const fit=limbFit(rig,pose),hip=fit.frame(rig.index.get('pelvis')).p;
      for(const side of ['l','r']){
        const wrist=fit.frame(rig.index.get('hand_'+side));
        const elbow=fit.frame(rig.index.get('lowerarm_'+side));
        const hand=wrist.p.clone().add(new Vector3(...qrot(wrist.q,steeringGrip(rig,side).offset))).sub(hip);
        const rim=rimPoint(new Vector3(),side,turn);
        rim.y-=.56;rim.multiply(new Vector3(profile.sx,profile.sy,profile.sz));rim.y-=drop;
        const where=[model[1],rig.height,turn,side].join(' ');
        assert.ok(hand.distanceTo(rim)<.015,where+' gap '+hand.distanceTo(rim));
        const forearm=wrist.p.clone().sub(elbow.p).normalize();
        const flex=forearm.angleTo(new Vector3(...qrot(wrist.q,[0,1,0])));
        assert.ok(flex<1.14,where+' wrist flexion '+flex);
        assert.ok(elbow.p.x-hip.x+.39*profile.sx<car.layout.width-.14,where+' left door');
      }
    }
  }
});

test('a driver reaches both pulls, clears the rocker and ducks through the open panel',()=>{
  const up=new Vector3(0,1,0);
  const bodies=[1.55,1.76,2.02].map(height=>human.build({height},{detail:'near'}).rig);
  for(const model of [roster[0],roster[2],['Toyota','Sienna',2022,'minivan'],['Ford','F-250',2022,'pickup']]){
    const car=generateVehicle(designFor(...model)),cabin=measureCabin(car.body,car.layout);
    const carDetail=()=>({...car.layout,driver:{userData:{cabin}}});
    for(const rig of bodies)for(const side of [-1,1])for(const exit of [false,true]){
      const f=doorFrame({carDetail},{},side);
      const kind=exit?'getOut':'door',T=DOOR_TIME[kind]+f.cross;
      const move={access:f,kind,T};
      Object.assign(f,{exit,end:{x:2.2*side,z:0},angle:side*(exit?1.52:-1.18),start:{x:1.78*side,z:-.64}});
      const crossed=new Set();
      for(let i=0;i<=40;i++){
        const u=i/40;
        move.t=exit?T-u*DOOR_TIME.getOut:u*DOOR_TIME.door;
        const m=doorMotion(move),pose=fitPose(motion,rig,motion.sample('idle',0));
        fitDoorPose(motion,rig,pose,move,0);
        const frame=limbFit(rig,pose);
        const at=(name,offset)=>{
          const {p,q}=frame.frame(rig.index.get(name));
          if(offset)p.add(new Vector3(...qrot(q,offset)));
          return p.applyAxisAngle(up,m.yaw).add(new Vector3(m.x,0,m.z));
        };
        const label=[model[1],rig.height,side,kind,u].join(' ');
        if(u===.2 || u===.6){
          const hand=side*(u<.5 && exit?-1:1)>0?'l':'r';
          const grip=at('hand_'+hand,steeringGrip(rig,hand).offset);
          const error=grip.distanceTo(doorGrip(f,m.open,u>.5));
          assert.ok(error<.046,label+' pull gap '+error);
        }
        const head=at('Head');
        if(Math.abs(side*head.x-f.w)<.11){
          crossed.add('head');
          assert.ok(head.z>f.latch+.08 && head.z<f.hinge-.065,label+' doorway');
          assert.ok(head.y+.192*rig.height/1.76<f.h,label+' header');
        }
        for(const suffix of ['l','r']){
          const foot=at('foot_'+suffix);
          if(Math.abs(side*foot.x-f.w)<.075){
            crossed.add(suffix);
            assert.ok(foot.y>f.h*.19+.095*rig.height/1.76,label+' rocker');
          }
          const knee=at('calf_'+suffix);
          const x=side*knee.x-f.w,z=f.hinge-knee.z;
          const sin=Math.sin(1.08*m.open),cos=Math.cos(1.08*m.open);
          const d=Math.max(0,Math.min(x*sin+z*cos,f.hinge-f.latch));
          assert.ok(Math.hypot(x-sin*d,z-cos*d)>.065,label+' knee');
        }
      }
      assert.equal(crossed.size,3,model[1]+' both feet and head pass through the opening');
    }
  }
});

test('the driver keeps one grip through the turn while the other follows the view from either row',()=>{
  const rigs=[1.55,1.76,2.02].map(height=>human.build({height},{detail:'near'}).rig);
  const mount=new Quaternion().setFromEuler(new Euler(-1.385,0,Math.PI));
  for(const model of [roster[0],roster[2],roster[4],roster[9],roster[11]]){
    const car=generateVehicle(designFor(...model));
    const profile=measureCabin(car.body,car.layout);
    for(const rig of rigs)for(const turn of [-1.54,0,1.54])for(const heading of [-1.8,-.8,0,.8,1.8])for(const seat of [0,1,2]){
      const passenger=seat!==0,rear=seat===2;
      const pose=fitPose(motion,rig,motion.sample(passenger?'sit':'drive',.3));
      fitCabinPose(rig,pose,profile,{turn,passenger,rear});
      const arm=limbFit(rig,pose),left=rig.index.get('hand_l'),right=rig.index.get('hand_r');
      const grip=arm.frame(left),pitch=.16;
      seatGrip(rig,pose,mount,heading,pitch,1,!passenger);
      const where=[model[1],rig.height,turn,seat,heading].join(' ');
      const gap=grip.p.distanceTo(arm.frame(left).p);
      if(!passenger)assert.ok(gap<.02,where+' contact '+gap);
      const gun=new Quaternion().fromArray(arm.frame(right).q).multiply(mount);
      const axis=new Vector3(0,0,1).applyQuaternion(gun);
      const aim=new Vector3(0,0,1).applyEuler(new Euler(pitch,heading,0,'YXZ'));
      assert.ok(aim.distanceTo(axis)<.0001,where+' barrel');
      assert.ok(arm.frame(right).p.distanceTo(arm.frame(rig.index.get('Head')).p)>.19,where+' clear face');
    }
  }
});

test('the driving view blends into its sightline and releases it without moving the driver',()=>{
  for(const hz of [20,60,120]){
    const aim=new CabinAim(),p={mode:'drive',vehicleId:123,angle:-.66};
    const eye=new Vector3(1,2.45,-7);
    for(let i=0;i<hz;i++)aim.step(p,true,true,1/hz);
    const look=new Vector3(1,1.1,0);
    aim.pitch=-.1;
    aim.target(look,eye,Math.PI/2);
    assert.ok(look.distanceTo(new Vector3(8,2.45+7*Math.tan(.1),-7))<.001);
    assert.equal(p.angle,-.66);
    for(let i=0;i<hz;i++)aim.step(p,true,false,1/hz);
    assert.equal(aim.amount,0);
    assert.equal(aim.raised,false);
    aim.step({...p,duckAmount:.6},true,true,.1);
    assert.equal(aim.active,false);
  }
});
