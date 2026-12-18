import {roomLocal,roomOccupants,roomHasSight} from './room.js';
import {tableForSeat} from './dining-place.js';
import {portionBase,servingFor} from './food-catalog.js';
import {hashOf} from './human-looks.js';

// The place setting identifies the order, the physical top identifies
// company. The stools of a 12-seat bar are not one party.
const tables=new WeakMap(),sessions=new WeakMap(),arrivals=new WeakMap();
function table(room,spot){
  let bySeat=tables.get(room);
  if(!bySeat)tables.set(room,bySeat=new WeakMap());
  if(!bySeat.has(spot))bySeat.set(spot,tableForSeat(room,spot));
  return bySeat.get(spot);
}
const gap=(a,b)=>Math.hypot(a.a-b.a,a.b-b.b);
export function neighbors(room,a,b){
  if(!a || !b || a===b)return false;
  if(a.counterPlace || b.counterPlace)return Boolean(a.counterPlace && b.counterPlace &&
    a.da===b.da && a.db===b.db && gap(a,b)<1.42);
  const top=table(room,a);
  return Boolean(top && top===table(room,b) && gap(a,b)<2.8);
}

function seatIn(room,seat){
  if(!seat || seat.leaving)return;
  const at=roomLocal(room,seat.x,seat.z);
  return room.seats.find(s=>gap(at,s)<.15);
}

const dining=room=>(room?.kind==='eat' || room?.kind==='bar') && room.seats?.length && room.things;
function present(p){
  return p.sitting && p.spot && !p.dead && !p.gone && !p.escape && !p.reaction && !p.seat?.leaving &&
    !p.wound && !p.calling?.active && !p.serviceOwner && !p.visit?.interrupted && (p.seat?.weight??1)>.84;
}

function guestAt(view,person,ctx){
  const room=view.plan,session=person.visit??person;
  let memory=sessions.get(person);
  if(memory?.room===room && memory.session===session && memory.spot===person.spot)return memory;
  const seed=hashOf(ctx.identity.key+'|'+room.place?.id+'|'+(person.visit?.number??0));
  memory={room,session,seed,spot:person.spot,count:0,used:new Set(),visits:0,patience:0};
  sessions.set(person,memory);
  return memory;
}

// Read actual service state. An item in an undecided visitor's plan
// does not by itself mean there is a plate on the table.
function course(view,p){
  const v=p.visit;
  if(v?.courseState)return {phase:v.courseState,item:v.item};
  if(v?.item && v.mealTime!=null)return {phase:v.mealTime<.7?'finished':'tasting',item:v.item};
  const carry=typeof p.carry==='string'?portionBase(p.carry):null;
  if(!carry || !/^(?:mug|cup|drink-|plate-)/.test(carry))return {};
  const item=view.menu?.find(item=>servingFor(item,true)===carry);
  return {phase:p.carry.endsWith('@0')?'finished':'tasting',item};
}

export function atTable(work,person,ctx){
  // enterRoom makes a shallow copy with local player coordinates.
  // Use the shared layout for identity and for the table cache.
  const {sim}=work,view=sim.doorway,room=view?.plan;
  if(!dining(room) || room!==ctx.room || sim.room?.seats!==room.seats || view.handoff || view.take ||
      !present(person) || room.staff?.includes(person.spot) || person===view.clerk ||
      !room.seats.includes(person.spot) || !table(room,person.spot))return;
  const seat=seatIn(room,sim.seat);
  const together=neighbors(room,person.spot,seat);
  if(sim.seat && !together)return;
  const m=guestAt(view,person,ctx);
  const free=!seat && room.seats.find(s=>neighbors(room,person.spot,s) && !view.occupied?.has(s) &&
    view.companionPlace!==s && !view.actors?.some(a=>a!==person && a.sitting && a.spot===s && !a.gone));
  if(m.permission && ctx.now>m.expires && !together)m.permission=null;
  const counter=Boolean(person.spot.counterPlace);
  const busy=Boolean(person.laptop || person.reading || person.onPhone || person.tableTalk || person.phoneBreak);
  const familiar=Boolean(ctx.state.closeness>=5 && !ctx.state.tension || person===view.companion);
  const {phase,item}=course(view,person);
  return {view,person,m,phase,item,together,counter,free,busy,familiar,bar:room.kind==='bar',
    drink:counter && room.kind==='bar' || item?.effect==='drink' || /^drink-|^mug|^cup/.test(person.carry||'')};
}

// Give the first occupied neighbor a chance to acknowledge the player.
// An arrival after the player sat down never accuses them of intruding.
export function arrivingAtTable(sim,ready){
  const {seat,doorway:view}=sim,room=view?.plan;
  if(!seat || seat.leaving || !dining(room) || sim.room?.seats!==room.seats || view.closed || view.take || view.handoff)return;
  let arrival=arrivals.get(seat);
  if(!arrival){
    const spot=seatIn(room,seat);
    let first=null,best=Infinity;
    if(spot)for(const p of roomOccupants(view)){
      if(!present(p) || !neighbors(room,spot,p.spot) || !roomHasSight(view,sim.player,p))continue;
      const d=gap(spot,p.spot)-(sessions.get(p)?.permission?4:0);
      if(d<best){first=p;best=d;}
    }
    arrival={first,peer:first,by:sim.elapsed+6,spot};
    arrivals.set(seat,arrival);
  }
  if(!arrival.first || arrival.by<sim.elapsed || (seat.weight??seat.progress??0)<.86)return;
  const p=arrival.first;
  if(!present(p) || !neighbors(room,arrival.spot,p.spot) || !roomHasSight(view,sim.player,p))return;
  if(ready && !ready(p))return;
  if(p.talkingTo || p.conversationBeat || p.visit?.task?.sip || p.visit?.task?.seating)return;
  arrival.first=null;
  return p;
}

