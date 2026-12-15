import test from 'node:test';
import assert from 'node:assert/strict';
import {messages,keyRows,keyPoint,spacePoint,sendPoint,typeReply} from '../dist/handset-text.js';

test('each chat reveals one letter per tap, then changes to the sent bubble',()=>{
  for(const [thread,{taps,reply}] of messages.entries()){
    let line='';
    for(const [i,{at}] of taps.entries()){
      const first=typeReply(at-.001,thread),down=typeReply(at,thread);
      assert.equal(first.panel,2+32*(thread%2)+i);
      assert.equal(down.contact,1);
      const x=Math.round((.5-down.x/.0674)*352),y=Math.round((.5-down.y/.144)*740);
      if(i===taps.length-1){
        assert.deepEqual([x,y],sendPoint);
        assert.equal(down.panel,22+32*(thread%2));
        assert.equal(typeReply(at+1,thread).withdraw,1);
        assert.ok(at<4.8);
      }else if(y===spacePoint[1]){
        assert.equal(x,spacePoint[0]);line+=' ';
      }else{
        const r=keyRows.findIndex((row,k)=>keyPoint(k,0)[1]===y);
        assert.ok(r>=0);
        const j=[...keyRows[r]].findIndex((ch,k)=>keyPoint(r,k)[0]===x);
        assert.ok(j>=0);line+=keyRows[r][j];
      }
      assert.equal(typeReply(at+.1,thread).contact,0);
    }
    assert.equal(line,reply);
  }
});
