import { reactionKind, noteContact } from '../dist/street-reactions.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {EventEmitter} from 'node:events';
import {Work} from '../dist/work.js';
import {encounter,savedConversations,streetReply} from '../dist/street-talk.js';
import {asksForPlace,groundedTurn,talkDestination} from '../dist/street-intent.js';
import {chatFrames} from '../dist/chat-stream.js';
import {characterFor, personalQuestion} from '../dist/npc-character.js';
import {handleStreetChat} from '../scripts/street-chat.mjs';

function fixture(reply) {
  const person={state:'walk',resident:{id:71}},sim={player:{},cash:0};
  let panel,available=true,opens=0,pin,saves=0;
  const work=new Work({sim,phone:()=>({}),pedestrian:()=>person,hours:()=>18,canTalk:()=>available,
    talkPlace:()=>({name:'Corner Slice',x:10,z:30}),guide:site=>{pin=site;},talkReply:reply,
    meet:(title,message,rows,valid,kitchen,slip,onClose)=>{panel={rows,onClose};},
    save:()=>saves++,openTalk:(name,check,closed)=>{
      opens++;panel={name,close:closed,partial:text=>{panel.preview=text;},render(rows,options,pending,send){Object.assign(panel,{rows,options,pending,send});}};
      return panel;
    }});
  function open(){work.street();const menu=panel;menu.onClose();menu.rows.find(r=>r.name==='Talk for a while').choose();}
  return {work,sim,person,open,get panel(){return panel;},get pin(){return pin;},get saves(){return saves;},depart(){available=false;}};
}

test('a returning NPC keeps player details and suggests a real map action that requires selection',async()=>{
  const contexts=[];
  const f=fixture(async(identity,facts,rows,signal,partial)=>{
    contexts.push({facts,rows:structuredClone(rows)});partial('Corner');
    return {text:'Corner Slice is around here.',followUp:'What do you order there?',action:'map'};
  });
  f.open();
  await f.panel.send('My name is Jules. Where can I get pizza?');
  assert.equal(f.panel.preview,'Corner');
  assert.equal(f.work.record.conversations[0].playerName,'Jules');
  assert.equal(f.pin,undefined);
  f.panel.options.find(r=>r.name==='Show Corner Slice on map').choose();
  assert.equal(f.person.talkingTo,undefined);assert.equal(f.pin.name,'Corner Slice');
  f.work.restore(structuredClone(f.work.record));f.open();
  await f.panel.send('Do you remember my name?');
  assert.equal(contexts[1].facts.playerName,'Jules');
  assert.ok(contexts[1].rows.some(r=>r.text.includes('Where can I get pizza')));
  assert.equal(f.work.record.conversations.length,1);
});

test('closing an encounter cancels its request and late replies cannot alter the next conversation',async()=>{
  let resolve, calls=0,signal;
  const f=fixture((identity,facts,rows,s)=>{calls++;signal=s;return new Promise(done=>{resolve=done;});});
  f.open();const pending=f.panel.send('Hi there.');
  await f.panel.send('Second message');
  assert.equal(calls,1);f.panel.close();f.open();assert.ok(signal.aborted);
  resolve({text:'A late reply.',followUp:'Did that go through?',action:'coffee'});await pending;
  assert.equal(f.saves,0);assert.ok(f.panel.rows.every(r=>r.text!=='A late reply.'));
});

test('unavailable model still supplies an actionable local reply, and saved dialogue is bounded',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response('offline',{status:503}));
  const spoken=[], f=fixture(streetReply);
  f.work.speak=(_actor,text)=>spoken.push(text);
  f.open();await f.panel.send('Any places nearby?');
  assert.match(f.panel.rows.at(-1).text,/Corner Slice/);
  assert.equal(spoken.at(-1),f.panel.rows.at(-1).text);
  assert.ok(f.panel.options.some(r=>r.name==='Show Corner Slice on map'));
  const rows=[];
  for(let i=0;i<40;i++)encounter(rows,'resident/'+i).rows=Array.from({length:16},()=>({who:'me',text:'test'}));
  assert.equal(rows.length,32);const restored=savedConversations(rows);
  assert.equal(restored[0].key,'resident/8');assert.equal(restored[0].rows.length,10);
  assert.deepEqual(savedConversations(undefined),[]);
});

