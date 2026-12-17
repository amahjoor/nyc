// Street conversations, texts and outings use the same relationship rules.
export const socialEvents = ['ordinary', 'connection', 'mutual_flirt', 'hurt', 'repair', 'start_dating', 'break_up'];
export const messageWindow = 20;
const bounded = value => Math.max(0, Math.min(10, value));
const dateCount = n => Number.isSafeInteger(n) && n>=0 ? n : 0;
const score = (value, initial) => Number.isInteger(value) ? bounded(value) : initial;
const line = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const topic = value => line(value, 40).toLowerCase().replace(/[^a-z0-9 -]/g, '').trim();
const wording = value => value.toLowerCase().replace(/[’']/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

// These explanations are fixed strings. A saved or generated line cannot
// insert markup into the relationship panel or assign its own point value.
const reasons={
  listen:'You stayed for the whole story.',
  follow:'You remembered to ask how it went.',
  support:'You asked about something important to them.',
  share:'You shared something personal.',
  time:'You made time for them.',
  gift:'You shared something with them.',
  attack:'You hurt them in a fight.',
  shot:'You shot them.',
  collision:'You hit them with a vehicle.',
  insult:'That remark hurt.',
  threat:'You threatened them.',
  steal:'You took their wallet.',
  neglect:'You spent the visit on your phone.',
  repair:'An apology helped. Trust takes longer.',
  interest:'You both showed interest.',
  connection:'You found common ground.',
  separation:'You ended the relationship.',
};
const validReason=value=>typeof value==='string' && Object.hasOwn(reasons,value)?value:'';
export const relationshipReason=state=>reasons[validReason(state?.lastChange)]||'';
const trustRewards=new Set(['listen','follow','support','time','gift']);
const trustLoss={insult:2,threat:3,steal:4,neglect:1,attack:4,shot:7,collision:3};

export function readRelationship(saved) {
  const memories = [];
  for (const item of Array.isArray(saved?.memories) ? saved.memories.slice(-12) : []) {
    const key = topic(item?.key), quote = line(item?.quote, 240);
    if (key && quote && ['me', 'them'].includes(item.who)) memories.push({key, who:item.who, quote});
  }
  const closeness=score(saved?.closeness,3), tension=score(saved?.tension,0);
  // Existing saves had no trust meter. Respect established friendships
  // and partners, and carry over unresolved disagreements.
  const baseline=Math.min(7,Math.max(saved?.dating===true?6:3,closeness+1));
  return {
    closeness,tension,trust:score(saved?.trust,bounded(baseline-Math.ceil(tension/2))),
    lastChange:validReason(saved?.lastChange),
    breach:validReason(saved?.breach),
    chemistry:score(saved?.chemistry, 0), dating:saved?.dating === true,
    engaged:saved?.dating===true && saved.engaged===true && saved.married!==true,
    married:saved?.dating===true && saved.married===true,
    dates:dateCount(saved?.dates),engagedAt:dateCount(saved?.engagedAt),
    conflict:line(saved?.conflict, 140), lastOuting:line(saved?.lastOuting, 240), lastPlace:line(saved?.lastPlace,100), memories,
    lastExchangeAt:Number.isSafeInteger(saved?.lastExchangeAt) && saved.lastExchangeAt > 0 ? saved.lastExchangeAt : null,
    recentSignals:Array.isArray(saved?.recentSignals) ? saved.recentSignals.slice(-6).filter(s => typeof s === 'string').map(s => line(s, 140)) : [],
  };
}

export function relationshipContext(state, now=Date.now()) {
  const bond = state.married?'Married':state.engaged?'Engaged':state.dating ? 'Dating' : state.closeness <= 1 ? 'Distant' : state.closeness >= 7 ? 'Close friends' : state.closeness === 2 ? 'Acquaintances' : 'Friends';
  const trust=state.trust??4;
  const mood=state.tension>=5?'Upset':state.tension>=2?'Guarded':state.tension?'Cooling off':trust<3?'Wary':'At ease';
  let lastTexted='';
  if (state.lastExchangeAt) {
    const days=Math.floor(Math.max(0,now-state.lastExchangeAt)/86400000);
    lastTexted=days===0?'within the last day':days===1?'about a day ago':days+' days ago';
  }
  return {bond,mood,trust,lastTexted, lastChange:relationshipReason(state), mutualInterest:state.chemistry >= 2,
    openToDating:trust>=4 && !state.dating && state.closeness >= 6 && state.chemistry >= 2 && state.tension === 0,
    openToProposal:trust>=6 && state.dating && !state.engaged && !state.married && state.dates>=3 && state.closeness>=8 && state.chemistry>=4 && state.tension===0,
    readyForVows:trust>=6 && state.engaged && state.dates>state.engagedAt && state.closeness>=8 && state.chemistry>=4 && state.tension===0,
    unresolvedConflict:state.conflict, lastOuting:state.lastOuting, memories:state.memories};
}

export function advanceRelationship(previous, answer, rows, {inPerson=false, romance=true}={}) {
  const state = readRelationship(previous);
  const burst = rows.slice(rows.findLastIndex(row => row.who === 'them') + 1);
  const latest = burst.at(-1)?.text;
  if (!latest) return state;
  if (!inPerson) state.lastExchangeAt = Date.now();
  const memory = answer?.memory, key = topic(memory?.key), quote = line(memory?.quote, 240);
  const source = memory?.who === 'them' ? [answer.text] : burst.map(row => row.text);
  if (key && quote && ['me','them'].includes(memory.who) && source.includes(quote)) {
    state.memories = state.memories.filter(note => note.key !== key && note.quote !== quote);
    state.memories.push({key, who:memory.who, quote});
    state.memories = state.memories.slice(-12);
  }
  const event = answer?.event;
  const cue=validReason(answer?.cue);
  const signature=(event==='repair'?'repair:':'')+wording(latest).slice(0,event==='repair'?133:140);
  // These two milestones come from authored, direct in-person choices.
  // A phone message or generated reply can't set them.
  if(inPerson && romance && answer?.commitment){
    if(answer.commitment==='engage' && relationshipContext(state).openToProposal){
      state.engaged=true;state.engagedAt=state.dates;
    }
    if(answer.commitment==='marry' && relationshipContext(state).readyForVows){
      state.engaged=false;state.married=true;
    }
  }
  if (!socialEvents.includes(event) || event === 'ordinary' || !signature) return state;
  if(event==='hurt'){
    // Repeating an insult after making up starts a new conflict. Distinct
    // apologies can help again, even if they used those words last time.
    if(state.tension && state.recentSignals.at(-1)===signature)return state;
    state.recentSignals=state.recentSignals.filter(key=>!key.startsWith('repair:'));
  }else if(event!=='break_up' && event!=='start_dating' && state.recentSignals.includes(signature))return state;
  // A street and neighborhood often arrive as two short texts in response to
  // one question. An address alone is ordinary conversation.
  if (event === 'connection') {
    const question = rows.findLast(row => row.who === 'them')?.text || '';
    const where = /where (?:are|r) (?:you|u)|what (?:part of town|street|neighbou?rhood)|where.*end up/i.test(question);
    if (where && burst.every(row => /^[\p{L}\d .'-]{1,48}$/u.test(row.text) && wording(row.text).split(' ').length <= 4)) return state;
  }
  switch (event) {
    case 'connection':
    case 'mutual_flirt':
      if(state.tension || (event==='mutual_flirt' && (!romance || state.trust<3)))return state;
      state.closeness=bounded(state.closeness+1);
      if(event==='mutual_flirt')state.chemistry=bounded(state.chemistry+1);
      state.lastChange=event==='mutual_flirt'?'interest':cue==='share'?'share':'connection';
      if(trustRewards.has(cue)){
        state.lastChange=cue;
        state.trust=bounded(state.trust+1);
        if(state.trust>=4)state.breach='';
      }
      break;
    case 'hurt':
      state.lastChange=state.breach=Object.hasOwn(trustLoss,cue)?cue:'insult';
      state.trust=bounded(state.trust-trustLoss[state.breach]);
      state.tension=bounded(state.tension+(cue==='shot'?8:cue==='attack'?5:3));
      state.closeness = bounded(state.closeness - 2);
      state.chemistry = bounded(state.chemistry - 1);
      state.conflict = line(latest,140);
      break;
    case 'repair':
      if (state.tension > 0) {
        state.lastChange='repair';
        state.tension = bounded(state.tension - 2);
        if (state.tension === 0) { state.conflict = ''; state.closeness = bounded(state.closeness + 1); }
      }
      break;
    case 'start_dating':
      if (romance && relationshipContext(state).openToDating) state.dating = true;
      break;
    case 'break_up':
      if (state.dating) {
        state.lastChange='separation';
        state.dating=state.engaged=state.married=false;
        state.dates=state.engagedAt=state.chemistry=0;
        state.closeness=bounded(state.closeness-2);
      }
      break;
  }
  state.recentSignals = [...state.recentSignals, signature].slice(-6);
  return state;
}

export function repeatsRecentReply(text, rows) {
  const normalized = wording(text);
  return rows.filter(row => row?.who === 'them' && typeof row.text === 'string').slice(-5).some(row => {
    const old = wording(row.text);
    if (old === normalized) return true;
    // Catch a recycled reply with a greeting tacked on. Preserve different
    // answers that share a name, location, or a short everyday expression.
    const shorter = old.length < normalized.length ? old : normalized;
    const longer = old.length < normalized.length ? normalized : old;
    return shorter.split(' ').length >= 6 && shorter.length >= longer.length * .8 && (' '+longer+' ').includes(' '+shorter+' ');
  });
}
