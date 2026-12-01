import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash, scryptSync} from 'node:crypto';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join as joinPath} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {openAccounts} from './accounts.mjs';
import {accountMailer} from './account-mail.mjs';
import {createLobby} from './server.mjs';
import {PROTOCOL,SPRINT} from '../dist/lobby-protocol.js';
import WebSocket from 'ws';

function wait(ws, condition) {
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>{ws.off('message',read);reject(Error('Lobby message timed out'));},3000);
    function read(bytes){const msg=JSON.parse(bytes);if(condition(msg)){clearTimeout(timeout);ws.off('message',read);resolve(msg);}}
    ws.on('message',read);
  });
}
test('two clients meet, move, signal, change interiors, race and disconnect',async t=>{
  let clock=0;
  const lobby=createLobby({limit:2,clock:()=>clock});t.after(()=>lobby.close());
  lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const url='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  const a=new WebSocket(url,PROTOCOL),b=new WebSocket(url,PROTOCOL);
  await Promise.all([a,b].map(ws=>wait(ws,m=>m.type==='welcome')));
  const state=(ws,x,z,mode=0,space='street')=>ws.send(JSON.stringify(['state',x,3,z,0,mode,space,2]));
  state(a,10,20);state(b,12,20,2);
  const nearby=await wait(a,m=>m.near?.length===1);
  assert.equal(nearby.online,2);assert.equal(nearby.near[0][6],2);
  b.send('["signal",0]');await wait(a,m=>m.near?.[0]?.[8]===0);
  state(b,12,20,0,'room/o1');await wait(a,m=>m.near?.length===0);
  state(b,10000,20000);await wait(a,m=>m.near?.length===0);
  b.send('["sprint"]');await wait(b,m=>m.type==='race' && m.gate===0);
  state(b,SPRINT[0].x,SPRINT[0].z);await wait(b,m=>m.type==='race' && m.gate===1);
  state(b,SPRINT[1].x,SPRINT[1].z);await wait(b,m=>m.type==='race' && m.interrupted);
  b.send('["sprint"]');await wait(b,m=>m.type==='race' && m.gate===0);
  for(const [i,p] of SPRINT.entries()){
    clock+=10000;
    state(b,p.x,p.z);await wait(b,m=>i===SPRINT.length-1?m.type==='finish':m.type==='race'&&m.gate===i+1);
  }
  b.close();await wait(a,m=>m.online===1 && m.best?.ms===20000);
  const bad=once(a,'close');a.send('["state",null,0,0,0,0,"street",0]');assert.equal((await bad)[0],1008);
});

test('friends share one street scene, retain it on late join and elect a new publisher on departure',async t=>{
  const lobby=createLobby({clock:()=>5000});t.after(()=>lobby.close());
  lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const url='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  async function join(){
    const ws=new WebSocket(url,PROTOCOL);
    const {id}=await wait(ws,m=>m.type==='welcome');
    return {ws,id,send:(...parts)=>ws.send(JSON.stringify(parts))};
  }
  const car=['patrol-A','police',12,3,20,.1,4,'#ccddee','suv','Ford','Explorer',2020,'patrol',4,0,0,0,0,1,0,0,0,'','suv'];
  const actor=[10,3,21,.1,230,1.8,0,0,0,0,0,'walk',.3,.7,.8,8,'',1,0];
  const scene={cars:[car],actors:[actor],bikes:[],air:[0,60,20,.1,2,0,11,25,0],
    doors:[['shop42',.5,.2]],glass:[['shop42','door']],equipment:[['unit1','motor',10,3,20,.3]],props:[]};
  const a=await join();a.send('state',10,3,20,0,0,'street',0);
  await wait(a.ws,m=>m.type==='city' && m.host===a.id);
  a.send('appearance',{v:2,height:1.97,topColour:'#191919'});
  a.send('scene',scene);
  const b=await join();
  const first=wait(b.ws,m=>m.type==='scene'), design=wait(b.ws,m=>m.type==='appearance');
  b.send('state',13,3,20,0,0,'street',1);
  assert.deepEqual((await first).frame,scene);assert.equal((await design).design.height,1.97);
  const action=wait(a.ws,m=>m.type==='contact');
  b.send('contact',a.id,['door','shop42',1,.2,'']);assert.equal((await action).source.x,13);
  b.send('motion',null,car,true,0);
  const motion=await wait(a.ws,m=>m.type==='city' && m.motion.some(row=>row[2]));
  assert.deepEqual(motion.motion[0][2],car);assert.equal(motion.seconds,0);
  const denied=wait(a.ws,m=>m.type==='occupied');a.send('motion',null,car,true,0);
  assert.equal((await denied).car,car[0]);
  b.send('state',13,3,20,0,0,'room/shop42',1);
  await wait(b.ws,m=>m.type==='city' && m.host===b.id && m.space==='room/shop42');
  const returning=wait(b.ws,m=>m.type==='scene' && m.host===a.id);
  b.send('state',13,3,20,0,0,'street',1);assert.deepEqual((await returning).frame,scene);
  a.ws.close();await wait(b.ws,m=>m.type==='city' && m.host===b.id);
  const c=await join();const second=wait(c.ws,m=>m.type==='scene');
  b.send('scene',{...scene,cars:[]});c.send('state',11,3,20,0,0,'street',1);
  assert.deepEqual((await second).frame.cars,[]);
});