test('stream frames survive split UTF-8 characters and missing final newline',async()=>{
  const bytes=new TextEncoder().encode('{"partial":"café"}\n{"reply":"done"}');
  const body=new ReadableStream({start(c){for(const byte of bytes)c.enqueue(Uint8Array.of(byte));c.close();}});
  const result=[];for await(const row of chatFrames(body))result.push(row);
  assert.deepEqual(result,[{partial:'café'},{reply:'done'}]);
});

test('selecting the change suggestion runs one street transaction and resumes the same conversation',async()=>{
  const f=fixture(async()=>({text:'Let me check my pockets.',followUp:'Can I ask you something else?',action:'change'}));
  f.sim._say=()=>{};
  f.work.random=()=>.75;
  f.open();await f.panel.send('Can you spare a dollar?');
  assert.equal(f.sim.cash,0);
  const action=f.panel.options.find(option=>option.name==='Ask for spare change');
  action.choose();action.choose();
  assert.equal(f.sim.cash,4);
  assert.equal(reactionKind(f.panel.rows.at(-1).text),'give');
  assert.equal(f.person.talkingTo,f.sim.player);
  assert.equal(f.work.record.conversations[0].pastEncounter,'You gave the player spare change.');
});

test('a generated reply without pronunciation data speaks the completed caption once',async()=>{
  const spoken=[],f=fixture(async(_who,_facts,_rows,_signal,partial)=>{
    partial('The train');
    return {text:'The train finally showed up.'};
  });
  f.work.speak=(actor,text,phones,signal)=>spoken.push({actor,text,phones,signal});
  f.open();await f.panel.send('How was your commute?');
  assert.equal(spoken.length,2);
  const [greeting,answer]=spoken;
  assert.equal(greeting.signal.aborted,true);
  assert.equal(answer.actor,f.person);
  assert.equal(answer.text,f.panel.rows.at(-1).text);
  assert.equal(answer.phones,undefined);
  f.panel.close();assert.equal(answer.signal.aborted,true);
});

test('speech can start before suggestions arrive, plays once, and stops when the conversation closes',async()=>{
  let finish;
  const turn={text:'The puddles caught the neon.',phones:[1,0,2],followUp:'Which signs caught your eye?'};
  const f=fixture(async(_identity,_facts,_rows,_signal,partial,speech)=>{
    partial(turn.text);speech(turn);
    await new Promise(resolve=>{finish=resolve;});
    return turn;
  });
  const spoken=[];
  f.work.speak=(_person,text,_phones,signal)=>spoken.push({text,signal});
  f.open();const pending=f.panel.send('What was the light like?');
  assert.equal(f.panel.pending,true);
  assert.equal(spoken.at(-1).text,turn.text);
  finish();await pending;
  assert.equal(spoken.filter(row=>row.text===turn.text).length,1);
  f.panel.close();assert.equal(spoken.at(-1).signal.aborted,true);
});

test('simultaneous warmups share a model load and recover when GPU allocation fails',async t=>{
  const {warmStreetChat}=await import('../scripts/street-chat.mjs');
  const options=[];let fail;
  t.mock.method(globalThis,'fetch',async (_url,request)=>{
    const payload=JSON.parse(request.body);
    options.push(payload.options.num_gpu);
    assert.deepEqual(payload.messages,[]);
    if(options.length===1){await new Promise(resolve=>{fail=resolve;});return new Response('GPU allocation failed',{status:500});}
    return new Response('{}');
  });
  const req={method:'POST',headers:{'content-type':'application/json'}};
  const response=()=>({writeHead(status){this.status=status;},end(){}});
  const a=response(),b=response();
  const requests=[warmStreetChat(req,a),warmStreetChat(req,b)];fail();
  await Promise.all(requests);
  assert.equal(a.status,204);assert.equal(b.status,204);
  assert.ok(options[0]!==0);
  assert.deepEqual(options.slice(1),[0]);
});

