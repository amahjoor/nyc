import test from 'node:test';
import assert from 'node:assert/strict';
import {createCrowd, dress, seeded} from '../dist/crowd.js';
import {loseBalance} from '../dist/pedestrian-balance.js';
import {pedestrianRadius} from '../dist/pedestrian-motion.js';

function pavement(){
  const path={id:'pavement',points:[[-60,2],[60,2]],normals:[[0,1]],length:120,lengths:[0,120],depth:6};
  const frame={walks:[path],focus:{x:0,z:0},hours:12,junctions:[],cars:[],time:0};
  const crowd=createCrowd({capacity:12,range:45,life:{crowding:()=>0},random:seeded(8)});
  function add(id,x=0,z=0){
    const p={id,x,z,y:0,run:path,s:x+60,way:1,lane:2,look:dress('casual',seeded(id)),state:'walk',
      time:0,wait:0,phase:0,clip:'walk',heading:Math.PI,sample:1,age:5,shove:[0,0],fights:false};
    crowd.people.push(p);
    return p;
  }
  return {crowd,add,tick(dt){frame.time+=dt;crowd.update(dt,frame);}};
}

test('ordinary scuffles can cost a step or lead to a fall and always permit recovery',()=>{
  const styles=new Set(),turns=new Set(),rises=new Set();
  for(const fps of [12,30,60])for(let id=1;id<=9;id++){
    const {crowd,add,tick}=pavement();
    try{
      const p=add(id);
      for(let n=0;n<3;n++){
        const contact=crowd.strike(p.x,p.z-1,0,{power:1,clip:'jab',target:p});
        assert.equal(contact,p);
        tick(1/fps);
        if(n<2){
          assert.ok(p.reaction.brace);
          styles.add(p.reaction.brace.duration);
          for(let i=0;i<Math.round(fps*.32);i++)tick(1/fps);
        }
      }
      assert.equal(p.state,'down');
      assert.equal(p.out,false);
      assert.equal(p.dead,false);
      turns.add(p.reaction.side);
      rises.add(p.reaction.riseRate);
      let onGround=false,stood=false;
      for(let i=0;i<fps*6;i++){
        tick(1/fps);
        if(p.reaction?.clip==='lying')onGround=true;
        if(p.reaction?.recover>.9)stood=true;
        if(!p.reaction)break;
      }
      assert.ok(onGround && stood);
      assert.equal(p.reaction,null);
      assert.equal(p.hp,3);
      assert.equal(p.state,'flee');
    }finally{crowd.dispose();}
  }
  assert.ok(styles.size>=6 && turns.size>=6 && rises.size>=6);
});

test('time to regain footing matters and the reserve never becomes negative',()=>{
  const p={};
  for(const time of [0,3,9]){loseBalance(p,1,time);assert.equal(p.hp,2);}
  loseBalance(p,1,9.5);assert.equal(p.hp,1);
  loseBalance(p,2,10);assert.equal(p.hp,0);
  loseBalance(p,2,11);assert.equal(p.hp,0);
});

test('a recoiling pedestrian can jostle the next person without crossing or toppling a queue',()=>{
  for(const fps of [12,30,60]){
    const {crowd,add,tick}=pavement();
    try{
      const p=add(8),q=add(11);
      const gap=pedestrianRadius(p)+pedestrianRadius(q);
      q.z=gap+.083;
      q.state='rest';q.talkingTo={x:0,z:-1};
      crowd.strike(0,-1,0,{power:2,target:p});
      for(let i=0;i<Math.ceil(fps*.33);i++){
        tick(1/fps);
        assert.ok(q.z-p.z>=gap-.0005);
      }
      assert.ok(q.reaction?.brace && !q.reaction.fall);
      assert.ok(q.z>gap+.16);
      assert.equal(q.hp,undefined);
    }finally{crowd.dispose();}
  }
});