const password='sample.test.password';
function mailbox() {
  const messages=[];
  return {messages,sendCode:message=>messages.push(message), get code(){return messages.at(-1)?.code;}};
}
async function register(store,inbox,login) {
  const {challenge}=await store.request('register',{login,email:`${login}@example.com`,password,confirmPassword:password});
  return store.request('verify',{challenge,code:inbox.code});
}

test('an email client can check sign-in availability before submitting credentials',async t=>{
  const unconfigured=openAccounts(':memory:');
  const configured=openAccounts(':memory:',mailbox());
  t.after(()=>{unconfigured.close();configured.close();});
  assert.deepEqual(await unconfigured.request('status',{}),{method:'email-code',emailConfigured:false});
  assert.deepEqual(await configured.request('status',{}),{method:'email-code',emailConfigured:true});
  await assert.rejects(unconfigured.request('register',{
    email:'player@example.test',login:'new_player',password,confirmPassword:password,
  }),{status:503});
});

test('the email sender submits the account code and reports rejected deliveries',async t=>{
  const from='Concrete Jungle <play@example.test>',email='player@example.test';
  assert.equal(accountMailer({ACCOUNT_EMAIL_FROM:from}),undefined);
  const send=accountMailer({ACCOUNT_EMAIL_FROM:from,RESEND_API_KEY:'test-only'});
  const post=t.mock.method(globalThis,'fetch',async()=>Response.json({id:'test-message'}));
  await send({action:'login',email,code:'01234567'});
  const [url,request]=post.mock.calls[0].arguments;
  assert.equal(url,'https://api.resend.com/emails');
  assert.equal(request.method,'POST');
  assert.equal(request.headers.Authorization,'Bearer test-only');
  const body=JSON.parse(request.body);
  assert.equal(body.from,from);
  assert.deepEqual(body.to,[email]);
  assert.match(body.subject,/sign-in/i);
  assert.match(body.text,/01234567/);
  post.mock.mockImplementation(async()=>new Response(null,{status:403}));
  await assert.rejects(send({action:'reset',email,code:'00000001'}),/delivery failed/);
});

