import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {fitStreetPhone,phoneOverDrink} from '../dist/street-phone.js';
import {coffeeVessel} from '../dist/drink-motion.js';
import {scrollPage} from '../dist/handset-scroll.js';
import {readingPoint} from '../dist/reader-attention.js';
import {messages} from '../dist/handset-text.js';
import {qmul,qinv,qrot} from '../dist/body.js';
import {limbFit} from '../dist/limb-fit.js';
import {seatSupport,previewSeats} from '../dist/seating.js';
import {seatedRest} from '../dist/seated-rest.js';
import {seatedCheck} from '../dist/seated-phone.js';
import {atTable} from '../dist/dining.js';
import {handProbe} from './hand-probe.js';

const glass=.00756;

test('a handset passes between a tall and a short pedestrian at one shared world position',()=>{
  const build=handProbe('idle');
  for(const [member,height] of [[8,1.61],[18,1.86],[35,1.75]]){
    build(member)(.52,new Matrix4(),(rig,pose)=>{
      const point=[.012,1.17,.406],scale=height/rig.height;
      const held=fitStreetPhone(rig,pose,{seed:.33,time:.52,lift:.72,typing:0,grasp:1,goal:point},scale);
      assert.ok(held.position.clone().multiplyScalar(scale).distanceTo(new Vector3(...point))<.022);
    },()=>{});
  }
});

function probeScreen(probe,scale,cue,check){
  let device,rotation;
  probe(cue.time,new Matrix4(),(rig,pose)=>{
    device=fitStreetPhone(rig,pose,cue,scale);
    assert.ok(device.left.actual.distanceTo(device.left.goal)<.001);
    rotation=device.rotation.clone().invert();
  },(name,p,corner)=>{
    p.sub(device.position).multiplyScalar(scale).applyQuaternion(rotation);
    check(name,p,corner);
  });
  return device.screen;
}

test('the display dims against the ear and wakes up when lowered to reading height',()=>{
  const probe=handProbe('idle')(8);
  const screen=(call,lift=1)=>{
    let strength;
    probe(2,new Matrix4(),(rig,pose)=>{
      const device=fitStreetPhone(rig,pose,{time:2,seed:.36,typing:0,call,lift});
      strength=1+Math.min(0,device.screen[2]);
    },()=>{});
    return strength;
  };
  const brightness=[0,.4,.64,.8,1,.64,0].map(call=>screen(call));
  assert.deepEqual(brightness.map(v=>Math.round(v*100)),[100,100,50,0,0,50,100]);
  assert.equal(screen(0,.28),0);
});

