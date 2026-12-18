import {currentBeat,otherQuestions,cityReply,keepBeat} from './city-conversation.js';
import {arrivalLine,arrivingAtTable,atTable} from './table-company.js';
import {tableOptions,tableReply} from './table-conversation.js';
import {neighborQuestion,neighborTurn} from './neighbor-talk.js';
import {reactToLine} from './dialogue-mood.js';
import {checkIn,choiceResult,storyChoice} from './neighborhood-news.js';
import {stories} from './sidewalk-stories.js';
import {manner,personalLine,socialIntent} from './social-replies.js';
import {recentContact,contactSetting} from './street-reactions.js';
import {temperament} from './street-threat.js';
import {streetKey,characterFor,romanceAllowed} from './npc-character.js';
import {readRelationship} from './phone-relationships.js';
import {relationshipChange} from './relationship-view.js';
import {encounter,recordStreetTurn,streetIdentity} from './street-talk.js';

const walk=['pigeons','moving','soup','rent','movie','encore','keys','cake','shoes','pigeonPost','flatmates','neon','double'];
const cafe=['sketch','table','dinner','lunch','cafe'];
const shop=['window','list','sketch'];
const till=['counter','returns','change','queue'];
const kitchen=['cook','sauce','kitchen'];
const barber=['barber','cut','chair'];
const roleTopics={cook:kitchen,deliCook:kitchen,cashier:till,server:['server','regular','shift'],bartender:['bar','tab','lastCall'],barber,dj:['booth','sound']};
const bench=['bench',...walk];
const roles={cook:'Chef',deliCook:'Cook',cashier:'Cashier',server:'Server',bartender:'Bartender',barber:'Barber',dj:'DJ'};

function sceneFor(work,person){
  const {sim}=work;
  const collection=sim.shopping?.collection;
  const view=collection?.actor===person?collection.view:sim.doorway;
  const room=view?.companion===person || view?.actors?.includes(person) || person.visit?.view && person.visit.view===view ? view.plan:null;
  const role=person.spot?.role;
  let title=roles[role];
  let subjects,moment;
  if(room){
    const staff=room.staff?.includes(person.spot) || person===view.clerk;
    const dining=room.kind==='eat'||room.kind==='bar';
    title??=staff?'Staff':person.sitting?'Guest':'Shopper';
    if(person.sitting && dining)subjects=room.kind==='bar'?['table','sketch','lunch']:cafe;
    else if(person.machine || staff && room.style==='coffee' && (!role || ['barista','cashier','counter'].includes(role))){
      title='Barista';subjects=['foam','names','counter'];
    }else if((room.finish?.bakery || room.style==='bakery') && staff)subjects=['bakery','dough','dozen'];
    else if(room.place?.kind==='barber')subjects=staff?barber:walk;
    else if(room.place?.kind==='gym'){subjects=['gym',...walk];moment='gym';}
    else if(roleTopics[role] && !person.sitting)subjects=roleTopics[role];
    else if(staff)subjects=room.kind==='bar'?roleTopics.bartender:till;
    else if(room.place?.kind==='library' || room.place?.kind==='books' || person.reading)subjects=['pages','sketch'];
    else if(['music','records','vinyl'].includes(room.place?.kind))subjects=['records','radio'];
    else if(!dining && !person.sitting && room.kind==='shop')subjects=shop;
  }else if(person.subway){
    title='Rider';subjects=person.aboard?['rider','shoes','double']:['train','bench','shoes'];
  }else if(person.sitting){
    title=person.patioStop || person.tableGlass?'Guest':'Neighbor';
    subjects=title==='Guest'?cafe:bench;
  }else if(person.carry?.includes?.('coffee')){subjects=['coffee',...walk];moment='coffee';}
  else if(person.pickupHands || person.hoops){subjects=['court','gym'];moment='court';}
  else if(work.outsideWeather?.().rain>.26){subjects=['rain',...walk];moment='rain';}
  if(!subjects){
    const h=work.hours?.()??13;
    subjects=h<5||h>=21?['late','quiet',...walk]:h<10?['morning',...walk]:walk;
  }
  return {room,title:title||'Passerby',subjects,moment,meeting:person.socialContact && person.plan?.kind,serving:Boolean(person.serviceOwner && person.carry)};
}

