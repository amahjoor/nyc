import test from 'node:test';
import assert from 'node:assert/strict';
import {streetMicrophone} from '../dist/street-microphone.js';

function rig(status='available',feature='local'){
  const log=[],sent=[],instances=[];
  class Mic{
    get processLocally(){return this.local;}
    set processLocally(value){this.local=value;}
    static async available(o){log.push(['check',o]);return status;}
    static async install(o){log.push(['install',o]);return true;}
    constructor(){instances.push(this);}
    start(){log.push('start');}
    abort(){log.push('abort');this.onend?.();}
    say(transcript,isFinal=true){this.onresult({results:[{0:{transcript},isFinal}],resultIndex:0});}
  }
  if(feature==='remote')delete Mic.prototype.processLocally;
  if(feature==='old')delete Mic.available;
  const host=Object.assign(new EventTarget(),{document:new EventTarget(),isSecureContext:feature!=='insecure',
    webkitSpeechRecognition:Mic});
  const button={setAttribute(k,v){this[k]=v;}},field=Object.assign(new EventTarget(),{value:'',focus(){},maxLength:240});
  const message={};
  const game={near:true};
  const mic=streetMicrophone({button,status:message,field,host,available:()=>game.near,
    onListen:()=>log.push('interrupt'),send:line=>sent.push(line)});
  return {host,button,message,field,mic,log,sent,instances,game,Mic,click:()=>button.onclick()};
}
test('no insecure, remote or unproven fallback, even after a rejected availability check',async()=>{
  for(const feature of ['remote','old','insecure']){
    const r=rig(undefined,feature);
    assert.equal(r.mic,null);
    assert.equal(r.button.hidden,true);
    assert.deepEqual(r.log,[]);
  }
  const r=rig('unavailable');
  await r.click();
  assert.match(r.message.textContent,/still type/);
  r.Mic.available=async()=>{throw Error('blocked by browser');};
  await r.click();
  assert.deepEqual(r.instances,[]);
  r.mic.close();
});
test('checking and installing the English pack each take an explicit tap and never open a microphone',async()=>{
  const r=rig('downloadable');
  assert.deepEqual(r.log,[]);
  await r.click();
  assert.equal(r.button.textContent,'Set up');
  assert.match(r.message.textContent,/download/);
  await r.click();
  const opts={langs:['en-US'],processLocally:true};
  assert.deepEqual(r.log,[['check',opts],['install',opts]]);
  assert.equal(r.instances.length,0);
  assert.equal(r.button.textContent,'Speak');
  await r.click();
  assert.deepEqual(r.log.slice(-2),['interrupt','start']);
  assert.equal(r.button['aria-pressed'],'true');
  const m=r.instances[0];
  assert.equal(m.processLocally,true);
  assert.equal(m.continuous,false);
  assert.equal(m.lang,'en-US');
  m.say('Where is',false);
  assert.deepEqual(r.sent,[]);
  m.say('   Where is the court? ');
  m.say('Duplicate');
  assert.deepEqual(r.sent,['Where is the court?']);
  assert.equal(r.log.at(-1),'abort');
  assert.equal(r.button['aria-pressed'],'false');
  r.mic.close();
});
test('typed drafts, walkaways, cancel, tab changes and close prevent late speech from sending',async()=>{
  const r=rig();
  await r.click();
  r.field.value='my own words';
  await r.click();
  assert.equal(r.instances.length,0);
  assert.equal(r.field.value,'my own words');
  r.field.value='';
  for(const event of ['input','button','background','walk','pagehide','close']){
    await r.click();
    const m=r.instances.at(-1);
    if(event==='input')r.field.dispatchEvent(new Event('input'));
    if(event==='button')r.click();
    if(event==='background'){
      r.host.document.hidden=true;r.host.document.dispatchEvent(new Event('visibilitychange'));
      r.host.document.hidden=false;
    }
    if(event==='walk')r.game.near=false;
    if(event==='pagehide')r.host.dispatchEvent(new Event('pagehide'));
    if(event==='close')r.mic.close();
    m.say('do not send');
    assert.equal(r.log.at(-1),'abort');
    r.game.near=true;
  }
  assert.deepEqual(r.sent,[]);
  assert.equal(r.button.onclick,null);
  assert.equal(r.button.hidden,true);
});
test('permission denial, no speech and an interrupted setup do not lose typed input or bleed into a new chat',async()=>{
  const r=rig();
  await r.click();await r.click();
  r.instances.at(-1).onerror({error:'not-allowed'});
  assert.match(r.message.textContent,/Microphone access/);
  await r.click();
  r.instances.at(-1).onend();
  assert.match(r.message.textContent,/catch/);
  await r.click();r.instances.at(-1).say('a'.repeat(300));
  assert.deepEqual(r.sent,['a'.repeat(240)]);
  r.mic.close();
  const next=rig();
  const check=next.click();
  next.mic.close();
  next.message.textContent='new chat';
  await check;
  assert.equal(next.message.textContent,'new chat');
  assert.equal(next.button.hidden,true);
});
