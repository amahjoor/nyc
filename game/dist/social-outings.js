import {restoreHomeVisit} from './home-visits.js';
import {KIND, isOpen, placeName} from './places.js';
import {personalQuestion, personalTurn, romanceAllowed} from './npc-character.js';
import {advanceRelationship} from './phone-relationships.js';
import {nearCompanion, readWalk} from './companion-walk.js';

export const outings = {
  home:{groups:[],visit:'spent time together'},
  walk:{groups:['cafe','bodega','food','dining'], visit:'took a walk'},
  coffee:{groups:['cafe'],visit:'met for coffee'},
  meal:{groups:['food','dining','cafe'], visit:'shared a meal'},
  bar:{groups:['bar'], visit:'went out for drinks'},
  date:{groups:['cafe','dining','food'], visit:'went on a date'},
};

export function invitationKind(text) {
  // Mentioning yesterday's lunch or asking for directions is not an invitation.
  const invite = /^(?:hey[, ]+)?(?:wanna|want to|would you like to|do you want to|let['’]?s|can we|how about we|will you)\s+(.+?)[?.!]*$/i.exec(text.trim());
  if (!invite) return null;
  if (/^(?:come (?:over|to (?:my place|my apartment|my house))|hang out at (?:my place|mine)|visit me at home)(?: tonight| today| later)?$/i.test(invite[1])) return 'home';
  if (/\b(?:go on a date|go out with me|make it a date)\b/i.test(invite[1])) return 'date';
  if (/\b(?:(?:go for|take) a walk|walk together|walk with me)\b/i.test(invite[1])) return 'walk';
  if (/\b(?:(?:grab|get|have|meet (?:up )?for|go (?:out )?for) (?:some |a )?coffee|meet at (?:a |the )?caf[eé])/i.test(invite[1])) return 'coffee';
  if (/\b(?:grab|get|have) (?:a drink|drinks)|\b(?:hit|go to|meet at) (?:the|a) bar\b/i.test(invite[1])) return 'bar';
  if (/\b(?:grab|get|have) (?:some |a )?(?:food|lunch|dinner|breakfast|bite|slice)|\b(?:go out to eat|eat together)\b/i.test(invite[1])) return 'meal';
  return null;
}

export function planQuestion(text) {
  return /\b(?:where (?:are|should|will) we (?:meet(?:ing)?|go(?:ing)?)|where (?:is|was) (?:our|the) (?:date|meetup)|what(?:’s|'s| are) our plans)\b/i.test(text);
}

export function declinesOuting(kind, character, state, playerAge) {
  if(kind==='home'){
    if(character.guest || !(playerAge>=18 && character.age>=18))return 'Let’s meet somewhere public.';
    if(state.tension || !(state.trust>=5 && state.closeness>=5))return 'I’d like to know you better before I come over. How about coffee first?';
  }
  if (kind === 'bar' && !(playerAge >= 21 && character.age >= 21)) return 'Let’s grab food instead.';
  if (kind === 'date' && !romanceAllowed(character, state, playerAge)) return 'I’d like to keep this a friendship.';
  if (state.tension >= 2) return 'I’m still upset about what happened. Can we talk first?';
  if(state.trust<2 || kind==='date' && (state.trust<3 || state.tension))
    return 'I need some time before I can make plans with you again. Let’s talk first.';
  if (state.closeness < 3) return 'Let’s get to know each other a little better first.';
  if (kind === 'date' && !state.dating && (!state.chemistry || state.tension)) return 'Could we talk about how we feel first?';
  if (kind === 'bar' && character.sociability === 0 && state.closeness < 6) return 'Could we get a bite somewhere quieter? I’d like to hear you.';
  return '';
}

export function findMeetingPlace(kind, places, now, closed) {
  let best = null, distance = Infinity;
  for (const place of places) {
    if (!outings[kind].groups.includes(KIND[place.kind]?.group) || !isOpen(place.kind, now.hours) || closed?.(place)) continue;
    const next = Math.hypot(place.x - now.x, place.z - now.z);
    if (next < distance) { best = place; distance = next; }
  }
  return best && {id:best.id, kind:best.kind, name:placeName(best), x:best.x, z:best.z};
}

export function readOuting(saved) {
  if(saved?.kind==='home')return restoreHomeVisit(saved);
  const place = saved?.place;
  if (!Object.hasOwn(outings, saved?.kind) || !outings[saved.kind].groups.includes(KIND[place?.kind]?.group) ||
      !(typeof place.id === 'string' || Number.isSafeInteger(place.id)) || typeof place.name !== 'string' ||
      !place.name.trim() || !Number.isFinite(place.x) || !Number.isFinite(place.z)) return null;
  const plan={kind:saved.kind, place:{id:place.id, kind:place.kind, name:place.name.slice(0,100), x:place.x, z:place.z}};
  const walk=readWalk(saved.walk);
  if (walk) plan.walk=walk;
  return plan;
}

export function atMeetingPlace(place, now) {
  if (now.onFoot === false) return false;
  if(place.kind==='residence')return now.roomId===place.id;
  if (now.roomId != null) return now.roomId === place.id;
  return Math.hypot(now.x - place.x, now.z - place.z) <= 6;
}

const dateNights=[
  ['When did you know you wanted to see me again?', 'Tell them about the first time you made each other laugh', 'We remembered the first time we made each other laugh.', 'I was trying so hard to play it cool. Then you started laughing too.'],
  ['If we had the whole city to ourselves for one night, where would we go?', 'Take the long way home together', 'We planned a walk with no directions.', 'Deal. No map. First one to ask where we are buys breakfast.'],
  ['I never asked. What should we tell people about how we met?', 'Give them the unflattering version', 'We decided to tell the whole messy story.', 'You know what? That’s my favorite version. Keep the part where I forgot what I was saying.'],
  ['I’m putting together a playlist for us. I need a first song.', 'Pick a song for a dance in the kitchen', 'We picked a song for our kitchen.', 'I’m warning you now. If it comes on, we’re dancing. I don’t care if the toast burns.'],
  ['One thing I’d keep from tonight is how quiet it got when you sat down.', 'Put the phones away for the evening', 'We made time to be together without our phones.', 'Thank you. I’ve been waiting all day to have you to myself.'],
  ['What do you think we’ll be doing ten years from now?', 'Save this table for the same day in ten years', 'We picked a table to come back to in ten years.', 'I’m writing this down. You’d better wear that same outfit.']
];

export function outingScene(kind, character, name, place, state) {
  let [setting, greeting] = {
    home:[`At your place · ${place}`, state?.dating?'I like having a little time with you away from everything.':'Thanks for having me over. What’s the plan?'],
    coffee:[`Coffee break at ${place}.`, 'I’m glad you asked. I needed a minute away from everything.'],
    meal:[`The menus arrive at ${place}.`, 'Two things look good. Want to split something?'],
    bar:[`A booth opens up near the back of ${place}.`, 'Oh, I know this song by heart.'],
    date:[`You and ${name} find a table at ${place}.`, 'I’m glad we called this a date.'],
  }[kind];
  const choices = {
    home:{name:'Trade stories about your first apartments',detail:'We traded stories about our first apartments.',
      text:['My first place had a stove with one good burner. I learned to make a whole dinner in one pot.',
        'I put a chair by the window before I even got a bed. I could sit there all night.',
        'I threw a housewarming before I had furniture. We had six people on the floor and my mother on a suitcase.'][character.sociability],
      event:'connection'},
    coffee:{name:'Ask what they’d do with a free afternoon',detail:'We talked about taking an afternoon off together.',text:['I’d get a book and find a patch of sun. You could come. We wouldn’t have to talk.','We could walk down to the water and take the long way back.','I’d call up everybody who keeps saying we should get together. Starting with you.'][character.sociability],event:'connection'},
    meal:{name:'Suggest splitting the house special', detail:'You suggested splitting the house special.', text:character.curiosity ? 'Yes! Half the fun is trying something together.' : 'I usually get my regular. Want a bite of mine, too?', event:character.curiosity ? 'connection' : 'ordinary'},
    bar:{name:'Take the booth and talk', detail:'We took the booth at the back so we could talk.', text:character.sociability < 2 ? 'Perfect. I was hoping we’d get a chance to talk.' : 'Let’s catch up here. You have to hear the next song with me, though.', event:'connection'},
    date:{name:'Tell them you’d like a second date', detail:'We both said we wanted a second date.', text:'Me too. I like the way it feels to be here with you.', event:'mutual_flirt'},
  };
  if(kind==='date' && state?.dates){
    const [ask,option,detail,text]=dateNights[(state.dates-1+character.seed)%dateNights.length];
    greeting=ask;
    choices.date={name:option,detail,text,event:'mutual_flirt'};
  }
  return {opening:setting+' “'+greeting+'”', greeting, choices:[
    choices[kind],
    {name:'Ask what’s happening in their life', detail:'You asked about my life. '+character.bond[0], text:character.bond[0], event:'connection',
      memory:{key:'people in my life',who:'them',quote:character.bond[0]}},
    {name:'Spend the visit scrolling on your phone', detail:'You spent most of the visit looking at your phone.', text:character.sensitivity === 0 ? 'You seem busy. Let’s catch up another time.' : 'I set aside time for this. I wish you’d been here with me.', event:character.sensitivity === 0 ? 'ordinary' : 'hurt'},
  ]};
}

// The address book owns one outstanding invitation. Both the handset and the
// person at the venue refer to this object, including after loading a save.
export function createOutings({places,homes=()=>[],ring, state, isClosed, relationships, save, meet, cornerWalk, chat, speak, notice, onVisit, readyToMeet}) {
  let plan = null, visiting = null, revision=0;
  function showDialogue(current,line,choices,available,message=line) {
    if(!available())return;
    const speech=new AbortController();
    meet(current.person.name,message,choices,available,null,null,()=>{
      speech.abort();
      if(visiting===current)visiting=null;
    });
    visiting=current;
    speak?.(current,line,speech.signal);
  }
  function refusal(person, kind) {
    return declinesOuting(kind, person.character, relationships.get(person.id), state().playerAge);
  }
  function venueUnavailable() {
    const boundary = refusal(plan.person, plan.kind);
    if (boundary) return boundary;
    if(plan.kind==='home')return homes().some(p=>p.id===plan.place.id)?'':'That home is unavailable. Choose another place to meet.';
    return !isOpen(plan.place.kind, state().hours) || isClosed?.(plan.place) ? 'The place is closed. Come back when it opens or cancel the plan.' : '';
  }
  const unavailable=()=>plan && !plan.walk ? venueUnavailable() : '';
  function arrived() {
    if (!plan) return false;
    const now=state();
    if(plan.kind==='home' && !plan.admitted)return !plan.wait && atMeetingPlace(plan.place,now);
    const near=plan.walk?nearCompanion(plan.walk,now):(plan.kind!=='walk' || now.roomId==null) && atMeetingPlace(plan.place,now);
    return near && (!readyToMeet || readyToMeet(plan));
  }
  function invite(person, kind, offeredPlace) {
    if (plan) return plan.person === person ? `We already have plans at ${plan.place.name}.` : `You already have plans with ${plan.person.name} at ${plan.place.name}.`;
    const no = refusal(person, kind);
    if (no) return no;
    if(kind==='home'){
      const available=homes();
      const home=offeredPlace?available.find(p=>p.id===offeredPlace.id):available[0];
      if(!home)return 'Rent or buy a home in Listings to host a visit.';
      const {name,id,x,z}=home;
      revision++;plan={person,kind,place:{name,id,x,z,kind:'residence'},wait:12+(person.character.seed>>>0)%16};
      save();return 'I’ll head over to '+name+'. I’ll buzz when I’m downstairs.';
    }
    const place = offeredPlace ?? findMeetingPlace(kind, places(person), state(), isClosed);
    if (offeredPlace && (!isOpen(place.kind,state().hours) || isClosed?.(place))) return 'That place has closed since I texted. Let’s pick another time.';
    if (!place) return kind==='coffee'?'I can’t find an open café nearby. How about a walk?':kind==='walk'?'I don’t know a spot to meet around here.':kind === 'bar' ? 'I don’t know an open bar around here.' : 'I don’t know an open place to eat around here.';
    revision++;plan = {person, kind, place};
    save();
    if (kind === 'walk') return `Meet me outside ${place.name}. We can walk from there.`;
    if (kind === 'coffee') return `Meet me inside ${place.name}. Let’s get a table.`;
    if (kind === 'date') return `It’s a date. Meet me at ${place.name}.`;
    return person.character.planning === 2 ? `I’ll get us a spot at ${place.name}. Meet you out front.` : `Sounds good. Meet me at ${place.name}.`;
  }
  function startWalk(current,afterVisit) {
    const {place,person}=current, now=state();
    plan=current;
    current.walk=readWalk({...place,y:now.roomId==null?now.y:null,mode:'together',afterVisit});
    save();
    notice?.(person.name+(now.roomId==null?' is walking with you. Press G to talk.':' will meet you just outside.'));
  }
  function bondAfterWalk({person,place,walk}) {
    const bond=relationships.get(person.id);
    if (!walk || walk.together<18 || bond.tension) return bond;
    return advanceRelationship(bond,{event:'connection',cue:'time'},[{who:'me',text:'Walked together from '+place.name}],{inPerson:true});
  }
  function visit(current) {
    const {person, kind, place} = current;
    const scene = outingScene(kind, person.character, person.name, place.name,relationships.get(person.id));
    const available = () => plan === current && arrived() && atMeetingPlace(place, state()) && !venueUnavailable();
    const choices=scene.choices.map(choice => ({
      name:choice.name, choose() {
        if (!available()) return;
        const previous=bondAfterWalk(current);
        const deed = (kind==='date'?'Date '+(previous.dates+1)+' · ':'')+choice.name+' · '+place.name;
        const cue=choice.event==='hurt'?'neglect':'time';
        const changed = advanceRelationship(previous, {...choice,cue}, [{who:'me',text:deed}], {inPerson:true});
        if(kind==='date' && choice.event==='mutual_flirt')changed.dates++;
        const walked=current.walk?.together>=8?' We walked together beforehand.':'';
        changed.lastOuting = `We ${outings[kind].visit} at ${place.name}. ${choice.detail}${walked}`.slice(0,240);
        changed.lastPlace=place.name;
        relationships.set(person.id, changed);
        const ended=++revision;
        current.finished=true;
        plan = null;onVisit?.(person);
        save();
        const stillHere=()=>!plan && revision===ended && atMeetingPlace(place,state());
        const walkOn={name:'Keep hanging out · Take a walk',choose:()=>{
          if (stillHere()) {revision++;startWalk({person,kind,place},true);}
        }};
        showDialogue(current,choice.text,kind==='home'?[]:[walkOn],stillHere);
      },
    }));
    if(chat && state().roomId===place.id)choices.push({name:'Talk for a while',choose:()=>{if(available())chat(current);}});
    if (!current.walk && kind!=='home') choices.splice(1,0,{name:'Take a walk together first',choose:()=>{if (available()) startWalk(current,false);}});
    showDialogue(current,scene.greeting,choices,available,scene.opening);
  }
  function walkMenu(current) {
    const {person,place,walk}=current;
    const available=()=>plan===current && current.walk===walk && arrived();
    const action=(name,run)=>({name,choose:()=>{if (available()) run();}});
    const reply=line=>{notice?.(person.name+' · '+line);speak?.(current,line);};
    const choices=[];
    if (walk.mode!=='together') choices.push(action('Walk with me',()=>{
      walk.mode='together';walk.route=[];save();reply('Let’s walk together.');
    }));
    if (walk.mode!=='guide') {
      const route=cornerWalk?.(walk);
      if (route?.length) choices.push(action('Show me the way to the corner',()=>{
        walk.route=route;walk.mode='guide';save();reply('Follow me. I’ll show you the way to the corner.');
      }));
    }
    if (walk.mode!=='wait') choices.push(action('Wait here a minute',()=>{
      walk.mode='wait';walk.route=[];save();reply('Sure, I’ll wait here.');
    }));
    if (!walk.talked) choices.push(action('Catch up as you walk',()=>{
      const bond=relationships.get(person.id);
      const heard=bond.memories.some(m=>m.who==='them' && m.quote===person.character.bond[0]);
      const rows=[{who:'me',text:heard?person.character.bond[1]:personalQuestion}];
      const answer=personalTurn(person.character,bond,rows,state().playerAge);
      relationships.set(person.id,advanceRelationship(bond,answer,rows,{inPerson:true}));
      walk.talked=true;save();showDialogue(current,answer.text,[],available);
    }));
    if (chat) choices.push(action('Talk for a while',()=>chat(current)));
    if (current.kind!=='walk' && !walk.afterVisit && atMeetingPlace(place,state()) && !venueUnavailable())
      choices.push(action('Start our visit at '+place.name,()=>visit(current)));
    choices.push(action('Say goodbye',()=>{reply('See you around.');finish();}));
    const line=walk.mode==='guide'?'This way. I’ll wait up for you.':walk.mode==='wait'?'Ready when you are.':'Where are we headed?';
    showDialogue(current,line,choices,available);
  }
  function finish() {
    const {person,place,walk}=plan;
    if (walk?.together>=8) {
      const changed=bondAfterWalk(plan);
      changed.lastOuting=walk.afterVisit?(changed.lastOuting+' We took a walk afterward.').slice(0,240):'We went for a walk together from '+place.name+'.';
      changed.lastPlace=place.name;relationships.set(person.id,changed);onVisit?.(person);
    }
    plan=null;revision++;save();
  }
  function join(closePhone) {
    if (!plan || !meet || !arrived() || unavailable()) return false;
    closePhone();
    if(plan.kind==='home' && !plan.admitted){
      plan.admitted=true;
      notice?.('You buzzed '+plan.person.name+' in. Give them a little room by the door.');
      return true;
    }
    if (plan.walk) walkMenu(plan);
    else if (plan.kind==='walk') startWalk(plan,false);
    else visit(plan);
    return true;
  }
  return {
    get active() { return plan; }, invite, join, unavailable,
    get companion() {
      const current=plan??visiting;
      return current?.kind==='home' && !current.admitted?null:current;
    },
    tick(dt){
      if(plan?.kind!=='home')return;
      const here=state().roomId===plan.place.id;
      if(plan.admitted && (!here || venueUnavailable()))plan.admitted=false;
      if(!here)plan.knocked=false;
      if(plan.admitted)return;
      if(plan.wait>0 && dt>0){
        plan.wait=Math.max(0,plan.wait-Math.min(dt,1));
        if(!plan.wait)save();
      }
      if(!plan.wait && here && !plan.knocked && !venueUnavailable()){
        plan.knocked=true;ring?.();
        notice?.(plan.person.name+' is downstairs. Press G to buzz them in.');
      }
    },
    arrived,
    cancel(person) {
      if (plan?.person !== person) return;
      finish();
    },
    restore(person, raw) {
      const saved = readOuting(raw);
      if (!plan && saved) plan = {person, ...saved};
    },
  };
}
