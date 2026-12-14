import {steeringGrip} from '../dist/hand-poses.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {qrot} from '../dist/body.js';
import {measureCabin,fitCabinPose,rimPoint} from '../dist/cabin-fit.js';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {createHuman} from '../dist/human.js';
import {Vector3,DataUtils} from '../dist/vendor/three.module.min.js';
import {limbFit} from '../dist/limb-fit.js';
import {writeSkinRow} from '../dist/human-crowd.js';
const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url));
const binary=name=>Uint8Array.from(read(name)).buffer;
const meta=JSON.parse(read('motion.json'));
const motion=writeMovements(createMotion(meta,new Int16Array(binary('motion.bin'))));
const human=createHuman(JSON.parse(read('human/human.json')),binary('human/body.bin'),
 binary('human/parts.bin'),meta,name=>binary('human/'+name+'.bin'));
import {designFor} from '../dist/vehicle-designs.js';
import {generateVehicle} from '../dist/vehicle-generator.js';
import {exteriorSupport} from '../dist/vehicle-assets.js';
const roster=[['Chevrolet','Corvette',2024,'coupe'],['Ford','Mustang',2023,'coupe'],['Honda','Civic',2020,'sedan'],['Toyota','Camry',2019,'sedan'],['Toyota','RAV4',2018,'suv'],['Ford','F-150',2022,'pickup'],['Nissan','NV200',2018,'minivan'],['Mercedes-Benz','Sprinter',2018,'van'],['Porsche','911',2022,'coupe'],['Mazda','MX-5',2016,'coupe'],['MINI','Cooper',2016,'hatchback'],['Ford','F-250',1999,'pickup'],['Hummer','H2',2003,'suv'],['Land Rover','Defender',1990,'suv']];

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
      gap=Math.min(gap,(shell.top(a,c)??0)-b);n++;
    }
  }
  assert.ok(n>300);
  return gap;
}

test('the roof and sloping glass clear short and tall drivers, leaning drivers and both passenger rows',()=>{
  const bodies=[1.55,1.76,2.02,2.15].map(height=>human.build({height},{detail:'near'}));
  for(const model of roster){
    const car=generateVehicle(designFor(...model)),shell=exteriorSupport(car.body);
    const profile=measureCabin(car.body,car.layout);
    assert.equal(measureCabin(car.body,car.layout),profile);
    for(const body of bodies){
      const {rig}=body;
      for(const [clip,t,rear] of [['drive',.1,false],['sit',.4,false],['sit',.4,true],['driveDuck',.56,false],['driveDuck',1,false]]){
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
