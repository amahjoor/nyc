import test from 'node:test';
import assert from 'node:assert/strict';
import {createReaderAttention,readingPoint} from '../dist/reader-attention.js';
import {readerScroll} from '../dist/handset-scroll.js';
import {createExpressions} from '../dist/face-motion.js';
import {messages,spacePoint,typeReply} from '../dist/handset-text.js';

function atTable(actor={}){
  const readers=createReaderAttention();
  return (time,props={},listener={},room=8)=>{
    const cue={mode:'text',seed:.41,rhythm:.6,left:9-time,thread:0,time,lift:1,...props};
    readers.begin({x:.814,y:4,z:1.096,...listener},room);
    readers.notice(actor,cue,0,4.46,0,0,1.72,8);
    return cue;
  };
}

test('the observer waits for the active contact and resumes a single reply before the next sip',()=>{
  for(const rate of [15,24,30,60,120]){
    for(const [thread,{taps}] of messages.entries())for(const rhythm of [.313,.517,.941]){
      const tick=atTable(),duration=7.52;
      let letters=0,raised=0,panel,latest=0,leads=false;
      for(let i=0;i<Math.floor(duration*rate);i++){
        const t=i/rate;
        const cue=tick(t,{rhythm,thread,left:duration-t},t<1.04?{z:3}:{});
        const at=cue.screenTime??t;
        const touch=typeReply(at,thread);
        if(cue.glance){
          assert.equal(touch.contact,0);
          if(cue.glance.eyes>.72 && cue.glance.head<.34)leads=true;
          assert.ok(cue.glance.yaw>.5 && cue.glance.pitch<-.1);
          if(cue.glance.head>.8)raised++;
          assert.ok(!panel || panel===touch.panel);
          panel=touch.panel;
        }
        if(taps[letters]?.at<=at)letters++;
        assert.ok(at>=latest-1e-8 && at-latest<=1/rate+1e-8);
        latest=at;
      }
      assert.equal(letters,taps.length);
      assert.ok(raised>rate*.39 && leads);
      assert.ok(latest>=taps.at(-1).at+.7);
    }
  }
});

test('a guest looks up after the swipe without losing their line when somebody moves away',()=>{
  const tick=atTable();
  let held,down=false;
  for(let i=0;i<7*60;i++){
    const t=i/60,c=tick(t,{mode:'scroll'},t<1.55?{z:7}:t>2.61?{x:-5,z:-3}:{});
    const swipe=readerScroll(c);
    if(c.glance){
      if(!held)held=swipe.panel;
      assert.equal(swipe.panel,held);
      assert.equal(swipe.contact,0);
      assert.ok(c.glance.yaw>.42);
    }else if(held && held!==swipe.panel)down=true;
  }
  assert.ok(held>.7 && down);
});

test('short interruptions and people elsewhere leave a reader alone',()=>{
  for(const [actor,listener,room,props] of [
    [{},{},3],[{},{z:-2}],[{},{velocityZ:1.3}],[{},{x:2}],[{},{y:7}],
    [{busTrip:{}},{}],[{subway:true},{}],[{talkingTo:{}},{}],
    [{},{},8,{rhythm:.1}],[{},{},8,{thread:3,left:1.2}],
  ]){
    const tick=atTable(actor);
    for(let i=0;i<171;i++){
      const cue=tick(i/30,props,listener,room);
      assert.equal(cue.glance,undefined);
      assert.equal(cue.screenTime,undefined);
    }
  }
  const tick=atTable();
  for(let i=0;i<171;i++){
    const cue=tick(i/30,{mode:'read'},i<52 || i>55?{z:3}:{});
    assert.equal(cue.glance,undefined);
  }
});

test('a reader anticipates keys, checks each word, then watches for the answer',()=>{
  for(const [thread,{taps,delay}] of messages.entries()){
    const see=(time,screenTime)=>readingPoint({time,screenTime,thread,mode:'text'});
    for(const [i,{at,point}] of taps.entries()){
      if(point===spacePoint)assert.deepEqual(see(at),[41+14*(i-1),441]);
      else assert.deepEqual(see(at-.054),point);
      assert.deepEqual(see(at+1,at),see(at));
    }
    const sent=taps.at(-1).at;
    assert.deepEqual(see(sent+.38),[272,333]);
    assert.deepEqual(see(sent+.88),[53,388]);
    assert.ok(see(sent+delay+.38)[0]<see(sent+delay+.69)[0]);
  }
});

test('reading the phone leaves room for a look up, then a return to the screen',()=>{
  const face=createExpressions(),actor={x:1,z:1};
  const gaze={readX:-.09,readY:-.221,eyeYaw:.219,eyePitch:.165};
  function settle(focus){
    let result;
    for(let i=0;i<15;i++){
      face.begin(1/60);
      result=face.pose(actor,16,gaze,null,null,focus,false,0);
    }
    return result;
  }
  assert.ok(settle(1).x<-.08 && settle(1).y<-.217);
  const visitor=settle(0);
  assert.ok(visitor.x>.14 && visitor.y>.124);
  const back=settle(1);
  assert.ok(back.x<-.08 && back.y<-.22);
});

test('a reader samples the actual listener once per frame and ignores stale eyes after a move',()=>{
  let calls=0;
  const point={x:1.18,y:5.65,z:.84};
  const readers=createReaderAttention(()=>{calls++;return point;});
  const player={x:1,y:4,z:.88},guest={cafeQuestion:{reading:true,age:1,duration:4}};
  const meet=(actor=guest)=>{
    const cue={mode:'text',seed:.2,rhythm:.66,time:1.5,thread:0,left:5,lift:1};
    readers.notice(actor,cue,0,4.71,0,0,1.73,8);
    return cue.glance?.target;
  };
  readers.begin(player,8);
  meet({});
  assert.equal(calls,0);
  const first=meet();
  assert.ok(Math.abs(first[1]-.94)<1e-6);
  assert.equal(first[0],point.x);
  assert.equal(first[2],point.z);
  assert.deepEqual(meet(),first);
  assert.equal(calls,1);
  player.x=2.25;
  readers.begin(player,8);
  const next=meet();
  assert.equal(next[0],player.x);
  assert.equal(next[2],player.z);
  assert.equal(calls,2);
});