function topicFor(ctx){
  const {subjects,identity,entry,character}=ctx;
  const recent=entry?.subjects||[], lines=entry?.rows??[];
  const available=subjects===walk && (character.bond[0].includes('radio') || identity.key==='maya')?['radio',...walk]:subjects;
  const fresh=available.filter(k=>!recent.includes(k) && !lines.some(row=>row.text===stories[k][1]));
  const choices=fresh.length?fresh:walk.filter(k=>!recent.includes(k));
  // Everyday openers rotate by person. When something specific is happening
  // (a rainstorm, a coffee, a game), notice it on the first turn.
  if(!recent.length && ctx.moment && character.seed%3!==0)return ctx.moment;
  return choices[(character.seed+(entry?.turns??0))%choices.length]||subjects[0];
}

const profileCache=new WeakMap();
function profile(person){
  const key=streetKey(person),last=profileCache.get(person);
  if(last?.identity.key===key && last.identity.look===person.look)return last;
  const identity=streetIdentity(person),character=characterFor(key,identity.look);
  const {nerve}=temperament(person);
  const result={identity,character,nerve,voice:manner(character,nerve)};
  profileCache.set(person,result);
  return result;
}

const initial=readRelationship({closeness:2});
export function contextFor(work,person){
  const {sim}=work,now=sim.elapsed??0,base=profile(person),key=base.identity.key;
  const entry=work.record.conversations.find(item=>item.key===key);
  const state=work.phone?.()?.relationshipFor?.(key) || entry?.relationship || initial;
  const last=person.exchange;
  const recent=last && now>=last.at && (now-last.at<32 || person.talkingTo===sim.player)?last:null;
  const inRange=sim.shopping?.collection?.actor===person && sim.shopping.outsideCheck?.();
  const bump=recentContact(person,now);
  const setting=bump && (person.streetContact.setting||contactSetting(person,sim.doorway));
  const change=recent && now-recent.at<4.5?recent.change:null;
  const romance=romanceAllowed(base.character,state,sim.player?.age);
  const ctx={...base,...sceneFor(work,person),setting,seated:bump?['stool','chair','glass','meal','table','reading'].includes(setting):person.sitting,entry,state,recent,bump,change,romance,now,inRange};
  ctx.table=atTable(work,person,ctx);
  if(inRange)ctx.special='check';
  else if(person.calling?.active)ctx.special='calling';
  else if(person.wound)ctx.special='hurt';
  else if(bump)ctx.special='bump';
  else if(person.yelling || person.scare>2.45)ctx.special='nearMiss';
  else if(state.tension>0 || recent?.sharp || person.recalls)ctx.special='tension';
  else if(recent?.fan && now-recent.at<16)ctx.special='fan';
  else if(recent?.topic && entry?.followUp)ctx.special='topic';
  else if(recent?.story && recent.beat<3)ctx.special='story';
  else if(!recent && entry?.news && entry.subjects?.at(-1)===entry.news.story)ctx.special='news';
  else if(!recent && state.closeness>=4)ctx.special='friend';
  return ctx;
}

const labels={
  fan:['Thank them','Insult'],check:['Pay check','Refuse'],calling:['Ask to stop','Insult'],hurt:['Check on them','Mock'],
  bump:['Apologize','Blame them'],nearMiss:['Check on them','Blame them'],tension:['Make amends','Double down'],
  topic:['Ask more','Insult'],story:['Follow up','Insult'],news:['Check back','Insult'],friend:['Catch up','Insult']
};
export function focusAbout(work,person){
  const ctx=contextFor(work,person),{special,entry,state}=ctx;
  const known=entry?.rows.length || person.socialContact;
  const offer=work.disputes?.offerFor(person);
  if(offer)return {title:ctx.identity.name,bond:state,change:ctx.change,romance:false,...offer};
  const options=tableOptions(work,ctx);
  const beat=currentBeat(ctx);
  const [positive,negative]=labels[special]||[ctx.recent?'Chat':'Greet','Insult'];
  return {title:known?ctx.identity.name:ctx.title,positive:beat?.positive??options?.first?.label??positive,negative:beat?.negative??options?.negative.label??(special==='story' && ctx.recent.beat>=2?'Take a shot':negative),threaten:!['calling','hurt'].includes(special),
    bond:known?state:null,romance:ctx.romance,change:ctx.change};
}

