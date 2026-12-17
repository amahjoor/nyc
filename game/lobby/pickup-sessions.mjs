import { createPickupMatch, pickupCourtSize, pickupInput, toCourt, validPickupInput } from '../dist/pickup-match.js';

const idle=[0,0,0,0,0,0,0,0,0];

export function createPickupSessions(courts,send,onJoin=()=>{}) {
  const sessions=new Map();
  function leave(player, notify=true) {
    const session=player.pickup;
    if(!session)return;
    session.match.leave(player.id);
    session.members.delete(player);
    player.pickup=null;
    if(!session.members.size)sessions.delete(session.id);
    if(notify)send(player.ws,{type:'pickup',court:null});
  }
  return {
    leave,
    message(player,message,now) {
      const [,command,value]=message;
      if(command==='join'){
        const source=Number.isInteger(value)?courts[value]:null;
        const court=source && pickupCourtSize(source);
        const point=court && toCourt(court,player.x,player.z);
        if(!point || player.space!=='street' || player.mode!==0 || now-player.lastState>2000 ||
          Math.abs(point.u)>court.length/2+6 || Math.abs(point.v)>court.width/2+6){
          send(player.ws,{type:'pickup',error:'Walk onto the court to join.'});return;
        }
        if(player.pickup?.id===value)return;
        leave(player,false);
        let session=sessions.get(value);
        if(!session){
          session={id:value,match:createPickupMatch(court),members:new Map()};
          sessions.set(value,session);
        }
        const slot=session.match.join(player.id);
        if(slot===null){send(player.ws,{type:'pickup',error:'This game is full.'});return;}
        player.pickup=session;player.pickupAt=now;
        session.members.set(player,slot);
        session.match.start();
        send(player.ws,{type:'pickup',court:value,slot,state:session.match.snapshot()});
        onJoin(player,court.sport);
        return;
      }
      if(command==='leave'){leave(player);return;}
      const session=player.pickup;
      if(!session)return;
      if(command==='restart'){session.match.start();return;}
      if(command==='input' && validPickupInput(value)){
        player.pickupAt=now;
        session.match.input(session.members.get(player),pickupInput(value,session.match.court.sport));
      }
    },
    advance(seconds,now) {
      for(const session of sessions.values()){
        for(const [player,slot] of session.members){
          if(now-player.pickupAt>8000){leave(player);continue;}
          if(now-player.pickupAt>360)session.match.input(slot,pickupInput(idle));
        }
        session.match.advance(seconds);
      }
    },
    broadcast(players=[],now=Date.now()) {
      const games=[];
      for(const session of sessions.values()){
        const state=session.match.snapshot();
        if(session.match.court.sport==='basketball')games.push({court:session.id,location:session.match.court,state});
        for(const [player,slot] of session.members)if(player.ws.readyState===1 && player.ws.bufferedAmount<65536)
          send(player.ws,{type:'pickup',court:session.id,slot,state});
      }
      // A passer-by watches one nearby game without taking a seat, starting
      // the clock or gaining controls. Keep spectators out of the input path.
      if(!games.length)return;
      for(const p of players){
        if(!p.modern || !p.seen || p.pickup || p.sliceRoom || p.space!=='street' ||
          now-p.lastState>2000 || p.ws.readyState!==1 || p.ws.bufferedAmount>=65536)continue;
        let nearest=null,range=45*45;
        for(const game of games){
          const d=(p.x-game.location.x)**2+(p.z-game.location.z)**2;
          if(d<range){nearest=game;range=d;}
        }
        if(nearest)send(p.ws,{type:'pickup',watch:true,court:nearest.court,state:nearest.state});
      }
    }
  };
}