test('creation and wardrobe are free, paid edits commit once and accounts survive restart', async t=>{
  const dir=await mkdtemp(joinPath(tmpdir(),'cj-account-'));
  const inbox=mailbox();
  let store=openAccounts(joinPath(dir,'world.db'),inbox);
  t.after(async()=>{store.close();await rm(dir,{recursive:true,force:true});});
  const {token}=await register(store,inbox,'test_player');
  const rpc=(action,body={})=>store.request(action,body,token);
  await assert.rejects(rpc('join'),{status:409});
  const first=await rpc('save',{revision:0,design:{v:2,height:1.65}});
  assert.equal(first.balance,0);
  const change={...first.design,height:1.88};
  await assert.rejects(rpc('save',{revision:1,design:change,acceptPrice:100000,balance:9999999}),{status:409});
  assert.deepEqual(await rpc('profile'),first);
  const clothed=await rpc('save',{revision:1,design:{...first.design,topColour:'#102938'}});
  assert.equal(clothed.revision,2);
  store.reward(store.identify(token),100000);
  await assert.rejects(rpc('save',{revision:2,design:change}),{status:400});
  assert.equal((await rpc('save',{revision:2,design:change,acceptPrice:100000})).balance,0);
  await assert.rejects(rpc('save',{revision:2,design:change,acceptPrice:100000}),{status:409});
  store.close();store=openAccounts(joinPath(dir,'world.db'),inbox);
  assert.equal((await rpc('profile')).design.height,1.88);
  const {challenge}=await store.request('login',{login:'Test_Player',password});
  const fresh=await store.request('verify',{challenge,code:inbox.code});
  assert.equal(fresh.balance,0);
  const ticket=await rpc('join');
  assert.ok(store.redeem(ticket.ticket));assert.equal(store.redeem(ticket.ticket),null);
});

test('a shop haircut saves the cut, dye and original hat on the account',async t=>{
  const inbox=mailbox(),store=openAccounts(':memory:',inbox);
  t.after(()=>store.close());
  const {token}=await register(store,inbox,'haircut_guest');
  const save=body=>store.request('save',body,token);
  const first=await save({revision:0,design:{v:2,height:1.75,hat:'fedora01'}});
  const design={...first.design,hair:'short03',hairColour:'#6d4429'};
  const styled=await save({revision:first.revision,service:'haircut',design});
  assert.equal(styled.design.hair,'short03');
  assert.equal(styled.design.hairColour,'#6d4429');
  assert.equal(styled.design.hat,'fedora01');
  assert.equal(styled.balance,first.balance);
  await assert.rejects(save({revision:styled.revision,service:'haircut',design:{...design,height:1.86}}),{status:400});
});

test('email verification gates signup and sign-in, and a password reset revokes old access',async t=>{
  const inbox=mailbox();
  let time=0;
  const store=openAccounts(':memory:',{...inbox,now:()=>time});
  t.after(()=>store.close());
  const email='Player@example.com', credentials={login:'test_player',email,password,confirmPassword:password};
  await assert.rejects(store.request('register',{...credentials,confirmPassword:'different password'}),{status:400});
  assert.equal(inbox.messages.length,0);
  const signup=await store.request('register',credentials);
  assert.ok(signup.challenge && !signup.token);
  assert.equal(inbox.messages.at(-1).email,email);
  await assert.rejects(store.request('login',{login:email,password}),{status:401});
  const {token}=await store.request('verify',{...signup,code:inbox.code});
  await assert.rejects(store.request('verify',{...signup,code:inbox.code}),{status:400});
  const duplicate=await store.request('register',{...credentials,login:'another_player',email:email.toLowerCase()});
  await assert.rejects(store.request('verify',{...duplicate,code:inbox.code}),{status:409});

  const timed=await store.request('login',{login:email.toUpperCase(),password});
  time+=10*60000;
  await assert.rejects(store.request('verify',{...timed,code:inbox.code}),{status:400});
  const signIn=await store.request('login',{login:email,password});
  assert.ok(signIn.challenge && !signIn.token);
  const signInCode=inbox.code;
  const wrongCode=signInCode==='11111111'?'22222222':'11111111';
  for(let i=0;i<5;i++)await assert.rejects(store.request('verify',{...signIn,code:wrongCode}),{status:400});
  await assert.rejects(store.request('verify',{...signIn,code:signInCode}),{status:400});
  const pending=await store.request('login',{login:'test_player',password});
  const pendingCode=inbox.code;
  await store.request('save',{revision:0,design:{v:2,height:1.65}},token);
  const {ticket}=await store.request('join',{},token);
  const sent=inbox.messages.length;
  const unknown=await store.request('reset',{email:'unknown@example.com'});
  assert.deepEqual(Object.keys(unknown),['challenge']);
  assert.equal(inbox.messages.length,sent);
  const reset=await store.request('reset',{email});
  const newPassword='sample.changed.password', resetCode=inbox.code;
  await assert.rejects(store.request('verify',{...unknown,code:resetCode,password:newPassword,confirmPassword:newPassword}),{status:400});
  await assert.rejects(store.request('verify',{...reset,code:resetCode,password:newPassword,confirmPassword:password}),{status:400});
  const change={...reset,code:resetCode,password:newPassword,confirmPassword:newPassword};
  const resetResults=await Promise.allSettled([store.request('verify',change),store.request('verify',change)]);
  assert.deepEqual(resetResults.find(result=>result.status==='fulfilled')?.value,{passwordReset:true});
  assert.equal(resetResults.find(result=>result.status==='rejected')?.reason.status,400);
  assert.equal(store.redeem(ticket),null);
  await assert.rejects(store.request('profile',{},token),{status:401});
  await assert.rejects(store.request('verify',{...pending,code:pendingCode}),{status:400});
  await assert.rejects(store.request('login',{login:email,password}),{status:401});
  const fresh=await store.request('login',{login:'test_player',password:newPassword});
  assert.equal((await store.request('verify',{...fresh,code:inbox.code})).design.height,1.65);
});

