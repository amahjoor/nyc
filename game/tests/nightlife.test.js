import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {planRoom,buildRoom} from '../dist/interiors.js';
import {shutIn} from '../dist/service-way.js';
import {populateShop,counterPath} from '../dist/shop-life.js';
import {wallPhotos} from '../dist/shop-prints.js';
import {createRig} from '../dist/body.js';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {mixRecords,danceStep} from '../dist/music-motion.js';
import {Matrix4} from '../dist/vendor/three.module.min.js';
import {limbFit} from '../dist/limb-fit.js';
import {createClubDance} from '../dist/club-dance.js';
import {nightRoom} from '../dist/nightlife.js';

const houses=[['pub','McSorleys','alehouse'],['bar','Sports Bar','league'],['bar','Clover','listening'],
  ['bar','Wine Bar','cellar'],['bar','Jazz','cabaret'],['club','Social Club','social'],
  ['bar','House Of Yes','dance'],['club','Disco','dance']];
function plan(kind,name,width,depth,hand=1){
  return planRoom({x:0,z:0,nx:0,nz:1,tx:hand,tz:0,width,skew:hand*.41,
    returns:[{side:1,length:2.354}],place:{kind,name,x:0,z:0}},(_,z)=>z>=-depth);
}
test('bars fit their taps, music and kitchen around the working aisle on either hand',()=>{
  assert.equal(nightRoom({kind:'bar'},1<<13),'corner');
  assert.equal(nightRoom({kind:'club'},2<<13),'loft');
  for(const [kind,name,style] of houses)for(const h of [-1,1])for(const [w,d] of [[4,4],[5.3,6],[5.81,8],[7,14]]){
    const r=plan(kind,name,w,d,h),f=r.finish;
    const label=[name,h,w,d].join(' ');
    assert.equal(f.night,style,label);
    assert.ok(counterPath(r)&&!shutIn(r).length,label);
    assert.ok(r.things.some(t=>t.shape==='serviceDesk'),label);
    const taps=r.things.find(t=>t.shape==='draftTaps');
    assert.ok(taps && Math.abs(taps.b-r.register.b)>.24,label);
    if(f.stage){
      assert.ok(r.staff.some(s=>s.role==='dj'),label);
      assert.ok(r.things.some(t=>t.shape==='djDeck'),label);
    }
    if(style==='alehouse')assert.ok(r.seats.length,label);
    for(const picture of wallPhotos(r).prints){
      assert.ok(picture.b-picture.h/2>2.354 && picture.b+picture.h/2<r.depth,label);
      assert.ok(picture.tile>=0&&picture.tile<=11,label);
    }
    if(w===7 && h===1){
      const g=buildRoom(r,0);
      try{
        const mesh=g.getObjectByName('Joinery, furniture and merchandise');
        const a=mesh.geometry.attributes.position.array;
        assert.ok(a.every(Number.isFinite) && mesh.geometry.index.count/3<85000);
        if(style==='listening'||style==='dance'){
          const before=a.slice();
          g.userData.turnFixtures(.47);
          let changed=0;
          for(let i=0;i<a.length;i+=3){
            if(a[i]===before[i]&&a[i+2]===before[i+2])continue;
            assert.ok(a[i+1]===before[i+1]&&a[i+1]>.97);
            changed++;
          }
          assert.ok(changed>8 && changed<2000);
        }
      }finally{g.userData.dispose();}
    }
  }
});

const meta=JSON.parse(readFileSync(new URL('../dist/motion.json',import.meta.url)));
const data=readFileSync(new URL('../dist/motion.bin',import.meta.url));
const motion=writeMovements(createMotion(meta,new Int16Array(data.buffer,data.byteOffset,data.byteLength/2)));

test('DJ reaches both decks and channel strips without twisting the wrist on a skew lot',()=>{
  for(const h of [-1,1]){
    const room=plan('club','Disco',7,14,h);
    const view={plan:room,actors:[],floor:13,occupied:new Set()};
    populateShop(view);
    const person=view.actors.find(a=>a.dj);
    assert.ok(person && view.clerk && person!==view.clerk);
    const dance=view.actors.filter(a=>a.dancing);
    assert.ok(dance.length>=2 && dance.every(a=>a.dancing.bpm===person.dj.bpm));
    const matrix=new Matrix4().makeRotationY(person.heading).setPosition(person.x,person.y,person.z);
    const rig=createRig(meta,{height:h>0?1.52:1.92}),work={q:[],pelvis:[0,0,0]};
    for(let i=0;i<162;i++){
      const time=i/20,p=fitPose(motion,rig,motion.sample('idle',time),work);
      const hands=mixRecords(rig,p,person.dj,matrix,time);
      for(const {goal,actual} of hands)assert.ok(actual.distanceTo(goal)<.019);
      const chain=limbFit(rig,p),joint=name=>chain.frame(rig.index.get(name)).p;
      for(const s of ['l','r']){
        const w=joint('hand_'+s),e=joint('lowerarm_'+s),tip=joint('middle_03_'+s);
        assert.ok(w.y>1.14 && w.clone().sub(e).angleTo(tip.sub(w))<.838);
      }
    }
  }
});

