import {deliverCourse,interruptedDelivery} from './service-spill.js';
import {rememberRound,returningOrder} from './regular-order.js';
import {fillGlass,pourWine,wineFor} from './wine-service.js';
import {amountDue,staffName,gratuity,checkPrice as money} from './guest-check.js';
export {staffName} from './guest-check.js';
import {prepareCheck} from './check-model.js';
import {glassPlace} from './tableware.js';
import { paymentMethod } from './money.js';
// A guest gets one welcome per sitting. Staff wait on the same ticket from
// the greeting through preparation, extra courses and settling the check.
import { ask, done, offDuty, walking, pause, reached, setDown, setGlass, noteOrder } from './facility-visits.js';
import { cookDish, workSteps, frontOfHouse, clearPlate, passApproach, passOf, clearWare } from './kitchen-line.js';
import { diningTable, foodId, pantryItem, heldFood, beverage, servingSize } from './shopping.js';
import { floorAt, facePoint, shopAisle } from './room-walk.js';
import { roomLocal } from './room.js';
import { diningPlace, servingEdge } from './dining-place.js';
import { menuFor, carriedOrder } from './menu.js';
import { servingFor, portionKey } from './food-catalog.js';
import { foodPreviewOptions } from './food-counter.js';

const gap=(p,q)=>Math.hypot(p.a-q.a,p.b-q.b);
const lower=name=>/^[A-Z][a-z]/.test(name) && !/^(General|Caesar|French|Greek|Italian|Korean|Thai|Western|Boston|Vietnamese|Cubano|BLT)/.test(name) ? name[0].toLowerCase()+name.slice(1) : name;
// How the floor staff of each manner of room talk.
const VOICES={
  fine:{hello:(p,h)=>`Good ${h>=5&&h<12?'morning':h>=12&&h<17?'afternoon':'evening'}, and welcome to ${p}. Are you ready to order, or shall I give you a moment?`,drink:'Very good. And to drink?',
    pick:d=>`The ${d} is what the kitchen is proudest of.`,sent:'Excellent. I will put that in for you right away.',enjoy:'Enjoy.',check:'Here is your check. No rush at all.'},
  diner:{hello:p=>`Hey there, welcome to ${p}. You know what you want, or you need a minute?`,drink:'You got it. Anything to drink with that?',
    pick:d=>`Can't go wrong with the ${d}. Comes out fast, too.`,sent:'Coming right up.',enjoy:'Enjoy, hon.',check:'Here you go. Pay whenever you are ready.'},
  counter:{hello:p=>`Hey, welcome to ${p}. What can I get you?`,drink:'Sure. Something to drink?',
    pick:d=>`Everybody gets the ${d}.`,sent:'Okay, a few minutes.',enjoy:'There you go.',check:'This is your total.'},
  sushi:{hello:p=>`Welcome to ${p}. Are you ready to order?`,drink:'Of course. Would you like something to drink?',
    pick:d=>`The ${d} is very good today.`,sent:'Thank you. I will tell the chef.',enjoy:'Please enjoy.',check:'Here is your check. Thank you.'},
  cafe:{hello:p=>`Hi, welcome to ${p}! What can I get started for you?`,drink:'Got it. Anything to drink?',
    pick:d=>`The ${d} is my favorite here.`,sent:'Perfect, I will bring that right over.',enjoy:'Enjoy!',check:'Here is your check, whenever you are ready.'},
  bar:{hello:p=>`Welcome to ${p}. What are you having?`,drink:'Sure thing. What are you drinking?',
    pick:d=>`People come in for the ${d}.`,sent:'You got it.',enjoy:'Cheers.',check:'Here is your tab.'},
};
const VOICE_OF={fine:'fine',diner:'diner',sushi:'sushi',coffee:'cafe',bakery:'cafe',bar:'bar',club:'bar'};
const voiceOf=room=>VOICES[VOICE_OF[room.style]||'counter'];

function welcome(room,server,bag,hours){
  const voice=voiceOf(room);
  const last=bag.regulars?.length && returningOrder(bag,room,server,tableMenu(room.place));
  if(!last?.known)return voice.hello(room.name,hours);
  if(last.usual){
    if(voice===VOICES.bar)return 'Hey, good to see you. The usual?';
    if(voice===VOICES.cafe)return 'Hey! Can I get your usual started?';
    return 'Welcome back. Shall I put in your usual order?';
  }
  const order=last.items.map(d=>lower(d.item.name)).join(' and ').replace(' and glass of ',' and a glass of ');
  if(voice===VOICES.diner || voice===VOICES.bar)return 'Hey, you’re back! Same as last time?';
  return 'Good to see you again. The '+order+' like last time?';
}

