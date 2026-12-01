import {randomInt} from 'node:crypto';
import {openService,clockIn,clockOut,advanceService,inReach,workTicket,ONLINE_RATE} from '../dist/slice-rush.js';
import {licensedKitchen} from './pizza-places.mjs';

export function createSliceSessions({send,accounts,players}){
  const kitchens=new Map(),credits=new Map();
  let serial=0,retryAt=0;
  function push(room,p){
    if(p.ws.readyState!==1)return;
    if(p.ws.bufferedAmount>65536){room.pending.add(p);return;}
    send(p.ws,{type:'pizzaShift',state:room.state,me:p.id,receipt:room.receipts.get(p)});
    room.pending.delete(p);room.receipts.delete(p);
    if(room.state.served===room.state.tickets.length){
      p.sliceRoom=null;room.members.delete(p);
      if(!room.members.size)kitchens.delete(room.state.venue.id);
    }
  }
  function sync(room){for(const p of room.members)push(room,p);}
  function leave(p,notify=true){
    const room=p.sliceRoom;if(!room)return;
    clockOut(room.state,p.id);room.members.delete(p);room.pending.delete(p);room.receipts.delete(p);p.sliceRoom=null;
    if(notify)send(p.ws,{type:'pizzaShift',state:null});
    if(!room.members.size)kitchens.delete(room.state.venue.id);else sync(room);
  }
  const error=(p,message)=>send(p.ws,{type:'pizzaShift',error:message});
  function message(p,[,op,arg,revision,command,ticket],now=Date.now()){
    let room=p.sliceRoom;
    if(op==='leave'){leave(p);return;}
    if(op==='clock'){
      if(room){push(room,p);return;}
      if(!p.seen || p.mode!==0 || !arg || p.space!=='room/'+arg.id || p.pickup || p.heat>0)
        return error(p,'Walk to the register inside the pizzeria to clock in.');
      if(now-(p.clockAttempt??-Infinity)<550)return error(p,'Clock-in is already being checked.');
      p.clockAttempt=now;room=kitchens.get(arg.id);
      const venue=room?.state.venue||licensedKitchen(arg);
      if(!venue || !inReach(venue,'register',p))return error(p,'Clock in beside the pizzeria register.');
      if(room?.members.size>=4)return error(p,'All four cooks are on shift.');
      if(!room){
        const state=openService(venue,randomInt(144));state.run=++serial;
        room={state,members:new Set(),pending:new Set(),receipts:new Map(),lastClock:0};kitchens.set(venue.id,room);
      }
      room.members.add(p);p.sliceRoom=room;clockIn(room.state,p.id);sync(room);return;
    }
    if(!room || op!=='act')return;
    const s=room.state,t=s.tickets.find(t=>t.id===ticket);
    if(arg!==s.run || !Number.isSafeInteger(revision) || revision>s.revision || revision<(t?.changed||0) ||
      p.heat>0 || now-(p.kitchenAction??-Infinity)<240){push(room,p);return;}
    const outcome=workTicket(s,p.id,command,ticket,p);
    if(!outcome){push(room,p);return;}
    t.changed=s.revision;p.kitchenAction=now;
    if(outcome.pay){
      for(const member of room.members)if(outcome.crew.includes(member.id)){
        const amount=outcome.pay*ONLINE_RATE;
        if(member.account)credits.set(member.account,(credits.get(member.account)||0)+amount);
        room.receipts.set(member,outcome.message+' · +$'+amount);
      }
      settle(now);
    }
    sync(room);
  }
  function settle(now){
    if(!credits.size || !accounts || now<retryAt)return;
    let balances;
    try{balances=accounts.rewardCrew(credits);}catch(err){
      retryAt=now+2000;console.error('Kitchen payroll will retry',err.message);return;
    }
    credits.clear();
    for(const p of players.values())if(balances.has(p.account) && p.ws.readyState===1)
      send(p.ws,{type:'pizzaPay',balance:balances.get(p.account)});
  }
  function advance(seconds,now){
    for(const room of kitchens.values()){
      const s=room.state,previous=s.revision;
      advanceService(s,Math.min(2,Math.max(0,seconds)));
      if(previous!==s.revision || s.time-room.lastClock>=1 && s.tickets.some(t=>t.stage==='oven')){
        room.lastClock=s.time;sync(room);
      }else for(const p of room.pending)push(room,p);
    }
    settle(now);
  }
  return {message,leave,advance,settle};
}
