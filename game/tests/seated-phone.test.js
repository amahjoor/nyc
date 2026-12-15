import test from 'node:test';
import assert from 'node:assert/strict';
import {createPhoneChecks} from '../dist/street-phone.js';
import {drinkAtSeat} from '../dist/service-timing.js';
import {tableSip} from '../dist/drink-motion.js';
import {phoneBreak,pocketPhone,seatedCheck} from '../dist/seated-phone.js';

const look={member:6,height:1.73};
test('patrons with a drink can read, text, scroll or just watch the room between sips',()=>{
  const modes=new Set(),phones=createPhoneChecks();
  let full=0,sips=0,quiet=0,frames=0;
  for(let i=0;i<12;i++){
    const mark=drinkAtSeat({x:3.6*i,z:22});
    const actor={seat:{weight:1},sitting:true,tableGlass:mark};
    const sample=t=>phones(actor,look,'seatStool',t,i%2?0:-1,false);
    for(let j=0;j<1800;j++){
      const t=j/30,check=sample(t);
      frames++;
      if(tableSip(mark,t)){
        assert.equal(check,undefined);
        sips++;
      }else if(!check)quiet++;
      else{
        modes.add(check.mode);
        if(check.mode==='read')assert.equal(check.typing,0);
        if(check.lift===1)full++;
        if(j%30===0)assert.deepEqual(sample(t+34),createPhoneChecks()(actor,look,'seatStool',t+34,0,false));
      }
    }
  }
  assert.deepEqual(modes,new Set(['read','text','scroll']));
  assert.ok(full>frames*.16 && full<frames*.54 && quiet>frames*.13 && sips>frames*.2);
});

test('a solitary waiting guest leaves their hands free for company, other activities and standing',()=>{
  const base={sitting:true,seat:{},spot:{}},checks=createPhoneChecks();
  const get=(args,t,busy=false)=>checks({...base,...args},look,'seatBench',t,0,busy);
  let t=0;
  while(t<100 && get({},t)?.lift!==1)t+=.1;
  assert.ok(t<100);
  assert.equal(get({},t,true),undefined);
  for(const key of ['player','escape','suspendCarry','serviceOwner','onTransport','reaction','talkingTo','piano','manicure','reading','rising']){
    assert.equal(get({[key]:true},t),undefined,key);
  }
  for(const seat of [{leaving:true},{weight:.6},null])assert.equal(get({seat},t),undefined);
  assert.equal(get({visit:{mode:'barber'}},t),undefined);
});

test('the plate can interrupt a reply, leaving just enough time to put the phone away',()=>{
  const view={lastServiceTime:25};
  const visit={mode:'restaurant',number:0,view,person:{look}};
  const actor={visit,sitting:true,seat:{}};
  visit.phoneBreak=phoneBreak(visit);
  const at=time=>{
    view.lastServiceTime=time;
    return seatedCheck(actor,look,0);
  };
  assert.ok(at(25.1).pocket<1);
  assert.equal(at(27).mode,'text');
  pocketPhone(visit);
  assert.equal(at(27.1).mode,'text');
  assert.ok(at(27.1).lift>.82);
  assert.ok(at(27.3).lift<.5);
  assert.equal(at(27.5).typing,0);
  assert.equal(at(27.7),undefined);
  visit.interrupted=true;
  assert.equal(at(26.9),undefined);
});
