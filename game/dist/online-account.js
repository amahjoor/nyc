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
  const panels=Object.fromEntries([...document.querySelectorAll('[data-account-panel]')].map(dialog=>[dialog.dataset.accountPanel,dialog]));
  const loginForm=panels.login.querySelector('form'), studio=el('studio'), frame=el('frame');
  let active=null, challenge=null, codeFrom='login';
  let token='', profile=null, pending=null, busy=false, ready=false;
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
    const url=new URL('/account/v2/'+action,await configured);
    url.protocol=url.protocol==='wss:'?'https:':'http:';
    const headers={'Content-Type':'application/json'};
    if(token) headers.Authorization='Bearer '+token;
    const res=await fetch(url,{method:'POST',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
    const data=await res.json().catch(()=>({}));
    if(!res.ok) throw Object.assign(Error(data.error || 'The online service is unavailable.'),{status:res.status});
    return data;
  }
  function showPassword(button,visible) {
    document.getElementById(button.getAttribute('aria-controls')).type=visible?'text':'password';
    button.setAttribute('aria-pressed',String(visible));
  }
  function hidePasswords(panel) {
    for(const button of panel.querySelectorAll('[data-account-password-toggle]'))showPassword(button,false);
  }
  function finish(result) {
    if(active){hidePasswords(active);active.close();}
    active=null; challenge=null;
    for(const panel of Object.values(panels))panel.querySelector('form').reset();
    frame.src='about:blank'; mounted=false; ready=false;
    const resolve=pending; pending=null; resolve?.(result);
  }
  function status(message) {
    if(active)active.querySelector('.account-status').textContent=message;
  }
  async function run(fn) {
    if(busy)return;
    busy=true; status('');
    const fieldset=active?.querySelector('fieldset'), close=active?.querySelector('[data-account-close]');
    if(fieldset)fieldset.disabled=true;
    if(close)close.disabled=true;
    el('confirm').disabled=true;
    try {await fn();} catch(error) {
      if(error.status===401 && token){remember('');profile=null;showLogin();}
      status(error.status ? error.message : 'Could not reach the online service. Try again.');
    } finally {
      busy=false;
      if(fieldset)fieldset.disabled=false;
      if(close)close.disabled=false;
      el('confirm').disabled=!ready;
      if(active && document.activeElement===document.body)active.querySelector('input[autofocus]')?.focus();
    }
  }
  function show(panel) {
    const target=panels[panel];
    if(active!==target){
      if(active){
        hidePasswords(active);
        for(const input of active.querySelectorAll('input[type="password"],input[name="code"]'))input.value='';
        active.close();
      }
      active=target;
      active.showModal();
    }
    status('');
  }
  function showLogin() {
    studio.hidden=true;
    loginForm.hidden=false;
    el('title').textContent='Sign in to play online';
    show('login');
    loginForm.elements.login.focus();
  }
  function showCode(action,id) {
    challenge=id; codeFrom=action;
    const resetting=action==='reset', newPassword=el('new-password');
    newPassword.hidden=newPassword.disabled=!resetting;
    el('code-help').textContent=resetting?'If an account uses that email, we’ll send a reset code.':
      'Enter the code we sent to your email. It expires in 10 minutes.';
    el('verify').textContent=resetting?'Reset password':'Verify code';
    show('code');
  }
  function openStudio() {
    loginForm.hidden=true;studio.hidden=false;ready=false;mounted=true;
    const creating=!profile.design;
    el('title').textContent=creating?'Create your character':purpose==='outfit'?'Change outfit':'Rebuild your character';
    el('cost').textContent=creating?'First character · Free':purpose==='outfit'?'Wardrobe changes are free':
      'Online cash '+dollars(profile.balance)+' · Appearance rebuild '+dollars(REBUILD_PRICE);
    el('confirm').textContent=creating?'Save & play online':purpose==='outfit'?'Save outfit':'Confirm rebuild · '+dollars(REBUILD_PRICE);
    el('confirm').disabled=true;
    show('login');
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
    } else if(event.data?.type==='studio-error')status('The character preview could not load. Close the studio and try again.');
  });
  for(const panel of Object.values(panels)){
    panel.querySelector('[data-account-close]').onclick=()=>{if(!busy)finish(false);};
    panel.addEventListener('cancel',event=>{event.preventDefault();if(!busy)finish(false);});
    for(const button of panel.querySelectorAll('[data-account-password-toggle]'))
      button.onclick=()=>showPassword(button,button.getAttribute('aria-pressed')==='false');
    for(const button of panel.querySelectorAll('[data-account-open]'))button.onclick=()=>{
      const target=button.dataset.accountOpen==='retry'?codeFrom:button.dataset.accountOpen;
      challenge=null;
      if(target==='login')showLogin();
      else show(target);
    };
    const form=panel.querySelector('form'), action=form.dataset.accountAction;
    form.onsubmit=event=>{
      event.preventDefault();
      const body=Object.fromEntries(new FormData(form));
      if(body.confirmPassword!==undefined && body.password!==body.confirmPassword){
        status('Passwords do not match.');
        form.elements.confirmPassword.focus();
        return;
      }
      void run(async()=>{
        if(action==='verify') {
          body.challenge=challenge;
        } else {
          // Older lobbies accept registration immediately and ignore the email address.
          const service=await rpc('status').catch(error=>{
            if(error.status===401 || error.status===404)return null;
            throw error;
          });
          if(service?.method!=='email-code'){
            status('This lobby uses an older sign-in system. Try again after it updates.');
            return;
          }
          if(!service.emailConfigured){
            status('The lobby cannot send email codes right now. Try again later.');
            return;
          }
        }
        const result=await rpc(action,body);
        if(result.needsEmail){
          panels['link-email'].querySelector('input[name="login"]').value=body.login;
          show('link-email');
        } else if(action!=='verify' && result.challenge)showCode(action,result.challenge);
        else if(action==='verify' && result.token){
          remember(result.token);
          profile={design:result.design,revision:result.revision,balance:result.balance};
          next();
        } else if(action==='verify' && result.passwordReset) {
          loginForm.elements.login.value=panels.reset.querySelector('input[name="email"]').value;
          showLogin();
          status('Password reset. Sign in with your new password.');
        } else status('This lobby returned an unexpected sign-in response.');
      });
    };
  }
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
  async function enter(goal='join') {
    if(pending)return false;
    purpose=goal;
    const result=new Promise(resolve=>{pending=resolve;});
    el('title').textContent='Connecting…';
    loginForm.hidden=studio.hidden=true;
    show('login');
    await run(async()=>{
      await configured;
      if(token) {
        profile=await rpc('profile');next();
      } else showLogin();
    });
    return result;
  }
  return {enter, get open(){return active?.open;}, get profile(){return profile;}, async join(){
    const {ticket}=await rpc('join');
    return {url:(await configured).href,ticket};
  }, async wear(design,service){
    profile=await rpc('save',{design,revision:profile.revision,acceptPrice:0,service});apply(profile.design);
  }, async logout(){
    if(token) {
      try { await rpc('logout'); }
      catch(error) { if(error.status!==401)throw error; }
    }
    remember('');profile=null;
  }, updateBalance(value){if(profile)profile.balance=value;}};
}