const retorts={
  taunt:['You always this charming, or am I special?','You look like you argue with parking meters.','You get paid by the syllable?','You got lost on your way to being interesting.','Somewhere a group chat is enjoying the silence.','Anybody ever ask you to stick around?'],
  threaten:['Back off. I’m done asking.','Keep pushing and you’ll regret it.','Take a walk before this gets ugly.','I’m telling you once. Stay out of my way.'],
  provoke:['Go on then. Do something.','All talk, huh?','What’s the matter? Lost your nerve?'],
  defuse:['Hey. That was on me. Let’s leave it.','I went too far. We’re done.','You’re right. I’m stepping back.'],
  apologize:['I’m sorry. I was out of line.','I shouldn’t have said that.','That was cheap. I’m sorry.','You didn’t deserve any of that.','I made a mess of that. I apologize.','I owe you an apology.'],
  refuse:['You don’t mean that.','I hear you. I’m still mad.','You don’t get to say that and call it even.'],
  fight:['You asked for it.','We’re done talking.','Okay. Let’s go.'],
  challenge:['You want to say that again?','You got something to prove?','Last chance. Walk away.']
};
function pick(lines,ctx,who='me'){
  const previous=ctx.entry?.rows||[];
  const pool=lines.filter(s=>!previous.some(r=>r.who===who && r.text===s));
  const options=pool.length?pool:lines;
  return options[(ctx.character.seed+(ctx.entry?.turns||0))%options.length];
}

function playerLine(kind,ctx){
  const {special,recent}=ctx;
  if(kind==='intimidate')return pick(retorts.threaten,ctx);
  if(kind==='defuse')return pick(retorts.defuse,ctx);
  if(kind==='provoke')return pick(retorts.provoke,ctx);
  if(kind==='taunt'){
    if(special==='story' && recent.beat>=2)return stories[recent.story][6];
    if(special==='check')return 'You took long enough. Consider it a discount.';
    if(special==='bump' && ctx.seated)return 'You need the whole room for that seat?';
    if(special==='bump')return ctx.room?'You planning on blocking this whole place?':'You take up the whole sidewalk and that’s my fault?';
    if(special==='calling')return 'Make sure you get my good side.';
    if(special==='hurt')return 'You rehearsing for a soap opera?';
    if(special==='nearMiss')return 'Road’s for cars. Try to remember that.';
    if(special==='friend' || special==='news')return 'Oh, great. There goes my good mood.';
    if(special==='tension')return pick(['Still mad? Get in line.','I meant every word.','Is this where I’m supposed to feel bad?'],ctx);
    if(ctx.room && ctx.title==='Server' && ctx.serving)return 'You walking this slow for overtime?';
    if(ctx.room && ctx.title==='Cashier')return 'Did the register pass the interview for you?';
    if(ctx.room && ctx.title==='Chef')return 'That smells like a health inspection.';
    return pick(retorts.taunt,ctx);
  }
  if(special==='bump' && ctx.setting==='stool')return 'Sorry, I bumped your stool. You good?';
  if(special==='bump' && ctx.seated)return 'Sorry, I caught your chair. You okay?';
  if(special==='bump')return ctx.bump==='repeat'?'That’s twice. I’m sorry. I’ll move.':'Sorry, I didn’t see you there.';
  if(special==='tension')return pick(retorts.apologize,ctx);
  if(special==='nearMiss')return 'That was too close. Are you hurt?';
  if(special==='calling')return 'Hey, can we talk this out first?';
  if(special==='hurt')return 'Are you okay? Can you hear me?';
  if(special==='friend')return ctx.state.dating?'Hey, you. Miss me?':'There you are. How’ve you been?';
  return null;
}

