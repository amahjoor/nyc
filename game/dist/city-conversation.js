import {episodes} from './city-episodes.js';
import {hashOf} from './human-looks.js';

const byId=new Map(episodes.map(e=>[e.id,e]));
const arcs=new Map();
for(const e of episodes)for(const scene of e.scenes){
  if(!arcs.has(scene))arcs.set(scene,[]);
  arcs.get(scene).push(e);
}
const normalize=t=>t?.trim().toLowerCase().replace(/[’']/g,'').replace(/[^\p{L}\p{N} ]/gu,'').replace(/\s+/g,' ');
const wasRecent=(entry,id)=>entry?.subjects?.includes('~'+id);
const protectedTurn=new Set(['calling','check','hurt','bump','nearMiss','fan']);
const urgent=ctx=>protectedTurn.has(ctx.special) || ctx.inRange;
const interrupted=ctx=>ctx.table && (ctx.table.m.permission==='no' || ctx.table.m.patience>0);

// A save stores a story key and two bounded choices. The next meeting
// can take place anywhere. "How did it go?" belongs to the person, not
// the chair or the shop they were in when they shared the story.
export function readOutcome(out){
  if(out && byId.has(out.id) && [0,1,2].includes(out.path) && [0,1].includes(out.end))
    return {id:out.id,path:out.path,end:out.end};
}

function settings(ctx,p){
  const r=ctx.room;
  if(r){
    const place=r.place?.kind;
    if(ctx.table){
      if(p.laptop)return ['desk','coffee'];
      if(p.reading)return ['book','meal'];
      if(r.kind==='bar')return ['bar','meal'];
      if(['coffee','bakery','cafe'].includes(place) || r.style==='coffee')return ['coffee','meal'];
      return ['meal'];
    }
    if(ctx.title==='Barista')return ['barista','counter'];
    if(ctx.title==='DJ')return ['music'];
    if(ctx.title==='Chef')return ['cook','service'];
    if(ctx.title==='Bartender')return ['bartender','service'];
    if(ctx.title==='Server')return ['server','service'];
    if(ctx.title==='Barber' || place==='barber')return ['barber'];
    if(place==='gym')return ['gym'];
    if(['books','library'].includes(place) || p.reading)return ['book'];
    if(['music','records','vinyl'].includes(place))return ['music'];
    if(['Staff','Cashier'].includes(ctx.title))return r.kind==='eat'?['service','counter']:['counter'];
    return ['shop'];
  }
  if(p.subway)return ['train'];
  if(ctx.moment==='court')return ['court'];
  if(ctx.moment==='rain')return ['rain'];
  if(p.reading)return ['book'];
  if(p.sitting)return [p.patioStop?'meal':'bench','street'];
  if(p.carry?.includes?.('coffee'))return ['coffee','street'];
  return ['street'];
}

// Keep the same choice through menu redraws and speech recognition.
// Switching to a different speaker shouldn't give them the same anecdote.
const recentByRecord=new WeakMap(),optionsByPerson=new WeakMap();
function pick(work,ctx,p){
  const settingsHere=settings(ctx,p);
  const cache=optionsByPerson.get(p),scope=settingsHere.join('/');
  const turns=ctx.entry?.turns||0;
  if(cache?.record===work.record && cache.scope===scope && cache.turns===turns)return cache.lines;
  const local=recentByRecord.get(work.record)||[];
  const {seed,warmth,planning,sociability,curiosity}=ctx.character;
  const interests=[curiosity>0?'art':'home',planning>0?'work':'detour',sociability?'neighbors':'quiet',warmth?'family':'city'];
  const free=interests[(seed+turns)%interests.length];
  const lines=[];
  function select(keys){
    for(const key of keys){
      const pool=(arcs.get(key)||[]).filter(e=>!wasRecent(ctx.entry,e.id) && !local.includes(e.id) && !lines.includes(e));
      if(pool.length){
        lines.push(pool[hashOf(seed+'|'+scope+'|'+key+'|'+turns)%pool.length]);
        return;
      }
    }
  }
  select(settingsHere);
  // A train ride can pass a dozen other commuters. Once the local
  // stories run out, lean on each person's interests instead.
  const topics=[free,...interests,'city','home','art','detour','work','neighbors','family','quiet'];
  select(topics);
  if(lines.length<2)select(topics);
  optionsByPerson.set(p,{record:work.record,scope,turns,lines});
  return lines;
}

export function currentBeat(ctx){
  if(urgent(ctx))return;
  const active=ctx.recent?.thread;
  if(active){
    const e=byId.get(active.id);
    if(!e || active.room!==ctx.room?.place?.id)return;
    const {path}=active;
    if(path==null)return {e,lines:e.paths.map(row=>row[0]),positive:'Hear them out',negative:'Take a dig'};
    const row=e.paths[path];
    return {e,path,lines:[row[2],row[4]],positive:path===2?'Walk it back':'Follow up',negative:path===2?'Double down':'Push back'};
  }
  const out=ctx.entry?.outcome;
  if(out && !ctx.recent && !ctx.state.tension && !interrupted(ctx)){
    const e=byId.get(out.id);
    if(e)return {e,out,lines:[e.returning[0]],positive:'Check back'};
  }
}

export function otherQuestions(work,p,ctx){
  if(urgent(ctx) || interrupted(ctx) || ctx.state.tension || ctx.special && ctx.special!=='friend' ||
    ctx.table?.busy && ctx.table.m.used.has('follow'))return [];
  return pick(work,ctx,p).map(e=>e.question);
}

function answer(ctx,player,text,event='ordinary',extra={}){
  const sharp=event==='hurt';
  return {player,text,name:ctx.identity.name,event,sharp,intent:sharp?'taunt':event==='repair'?'apology':'greet',
    cue:sharp?'insult':event==='connection'?'listen':undefined,result:sharp?'objects':'greets',...extra};
}

export function cityReply(work,p,ctx,kind,said){
  if(urgent(ctx))return;
  const beat=currentBeat(ctx);
  const input=normalize(said);
  if(beat){
    const {e,path,out,lines}=beat;
    let index=said?lines.findIndex(line=>normalize(line)===input):
      kind==='greet' || kind==='apology' && path===2?0:kind==='taunt' && lines.length>1?lines.length-1:-1;
    if(index<0 && /^(?:tell me more|really|go on|and then|what happened|how come|what happened next)$/.test(input))index=0;
    if(index>=0){
      const spoken=said||lines[index];
      if(out){
        const branch=out.path===2 ? 3:out.end===0 ? 1:2;
        return answer(ctx,spoken,e.returning[branch],'connection',{recalled:true,cue:'follow'});
      }
      if(path==null){
        const text=e.paths[index][1];
        return answer(ctx,spoken,text,index===2?'hurt':'ordinary',{thread:{id:e.id,room:ctx.room?.place?.id,path:index}});
      }
      const line=e.paths[path][index===0?3:5];
      const event=path===2?(index?'hurt':'repair'):index?'ordinary':'connection';
      return answer(ctx,spoken,line,event,{outcome:{id:e.id,path,end:index}});
    }
  }
  if(!said || ctx.state.tension || interrupted(ctx))return;
  const e=pick(work,ctx,p).find(e=>normalize(e.question)===input);
  if(!e)return;
  return answer(ctx,said,e.start,'ordinary',{thread:{id:e.id,room:ctx.room?.place?.id}});
}

export function keepBeat(work,entry,turn){
  if(turn.recalled)delete entry.outcome;
  if(turn.outcome)entry.outcome=turn.outcome;
  const id=turn.thread?.id;
  if(!id || turn.thread.path!=null)return;
  const history=recentByRecord.get(work.record)||[];
  recentByRecord.set(work.record,[...history.filter(k=>k!==id),id].slice(-12));
  const key='~'+id;
  entry.subjects=[...(entry.subjects||[]).filter(s=>s!==key),key].slice(-4);
}
