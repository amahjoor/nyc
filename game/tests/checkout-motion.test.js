import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createMotion,fitPose} from '../dist/body-motion.js';
import {writeMovements} from '../dist/body-moves.js';
import {createHuman} from '../dist/human.js';
import {Matrix4,Vector3,DataUtils} from '../dist/vendor/three.module.min.js';
import {limbFit} from '../dist/limb-fit.js';
import {planRoom} from '../dist/interiors.js';
import {KIND} from '../dist/places.js';
import {populateShop} from '../dist/shop-life.js';
import {tillEntry,tillBeat} from '../dist/till-input.js';
import {fitCheckout} from '../dist/checkout-motion.js';
import {streetStance} from '../dist/street-stance.js';
import {writeSkinRow} from '../dist/human-crowd.js';
import {screenFrame,operator} from '../dist/checkout-panel.js';

const read=path=>readFileSync(new URL('../dist/'+path,import.meta.url));
const binary=name=>Uint8Array.from(read(name)).buffer;
const meta=JSON.parse(read('motion.json'));
const motion=writeMovements(createMotion(meta,new Int16Array(binary('motion.bin'))));
const human=createHuman(JSON.parse(read('human/human.json')),binary('human/body.bin'),
  binary('human/parts.bin'),meta,name=>binary('human/'+name+'.bin'));

const plan=(kind,name,width=7,deep=12,skew=0,side=1)=>planRoom({x:0,z:0,tx:side,tz:0,nx:0,nz:1,skew,width,returns:[{side:1,length:Math.min(3.1,deep)}],place:{kind,group:KIND[kind].group,name,x:0,z:0,id:kind}},(_,z)=>z>=-deep);

function worker(side,skew,height,name){
  const room=plan(name==='Ocean Fish'?'fishmarket':'butcher',name,7,12,skew,side);
  const view={plan:room,floor:5,actors:[]};populateShop(view);
  const {clerk}=view;clerk.look.height=height;
  const matrix=new Matrix4().makeRotationY(clerk.heading).setPosition(clerk.x,clerk.y,clerk.z);
  return {room,clerk,matrix,skew,floor:view.floor};
}

// Read the same half-precision skin matrices as the crowd shader and
// measure the actual finger vertices, including the pad beyond the last joint.
function skinPads({rig,pieces},s){
  const rows=new Uint16Array(12*rig.bones.length);
  const bone=rig.index.get('index_03_'+s),indices=rig.bones.map((_,i)=>i);
  const vertices=[];
  for(const {position:p,skinIndex:I,skinWeight:W} of pieces){
    for(let i=0,j=0;i<p.length;i+=3,j+=4){
      let include=false;
      for(let w=j;w<j+4;w++)if(I[w]===bone && W[w]>.12)include=true;
      if(include)vertices.push({i,j,p,I,W});
    }
  }
  return function pad(pose,matrix,centre,normal){
    const world=[];
    writeSkinRow(rig,pose,indices,world,rows,0);
    const raw=Float32Array.from(rows,DataUtils.fromHalfFloat);
    let low=Infinity,tip;
    for(const {i,j,p,I,W} of vertices){
      const xy=[];
      for(let k=0;k<3;k++){
        let v=0;
        for(let w=j;w<j+4;w++){
            const t=I[w]*12+k*4;
            if(W[w])v+=W[w]*(raw[t]*p[i]+raw[t+1]*p[i+1]+raw[t+2]*p[i+2]+raw[t+3]);
        }
        xy.push(v);
      }
      const offset=new Vector3(...xy).applyMatrix4(matrix).sub(centre);
      const h=offset.dot(normal);
      if(h<low){low=h;tip=offset;}
    }
    return {low,tip};
  };
}

function normalAt(room,floor){
  const screen=screenFrame(room,room.register,floor);
  const a=new Vector3(...screen.point(operator,0,0)),b=new Vector3(...screen.point(operator,1,0)),c=new Vector3(...screen.point(operator,1,1));
  return b.sub(a).cross(c.sub(a)).normalize();
}

test('skinned finger pads reach each lit key on both sides of the aisle',()=>{
  const contacts=new Set();
  for(const height of [1.45,1.58,1.76,2.05]){
    const body=human.build({height},{detail:'near'}),{rig}=body;
    const fingers={l:skinPads(body,'l'),r:skinPads(body,'r')};
    for(const side of [1,-1])for(const angle of [0,.222,-.242]){
      for(const name of ['Ocean Fish','Pinos','Dicksons Farmstand']){
        const {room,clerk,matrix,floor}=worker(side,angle,height,name);
        const normal=normalAt(room,floor);
        for(const [price,dur] of [[123.79,3.1],[64.58,3.52],[7,0]]){
          const e=tillEntry(room,floor,clerk,price,dur);
          if(!e)continue;
          const s=e.left?'l':'r';
          for(const [i,p] of e.points.entries()){
            e.age=e.first+e.gap*i;
            const beat=tillBeat(e,e.age);
            assert.equal(beat.key,e.buttons[i]);
            const time=2.35+e.age;
            const pose=fitPose(motion,rig,motion.sample('idle',time));
            const fit=fitCheckout(rig,pose,e,matrix,time);
            assert.ok(fit.actual.distanceTo(fit.goal)<.002);
            const {low,tip}=fingers[s](pose,matrix,new Vector3(...p),normal);
            assert.ok(Math.abs(low)<.004 && tip.length()<.011);
            contacts.add(height+s);
          }
        }
      }
    }
  }
  assert.equal(contacts.size,8);
});

test('the arm clears the checkout lip, the finger lifts between digits and the feet stay planted',()=>{
  for(const height of [1.58,1.76,1.91]){
    const {rig}=human.build({height},{detail:'far'});
    for(const side of [1,-1]){
      const {room,clerk,matrix,floor}=worker(side,0,height,'Dicksons Farmstand');
      const e=tillEntry(room,floor,clerk,19.93,3.8);
      if(!e)continue;
      const s=e.left?'_l':'_r';
      let last;
      for(let k=0;k<120;k++){
        const t=e.age=e.first-.8+.028*k;
        const pose=fitPose(motion,rig,motion.sample('idle',t+2.22));
        const base=fitPose(motion,rig,motion.sample('idle',t+2.22));
        streetStance(rig,base,t+2.22,0,false,1,{id:'idle'});
        fitCheckout(rig,pose,e,matrix,2.22+t);
        const arm=limbFit(rig,pose),idle=limbFit(rig,base);
        for(const name of ['foot_l','foot_r']){
          const i=rig.index.get(name);
          assert.ok(arm.frame(i).p.distanceTo(idle.frame(i).p)<.003);
        }
        for(const name of ['hand','index_03','middle_03','lowerarm']){
          const p=arm.frame(rig.index.get(name+s)).p;
          assert.ok(p.z<=.409 || p.y>=.944);
          if(name!=='index_03')continue;
          if(last)assert.ok(last.distanceTo(p)<.097);
          last=p;
        }
      }
      const between=tillBeat(e,e.first+e.gap*.5);
      assert.equal(between.key,null);
      assert.equal(between.lift,1);
    }
  }
});

test('an operator away from the desk never stretches back to the terminal',()=>{
  const {room,clerk,floor}=worker(-1,.182,1.68,'Pinos');
  clerk.z+=1.5;
  assert.equal(tillEntry(room,floor,clerk,19.99,4),null);
});
