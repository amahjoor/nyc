import {readOutcome} from './city-conversation.js';
import {askAboutUs,partWays,relationshipOptions} from './partner-talk.js';
import {reactToLine} from './dialogue-mood.js';
import {readCheckIn} from './neighborhood-news.js';
import { publicBuild } from './release-mode.js';
import { recentContact, streetLines } from './street-reactions.js';
import {asksForPlace,groundedTurn,placeFollowUp} from './street-intent.js';
import {chatFrames} from './chat-stream.js';
import {hashOf} from './human-looks.js';
import {streetKey, characterFor, characterBrief, personalQuestion, interestQuestion, nightOutQuestion, personalTurn, sharesNumber, romanceAllowed} from './npc-character.js';
import {relationshipChange} from './relationship-view.js';
import {advanceRelationship, readRelationship, relationshipContext, socialEvents} from './phone-relationships.js';
import {invitationKind, planQuestion} from './social-outings.js';
// Each encounter uses a stable cast identity and a small, bounded conversation history.
const names = ['Sam','Riley','Alex','Jamie','Robin','Jules','Casey','Frankie','Morgan','Drew','Ari','Charlie','Jess','Lee','Nico','Quinn'];
const stories = [
  ['I take photos on this block.','I like catching reflections in the windows just before the lights come on.','What was your favorite shot?','A cyclist in a yellow coat. For half a second the whole window looked like sunshine.'],
  ['I’m trying to sketch this street from memory.','Every time I get one building right, I realize I forgot the one next door.','What do you draw first?','The fire escapes. Once I have those down, I can place the windows.'],
  ['I keep a little notebook of things I overhear.','My favorite entry this week is just “the pigeon knows.” I wish I’d heard the rest.','What else is in the notebook?','Half a grocery list and a very serious argument about folding a slice.'],
  ['I sing harmony with a couple of friends.','We meet once a week. I’m still working on a note that keeps getting away from me.','What do you like about singing together?','That second when nobody is louder than anyone else. You can feel it click.'],
  ['I like growing herbs on my windowsill.','My basil survived the summer. The mint would take over the apartment if I let it.','What do you make with the basil?','Tomato toast. I save the biggest leaves for the first really good tomato.'],
  ['I collect little sounds around the city.','I caught a lovely rhythm between a loose grate and a delivery cart the other day.','What are you listening for today?','A quiet second between the brakes and the horns. There’s usually a bird in there.'],
];
const clip = (s,n) => typeof s==='string' ? s.trim().slice(0,n) : '';
const asksForNumber = text => /(?:exchange|swap) numbers|(?:your|my) (?:phone )?number|keep in touch/i.test(text);
const starters = ['How’s your day going?', nightOutQuestion];

let lastWarm=-Infinity;
export function warmStreetModel() {
  const now=Date.now();
  if(publicBuild || now-lastWarm<5_000) return;
  lastWarm=now;
  fetch('./api/street/warm',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}).catch(()=>{});
}

export function streetIdentity(person) {
  const base=streetKey(person), seed=hashOf(base);
  return {key:base,name:person.socialContact?.name ?? names[seed%names.length],story:stories[base==='maya'?0:Math.floor(seed/names.length)%stories.length],look:person.look};
}

export function savedConversations(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(-32).filter(entry=>typeof entry?.key==='string' && Array.isArray(entry.rows)).map(entry=>({
    key:entry.key.slice(0,100), rows:entry.rows.slice(-10).filter(r=>['me','them'].includes(r?.who) && clip(r.text,300))
      .map(r=>({who:r.who,text:clip(r.text,300)})),
    playerName:clip(entry.playerName,32),followUp:clip(entry.followUp,95),pastEncounter:clip(entry.pastEncounter,120),
    turns:Number.isInteger(entry.turns) && entry.turns>=0 ? entry.turns%65536 : 0,
    news:readCheckIn(entry.news),outcome:readOutcome(entry.outcome),
    subjects:Array.isArray(entry.subjects)?entry.subjects.filter(k=>typeof k==='string' && k.length<=16).slice(-4):[],
    relationship:readRelationship(entry.relationship ?? {closeness:2}),
  }));
}

