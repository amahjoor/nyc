// Loop is an in-world audience. The save contains numbers, titles and
// local media keys only. No frames, comments or names go to the lobby.
export const CLIP_LIMIT=12,MIN_TAKE=2.5,MAX_TAKE=12;
export const clipThemes=['street','food','rides','music','sports','water','style','life'];
const beats=[4,16,42,90,162];
const portions=[0,.09,.24,.50,.81,1];
const viewsAt=(p,wave)=>Math.round(p.reach*portions[wave]);
const clamp=(v,cap=1)=>Number.isFinite(v)?Math.min(cap,Math.max(0,v)):0;
const int=(v,cap=1e8)=>Math.trunc(clamp(v,cap));
const validKey=k=>typeof k==='string' && /^[a-z0-9-]{8,72}$/i.test(k);
const clean=(s,n=44)=>typeof s==='string'?s.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,n):'';
const themeOf=t=>clipThemes.includes(t)?t:'street';

export function clipScope(place={}){
  const {kind,style}=place;
  if(['bar','cafe','restaurant','coffee','bakery'].includes(style) ||
     ['pizza','deli','coffee','bakery','bar','restaurant'].includes(kind))return 'food';
  if(['club','music','recording','records'].includes(kind) || style==='club')return 'music';
  if(['gym','sports'].includes(kind))return 'sports';
  if(['clothes','shoes','barber','salon','jewelry'].includes(kind))return 'style';
  return kind?'life':'street';
}

// Stable across frames and saves. A follower stays a follower when the
// player turns round or meets the same local on the following day.
function roll(key){
  let n=2166136261;
  for(let i=0;i<key.length;i++)n=Math.imul(n^key.charCodeAt(i),16777619);
  return ((n^(n>>>16))>>>0)/4294967296;
}
export function readTake(t){
  if(!validKey(t?.id) || !Number.isFinite(t.seconds) || t.seconds<MIN_TAKE || t.seconds>MAX_TAKE+.5)return;
  return {id:t.id,seconds:clamp(t.seconds,MAX_TAKE),place:clean(t.place,54)||'New York',
    theme:themeOf(t.theme),selfie:!!t.selfie,flipped:!!t.flipped,
    motion:clamp(t.motion),detail:clamp(t.detail),light:clamp(t.light)};
}

function readPost(row){
  const take=readTake(row);
  if(!take)return;
  const start=clamp(row.start,take.seconds-MIN_TAKE);
  const length=Math.max(MIN_TAKE,clamp(row.length,take.seconds-start));
  return {...take,start,length,title:clean(row.title)||take.place,track:validKey(row.track)?row.track:null,
    wave:int(row.wave,beats.length),age:clamp(row.age,beats.at(-1)),reach:int(row.reach,75000),
    rate:clamp(row.rate,.095),viral:!!row.viral};
}

export const clipViews=p=>viewsAt(p,p.wave);
export const clipLikes=p=>Math.round(clipViews(p)*(.041+1.2*p.rate));
export const clipFollows=p=>Math.round(clipViews(p)*p.rate);
export const clipIncome=p=>Math.floor(clipViews(p)/160);
export const growing=p=>p.wave<beats.length;

function results(clip,followers,recent){
  // Reward a legible shot, holding a subject, a cut or reverse angle,
  // and taking the camera somewhere new. Very shaky footage loses detail.
  const movement=Math.max(0,1-Math.abs(clip.motion-.44)*1.83);
  const time=Math.min(1,clip.length/6);
  const finish=clip.detail*.29+clip.light*.2+movement*.25+time*.18+(clip.flipped ? .08:0);
  const overlap=recent.slice(0,3).filter(p=>p.place===clip.place && p.theme===clip.theme).length;
  const variety=1/(1+overlap*.75);
  const listen=clip.track ? 1.22:1;
  const quality=finish*variety;
  const fans=Math.min(7100,Math.sqrt(followers)*13);
  const surprise=roll(clip.id+'!'),trend=roll(clip.id+'~');
  const viral=quality>.54 && surprise<(.035+quality*.113);
  const audience=(37+fans+finish**2*1220)*(.68+trend*.72)*variety*listen;
  return {reach:Math.min(75000,Math.round(audience*(viral?14:1))),
    rate:.009+.044*quality,viral};
}