/** What a guest at this place can be brought at a table: food and drink the kitchen makes. */
export function tableMenu(place) {
  const rows=[];
  for(const item of menuFor(place)){
    if(item.product || !carriedOrder(item))continue;
    const id=foodId(place,item), food=id && pantryItem(id);
    if(food)rows.push({item,food,price:item.price,drink:Boolean(beverage(food))});
  }
  return rows;
}

// A setting has room for one glass and one plate. A half-finished
// serving stays there even if the guest calls for another course.
function nextRound(o){
  const occupied=new Set(o.items.filter(d=>d.state==='table'||d.state==='eating').map(d=>d.drink));
  if(occupied.size===2)return [];
  return tableMenu(o.room.place).filter(d=>!occupied.has(d.drink));
}

/** Whether this room waits on its tables right now. */
export function waitsTables(view) {
  const room=view?.plan;
  return Boolean(room && ['eat','bar'].includes(room.kind) && !view.closed && !view.handoff &&
    view.actors?.some(a=>room.staff.includes(a.spot) && !offDuty(a)) && tableMenu(room.place).length);
}

// The live seat object changes on every sit, even on returning to the
// same physical chair. Cancelling or declining a greeting must stick.
const welcomes=new WeakMap();
function noticeGuest({sim,sale,hours,work}){
  const {seat,shopping:bag,doorway:view,player}=sim;
  if(!seat||seat.leaving||(seat.progress??1)<1||!bag||bag.order||bag.eating||bag.payment||
      !view?.plan||!['eat','bar'].includes(view.plan.kind)||sim.room?.place.id!==view.plan.place.id||
      view.closed||view.handoff||player.armed||player.carry||sim.ending)return;
  const visit=welcomes.get(seat);
  if(!visit){
    // Let the guest finish sitting. Stagger notices by seat without
    // consuming the simulation's random sequence.
    const table=diningTable(sim,view);
    const delay=table?.bar ? .49 : .92;
    welcomes.set(seat,{after:(sim.elapsed||0)+delay+Math.abs(seat.x+seat.z)%.39,table});
    return;
  }
  if(!visit.table||visit.seen||!(sim.elapsed>=visit.after))return;
  visit.after=sim.elapsed+.75;
  const table=visit.table;
  if(view.claims?.has(table)||view.cleanups?.some(job=>job.table===table))return;
  callServer(sim,view,{sale,hours,work,automatic:true});
}

