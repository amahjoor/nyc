import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceSwing,windUp} from '../dist/npc-strike.js';
import {handStrikes,closeStrikes,standingKicks,meleeMoves,strikeSample} from '../dist/melee-moves.js';

const walker=()=>({mode:'walk',x:0,y:0,z:.8,angle:Math.PI});
const fighter=()=>({x:0,y:0,z:0,heading:0});

test('each NPC swing puts the extended limb and its single hit on the very same frame',()=>{
  for(const clip of [...handStrikes,...closeStrikes,...standingKicks])for(const fps of [15,24,30,60,120]){
    const swing=windUp(clip),actor=fighter(),p=walker();
    assert.ok(swing.load>=.225);
    let hits=0;
    while(swing.time<swing.end){
      const hit=advanceSwing(swing,actor,p,1/fps,true);
      if(!hit)continue;
      hits++;
      assert.equal(actor.time,strikeSample(clip,meleeMoves[clip].contact));
      assert.ok(swing.time>=swing.load && swing.time<=swing.load+1/fps);
      assert.equal(actor.fade,0);
      assert.ok(hit.vz>2);
    }
    assert.equal(hits,1,clip+' at '+fps);
  }
});

test('the intended target can break contact during the wind-up',()=>{
  for(const [why,change] of Object.entries({
    miss:{z:1.35},dodge:{move:{kind:'dodge',t:.12}},high:{y:1},behind:{z:-.8},
    side:{x:1,z:0},guard:{meleeBlock:true},cover:{},cuffed:{cuffed:true},
    riding:{mode:'drive'},grounded:{reaction:{fall:true}}
  })){
    const swing=windUp('cross'),a=fighter(),p=walker();
    assert.ok(!advanceSwing(swing,a,p,.205,true));
    Object.assign(p,change);
    assert.ok(!advanceSwing(swing,a,p,.035,why!=='cover'),why);
    assert.ok(!advanceSwing(swing,a,walker(),.06,true),'miss must stay a miss');
  }
  assert.ok(advanceSwing(windUp('cross'),fighter(),{...walker(),angle:0,meleeBlock:true},.23,true));
});