test('legacy recovery verifies an email without replacing a saved character or balance',async t=>{
  const dir=await mkdtemp(joinPath(tmpdir(),'cj-legacy-account-'));
  const inbox=mailbox(), path=joinPath(dir,'world.db');
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const db=new DatabaseSync(path);
  const digest=value=>createHash('sha256').update(value).digest('hex');
  db.exec(`CREATE TABLE players (id INTEGER PRIMARY KEY, login TEXT UNIQUE NOT NULL, salt TEXT NOT NULL,
    hash BLOB NOT NULL, recovery TEXT NOT NULL, design TEXT, revision INTEGER NOT NULL DEFAULT 0,
    balance INTEGER NOT NULL DEFAULT 0 CHECK(balance >= 0));
    CREATE TABLE sessions (hash TEXT PRIMARY KEY, player INTEGER NOT NULL, expires INTEGER NOT NULL);`);
  const salt='legacy salt', key='a'.repeat(64), oldToken='b'.repeat(64);
  const design={v:2,height:1.88};
  db.prepare('INSERT INTO players VALUES (1,?,?,?,?,?,2,100)').run('old_player',salt,scryptSync(password,salt,64),digest(key),JSON.stringify(design));
  db.prepare('INSERT INTO sessions VALUES (?,1,?)').run(digest(oldToken),Date.now()+60000);
  db.close();
  const store=openAccounts(path,inbox);
  t.after(()=>store.close());
  assert.equal(store.identify(oldToken),undefined);
  assert.deepEqual(await store.request('login',{login:'old_player',password}),{needsEmail:true});
  const update={login:'old_player',email:'old_player@example.com',password,confirmPassword:password};
  await assert.rejects(store.request('link-email',{...update,key:'bad key'}),{status:401});
  const {challenge}=await store.request('link-email',{...update,key});
  const linked=await store.request('verify',{challenge,code:inbox.code});
  assert.deepEqual(await store.request('profile',{},linked.token),{design,revision:2,balance:100});
  assert.equal(store.identify(oldToken),undefined);
  await assert.rejects(store.request('link-email',{...update,key}),{status:401});
});

