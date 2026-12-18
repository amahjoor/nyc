import {streetDistance} from './street-distance.js';
import { createPhoneMarketplace } from './phone-marketplace.js';
import { publicBuild } from './release-mode.js';
import { GREEN_CAB } from './simulation.js';
import { renderBank } from './phone-bank.js';
import { createStockScreens } from './phone-stocks.js';
import { formatClock } from './atmosphere.js';
import { createThumbPress } from './phone-touch.js';
import { createPhoneExplore } from './phone-explore.js';
import { createPlaceSheet } from './phone-place.js';
import { drawPhoneMap } from './phone-map.js';
import { searchDestinations } from './geocoder.js';
import { formatMoney } from './money.js';
import {drawRelationship} from './relationship-view.js';
import {goingSteady,askAboutUs} from './partner-talk.js';
import { advanceRelationship, messageWindow, readRelationship, relationshipContext } from './phone-relationships.js';
import { mechanicReply, requestContactReply, textReaction } from './phone-messages.js';
import {characterFor, characterBrief, personalTurn, interestQuestion, sharesNumber, romanceAllowed} from './npc-character.js';
import {homeReminder} from './home-visits.js';
import {createOutings, invitationKind, planQuestion, outings} from './social-outings.js';
import {answerReach, nextReach, reachOut, readCadence, suggestedResponse} from './friend-messages.js';
import {MEMBERS, outfitCount} from './human-cast.js';
// The in-game handset shares places, jobs, transport and balances with the world.
//
// It is a panel of the page, built in index.html; this module fills it in and
// answers its buttons. What it lists comes from places.js, so "nearest
// bodega" finds a real one, and directions to it use the game's own route
// planner.
import { KIND, placeName, isOpen } from './places.js';
import { CALL_OUT, DELIVERY } from './garage.js';

/** What the Nearby list can be narrowed to, and the groups of kinds (places.js) each covers. */
export const CATEGORIES = [
  { id: 'all', label: 'ALL', groups: null }, { id: 'eat', label: 'EAT', groups: ['food', 'dining'] }, { id: 'coffee', label: 'COFFEE', groups: ['cafe'] },
  { id: 'deli', label: 'DELI', groups: ['bodega', 'market'] }, { id: 'drinks', label: 'DRINKS', groups: ['bar', 'liquor'] }, { id: 'hair', label: 'HAIR', groups: ['beauty', 'barber'] },
  { id: 'cars', label: 'CARS', groups: ['auto'] }, { id: 'banks', label: 'BANKS', groups: ['shop'] }, { id: 'more', label: 'MORE', groups: ['shop', 'hotel', 'public', 'stand'] },
];
/** Rows the Nearby list shows at a time. */
export const ROWS = 6;

/** A distance as a New Yorker's phone gives it: feet up close, then miles. */
export const formatDistance = metres => streetDistance(metres).toUpperCase();

/** What the phone says about a place: its name, what it is, whether it is open now and any inspection grade. */
export function describePlace(place, hours, isClosed = () => false) {
  return { name: placeName(place), kind: (KIND[place.kind]?.label || (place.kind==='homes'?'Residential property':'Place')).toUpperCase(), status: isClosed(place) ? 'TEMPORARILY CLOSED' : isOpen(place.kind, hours, place) ? 'OPEN' : 'CLOSED', grade: place.grade ? `GRADE ${place.grade}` : '' };
}

/**
 * The places to list: those of a category whose name or kind contains
 * `query`, nearest first. Each row is { place, name, note, distance }.
 */
export function listPlaces(places, { category = 'all', query = '', x = 0, z = 0, hours = 12, isClosed } = {}) {
  const groups = CATEGORIES.find(item => item.id === category)?.groups, wanted = String(query || '').trim().toUpperCase();
  const rows = [];
  for (const place of places) {
    if (groups && !groups.includes(place.group)) continue;
    if (category === 'banks' && place.kind !== 'bank') continue;
    const about = describePlace(place, hours, isClosed);
    if (wanted && !about.name.toUpperCase().includes(wanted) && !about.kind.includes(wanted)) continue;
    const distance = Math.hypot(place.x - x, place.z - z);
    rows.push({ place, name: about.name, distance, note: [about.kind === about.name ? '' : about.kind, formatDistance(distance), about.status, about.grade].filter(Boolean).join(' · ') });
  }
  return rows.sort((a, b) => a.distance - b.distance);
}

/**
 * Run the phone. `$` finds an element of the page by id. `places()` gives
 * the places within reach. The live state supplies the clock, location and
 * wallet and checking balances. App actions go back to the game.
 */