test('the holding hand spans the case without obscuring the active display',()=>{
  const body=handProbe('idle');
  for(const id of [1,8,16,45,54,7019,83003,23064]){
    const probe=body(id);
    for(const scale of [.91,1,1.09]){
      let bottom=Infinity,contact=Infinity,thumb=Infinity;
      const rail={index:Infinity,middle:Infinity,ring:Infinity,pinky:Infinity};
      probeScreen(probe,scale,{time:2,seed:.36,typing:1,lift:1},(name,{x,y,z})=>{
        if(!name.endsWith('_l'))return;
        assert.ok(Math.abs(x)>=.0337 || Math.abs(y)>=.072 || z<glass-.001,name+' covers screen');
        const gap=Math.max(0,Math.abs(x)-.0365,Math.abs(y)-.0755,-.002-z,z-glass);
        if(name==='thumb_03_l')thumb=Math.min(thumb,gap);
        // The player's frame is a little thicker than the crowd prop.
        const digit=name.split('_')[0];
        if(name===digit+'_03_l' && digit in rail){
          const pad=Math.max(Math.abs(x)-.0372,Math.abs(y)-.0746,-.0047-z,z-.0052);
          rail[digit]=Math.min(rail[digit],pad);
        }
        if(name.startsWith('pinky'))bottom=Math.min(bottom,gap);
        contact=Math.min(contact,gap);
      });
      for(const [digit,depth] of Object.entries(rail)){
        assert.ok(depth<.0011 && depth>-.0026,[id,scale,digit,depth].join(' '));
      }
      assert.ok(contact<.001 && bottom<.003);
      assert.ok(thumb<.0012,[id,scale,'thumb gap',thumb].join(' '));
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

test('a café guest draws the tapping hand back before raising it past the table edge',()=>{
  // Near edge, underside and top in metres relative to the cushion,
  // from café two-tops, breakfast booths and high shared tables.
  for(const [clip,id,scale,edge,under,top] of [
    ['seatChair',14,1,.312,.225,.286],
    ['seatChair',23064,1.09,.312,.225,.286],
    ['seatBooth',23064,1.09,.347,.229,.29],
    ['seatStool',7019,.91,.309,.214,.275],
  ]){
    const seat=previewSeats[clip],support=seatSupport(seat,scale,true);
    const probe=handProbe(clip,support)(id),matrix=new Matrix4().makeScale(scale,scale,scale);
    const visit={recess:{start:0,end:7},phoneBreak:{start:0,end:7,duration:7,hash:3<<9},view:{}};
    const look={height:1.72*scale,member:id},actor={look,seat,visit};
    let last,crossed=false;
    for(let i=1;i<210;i++){
      const t=visit.view.lastServiceTime=i/30;
      const cue=seatedCheck(actor,look,t);
      support.rest=seatedRest(actor,t,3,cue);
      let gap=1;
      probe(t,matrix,(rig,pose)=>{
        fitStreetPhone(rig,pose,cue,scale);
        const joint=rig.index.get('hand_r'),q=pose.q[joint];
        const angle=2*Math.acos(Math.min(1,Math.abs(qmul(qinv(rig.bones[joint].q),q)[3])));
        assert.ok(angle<1.5,[clip,t,'wrist angle',angle].join(' '));
        const wrist=limbFit(rig,pose).frame(joint).p;
        if(last)assert.ok(wrist.distanceTo(last)*scale<.119,[clip,t,'wrist speed'].join(' '));
        last=wrist;
      },(name,{y,z})=>{
        if(y>=under && y<=top)gap=Math.min(gap,edge-z);
        if(z>edge && y>top && name.endsWith('_r'))crossed=true;
      });
      assert.ok(gap>0,[clip,t,'hand in table',gap].join(' '));
    }
    assert.ok(crossed);
  }
});

test('on short and tall seats the skinned index pad follows both directions of scroll',()=>{
  for(const [id,scale,clip] of [[1,1,'seatChair'],[7019,.91,'seatStool'],[23064,1.09,'seatBooth']]){
    const probe=handProbe(clip)(id);
    for(const rhythm of [.121,.336,.829]){
      let touches=0;
      for(let i=36;i<236;i+=2){
        const time=i/23;
        if(scrollPage(time,rhythm).contact<1)continue;
        const cue={seated:true,mode:'scroll',rhythm,time,seed:.31,lift:1,typing:1};
        const finger=[];
        const [u,v,contact,panel]=probeScreen(probe,scale,cue,(name,{x,y,z})=>{
          if(name==='index_03_r')finger.push({x,y,z});
          else if(name.endsWith('_r') && Math.abs(x)<.0337 && Math.abs(y)<.072)assert.ok(z>glass,name);
        });
        const gap=Math.min(...finger.map(({x,y,z})=>Math.hypot(x-(u-.5)*.0674,y-(v-.5)*.144,z-glass)));
        assert.ok(gap<.0025,[id,time,gap].join(' '));
        assert.equal(contact,1);
        assert.equal(panel,scrollPage(time,rhythm).panel);
        touches++;
      }
      assert.ok(touches>=12);
    }
  }
});

test('the reader meets a visitor’s eye across a table and the tilted phone stays above its edge',()=>{
  for(const [id,k,clip] of [[1,1,'seatChair'],[7019,.91,'seatStool'],[23064,1.09,'seatBooth']]){
    const seat=previewSeats[clip],support=seatSupport(seat,k,true);
    const probe=handProbe(clip,support)(id),matrix=new Matrix4().makeScale(k,k,k);
    for(const yaw of [-1.02,-.51,0,.55,1.02])for(const pitch of [-.38,-.27,.19]){
      const t=2.44,glance={yaw,pitch,head:1,eyes:1};
      const cue={mode:'scroll',rhythm:.63,seed:.422,time:t,seated:true,lift:1,typing:1,glance};
      probe(t,matrix,(rig,pose)=>{
        const phone=fitStreetPhone(rig,pose,cue,k);
        const j=rig.index.get('Head'),h=limbFit(rig,pose).frame(j);
        const f=qrot(qmul(h.q,qinv(rig.bind[j].q)),[0,0,1]);
        assert.ok(Math.abs(Math.atan2(f[0],f[2])+phone.eyes.eyeYaw-yaw)<.002);
        assert.ok(Math.abs(Math.asin(-f[1])-phone.eyes.eyePitch-pitch)<.002);
        assert.ok(Math.abs(phone.eyes.eyeYaw)<.38 && Math.abs(phone.eyes.eyePitch)<.33);
        assert.ok(phone.position.y*k>.43);
      },(name,{y,z})=>{
        if(z>=.309)assert.ok(y>.29 || y<.214,[name,y,z]);
      });
    }
  }
});

test('reopened conversations keep the keyboard closed without another tap or smile',()=>{
  const probe=handProbe('seatChair')(16);
  for(const [thread] of messages.entries())for(const time of [1.4,3,5.6]){
    const cue={seated:true,mode:'read',thread,reread:true,time,seed:.31,lift:1,typing:0};
    probe(time,new Matrix4(),(rig,pose)=>{
      const {smile,screen}=fitStreetPhone(rig,pose,cue);
      assert.equal(smile,0);
      assert.equal(screen[2],0);
      assert.equal(screen[3],2+32*(thread%2)+27);
    },()=>{});
  }
});

// Project a ray from between the eyes onto the actual posed glass.
function traceRead(rig,pose,device,scale,point){
  const index=rig.index.get('Head'),bind=rig.bind[index];
  const head=limbFit(rig,pose).frame(index);
  const world=qmul(head.q,qinv(bind.q));
  const toGlass=device.rotation.clone().invert();
  const {readX,readY}=device.eyes;
  const look=qrot(world,[readX,readY,1]);
  const ray=new Vector3(...look).applyQuaternion(toGlass);
  const offset=[0,rig.iris[1],rig.iris[2]].map((v,i)=>v-bind.p[i]);
  const eye=new Vector3(...qrot(world,offset)).add(head.p).sub(device.position)
    .multiplyScalar(scale).applyQuaternion(toGlass);
  const hit=eye.addScaledVector(ray,(glass-eye.z)/ray.z);
  const x=(point[0]/352-.5)*.0674,y=(.5-point[1]/740)*.144;
  return Math.hypot(x-hit.x,y-hit.y);
}

test('the gaze target fits inside the eye rotation limits down to the bottom row of keys',()=>{
  for(const [id,scale,clip,seed] of [[16,1,'seatChair',.797],[7019,.91,'seatStool',.112],
    [5,1,'seatBooth',.935],[23064,1.09,'seatChair',.563]]){
    const probe=handProbe(clip)(id);
    for(const [thread,{taps,delay}] of messages.entries()){
      const send=taps.at(-1).at;
      for(const time of [...taps.map(key=>key.at),send+.67,send+delay+.57]){
        const cue={time,typing:1,lift:1,mode:'text',thread,seated:true,seed};
        probe(time,new Matrix4(),(rig,pose)=>{
          const device=fitStreetPhone(rig,pose,cue,scale);
          const miss=traceRead(rig,pose,device,scale,readingPoint(cue));
          assert.ok(miss<.001,[id,thread,time,miss].join(' '));
        },()=>{});
      }
    }
  }
});

test('the phone and both hands clear a tall patio glass, including the pause to look up',()=>{
  const table={x:0,y:0,z:.58,heading:Math.PI/2,originalHeading:Math.PI/2,baseX:0,baseZ:.58};
  const seat={seatKind:'chair',seatHeight:.47,x:0,y:0,z:0,heading:0,baseX:0,baseZ:0,
    originalHeading:0,nx:1,nz:0,table};
  const guest={sitting:true,seat,carry:'drink-iced-coffee'};
  atTable(guest,0,.02,[],()=>{});
  const glass=new Vector3(guest.tableGlass.x,guest.tableGlass.y-seat.seatHeight,guest.tableGlass.z);
  const support=seatSupport(seat,1,true);
  const body=handProbe('seatChair',support);
  for(const [id,k] of [[4,1.09],[7019,.91],[23064,1.09]]){
    const check=body(id),matrix=new Matrix4().makeScale(k,k,k);
    Object.assign(support,seatSupport(seat,k,true));
    guest.look={height:1.72*k,member:id};
    for(const [mode,oneHand] of [['scroll',false],['text',false],['scroll',true]])for(const t of [.83,1.15,1.975,2.438,3.216,4.165]){
      const cue={time:t,rhythm:.37,mode,oneHand,thread:2,seated:true,atTable:true,seed:(id%11)/11,
        typing:1,lift:1,glance:mode==='text'?{head:1,eyes:1,yaw:-.8,pitch:-.31}:null};
      let gap=1;
      check(t,matrix,(rig,pose)=>{
        const rim=phoneOverDrink(glass,coffeeVessel(guest.carry),0,0,0,0);
        const phone=fitStreetPhone(rig,pose,cue,k,rim);
        const centre=phone.position.multiplyScalar(k);
        const inverse=phone.rotation.invert();
        for(let j=0;j<19;j++){
          const p=glass.clone().add(new Vector3(0,j*.009,0)).sub(centre).applyQuaternion(inverse);
          const d=Math.hypot(Math.max(0,Math.abs(p.x)-.037),Math.max(0,Math.abs(p.y)-.075),
            Math.max(0,Math.abs(p.z)-.007));
          assert.ok(d>.059);
        }
      },(name,p)=>{
        p.sub(glass);
        gap=Math.min(gap,Math.max(Math.hypot(p.x,p.z)-.046,-p.y,p.y-.168));
      });
      assert.ok(gap>.008,[id,k,t,gap].join(' '));
    }
  }
});

test('one-handed scrolling keeps the thumb pad on the moving page and the other hand on the lap',()=>{
  for(const [id,scale,clip] of [[1,1,'seatChair'],[7019,.91,'seatStool'],[23064,1.09,'seatBooth'],[50,1.16,'seatBench']]){
    const probe=handProbe(clip)(id);
    for(const rhythm of [.121,.57,.829]){
      let touches=0,previous;
      for(let i=13;i<188;i++){
        const time=i/18;
        const swipe=scrollPage(time,rhythm);
        if(swipe.contact===0 && i%11){previous=null;continue;}
        const cue={seated:true,mode:'scroll',oneHand:true,rhythm,time,seed:.42,lift:1,typing:1};
        let pad,nail;
        let other=1,lowest=1;
        const [u,v,contact,panel]=probeScreen(probe,scale,cue,(bone,p,corner)=>{
          if(corner===10655)pad=p;
          if(corner===10737)nail=p;
          if(bone.endsWith('_r'))other=Math.min(other,p.length());
          if(bone.startsWith('thumb') && bone.endsWith('_l') && Math.abs(p.x)<.0365){
            lowest=Math.min(lowest,p.z);
          }
        });
        assert.equal(panel,swipe.panel);
        assert.equal(contact,swipe.contact);
        assert.ok(other>.19,'other hand close to the screen');
        assert.ok(lowest>glass-.0005,'thumb inside glass');
        if(!contact)assert.ok(lowest>glass+.004,'thumb never lifts');
        if(contact===1){
          const point=new Vector3((u-.5)*.0674,(v-.5)*.144,glass);
          // The back of the nail stays above the pad on both strokes.
          const gap=pad.distanceTo(point);
          assert.ok(gap<.0004,[id,time,gap].join(' '));
          assert.ok(nail.z>pad.z+.006);
          if(previous){
            assert.ok(Math.abs((v-previous.v)*740-(panel-previous.panel)*204)<.001);
          }
          previous={v,panel};
          touches++;
        }else previous=null;
      }
      assert.ok(touches>18);
    }
  }
});

test('a reader clears a bakery mug all the way from the lap, including the mirrored booth',()=>{
  const mug=coffeeVessel('mug'),table=.739,seatHeight=.451;
  for(const [id,scale,seatKind,clip] of [[36,.987,'booth','seatBooth'],[12,.981,'chair','seatChair']]){
    const support=seatSupport({seatKind,seatHeight},scale,true);
    const probe=handProbe(clip,support)(id),matrix=new Matrix4().makeScale(scale,scale,scale);
    for(const x of [.146,-.146]){
      const root=new Vector3(17,8+seatHeight,6),heading=1.002;
      const centre=new Vector3(x,table-seatHeight,.457);
      const mark=centre.clone().applyAxisAngle(new Vector3(0,1,0),heading).add(root);
      const rim=phoneOverDrink(mark,mug,root.x,root.y,root.z,heading);
      assert.ok(Math.abs(rim-(table-seatHeight+mug.height))<1e-5);
      assert.equal(phoneOverDrink(mark,mug,root.x,root.y,root.z,heading+Math.PI),0);
      for(const mode of ['scroll','text']){
        const levels=[.11,.32,.52,.69,.83,.91,.97,1,1,1,1,1,.92,.76,.54,.39,.15];
        for(const [j,lift] of levels.entries()){
          const time=j*.22,glance=j===10?{head:1,eyes:1,yaw:.74,pitch:-.18}:null;
          const cue={time,mode,thread:2,oneHand:mode==='scroll',seated:true,atTable:true,
            seed:.19,rhythm:.57,lift,typing:lift===1?1:0,glance};
          let gap=1;
          probe(time,matrix,(rig,pose)=>{
            const phone=fitStreetPhone(rig,pose,cue,scale,rim);
            const inverse=phone.rotation.invert();
            for(let k=0;k<9;k++){
              const q=centre.clone();q.y+=mug.height*k/8;
              q.sub(phone.position.clone().multiplyScalar(scale)).applyQuaternion(inverse);
              const d=Math.hypot(Math.max(0,Math.abs(q.x)-.037),Math.max(0,Math.abs(q.y)-.075),
                Math.max(0,Math.abs(q.z)-.007));
              assert.ok(d>mug.radius+.009);
            }
          },(name,p)=>{
            p.sub(centre);
            const bowl=Math.max(Math.hypot(p.x,p.z)-mug.radius,-p.y,p.y-mug.height);
            const handle=Math.hypot(Math.hypot(p.x-Math.sign(x)*.052,p.y-.044)-.023,p.z)-.006;
            gap=Math.min(gap,bowl,handle);
          });
          assert.ok(gap>.01,[id,mode,x,lift,gap].join(' '));
        }
      }
    }
  }
});