test('saving an offered number connects the same street identity to phone history on a later visit',async()=>{
  const history={bond:'Close friends',mood:'Guarded',unresolvedConflict:'You ditched me.'};
  const contexts=[];let saved;
  const f=fixture(async(identity,facts)=>{
    contexts.push(facts);
    return {text:'Nice weather for a walk.'};
  });
  f.work.phone=()=>({
    exchangeNumbers(identity,entry){saved={identity,rows:[...entry.rows]};},
    contactHistory(key){return key===saved?.identity.key ? history : null;},
  });
  f.open();
  await f.panel.send('How’s your day?');
  assert.ok(!f.panel.options.some(option=>option.name==='Ask to exchange numbers'));
  await f.panel.send('Want to exchange numbers?');
  assert.match(f.panel.rows.at(-1).text,/get to know you/);
  await f.panel.send(personalQuestion);
  const question=characterFor('resident/71').bond[1];
  await f.panel.options.find(option=>option.name===question).choose();
  const closeness=f.work.record.conversations[0].relationship.closeness;
  await f.panel.send(question);
  assert.equal(f.work.record.conversations[0].relationship.closeness,closeness);
  f.panel.close();f.work.restore(structuredClone(f.work.record));f.open();
  await f.panel.send('Why does that mean so much to you?');
  await f.panel.send('Is there anything I can do to help?');
  await f.panel.options.find(option=>option.name==='Ask to exchange numbers').choose();
  assert.equal(saved,undefined);
  f.panel.options.find(option=>option.name.startsWith('Save ')).choose();
  assert.equal(saved.identity.key,'resident/71');
  assert.equal(saved.rows.at(-2).text,'Want to exchange numbers?');
  f.open();await f.panel.send('about last night');
  assert.deepEqual(contexts.at(-1).phoneHistory,history);
  assert.ok(!contexts.at(-1).actions.includes('number'));
});

test('a second shove changes the opening and an apology resolves it immediately without calling the model', async () => {
  const contexts=[];
  const f=fixture(async(_identity,facts)=>{contexts.push(facts);return {text:'I hear you.'};});
  f.sim.elapsed=4;noteContact(f.person,6,0);noteContact(f.person,4,4);
  f.open();assert.equal(reactionKind(f.panel.rows.at(-1).text),'wary');
  await f.panel.send('What just happened?');assert.match(contexts[0].recentContact,/repeatedly/);
  f.panel.options.find(o=>o.name==='Sorry I bumped into you.').choose();
  assert.equal(reactionKind(f.panel.rows.at(-1).text),'apology');
  assert.equal(contexts.length,1);assert.equal(f.person.streetContact,undefined);
  assert.ok(!f.panel.options.some(o=>o.name==='Sorry I bumped into you.'));
});

test('free-form street dialogue sends the personality and current relationship to the model and applies its event',async t=>{
  const scenes=[];
  t.mock.method(globalThis,'fetch',async(url,request)=>{
    const input=JSON.parse(request.body);
    if(url==='http://127.0.0.1:11434/api/chat'){
      scenes.push(JSON.parse(input.messages[0].content.split('\n').at(-1)));
      const turn={text:'That stung.',action:'none',event:'hurt',followUp:'Can we talk about it?'};
      return Response.json({message:{content:JSON.stringify(turn)}});
    }
    assert.equal(url,'./api/street/chat');
    const req=Object.assign(Readable.from([Buffer.from(request.body)]),{method:'POST',headers:{'content-type':'application/json'}});
    const res=new EventEmitter();
    res.writeHead=status=>{res.status=status;};res.end=body=>{res.body=body;};
    await handleStreetChat(req,res);
    return new Response(res.body,{status:res.status,headers:{'content-type':'application/json'}});
  });
  const f=fixture(streetReply);f.person.sitting=true;f.open();await f.panel.send('I made fun of your work behind your back.');
  assert.equal(scenes[0].posture,'seated');
  assert.ok(scenes[0].personality.includes(characterFor('resident/71').ideal));
  assert.equal(scenes[0].relationship.mood,'At ease');
  assert.equal(f.work.record.conversations[0].relationship.tension,3);
  await f.panel.send('I wanted to talk about yesterday.');
  assert.equal(scenes[1].relationship.mood,'Guarded');
});