export class CreatorCareer{
  constructor(){this.restore();}
  restore(state){
    this.followers=int(state?.followers);
    this.views=int(state?.views,1e10);
    this.balance=int(state?.balance);
    this.paid=int(state?.paid);
    this.posts=[];
    const seen=new Set();
    if(Array.isArray(state?.posts))for(const row of state.posts.slice(0,CLIP_LIMIT)){
      const post=readPost(row);
      if(post && !seen.has(post.id)){this.posts.push(post);seen.add(post.id);}
    }
    this.draft=readTake(state?.draft);
    if(seen.has(this.draft?.id))this.draft=null;
    this.active=this.posts.some(growing);
    this.revision=0;
    this.clock=0;
    this.nextScan=this.nextGreeting=0;
    this.greeted=new Set();
  }
  record(){
    const {followers,views,balance,paid,posts,draft}=this;
    return {followers,views,balance,paid,posts:posts.map(p=>({...p,age:Math.floor(p.age)})),draft:draft && {...draft}};
  }
  get space(){return this.posts.length<CLIP_LIMIT && !this.draft;}
  saveDraft(take){
    if(!this.space || this.posts.some(p=>p.id===take?.id))return false;
    const draft=readTake(take);
    if(!draft)return false;
    this.draft=draft;this.revision++;
    return true;
  }
  publish({id,title,start=0,end,track=null}){
    if(!this.draft || this.draft.id!==id || this.posts.length>=CLIP_LIMIT)return;
    const duration=this.draft.seconds;
    if(end==null)end=duration;
    if(!Number.isFinite(start) || !Number.isFinite(end) || start<0 || end>duration+.001 || end-start<MIN_TAKE-.001)return;
    const post=readPost({...this.draft,title,start,length:end-start,track});
    Object.assign(post,results(post,this.followers,this.posts));
    this.draft=null;
    this.posts.unshift(post);
    this.revision++;this.active=true;
    return post;
  }
  remove(id){
    if(this.draft?.id===id)this.draft=null;
    else{
      const i=this.posts.findIndex(p=>p.id===id);
      if(i<0)return false;
      this.posts.splice(i,1);
    }
    this.revision++;
    return true;
  }
  cashOut(sim){
    if(!this.balance || !Number.isFinite(sim.cash))return 0;
    const deposit=Math.min(Math.floor(1e8-sim.cash),this.balance);
    if(deposit<=0)return 0;
    this.balance-=deposit;this.paid+=deposit;sim.cash+=deposit;this.revision++;
    return deposit;
  }
  recognition(key){
    if(this.followers<10 || this.clock<this.nextGreeting || this.greeted.has(key))return;
    const odds=Math.min(.63,.014+Math.sqrt(this.followers)*.0056);
    if(roll('follow/'+key)>=odds)return;
    const p=this.posts.find(p=>clipFollows(p)>0);
    if(!p)return;
    this.nextGreeting=this.clock+48;
    if(this.greeted.size>=150)this.greeted.delete(this.greeted.values().next().value);
    this.greeted.add(key);
    const place=p.place;
    const lines=[
      'Oh, hey! I follow you on Loop.',
      'Wait, you’re the one who filmed that bit at '+place+'!',
      'I sent that '+place+' clip to my sister. She lives out west now.',
      'You look different in person. I know you from Loop!',
      'My roommate and I follow you. What are you filming next?',
    ];
    if(p.theme==='food')lines.push('We went there after your video. You didn’t mention that line!');
    if(p.track)lines.push('I’ve had that tune from your video in my head all week.');
    return lines[Math.floor(roll(key+p.id)*lines.length)];
  }
  step(dt){
    if(!Number.isFinite(dt) || dt<=0)return;
    this.clock+=dt;
    if(!this.active)return;
    this.active=false;
    for(const p of this.posts){
      if(!growing(p))continue;
      p.age=Math.min(beats.at(-1),p.age+dt);
      const before=p.wave;
      while(growing(p) && p.age>=beats[p.wave])p.wave++;
      if(growing(p))this.active=true;
      if(before===p.wave)continue;
      const from=viewsAt(p,before);
      this.views+=clipViews(p)-from;
      this.followers+=clipFollows(p)-Math.round(from*p.rate);
      this.balance+=clipIncome(p)-Math.floor(from/160);
      this.revision++;
    }
  }
}