/** Join the staff queue, whether noticed on arrival or calling manually. */
export function callServer(sim,view,{sale,hours,work,automatic=false}={}) {
  const bag=sim.shopping, room=view?.plan, table=diningTable(sim,view);
  if(!table || !waitsTables(view) || bag.order || bag.eating || sim.player.armed || sim.room?.place.id!==room.place.id)return false;
  if(view.serviceSuspendedUntil>sim.elapsed){
    if(!automatic)sim._say('Staff are refusing new orders after the fight.');
    return false;
  }
  if(view.claims.has(table) && view.claims.get(table)!==bag){sim._say('This table is still being cleared.');return false;}
  if(view.cleanups?.some(job=>job.table===table)){sim._say('This table is still being cleared.');return false;}
  const voice=voiceOf(room), place=room.place;
  const o={dineIn:true,shop:place.id,room,view,person:sim.player,table,sale,items:[],stage:'hailed',phase:'Waving your server over',
    ready:false,label:'your table',price:0,talk:null,reply:null,wish:null,paid:false,tip:0,
    get hint(){
      if(!sim.seat || sim.seat.leaving || this.paid)return this.phase;
      if(this.talk?.kind==='check')return 'G · Review check   '+money(this.due());
      if(this.talk)return 'G · Order with '+staffName(view,this.talk.server);
      if(bag.eating)return 'G · Stop '+(bag.eating.drink?'drinking':'eating');
      if(this.stage==='seated')return table.bar?'G · Call bartender':'G · Call server';
      if(this.stage==='dining')return this.items.some(d=>d.state==='table')?
        'G · '+(table.bar?'Drinks, food & tab':'Food, drinks & check'):'G · Order more or pay';
      if(this.stage==='fired' && this.items.some(d=>d.state==='table'))return 'G · Table service   '+this.phase;
      return this.phase;
    }};
  if(automatic)o.phase=table.bar?'Waiting at the bar':'You’re seated';
  welcomes.set(sim.seat,{seen:true});
  view.claims.set(table,o);
  const playerAt=()=>roomLocal(room,sim.player.x,sim.player.z);
  const seat=playerAt();
  // The assigned server speaks from their actual position. A menu
  // choice can arrive before synthesis finishes, or during playback.
  let speech;
  o.stopSpeaking=()=>{
    speech?.abort();
    speech=null;
  };
  o.speak=(server,text)=>{
    o.stopSpeaking();
    if(!server||!work?.speak||diningTable(sim,view)!==table)return;
    speech=new AbortController();
    work.speak(server,text,undefined,speech.signal);
  };
  const say=(server,text,seconds=5)=>{
    o.said=text;
    sim._say((server?staffName(view,server)+': ':'')+text,seconds);
    o.speak(server,text);
  };
  const idle=(seconds=.25)=>pause(sim.player,undefined,seconds,null,'idle');
  o.due=()=>amountDue(o.items);
  function tableEdge(server) {
    const at=playerAt(), aisle=shopAisle(view), from=floorAt(view,server);
    if(table.bar){
      // Stop at the guest's shoulder while speaking. The handoff uses
      // the actual setting, so staff can step back in for a short reach.
      const face={a:table.a,b:at.b+table.drinkSide*.401};
      const edge=servingEdge(aisle,room,from,table,at,face);
      if(edge)return edge;
    }
    const nodes=aisle.nodes.filter(n=>gap(n,at)>.62 && gap(n,table)<1.5).sort((p,q)=>gap(p,table)-gap(q,table));
    return nodes.find(n=>aisle.route(from,n)) || nodes[0] || at;
  }
  function* come(phase) {
    o.phase=phase;
    const server=yield* ask(o,table.bar?'cashier':'server');
    if(!server)return null;
    o.server=server;
    if(o.stage==='hailed')phase=staffName(view,server)+' is coming over';
    yield walking(server,tableEdge(server),phase);
    facePoint(view,server,playerAt());
    return server;
  }
  // The server stands at the table until the guest answers, for a while.
  function* listen(server,kind,phase,patience=45) {
    o.reply=null;o.talk={kind,server};o.phase=phase;
    let waited=0;
    while(!o.reply && waited<patience && diningTable(sim,view)===table){
      yield pause(server,undefined,.25,playerAt(),'idle');
      if(!o.talkOpen)waited+=.25;
    }
    const reply=o.reply;o.talk=null;o.reply=null;
    return reply;
  }
  const glassSpot=()=>glassPlace(view,table,playerAt());
  function* bring(server,d) {
    const name=staffName(view,server), what=lower(d.food.name);
    // The guest may still have a glass in hand when their meal arrives.
    while(bag.eating && !d.drink)yield pause(server,name+' has your '+what,.3,null,'idle');
    const glass=d.drink?glassSpot():null;
    const at=playerAt();
    if(!d.drink)d.setting=diningPlace(room,view.floor||0,table,at,d.food);
    const edge=servingEdge(shopAisle(view),room,floorAt(view,server),table,at,glass||d.setting);
    yield walking(server,edge||tableEdge(server),name+' is bringing your '+what);
    const phase=name+' sets down your '+what;
    yield d.drink?setGlass(view,server,phase,glass):setDown(view,server,phase,table,d.setting);
    server.carry=null;
    if(d.drink){
      d.spot=glass;
      view.group?.userData.drinkAt?.(d.spot,'mug',true,d.food);
    }else view.group?.userData.mealAt?.(table,true,d.food,2,d.setting);
    d.state='table';bag.revision++;
  }
  function* round(server,items) {
    const voice=voiceOf(room), name=staffName(view,server);
    o.firstRound??={staff:room.staff.indexOf(server.spot),items};
    for(const d of items){d.state='ordered';o.items.push(d);}
    o.stage='fired';
    say(server,voice.sent,4);
    if(items.length===1 && (table.bar || voice===VOICES.counter || voice===VOICES.cafe))
      yield pause(server,name+' confirms your order',1.2,playerAt(),'talk');
    else yield noteOrder(server,name+' writes down your order',playerAt(),items.length);
    const front=items.filter(d=>d.drink || frontOfHouse(d.item,place.kind)), dishes=items.filter(d=>!front.includes(d));
    const cook=view.actors.find(a=>['cook','deliCook'].includes(a.spot.role) && !offDuty(a) && a!==server);
    if(dishes.length){
      const pass=passApproach(view,null,server);
      if(pass)yield walking(server,pass,name+' takes your order to the kitchen');
      yield pause(server,name+' calls it in: '+dishes.map(d=>lower(d.food.name)).join(', '),1.3,cook?floorAt(view,cook):null,'talk');
    }
    // A separate cook can start the entrée while the server works the drink ticket.
    if(cook && dishes.length && front.length){
      const dish=dishes[0], line={view,room,person:sim.player,dish};
      line.script=cookDish(line,dish.item,{role:cook.spot.role,onFire:()=>{dish.state='cooking';}});
      o.line=line;
    }
    for(const d of front){
      d.state='cooking';
      for(;;){
        if(d.drink && wineFor(d.food)){
          const poured=yield* deliverCourse(o,server,null,pourWine(o,server,name,d,playerAt(),glassSpot()));
          if(poured || d.state==='table'){bag.revision++;break;}
          // A partial pour is replaced with the original wine, never charged twice.
          if(o.pouring){view.group?.userData.drinkAt?.(d.spot,'mug',false);o.pouring=null;}
        }else{
          yield* workSteps(o,server,d.item,{label:name});
          const key=servingFor(d.food,true)||(d.drink?heldFood(d.food):'tray');
          if(yield* deliverCourse(o,server,key,bring(server,d)))break;
        }
        say(server,'I’m sorry about that. I’ll bring you another '+lower(d.food.name)+'.',4);
      }
      if(dishes.length)say(server,'Your food will be right out.',3);
      else say(server,voice.enjoy,3);
    }
    if(dishes.length){
      done(o);
      for(const d of dishes){
        for(;;){
          let portion;
          if(o.line?.dish===d){
            while(!o.line.ready)yield idle();
            portion=o.line.portion;
            // If the pass was full, the cook is still holding the plate.
            if(portion?.held){o.employee=portion.held;o.employee.serviceOwner=o;}
            o.line=null;
          }else{
            d.state='cooking';
            portion=yield* cookDish(o,d.item,{role:cook?.spot.role});
          }
          d.state='pass';d.portion=portion?.held?null:portion;
          if(portion?.held)server=portion.held;
          else{
            o.phase='Order up: '+lower(d.food.name)+' is on the pass';
            server=yield* ask(o);
            const from=passApproach(view,portion,server);
            if(from)yield walking(server,from,staffName(view,server)+' collects your '+lower(d.food.name)+' from the pass');
            yield pause(server,staffName(view,server)+' collects your '+lower(d.food.name)+' from the pass',.55,portion,'pickUp');
            clearPlate(o,portion);d.portion=null;
          }
          o.server=server;
          if(yield* deliverCourse(o,server,servingFor(d.food,true)||'tray',bring(server,d)))break;
          say(server,'I’ll have the kitchen make your '+lower(d.food.name)+' again. Sorry about the wait.',4);
          d.state='cooking';
          done(o);
        }
        say(server,voice.enjoy,3);
      }
    }
    yield pause(o.server,undefined,.6,playerAt(),'talk');
    done(o);
  }
  const handoff=(task,phase)=>o.book.handoff(task,phase);
  function* finishExchange(){
    while(bag.payment===o.exchange)yield idle(.08);
    o.exchange.finish();
    o.exchange=null;
  }
  function* takeCheck(server,phase){
    yield handoff(pause(server,phase,1.44,o.book.spot,'idle'),'collect');
    yield handoff(walking(server,server.spot,phase),'carry');
  }
  function* bringCardBack(server){
    const name=staffName(view,server),spot=o.book.spot;
    const {a,b,da,db}=server.spot;
    yield handoff(pause(server,name+' runs your card',1.68,{a:a+da,b:b+db},'idle'),'carry');
    if(diningTable(sim,view)!==table)return;
    const edge=servingEdge(shopAisle(view),room,floorAt(view,server),table,playerAt(),spot);
    const phase=name+' returns your card';
    yield handoff(walking(server,edge||tableEdge(server),phase),'carry');
    yield handoff(pause(server,phase,.524,spot,'idle'),'carry');
    yield handoff(pause(server,phase,1.61,spot,'idle'),'place');
    o.book.rest();
    if(diningTable(sim,view)===table){
      bag.payment=o.exchange=o.book.exchange('card',sim.elapsed,true);
      yield* finishExchange();
    }
    yield* takeCheck(server,name+' clears the check');
  }
  function* approachCheck(collect){
    o.phase=collect?'Your server is collecting the check':'Your server is bringing the check';
    const server=yield* ask(o,table.bar?'cashier':'server');
    if(!server)return null;
    o.server=server;
    if(!collect)o.book=prepareCheck(o,server,playerAt());
    const spot=o.book.spot;
    const edge=servingEdge(shopAisle(view),room,floorAt(view,server),table,playerAt(),spot);
    const walk=walking(server,edge||tableEdge(server),o.phase);
    yield collect?walk:handoff(walk,'carry');
    const turn=pause(server,o.phase,.524,spot,'idle');
    yield collect?turn:handoff(turn,'carry');
    return server;
  }
  function* service() {
    const voice=voiceOf(room);
    let server=yield* come('Your server is on the way');
    if(!server)return;
    say(server,welcome(room,server,bag,hours),6);
    for(;;){
      const reply=yield* listen(server,'greeting',staffName(view,server)+' is waiting for your order');
      if(reply?.items?.length){yield* round(server,reply.items);break;}
      // No answer, or a minute asked for: the server goes back to work until waved over again.
      say(server,'Take your time. Wave when you are ready.',4);
      done(o);o.stage='seated';o.phase='Your server is available';o.wish=null;
      while(o.wish!=='hail')yield idle();
      o.wish=null;o.stage='hailed';
      server=yield* come('Your server is on the way');
      if(!server)return;
      say(server,'Ready when you are.',4);
    }
    for(;;){
      o.stage='dining';o.wish=null;
      while(!o.wish){
        const waiting=o.items.filter(d=>d.state==='table');
        o.phase=bag.eating?'Enjoying your '+lower(bag.eating.item.name):waiting.length?(waiting[0].drink?'Drinks served':'Food served'):'Ready for more or the check';
        yield idle();
      }
      const want=o.wish;o.wish=null;
      if(want==='check')break;
      o.stage='hailed';
      // Let a solo bartender bus this setting before booking them for the
      // next round. Otherwise the server can end up waiting on themself.
      while(view.cleanups.some(job=>job.table===table && !job.cleared)){
        o.phase='Clearing your place';
        yield idle();
      }
      server=yield* come('Your server is on the way');
      if(!server)return;
      say(server,'What else can I get you?',5);
      const reply=yield* listen(server,'greeting',staffName(view,server)+' is waiting for your order');
      if(reply?.items?.length)yield* round(server,reply.items);
      else{say(server,'No problem.',3);done(o);}
    }
    o.stage='check';
    server=yield* approachCheck(false);
    if(!server)return;
    say(server,voice.check,5);
    o.stage='paying';
    // The check stays on the table until it is paid: nobody stands over a guest for it.
    yield handoff(pause(server,staffName(view,server)+' leaves the check',1.61,o.book.spot,'idle'),'place');
    o.book.rest();
    done(o);
    o.talk={kind:'check',server};o.phase='Your check is '+money(o.due());
    while(!o.paid)yield idle();
    o.talk=null;
    // Let the guest withdraw their hand before the server moves in.
    if(o.exchange)yield* finishExchange();
    server=yield* approachCheck(true);
    if(server){
      const share=o.tip/Math.max(.01,o.due());
      say(server,share>=.195?'Thank you so much! Come back and see us.':share>=.145?'Thank you, have a good one.':share>0?'Thanks.':'Okay. Have a good one.',5);
      yield* takeCheck(server,staffName(view,server)+' picks up the check');
      if(o.tender==='card' && diningTable(sim,view)===table)yield* bringCardBack(server);
    }
    o.book.dispose();o.book=null;
    done(o);o.stage='closed';
  }
  o.script=service();
  /** A choice made at the table: 'hail', 'more' or 'check'. */
  o.ask=wish=>{o.wish=wish;};
  /** Start on something that has been set down. */
  o.consume=(d,finish=true)=>{
    if(bag.eating || d.state!=='table')return false;
    if(d.drink){
      d.spot.lifted=true;
      view.group?.userData.drinkAt?.(d.spot,'mug',false);
    }
    else view.group?.userData.mealAt?.(table,false);
    view.claims.delete(table);
    d.state='eating';
    bag.beginEating(d.food,view,0,{finish,setting:d.setting,drinkSpot:d.spot,remaining:d.remaining||servingSize(d.food),onRemaining:(remaining,meal)=>{
      d.remaining=remaining;
      if(d.drink){
        d.spot.lifted=false;
        if(!meal.table)view.group?.userData.drinkAt?.(d.spot,'mug',false);
      }
      // Keep the seat claimed through cleanup, even on the frame the
      // last bite goes away and a new round can be requested.
      if(meal.table)view.claims.set(table,o);
      d.state=remaining && meal.table?'table':'eaten';
      if(d.state!=='table')return false;
      if(d.drink)view.group?.userData.drinkAt?.(d.spot,'mug',true,d.food,meal.level);
      else if(meal.handheld)view.group?.userData.mealAt?.(table,true,d.food,meal.level,d.setting);
      return true;
    }});
    sim._say((d.drink?'Drinking ':'Eating ')+lower(d.food.name)+'.');
    return true;
  };
  o.pack=d=>{
    if(bag.eating || !o.items.includes(d) || d.drink || d.state!=='table' || diningTable(sim,view)!==table)return false;
    view.group?.userData.mealAt?.(table,false);
    bag.receiveTakeaway(d.food,d.remaining??servingSize(d.food));
    d.state='packed';return true;
  };
  o.pay=rate=>{
    if(o.paid || o.talk?.kind!=='check' || !Number.isFinite(rate) || rate<0)return false;
    const due=o.due(), tip=gratuity(due,rate);
    if(!bag.canPay(due+tip))return false;
    const tender=bag.pay(due+tip,place.name);
    if(!tender)return false;
    o.tender=tender;
    bag.payment=o.exchange=o.book.exchange(tender,sim.elapsed);
    o.paid=true;o.tip=tip;o.talk=null;
    if(tip>0 && rate>=.2)sim.reputation?.help('tip');
    rememberRound(bag,o);
    o.sale?.(place,due,tender);
    o.phase='Paid '+money(due+tip)+' by '+(tender==='card'?'card':'cash');
    sim._say('Paid '+money(due)+(tip?' and left '+money(tip):'')+'.',4);
    return true;
  };
  // Keep one check through a walkout. A person who comes back can
  // settle it, and a counter purchase on the same trip is counted once.
  o.walkout=()=>{
    const due=o.due();
    if(o.paid || !due || !bag.charge(place,due,o.sale))return;
    o.paid=true;
    return due;
  };
  o.release=()=>{
    if(o.stage!=='closed')o.stopSpeaking();
    o.released=true;
    if(o.exchange && bag.payment===o.exchange)bag.payment=null;
    o.exchange=null;
    o.book?.dispose();o.book=null;
    if(o.pouring){view.group?.userData.drinkAt?.(o.pouring.spot,'mug',false);o.pouring=null;}
    if(bag.eating?.table===table && o.items.some(d=>d.state==='eating'))bag.clearEating();
    if(!o.paid && o.due())bag.charge(place,o.due(),o.sale);
    clearWare(o);
    if(o.line){
      const line=o.line;
      clearWare(line);
      if(line.portion && !line.portion.held)clearPlate(line,line.portion);
      if(line.request)line.request.requests=line.request.requests.filter(req=>req!==line);
      if(line.employee?.serviceOwner===line)done(line);
      o.line=null;
    }
    for(const d of o.items){
      if(d.portion){clearPlate(o,d.portion);d.portion=null;}
      if(d.state==='table'){
        // What is left on the table is cleared like any other plate.
        const level=2*(d.remaining??servingSize(d.food))/servingSize(d.food);
        const emptyCarry=portionKey(servingFor(d.food,true),level);
        let mug=null;
        if(d.drink){
          view.group?.userData.drinkAt?.(d.spot,'mug',false);
          mug={...d.spot};
          view.group?.userData.drinkAt?.(mug,'mug',true,d.food,level);
        }
        view.cleanups.push({table,seat,setting:d.setting,mug,emptyCarry,server:null,left:1.2});
        d.state='left';
      }
    }
    if(view.claims.get(table)===o && !view.cleanups.some(job=>job.table===table && !job.cleared))view.claims.delete(table);
    if(o.request){o.request.requests=o.request.requests.filter(req=>req!==o);o.request=null;}
    if(o.employee?.serviceOwner===o)done(o);
  };
  o.step=dt=>{
    if(sim.room?.place.id!==o.shop || view.handoff || view.closed || sim.player.armed || sim.ending || offDuty(o.employee) || offDuty(o.request) ||
      offDuty(o.line?.employee) || offDuty(o.line?.request)){bag.cancelOrder();return;}
    if(!view.claims.has(table))view.claims.set(table,o);
    const here=diningTable(sim,view)===table;
    if(!here && speech)o.stopSpeaking();
    if(!here && !o.due()){
      bag.cancelOrder();
      if(o.items.length)sim._say('You left before service. Your order was cancelled.',4);
      return;
    }
    const line=o.line;
    if(line && !line.ready){
      if(!line.task){
        const next=line.script.next();
        if(next.done){line.portion=next.value;line.ready=true;line.dish.state='pass';}
        else {line.task=next.value;line.phase=line.task.phase;}
      }
      if(line.task && advanceTask(line,line.task,dt))line.task=null;
    }
    if(interruptedDelivery(o) || o.employee?.cleaning)return;
    const task=o.task??=o.script.next().value;
    if(!task){bag.cancelOrder();return;}
    if(task.phase==='waiting for staff'){
      if(o.stage==='fired')o.phase='The kitchen has your ticket';
      else if(o.request)o.phase=staffName(view,o.request)+' will be with you shortly';
    }else if(task.phase)o.phase=task.phase;
    if(line && !line.ready && line.phase!=='waiting for staff')o.phase=line.phase;
    if(advanceTask(o,task,dt))o.task=task.delivery || task.glass || task.wine || task.receipt?o.script.next().value:null;
  };
  function advanceTask(owner,task,dt){
    if(task.actor?.reaction || owner.employee?.reaction)return false;
    if(task.point)return reached(owner,task,dt);
    if(task.actor!==sim.player){
      if(task.face)facePoint(view,task.actor,task.face,dt);
      task.actor.clip=task.clip;task.actor.stride=0;task.actor.time=(task.actor.time||0)+dt;
    }
    task.time-=dt;
    if(task.wine)fillGlass(o,task);
    return task.time<=0;
  }
  bag.order=o;bag.revision++;
  return true;
}