export function encounter(records,key) {
  const index=records.findIndex(record=>record.key===key);
  const entry=index<0 ? {key,rows:[],followUp:'',pastEncounter:''} : records.splice(index,1)[0];
  records.push(entry);
  if (records.length>32) records.shift();
  return entry;
}

export function recordStreetTurn(work, identity, entry, answer, rows) {
  const phone=work.phone?.();
  if (phone?.recordStreetTurn?.(identity, answer, rows)) return;
  const state=entry.relationship ?? readRelationship({closeness:2});
  const romance=romanceAllowed(characterFor(identity.key, identity.look), state, work.sim.player.age);
  entry.relationship=advanceRelationship(state, answer, rows, {inPerson:true, romance});
}

function offlineTurn({name,story},facts,rows) {
  const latest=rows.at(-1).text.toLowerCase();
  if (facts.actions.includes('number') && asksForNumber(latest))
    return {text:'Yeah, let’s keep in touch.',action:'number',followUp:'What are you up to later?'};
  if (asksForPlace(latest) && facts.nearby)
    return {text:`There’s ${facts.nearby} close by. Want me to point it out?`,action:'map',followUp:'What do you like about this block?'};
  if (/\b(?:selling|buy|have|want|spare|get|need)\b.*\bcoffee\b/.test(latest) && facts.actions.includes('coffee'))
    return {text:'Actually, I could go for a coffee. Are you selling?',action:'coffee',followUp:'How do you take yours?'};
  if (/\b(?:spare (?:change|a (?:dollar|buck))|have any change|got (?:a dollar|any change))\b/.test(latest) && facts.actions.includes('change'))
    return {text:'Want me to check my pockets?',action:'change',followUp:'How’s the rest of your day going?'};
  const simple=latest.replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  if(/^((hey |hi )?(my name is|call me) )/.test(simple) && facts.playerName)
    return {text:'Hey, '+facts.playerName+'. I’m '+name+'.',followUp:'What do you do for work?'};
  if (/my name|remember me/.test(latest) && facts.playerName) return {text:'You told me to call you '+facts.playerName+'.'};
  if (/your name|who are you/.test(latest)) return {text:'I’m '+name+'.',followUp:'What do you do for work?'};
  if (latest===story[2].toLowerCase()) return {text:story[3],followUp:personalQuestion,event:'connection'};
  const recent=rows.filter(r=>r.who==='them').map(r=>r.text);
  function fresh(...lines){
    const unused=lines.filter(line=>!recent.includes(line));
    const pool=unused.length?unused:lines;
    return pool[(hashOf(name)+rows.length)%pool.length];
  }
  if(facts.relationship?.unresolvedConflict)return {text:fresh('Can we talk about what happened first?','I’m still thinking about what you said.'),followUp:'Why are you upset with me?'};
  if(/^(?:i )?(?:missed|lost) (?:my |the |a )?(?:train|bus|ferry)\b/.test(simple))
    return {text:'That moment when the doors close right in front of you. Where were you headed?'};
  if(/^(?:hey|hi|hello|hi there|yo|can we talk|got a minute|can i ask you something)$/.test(simple))
    return {text:fresh('Hey. What’s up?','Sure, I’ve got a minute.','Hi there. What’s on your mind?')};
  if(/\b(?:tell me about yourself|what do you do for fun|what do you like about this block|your hobbies|your free time)\b/.test(simple))
    return {text:story[0]+' '+story[1],followUp:story[2]};
  if(/^(?:what do you think of|do you like|whats your favorite thing about) (?:this city|new york(?: city)?|nyc|living here)$/.test(simple))
    return {text:fresh('I love that you can have a favorite bench and somehow it feels like your own little backyard.','I can get a decent meal on the walk home at midnight. Ask me again when the rent’s due.','I like that I see the same people every morning. We’re all late together.'),followUp:'Are you from around here?'};
  if(/^(?:lol|haha|lmao|thats funny|thats wild|no way|i know right|thats crazy)$/.test(simple))
    return {text:fresh('I wish I’d taken a picture.','Right? I had the same reaction.','That was my face too.')};
  if(/^(?:what|sorry what|say that again|can you repeat that|come again|what did you say)$/.test(simple) && recent.length)
    return {text:recent.at(-1)};
  if(/^(?:yeah|yes|yup|sure|ok|okay|no|nah|nope)$/.test(simple))
    return {text:/^n/.test(simple)?'Fair enough. What’s on your mind?':'All right. Go on.'};
  // Ask for clarification instead of switching to an unrelated biography.
  const asking=latest.includes('?') || /^(?:why|where|whats?|when|who|do|how|which|can|could|is|was|are)\b/.test(simple);
  return {text:asking?fresh('I’m not sure what you mean. Can you put it another way?','I’d be guessing. What made you ask?','That’s a new one for me. What’s the story?'):
    fresh('Go on. What happened?','Tell me a little more about that.','How do you feel about it?'),followUp:personalQuestion};
}