test('dance weight shifts have a support foot and soften the elbow through high accents',()=>{
  const rig=createRig(meta,{height:1.76}),work={q:[],pelvis:[0,0,0]};
  const format={bpm:120,energy:1,lead:1,delay:.16,style:0};
  for(let style=0;style<=2;style++){
    let last,high=0;
    for(let i=0;i<=240;i++){
      const t=i/30,p=fitPose(motion,rig,motion.sample('idle',t),work);
      danceStep(rig,p,{...format,style},t);
      const chain=limbFit(rig,p);
      const feet=['foot_l','foot_r'].map(name=>{
        const j=rig.index.get(name);
        return chain.frame(j).p.y-rig.world[j].p[1];
      });
      assert.ok(Math.abs(Math.min(...feet))<.002);
      high=Math.max(high,...feet);
      if(last)for(const [j,q] of p.q.entries()){
        const dot=q.reduce((sum,n,k)=>sum+n*last[j][k],0);
        assert.ok(Math.abs(dot)>.977,rig.bones[j].name+' at '+t);
      }
      last=p.q.map(q=>q.slice());
    }
    assert.ok(high>.048);
  }
});

test('regulars get individual drink positions and take turns at their own pace',()=>{
  let seats=0;
  for(const [kind,name] of houses)for(const hand of [1,-1]){
    const room=plan(kind,name,7,14,hand);
    const view={plan:room,actors:[],occupied:new Set(),floor:12.027};
    populateShop(view);
    const times=new Set();
    for(const actor of view.actors.filter(a=>a.tableGlass)){
      const g=actor.tableGlass;
      assert.ok(actor.sitting && actor.carry.startsWith('drink-'));
      assert.ok(Math.hypot(g.x-actor.x,g.z-actor.z)<.79);
      assert.ok(g.y>view.floor+.6 && g.y<view.floor+1.12);
      assert.ok(g.interval>g.duration*2 && g.offset>=0 && !times.has(g.offset));
      times.add(g.offset);
      seats++;
    }
  }
  assert.ok(seats>28);
});

test('the player joins the local set, follows the live beat and releases the pose on movement',()=>{
  const room=plan('club','Disco',8,12);
  const view={plan:room,actors:[],floor:3,occupied:new Set()};
  populateShop(view);
  const sim={room:{...room,a:0,b:5},player:{mode:'walk',speed:0},doorway:view,elapsed:30};
  const dance=createClubDance(),rig=createRig(meta,{height:1.79}),pose={q:[],pelvis:[0,0,0]};
  const hand=rig.index.get('hand_l');
  const musician=view.actors.find(a=>a.dj);
  function frame(){
    fitPose(motion,rig,motion.sample('idle',0),pose);
    dance.apply(sim,rig,pose,1/40,true);
    assert.ok(pose.pelvis.every(Number.isFinite));
    assert.ok(pose.q.every(q=>Math.abs(Math.hypot(...q)-1)<.001));
    return limbFit(rig,pose).frame(hand).p.clone();
  }
  const idle=frame();
  assert.ok(dance.toggle(sim));
  for(let i=0;i<25;i++)frame();
  musician.dj.beat=10;
  const first=frame();
  assert.ok(first.distanceTo(idle)>.1);
  musician.dj.beat=11;
  assert.ok(frame().distanceTo(first)>.08);
  sim.player.speed=1.5;
  for(let i=0;i<15;i++)frame();
  assert.equal(dance.playing,false);
  assert.ok(frame().distanceTo(idle)<.001);
  sim.player.speed=0;
  sim.room.b=.8;assert.equal(dance.toggle(sim),false);
  sim.room.b=5;sim.seat={};assert.equal(dance.toggle(sim),false);
  sim.seat=null;assert.ok(dance.toggle(sim));
  sim.player.armed=true;frame();
  assert.equal(dance.playing,false);
  sim.player.armed=false;musician.escape={};
  assert.equal(dance.toggle(sim),false);
});
