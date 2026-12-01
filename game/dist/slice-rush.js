// Shared order rules. The city's player and room own all movement and fixture positions.
import { withinCheckoutReach } from './checkout-model.js';
import { roomLocal } from './room.js';

export const BAKE=11, TURN=5, OVERDONE=19, BURNT=29;
export const ONLINE_RATE=8;
const menu=['Cheese','Pepperoni','Margherita'];
const customers=['Alex','Frankie','Jo','Rosa','Dev','Sam','Mina','Luis'];
const boardStages=['dough','sauced','cheesed','prepared'];
const counterActions={
  waiting:['stretch','Stretch fresh dough'], dough:['sauce','Spread tomato sauce'],
  sauced:['cheese','Scatter mozzarella'], prepared:['lift','Lift the raw pie'],
};
export const ovenName=deck=>deck===0?'Lower deck':'Upper deck';
export function openService(venue,seed=0){
  const tickets=Array.from({length:4},(_,i)=>({
    id:i+1,recipe:menu[(seed+i)%menu.length],customer:customers[(seed+i*3)%customers.length],
    drop:i%2 && venue.drops.length?(Math.floor(i/2)+seed)%venue.drops.length:null,
    stage:'waiting',holder:null,deck:null,loaded:0,turned:false,quality:'',crew:[],
  }));
  return {version:2,venue,tickets,cooks:[],time:0,served:0,earned:0,wages:{},streak:0,revision:0};
}
export function clockIn(s,id){
  if(!s.cooks.includes(id)){s.cooks.push(id);s.revision++;}
}
export function clockOut(s,id){
  s.cooks=s.cooks.filter(cook=>cook!==id);
  for(const t of s.tickets){
    if(t.holder===id){
      const benchBusy=s.tickets.some(other=>other!==t && boardStages.includes(other.stage));
      t.stage={raw:benchBusy?'rawOnPass':'prepared',baked:'onPass',carrying:'boxed'}[t.stage]||t.stage;
      t.holder=null;
    }
    t.crew=t.crew.filter(cook=>cook!==id);
  }
  s.revision++;
}
export const bakingAge=(s,t)=>s.time-t.loaded;
export const liveTickets=s=>s.tickets.filter(t=>t.stage!=='served').slice(0,2);
export function advanceService(s,dt){
  s.time+=Math.max(0,dt);
  let bell=false;
  for(const t of s.tickets){
    if(t.stage!=='oven')continue;
    if(!t.rang && bakingAge(s,t)>=BAKE){t.rang=true;bell=true;s.revision++;}
    if(bakingAge(s,t)>=BURNT){t.stage='burnt';s.streak=0;s.revision++;}
  }
  return bell;
}
export function kitchenActions(s,id){
  if(!s?.cooks.includes(id))return [];
  const live=liveTickets(s),carrying=live.find(t=>t.holder===id),actions=[];
  const add=(t,op,point,label)=>actions.push({ticket:t.id,op,point,label});
  const occupied=s.tickets.filter(t=>t.stage==='oven'||t.stage==='burnt');
  if(carrying){
    const t=carrying;
    if(t.stage==='raw' && occupied.length<2)add(t,'load','oven','Slide pie into '+ovenName(occupied.some(p=>p.deck===0)?1:0).toLowerCase());
    if(t.stage==='baked')add(t,'box','pass','Cut and box the '+t.recipe.toLowerCase()+' pie');
    if(t.stage==='carrying')add(t,'serve',t.drop===null?'register':'drop'+t.drop,'Hand the box to '+t.customer);
    return actions;
  }
  for(const t of live){
    if(t.stage==='oven' && bakingAge(s,t)>=BAKE)add(t,'unload','oven','Pull '+t.recipe.toLowerCase()+' from '+ovenName(t.deck).toLowerCase());
    if(t.stage==='burnt')add(t,'clear','oven','Clear the burnt pie and refire #'+t.id);
  }
  for(const t of live)if(t.stage==='oven' && !t.turned && bakingAge(s,t)>=TURN && bakingAge(s,t)<BAKE)
    add(t,'turn','oven','Turn #'+t.id+' for an even bake');
  for(const t of live){
    if(t.stage==='rawOnPass')add(t,'lift','pass','Lift #'+t.id+' from the counter');
    if(t.stage==='onPass')add(t,'box','pass','Cut and box #'+t.id);
    if(t.stage==='boxed')add(t,'take','pass','Pick up '+t.customer+'’s box');
  }
  const t=live.find(t=>boardStages.includes(t.stage))||live.find(t=>t.stage==='waiting');
  if(t?.stage==='cheesed')add(t,'top','board',t.recipe==='Pepperoni'?'Lay on pepperoni':t.recipe==='Margherita'?'Add fresh basil':'Finish with grated parmesan');
  else if(t && counterActions[t.stage])add(t,counterActions[t.stage][0],'board',counterActions[t.stage][1]);
  return actions;
}
export function stationFor(venue,key){
  return key?.startsWith('drop')?venue.drops[Number(key.slice(4))]:venue[key];
}
export function inReach(venue,key,person){
  const point=stationFor(venue,key);
  if(!point || !person || person.mode!==0 || point.space!==person.space || !(Math.abs(point.floor-person.y)<2.2))return false;
  if(Math.hypot(person.x-point.sx,person.z-point.sz)<=point.reach)return true;
  if(key!=='register')return false;
  const room=venue.layout;
  return room?withinCheckoutReach(roomLocal(room,point.x,point.z),roomLocal(room,person.x,person.z)):
    Math.hypot(person.x-point.x,person.z-point.z)<=1.65;
}
export function workTicket(s,id,op,ticket,person){
  const action=kitchenActions(s,id).find(a=>a.ticket===ticket && a.op===op);
  if(!action || !inReach(s.venue,action.point,person))return null;
  const t=s.tickets.find(t=>t.id===ticket);
  if(!t.crew.includes(id))t.crew.push(id);
  let pay=0,crew,message;
  switch(op){
    case 'stretch':t.stage='dough';break;
    case 'sauce':t.stage='sauced';break;
    case 'cheese':t.stage='cheesed';break;
    case 'top':t.stage='prepared';break;
    case 'lift':t.stage='raw';t.holder=id;break;
    case 'load':
      t.deck=s.tickets.some(p=>(p.stage==='oven'||p.stage==='burnt') && p.deck===0)?1:0;
      t.stage='oven';t.loaded=s.time;t.rang=false;t.turned=false;t.holder=null;break;
    case 'turn':t.turned=true;break;
    case 'unload':
      t.quality=bakingAge(s,t)>OVERDONE?'well done':t.turned?'golden':'classic';
      t.stage='baked';t.deck=null;t.holder=id;break;
    case 'clear':t.stage='waiting';t.deck=null;t.crew=[];break;
    case 'box':t.stage='boxed';t.holder=null;break;
    case 'take':t.stage='carrying';t.holder=id;break;
    case 'serve': {
      s.streak=t===liveTickets(s)[0]?s.streak+1:0;
      pay=(t.drop===null?32:54)+(t.quality==='golden'?12:t.quality==='classic'?5:0)+Math.min(3,s.streak)*3;
      t.stage='served';t.holder=null;s.served++;s.earned+=pay;
      crew=t.crew.filter(cook=>s.cooks.includes(cook));
      for(const cook of crew)s.wages[cook]=(s.wages[cook]||0)+pay;
      message=t.customer+' picked up #'+t.id+' · '+t.quality+' crust';break;
    }
  }
  s.revision++;
  return {pay,crew,message};
}
export function pieModel(t){
  if(t.stage==='dough')return 'pizzaDough';
  if(t.stage==='sauced')return 'pizzaSauce';
  if(t.stage==='cheesed')return 'pizzaCheese';
  if(['boxed','carrying'].includes(t.stage))return 'pizzaBox';
  if(t.stage==='burnt')return 'pizzaBurnt';
  if(['prepared','raw','rawOnPass','oven','baked','onPass'].includes(t.stage)){
    const cooked=t.stage==='baked'||t.stage==='onPass'||t.stage==='oven' && t.rang;
    return 'pizza'+(cooked?'Baked':'')+({Cheese:'Cheese',Margherita:'Basil',Pepperoni:'Pepperoni'}[t.recipe]);
  }
  return null;
}
