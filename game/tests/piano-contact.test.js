import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4} from '../dist/vendor/three.module.min.js';
import {handProbe} from './hand-probe.js';
import {KEY_TOP,TOUCH,struckTop} from '../dist/piano-layout.js';
import {fitPianist} from '../dist/piano-motion.js';
import {fingers} from '../dist/piano-fingers.js';
import {recital,pressure} from '../dist/recital.js';

test('skinned fingertips reach the written natural and sharp keys across chords, runs and octaves',()=>{
  const build=handProbe();
  for(const [id,size] of [[83003,1.034],[22072,.95],[7019,1],[1,1.055]]){
    const sample=build(id),matrix=new Matrix4().makeScale(size,size,size).setPosition(0,.458,0);
    const piano={x:0,z:1.338-TOUCH,y:KEY_TOP,playhead:{time:0,index:0}};
    const played=new Set();
    for(const index of [0,1]){
      const song=recital(index);
      piano.playhead.index=index;
      for(const [i,n] of song.notes.entries()){
        // Sample the whole range. Include the opening, every chord and
        // the widest leaps even in the quick suite.
        if(!process.env.ALL_PIANO_NOTES && i>=28 && i%17 && n.at!==song.notes[i-1]?.at &&
            n.at!==song.notes[i+1]?.at && n.key>35 && n.key<92)continue;
        const t=piano.playhead.time=n.at+.005,side=n.left?'l':'r',digit=fingers[n.finger];
        const k=n.k;
        let gap=Infinity;
        sample(t,matrix,(rig,pose)=>fitPianist(rig,pose,piano,matrix),(name,p)=>{
          if(name.at(-1)!==side || !name.startsWith(digit))return;
          const v=1.338-p.z;
          if(Math.abs(p.x-k.x)>k.width/2 || v>k.front || v<.666)return;
          gap=Math.min(gap,p.y-struckTop(k,v,pressure(n,t)));
        });
        const label=id+' '+song.title+' '+side+' '+digit+' '+n.key+' at '+n.at;
        assert.ok(Math.abs(gap)<.004,label+' pad clearance '+gap);
        played.add(side+digit);
      }
    }
    assert.equal(played.size,10);
  }
});