function kindReply(ctx,kind){
  return personalLine(ctx.voice,kind,ctx.character.seed+(ctx.entry?.turns||0),ctx.entry?.rows);
}

function spoken(ctx,player,reply,event='ordinary',extra){
  return {player,text:reply,event,name:ctx.identity.name,...extra};
}

function answer(ctx,kind,result,said){
  const {special,character,voice,recent,state}=ctx;
  const line=said||playerLine(kind,ctx);
  if(kind==='greet' && special==='fan')
    return spoken(ctx,said||'Thanks for watching. I appreciate that.',
      pick(['You got it. Keep making those!','For sure. I’ll be looking for the next one.','My friends are gonna be so jealous. Have a good one!'],ctx,'them'),'connection');
  if(kind==='provoke' || kind==='taunt' || kind==='intimidate'){
    let reply;
    if(result==='fights')reply=pick(retorts.fight,ctx,'them');
    else if(result==='squares')reply=pick(retorts.challenge,ctx,'them');
    else if(special==='check')reply=kind==='intimidate'?'Okay. I’m stepping back. I’m calling this in.':'That’s a walkout. I’ve got the check right here.';
    else if(special==='calling')reply='I’m still on the line. They’re right here.';
    else if(kind==='intimidate')reply=kindReply(ctx,'threat');
    else if(state.dating)reply='You know me better than that. Why would you say that to me?';
    else if(state.closeness>=4 && special!=='tension')reply='I thought we were friends. What’s going on with you?';
    else if(special==='story' && recent.beat>=2 && line===stories[recent.story][6] && result!=='leaves')reply=stories[recent.story][7];
    else if(special==='bump')reply=ctx.room?'You walked straight into me. Look where you’re going.':'You hit me. You want an apology from me too?';
    else if(special==='nearMiss')reply='You almost ran me over!';
    else if(special==='tension' && result==='leaves')reply='I asked you to leave me alone.';
    else if(result==='leaves' && voice==='wary')reply='I’m going. Please leave it.';
    else reply=kindReply(ctx,'insult');
    return spoken(ctx,line,reply,'hurt',{sharp:true,cue:kind==='intimidate'?'threat':'insult'});
  }
  if(result==='refuses')return spoken(ctx,line,pick(retorts.refuse,ctx,'them'),'ordinary',{sharp:true});
  if(kind==='defuse' || kind==='apology' || special==='tension' || special==='bump'){
    if(special==='bump' && ctx.bump==='repeat')return spoken(ctx,line,'Okay. I need you to actually give me some room this time.','repair');
    if(special==='bump' && ctx.seated)return spoken(ctx,line,'I’m okay. Just startled me a little.','repair');
    if(special==='bump' && ctx.setting==='cook')return spoken(ctx,line,'We’re okay. Hot pans back here, though.','repair');
    if(special==='bump' && ctx.setting==='brokenWare')
      return spoken(ctx,line,pick(['Thanks. Mostly I’m glad neither of us got cut.','I’m okay. That was quite a crash, though.'],ctx,'them'),'repair');
    if(special==='bump' && ctx.setting==='droppedOrder')
      return spoken(ctx,line,'Okay. I’ve got to get a fresh order out, though.','repair');
    if(special==='bump' && ctx.setting==='dishes')return spoken(ctx,line,'It’s okay. Mind the plates next time.','repair');
    if(special==='bump' && ctx.setting==='drinks')return spoken(ctx,line,'We’re good. Nothing spilled.','repair');
    if(state.tension && state.breach==='shot')return spoken(ctx,line,
      state.tension>=4?'You shot me. Don’t come any closer.':'I heard you. I need a lot more time.','repair');
    if(state.tension && state.breach==='attack')return spoken(ctx,line,
      state.tension>=4?'You hit me. I’m not ready to talk about it.':'I’m still sore. Let’s leave it there.','repair');
    if(state.tension>=3)return spoken(ctx,line,pick(['I hear you. Give me a little time.','Okay. That still hurt.','Thanks for saying it. I’m not over it yet.'],ctx,'them'),'repair');
    if(state.tension && state.trust<3)return spoken(ctx,line,
      state.breach==='threat'?'Okay. I heard you. No more threats.':state.breach==='steal'?'I hear you. I’m still keeping my wallet close.':
      'I appreciate it. Let’s take it slow.','repair');
    return spoken(ctx,line,kindReply(ctx,'apology'),'repair');
  }
  if(special==='topic' && kind==='greet' && !said){
    const answer=neighborTurn(ctx,ctx.entry.followUp);
    if(answer)return {...answer,player:ctx.entry.followUp,name:ctx.identity.name};
  }
  if(kind==='compliment')return spoken(ctx,line,kindReply(ctx,'compliment'),'connection');
  if(special==='calling')return spoken(ctx,line,'I’m already on with dispatch. Please step away.');
  if(special==='hurt')return spoken(ctx,line,'Yeah. I’m awake. Please get somebody.');
  if(special==='nearMiss')return spoken(ctx,line,'I’m okay. Slow down, would you?','repair');
  if(special==='friend' && state.trust<3 && !said)return spoken(ctx,line,
    state.breach==='threat'?'I’m still a little on edge around you. Can we keep this light?':'Hey. Let’s just talk for a bit.');
  if(special==='friend' && !said)return spoken(ctx,line,state.dating?'Maybe a little. I was going to call you.':kindReply(ctx,'hello'));
  if(special==='news'){
    const news=checkIn(ctx.entry.news);
    return spoken(ctx,said||news.question,news.reply,'connection',{checked:true,cue:'follow'});
  }
  const story=special==='story'?recent.story:topicFor(ctx);
  const beat=special==='story'?recent.beat:0;
  const words=stories[story];
  if(beat===2 && said===storyChoice(story))
    return spoken(ctx,said,choiceResult(story),'connection',{story,beat:3,other:true,cue:'listen'});
  const greeting=beat===0 && ctx.room==null && character.sociability===0 && voice==='reserved'?'Hey. ':'';
  return spoken(ctx,said||words[beat*2],greeting+words[beat*2+1],beat===2?'connection':'ordinary',
    {story,beat:beat+1,cue:beat===2?'listen':undefined,followUp:words[beat*2+2]});
}