export async function streetReply(identity,facts,rows,signal,onPartial,onSpeech) {
  if(publicBuild)return groundedTurn(facts,rows.at(-1).text) || offlineTurn(identity,facts,rows);
  try {
    const response=await fetch('./api/street/chat',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/x-ndjson'},
      body:JSON.stringify({rows:rows.slice(-10),facts}),signal});
    if (response.ok) {
      let value;
      if (response.headers.get('content-type')?.includes('application/x-ndjson')) {
        for await (const frame of chatFrames(response.body)) {
          if (frame.partial) onPartial?.(clip(frame.partial,300));
          if (frame.speech) onSpeech?.(frame.speech);
          if (frame.reply) value=frame.reply;
        }
      } else value=await response.json();
      if (clip(value?.text,300)) return {text:clip(value.text,300),followUp:clip(value.followUp,95),
        action:facts.actions.includes(value.action)?value.action:null,phones:value.phones,
        event:socialEvents.includes(value.event)?value.event:'ordinary'};
    }
  } catch (error) { if(signal.aborted) throw error; }
  return groundedTurn(facts,rows.at(-1).text) || offlineTurn(identity,facts,rows);
}

function streetGreeting(person, entry, contact) {
  if (entry?.pastEncounter === 'This player took your wallet.') return 'robbedAgain';
  if (contact) return contact === 'brush' ? 'recognize' : 'wary';
  if (entry?.pastEncounter === 'The player sold you a coffee.') return 'coffee';
  return 'greet';
}
export function greetPerson(work, person) {
  const key=streetKey(person), entry=work.record.conversations.find(row=>row.key===key);
  const contact = recentContact(person, work.sim.elapsed ?? 0);
  if(contact && person.streetContact.setting){
    if(contact==='repeat')return 'Is everything okay? You keep bumping into me.';
    if(person.sitting)return 'You caught the side of my seat. What’s up?';
    return contact==='brush'?'Oh, hi. Did you need me?':'Hey. A little room, please.';
  }
  const greeting=streetGreeting(person,entry,contact);
  if (greeting==='greet') {
    const state=work.phone?.()?.relationshipFor?.(key) ?? entry?.relationship;
    if(state?.tension && state.breach==='attack')return 'Last time I saw you, you hit me. I’m keeping my distance.';
    if(state?.tension && state.breach==='shot')return 'Stay back. I remember what you did.';
    if (state?.tension>=2) return 'Hey. I’m still bothered by how we left things.';
    if (state?.trust<3) return state.breach==='threat'?'We can talk if we keep it calm.':'Hey. What do you need?';
    if (person.socialContact && person.plan?.person===person.socialContact) {
      if(state?.dating)return 'Hey, you. I’m glad we got some time together.';
      if(person.plan.kind==='coffee')return 'I saved you a spot. How’ve you been?';
      if(person.plan.walk)return 'It’s good to get out together. What’s on your mind?';
      return 'I’m glad we could do this. How’s everything?';
    }
    const fan=!person.visit && !person.shopIdentity && !person.wound && !person.calling &&
      !work.sim.room && work.sim.creator?.recognition(key);
    if(fan)return fan;
    if (state?.closeness>=4) return entry?.playerName ? 'Hey, '+entry.playerName+'! Good to see you again.' : 'Hey! It’s good to see you again.';
  }
  return streetLines.choose(person,greeting);
}

