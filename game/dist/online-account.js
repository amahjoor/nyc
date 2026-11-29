import { REBUILD_PRICE } from './lobby-protocol.js';
import { loadPerson } from './human-designs.js';

const dollars = amount => '$' + amount.toLocaleString('en-US');
function endpoint(){return fetch('./lobby-config.json').then(r=>r.json()).catch(()=>({})).then(({url})=>{
  if (url) return new URL(url);
  if (location.protocol === 'https:') return new URL('/lobby','wss://'+location.host);
  if (['localhost','127.0.0.1','[::1]'].includes(location.hostname))
    return new URL('/lobby','ws://'+location.hostname+':8787');
  return new URL('wss://concrete-jungle.159-65-216-109.sslip.io/lobby');
});}

export function onlineAccount({apply}) {
  const el=id=>document.getElementById('account-'+id);
  const dialog=el('dialog'), form=el('form'), studio=el('studio'), frame=el('frame');
  let token='', profile=null, mode='login', pending=null, busy=false, ready=false;
  let storageKey='', purpose='join', mounted=false;
  const configured=endpoint().then(url=>{
    storageKey='cj.account.session.'+url.origin;
    try {token=localStorage.getItem(storageKey)||'';} catch {}
    return url;
  });
  function remember(value) {
    token=value;
    try { if(value)localStorage.setItem(storageKey,value); else localStorage.removeItem(storageKey); } catch {}
  }
  async function rpc(action,body={}) {
    const url=new URL('/account/'+action,await configured);
    url.protocol=url.protocol==='wss:'?'https:':'http:';
    const headers={'Content-Type':'application/json'};
    if(token) headers.Authorization='Bearer '+token;
    const res=await fetch(url,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
    const data=await res.json().catch(()=>({}));
    if(!res.ok) throw Object.assign(Error(data.error || 'The online service is unavailable.'),{status:res.status});
    return data;
  }
  function finish(result) {
    if(dialog.open)dialog.close();
    frame.src='about:blank'; mounted=false; ready=false; el('key').textContent='';el('password').value='';el('recovery').value='';
    const resolve=pending; pending=null; resolve?.(result);
  }
  async function run(fn) {
    if(busy)return;
    busy=true; el('status').textContent='';
    form.querySelector('fieldset').disabled=true; el('confirm').disabled=true;
    el('continue').disabled=true; el('close').disabled=true;
    try {await fn();} catch(error) {
      el('status').textContent=error.status ? error.message : 'Could not reach the online service. Try again.';
      if(error.status===401 && token){remember('');profile=null;showForm('login');}
    } finally {
      busy=false; form.querySelector('fieldset').disabled=false; el('confirm').disabled=!ready;
      el('continue').disabled=false; el('close').disabled=false;
    }
  }
  function showForm(next) {
    mode=next; form.hidden=false;studio.hidden=true;el('backup').hidden=true;
    el('title').textContent=mode==='register'?'Create an online account':mode==='recover'?'Recover your account':'Sign in to play online';
    el('password').autocomplete=mode==='login'?'current-password':'new-password';
    el('recovery-row').hidden=mode!=='recover';el('recovery').required=mode==='recover';
    el('submit').textContent=mode==='register'?'Create account':mode==='recover'?'Reset password':'Sign in';
    for(const tab of form.querySelectorAll('[data-account-mode]'))tab.hidden=tab.dataset.accountMode===mode;
    el('login').focus();
  }
  function openStudio() {
    form.hidden=true;el('backup').hidden=true;studio.hidden=false;ready=false;mounted=true;
    const creating=!profile.design;
    el('title').textContent=creating?'Create your character':purpose==='outfit'?'Change outfit':'Rebuild your character';
    el('cost').textContent=creating?'First character · Free':purpose==='outfit'?'Wardrobe changes are free':
      'Online cash '+dollars(profile.balance)+' · Appearance rebuild '+dollars(REBUILD_PRICE);
    el('confirm').textContent=creating?'Save & play online':purpose==='outfit'?'Save outfit':'Confirm rebuild · '+dollars(REBUILD_PRICE);
    el('confirm').disabled=true;
    frame.src='./character.html?studio='+(!creating && purpose==='outfit'?'wardrobe':'design');
  }
  function next() {
    if(profile.design && purpose==='join') {
      apply(profile.design);
      finish(true);
    } else openStudio();
  }
  window.addEventListener('message',async event=>{
    if(!mounted || event.origin!==location.origin || event.source!==frame.contentWindow)return;
    if(event.data?.type==='studio-ready'){
      frame.contentWindow.postMessage({type:'studio-design',importLocal:!profile.design,design:profile.design || loadPerson()},location.origin);
    } else if(event.data?.type==='studio-loaded'){
      ready=true;el('confirm').disabled=busy;
    } else if(event.data?.type==='studio-error')el('status').textContent='The character preview could not load. Close the studio and try again.';
  });
  for(const tab of form.querySelectorAll('[data-account-mode]'))tab.onclick=()=>{el('status').textContent='';showForm(tab.dataset.accountMode);};
  form.onsubmit=event=>{
    event.preventDefault();
    void run(async()=>{
      const result=await rpc(mode,{login:el('login').value,password:el('password').value,key:el('recovery').value});
      remember(result.token);el('password').value='';el('recovery').value='';
      profile={design:result.design,revision:result.revision,balance:result.balance};
      if(result.recoveryKey){
        form.hidden=true;el('title').textContent='Save your recovery key';
        el('backup').hidden=false;el('key').textContent=result.recoveryKey;
      }else next();
    });
  };
  el('continue').onclick=()=>{el('key').textContent='';next();};
  el('confirm').onclick=()=>void run(async()=>{
    if(!ready)return;
    try {
      profile=await rpc('save',{revision:profile.revision,design:frame.contentWindow.character.design,
        acceptPrice:purpose==='rebuild'?REBUILD_PRICE:0});
    } catch(error) {
      if(error.status===409){
        const latest=await rpc('profile');
        if(latest.revision!==profile.revision){profile=latest;openStudio();}
      }
      throw error;
    }
    apply(profile.design);finish(true);
  });
  el('close').onclick=()=>{if(!busy)finish(false);};
  dialog.addEventListener('cancel',event=>{event.preventDefault();if(!busy)finish(false);});
  async function enter(goal='join') {
    if(pending)return false;
    purpose=goal;
    const result=new Promise(resolve=>{pending=resolve;});
    el('status').textContent='';el('title').textContent='Connecting…';
    form.hidden=studio.hidden=el('backup').hidden=true;
    dialog.showModal();
    await run(async()=>{
      await configured;
      if(token) {
        profile=await rpc('profile');next();
      } else showForm('login');
    });
    return result;
  }
  return {enter, get profile(){return profile;}, async join(){
    const {ticket}=await rpc('join');
    return {url:(await configured).href,ticket};
  }, async wear(design){
    profile=await rpc('save',{design,revision:profile.revision,acceptPrice:0});apply(profile.design);
  }, async logout(){
    if(token)await rpc('logout');
    remember('');profile=null;
  }, updateBalance(value){if(profile)profile.balance=value;}};
}