export function rememberExchange(work,person,ctx,turn){
  const {identity,now,state}=ctx;
  const entry=encounter(work.record.conversations,identity.key);
  work.disputes?.notice(person,ctx,turn);
  const rows=turn.player?[...entry.rows,{who:'me',text:turn.player}]:entry.rows;
  if(turn.player)recordStreetTurn(work,identity,entry,turn,rows);
  entry.rows=[...rows,{who:'them',text:turn.text}].slice(-10);
  if(turn.story)entry.subjects=[...(entry.subjects||[]).filter(k=>k!==turn.story),turn.story].slice(-4);
  keepBeat(work,entry,turn);
  if(turn.checked)entry.news=null;
  if(turn.story && turn.beat===3)entry.news={story:turn.story,other:turn.other===true};
  entry.turns=((entry.turns||0)+1)%65536;
  entry.followUp=turn.beat<3 || turn.topic?turn.followUp:'';
  const after=work.phone?.()?.relationshipFor?.(identity.key) || entry.relationship;
  turn.change=relationshipChange(state,after);
  reactToLine(person,turn);
  person.exchange={at:now,answers:turn.answers,thread:turn.thread,fan:turn.cue==='fan',topic:turn.topic,story:turn.story,beat:turn.beat,sharp:turn.sharp,change:turn.change};
  if(ctx.bump)delete person.streetContact;
  work.save();
  return turn;
}

export function welcomeAtTable(work){
  const person=arrivingAtTable(work.sim,work.guestReady);
  if(!person)return;
  const ctx=contextFor(work,person);
  if(ctx.bump || ctx.special==='calling' || ctx.special==='hurt')return;
  const turn=arrivalLine(ctx);
  if(!turn)return;
  return {person,turn:rememberExchange(work,person,ctx,turn)};
}

