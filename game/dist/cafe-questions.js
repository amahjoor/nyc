import {withinCheckoutReach} from './checkout-model.js';
import {portionBase} from './food-catalog.js';
import {sipElapsed} from './service-timing.js';
import {seatedCheck} from './seated-phone.js';

// Regulars know the drink in front of them. A second question can
// pick up the exchange, then leave the guest to finish in peace.
const opinions={
  'mini-velvet':['My kid calls these the red ones. I owe her two.','See that little crumb on top? That’s how you tell them apart.'],
  'mini-cocoa':['One bite and I’ve got chocolate on my cuff.','I was going to split one. That was optimistic.'],
  'mini-berry':['I came back for this one after trying the whole box.','That little spot of jam in the middle sold me.'],
  'mini-lemon':['This one tastes like the lemon bars my aunt used to mail us.','I wish they’d do a box with just the yellow ones.'],
  concha:['My grandma always dipped hers in coffee.','See the shell on top? That’s the first part I eat.'],
  'concha-cocoa':['Want my advice? Save the loose chocolate bits for the last bite.','I get a chocolate one here every Friday before work.'],
  'egg-tart':['Wait a minute before you bite into it. The middle stays hot.','They pull a fresh tray out and there goes my train.'],
  'bw-cookie':['I go straight down the middle. Both kinds of icing.','I save the chocolate side for last.'],
  'butter-roll':['The butter’s melting right through. Grab a napkin.','My dad brought me one of these every Saturday.'],
  croissant:['Worth the crumbs. Look at those layers.','I got here just as the tray came out.'],
  cookie:['Still soft in the middle. Want to know the trick? Get here early.','These are the reason I take the long way to work.'],
  muffin:['Honestly, I could eat just the top.','I usually save half for the train. Usually.'],
  cupcake:['The frosting’s my favorite part.','I got one to celebrate. Just signed a lease.'],
  'pineapple-bun':['You hear that crunch? That’s the best part.','I grew up eating these after school.'],
  pretzel:['Big grains of salt. Just how I like it.','I could use a little mustard with this.'],
  'ice-cream-sandwich':['It’s melting faster than I can eat it.','Cold enough to make my teeth hurt. Worth it.'],
  doughnut:['I have to brush the sugar off my coat before work.','This is my second one. Does that answer your question?'],
  espresso:['I get a little orange at the end. No sugar for me.','That tiny cup got me through a double yesterday.'],
  latte:['The milk’s nice and silky. Look at the little leaf.','I keep saying I’ll make these at home. Here I am.'],
  cappuccino:['I like the cocoa on the foam.','Still foamy all the way down to the bottom.'],
  coffee:['Good enough to miss my train for.','I walk past two other places for this cup.'],
  'iced-coffee':['Strong. Even after all that ice melts.','I get it iced even when it’s snowing out.'],
  matcha:['It’s earthy. I like mine without syrup.','Watch them whisk it. That’s my favorite part.'],
  'hot-chocolate':['Pretty rich. I’m taking my time with it.','My hands thawed out before I even took a sip.'],
  tea:['Give it a couple minutes. It’s worth the wait.','I could sit here with this tea all afternoon.'],
  chai:['You can really taste the ginger.','That cardamom gets me every time.'],
  boba:['The pearls are still warm. That’s the trick.','I always run out of tea before I finish the pearls.'],
  smoothie:['It’s practically lunch in a glass.','Good, but I’d need a bigger straw.'],
  lemonade:['Plenty of lemon. Just how I like it.','It’s tart. Try a little ice in it.'],
  'iced-tea':['I like it plain. The lemon’s enough.','I always finish it before the ice melts.'],
  'orange-juice':['A little pulp, just how I like it.','I trade my coffee for this on the weekends.'],
  'green-juice':['More apple than I thought.','I can taste a little ginger at the end.'],
  'carrot-juice':['Sweeter than you’d think.','You should see how many carrots go into one.'],
  'egg-cream':['All that foam from a splash of seltzer.','My grandpa used to let me stir the chocolate.'],
  shake:['Give it a minute. I can barely get it up the straw.','Still got a little ice cream at the bottom.'],
  lassi:['The mango’s good. I like that little bit of cardamom.','I get one to go with the curry every time.'],
  'red-wine':['I get a little cherry. Try it with the pasta.','Better now that it’s had a minute to breathe.'],
  'white-wine':['Nice and crisp. A little like a green apple.','Pretty dry. Goes great with the fish.'],
  water:['Cold. It’s been a long walk.','I should have asked for a slice of lemon.'],
  stout:['Give it a minute to settle.','Tastes a little like toasted bread.'],
  beer:['Nice and cold. I’m in no hurry.','I came in for the game. I stayed for this.'],
};
const thoughts=[
  'My first time trying it. So far, so good.',
  'I usually get the same thing. Decided to mix it up.',
  'The guy at the next table had one. Looked good to me.',
  'Pretty good. I’d order it again.',
];
const regulars=[
  'Every Thursday. My sister works around the corner.',
  'Only when I miss the express.',
  'I wrote half a play at this table.',
  'Just moved here. Still figuring out the neighborhood.',
  'Since they opened. They finally remember my name.',
  'Most mornings. It’s quieter here than my apartment.',
  'A friend put me onto this place last week.',
  'I used to come here on my lunch break.',
];
function orderOf(a){
  const key=a.visit?.pastry||portionBase(a.carry);
  return key==='mug'||key==='cup'?'coffee':key.slice(key.startsWith('drink-togo-')?11:6);
}
function serving(a){
  const key=orderOf(a);
  if(key==='bw-cookie')return 'black-and-white cookie';
  if(a.visit?.pastry)return a.visit.item.name.toLowerCase();
  return key==='lassi'?'mango lassi':key.replaceAll('-',' ');
}
// The first bite and the pause that follows share a place. A question
// asked mid-bite waits for this exact pause, even after a task change.
const placeAtTable=a=>a.visit?.task?.nextBreak||a.visit?.task?.recess||a.patioStop||a.tableGlass;
const indexOf=a=>Math.round(a.look.height*1e6)+17*(a.look.member||0);

