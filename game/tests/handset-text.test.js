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

test('the reply follows sending, a pause and animated dots, and gets a single delayed smile',()=>{
  const answers=new Set();
  for(const [i,{answer,taps,smile,delay}] of messages.entries()){
    const sent=taps.at(-1).at;
    const read=age=>typeReply(sent+age,i);
    const panel=age=>read(age).panel-2-32*(i%2);
    assert.ok(answer && !answers.has(answer));
    answers.add(answer);
    assert.equal(panel(.53),20);
    const dots=new Set();
    for(let t=.57;t<delay;t+=1/60){
      dots.add(Math.floor(panel(t)));
      assert.equal(read(t).smile,0);
      assert.equal(read(t).contact,0);
    }
    assert.deepEqual(dots,new Set([21,22,23]));
    assert.ok(panel(delay+.08)>25 && panel(delay+.08)<26);
    assert.equal(panel(delay+.17),26);
    assert.equal(read(delay+.165).smile,0);
    assert.ok(smile>0 && smile<.5);
    assert.equal(read(delay+.68).smile,smile);
    for(const age of [delay+2.4,12,720]){
      assert.equal(read(age).smile,0);
      assert.equal(read(age).withdraw,1);
      assert.equal(panel(age),26);
    }
  }
});
