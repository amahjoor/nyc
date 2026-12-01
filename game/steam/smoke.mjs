// Run the actual packaged desktop app twice, using an isolated save profile.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { openAccounts } from '../lobby/accounts.mjs';
import { createLobby } from '../lobby/server.mjs';

const [launcher] = process.argv.slice(2);
if (!launcher) throw Error('Pass the path to the packaged executable.');
const output = fileURLToPath(new URL('../../output/steam/qa/', import.meta.url));
await mkdir(output, {recursive:true});
const evidence = await mkdtemp(join(output, process.platform + '-'));
const profile = join(evidence, 'profile');
const report = { platform:process.platform, arch:process.arch, launcher:resolve(launcher), steamRuntime:process.env.CJ_STEAM_RUNTIME || null, passes:[] };

async function waitFor(description, check, timeout=120000) {
  const deadline = Date.now() + timeout;
  do {
    const result = await check();
    if (result) return result;
    await sleep(250);
  } while (Date.now() < deadline);
  throw Error('Timed out waiting for ' + description);
}

async function connect(url) {
  const ws = new WebSocket(url);
  await once(ws, 'open', {signal:AbortSignal.timeout(10000)});
  let id = 0;
  const pending = new Map();
  ws.onmessage = ({data}) => {
    const msg = JSON.parse(data);
    if (msg.method === 'Network.webSocketFrameError') {
      report.lobbyError = msg.params.errorMessage;
    }
    pending.get(msg.id)?.(msg);
  };
  ws.onclose = () => { for (const finish of pending.values()) finish({error:{message:'Window closed'}}); };
  async function call(method, params={}) {
    const seq = ++id;
    return new Promise((resolve,reject) => {
      const timer = setTimeout(() => { pending.delete(seq); reject(Error(method + ' timed out')); }, 60000);
      pending.set(seq, msg => {
        clearTimeout(timer); pending.delete(seq);
        if (msg.error) reject(Error(msg.error.message));
        else resolve(msg.result);
      });
      ws.send(JSON.stringify({id:seq, method, params}));
    });
  }
  async function evaluate(expression) {
    const result = await call('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true, userGesture:true});
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
  return {call,evaluate,close:()=>ws.close()};
}

const email='studio@example.test';
const login='studio_test';
const inbox=[];
const accounts=openAccounts(':memory:',{sendCode:message=>inbox.push(message)});
let legacyLobby=false;
const lobby=createLobby({limit:4,accountOrigins:new Set(['concrete://game']),accounts:{
  ...accounts,
  request(action,...args) {
    if(legacyLobby && action==='status')throw Object.assign(Error('Sign in to play online.'),{status:401});
    return accounts.request(action,...args);
  },
}});

function submitAccount(evaluate, action, fields) {
  const selector='dialog[open] form[data-account-action="'+action+'"]';
  return evaluate(`(() => {
    const form=document.querySelector(${JSON.stringify(selector)});
    for(const [name,value] of Object.entries(${JSON.stringify(fields)}))form.elements.namedItem(name).value=value;
    if(!form.checkValidity())throw Error('Account form is invalid');
    form.requestSubmit();
  })()`);
}

async function verifyEmail(evaluate, action, fields={}) {
  await waitFor(action+' email code',()=>evaluate("document.querySelector('[data-account-panel=code]').open"));
  const message=inbox.shift();
  assert.equal(message?.action,action);
  assert.equal(message.email,email);
  assert.match(message.code,/^\d{8}$/);
  await submitAccount(evaluate,'verify',{code:message.code,...fields});
}

let keepProfile = false;
async function launch(check, quitButton) {
  const portFile = join(profile,'DevToolsActivePort');
  await rm(portFile,{force:true});
  const runtime = process.env.CJ_STEAM_RUNTIME;
  const game = resolve(launcher);
  const args = ['--user-data-dir=' + profile, '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=0'];
  const child = spawn(runtime || game, runtime ? ['--', game, ...args] : args, {stdio:['ignore','ignore','inherit']});
  const ended = new Promise(resolve => {
    child.once('error', error=>resolve(error.message));
    child.once('exit', (code,signal)=>resolve(signal || String(code)));
  });
  let client;
  try {
    const url = await Promise.race([ended.then(reason=>{throw Error('Game exited during startup: '+reason);}),waitFor('packaged window',async()=>{
      if (!child.pid || child.exitCode !== null || child.signalCode !== null) throw Error('Packaged game exited.');
      let port;
      try { port = (await readFile(portFile,'utf8')).split(/\r?\n/)[0]; } catch { return; }
      if (!/^\d+$/.test(port)) return;
      try {
        const pages = await (await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(1000)})).json();
        return pages.find(page=>page.url==='concrete://game/index.html')?.webSocketDebuggerUrl;
      } catch { return; }
    })]);
    client = await connect(url);
    await client.call('Page.bringToFront');
    await waitFor('playable title screen',()=>client.evaluate("document.getElementById('start-button')?.hidden===false && !document.getElementById('start-button').disabled"));
    const fixtureOrigin='127.0.0.1:'+lobby.server.address().port;
    await client.evaluate(`window.fetch=((original)=>(input,...args)=>{
      const url=new URL(input instanceof Request ? input.url : input,location.href);
      if(url.href==='concrete://game/lobby-config.json')return Promise.resolve(Response.json({url:${JSON.stringify('ws://'+fixtureOrigin+'/lobby')}}));
      if(url.pathname.startsWith('/account/') && url.origin!==${JSON.stringify('http://'+fixtureOrigin)})throw Error('Account test left the local lobby');
      return original(input,...args);
    })(window.fetch.bind(window)); true`);
    await check(client);
    if (quitButton) {
      assert.equal(await client.evaluate("document.getElementById('quit-game').checkVisibility()"), true);
      await client.evaluate("setTimeout(()=>document.getElementById('quit-game').click(),100);true");
    } else {
      await client.evaluate('setTimeout(()=>window.close(),100);true');
    }
    assert.equal(await Promise.race([ended,sleep(8000,'timeout',{ref:false})]), '0', 'normal game shutdown');
  } finally {
    client?.close();
    if (child.exitCode===null && child.signalCode===null && child.pid) {
      child.kill();
      if(await Promise.race([ended,sleep(5000,'timeout',{ref:false})])==='timeout')keepProfile=true;
    }
  }
}