// The conversation.
function listing(ctx,o,title,message,rows,extra={}) {
  const {sim,interaction}=ctx, bag=sim.shopping;
  const available=()=>bag.order===o && !o.view.closed && !o.view.handoff && !sim.player.armed && (!extra.kind || o.talk?.kind===extra.kind);
  interaction.openList(title,rows,row=>row.run?.(),{
    message,cash:sim.cash,available,...extra.options,
    onClose:()=>{
      if(extra.kind==='greeting')o.stopSpeaking();
      o.talkOpen=false;
      extra.options?.onClose?.();
    }
  });
  if(extra.reply)o.speak(o.talk?.server,message);
  o.talkOpen=interaction.open;
}
function sendOrder(o,items) {
  if(!items.length)return;
  o.reply={items:items.map(d=>({...d}))};
}
const staffTitle=(o,who)=>who+(o.table.bar?' · bartender':' · your server');
function orderMenu(ctx,o,{drinksOnly=false,chosen=null}={}) {
  const place=o.room.place, voice=voiceOf(o.room), who=staffName(o.view,o.talk.server);
  const menu=nextRound(o), foods=menu.filter(d=>!d.drink), drinks=menu.filter(d=>d.drink);
  const send=items=>sendOrder(o,items);
  const options=foodPreviewOptions(ctx.$);
  const row=(d,run)=>({item:d.item,name:d.item.name,note:money(d.price),run});
  if(chosen || drinksOnly){
    const rows=drinks.map(d=>row(d,()=>send(chosen?[chosen,d]:[d])));
    if(chosen)rows.push({name:'Nothing to drink, thanks',run:()=>send([chosen])});
    else rows.push({name:'Back to the menu',run:()=>orderMenu(ctx,o)});
    if(!drinks.length && chosen){send([chosen]);return;}
    listing(ctx,o,staffTitle(o,who),chosen?voice.drink:'What are you drinking?',rows,{kind:'greeting',options,reply:true});
    return;
  }
  if(!foods.length && o.items.length){
    listing(ctx,o,place.name+' · drinks','',drinks.map(d=>row(d,()=>send([d]))),{kind:'greeting',options});
    return;
  }
  const rows=foods.map(d=>row(d,()=>orderMenu(ctx,o,{chosen:d})));
  if(drinks.length)rows.push({name:foods.length?'Just something to drink':'See the drinks',run:()=>orderMenu(ctx,o,{drinksOnly:true})});
  listing(ctx,o,place.name+' · menu','',rows,{kind:'greeting',options});
}
function greeting(ctx,o) {
  const place=o.room.place, voice=voiceOf(o.room), who=staffName(o.view,o.talk.server), menu=nextRound(o);
  const meals=menu.filter(d=>!d.drink && d.item.effect==='meal'), pool=meals.length?meals:menu;
  let h=7;for(const c of String(place.id??place.name))h=Math.imul(h^c.charCodeAt(0),16777619);
  const pick=pool[(h>>>0)%pool.length];
  const rows=[
    {name:'I am ready to order',run:()=>orderMenu(ctx,o)},
    {name:'What do you recommend?',run:()=>listing(ctx,o,staffTitle(o,who),voice.pick(lower(pick.item.name)),[
      {name:'I will have the '+lower(pick.item.name),note:money(pick.price),run:()=>pick.drink?sendOrder(o,[pick]):orderMenu(ctx,o,{chosen:pick})},
      {name:'Let me see the menu',run:()=>orderMenu(ctx,o)}],{kind:'greeting',reply:true})},
    {name:'I need a few minutes',run:()=>{o.reply={later:true};}},
  ];
  if(!o.items.length){
    const previous=returningOrder(ctx.sim.shopping,o.room,o.talk.server,menu);
    if(previous){
      const {items}=previous;
      const name=(previous.usual?'My usual':'Same as last time')+' · '+items.map(d=>d.item.name).join(' + ');
      rows.splice(1,0,{name,note:money(items.reduce((sum,d)=>sum+d.price,0)),run:()=>sendOrder(o,items)});
    }
  }
  const last=o.items.findLast(d=>d.drink && d.state==='eaten');
  const refill=last && menu.find(d=>d.drink && d.food.id===last.food.id);
  if(refill)rows.splice(1,0,{name:'Another '+lower(refill.item.name),note:money(refill.price),run:()=>sendOrder(o,[refill])});
  listing(ctx,o,staffTitle(o,who),o.said||voice.hello(o.room.name),rows,{kind:'greeting'});
}
function check(ctx,o) {
  const {sim,save}=ctx,place=o.room.place,due=o.check.total;
  const lines=o.check.lines.map(l=>l.count+' × '+l.name+' '+money(l.amount)).join(' · ');
  const pay=rate=>()=>{
    if(o.pay(rate))save?.(place.name);
    else sim._say('Check your balance before paying.',3);
  };
  const rows=[.2,.18,.15,0].map(rate=>{
    const total=Math.round((due+gratuity(due,rate))*100)/100,method=paymentMethod(sim,total);
    const name=rate?'Pay with '+(rate===.18?'an ':'a ')+Math.round(rate*100)+'% tip':'Pay, no tip';
    const tender=method==='card'?'Card':method==='cash'?'Cash':'';
    const note=!method && !rate?'Insufficient funds':(tender?tender+' · ':'')+money(total);
    return {name,note,disabled:!method,run:pay(rate)};
  });
  rows.push({name:'Not yet',run:()=>{}});
  listing(ctx,o,place.name+' · your check',lines+' · Total '+money(due),rows,{kind:'check',options:{check:o.check}});
}
function atTable(ctx,o) {
  const {sim}=ctx, bag=sim.shopping, place=o.room.place, rows=[];
  if(bag.eating){
    listing(ctx,o,bag.eating.item.name,'',[{name:bag.eating.drink?'Stop drinking':'Stop eating',run:()=>bag.clearEating()}]);
    return;
  }
  const here=diningTable(sim,o.view)===o.table;
  if(here)for(const d of o.items.filter(d=>d.state==='table')){
    const name=lower(d.food.name),remaining=d.remaining||servingSize(d.food);
    const taste=d.drink?'Take a sip of '+name.replace(/^glass of /,''):'Take a bite of '+name;
    rows.push({name:taste,note:remaining+(d.drink?' sips':' bites')+' left',run:()=>o.consume(d,false)});
    if(!d.drink)rows.push({name:'Pack '+name+' to go',run:()=>{if(o.pack(d))ctx.save?.();}});
    if(remaining>1)rows.push({name:(d.drink?'Drink the ':'Eat the ')+name,note:'Finish the serving',run:()=>o.consume(d)});
  }
  const dish=here && bag.ownDish(o.view);
  if(dish)rows.push({name:'Pick up empty dish',note:'Return it at the counter',run:()=>{
    if(bag.takeDish(o.view,dish))ctx.save?.();
  }});
  if(o.stage==='dining' && here){
    if(nextRound(o).length)rows.push({name:'Order something else',run:()=>o.ask('more')});
    if(o.due())rows.push({name:'Ask for the check',note:money(o.due()),run:()=>o.ask('check')});
  }
  if(o.stage==='seated' && here)rows.push({name:'Call your server',run:()=>o.ask('hail')});
  if(!o.due())rows.push({name:o.stage==='fired'?'Cancel the order':'Never mind',run:()=>bag.cancelOrder()});
  rows.push({name:rows.length?'Not now':'Keep waiting',run:()=>{}});
  listing(ctx,o,place.name,o.phase,rows);
}
/** G at a table. Returns whether table service took the key. */
export function openTableService(ctx) {
  const {sim}=ctx, view=sim.doorway, room=sim.room, bag=sim.shopping, o=bag.order;
  if(!room || view?.plan?.place.id!==room.place.id)return false;
  if(o?.dineIn){
    if(o.talk?.kind==='greeting' && diningTable(sim,view)===o.table)greeting(ctx,o);
    else if(o.talk?.kind==='check')check(ctx,o);
    else if(o.stage==='hailed'&&!o.talk)sim._say(o.phase,3);
    else atTable(ctx,o);
    return true;
  }
  const table=diningTable(sim,view);
  if(o || !table || !waitsTables(view))return false;
  if(bag.eating){sim._say('Finish your '+(bag.eating.drink?'drink':'food')+' first.');return true;}
  if(sim.player.armed){sim._say('Nobody is coming over while that is out.');return true;}
  if(callServer(sim,view,{sale:ctx.sale,hours:ctx.hours,work:ctx.work}))sim._say(table.bar?'You catch the bartender’s eye.':'You catch your server’s eye.',3);
  return true;
}
/** Each frame: when the server reaches the table and speaks, the choices open by themselves. */
export function promptTableService(ctx) {
  const {sim,interaction}=ctx, o=sim.shopping?.order;
  if(interaction?.open)return;
  if(!o){noticeGuest(ctx);return;}
  if(!o.dineIn){
    // Counter orders can also be brought to a seat. The guest has
    // already ordered in this sitting, including after they finish.
    if(sim.seat && o.table && !welcomes.get(sim.seat)?.seen && diningTable(sim,sim.doorway)===o.table)
      welcomes.set(sim.seat,{seen:true});
    return;
  }
  if(!o.talk || o.talk.shown || diningTable(sim,sim.doorway)!==o.table)return;
  o.talk.shown=true;
  if(o.talk.kind==='greeting')greeting(ctx,o);
  else if(o.talk.kind==='check')check(ctx,o);
}