test('directions use the right open business, sport and entrance, with no substitute when missing',()=>{
  const local={x:1,z:3};
  const spots=[{x:1,z:1,name:'Closed',kind:'coffee',closed:true},{x:1,z:10,name:'Cream',kind:'coffee',group:'cafe'},
    {x:0,z:4,name:'Round',kind:'bagels',group:'cafe'},{x:0,z:8,name:'Needle',kind:'music',group:'shop'}];
  const options={
    courts:[{park:'Green',sport:'soccer',x:1,z:10},{park:'Park',sport:'basketball',x:5,z:20}],
    places:{near:()=>spots},open:p=>!p.closed,nameOf:p=>p.name,
    subway:{entrancesNear:()=>[{station:{name:'Prince Street',routes:'R W'},x:93,z:81}]}
  };
  for(const [request,name] of [
    ['Where can I shoot hoops?','Park'],['Got a soccer pitch nearby?','Green'],
    ['Where can I get bagels?','Round'],['Any cafés around here?','Cream'],['Nearest vinyl shop?','Needle'],
    ['Where’s the nearest subway?','Prince Street']
  ]){
    assert.ok(asksForPlace(request),request);
    const place=talkDestination(local,request,options);
    assert.equal(place.name,name,request);
    if(name==='Prince Street')assert.equal(place.x,93);
  }
  assert.equal(talkDestination(local,'Nearest library?',options),null);
  assert.equal(asksForPlace('Want to grab coffee?'),false);
  assert.match(groundedTurn({time:'0:13'},'Hey, got the time?').text,/12:13 AM/);
  assert.match(groundedTurn({street:'Lafayette Street'},'Which street is this?').text,/Lafayette/);
});

test('a player can ask how far the court is and accept the same pin two turns later',async()=>{
  const f=fixture(async(identity,facts,rows)=>groundedTurn(facts,rows.at(-1).text));
  Object.assign(f.person,{x:0,z:0});
  f.work.talkPlace=(person,request)=>request?.includes('basketball')?
    {name:'Grand Canal Court',kind:'basketball',x:120,z:0}:{name:'Corner Slice',x:10,z:30};
  f.open();
  await f.panel.send('Where can I play basketball?');
  assert.match(f.panel.rows.at(-1).text,/Grand Canal Court/);
  await f.panel.send('How far is it?');
  assert.match(f.panel.rows.at(-1).text,/400 feet/);
  await f.panel.send('Show me on the map.');
  assert.equal(f.pin,undefined);
  f.panel.options.find(r=>r.name==='Show Grand Canal Court on map').choose();
  assert.equal(f.pin.x,120);
});

test('the public fallback can ask for clarification without inventing a sale or starting an unrelated story',async t=>{
  t.mock.method(globalThis,'fetch',async()=>new Response('offline',{status:503}));
  const f=fixture(streetReply);
  f.work.record.cart=true;f.work.record.cups=2;
  f.open();
  await f.panel.send('My name is Blake.');
  assert.match(f.panel.rows.at(-1).text,/Blake/);
  await f.panel.send('Why does the train change tracks?');
  const reply=f.panel.rows.at(-1).text;
  assert.match(reply,/guessing|another way|new one/);
  assert.ok(!f.panel.options.some(row=>row.name==='Ask for spare change'));
  await f.panel.send('Could any coffee beans fly?');
  assert.notEqual(f.panel.rows.at(-1).text,reply);
  assert.ok(!f.panel.options.some(row=>row.name.includes('Offer a coffee')));
  await f.panel.send('I missed my bus.');
  assert.match(f.panel.rows.at(-1).text,/doors/);
  f.panel.close();
});