function question(a,follow){
  const key=orderOf(a);
  const lines=follow?regulars:opinions[key]||
    (key.startsWith('doughnut-')||key==='boston-cream'?opinions.doughnut:thoughts);
  return {name:follow?'Do you come here often?':'How’s the '+serving(a)+'?',line:lines[indexOf(a)%lines.length]};
}

function open(sim){
  const {room,doorway:view,shopping:bag,player:p}=sim;
  return room && view?.plan?.place.id===room.place.id && !room.grocerySlots &&
    (room.finish?.cafe || room.finish?.bakery || room.kind==='bar') && !view.closed && !view.handoff && !view.take &&
    !sim.seat && !p.armed && p.mode==='walk' && !bag.order && !bag.eating && !bag.basket &&
    !withinCheckoutReach(room.register,room);
}
function settled(a){
  if(!a.sitting || !a.seat || a.seat.leaving || (a.seat.weight??1)<=.99 || a.serviceOwner ||
    a.laptop || a.reading || a.onPhone || a.rising || a.suspendCarry || a.escape ||
    a.gone || a.dead || a.out || a.reaction || !(a.look?.height>1.46))return false;
  if(a.visit){
    const v=a.visit;
    return !v.interrupted && !v.bailed && v.task?.actor===a && (v.pastry || a.tableGlass?.timed) &&
      (v.task.nextBreak || v.recess && v.task.recess===v.recess);
  }
  if(a.patioStop)return a.seat.progress===1;
  return a.tableGlass && !a.tableGlass.timed &&
    (a.carry==='mug'||a.carry==='cup'||a.carry?.startsWith('drink-'));
}

const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const windowSeat=a=>a.diningTable?.shelf && a.seat.seatKind==='stool' && !a.visit;

// Window stools face out. Let someone at the side of the stool
// ask a question and turn the guest towards that side. The last
// part belongs to their neck and eyes. Never rotate the seat anchor.
function turnAtWindow(a,listener,turn){
  if(!windowSeat(a))return;
  const x=listener.x-a.x,z=listener.z-a.z,s=Math.sin(a.heading),c=Math.cos(a.heading);
  const yaw=Math.atan2(x*c-z*s,x*s+z*c);
  if(Math.abs(yaw)<1.05)return;
  turn.arc=Math.sign(yaw)*Math.min(1.59,Math.abs(yaw)-.718);
  turn.wait=turn.reading && a.tablePhone ? .43:.075;
  turn.duration+=.46+turn.wait*2;
}

function seatResponse(turn,a){
  const left=turn.duration-turn.age;
  const elapsed=Math.min(turn.age,turn.interrupted??Infinity);
  if(turn.arc)turn.swivel=turn.arc*ease((Math.min(elapsed,left)-turn.wait)/.617);
  if(turn.reading && a.tablePhone)turn.release=ease((Math.min(elapsed,left)-.027)/.376);
}

// At a communal desk an empty facing chair and the player's
// clearance put the aisle just over two metres from the speaker.
// Talk straight across one place, never through a seated neighbour.
function acrossDesk(a,groups,dx,dz,d){
  const table=a.diningTable || a.visit?.table;
  if(!table?.more?.shared || Math.abs(dx*Math.cos(a.heading)-dz*Math.sin(a.heading))>.62)return false;
  for(const group of groups)for(const other of group){
    if(a===other || !other.sitting || other.gone)continue;
    const x=a.x-other.x,z=a.z-other.z,along=(x*dx+z*dz)/d;
    if(along>0 && along<d && Math.abs(x*dz-z*dx)<.35*d)return false;
  }
  return true;
}

