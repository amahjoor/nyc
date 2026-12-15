import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Vector3} from '../dist/vendor/three.module.min.js';
import {handProbe} from './hand-probe.js';
import {STOCK} from '../dist/reading-props.js';
import {deskFrame,readingBeat,fitReader,fitPlayerReading,bookLeaf} from '../dist/reading-motion.js';

test('skinned hands clear the pages and the index pad follows the turning leaf',()=>{
  const build=handProbe();
  const book=new Vector3(0,.779,.566);
  for(const [id,size] of [[83003,1.034],[22072,.95],[7019,1],[1,1.055]]){
    const sample=build(id);
    const transform=new Matrix4().makeScale(size,size,size).setPosition(0,.455,0);
    for(let step=0;step<=65;step++){
      const time=step>56?2.8+(step-57)*.871:step/20;
      let tip;
      const clearance={l:Infinity,r:Infinity};
      let distance=Infinity;
      sample(time,transform,(rig,pose)=>{
        const {beat}=fitReader(rig,pose,{...book,period:10,clock:0},transform,time);
        tip=bookLeaf(beat);
      },(name,p)=>{
        const {x,y,z}=p.sub(book),side=name.at(-1);
        if(Math.abs(z)>.112)return;
        if(Math.abs(x)<.164)clearance[side]=Math.min(clearance[side],y-STOCK);
        if(name.startsWith('index')&&side==='r')distance=Math.min(distance,Math.hypot(x-tip.x,y-tip.y));
      });
      const label=id+' at '+time;
      for(const gap of Object.values(clearance)){
        assert.ok(gap>-.004,label+' through paper '+gap);
        if(time>2.8)assert.ok(gap<.009,label+' above paper '+gap);
      }
      if(time>=.64&&time<=1.83)assert.ok(distance<.006,label+' misses edge '+distance);
    }
  }
});

test('the player turns pages on demand in either direction and keeps ink in sync across the spine',()=>{
  const sheets=new Map(),state={page:{title:'I'},turn:0};
  let prints=0;
  const props={printSpread(slot,page){sheets.set(slot,page);prints++;}};
  const step=dt=>{
    const w=deskFrame(state,props,dt);
    const {turn}=readingBeat(w.time,w.period);
    return {turn,paper:sheets.get((w.edition+Math.round(turn))%4)};
  };
  for(let i=0;i<50;i++){
    const {paper,turn}=step(1);
    assert.equal(paper,state.page);
    assert.equal(turn,1);
  }
  assert.equal(prints,1);
  for(const direction of [1,1,1,1,1,-1,-1,-1,-1,1]){
    const previous=state.page;
    state.page={title:previous.title+'I'};
    state.turn=direction;
    assert.equal(step(1.355).paper,previous);
    const bent=step(1.1).turn;
    assert.ok(bent>.3 && bent<.7);
    assert.equal(step(.6).paper,state.page);
    assert.equal(step(0).paper,state.page);
  }
  assert.equal(prints,11);
  state.turn=0;
  state.page={title:'Reflow'};
  assert.equal(step(0).paper,state.page);
  assert.equal(prints,12);
});

test('standing reader supports the tilted board from below and tracks both directions with the free hand',()=>{
  const build=handProbe('idle');
  const transform=new Matrix4(),axis=new Vector3(1,0,0);
  const props={printSpread(){},add(){}};
  for(const id of [83003,22072,7019,11,41,1]){
    const sample=build(id),state={page:{title:'A'},turn:0,held:true};
    for(const dir of [1,-1]){
      state.page={title:'Page '+dir};
      state.turn=dir;
      for(let i=0;i<=58;i++){
        if(state.work?.page===state.page)state.work.elapsed=i/20;
        let tip,work,turn;
        let board=Infinity,thumb=Infinity,right=Infinity,edge=Infinity;
        sample(i/20,transform,(rig,pose)=>{
          const {points,beat}=fitPlayerReading(rig,pose,state,null,props,.05);
          work=state.work;
          assert.ok(points.every(({goal,actual})=>goal.distanceTo(actual)<.003));
          for(const side of ['l','r']){
            const bone=rig.index.get('hand_'+side);
            const dot=pose.q[bone].reduce((sum,q,i)=>sum+q*rig.bones[bone].q[i],0);
            assert.ok(Math.abs(dot)>Math.cos(.59),'wrist rolls with the rising page');
          }
          turn=beat.turn;
          tip=bookLeaf(beat);
        },(name,p)=>{
          const {x,y,z}=p.sub(work).applyAxisAngle(axis,-work.pitch);
          if(name.endsWith('_l')){
            if(name.startsWith('thumb')){
              const paper=Math.max(-z-.112,y-.029),end=Math.max(-z-.122,y-.007);
              thumb=Math.min(thumb,paper,end);
            }else if(Math.abs(z)<.122&&Math.abs(x)<.177)board=Math.min(board,.001-y);
          }else if(Math.abs(z)<.112&&Math.abs(x)<.164){
            right=Math.min(right,y-STOCK);
            if(name.startsWith('index'))edge=Math.min(edge,Math.hypot(x-tip.x,y-tip.y));
          }
        });
        const tag=id+' turn '+turn;
        assert.ok(Math.abs(thumb)<.006,tag+' thumb '+thumb);
        assert.ok(Math.abs(board)<.005,tag+' board '+board);
        assert.ok(right>-.004,tag+' page '+right);
        if(turn>.001&&turn<.999)assert.ok(edge<.006,tag+' tip '+edge);
      }
    }
  }
});