export function seatedListener(seat,focused){
  if(!seat || seat.leaving)return;
  const peer=focused || arrivals.get(seat)?.peer;
  if(peer && present(peer))return peer;
}

function welcome(ctx,asked){
  const {state,character:c,table:t}=ctx,{m}=t;
  if(t.familiar)return 'known';
  if(state.tension>=4 || m.permission==='no' || m.patience>=3)return 'angry';
  if(m.permission==='yes')return 'invited';
  // A counter stool is a public seat. Nobody owns the next one.
  const roll=hashOf(m.seed+'/mood/'+m.visits)%100;
  const open=roll+(c.sociability-1)*14+(c.warmth-1)*11-11*state.tension-
    (t.busy?31:0)+(asked?23:0)+(t.counter?28:0);
  if(!asked && open<15 && !t.counter)return 'angry';
  if(open<35)return 'private';
  if(open<65)return 'wary';
  if(open<90)return 'curious';
  return 'warm';
}

export function fresh(ctx,pool,tag){
  const m=ctx.table.m;
  const start=hashOf(m.seed+'|'+tag+'|'+m.count)%pool.length;
  const seen=ctx.entry?.rows;
  for(let i=0;i<pool.length;i++){
    const v=pool[(i+start)%pool.length];
    if(!seen?.some(row=>row.text===v) && v!==m.last)return v;
  }
  return pool[start];
}

const welcomes={
  known:['There you are. I was just thinking about you.','You made it. Tell me everything.','Oh, my day just got better.','Hey, good to see you. How’s your week going?'],
  invited:['There you go. You got enough room?','I’m glad you asked. Most people just pull up a chair.','You’re good there? I can scoot over.','There we go. Busy in here today.'],
  warm:['Hey, welcome to the table. You live around here?','I was getting tired of my own company anyway.','Look at that, I’ve got company. How’s it going?','Well, hello. First time here?'],
  curious:['Do we know each other, or are we about to?','I’m trying to place you. Do you work around here?','You meeting somebody too?','Hey, have we met? I’m terrible with faces.'],
  wary:['Hey. Just so you know, I’m only here for a minute.','Um, hi. Are you looking for someone?','Hey. Give me a little elbow room, yeah?','Sorry, did you say something to me?'],
  private:['Hey, I could use some quiet. Long day.','Sorry. I just need a few minutes to myself.','Nothing personal. I’m taking a little break from people.'],
  angry:['You always just sit at somebody else’s table?','Excuse me. I’m sitting here. You could’ve asked.','Do I look like I’m waiting for you?','Hey. That seat wasn’t an invitation.'],
  refused:['I just told you I wanted to sit alone.','You asked me. I said no. What was the point of asking?','Come on. We just talked about that chair.'],
  counter:['Hey. If I’m in your way, say something.','How’s it going?','You all right there? It’s tight on this side.','Hey. I’ll give you a little room.'],
};
export function arrivalLine(ctx){
  const t=ctx.table;if(!t?.together)return;
  const {m}=t;
  if(t.view.invitation?.guest===t.person)t.view.invitation=null;
  const mood=welcome(ctx,false);
  const intrusion=mood==='angry' || mood==='private';
  const pool=m.permission==='no'?'refused':t.counter && ['curious','warm','wary'].includes(mood)?'counter':mood;
  let text=fresh(ctx,welcomes[pool],pool);
  if(t.counter && intrusion)text='I’m not in the mood for company. Give me some space.';
  if(m.visits && m.permission!=='no')text=intrusion?'You’re back. I still need a minute.':'Back already?';
  m.visits++;m.last=text;m.mood=mood;m.permission=null;
  if(intrusion)m.patience+=mood==='angry'?2:1;
  return {text,sharp:intrusion,cue:intrusion?'insult':'listen',name:ctx.identity.name};
}

export function askToJoin(ctx){
  const {table:t}=ctx,{m}=t,style=welcome(ctx,true);
  const accepted=!['private','angry'].includes(style);
  m.permission=accepted?'yes':'no';m.expires=ctx.now+60;
  const answers=t.counter?
    ['Nobody’s using it. Go ahead.','All yours.','Yeah, that stool’s free.','Sure. Watch that footrest.']:
    ['Sure, take a seat.','Go ahead, that one’s open.','Yeah, please. I’m here on my own.','Absolutely. You want some company?'];
  if(accepted){
    t.view.invitation={spot:t.free,guest:t.person,until:ctx.now+18};
    return fresh(ctx,answers,'permission');
  }
  m.patience=Math.max(1,m.patience);
  if(t.counter)return 'The stool’s free. I’d rather keep to myself, though.';
  return fresh(ctx,['Thanks for asking. I’d rather sit alone today.','Sorry, I need some space right now.',
    'I’m going to say no. I’ve got a lot on my mind.','Mind giving me a few minutes to myself?'],'decline');
}
