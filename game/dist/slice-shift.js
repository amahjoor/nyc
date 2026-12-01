import { BAKE, OVERDONE, BURNT, ONLINE_RATE, openService, clockIn, advanceService, kitchenActions, workTicket, pieModel, liveTickets, stationFor, inReach, ovenName, bakingAge } from './slice-rush.js';
import { pizzaVenue, deliveryStops, kitchenCameraPose } from './slice-venue.js';
import { kitchenDisplay, kitchenHands, pizzaModels } from './slice-props.js';
import { withinCheckoutReach } from './checkout-model.js';
import { roomLocal } from './room.js';
import { registerAction } from './register.js';

const labels={board:'Dough bench',oven:'Deck oven',pass:'Boxing counter',register:'Front register'};
const tools={stretch:null,sauce:'prepLadle',cheese:'prepGrater',top:null,lift:null,load:'prepPeel',turn:'prepPeel',unload:'prepPeel',clear:'prepPeel',box:'prepKnife'};
const touch={stretch:'STRETCH',sauce:'SAUCE',cheese:'CHEESE',top:'TOP',lift:'LIFT',load:'BAKE',turn:'TURN',unload:'PULL',clear:'CLEAR',box:'BOX',take:'PICK UP',serve:'SERVE'};
const localId=0;
const cost=(p,q)=>Math.hypot(p.x-q.sx,p.z-q.sz);
export function createPizzaShift({sim,scene,layer,fronts,ground,blocked,nameOf,clockInIssue,faceStation,network,announce,sound,save,paid}){
  let state=null,routeStop=null,me=localId,online=false,awaiting=false,cachedRoom=null,cachedVenue=null,record=null,suspended=null;
  let gesture=null,visual=null,hands=null,fallbackModels=null,fallbackPie=null,simClock=0,occasion=0,clockPending=0;
  const customers=new Map();
  const notify=text=>announce(text);
  const player=()=>({x:sim.player.x,y:sim.player.y,z:sim.player.z,mode:sim.player.mode==='walk'?0:1,space:sim.room?'room/'+sim.room.place.id:'street'});
  const onFoot=()=>sim.player.mode==='walk' && !sim.seat && !sim.ending;
  function interruption(){
    if(sim.doorway?.closed)return 'The pizzeria is temporarily closed.';
    if(sim.player.armed)return 'Put your weapon away to work in the kitchen.';
    if(sim.heat>0)return 'Lose your wanted level to work in the kitchen.';
    if(sim.doorway?.handoff)return 'Wait for the clerk to return to the counter.';
    if(sim.shopping?.order)return 'Collect or cancel your food order at the counter first.';
    if(sim.shopping?.payment)return 'Wait for your payment to finish.';
    if(sim.player.move || sim.player.reaction)return 'Finish your current action first.';
    return '';
  }
  const free=()=>onFoot() && !sim.doorway?.take && !interruption();
  function workplace(){
    if(sim.room!==cachedRoom){
      cachedRoom=sim.room;
      cachedVenue=cachedRoom?.place.kind==='pizza'?pizzaVenue(cachedRoom,cachedRoom.floor):null;
    }
    return cachedVenue;
  }
  function checkpoint(){
    record=online||!state?null:JSON.parse(JSON.stringify(state));
  }
  function end(){
    customers.clear();
    state=null;gesture=null;me=localId;awaiting=false;online=false;record=null;
    visual?.update(null);
  }
  function leave(){
    if(online)network()?.sendSlice('leave');
    const worked=state?.served||0;
    end();save();notify('Clocked out · '+worked+' orders served');
  }
  function start(){
    if(registerPrompt()?.op!=='clock')return false;
    const venue=workplace();
    const kitchen={...venue,drops:deliveryStops(sim.room,fronts(),ground,blocked,nameOf)};
    const net=network();
    if(net?.joined){
      if(!net.supportsSliceRush){notify('This lobby needs the in-shop Slice Rush update.');return true;}
      online=true;awaiting=true;clockPending=simClock;
      if(!net.sendSlice('clock',kitchen)){end();notify('The lobby connection closed.');}
      return true;
    }
    state=openService(kitchen,Math.floor(Math.random()*144));clockIn(state,localId);
    checkpoint();save();notify('Clocked in at '+venue.name+' · First ticket on the dough bench');return true;
  }
  const held=()=>state?.tickets.find(t=>t.holder===me);
  function guidance(){
    if(!state)return 'Walk up to the register to clock in for Slice Rush.';
    if(sim.room && sim.room.place.id!==state.venue.id)return 'Your shift is at '+state.venue.name+'.';
    const a=next();
    return a?a.label+' · '+(labels[a.point]||stationFor(state.venue,a.point).name):'Check the deck oven for your next pie.';
  }
  function registerPrompt(){
    const room=sim.room;
    if(room?.place.kind!=='pizza' || !room.register || !onFoot() || sim.doorway?.take)return null;
    if(sim.doorway?.handoff?.phase==='offered' && registerAction(sim)==='collect')return null;
    const site=workplace(),p=player();
    const atTill=site?inReach(site,'register',p):withinCheckoutReach(room.register,roomLocal(room,p.x,p.z));
    if(!atTill)return null;
    const issue=interruption() || (!site && 'Find a staffed pizzeria in Work to start Slice Rush.') || (!state && clockInIssue());
    if(issue)return {op:'blocked',label:issue,touch:'SHIFT'};
    if(awaiting)return {op:'pending',label:state?'Updating your ticket…':'Clocking in…',touch:'WAIT'};
    if(state)return {op:'status',label:'Check Slice Rush ticket',touch:'TICKET'};
    return {op:'clock',label:'Clock in · Slice Rush',touch:'CLOCK IN',spot:site.register};
  }
  function nearbyWork(){
    if(!state || !free())return null;
    const p=player();
    const near=kitchenActions(state,me).map((a,i)=>({...a,i,spot:stationFor(state.venue,a.point)}))
      .filter(a=>inReach(state.venue,a.point,p));
    // At compact counters use distance to distinguish stations. At the same fixture, pull a ready pie first.
    near.sort((a,b)=>a.point===b.point?a.i-b.i:cost(p,a.spot)-cost(p,b.spot)||a.i-b.i);
    const a=near[0];
    return a?{...a,touch:touch[a.op]}:null;
  }
  function prompt(){return nearbyWork()||registerPrompt();}
  function interact(){
    const a=prompt();
    if(!a)return false;
    if(a.op==='clock'){start();return true;}
    if(a.op==='status'){notify(guidance());return true;}
    if(a.op==='blocked' || a.op==='pending'){notify(a.label);return true;}
    if(gesture && gesture.until>simClock || awaiting)return true;
    if(online){
      if(!network()?.sendSlice('act',state.run,state.revision,a.op,a.ticket)){notify('The lobby connection closed.');return true;}
      awaiting=true;clockPending=simClock;
    }else{
      const outcome=workTicket(state,me,a.op,a.ticket,player());
      if(!outcome)return true;
      if(outcome.pay){
        paid(outcome.pay);sound('cash');
        const finished=state.served===state.tickets.length;
        notify(finished?'Shift complete · '+state.served+' orders · $'+state.earned:outcome.message+' · +$'+outcome.pay);
        if(finished)end();
      }
      checkpoint();save(outcome.pay?'Slice Rush':undefined);
    }
    const duration=(a.op==='stretch'||a.op==='box') ? .72 : .46;
    gesture={op:a.op,spot:a.spot,until:simClock+duration,duration,tool:tools[a.op]};
    sim.player.angle=Math.atan2(a.spot.x-sim.player.x,a.spot.z-sim.player.z);
    if(sim.room)faceStation?.(sim.player.angle);
    return true;
  }
  function receive(m){
    if(m.error){awaiting=false;if(!state)end();notify(m.error);return;}
    if(!m.state){
      if(online){end();if(m.disconnected)notify('Left the online kitchen.');}
      if(m.disconnected && suspended){
        state=suspended;suspended=null;me=localId;online=false;checkpoint();save();
        notify('Resumed your solo shift at '+state.venue.name);
      }
      return;
    }
    if(m.state.version!==2)return;
    const newShift=!online || !state || state.run!==m.state.run;
    const rang=!newShift && m.state.tickets.some((t,i)=>t.stage==='oven' && t.rang && !state.tickets[i].rang);
    online=true;awaiting=false;me=m.me;state=m.state;record=null;
    if(newShift){customers.clear();notify('Clocked in at '+state.venue.name+' · '+state.cooks.length+' on shift');}
    if(rang && player().space===state.venue.oven.space)sound('ovenBell');
    if(m.receipt){sound('cash');notify(m.receipt);}
    if(state.served===state.tickets.length){notify('Shift complete · '+state.served+' orders · $'+(state.wages?.[me]||0)*ONLINE_RATE+' earned');end();}
  }
  function next(){
    const actions=kitchenActions(state,me);
    return actions[0]||null;
  }
  function target(){
    if(!state)return null;
    const a=next(),spot=a?stationFor(state.venue,a.point):state.venue.oven;
    if(spot.space!=='street' && player().space==='street'){
      const {x,z}=state.venue.door,floor=state.venue.register.floor;
      return {x,z,y:floor+1.4,sx:x,sz:z,space:'street'};
    }
    return spot;
  }
  function route(){
    if(!state){routeStop=null;return null;}
    const t=held(),v=state.venue;
    const spot=t?.stage==='carrying' && t.drop!==null?v.drops[t.drop]:player().space!==v.oven.space?v.door:null;
    if(!spot){routeStop=null;return null;}
    const name=spot.name||v.name;
    if(routeStop?.x!==spot.x || routeStop.z!==spot.z || routeStop.name!==name)routeStop={x:spot.x,z:spot.z,name};
    return routeStop;
  }
  function hud(){
    if(!state)return null;
    const live=liveTickets(state),near=nearbyWork(),a=near||next(),t=live.find(t=>t.id===a?.ticket)||live[0];
    if(!t)return null;
    const site=state.venue, p=player(), outside=p.space!==site.oven.space;
    const spot=target();
    const bake=live.filter(t=>t.stage==='oven').map(t=>{
      const age=bakingAge(state,t);
      return ovenName(t.deck)+' #'+t.id+' · '+(age<BAKE?Math.ceil(BAKE-age)+'s':age<OVERDONE?'PULL NOW':Math.ceil(BURNT-age)+'s to burn');
    });
    let instruction=a?.label||'Watch the deck oven',station=a?labels[a.point]:'Deck oven';
    if(a?.point.startsWith('drop'))station=stationFor(site,a.point).name;
    else if(outside){instruction='Return to '+site.name;station='Pizzeria';}
    if(!outside && a?.point.startsWith('drop'))instruction='Carry the box out the front door';
    const who=t.drop===null?'Counter pickup':site.drops[t.drop].name;
    const other=live.find(q=>q!==t);
    return {route:route(),kicker:'SLICE RUSH · '+site.name,title:'#'+t.id+' '+t.recipe+' · '+t.customer,
      description:(near?'E · '+near.label:instruction)+' · '+(station||who)+(other?'  /  #'+other.id+' '+other.recipe:''),
      distance:bake.length?bake.join(' / '):Math.round(Math.hypot(p.x-spot.x,p.z-spot.z))+' m · '+who,
      timer:state.served+'/'+state.tickets.length+' SERVED · $'+(state.wages?.[me]||0)*(online?ONLINE_RATE:1),number:String(t.id).padStart(2,'0')};
  }
  function tick(dt){
    simClock+=dt;
    if(gesture && simClock>=gesture.until)gesture=null;
    if(awaiting && simClock-clockPending>3){awaiting=false;if(!state)online=false;}
    if(!state)return;
    if(sim.ending){leave();return;}
    if(!online){
      const before=state.revision;
      if(advanceService(state,dt)&&player().space===state.venue.oven.space)sound('ovenBell');
      if(before!==state.revision || state.time-occasion>=5 || occasion>state.time){occasion=state.time;checkpoint();}
    }
    const models=[];
    for(const t of liveTickets(state)){
      if(t.holder!==null)continue;
      const key=pieModel(t);if(!key)continue;
      const oven=['oven','burnt'].includes(t.stage),pass=['boxed','onPass','rawOnPass'].includes(t.stage);
      const shelf=pass?models.filter(m=>m.point===state.venue.pass).length:0;
      models.push({id:t.id,key,point:oven?state.venue.oven:pass?state.venue.pass:state.venue.board,
        height:oven?(t.deck===1 ? .48 : 0):shelf*.075});
    }
    visual??=kitchenDisplay(scene,layer);
    visual.update(state,player().space,target(),models,simClock);
  }
  function customer(){
    if(!state)return null;
    const p=player();
    for(const t of liveTickets(state)){
      if(!['boxed','carrying','onPass','baked'].includes(t.stage))continue;
      const point=t.drop===null?state.venue.guest:state.venue.drops[t.drop];
      if(!point || point.space!==p.space || Math.hypot(point.sx-p.x,point.sz-p.z)>58)continue;
      const angle=t.drop===null?Math.atan2(state.venue.register.x-point.sx,state.venue.register.z-point.sz):point.angle;
      if(!customers.has(t.id))customers.set(t.id,{id:t.id,name:t.customer});
      return Object.assign(customers.get(t.id),{x:point.sx,y:point.floor,z:point.sz,heading:angle});
    }
    return null;
  }
  return {start,leave,receive,interact,prompt,guidance,tick,hud,customer,target,route,workplace,
    get state(){return state;},get active(){return !!state;},get record(){return suspended||record;},
    get carry(){const t=held();return t?pieModel(t):null;},
    cameraPose(yaw,pitch,manual){
      if(!state || sim.room?.place.id!==state.venue.id || !free())return null;
      const spot=gesture?.spot||nearbyWork()?.spot||target();
      return kitchenCameraPose(sim.room,sim.player,yaw,pitch,spot,manual);
    },
    simpleCarry(avatar,visible){
      const key=visible && this.carry;
      if(!key){if(fallbackPie)fallbackPie.visible=false;return;}
      if(fallbackPie?.userData.key!==key){
        fallbackModels??=pizzaModels();fallbackPie?.removeFromParent();
        fallbackPie=fallbackModels.sample(key);fallbackPie.userData.key=key;
        fallbackPie.traverse(p=>p.layers.enable(layer));avatar.add(fallbackPie);
      }
      fallbackPie.visible=true;fallbackPie.position.set(-.16,1.13,.32);
      if(avatar.userData.arms?.[0])avatar.userData.arms[0].rotation.x=-1.1;
    },
    firstPersonHands(visible,camera){
      const action=visible && this.gesture;
      if(action && !hands)hands=kitchenHands(scene,layer);
      hands?.(action,camera);
      return !!action;
    },
    get gesture(){return gesture && {...gesture,progress:1-(gesture.until-simClock)/gesture.duration};},
    restore(saved){
      if(saved?.version===2 && saved.cooks?.includes(localId) && saved.tickets?.length===4 && saved.served<4 && saved.venue?.oven?.space){
        state=saved;state.wages??={[localId]:state.earned};me=localId;online=false;checkpoint();
      }
    },
    connected(){
      if(state && !online){
        checkpoint();suspended=record;end();save();
        notify('Solo shift saved · Clock in at the register to join the online crew.');
      }
    },
  };
}
