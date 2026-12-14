import {favoriteGift} from './city-gifts.js';
import {menuFor,PEP} from './menu.js';
import {formatMoney,payFor} from './money.js';
import {hotelTower,hotelLevel,liftLanding,guestPlan} from './hotel-plan.js';
import {liftCab} from './hotel-lift.js';
import {buildGuestRoom} from './hotel-suite.js';

const day=24*60;
const dist=(p,q)=>Math.hypot(p.a-q.a,p.b-q.b);
const near=(p,t)=>Math.hypot(Math.max(0,Math.abs(p.a-t.a)-t.w/2),Math.max(0,Math.abs(p.b-t.b)-t.d/2));
const label=key=>'Room '+key.number+' · Floor '+key.level;

// Room keys follow the game's trading clock. They survive a reload,
// travel to another neighbourhood and even a second hotel reservation.
export function createHotelStays({sim,scene,menu,now,advance,save,notice,transition,closed,sale}){
  const keys=new Map();
  let active=null;
  const id=()=>sim.room?.place?.id;
  function key(){
    const card=keys.get(id());
    return card&&card.until>now()?card:null;
  }
  function restore(record){
    keys.clear();
    if(!Array.isArray(record))return;
    for(const item of record){
      if(!item||typeof item.id!=='string'||!item.id||!Number.isInteger(item.level)||item.level<1||
        !Number.isSafeInteger(item.number)||Math.floor(item.number/100)!==item.level||
        !Number.isSafeInteger(item.until)||item.until<=now()||item.until>now()+day)continue;
      const {id,level,number,until,rested}=item;
      keys.set(id,{id,level,number,until,rested:rested===true});
    }
  }
  function record(){
    const result=[];
    for(const [id,item] of keys)if(item.until>now())result.push({...item});else keys.delete(id);
    return result;
  }

  function free(){
    return sim.player.mode==='walk'&&!sim.seat&&!sim.ending&&!sim.player.reaction&&!sim.player.move;
  }
  const busy=()=>sim.player.armed||sim.doorway?.handoff||sim.doorway?.take;
  function location(){
    const r=sim.room,view=sim.doorway;
    if(!r?.finish?.hotel||!view||!free())return null;
    if(r.guestRoom){
      if(!active||active!==view)return null;
      if(active.liftCab)return 'riding';
      if(dist(r,r.exit)<=1.15)return 'hall';
      if(key()&&!key().rested&&near(r,r.bed)<.951&&(!r.bath||r.b<r.bath.start))return 'bed';
      return 'room';
    }
    if(busy())return null;
    const lift=r.finish.lifts.some(t=>Math.abs(r.a-t.a)<t.w*.5+.156&&r.b>=r.depth-1.49);
    if(lift&&key())return 'lift';
    const desk=r.things.find(t=>t.counter==='checkIn');
    if(desk&&near(r,desk)<=1.185&&r.b<=desk.b&&!closed(r.place))return 'desk';
    return lift?'locked':'lobby';
  }

  function checkIn(lobby,level){
    if(sim.doorway!==lobby||location()!=='desk'||key())return false;
    const r=lobby.plan,deck=hotelLevel(hotelTower(lobby),level,r.finish.seed);
    const nightly=menuFor(r.place).find(i=>i.effect==='room');
    if(!deck||!nightly)return false;
    const tender=payFor(sim,nightly.price,r.name+' · Room '+deck.number);
    if(!tender){notice('A room costs '+formatMoney(nightly.price)+' for one night.');return false;}
    const card={id:id(),level,number:deck.number,until:now()+day,rested:false};
    keys.set(card.id,card);
    sim.spent=(sim.spent||0)+nightly.price;
    sale(r.place,nightly.price,tender);
    save(r.name);
    notice(label(card)+' · '+formatMoney(nightly.price)+' paid. Your key is good for 24 hours.');
    return true;
  }
  function upstairs(){
    const lobby=sim.doorway,card=key();
    if(!card||!['desk','lift'].includes(location()))return false;
    const plan=guestPlan(lobby,card.level);
    if(!plan){
      notice('This entrance serves a different wing. Return to the desk where you checked in.');
      return false;
    }
    return ride(lobby,plan,true);
  }
  function downstairs(){
    if(!active||sim.doorway!==active||location()!=='hall')return false;
    return ride(active.lobby,active.plan,false);
  }
  function ride(lobby,plan,up){
    if(plan.level===1)return arrive(lobby,plan,up);
    const car=liftCab(lobby,plan,up);
    if(!sim.changeFloor(car,car.plan.entry)){car.dispose();return false;}
    active?.dispose();
    active=car;
    scene.add(car.group);
    transition(up?'up':'down',plan);
    return true;
  }
  function arrive(lobby,plan,up){
    const view=up?buildGuestRoom(plan,favoriteGift(sim)):lobby;
    const at=up?plan.entry:liftLanding(lobby);
    if(!sim.changeFloor(view,at)){if(up)view.dispose();return false;}
    active?.dispose();
    active=null;
    if(up){view.lobby=lobby;active=view;scene.add(view.group);}
    transition(up?'enter':'return',view.plan);
    notice(up?plan.name:lobby.plan.name+' · Lobby');
    return true;
  }
  function travel(dt,skip=false){
    const arrived=active.step(dt,skip);
    sim.player.y=sim.room.floor=active.floor;
    if(arrived&&free())arrive(active.lobby,active.destination,active.up);
  }

  function sleep(){
    const card=key();
    if(!card||card.rested||location()!=='bed')return false;
    card.rested=true;
    const minutes=Math.min(480,card.until-now());
    advance(minutes);
    sim.health=100;sim.heat=0;sim.pep=PEP.meal;
    transition('wake',active.plan);
    save();
    notice('Rested · '+(key()?label(card):'Time to check out'));
    return true;
  }

  function choices(title,message,rows,enabled){
    menu().openList(title,rows,row=>{if(enabled())row.act();},{message,cash:sim.cash,available:enabled});
  }
  function reception(){
    const view=sim.doorway,plan=view.plan,card=key();
    const enabled=()=>sim.doorway===view&&location()==='desk'&&key()===card;
    if(card){
      choices(plan.name,label(card),[
        {name:'Take elevator',note:'Floor '+card.level,act:upstairs},
        {name:'Check out',note:'Return room key',act:()=>{
          keys.delete(card.id);save();notice('Checked out · '+plan.name);
        }},
      ],enabled);
      return;
    }
    const tower=hotelTower(view),rows=[];
    const price=menuFor(plan.place).find(i=>i.effect==='room')?.price;
    if(!price)return;
    for(let level=tower.last;level>=tower.first;level--){
      const deck=hotelLevel(tower,level,plan.finish.seed);
      rows.push({name:'Floor '+level+' · Room '+deck.number,note:formatMoney(price),act:()=>checkIn(view,level)});
    }
    choices(plan.name,'One night · 24 game hours · Select a floor to check in',rows,enabled);
  }

  function interact(shop){
    const at=location();
    if(!at)return false;
    if(at==='riding'){travel(0,true);return true;}
    if(at==='hall')return downstairs();
    if(at==='lift')return upstairs();
    if(at==='desk'){reception();return true;}
    if(at==='bed'){
      const card=key();
      const duration=card.until-now()<480?'Rest until checkout':'Sleep for eight hours';
      choices(sim.room.name,'One rest included with your room',[
        {name:duration,note:'Restore health',act:sleep},
      ],()=>location()==='bed'&&key()===card);
      return true;
    }
    if(at==='locked'||shop){notice(hint());return true;}
    return false;
  }

  function hint(){
    const at=location();
    if(!at)return '';
    const card=key();
    if(at==='riding')return 'Floor '+active.level+' · To '+(active.up?active.destination.number:'lobby')+' · E to skip';
    if(at==='hall')return 'E · Return to lobby';
    if(at==='bed')return 'E · Rest · '+label(card);
    if(at==='desk')return card?'E · '+label(card)+' · Check out or go upstairs':'E · Check in · Choose a floor';
    if(at==='lift')return 'E · Take elevator · '+label(card);
    if(at==='room'){
      if(!card)return 'Stay ended · Use the door to return to the lobby';
      return label(card)+(card.rested?' · Rested':' · Rest at the bed');
    }
    return card?label(card)+' · Take the elevator beside reception':'Check in at reception';
  }

  return {restore,record,interact,
    get touch(){return ({riding:'SKIP',desk:key()?'DESK':'CHECK IN',lift:'ELEVATOR',hall:'LOBBY',bed:'REST'})[location()];},
    get hint(){return hint();},
    get active(){return active;},
    update(dt=0){
      // Travel and recovery can also take the player out of the room.
      if(active&&(!sim.room||sim.doorway!==active)){active.dispose();active=null;}
      if(active?.liftCab&&dt>0)travel(dt);
    },
  };
}