export function createCafeQuestions(){
  const heard=new WeakMap();
  let active;
  function near(sim,figures){
    if(active || !figures || !open(sim))return;
    const p=sim.player,s=Math.sin(p.angle),c=Math.cos(p.angle);
    const groups=[sim.doorway.actors,sim.doorway.visitors||[]];
    let best,score=2.37;
    for(const group of groups)for(const a of group){
      if(!settled(a) || a.talkingTo || figures.tableMate?.(a))continue;
      if(a.visit?.task.recess && a.visit.task.time<(a.visit.phoneBreak?1:.32))continue;
      const dx=a.x-p.x,dz=a.z-p.z,d=Math.hypot(dx,dz);
      if(d<.46 || d>score || s*dx+c*dz<.76*d)continue;
      const behind=dx*Math.sin(a.heading)+dz*Math.cos(a.heading);
      if(behind>-.29*d && (!windowSeat(a) || behind>.715*d))continue;
      const history=heard.get(a.visit||a);
      if(history?.count>=2 || figures.seatedTime<history?.next)continue;
      const rank=d+.34*Math.abs(dx*c-dz*s);
      if(rank>=1.89 && !acrossDesk(a,groups,dx,dz,d))continue;
      if(rank<score){best=a;score=rank;}
    }
    return best;
  }

  function prompt(sim,figures){
    const a=near(sim,figures);
    if(a)return heard.has(a.visit||a)?'G · Ask if they’re a regular':'G · Ask about the '+serving(a);
  }

  function ask(sim,figures){
    if(active)return Boolean(sim.room===active.room && open(sim));
    const actor=near(sim,figures);
    if(!actor)return false;
    const {visit}=actor;
    const {name,line}=question(actor,heard.has(visit||actor));
    const mark=placeAtTable(actor),request=figures.seatedTime;
    active={actor,line,mark,visit,room:sim.room,request,caption:'“'+name+'”'};
    actor.cafeQuestion={waitingForBreak:!!visit?.task.nextBreak};
    const wait=visit?(visit.task.nextBreak?visit.task.time:0):mark.duration-sipElapsed(mark,request);
    sim._say(active.caption,Math.max(1.65,wait+.55));
    return true;
  }

  function tableTopic(actor){
    if(!actor.tableGlass?.patio || !settled(actor))return;
    const count=heard.get(actor)?.count||0;
    if(count>=2)return;
    const carry=portionBase(actor.carry);
    const {name,line}=question(actor,count>0);
    return {name,answer(){
      if(!settled(actor) || portionBase(actor.carry)!==carry || !actor.tableGlass?.patio)return;
      heard.set(actor,{count:count+1});
      return line;
    }};
  }

  function finish(time){
    const {actor,mark,controller,listener}=active;
    if(mark.heldAt!=null){
      if(active.visit)delete mark.serviceAt;
      else if(!active.stop)mark.offset-=Math.max(0,time-mark.heldAt);
      delete mark.heldAt;
    }
    if(listener && actor.talkingTo===listener)delete actor.talkingTo;
    delete actor.cafeQuestion;
    controller?.abort();
    active=null;
  }

  // G belongs to the existing street menu outdoors. Keep a single
  // session through the choices, the full chat and the reply on exit.
  function listen(sim,figures,speaker){
    if(!figures || sim.room || !(speaker?.tableGlass?.patio || speaker?.patioStop) ||
        speaker.talkingTo!==sim.player || !settled(speaker))return;
    const stop=speaker.patioStop;
    active={actor:speaker,mark:stop||speaker.tableGlass,stop,patio:true,request:figures.seatedTime};
    speaker.cafeQuestion={patio:true};
  }

  function reply(audio,actor,text,phones,signal){
    // A quick selection can land while the cup is still at the lips.
    if(active?.patio && active.actor===actor){
      const pending=active.pending={text,phones,signal};
      return {whenReady(show){pending.show=show;}};
    }
    return audio.reply(actor,text,phones,signal);
  }

  function streetTurn(audio,turn,engaged,time){
    const {actor,pending}=active;
    if(pending && turn.age>.36){
      active.pending=null;
      if(!pending.signal?.aborted){
        active.controller?.abort();
        active.controller=new AbortController();
        const own=active.controller.signal;
        const signal=pending.signal?AbortSignal.any([own,pending.signal]):own;
        pending.show?.();
        audio.reply(actor,pending.text,pending.phones,signal);
        turn.started=null;
      }
    }
    const talking=Boolean(audio.replyingTo(actor));
    if(talking && turn.started==null)turn.started=turn.age;
    if(!talking)turn.started=null;
    if(engaged || active.pending || talking && turn.age-turn.started<32)
      turn.duration=turn.age+(turn.reading ? .58 : 1);
    if(turn.age>=turn.duration){
      const {mark}=active;
      if(active.stop)mark.answered=true;
      else if(!turn.reading)mark.answered=Math.floor((mark.heldAt+mark.offset)/mark.interval);
      finish(time);
    }
  }

  function advance(sim,figures,work,audio,speaker){
    if(!active)listen(sim,figures,speaker);
    if(!active)return;
    const {actor:a,room,mark,visit,line,request,patio,stop}=active;
    const time=figures?.seatedTime??request;
    const turn=a.cafeQuestion;
    const engaged=patio && speaker===a && a.talkingTo===sim.player;
    // A menu question belongs to that visit. Leave no delayed answer
    // that could reopen the panel after the player has walked away.
    if(!engaged && active.pending?.show)active.pending=null;
    const available=patio ?
      !sim.room && (stop ? a.patioStop===stop : sim.bystanders.includes(a)) && (!speaker || speaker===a) :
      sim.room===room && open(sim) && (visit?sim.doorway.visitors?.has(a):sim.doorway.actors.includes(a));
    const connected=turn && available && settled(a) && placeAtTable(a)===mark && time>=request;
    const away=Math.hypot(a.x-sim.player.x,a.z-sim.player.z)>(patio?5:2.48);
    // Cut the voice when the player walks on. The person still needs
    // time to turn back and bring their fingertip over the glass.
    if(connected && (turn.arc || turn.release!=null) && mark.heldAt!=null && (away || turn.interrupted!=null)){
      if(turn.interrupted==null){
        active.controller?.abort();
        if(active.caption && sim.notice===active.caption)sim.noticeTime=0;
        turn.interrupted=turn.age;
        turn.duration=Math.min(turn.duration,turn.age+(turn.arc?turn.wait+.617:.46));
      }
      turn.age=time-mark.heldAt;
      seatResponse(turn,a);
      if(turn.age>=turn.duration)finish(time);
      return;
    }
    if(!connected || away){
      if(active.caption && sim.notice===active.caption)sim.noticeTime=0;
      finish(time);
      return;
    }
    if(mark.heldAt==null){
      // Finish a sip, a pressed key or a drag. The renderer reports
      // contact using the screen clock, which can stop during a glance.
      if(time-request>(visit?7.8:5.7) || patio && !engaged && !active.pending){finish(time);return;}
      if(time-request<.18 || visit?.task.nextBreak || stop?.cup?.sip)return;
      if(!visit && !stop && sipElapsed(mark,time)<mark.duration)return;
      const reading=seatedCheck(a,a.look,time);
      if(reading && (reading.lift<.99 || turn.touching))return;
      mark.heldAt=time;
      if(visit)mark.serviceAt=turn.waitingForBreak?mark.start:visit.view.lastServiceTime;
      turn.reading=Boolean(reading);
      if(!reading && !patio)a.talkingTo=active.listener=sim.player;
      turn.duration=patio?0:1.18+line.length*.056;
      if(!patio)turnAtWindow(a,sim.player,turn);
    }
    turn.age=time-mark.heldAt;
    if(patio)return streetTurn(audio,turn,engaged,time);
    if(turn.age>(turn.arc?turn.wait+.486:.42) && !active.controller){
      active.controller=new AbortController();
      heard.set(visit||a,{count:(heard.get(visit||a)?.count||0)+1,next:time+turn.duration+1});
      active.caption='“'+line+'”';
      sim._say(active.caption,turn.duration-.34);
      work.speak(a,line,undefined,active.controller.signal);
    }
    // A voice can start late on its first decode. Leave enough time to
    // finish speaking and turn back, with a bound on a stalled load.
    const tail=turn.arc?turn.wait+.687:.58;
    if(turn.age>turn.duration-tail && turn.age<9 && audio?.replyingTo(a)){
      if(sim.notice===active.caption)sim.noticeTime=Math.max(sim.noticeTime,.82);
      turn.duration=turn.age+tail+.04;
      heard.get(visit||a).next=time+tail+1.04;
    }
    seatResponse(turn,a);
    if(turn.age<turn.duration)return;
    // An empty-handed guest has to lower the arm used to gesture.
    // Don't run the next phone lift offscreen under that animation.
    if(active.listener){
      if(a.talkingTo===active.listener){
        delete a.talkingTo;
        mark.answered=visit?true:Math.floor((mark.heldAt+mark.offset)/mark.interval);
      }
      if(turn.age<turn.duration+1)return;
    }
    finish(time);
  }
  return {ask,prompt,advance,reply,tableTopic};
}