export function createPhone({ $, marketplace, canUse = () => true, isClosed, places = () => [], meetingPlaces = places, homePlaces = () => [], meet, cornerWalk, chat, speak, notice, readyToMeet, state = () => ({}), onDirections = () => {}, onTransport = () => {}, onFishing = () => {}, onWork = () => {}, onDrive = () => {}, onMap = () => {}, onOpenChange = () => {}, onTap = () => {}, onSound = () => {}, showTap = () => true, onMechanic = () => {}, mechanicQuote = () => null, onCab = () => {}, searchMapPlaces, worldMap, loadMapPlaces, previewScene, onCapture = () => '', onTrade = () => '', onPaymentPreference = () => {}, generateMaya, generateContact, streetMemory = () => null, rides, roads = () => [], storage, destinations = () => [], searchCity = async () => [] } = {}) {
  const titles = {home:'Home', estate:'Listings', nearby:'Nearby', place:'Place', contacts:'Contacts', contact:'Contact', plans:'Make plans', messages:'Messages', thread:'Message', call:'Call', camera:'Camera', gallery:'Gallery', photo:'Photo', bank:'Bank', market:'Stocks', order:'Stock detail', list:'Work', maps:'Maps', rides:'D Ride', settings:'Settings', wallpaper:'Wallpaper'};
  // Contacts is the address book. Calls start from a person, or from their
  // texts. Messages is the inbox. There is no keypad: these are the only numbers.
  const contacts = [
    {id:'mechanic',name:'Mechanic',initials:'M',role:'Roadside assistance',note:'Repair your current car or a nearby burned-out cab. $'+CALL_OUT+' call-out plus repairs.',call:onMechanic,
      seed:[`Hey, got your number. Call-out is ${formatMoney(CALL_OUT)} if you ever get stuck. Text me what's wrong first.`],
      reply:rows=>mechanicReply(rows,mechanicQuote())},
    {id:'maya',name:'Maya',initials:'M',role:'Friend',note:'Friend from the city',social:true,character:characterFor('maya'),seed:['hey you still in the city?'],seedRead:true},
  ];
  let listing=null, listPage=0, visibleJobs=[], mine=false, contact=null;
  const messagesKey='nyc-phone-messages', photosKey='nyc-phone-photos', SHOTS=8;
  const relationships=new Map(), threads=new Map(), seen=new Map(), replies=new Map(), activity=new Map(), inbox=[];
  const cadences=new Map();
  const plans=createOutings({places:meetingPlaces,homes:homePlaces,ring:()=>onSound('intercom'),state,isClosed,relationships,save:saveThreads,meet,cornerWalk,chat,speak,notice,readyToMeet,onVisit:person=>afterContact(person,true)});
  let planNote='';
  let messageClock=0, messageSerial=0, nextSocialCheck=0, lastWalkSave=null;
  const preview=$('message-preview'), previewQueue=[];
  let previewUntil=0;
  preview.hidden=true;
  let call=null, facing='rear', photos=[], photoSerial=0, shot=null;
  let renderedThread=null, renderedMessage=null;
  let marketParent='bank', nearbyParent='maps';
  let sector='All sectors', jobSort='Featured', boardPage=0, jobMenu=null, jobOptions=[];
  const jobOptionCount=9;
  const jobSorts=['Featured','Nearest','Highest pay'];
  let destinationRows=[], quote=null, rideMessage='', searchRevision=0, quoteRevision=0, quoting=false;
  let open = false, screen = 'home', category = 'all', page = 0, rows = [], chosen = null, listed = -Infinity;
  const handset = $('phone');
  const socialModel = generateContact ?? generateMaya ?? requestContactReply;
  let inboxPage=0;
  const papers = ['earth', 'soho', 'tide', 'six-seven'];
  if (publicBuild) $('phone-wall-charles').hidden = true;
  else papers.push('charles');
  const paperKey = 'nyc-phone-wallpaper', settingsKey = 'nyc-phone-preferences';
  const prefs = {dark:false, large:false, motion:false, clock:false};
  const focusHistory = new Map();
  let viewRevision=0;
  let paper = 'earth', pendingSearch=null, searchTimer=null;
  try {
    storage ??= handset.ownerDocument?.defaultView?.localStorage;
    const saved = storage?.getItem(paperKey);
    if (papers.includes(saved)) paper = saved;
    const stored=JSON.parse(storage?.getItem(settingsKey) || '{}');
    for(const key of Object.keys(prefs))prefs[key]=stored?.[key]===true;
  } catch {}
  handset.setAttribute('data-wallpaper',paper);
  function applyPreferences() {
    handset.setAttribute('data-dark',String(prefs.dark));
    handset.setAttribute('data-large-text',String(prefs.large));
    handset.setAttribute('data-reduce-motion',String(prefs.motion));
    for(const key of Object.keys(prefs))$('phone-pref-'+key).setAttribute('aria-checked',String(prefs[key]));
  }
  applyPreferences();
  function contactLook(look) {
    if (!Number.isInteger(look?.member) || look.member < 0 || look.member >= MEMBERS) return null;
    const copy={member:look.member, outfit:typeof look.outfit==='string'?look.outfit.slice(0,24):'casual'};
    if (Number.isInteger(look.variant) && look.variant>=0 && look.variant<outfitCount(look.member)) copy.variant=look.variant;
    for (const key of ['kit','top','bottom','skin','hair','height','build','pace']) {
      if (Number.isFinite(look[key])) copy[key]=look[key];
    }
    return copy;
  }
  function streetContact(key,profile) {
    if(!/^(?:(?:resident|walker)\/.{1,100}|shop\/-?\d+\/-?\d+\/\d+)$/.test(key) || typeof profile?.name!=='string' || !profile.name.trim())return null;
    const name=profile.name.trim().slice(0,32);
    const background=typeof profile.background==='string'?profile.background.slice(0,240):'';
    const meeting=Array.isArray(profile.meeting)?profile.meeting.slice(-4).filter(row=>['me','them'].includes(row?.who) && typeof row.text==='string').map(({who,text})=>({who,text:text.slice(0,160)})):[];
    const street=typeof profile.street==='string'?profile.street.slice(0,80):'';
    const look=contactLook(profile.look);
    return {id:key,name,initials:name[0],social:true,role:'Acquaintance',note:street?'Met on '+street:'Met in the city',character:characterFor(key,look),profile:{name,background,meeting,street,look}};
  }
  function loadPhoneMemory(){
    let saved=null, shots=null;
    try { saved=JSON.parse(storage?.getItem(messagesKey)||'null'); } catch {}
    try { shots=JSON.parse(storage?.getItem(photosKey)||'null'); } catch {}
    for(const [key,record] of Object.entries(saved || {})){
      const person=streetContact(key,record?.profile);
      if(person)contacts.push(person);
    }
    for(const person of contacts){
      const record=saved?.[person.id];
      if(person.social){
        relationships.set(person.id,readRelationship(record?.relationship ?? (person.profile?{closeness:2}:null)));
        cadences.set(person.id,readCadence(record?.cadence));
        plans.restore(person,record?.outing);
      }
      const rows=Array.isArray(record)?record:Array.isArray(record?.rows)?record.rows:[];
      const clean=rows.filter(row=>row&&(row.who==='me'||row.who==='them')&&typeof row.text==='string').slice(-40);
      threads.set(person.id, clean.length?clean:(person.seed||[]).map(text=>({who:'them',text,time:''})));
      seen.set(person.id, Number.isInteger(record?.seen)?record.seen:person.seedRead?threads.get(person.id).length:0);
      if(record?.pending===true && clean.at(-1)?.who==='me')
        replies.set(person.id,{until:1.3,failed:person.social && record.failed===true});
      const order=Number.isSafeInteger(record?.activity)?record.activity:0;
      activity.set(person.id,order);
      messageSerial=Math.max(messageSerial,order);
    }
    if(Array.isArray(shots))photos=shots.filter(item=>item&&typeof item.image==='string'&&(item.facing==='selfie'||item.facing==='rear')).slice(0,SHOTS);
    photoSerial=photos.reduce((max,item)=>Math.max(max,item.id||0),0);
  }
  function saveThreads(){
    const data={};
    for(const person of contacts){
      const pending=replies.get(person.id);
      data[person.id]={profile:person.profile,seen:seen.get(person.id)||0,rows:threads.get(person.id)||[],pending:Boolean(pending),
        relationship:relationships.get(person.id),cadence:cadences.get(person.id),failed:pending?.failed===true,activity:activity.get(person.id)};
      const plan=plans.active;
      if(plan?.person===person)data[person.id].outing={kind:plan.kind,place:plan.place,walk:plan.walk,wait:plan.wait};
    }
    try{storage?.setItem(messagesKey,JSON.stringify(data));}catch{}
  }
  function savePhotos(){
    try{storage?.setItem(photosKey,JSON.stringify(photos));}
    catch{photos.splice(Math.ceil(photos.length/2));try{storage?.setItem(photosKey,JSON.stringify(photos));}catch{}}
  }
  loadPhoneMemory();
  const unread=()=>{let n=0;for(const person of contacts)if((threads.get(person.id)||[]).length>(seen.get(person.id)||0))n++;return n;};
  const clocked=seconds=>{const s=Math.max(0,Math.floor(seconds));return Math.floor(s/60)+':'+(s%60).toString().padStart(2,'0');};
  const history=$('phone-thread-scroll'), log=$('phone-thread-log');
  const atLatest=()=>history.scrollHeight-history.clientHeight-history.scrollTop<=24;
  function scrollToLatest(){history.scrollTop=history.scrollHeight;}
  function readVisibleThread(){
    if(!open || screen!=='thread' || !contact || !atLatest())return;
    const count=threads.get(contact.id).length;
    if((seen.get(contact.id)||0)>=count)return;
    seen.set(contact.id,count);
    saveThreads();
    render();
  }
  function renderThread(){
    const rows=threads.get(contact.id);
    const typing=$('phone-thread-typing'), retry=$('phone-thread-reply-error'), following=atLatest()||renderedThread!==contact;
    const last=rows.at(-1), changed=renderedThread!==contact || renderedMessage!==last;
    if(changed){
      const start=renderedThread===contact?rows.indexOf(renderedMessage)+1:0;
      if(!start)log.replaceChildren();
      for(const row of rows.slice(start)){
        const bubble=log.ownerDocument.createElement('p');
        const sender=log.ownerDocument.createElement('b');
        const message=log.ownerDocument.createElement('span');
        bubble.setAttribute('data-who',row.who);
        if(row.source){
          bubble.setAttribute('data-reply-source',row.source);
          bubble.title=row.source==='model' ? 'Local model'+(row.model?' · '+row.model:'') : 'Scripted reply';
        }
        sender.textContent=(row.who==='me'?'You':contact.name)+(row.time?' · '+row.time:'');
        message.textContent=row.text;
        bubble.append(sender,message);
        log.append(bubble);
      }
      while(log.children.length>rows.length)log.firstElementChild.remove();
      renderedThread=contact;
      renderedMessage=last;
    }
    const pending=replies.get(contact.id);
    const suggestions=pending?[]:suggestedResponse(last,contact);
    $('phone-thread-suggestions').hidden=!suggestions.length;
    for (const [i,id] of ['phone-thread-answer','phone-thread-later'].entries()) {
      $(id).hidden=!suggestions[i];$(id).textContent=suggestions[i] || '';
    }
    const typingHidden=!pending || pending.failed===true, retryHidden=!pending?.failed;
    const statusChanged=typing.hidden!==typingHidden || retry.hidden!==retryHidden;
    typing.hidden=typingHidden;
    retry.hidden=retryHidden;
    if(following && (changed || statusChanged))scrollToLatest();
  }
  function openThread(person=contact){
    if(!person)return;
    contact=person;
    const rows=threads.get(person.id)||[];
    seen.set(person.id, rows.length);
    saveThreads();
    show('thread');
  }
  function sendThread(suggestion){
    if(screen!=='thread'||!contact)return;
    const text=(typeof suggestion==='string'?suggestion:$('phone-thread-draft').value).trim().slice(0,140);
    if(!text)return;
    const rows=appendMessage(contact,{who:'me',text,time:state().clock||''});
    afterContact(contact);
    replies.get(contact.id)?.controller?.abort();
    replies.set(contact.id,{until:messageClock+Math.min(2.8,1.1+text.length*.018)});
    seen.set(contact.id,rows.length);
    if(typeof suggestion!=='string')$('phone-thread-draft').value='';
    saveThreads();
    render();
    scrollToLatest();
  }
  function nextPreview(){
    const next=previewQueue.shift();
    preview.hidden=!next;
    if(!next)return;
    const avatar=$('message-preview-avatar');
    avatar.setAttribute('class','monogram '+next.person.id);
    avatar.textContent=next.person.initials;
    $('message-preview-sender').textContent=next.person.name;
    $('message-preview-text').textContent=next.text;
    if(!reducedMotion())preview.animate?.([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:160,easing:'ease-out'});
    previewUntil=messageClock+5;
  }
  function appendMessage(person,message){
    const rows=threads.get(person.id);
    rows.push(message);
    activity.set(person.id,++messageSerial);
    if(rows.length>40){
      rows.shift();
      seen.set(person.id,Math.max(0,(seen.get(person.id)||0)-1));
    }
    if(message.who==='them' && !open){
      previewQueue.push({person,text:message.text});
      if(preview.hidden)nextPreview();
    }
    return rows;
  }
  function deliverReply(person,pending,reply,interpretation){
    if(replies.get(person.id)!==pending)return;
    if(person.social)applyExchange(person,interpretation,threads.get(person.id));
    const reading=open && screen==='thread' && contact===person && atLatest();
    const message=typeof reply==='string'?{text:reply}:reply;
    const rows=appendMessage(person,{...message,who:'them',time:state().clock||''});
    if(reading)seen.set(person.id,rows.length);
    replies.delete(person.id);
    saveThreads();
    if(open)render();
  }
  function receiveReplies(time){
    messageClock=time;
    for(const [id,pending] of replies){
      if(time<pending.until || pending.controller || pending.failed)continue;
      const person=contacts.find(item=>item.id===id),rows=threads.get(id),now=state();
      if(person.social)receiveSocialReply(person,pending,rows,now);
      else deliverReply(person,pending,person.reply(rows,now));
    }
  }
  function afterContact(person, soon=false) {
    const cadence=cadences.get(person.id);
    if (!cadence) return;
    cadence.awaiting=false;cadence.checkedBack=false;
    const minute=state().socialMinute;
    if (Number.isSafeInteger(minute)) cadence.due=nextReach(person,relationships.get(person.id),minute,cadence.count,soon);
  }
  function receiveFirstText(now) {
    const minute=now.socialMinute;
    if (!Number.isSafeInteger(minute) || minute<0 || now.socialAvailable===false) return;
    let latest=-Infinity, candidate=null, dirty=false;
    for (const person of contacts) {
      const c=cadences.get(person.id);
      if (!c) continue;
      const bond=relationships.get(person.id);
      if (c.due==null) {c.due=nextReach(person,bond,minute,c.count,true);dirty=true;}
      if (c.sent!=null) latest=Math.max(latest,c.sent);
      const activeThread=open && contact===person && ['thread','call','plans'].includes(screen);
      const giveSpace=c.awaiting && (c.checkedBack || c.sent==null || bond.closeness<7 || bond.tension ||
        minute-c.sent<(7-person.character.sociability)*1440);
      if (c.due>minute || giveSpace || replies.has(person.id) || activeThread || plans.active?.person===person) continue;
      if (now.hours<9 || now.hours>=21 || now.jobActive) continue;
      if (!candidate || c.due<cadences.get(candidate.id).due) candidate=person;
    }
    if (candidate && minute-latest>=120) {
      const c=cadences.get(candidate.id),bond=relationships.get(candidate.id);
      const row=reachOut(candidate,bond,c,now,plans.active?()=>[]:meetingPlaces,isClosed);
      if (row) {
        appendMessage(candidate,{...row,who:'them',time:now.clock || '',source:'game'});
        c.checkedBack=c.awaiting;c.count++;c.sent=minute;c.awaiting=true;
        if (row.outreach==='news') c.sharedUpdate=true;
        if (row.outreach==='checkin') c.askedAbout=row.text;
        if (row.outreach==='visit') c.remembered=bond.lastOuting;
        if (row.outreach==='space') c.addressed=bond.conflict;
      }
      c.due=nextReach(candidate,bond,minute,c.count);dirty=true;
    }
    if (dirty) {saveThreads();if(open)render();}
  }
  async function receiveSocialReply(person,pending,rows,now){
    pending.controller=new AbortController();
    const transcript=rows.slice(-messageWindow);
    const bond=relationships.get(person.id), relationship=relationshipContext(bond);
    const romance=romanceAllowed(person.character,bond,now.playerAge);
    relationship.openToDating &&= romance;
    const previous=transcript.findLast(row=>row.who==='them' && row.placeId!=null);
    const nearby=[];
    const addSpot=(kind,id)=>{
      const spot=nearbyFood(kind,now,id);
      if(spot && !nearby.some(item=>item.id===spot.id))nearby.push({...spot,kind});
    };
    if(previous && ['food','coffee','pizza'].includes(previous.topic))addSpot(previous.topic,previous.placeId);
    for(const kind of ['pizza','coffee','food'])addSpot(kind);
    try {
      const plan=plans.active;
      const context={clock:now.clock,street:now.street,onShift:now.jobActive,nearby,relationship,romance,
        personality:characterBrief(person.character),plan:plan?.person===person ? planDescription(plan) : ''};
      if(person.profile){
        const encounter=streetMemory(person.id);
        context.contact={...person.profile,meeting:encounter?.rows?.slice(-4) ?? person.profile.meeting,playerName:encounter?.playerName};
      }
      const latest=transcript.at(-1).text, invite=invitationKind(latest);
      const opening=transcript.findLast(row=>row.who==='them');
      const local=answerReach(opening,latest,person,now,plans.invite) ?? (planQuestion(latest) ? {text:meetingReminder(person.id)} :
        invite ? {text:plans.invite(person,invite)} : personalTurn(person.character,bond,transcript,now.playerAge) ??
        textReaction(person.character,bond,transcript));
      const answer=local || await socialModel(transcript,context,pending.controller.signal);
      const content=typeof answer==='string'?answer:answer?.text;
      const text=typeof content==='string'?content.trim():'';
      if(text && text.length<=240){
        const spot=nearby.find(item=>text.toLowerCase().includes(item.name.toLowerCase()));
        const model=typeof answer?.model==='string'?answer.model.slice(0,100):null;
        const reply={text,source:local?'game':answer?.source==='scripted'?'scripted':'model',model,topic:spot?.kind||'chat'};
        if (local?.outreach==='invite') {
          reply.outreach='invite';reply.offer=local.offer;cadences.get(person.id).awaiting=true;
        }
        if(spot)reply.placeId=spot.id;
        deliverReply(person,pending,reply,local || {...answer,cue:undefined,commitment:undefined});
        return;
      }
    } catch {}
    if(replies.get(person.id)!==pending || pending.controller.signal.aborted)return;
    pending.failed=true;
    saveThreads();
    if(open)render();
  }
  function retrySocialReply(){
    if(screen!=='thread' || !contact?.social || !replies.get(contact.id)?.failed)return;
    const pending={until:messageClock};
    replies.set(contact.id,pending);
    saveThreads();
    render();
    receiveSocialReply(contact,pending,threads.get(contact.id),state());
  }
  history.addEventListener('scroll',readVisibleThread);
  function nearbyFood(kind,now,id){
    let nearest=null, best=450;
    for(const place of places()){
      if(kind!=='food' && place.kind!==kind)continue;
      if(!['food','dining','cafe'].includes(KIND[place.kind]?.group) || !isOpen(place.kind,now.hours??12) || isClosed?.(place))continue;
      const distance=Math.hypot(place.x-now.x,place.z-now.z);
      if(id!=null && place.id===id)return {id,name:placeName(place),distance:formatDistance(distance).toLowerCase()};
      if(distance<best){nearest=place;best=distance;}
    }
    return id==null && nearest ? {id:nearest.id,name:placeName(nearest),distance:formatDistance(best).toLowerCase()} : null;
  }
  function beginCall(){
    if(!contact?.call)return;
    call={contact,from:screen==='thread'?'thread':'contact',began:null,connected:false,sent:false,elapsed:0};
    show('call');
  }
  const reducedMotion=()=>prefs.motion || Boolean(handset.ownerDocument?.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const touch=createThumbPress(handset,$('phone-thumb'),onTap,reducedMotion,showTap);
  handset.addEventListener('pointermove',event=>{
    if(event.pointerType==='mouse' && handset.getAttribute('data-navigation')!=='pointer')handset.setAttribute('data-navigation','pointer');
  });
  handset.addEventListener('pointerdown',event=>{
    handset.setAttribute('data-navigation','pointer');
    const control=event.target.closest?.('button, input, select, textarea, a[href]') || handset;
    if(control && !control.disabled && event.isPrimary!==false && event.button===0)touch.reach(control,event);
  });
  const followThumb=(x,y)=>{
    if(!open || !showTap())return;
    const rect=handset.getBoundingClientRect();
    if(rect.width && rect.height)onTap((x-rect.left)/rect.width,(y-rect.top)/rect.height,reducedMotion());
  };
  handset.addEventListener('pointermove',event=>{
    if(event.isPrimary!==false && event.buttons===1)followThumb(event.clientX,event.clientY);
  });
  handset.addEventListener('touchmove',event=>{
    if(event.touches.length===1)followThumb(event.touches[0].clientX,event.touches[0].clientY);
  },{passive:true});
  handset.addEventListener('pointercancel',touch.withdraw);
  handset.ownerDocument?.addEventListener?.('pointerup',touch.release);
  handset.ownerDocument?.defaultView?.addEventListener('blur',touch.cancel);
  function stopSearch() {
    clearTimeout(searchTimer); pendingSearch?.abort(); pendingSearch=null; searchRevision++;
  }
  function controls(panel) {
    return Array.from(panel.querySelectorAll?.('button, input, select, textarea, a[href], [tabindex="0"]') || [])
      .filter(element => !element.disabled && !element.closest('[hidden]'));
  }
  function focusScreen(restore=false) {
    const items = controls($('phone-' + screen));
    const remembered=restore && focusHistory.get(screen);
    const first=items.includes(remembered) ? remembered : items.find(item=>item.tagName==='BUTTON') || items[0] || $(parentScreen()==='home'?'phone-home-key':'phone-back');
    first.focus?.();
  }
  function show(next,backward=false) {
    const previous=screen;
    if(previous==='place' && next!=='place')placeSheet.close();
    if(next==='nearby')searchMap();
    if(previous==='call' && next!=='call')call=null;
    viewRevision++;
    if(previous==='rides' && next!=='rides'){stopSearch();quoteRevision++;quoting=false;}
    const current=handset.ownerDocument?.activeElement;
    if(controls($('phone-'+previous)).includes(current))focusHistory.set(previous,current);
    screen=next;render();focusScreen(backward || next==='home');
    if(next==='thread' && previous!=='thread'){scrollToLatest();readVisibleThread();}
    if(previous===next || reducedMotion())return;
    const start=previous==='home' || next==='home' ? 'scale(.92)' : 'translateX('+(backward?-12:12)+'%)';
    $('phone-'+next).animate?.([{transform:start,opacity:.65},{transform:'none',opacity:1}],{duration:160,easing:'ease-out'});
  }
  function parentScreen() {
    if(screen==='estate')return estate.nested?'estate':'home';
    if(screen==='rides' && (!rides?.trip || rides.choosing) && (quote || quoting))return 'rides';
    if(screen==='list' && listing?.board && jobMenu)return 'list';
    if(screen==='list')return listing?.app==='maps' || listing?.app==='rides'?listing.app:listing?.onBack?'list':'home';
    return ({order:'market',market:marketParent,wallpaper:'settings',place:placeParent,nearby:nearbyParent,contact:'contacts',plans:'contact',thread:'messages',call:call?.from||'contact',gallery:'camera',photo:'gallery'})[screen] || 'home';
  }
  function back() {
    if(screen==='estate' && estate.nested){estate.back();return;}
    if(screen==='list' && listing?.board && jobMenu){
      const trigger=$('phone-job-'+jobMenu);jobMenu=null;render();trigger.focus?.();return;
    }
    if(screen==='home')setOpen(false);
    else if(screen==='rides' && parentScreen()==='rides'){
      quoteRevision++;quoting=false;quote=null;rideMessage='';render();focusScreen();
    }
    else if(screen==='list' && listing?.onBack)listing.onBack();
    else show(parentScreen(),true);
  }

  function center(element) {
    const rect = element.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  function moveFocus(key, active) {
    const items = controls($('phone-' + screen));
    if (!items.includes(active)) {
      items[0]?.focus();
      return;
    }
    const origin = center(active);
    const vertical = key === 'ArrowUp' || key === 'ArrowDown';
    const sign = key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1;
    let next = null;
    let best = Infinity;
    for (const item of items) {
      const point = center(item);
      const dx = point.x - origin.x, dy = point.y - origin.y;
      const along = sign * (vertical ? dy : dx);
      if (along < 2) continue;
      // Prefer the current row or column when moving between icons or list entries.
      const score = along + 3 * Math.abs(vertical ? dx : dy);
      if (score < best) {
        next = item;
        best = score;
      }
    }
    next?.focus();
  }

  function handleKey(event) {
    if (!open) return false;
    const key = event.key || event.code || '';
    const active = handset.ownerDocument?.activeElement;
    const editing = !event.fromPad && Boolean(active?.matches?.('input, textarea, select'));
    if(event.fromPad || ['Tab','ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Backspace','Home','Enter',' '].includes(key))handset.setAttribute('data-navigation','keys');
    if (key === 'Escape') {
      event.preventDefault();
      if (!event.repeat) setOpen(false);
    } else if (key === 'Tab') {
      event.preventDefault();
      const items = controls(handset);
      if (!items.length) return true;
      const index = items.indexOf(active);
      const start = index < 0 && event.shiftKey ? 0 : index;
      items[(start + (event.shiftKey ? -1 : 1) + items.length) % items.length].focus();
    } else if(!editing && (key==='Backspace' || (key==='ArrowLeft' && screen!=='home') || key==='Home')){
      event.preventDefault();
      if(!event.repeat)pressNavigation(key==='Home' || parentScreen()==='home'?'phone-home-key':'phone-back');
    } else if (active===history && ['ArrowUp','ArrowDown','PageUp','PageDown'].includes(key)) {
      event.preventDefault();
      const step=key.startsWith('Page')?history.clientHeight:48;
      const before=history.scrollTop;
      history.scrollTop+=key.endsWith('Up')?-step:step;
      if(event.fromPad && before===history.scrollTop)moveFocus(key,active);
    } else if (!editing && key.startsWith('Arrow')) {
      event.preventDefault();
      moveFocus(key, active);
    } else if (!editing && (key === 'Enter' || key === ' ')) {
      event.preventDefault();
      if (!event.repeat && handset.contains?.(active)) active.click();
    } else return editing;
    return true;
  }
  function handlePad(index) {
    if(!open)return false;
    const key=({0:'Enter',1:'Backspace',8:'Home',9:'Escape',12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight'})[index];
    return key ? handleKey({key,fromPad:true,preventDefault(){}}) : false;
  }

  // The left bezel goes back and an upward gesture over the Home key goes home.
  let gesture=null;
  handset.addEventListener('touchstart',event=>{
    if(event.touches.length!==1){gesture=null;return;}
    const {clientX:x,clientY:y}=event.touches[0], bounds=handset.getBoundingClientRect();
    gesture={x,y,left:x-bounds.left<22,bottom:bounds.bottom-y<32};
  },{passive:true});
  handset.addEventListener('touchend',event=>{
    if(!gesture || !open)return;
    const dx=event.changedTouches[0].clientX-gesture.x, dy=event.changedTouches[0].clientY-gesture.y;
    if(gesture.bottom && dy < -45 && Math.abs(dx)<-dy){event.preventDefault();pressNavigation('phone-home-key');}
    else if(gesture.left && dx>55 && Math.abs(dy)<dx*.6){event.preventDefault();pressNavigation(parentScreen()==='home'?'phone-home-key':'phone-back');}
    gesture=null;
  },{passive:false});
  handset.addEventListener('touchcancel',()=>{gesture=null;});
  let mapMatches=[],mapQuery='',mapTimer,mapRevision=0,cluster=null;
  function searchMap(){
    clearTimeout(mapTimer);const revision=++mapRevision;
    mapMatches=[];mapQuery=$('phone-search').value.trim();
    if(cluster || mapQuery.length<2 || !searchMapPlaces)return;
    mapTimer=setTimeout(async()=>{
      try{
        const found=await searchMapPlaces(mapQuery);
        if(revision===mapRevision && open && screen==='nearby'){mapMatches=found;render();}
      }catch{}
    },230);
  }
  function list() {
    const now = state();
    rows = listPlaces(cluster||places(), { category, query: $('phone-search').value, x: now.x, z: now.z, hours: now.hours, isClosed });
    if(mapMatches.length && mapQuery===$('phone-search').value.trim()){
      const seen=new Set(rows.map(({place:p})=>JSON.stringify([p.name,p.x,p.z])));
      const distant=mapMatches.filter(p=>!seen.has(JSON.stringify([p.name,p.x,p.z])));
      rows.push(...listPlaces(distant,{...now,category,isClosed}));
    }
    page = Math.max(0, Math.min(page, Math.ceil(rows.length / ROWS) - 1));
  }
  function renderRide(now) {
    const trip=rides?.trip, choosing=rides?.choosing;
    if(quote?.streetTrip && quote.streetTrip!==trip)quote=null;
    const selected=choosing?quote:trip || quote;
    $('phone-drive').hidden=Boolean(trip || selected || quoting);
    $('phone-ride-street').textContent=trip?.pickupName || now.street || 'Current location';
    $('phone-ride-destination').textContent=selected?.destination.name || 'Choose a destination';
    $('phone-ride-picker').hidden=Boolean(selected);
    const pin=now.mapPin;
    $('phone-destination-pin').hidden=!pin;
    if(pin){
      const distance=formatDistance(Math.hypot(pin.x-now.x,pin.z-now.z));
      $('phone-destination-pin-note').textContent=pin.name && pin.name!=='Map pin' ? pin.name+' · '+distance : distance;
    }
    for(let i=0;i<5;i++) {
      const place=destinationRows[i], id='phone-destination-'+i;
      $(id).hidden=!place || Boolean(pin && place.x===pin.x && place.z===pin.z);
      if(place){$(id+'-name').textContent=place.name; $(id+'-note').textContent=place.detail || place.borough || formatDistance(Math.hypot(place.x-now.x,place.z-now.z));}
    }
    const eta=$('phone-ride-eta'), driver=$('phone-driver');
    eta.hidden=!trip || choosing; driver.hidden=!trip;
    if(trip){
      const identity=trip.car.identity;
      const model=identity ? [identity.make,identity.model].filter(Boolean).join(' ') : '';
      const seconds=trip.eta;
      eta.textContent=choosing?'Aboard':trip.phase==='waiting'?'Arrived':seconds<60?seconds+' sec':Math.ceil(seconds/60)+' min';
      $('phone-driver-name').textContent=trip.driver.name;
      $('phone-driver-rating').textContent='★ '+trip.driver.rating;
      const color=trip.car.color===GREEN_CAB?'Green':'Yellow';
      $('phone-driver-vehicle').textContent=color+' '+(model || 'cab');
      $('phone-driver-photo').setAttribute('src','./assets/rides/driver-'+trip.driver.member+'.webp');
      $('phone-ride-map').setAttribute('aria-label','Driver at '+(trip.car._edge?.road?.name || trip.pickupName || 'pickup')+' · '+eta.textContent);
    } else $('phone-ride-map').setAttribute('aria-label','Current pickup location');
    drawPhoneMap($('phone-ride-map'),{roads:roads(),center:now,trip,approach:rides?.approachPoints?.() || [],destination:selected?.destination});
    const at=trip?.car._edge?.road?.name;
    $('phone-ride-summary').textContent=trip && !choosing ? (trip.phase==='approaching'?'On the way'+(at?' · '+at:''):trip.phase==='waiting'?'Your driver is waiting '+formatDistance(Math.hypot(now.x-trip.car.x,now.z-trip.car.z))+' away. Board on foot.':(trip.stopping?'Pulling over':trip.car.rideHurry?'Driver is hurrying':'On trip')+' · '+formatDistance(trip.remaining)+' left')+' · '+formatMoney(trip.fare) :
      rideMessage || (quote ? formatDistance(quote.distance)+' by road · '+formatMoney(quote.fare)+' upfront fare' : choosing?'Where to?':rides?.receipt || '');
    $('phone-ride-request').textContent=choosing?'Start ride':'Request pickup';
    $('phone-ride-request').hidden=!quote || Boolean(trip && !choosing);
    $('phone-ride-request').disabled=quoting || (quote && (now.purchaseLimit ?? now.cash)<quote.fare);
    if(quote && (!trip || choosing) && (now.purchaseLimit ?? now.cash)<quote.fare)$('phone-ride-summary').textContent+=' · Insufficient funds';
    $('phone-ride-board').hidden=trip?.phase!=='waiting' && !rides?.canBoard?.();
    $('phone-ride-board').disabled=!rides?.canBoard?.();
    $('phone-ride-cancel').hidden=(!quote && (!trip || choosing) && !quoting) || trip?.phase==='traveling';
    $('phone-ride-cancel').textContent=trip && !choosing?'Cancel ride':'Change destination';
  }
  async function findDestination() {
    stopSearch();
    const revision=searchRevision, query=$('phone-ride-search').value.trim();
    quote=null; quoteRevision++; quoting=false;
    destinationRows=destinations().filter(p=>p.name?.toLowerCase().includes(query.toLowerCase())).slice(0,5);
    rideMessage=query && !destinationRows.length?'Searching…':'';
    render();
    if(!query)return;
    const controller=pendingSearch=new AbortController();
    let found=[], failure='';
    try {
      found=query.length<3 ? await searchCity(query) : await searchDestinations(query,{searchLocal:searchCity,signal:controller.signal});
    } catch(error){failure=error.message;}
    if(revision!==searchRevision || !open || screen!=='rides' || quote || quoting)return;
    const keys=new Set();
    destinationRows=[...found,...destinationRows].filter(p=>{
      const key=p.name+'|'+Math.round(p.x)+','+Math.round(p.z);
      if(keys.has(key) || !Number.isFinite(p.x) || !Number.isFinite(p.z))return false;
      keys.add(key);return true;
    }).slice(0,5);
    rideMessage=destinationRows.length?'':(failure || 'No matching destinations.');render();
  }
  async function chooseDestination(place) {
    if(!place || !rides || rides.trip && !rides.choosing)return;
    const revision=++quoteRevision;
    stopSearch(); quoting=true; rideMessage='Finding the street fare…';render();
    try {
      const result=await rides.quote(place);
      if(revision!==quoteRevision)return;
      quote=result;rideMessage='';
    } catch(error) { if(revision===quoteRevision)rideMessage=error.message; }
    if(revision===quoteRevision){quoting=false;render();}
  }
  function render() {
    const now = state();
    const focused=handset.ownerDocument?.activeElement;
    const following=handset.getAttribute('data-navigation')==='keys' && focused?.closest?.('.phone-screen')?.id==='phone-'+screen;
    handset.hidden = !open;
    if (!open) return;
    const app=({estate:estate.app,market:'stocks',order:'stocks',contact:'contacts',plans:'contacts',wallpaper:'settings',place:'maps',nearby:'maps',list:listing?.app || 'work',call:call?.from==='thread'?'messages':'contacts',thread:'messages',gallery:'camera',photo:'camera'})[screen] || screen;
    handset.setAttribute('data-app',app);
    const waiting=unread();
    $('phone-messages-badge').hidden=waiting<1;
    $('phone-app-messages').setAttribute('aria-label',waiting?`Messages, ${waiting} unread`:'Messages');
    $('phone-clock').textContent=prefs.clock && Number.isFinite(now.hours) ? formatClock(now.hours,true) : now.clock || '';
    $('phone-title').textContent=screen==='estate'?estate.title:screen==='list'?listing?.title:screen==='plans'?'Plans with '+contact.name:screen==='thread'?(contact?.name||'Message'):screen==='photo'?(shot?.facing==='selfie'?'Selfie':'Photo'):titles[screen];
    for (const name of Object.keys(titles)) $('phone-'+name).hidden = name !== screen;
    $('phone-toolbar').hidden = screen === 'home';
    // One step from Home, the home key is the way back: the toolbar keeps Back for deeper screens only.
    $('phone-back').hidden = screen === 'home' || parentScreen() === 'home';
    $('phone-back').textContent=titles[parentScreen()];
    if(screen==='estate')estate.render();
    if(screen==='rides')renderRide(now);
    if(screen==='bank')renderBank($,now);
    if(screen==='market' || screen==='order')renderStocks(screen,now);
    if(screen==='maps')explore.paint(now);
    if(screen==='settings')$('phone-paper-name').textContent=$('phone-wall-'+paper).textContent.trim();
    if(screen==='wallpaper')for(const id of papers)$('phone-wall-'+id).setAttribute('aria-pressed',String(paper===id));
    if (screen === 'nearby') {
      list();
      if(cluster)$('phone-title').textContent=cluster.length+' places here';
      $('phone-search').placeholder=cluster?'Search these places':'Search places';
      for (const item of CATEGORIES) $(`phone-chip-${item.id}`).setAttribute('aria-pressed', String(item.id === category));
      for (let i = 0; i < ROWS; i++) {
        const row = rows[page * ROWS + i];
        $(`phone-row-${i}`).hidden = !row;
        if (row) { $(`phone-row-${i}-name`).textContent = row.name; $(`phone-row-${i}-note`).textContent = row.note; }
      }
      const pages = Math.max(1, Math.ceil(rows.length / ROWS));
      $('phone-nearby-pager').hidden=pages<=1;
      $('phone-empty').hidden = rows.length > 0;
      $('phone-page').textContent = rows.length ? `${page + 1} / ${pages}` : '';
      $('phone-prev').disabled = page <= 0; $('phone-next').disabled = page >= pages - 1;
    }
    if (screen === 'place' && chosen) {
      const about = describePlace(chosen, now.hours, isClosed);
      $('phone-place-name').textContent = about.name; $('phone-place-kind').textContent = about.kind === about.name ? '' : about.kind;
      $('phone-place-note').textContent = [formatDistance(Math.hypot(chosen.x - now.x, chosen.z - now.z)), about.status, about.grade].filter(Boolean).join(' · ');
    }
    if (screen === 'contacts') {
      const term=$('phone-contact-search').value.trim().toLowerCase();
      const found=contacts.filter(c=>(c.name+' '+(c.social?relationshipContext(relationships.get(c.id)).bond:c.role)).toLowerCase().includes(term));
      for(const c of contacts)(c.button ?? $('phone-contact-'+c.id)).hidden=!found.includes(c);
      for(const letter of ['M'])$('phone-letter-'+letter).hidden=!found.some(c=>!c.profile && c.name[0]===letter);
      $('phone-met-label').hidden=!found.some(c=>c.profile);
      $('phone-contact-empty').hidden=Boolean(found.length);
    }
    if(screen==='contact' && contact){
      $('phone-contact-avatar').textContent=contact.initials;
      $('phone-contact-avatar').setAttribute('class','monogram '+contact.id);
      $('phone-contact-name').textContent=contact.name;
      const social=contact.social && relationshipContext(relationships.get(contact.id));
      const bond=social && relationships.get(contact.id);
      drawRelationship($('phone-relationship'),bond,social && romanceAllowed(contact.character,bond,now.playerAge));
      $('phone-contact-role').textContent=social ? social.bond : contact.role;
      $('phone-contact-note').textContent=[contact.note,social?.lastOuting].filter(Boolean).join(' · ');
      $('phone-contact-call').textContent='Call '+contact.name;
      $('phone-contact-call').hidden=!contact.call;
      $('phone-contact-message').hidden=!(contact.social || contact.reply);
      $('phone-contact-plans').hidden=!contact.social;
      $('phone-contact-plans').textContent=plans.active?.person===contact?'View your plans':'Make plans';
      $('phone-cab-delivery').hidden=contact.id!=='mechanic';
      $('phone-cab-delivery').textContent='Deliver my cab · '+formatMoney(DELIVERY);
    }
    if(screen==='plans' && contact)renderPlans(now);
    if(screen==='messages'){
      inbox.length=0;
      for(const person of contacts)if((threads.get(person.id)||[]).length)inbox.push(person);
      inbox.sort((a,b)=>activity.get(b.id)-activity.get(a.id));
      for(let i=0;i<ROWS;i++){
        const person=inbox[inboxPage*ROWS+i], id='phone-inbox-'+i;
        $(id).hidden=!person;
        if(!person)continue;
        const rows=threads.get(person.id), last=rows[rows.length-1];
        $(id+'-name').textContent=person.name;
        $(id+'-note').textContent=last.text;
        $(id).setAttribute('data-unread',String(rows.length>(seen.get(person.id)||0)));
      }
      $('phone-messages-empty').hidden=inbox.length>0;
      $('phone-inbox-pages').hidden=inbox.length<=ROWS;
      $('phone-inbox-older').disabled=(inboxPage+1)*ROWS>=inbox.length;
      $('phone-inbox-newer').disabled=inboxPage===0;
    }
    if(screen==='thread' && contact){
      renderThread();
      $('phone-thread-plans').hidden=!contact.social;
      $('phone-thread-call').hidden=!contact.call;
      $('phone-thread-call').textContent='Call '+contact.name;
    }
    if(screen==='call' && call){
      const person=call.contact;
      $('phone-call-avatar').textContent=person.initials;
      $('phone-call-avatar').setAttribute('class','monogram '+person.id);
      $('phone-call-name').textContent=person.name;
      $('phone-call-status').textContent=call.connected?'Connected':'Calling…';
      $('phone-call-timer').textContent=call.connected?clocked(call.elapsed-1.1):'';
    }
    if(screen==='camera'){
      $('phone-lens').setAttribute('data-facing',facing);
      $('phone-camera-status').textContent=$('phone-camera-status').textContent||(facing==='selfie'?'Front camera':'Rear camera');
    }
    if(screen==='gallery'){
      for(let i=0;i<SHOTS;i++){
        const item=photos[i], id='phone-shot-'+i;
        $(id).hidden=!item;
        if(!item)continue;
        $(id+'-image').setAttribute('src',item.image);
        $(id+'-image').setAttribute('alt',item.facing==='selfie'?'Selfie':'Photo');
        $(id).setAttribute('aria-label',(item.facing==='selfie'?'Selfie':'Photo')+(item.time?' · '+item.time:''));
      }
      $('phone-gallery-empty').hidden=photos.length>0;
    }
    if(screen==='photo' && shot){
      $('phone-photo-image').setAttribute('src',shot.image);
      $('phone-photo-image').setAttribute('alt',shot.facing==='selfie'?'Selfie':'Photo');
      $('phone-photo-note').textContent=[shot.facing==='selfie'?'Selfie':'Photo',shot.time].filter(Boolean).join(' · ');
    }
    if (screen === 'list' && listing) {
      $('phone-title').textContent = listing.title;
      $('phone-list-message').textContent = listing.message;
      $('phone-list-message').hidden = !listing.message;
      $('phone-job-tools').hidden=!listing.board;
      const term=$('phone-job-search').value.trim().toLowerCase();
      if(listing.refresh)listing.rows=listing.refresh();
      visibleJobs=listing.board ? listing.rows.filter(row=>(!mine || row.active) && [row.name,row.note,row.company,row.pay,row.sector].join(' ').toLowerCase().includes(term)) : listing.rows;
      if(listing.board){
        if(!mine && sector!=='All sectors')visibleJobs=visibleJobs.filter(row=>row.sector===sector);
        if(jobSort==='Nearest')visibleJobs.sort((a,b)=>(a.distance??Infinity)-(b.distance??Infinity));
        if(jobSort==='Highest pay')visibleJobs.sort((a,b)=>(b.wage||0)-(a.wage||0));
        jobOptions=jobMenu==='sector'?['All sectors',...new Set(listing.rows.map(row=>row.sector).filter(Boolean).sort())]:jobSorts;
        $('phone-job-options').hidden=!jobMenu;
        for(let i=0;i<jobOptionCount;i++){
          const el=$('phone-job-option-'+i),label=jobOptions[i];
          el.hidden=!label;el.textContent=label||'';
          el.setAttribute('aria-pressed',String(label===(jobMenu==='sector'?sector:jobSort)));
        }
        for(const menu of ['sector','sort'])$('phone-job-'+menu).setAttribute('aria-expanded',String(menu===jobMenu));
        $('phone-job-sector').textContent=sector+' ▾';
        $('phone-job-sector').hidden=mine;
        $('phone-job-sort').textContent=jobSort+' ▾';
        $('phone-job-count').textContent=visibleJobs.length+' '+(visibleJobs.length===1?'listing':'listings');
      }
      $('phone-list').setAttribute('data-board',String(Boolean(listing.board)));
      $('phone-job-mine').setAttribute('aria-pressed',String(mine));
      $('phone-job-all').setAttribute('aria-pressed',String(!mine));
      $('phone-job-empty').hidden=Boolean(visibleJobs.length);
      $('phone-job-empty').textContent=mine?'No matching jobs in My work.':'No matching listings.';
      const pages = Math.max(1, Math.ceil(visibleJobs.length / ROWS)); listPage = Math.max(0, Math.min(listPage, pages - 1));
      for (let i = 0; i < ROWS; i++) {
        const row = visibleJobs[listPage * ROWS + i];
        $(`phone-ride-${i}`).hidden = !row;
        if (row) {
          const id='phone-ride-'+i;
          $(id+'-name').textContent=row.name;
          $(id+'-note').textContent=[row.note, Number.isFinite(row.distance)?formatDistance(row.distance):''].filter(Boolean).join(' · ');
          $(id).setAttribute('data-active',String(Boolean(row.active)));
          $(id).setAttribute('data-sector',row.sector||'');
          $(id).setAttribute('data-initials',(row.company||'').split(/\s+/).slice(0,2).map(word=>word[0]).join(''));
          for(const field of ['company','pay']){
            $(id+'-'+field).hidden=!row[field]; $(id+'-'+field).textContent=row[field] || '';
          }
        }
      }
      $('phone-list-pager').hidden=pages<=1;
      $('phone-ride-page').textContent = `${listPage + 1} / ${pages}`; $('phone-ride-prev').disabled = listPage <= 0; $('phone-ride-next').disabled = listPage >= pages - 1;
    }
    // A quote or live list may replace the focused button while the app stays open.
    if(following && (focused.disabled || focused.closest('[hidden]')))focusScreen();
  }
  let booted=false;
  const setOpen = (next,navigation) => {
    next = Boolean(next) && canUse();
    if (next === open) return open;
    touch.cancel();viewRevision++;
    if(!next && screen==='place')placeSheet.close();
    open = next; stopSearch(); quoteRevision++; quoting=false;
    if(open && navigation)handset.setAttribute('data-navigation',navigation);
    // The maker's mark shows once, as the phone powers on.
    handset.setAttribute('data-boot',String(open && !booted));if(open)booted=true;
    if (open) {
      previewQueue.length=0;preview.hidden=true;
      screen = 'home'; $('phone-search').value = ''; page = 0;
    }
    render(); onOpenChange(open); if (open) focusScreen();
    return open;
  };
  function activate(button,event,action) {
    if(!open || button.disabled || button.closest?.('[hidden]'))return;
    const revision=viewRevision;
    touch.press(button,event,()=>{
      if(!open || !canUse() || revision!==viewRevision || button.disabled || button.closest?.('[hidden]'))return;
      if(button.id!=='phone-shutter')onSound('phoneTap');
      action();
    });
  }
  const click = (control, action) => {
    const button=typeof control==='string'?$(control):control;
    button.addEventListener('click',event=>activate(button,event,action));
  };
  const home=()=>screen==='home'?setOpen(false):show('home',true);
  function pressNavigation(id) {activate($(id),null,id==='phone-back'?back:home);}
  for(const key of Object.keys(prefs))click('phone-pref-'+key,()=>{
    prefs[key]=!prefs[key]; applyPreferences();
    try { storage?.setItem(settingsKey,JSON.stringify(prefs)); } catch {}
    render();
  });
  click('phone-open-wallpaper',()=>show('wallpaper'));
  const estate=createPhoneMarketplace({$,service:marketplace,show,activate,close:()=>setOpen(false)});
  for(const app of ['homes','autos'])click('phone-app-'+app,()=>estate.open(app));
  click('phone-app-settings',()=>show('settings'));
  for(const id of papers)click('phone-wall-'+id,()=>{
    paper=id; handset.setAttribute('data-wallpaper',id);
    try { storage?.setItem(paperKey,id); } catch {}
    render();
  });
  const placeSheet=createPlaceSheet({$,click,storage,roll:()=>photos,previewScene,onResolved:place=>{chosen=place;render();}});
  let placeParent='nearby';
  function openPlace(place){
    if(!place)return;
    const market=marketplace?.catalog();
    if(market && place.kind==='homes'){
      const house=market.housing.buildings.find(h=>h.x===place.x && h.z===place.z);
      if(house){estate.open('homes',house.id);return;}
    }
    if(market && place.kind==='dealer'){
      const dealer=market.auto.dealers.find(d=>d.x===place.x && d.z===place.z && d.name===place.name) ||
        market.auto.dealers.find(d=>d.x===place.x && d.z===place.z);
      if(dealer){estate.open('autos',dealer.id);return;}
    }
    placeParent=screen;chosen=place;show('place');placeSheet.open(place);
    $('phone-place').scrollTop=0;
  }
  function openNearby(items=null,parent='maps'){
    cluster=items;nearbyParent=parent;category=parent==='bank'?'banks':'all';
    page=0;$('phone-search').value='';$('phone-nearby').scrollTop=0;
    show('nearby');
  }
  const explore=createPhoneExplore({$,click,worldMap,locations:places,openPlace,openGroup:openNearby,summary:(p,now)=>listPlaces([p],{...now,isClosed})[0]});
  click('phone-map-nearby',()=>openNearby());
  click('phone-app-contacts', () => { $('phone-contact-search').value='';show('contacts'); });
  click('phone-app-bank', () => show('bank'));
  const renderStocks=createStockScreens({$,click,activate,show,render,onTrade});
  click('phone-bank-payment',()=>{
    onPaymentPreference(state().bank?.preferredPayment==='cash'?'card':'cash');
    render();
  });
  click('phone-bank-invest',()=>{marketParent='bank';show('market');});
  click('phone-app-stocks',()=>{marketParent='home';show('market');});
  click('phone-bank-locate',()=>{
    openNearby(null,'bank');
  });
  function openRidePicker(){setOpen(true);quote=null;rideMessage='';$('phone-ride-search').value='';show('rides');findDestination();}
  click('phone-app-rides',openRidePicker);
  $('phone-ride-search').addEventListener('input',()=>{
    stopSearch(); quoteRevision++; quote=null; quoting=false; destinationRows=[];
    rideMessage='Searching…';render();
    searchTimer=setTimeout(findDestination,300);
  });
  click('phone-destination-pin',()=>chooseDestination(state().mapPin));
  for(let i=0;i<5;i++)click('phone-destination-'+i,()=>chooseDestination(destinationRows[i]));
  click('phone-ride-request',()=>{if(!quote || !rides || rides.trip && !rides.choosing)return;rideMessage=rides.request(quote);
    if(rideMessage && rides.pickupChanged(quote)){chooseDestination(quote.destination);return;}
    if(!rideMessage && rides.trip){rides.trip.pickupName=state().street;quote=null;}render();});
  click('phone-ride-cancel',()=>{rides?.cancel();quote=null;rideMessage='';$('phone-ride-search').value='';findDestination();});
  click('phone-drive',onDrive);
  click('phone-ride-board',()=>{if(rides?.canBoard()){rides.board();if(rides.trip?.boarding || rides.trip?.flagged)setOpen(false);else render();}});
  click('phone-job-sector',()=>{
    jobMenu=jobMenu==='sector'?null:'sector';render();
  });
  click('phone-job-sort',()=>{jobMenu=jobMenu==='sort'?null:'sort';render();});
  for(let i=0;i<jobOptionCount;i++)click('phone-job-option-'+i,()=>{
    if(!jobOptions[i] || !jobMenu)return;
    if(jobMenu==='sector')sector=jobOptions[i];else jobSort=jobOptions[i];
    const trigger=$('phone-job-'+jobMenu);jobMenu=null;listPage=0;render();trigger.focus?.();
  });
  $('phone-job-search').addEventListener('input',()=>{listPage=0;render();});
  for(const tab of ['all','mine'])click('phone-job-'+tab,()=>{mine=tab==='mine';jobMenu=null;listPage=0;render();});
  $('phone-contact-search').addEventListener('input',render);
  click('phone-app-work',()=>{mine=false;boardPage=0;jobMenu=null;sector='All sectors';jobSort='Featured';$('phone-job-search').value='';onWork();});
  click('phone-map-stops',onTransport);
  click('phone-map-fishing',onFishing);
  click('phone-app-map',()=>{explore.enter();show('maps');loadMapPlaces?.()?.then(()=>{if(open && screen==='maps')render();});});
  click('phone-map-full',()=>{setOpen(false);onMap();});
  for (const item of CATEGORIES) click(`phone-chip-${item.id}`, () => { category = item.id; page = 0; render(); });
  $('phone-search').addEventListener('input', () => { page = 0; searchMap();render(); });
  for (let i = 0; i < ROWS; i++) click(`phone-row-${i}`, () => { const row = rows[page * ROWS + i]; if (row) openPlace(row.place); });
  click('phone-prev', () => { page = Math.max(0, page - 1); render(); }); click('phone-next', () => { page++; render(); });
  click('phone-directions', () => { if (chosen) { onDirections(chosen); setOpen(false); } });
  for (let i = 0; i < ROWS; i++) click(`phone-ride-${i}`, () => { const row = visibleJobs[listPage * ROWS + i]; if (open && screen === 'list' && row) { const pick = listing.onPick; if (!listing.keepOpen) setOpen(false); pick(row); } });
  click('phone-ride-prev', () => { listPage--; render(); }); click('phone-ride-next', () => { listPage++; render(); });
  function bindContact(c) {
    if(c.profile) {
      const list=$('phone-met-contacts'), doc=list.ownerDocument;
      const button=doc.createElement('button'), icon=doc.createElement('i'), arrow=doc.createElement('span');
      button.className='contact-row';icon.className='monogram';icon.textContent=c.initials;
      arrow.setAttribute('aria-hidden','true');arrow.textContent='›';
      const label=doc.createTextNode(c.name);
      button.append(icon,label,arrow);list.append(button);c.button=button;
    }
    click(c.button ?? 'phone-contact-'+c.id,()=>{contact=c;show('contact');});
  }
  for(const c of contacts)bindContact(c);
  function exchangeNumbers(identity,entry,street) {
    if(threads.has(identity.key))return;
    const person=streetContact(identity.key,{name:identity.name,background:identity.story.slice(0,2).join(' '),meeting:entry.rows,street,look:identity.look});
    const bond=readRelationship(entry.relationship ?? {closeness:2});
    if(!person || !sharesNumber(person.character,bond))return;
    contacts.push(person);threads.set(person.id,[]);seen.set(person.id,0);
    relationships.set(person.id,bond);
    cadences.set(person.id,readCadence());afterContact(person,true);
    bindContact(person);saveThreads();
    if(open)render();
  }
  function recognizeContact(identity){
    const person=contacts.find(item=>item.id===identity.key);
    if(!person?.profile || person.profile.look)return;
    const look=contactLook(identity.look);
    if(look){person.profile.look=look;person.character=characterFor(identity.key,look);saveThreads();}
  }
  function applyExchange(person,answer,rows,inPerson=false){
    const bond=relationships.get(person.id), romance=romanceAllowed(person.character,bond,state().playerAge);
    relationships.set(person.id,advanceRelationship(bond,answer,rows,{romance,inPerson}));
  }
  function recordStreetTurn(identity,answer,rows){
    const person=contacts.find(item=>item.id===identity.key);
    if(!person?.social)return false;
    applyExchange(person,answer,rows,true);
    afterContact(person,Boolean(answer?.memory));
    saveThreads();
    return true;
  }
  function contactHistory(key){
    if(!relationships.has(key))return null;
    const history=relationshipContext(relationships.get(key)), plan=plans.active;
    return {...history,plan:plan?.person.id===key?planDescription(plan):'',recentTexts:threads.get(key).slice(-4).map(({who,text})=>({who,text}))};
  }
  function planDescription(plan) {
    return plan.walk?'out walking together from '+plan.place.name:plan.kind+' at '+plan.place.name;
  }
  let selectedHome;
  function inviteOut(key,kind){
    const person=contacts.find(item=>item.id===key);
    if(!person?.social || !Object.hasOwn(outings,kind))return '';
    return plans.invite(person,kind,kind==='home' && selectedHome?{id:selectedHome}:undefined);
  }
  function meetingReminder(key) {
    const plan=plans.active;
    if (plan?.person.id===key && plan.walk) return 'We’re out walking. You can find me from our plan on your phone.';
    return plans.active?.person.id===key ? 'We’re meeting at '+plans.active.place.name+'.' : 'We haven’t picked a place to meet.';
  }
  function openPlans(key){
    const person=contacts.find(item=>item.id===key);
    if(!person?.social || !setOpen(true))return;
    contact=person;planNote='';selectedHome=null;show('plans');
  }
  function renderPlans(now){
    const plan=plans.active, ours=plan?.person===contact, status=$('phone-plan-status');
    const adults=contact.character.age>=18 && now.playerAge>=18;
    $('phone-plan-coffee').hidden=Boolean(plan);
    $('phone-plan-meal').hidden=Boolean(plan);
    $('phone-plan-walk').hidden=Boolean(plan);
    $('phone-plan-bar').hidden=Boolean(plan) || !(contact.character.age>=21 && now.playerAge>=21);
    $('phone-plan-date').hidden=Boolean(plan) || !adults;
    const homes=!plan && adults?homePlaces():[];
    const unit=homes.find(p=>p.id===selectedHome) || homes[0];
    selectedHome=unit?.id;
    $('phone-plan-address').hidden=homes.length<2;
    $('phone-plan-home').hidden=Boolean(plan) || !adults;
    $('phone-plan-home').textContent=unit?'Invite over · '+unit.name:'Invite home';
    const bond=relationships.get(contact.id);
    $('phone-plan-feelings').hidden=Boolean(plan) || !adults;
    $('phone-plan-feelings').textContent=relationshipContext(bond).openToDating?'Make it official':
      bond.dating || bond.chemistry?'Ask where you stand':'Text about how you feel';
    $('phone-plan-directions').hidden=!ours;
    $('phone-plan-cancel').hidden=!ours;
    const reason=ours && plans.unavailable();
    $('phone-plan-join').hidden=!ours || !plans.arrived() || Boolean(reason);
    $('phone-plan-join').textContent=ours && plan.kind==='home' && !plan.admitted?'Buzz them in':
      ours && (plan.walk || plan.admitted)?'Talk to '+contact.name:'Join them';
    $('phone-plan-cancel').textContent=ours && plan.walk?'End hangout':'Cancel plans';
    let description=planNote;
    if(ours){
      const point=plan.walk ?? plan.place, distance=formatDistance(Math.hypot(point.x-now.x,point.z-now.z));
      if(plan.kind==='home')description=reason || homeReminder(plan,now);
      else if (plan.walk) {
        const status=plan.walk.mode==='guide'?'Showing you the way to the corner.':plan.walk.mode==='wait'?'Waiting here for you.':'Walking with you.';
        description=plans.arrived()?status:contact.name+' is outside, '+distance+' away. Get directions to meet back up.';
      } else description=[planNote || 'Meet at '+plan.place.name+'.', reason || (plans.arrived()?'You’re here.':distance+' away.')].join(' ');
    }else if(plan)description='You have plans with '+plan.person.name+' at '+plan.place.name+'.';
    status.textContent=description;status.hidden=!description;
  }
  const joinOuting=()=>plans.join(()=>setOpen(false));
  for(const kind of Object.keys(outings))click('phone-plan-'+kind,()=>{
    if(screen==='plans' && contact?.social){planNote=inviteOut(contact.id,kind);render();}
  });
  click('phone-plan-address',()=>{
    const homes=homePlaces();
    if(homes.length<2)return;
    selectedHome=homes[(homes.findIndex(p=>p.id===selectedHome)+1)%homes.length].id;
    planNote='';render();
  });
  click('phone-plan-feelings',()=>{
    if(screen!=='plans' || !contact?.social)return;
    const bond=relationships.get(contact.id);
    openThread();
    $('phone-thread-draft').value=relationshipContext(bond).openToDating?goingSteady:
      bond.dating || bond.chemistry?askAboutUs:interestQuestion;
    sendThread();
  });
  click('phone-plan-directions',()=>{
    if(plans.active?.person===contact){
      const {place,walk}=plans.active;
      onDirections(walk?{x:walk.x,z:walk.z,name:contact.name}:place);setOpen(false);
    }
  });
  click('phone-plan-join',joinOuting);
  click('phone-plan-cancel',()=>{const walking=plans.active?.walk;plans.cancel(contact);planNote=walking?'You said goodbye.':'Plans canceled.';render();});
  click('phone-contact-plans',()=>openPlans(contact?.id));
  click('phone-thread-plans',()=>openPlans(contact?.id));
  click('phone-contact-call',beginCall);
  click('phone-contact-message',()=>openThread());
  click('phone-app-messages',()=>{inboxPage=0;show('messages');});
  click('phone-inbox-older',()=>{inboxPage++;render();});
  click('phone-inbox-newer',()=>{inboxPage--;render();});
  for(let i=0;i<ROWS;i++)click('phone-inbox-'+i,()=>{const person=inbox[inboxPage*ROWS+i];if(person)openThread(person);});
  click('phone-thread-send',sendThread);
  for (const [i,id] of ['phone-thread-answer','phone-thread-later'].entries()) click(id,()=>{
    if (screen!=='thread' || !contact || replies.has(contact.id)) return;
    const text=suggestedResponse(threads.get(contact.id).at(-1),contact)[i];
    if (text) sendThread(text);
  });
  click('phone-thread-retry',retrySocialReply);
  $('phone-thread-draft').addEventListener('keydown',event=>{
    if(event.key==='Enter' && !event.isComposing){event.preventDefault();activate($('phone-thread-send'),event,sendThread);}
  });
  click('phone-thread-call',beginCall);
  click('phone-call-end',()=>{if(screen==='call')show(call?.from||'contact',true);});
  click('phone-app-camera',()=>{facing='rear';$('phone-camera-status').textContent='Rear camera';show('camera');});
  click('phone-camera-flip',()=>{
    facing=facing==='selfie'?'rear':'selfie';
    $('phone-camera-status').textContent=facing==='selfie'?'Front camera':'Rear camera';
    render();
  });
  function storePhoto(image,lens='rear'){
    if(!image)return false;
    photos.unshift({id:++photoSerial,facing:lens,time:state().clock||'',image});
    photos.splice(SHOTS);
    savePhotos();
    onSound('phoneShutter');
    return true;
  }
  click('phone-shutter',()=>{
    const image=onCapture(facing)||'';
    if(!image){$('phone-camera-status').textContent='The lens is still opening.';return;}
    storePhoto(image,facing);
    $('phone-camera-status').textContent='Saved.';
    render();
  });
  click('phone-camera-roll',()=>show('gallery'));
  for(let i=0;i<SHOTS;i++)click('phone-shot-'+i,()=>{shot=photos[i];if(shot)show('photo');});
  click('phone-photo-delete',()=>{
    if(!shot)return;
    photos=photos.filter(item=>item!==shot);
    shot=null;savePhotos();show('gallery',true);
  });
  click('phone-cab-delivery',()=>{setOpen(false);onCab();});
  click('phone-back', back);
  click('phone-home-key',home);
  click('phone-close', () => setOpen(false));
  return {
    storePhoto,
    openMarket(app,id){if(setOpen(true))estate.open(app,id);},
    get open() { return open; },
    get pressPhase() { return touch.phase; },
    get screen() { return screen; },
    get facing() { return facing; },
    get outing(){return plans.active;},
    get companion(){return plans.companion;},
    saveWalk(){if(plans.active?.walk || plans.active?.kind==='home')saveThreads();},
    canJoinOuting:()=>plans.arrived() && !plans.unavailable(),
    joinOuting,openPlans,inviteOut,meetingReminder,recognizeContact,recordStreetTurn,relationshipFor:key=>relationships.get(key),
    exchangeNumbers, contactHistory, setOpen, openRidePicker, handleKey, handlePad, focus:()=>focusScreen(true), toggle: navigation => setOpen(!open,navigation),
    /** Show a list to choose from: `rows` of { name, note }; `onPick(row)` is told which. */
    openList(title, rows, onPick, { message = '', keepOpen = false, app = 'work', board = false, refresh = null, onBack = null } = {}) {
      if(!setOpen(true))return;
      if(screen==='list' && listing?.board)boardPage=listPage;
      listing = { title, rows, onPick, message, keepOpen, app, board, refresh, onBack };
      listPage = board ? boardPage : 0;
      show('list');
    },
    /** Keep the clock, the cash and the distances current while the phone is out. `time` is in seconds. */
    update(time = 0) {
      if(plans.active?.kind==='home')plans.tick(time-messageClock);
      receiveReplies(time);
      if(!preview.hidden && time>=previewUntil)nextPreview();
      if(time>=nextSocialCheck){
        nextSocialCheck=time+3;receiveFirstText(state());
        const walk=plans.active?.walk;
        if (walk && (!lastWalkSave || lastWalkSave.walk!==walk || lastWalkSave.x!==walk.x || lastWalkSave.z!==walk.z || lastWalkSave.mode!==walk.mode)) {
          lastWalkSave={walk,x:walk.x,z:walk.z,mode:walk.mode};saveThreads();
        } else if (!walk) lastWalkSave=null;
      }
      if(!open)return;
      if(screen==='call' && call){
        if(call.began==null)call.began=time;
        call.elapsed=Math.max(0,time-call.began);
        const connected=call.elapsed>=1.1;
        if(connected && !call.sent){call.sent=true;call.connected=true;call.contact.call?.();}
        call.connected=connected;
        const status=connected?'Connected':'Calling…';
        if($('phone-call-status').textContent!==status)render();
      }
      const live=screen==='call' || (screen==='rides' && rides?.trip);
      if(time-listed>(live?0.25:1)){listed=time;render();}
    },
  };
}