test('public lobby uses saved characters, tracks sprint cash, and resists client-side appearance overrides',async t=>{
  const inbox=mailbox();
  const accounts=openAccounts(':memory:',inbox);
  let clock=0;
  const lobby=createLobby({accounts,limit:2,clock:()=>clock});
  t.after(()=>lobby.close());lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const base='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  const stranger=new WebSocket(base,PROTOCOL);
  assert.equal((await once(stranger,'close'))[0],4401);
  async function enter(login,height) {
    const {token}=await register(accounts,inbox,login);
    await accounts.request('save',{revision:0,design:{v:2,height}},token);
    const {ticket}=await accounts.request('join',{},token);
    const ws=new WebSocket(base,[PROTOCOL,'cj-ticket.'+ticket]);
    await wait(ws,m=>m.type==='welcome');
    return {ws,token,send:(...args)=>ws.send(JSON.stringify(args))};
  }
  const a=await enter('player_a',1.56),b=await enter('player_b',2.05);
  const lookA=wait(a.ws,m=>m.type==='appearance'),lookB=wait(b.ws,m=>m.type==='appearance');
  for(const client of [a,b])client.send('state',10,3,21,.1,0,'street',1);
  assert.equal((await lookA).design.height,2.05);
  assert.equal((await lookB).design.height,1.56);
  a.send('appearance',{v:2,height:1.90});
  a.send('sprint');await wait(a.ws,m=>m.type==='race');
  for(const [i,p] of SPRINT.entries()){
    clock+=10000;a.send('state',p.x,3,p.z,0,0,'street',1);
    await wait(a.ws,m=>i===2?m.type==='finish' && m.balance===5000:m.type==='race' && m.gate===i+1);
  }
  assert.equal((await accounts.request('profile',{},a.token)).balance,5000);
  const saved=await accounts.request('profile',{},a.token);
  assert.equal(saved.design.height,1.56);
  const changed=wait(b.ws,m=>m.type==='appearance' && m.design.topColour==='#536281');
  const response=await fetch('http://127.0.0.1:'+lobby.server.address().port+'/account/save',{
    method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+a.token},
    body:JSON.stringify({revision:saved.revision,design:{...saved.design,topColour:'#536281'}})
  });
  assert.equal(response.status,200);
  assert.equal((await changed).design.height,1.56);
  const disconnected=once(a.ws,'close');
  await accounts.request('logout',{},a.token);
  assert.equal((await disconnected)[0],4401);
});
for(const sport of ['soccer','basketball'])test('two real clients share pickup '+sport+' and the server rejects a remote join',async t=>{
  const {courts}=JSON.parse(readFileSync(new URL('../dist/courts.json',import.meta.url)));
  const id=courts.findIndex(c=>c.sport===sport),court=courts[id];
  const lobby=createLobby({limit:2});t.after(()=>lobby.close());
  lobby.server.listen(0,'127.0.0.1');await once(lobby.server,'listening');
  const url='ws://127.0.0.1:'+lobby.server.address().port+'/lobby';
  const a=new WebSocket(url,PROTOCOL),b=new WebSocket(url,PROTOCOL);
  const [one,two]=await Promise.all([a,b].map(ws=>wait(ws,m=>m.type==='welcome')));
  assert.ok(one.pickup && two.pickup);
  const send=(ws,row)=>ws.send(JSON.stringify(row));
  send(a,['state',0,0,0,0,0,'street',0]);
  send(a,['pickup','join',id]);
  await wait(a,m=>m.type==='pickup' && m.error);
  for(const ws of [a,b]){
    send(ws,['state',court.x,0,court.z,0,0,'street',0]);
    send(ws,['pickup','join',id]);
  }
  const [first,second]=await Promise.all([wait(a,m=>m.court===id),wait(b,m=>m.court===id)]);
  assert.notEqual(first.state.players[first.slot].team,second.state.players[second.slot].team);
  const shared=await wait(a,m=>m.court===id && m.state.phase==='play' && m.state.players[second.slot].user===two.id);
  assert.equal(shared.state.players[first.slot].user,one.id);
  const before=shared.state.players[first.slot].v;
  send(a,['pickup','input',[0,1,0,0,1,0,0,0,0]]);
  await wait(b,m=>m.court===id && m.state.players[first.slot].v>before+.06);
  b.close();
  const after=await wait(a,m=>m.court===id && m.state.players[second.slot].user===null);
  assert.deepEqual(after.state.score,[0,0]);
});