export function talkToPerson(work,person) {
  if (!work.canTalk(person)) return;
  const identity=streetIdentity(person), entry=encounter(work.record.conversations,identity.key);
  const session=new AbortController();
  let contact=recentContact(person,work.sim.elapsed ?? 0);
  const newContact=contact && !person.streetContact.discussed;
  const needsOpening=!entry.rows.length || newContact;
  const opening=needsOpening ? greetPerson(work,person) : null;
  let place=work.talkPlace(person);
  const phone=work.phone?.();
  const character=characterFor(identity.key,identity.look);
  phone?.recognizeContact?.(identity);
  const relationship=()=>phone?.relationshipFor?.(identity.key) ?? entry.relationship ?? readRelationship({closeness:2});
  const known=()=>phone?.contactHistory?.(identity.key);
  const actions=()=>({
    number:phone?.exchangeNumbers && sharesNumber(character,relationship()) && !known() &&
      {name:'Save '+identity.name+'’s number',choose:()=>{
        phone.exchangeNumbers(identity,entry,work.streetName());
        if(known())work.sim._say?.(identity.name+' added to Contacts.');
      }},
    map:place && {name:'Show '+place.name+' on map',choose:()=>work.guide(place)},
    change:!work.streetActions.ask.has(person) && {name:'Ask for spare change',choose:()=>work.trade(person,'ask',resumeAfter('Could you spare some change?'))},
    coffee:work.record.cart && work.record.cups>0 && !work.streetActions.sell.has(person) &&
      {name:'Offer a coffee · $5',choose:()=>work.pourCoffee(person,resumeAfter('Here’s your coffee.'))},
  });
  let pending=false, suggested=null, draftTurn=null, speech=null, ending=false;
  const view=work.openTalk(identity.name,()=>work.canTalk(person),()=>{
    delete person.talkingTo;
    delete person.dialogueMood;
    session.abort();
    speech?.abort();
  },person,()=>speech?.abort());
  if (!view) return;
  person.talkingTo=work.sim.player;
  if (opening) entry.rows=[...entry.rows,{who:'them',text:opening}].slice(-10);
  if (newContact) person.streetContact.discussed=true;
  function resumeAfter(line) {
    return reply=>{
      entry.rows=[...entry.rows,{who:'me',text:line},{who:'them',text:reply}].slice(-10);
      entry.followUp='';work.save();
      if(work.canTalk(person)) talkToPerson(work,person);
    };
  }
  let lastBond=relationship();
  function draw() {
    const state=relationship();
    view.relationship?.(state,romanceAllowed(character,state,work.sim.player.age),relationshipChange(lastBond,state));
    lastBond=state;
    if(ending){
      view.render(entry.rows,[{name:'Stay together',choose:()=>{ending=false;draw();}},
        {name:'End relationship',choose:()=>{ending=false;send(partWays);}}],false,text=>{ending=false;send(text);});
      return;
    }
    const action=actions()[suggested];
    const directions=place && suggested!=='map' ? 'Any places nearby?' : null;
    const local=work.chatOptions?.(person)??[];
    if(work.disputes?.offerFor(person)){
      view.render(draftTurn?[...entry.rows,draftTurn]:entry.rows,pending?[]:
        local.map(text=>({name:text,choose:()=>send(text)})),pending,send);
      return;
    }
    const prompts=entry.followUp ? [entry.followUp,...local,personalQuestion,directions] :
      [...local,personalQuestion,...starters,directions];
    const choices=[...new Set(prompts.filter(Boolean))]
      .map(text=>({name:text,choose:()=>send(text)}));
    if(!state.tension && state.trust>=3 && state.closeness>=4 && !state.dating && !state.chemistry && romanceAllowed(character,state,work.sim.player.age))
      choices.push({name:interestQuestion,choose:()=>send(interestQuestion)});
    const gift=work.giftFor?.(person);
    if(gift)choices.unshift({name:gift.name,choose:()=>{
      if(session.signal.aborted || !work.canTalk(person))return;
      if(gift.choose())draw();
    }});
    const partner=relationshipOptions(state,romanceAllowed(character,state,work.sim.player.age));
    for(const text of partner){
      if(!choices.some(o=>o.name===text))choices.push({name:text,choose:()=>send(text)});
    }
    if(state.dating && entry.rows.at(-2)?.text===askAboutUs)
      choices.push({name:'Talk about separating…',choose:()=>{ending=true;draw();}});
    if(suggested!=='number' && actions().number) choices.push({name:'Ask to exchange numbers',choose:()=>send('Want to exchange numbers?')});
    if(known() && phone.openPlans) choices.push({name:'Make plans',choose:()=>{view.close();phone.openPlans(identity.key);}});
    if (contact) choices.unshift({name:'Sorry I bumped into you.',choose:()=>send('Sorry I bumped into you.')});
    else if (relationship().tension) {
      const apology=['You deserved better from me.','I’m sorry I hurt you.','I apologize for pushing it.',
        'I’m sorry. I should have listened to you.','I’m sorry I took things so far.'][Math.ceil(state.tension/2)-1];
      choices.unshift({name:apology,choose:()=>send(apology)});
    }
    if (action) choices.unshift({name:action.name,choose:()=>{
      if (session.signal.aborted || !work.canTalk(person) || !actions()[suggested]) return;
      view.close();
      action.choose();
    }});
    view.render(draftTurn?[...entry.rows,draftTurn]:entry.rows,pending?[]:choices,pending,send);
  }
  async function send(input) {
    const text=clip(input,240);
    if (!text || pending || session.signal.aborted || !work.canTalk(person)) return;
    speech?.abort();
    if (contact && /^(?:sorry\b|i(?:'m| am) sorry\b|my (?:bad|apologies)\b|i apologize\b)/i.test(text)) {
      const answer=person.streetContact?.setting
        ? contact==='repeat'?'Okay. A little more room this time, please.':person.sitting?'It’s okay. You just startled me.':'Hey, it happens. We’re fine.'
        : streetLines.choose(person,'apology');
      reactToLine(person,{event:'repair',text:answer});
      recordStreetTurn(work,identity,entry,{event:'repair',text:answer},[...entry.rows,{who:'me',text}]);
      entry.rows=[...entry.rows,{who:'me',text},{who:'them',text:answer}].slice(-10);
      contact=null;delete person.streetContact;
      entry.followUp='';suggested=null;draw();work.save();
      speech=new AbortController();work.speak(person,answer,undefined,speech.signal);
      return;
    }
    const direct=work.spokenTurn?.(person,text);
    if(direct){
      suggested=null;
      if(!work.canTalk(person)){
        view.close();
        work.exchangeEnded?.(person,direct);
      }else{
        draw();
        speech=new AbortController();work.speak(person,direct.text,undefined,speech.signal);
      }
      return;
    }
    pending=true;draftTurn={who:'me',text};draw();
    const introduced=text.match(/\b(?:my name is|call me)\s+([\p{L}’'-]{1,32})/iu)?.[1];
    const playerName=introduced || entry.playerName || '';
    const followUp=suggested==='map' && placeFollowUp(place,text,person);
    const looking=!followUp && asksForPlace(text);
    if(looking) place=work.talkPlace(person,text);
    const hour=work.hours(), minute=Math.floor((hour%1)*60);
    const availableActions=actions();
    const state=relationship(), romance=romanceAllowed(character,state,work.sim.player.age);
    const facts={name:identity.name,background:identity.story[0]+' '+identity.story[1],time:Math.floor(hour)+':'+String(minute).padStart(2,'0'),
      posture:person.sitting || person.drivingBus ? 'seated' : 'standing',
      personality:characterBrief(character),relationship:relationshipContext(state),romance,
      recentContact:contact ? {brush:'You and the player brushed shoulders.',shove:'The player just barged into you.',repeat:'The player has bumped into you repeatedly.'}[contact] : '',
      street:work.streetName(),nearby:place?.name || '',placeKind:place?.kind,lines:place?.lines,pastEncounter:entry.pastEncounter,playerName,
      phoneHistory:phone?.contactHistory?.(identity.key),actions:Object.keys(availableActions).filter(id=>availableActions[id])};
    const rows=[...entry.rows,draftTurn];
    let reply, voicedText;
    function voice(turn) {
      if(!turn?.text || turn.text===voicedText || session.signal.aborted || !work.canTalk(person)) return;
      speech?.abort();
      speech=new AbortController();
      voicedText=turn.text;
      work.speak(person,turn.text,turn.phones,speech.signal);
    }
    const invite=invitationKind(text);
    if (asksForNumber(text)) {
      reply=known() ? {text:'You’ve already got my number. Send me a text.'} : availableActions.number ?
        {text:'Yeah, let’s keep in touch.',action:'number'} : {text:'I’d like to get to know you a bit first.',followUp:personalQuestion};
    } else if (followUp) {
      reply=followUp;
    } else if (planQuestion(text) && phone?.meetingReminder) {
      reply={text:phone.meetingReminder(identity.key)};
    } else if (invite) {
      reply={text:known() && phone.inviteOut ? phone.inviteOut(identity.key,invite) :
        availableActions.number ? 'Let’s swap numbers so we can pick a spot.' : 'Let’s get to know each other a bit first.',followUp:personalQuestion};
    } else {
      reply=personalTurn(character,state,rows,work.sim.player.age,true);
    }
    if(!reply)try { reply=await work.talkReply(identity,facts,rows,session.signal,partial=>{
      if(!session.signal.aborted && work.canTalk(person)) view.partial(partial);
    },voice);
      // Only locally observed interactions can vouch for behavior.
      if(reply)reply={...reply,cue:undefined,commitment:undefined};
    }
    catch { if (session.signal.aborted) return; reply=offlineTurn(identity,facts,rows); }
    if (session.signal.aborted || !work.canTalk(person)) return;
    reactToLine(person,reply);
    recordStreetTurn(work,identity,entry,reply,rows);
    entry.rows=[...rows,{who:'them',text:reply.text}].slice(-10);
    entry.playerName=playerName;
    entry.followUp=reply.followUp?.length>=9 && reply.followUp.endsWith('?') ? reply.followUp : '';
    const reference=(text+' '+reply.text).toLowerCase();
    suggested=null;
    if (place && (looking || reply.text.toLowerCase().includes(place.name.toLowerCase()) ||
        (reply.action==='map' && /directions|pin|map/.test(reference)))) suggested='map';
    if (facts.actions.includes('change') && (reply.action==='change' || /\b(?:spare (?:change|a (?:dollar|buck))|my pockets)\b/.test(reference))) suggested='change';
    if (facts.actions.includes('coffee') && !looking &&
        (reply.action==='coffee' || /\b(?:selling|buy|want|spare|need|like) (?:you )?(?:a |some )?(?:cup of )?coffee\b/.test(reference))) suggested='coffee';
    if (facts.actions.includes('number') && asksForNumber(text)) {
      const agrees=/^(?:yeah|yes|sure|absolutely|of course)\b|here[’']?s my number/i.test(reply.text);
      const declines=/\b(?:no|nope|prefer not|rather not|can[’']t|don[’']t)\b/i.test(reply.text);
      if (!declines && (reply.action==='number' || agrees)) suggested='number';
    }
    draftTurn=null;pending=false;draw();work.save();
    voice(reply);
  }
  draw();
  if (opening) {
    speech=new AbortController();work.speak(person,opening,undefined,speech.signal);
  }
}