// The dialogue menu, direct speech and focus buttons all arrive here.
// Only the simulation decides whether a particular threat starts a fight.
function specificTurn(work,person,ctx,kind,said){
  const dispute=work.disputes?.reply(person,ctx,kind,said);
  if(dispute)return dispute;
  const city=cityReply(work,person,ctx,kind,said);
  if(city){
    if(city.sharp)city.result=work.socialReaction?.(person,'taunt',ctx)??city.result;
    return city;
  }
  return tableReply(work,person,ctx,kind,said);
}

export function quickTurn(work,person,kind,said){
  const ctx=contextFor(work,person);
  if(kind==='greet' && ctx.inRange){
    if(!work.sim.shopping.payOutside())return;
    return rememberExchange(work,person,ctx,spoken(ctx,'Sorry. Here, that covers it.','All settled. Thanks for stopping.','repair'));
  }
  const table=specificTurn(work,person,ctx,kind,said);
  if(table)return rememberExchange(work,person,ctx,table);
  if(kind==='greet' && ['tension','bump'].includes(ctx.special))kind='apology';
  const result=work.socialReaction?.(person,kind,ctx);
  if(result==='ignores')return;
  const fan=kind==='greet' && !ctx.special && !ctx.recent && !ctx.entry?.pastEncounter && !ctx.room &&
    (result==='greets' || !result) && work.sim.creator?.recognition(ctx.identity.key);
  const turn=fan?spoken(ctx,said||playerLine(kind,ctx),fan,'ordinary',{cue:'fan'}):answer(ctx,kind,result,said);
  turn.result=result;turn.intent=kind;
  return rememberExchange(work,person,ctx,turn);
}

// Keep the extended conversation attached to the same beat as street focus.
export function chatOptions(work,person){
  const offer=work.disputes?.offerFor(person);
  if(offer)return offer.lines;
  const ctx=contextFor(work,person);
  const options=tableOptions(work,ctx);
  const beat=currentBeat(ctx);
  if(beat){
    const current=options?.all.filter(o=>['menu','ordered','served','tasting','finished','ask'].includes(o.id))||[];
    return [...beat.lines,...current.map(o=>o.line)];
  }
  const extra=otherQuestions(work,person,ctx);
  if(options?.first)return [...options.all.map(o=>o.line),...extra];
  if(ctx.special==='news')return [checkIn(ctx.entry.news).question];
  if(ctx.special==='story'){
    const {story,beat}=ctx.recent;
    return beat===2?[stories[story][4],storyChoice(story),stories[story][6]]:[stories[story][2]];
  }
  const question=neighborQuestion(ctx);
  if(ctx.special)return [question,...extra].filter(Boolean);
  return [stories[topicFor(ctx)][0],question,...extra].filter(Boolean);
}

export function spokenTurn(work,person,text){
  const ctx=contextFor(work,person);
  const table=specificTurn(work,person,ctx,null,text);
  if(table)return rememberExchange(work,person,ctx,table);
  if(ctx.special==='story'){
    const {story,beat}=ctx.recent,words=stories[story];
    if(/^(?:tell me more|really|and then|go on|how come|what happened next)[.?!]*$/i.test(text.trim()))return quickTurn(work,person,'greet',text);
    if(beat===2 && text===words[6])return quickTurn(work,person,'taunt',text);
    if(text===words[beat*2] || beat===2 && text===storyChoice(story))return quickTurn(work,person,'greet',text);
  }
  if(ctx.special==='news' && text===checkIn(ctx.entry.news).question ||
    !ctx.special && text===stories[topicFor(ctx)][0])return quickTurn(work,person,'greet',text);
  const direct=neighborTurn(ctx,text);
  if(direct)return rememberExchange(work,person,ctx,{...direct,player:text,name:ctx.identity.name});
  const kind=({start:'greet',compliment:'compliment',insult:'taunt',threat:'intimidate',apology:'apology'})[socialIntent(text)];
  if(!kind || kind==='greet' && work.sim.shopping?.collection?.actor===person)return;
  return quickTurn(work,person,kind,text);
}