try {
  lobby.server.listen(0,'127.0.0.1');
  await once(lobby.server,'listening');
  await launch(async ({call,evaluate})=>{
    const click=id=>evaluate('document.getElementById('+JSON.stringify(id)+').click()');
    assert.equal(await evaluate("import('./release-mode.js').then(m=>m.publicBuild)"),true);
    assert.equal(await evaluate('location.origin'),'concrete://game');
    await click('start-button');
    await evaluate("document.getElementById('address-input').value='SoHo'");
    await click('address-search-button');
    await waitFor('SoHo destination',()=>evaluate("!!document.querySelector('#address-results button')"));
    await evaluate("document.querySelector('#address-results button').click()");
    await waitFor('spawn action',()=>evaluate("!document.getElementById('spawn-button').disabled"));
    await click('spawn-button');
    try {
      await waitFor('street gameplay',()=>evaluate(`(() => {
        const state=nycGame.getState(), note=document.getElementById('travel-note').textContent;
        if(!state.traveling && note)throw Error(note);
        return !document.getElementById('map-button').hidden && state.started && !state.switching && !state.traveling;
      })()`),180000);
    } catch(error) {
      report.arrival=await evaluate(`(() => {
        const {started,switching,traveling}=nycGame.getState();
        return {started,switching,traveling,visibility:document.visibilityState,note:document.getElementById('travel-note').textContent};
      })()`);
      throw error;
    }
    assert.ok(await evaluate("!!document.getElementById('world').getContext('webgl2')"));
    report.passes.push('Public build, SoHo spawn and WebGL2');
    const {data} = await call('Page.captureScreenshot',{format:'jpeg',quality:85});
    await writeFile(join(evidence,'street.jpg'),Buffer.from(data,'base64'));
    for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    await waitFor('pause menu',()=>evaluate("document.getElementById('pause-dialog').open"));
    await click('lobby-open');
    await waitFor('lobby dialog',()=>evaluate("document.getElementById('lobby-dialog').open"));
    await call('Network.enable');
    await click('lobby-join');
    await waitFor('sign-in form',()=>evaluate("document.querySelector('[data-account-action=login]').checkVisibility()"));
    await evaluate("document.querySelector('[data-account-open=register]').click()");
    const password=crypto.randomUUID();
    const registration={email,login,password,confirmPassword:password};
    legacyLobby=true;
    await submitAccount(evaluate,'register',registration);
    await waitFor('older lobby notice',()=>evaluate("document.querySelector('[data-account-panel=register] .account-status').textContent.includes('older sign-in system')"));
    assert.equal(inbox.length,0);
    legacyLobby=false;
    await submitAccount(evaluate,'register',registration);
    await verifyEmail(evaluate,'register');
    await waitFor('sculpting studio',()=>evaluate("!document.getElementById('account-confirm').disabled"));
    await evaluate("const editor=document.getElementById('account-frame').contentDocument; editor.querySelectorAll('#studio-tabs button')[1].click(); const dial=editor.querySelector('[data-dial^=l-eye]');dial.value=0.32;dial.dispatchEvent(new Event('input'));");
    await waitFor('fitted face preview',()=>evaluate("document.getElementById('account-frame').contentDocument.getElementById('status').textContent===''"));
    const studioCapture=await call('Page.captureScreenshot',{format:'jpeg',quality:85});
    await writeFile(join(evidence,'character-studio.jpg'),Buffer.from(studioCapture.data,'base64'));
    await click('account-confirm');
    await waitFor('local lobby', async () => {
      const state = await evaluate("({joined: !document.getElementById('lobby-actions').hidden, status: document.getElementById('lobby-status').textContent})");
      if (/^(Disconnected|Could not|Connection blocked)/.test(state.status)) throw Error(state.status);
      return state.joined;
    });
    await click('lobby-open');
    await waitFor('public lobby controls',()=>evaluate("document.getElementById('lobby-dialog').open"));
    await click('lobby-rebuild');
    await waitFor('rebuild preview',()=>evaluate("!document.getElementById('account-confirm').disabled && document.getElementById('account-dialog').open"));
    await evaluate("(()=>{const slider=document.getElementById('account-frame').contentDocument.querySelector('[data-dial=height]');slider.value='1.92';slider.dispatchEvent(new Event('input'));})()");
    await click('account-confirm');
    await waitFor('insufficient online cash',()=>evaluate("document.querySelector('[data-account-panel=login] .account-status').textContent.includes('100,000')"));
    await evaluate("document.querySelector('[data-account-panel=login] [data-account-close]').click()");
    await click('lobby-race');
    await waitFor('Broadway sprint',()=>evaluate("nycGame.map.pin?.name==='Broadway & Spring'"));
    report.passes.push('Email-verified registration, character creation, authenticated lobby and sprint checkpoint');
    await click('lobby-logout');
    await waitFor('signed out',()=>evaluate("document.getElementById('lobby-logout').hidden && !document.getElementById('lobby-join').disabled"));
    await click('lobby-join');
    await waitFor('sign-in after logout',()=>evaluate("document.querySelector('[data-account-action=login]').checkVisibility()"));
    await evaluate("document.querySelector('[data-account-open=reset]').click()");
    await submitAccount(evaluate,'reset',{email});
    const newPassword=crypto.randomUUID();
    await verifyEmail(evaluate,'reset',{password:newPassword,confirmPassword:newPassword});
    await waitFor('reset confirmation',()=>evaluate("document.querySelector('[data-account-panel=login] .account-status').textContent.includes('Password reset')"));
    await submitAccount(evaluate,'login',{login:email,password:newPassword});
    await verifyEmail(evaluate,'login');
    await waitFor('same character rejoins',()=>evaluate("!document.getElementById('lobby-actions').hidden && !document.getElementById('account-dialog').open"));
    assert.equal(inbox.length,0);
    report.passes.push('Sign-out, password reset and returning email sign-in with separate local mailbox codes');
    await click('pause-tab-settings');
    await click('interface-sound-button');
    assert.equal(await evaluate("localStorage.getItem('nyc.interface-sounds')"),'off');
  }, true);
  await launch(async ({evaluate})=>{
    await evaluate("document.getElementById('start-online').click()");
    await waitFor('returning player auto-joins',()=>evaluate("!document.getElementById('lobby-actions').hidden"));
    assert.equal(await evaluate("document.getElementById('account-dialog').open"),false);
    report.passes.push('Play Online restores the saved account and joins directly on relaunch');
    assert.equal(await evaluate("document.getElementById('interface-sound-button').getAttribute('aria-pressed')"),'false');
    report.passes.push('Clean exit and persisted interface sound preference on relaunch');
  });
  report.result='pass';
} catch(error) {
  report.result='fail';report.error=error.message;process.exitCode=1;
} finally {
  await lobby.close();
  if(!keepProfile)await rm(profile,{recursive:true,force:true,maxRetries:4,retryDelay:300});
  await writeFile(join(evidence,'report.json'),JSON.stringify(report,null,2)+'\n');
  console.log(evidence,report);
}
