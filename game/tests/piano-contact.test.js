import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4} from '../dist/vendor/three.module.min.js';
import {handProbe} from './hand-probe.js';
import {keyX,KEY_TOP,TRAVEL,note} from '../dist/piano-keys.js';
import {fitPianist} from '../dist/piano-motion.js';

test('the skinned fingers of the pianist follow depressed keys and clear the adjacent keys',()=>{
  const build=handProbe();
  for(const [id,size,skew] of [[83003,1.034,.278],[22072,.95,-.296],[7019,1,0],[1,1.055,.091]]){
    const sample=build(id),transform=new Matrix4().makeScale(size,size,size).setPosition(0,.458,0);
    const piano={x:0,z:.474,y:KEY_TOP,dx:1,dz:skew,playhead:{time:0}};
    const played=new Set();
    for(let step=0;step<105;step++){
      const time=piano.playhead.time=step*.09315;
      const hands={l:note(time,true),r:note(time,false)};
      const clearance={l:1,r:1},gap={l:1,r:1};
      sample(time,transform,(rig,pose)=>fitPianist(rig,pose,piano,transform),(name,p)=>{
        const side=name.at(-1),beat=hands[side];
        const dx=p.x-beat.x,z=p.z-piano.z-p.x*skew;
        if(z<-.034||z>.033)return;
        const pressed=Math.abs(dx)<.0117?beat.down:0;
        const y=p.y-KEY_TOP+TRAVEL*pressed;
        clearance[side]=Math.min(clearance[side],y);
        if(Math.abs(dx)<.0117 && name.startsWith(beat.finger))gap[side]=Math.min(gap[side],y);
      });
      for(const side of ['l','r']){
        const {down,finger}=hands[side],label=id+' '+side+' '+finger+' at '+time;
        assert.ok(clearance[side]>-.002,label+' through the keyboard '+clearance[side]);
        if(down>.97){
          assert.ok(gap[side]<.002,label+' above the key '+gap[side]);
          played.add(side+finger);
        }
      }
    }
    assert.equal(played.size,6);
  }
});
