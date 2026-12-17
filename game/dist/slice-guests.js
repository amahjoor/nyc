import {roomLocal,roomPoint} from './room.js';
import {floorAt,followRoute,roomPose,shopAisle,turnInPlace,walkingPose} from './room-walk.js';
import {shopStairRoute} from './shop-entrance.js';
import {walkTowards} from './pedestrian-motion.js';

const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const facing=(from,to)=>Math.atan2(to.x-from.x,to.z-from.z);
const ready=new Set(['oven','baked','onPass','boxed','carrying']);

// A ticket owns the order, not the customer. Keep the same actor through
// the exchange and walk them out even when it was the last pie of a shift.
export function sliceGuests({sim,ground,blocked,joinStreet}){
  const waiting=new Map(),departures=[];
  let release=null;
  function stand(view,site,point,ticket){
    const {floor:y,sx:x,sz:z}=point;
    const queue=[...waiting.values(),...departures].map(g=>g.actor);
    const free=p=>queue.every(other=>distance(p,other)>.72);
    if(view){
      const room=view.plan,till=room.register;
      const others=[...(view.actors||[]),...(view.visitors||[])];
      const target=roomLocal(room,site.register.sx,site.register.sz);
      // Leave the card reader and the through aisle free. Wait beside the
      // collection end of the counter on a tile reachable from the door.
      let best=Infinity,spot;
      for(const {a,b} of shopAisle(view).nodes){
        const front=(till.a-a)*till.da+(till.b-b)*till.db;
        const gap=Math.hypot(a-target.a,b-target.b);
        if(front<.54 || gap<.83 || gap>1.83 || b<.65)continue;
        const score=Math.abs(front-.91)+.73*Math.abs(gap-1.04);
        if(score>=best)continue;
        const [sx,sz]=roomPoint(room,a,b),p={x:sx,z:sz,y};
        if(!free(p) || distance(p,sim.player)<.69 ||
          others.some(other=>distance(p,other)<.65))continue;
        best=score;spot=p;
      }
      if(spot)return spot;
    }else{
      const dir=ticket.id%3===1?-1:1;
      for(const delta of [dir,-dir,0]){
        const p={x:x+delta*Math.cos(point.angle||0),z:z-delta*Math.sin(point.angle||0),y};
        if(!free(p)||blocked(p.x,p.z))continue;
        const floor=ground(p.x,p.z);
        if(Math.abs(floor-y)<.43)return {...p,y:floor};
      }
    }
    return {x,y,z};
  }
  function queue(site,ticket){
    const point=ticket.drop===null?site.guest:site.drops[ticket.drop];
    if(!point || !Number.isFinite(sim.player.x) || Math.hypot(point.sx-sim.player.x,point.sz-sim.player.z)>58)return;
    let view=null;
    if(ticket.drop===null){
      if(sim.room?.place.id!==site.id)return;
      view=sim.doorway?.plan?.place.id===site.id?sim.doorway:{plan:sim.room,floor:point.floor};
    }else if(sim.room)return;
    const existing=waiting.get(ticket.id);
    if(existing)return existing;
    const actor={...stand(view,site,point,ticket),id:ticket.id,name:ticket.customer,phase:ticket.id,time:0,clip:'idle'};
    actor.heading=view?facing(actor,site.register):point.angle||0;
    const guest={actor,view,point};
    waiting.set(ticket.id,guest);
    return guest;
  }
  function collect(site,ticket,local){
    const guest=waiting.get(ticket.id)||queue(site,ticket);
    if(!guest)return;
    waiting.delete(ticket.id);
    const {actor}=guest;
    guest.elapsed=0;
    guest.local=local;
    // The two rigs overlap their grips for a moment. Switch ownership of
    // the one rendered box only once both pairs of hands are supporting it.
    actor.acceptBox={reach:1,grip:0,receive:true};
    if(local){
      sim.player.angle=facing(sim.player,actor);
      release=guest.offer={reach:0,grip:1,show:true};
      const p=sim.player;
      // Hands on different-height people meet at one world-space point.
      // For a long counter pass the centre of the box travels over the wood.
      const handover={x:p.x,y:Math.max(p.y,actor.y)+1.12,z:p.z,angle:p.angle};
      guest.from={x:p.x,z:p.z,length:distance(p,actor)};
      release.target=actor.acceptBox.target=handover;
    }
    departures.push(guest);
    return actor;
  }
  function exitShop(g,dt){
    const {actor,view}=g,room=view.plan;
    const at=floorAt(view,actor);
    if(!g.route){
      const path=shopAisle(view).route(at,{a:0,b:.5});
      if(!path)return;
      g.route={phase:'leaving',path,at:0};
    }
    const {x,z}=actor;
    const arrived=followRoute(view,actor,g.route,dt);
    walkingPose(actor,Math.hypot(actor.x-x,actor.z-z),dt);
    if(!arrived)return;
    if(g.route.phase==='leaving'){
      const stairs=view.entry?.stairs;
      const end=stairs?roomLocal(room,...stairs.point(stairs.toe+.54,0)):{a:(room.skew||0)*1.63,b:-1.63};
      const path=shopStairRoute(room,stairs,end)?.reverse()||[];
      g.route={phase:'back to sidewalk',at:0,path:[...path,end]};
    }else{
      g.point={angle:Math.atan2(room.nx,room.nz)};
      g.route=g.view=null;
    }
  }
  function walkOn(g,dt){
    const {actor}=g;
    g.side??=(g.point.angle||0)+(actor.id%3===1?-1:1)*Math.PI/2;
    if(!turnInPlace(actor,g.side,dt)){roomPose(actor,'idle',dt);return false;}
    // Hand the walker to the same sidewalk network as everyone else.
    // Outside its coverage (or on a guest client), keep walking locally.
    if(actor.look && !(g.retry>0)){
      actor.shoppedUntil=(sim.elapsed||0)+90;
      if(joinStreet?.(actor))return true;
      g.retry=1.6;
    }
    g.retry=(g.retry||0)-dt;
    const others=sim.nearbyPeople?.(actor,2)||[];
    if(sim.player.mode==='walk' && !others.includes(sim.player))others.push(sim.player);
    const allowed=(x,z)=>!blocked(x,z) && Math.abs(ground(x,z)-actor.y)<.33;
    const d=walkTowards(actor,actor.x+Math.sin(g.side)*2,actor.z+Math.cos(g.side)*2,
      dt*1.23,others,allowed,others,dt);
    if(d>0)actor.y=ground(actor.x,actor.z);
    walkingPose(actor,d,dt);
    g.stuck=d<.001?(g.stuck||0)+dt:0;
    if(g.stuck>1){g.stuck=0;g.side+=Math.PI;}
    return false;
  }
  function step(dt){
    if(dt<=0)return;
    for(let i=departures.length-1;i>=0;i--){
      const g=departures[i],{actor}=g;
      if(distance(actor,sim.player)>66 || actor.gone || actor.dead || actor.wounded){
        if(g.offer===release)release=null;
        if(actor.gone || distance(actor,sim.player)>66)departures.splice(i,1);
        continue;
      }
      g.elapsed+=dt;
      if(g.elapsed<.84){
        if(g.local)turnInPlace(actor,facing(actor,sim.player),dt);
        roomPose(actor,'idle',dt);
      }
      const t=g.elapsed;
      if(g.offer){
        const {from,offer}=g,over=Math.min(.5,.54/Math.max(.01,from.length));
        const share=over+(1-2*over)*Math.max(0,Math.min(1,(t-.16)/.28));
        offer.target.x=from.x+(actor.x-from.x)*share;
        offer.target.z=from.z+(actor.z-from.z)*share;
        g.offer.reach=Math.min(1,t/.245);
        g.offer.grip=Math.min(1,Math.max(0,(.55-t)/.22));
        g.offer.show=t<.28;
        if(t>=.55 && g.offer===release)release=null;
      }
      if(t>=.28)actor.carry='pizzaBox';
      if(actor.acceptBox){
        actor.acceptBox.grip=Math.min(1,t/.25);
        actor.acceptBox.reach=Math.min(1,Math.max(0,(.76-t)/.42));
        if(t>=.76)actor.acceptBox=null;
      }
      if(g.elapsed<.84)continue;
      if(g.view)exitShop(g,dt);
      else if(walkOn(g,dt))departures.splice(i,1);
    }
    for(const {actor} of waiting.values()){
      if(!actor.wounded && distance(actor,sim.player)<2.38)turnInPlace(actor,facing(actor,sim.player),dt);
      roomPose(actor,'idle',dt);
    }
  }
  function customer(state){
    if(!state)return null;
    for(const t of state.tickets){
      if(!waiting.has(t.id) && !ready.has(t.stage))continue;
      const guest=queue(state.venue,t);
      if(guest)return guest.actor;
    }
    return null;
  }
  function actors(state){
    const list=[];
    if(state)for(const t of state.tickets){
      if(!waiting.has(t.id) && !ready.has(t.stage))continue;
      const guest=queue(state.venue,t);
      if(guest)list.push(guest.actor);
    }
    for(const g of departures)list.push(g.actor);
    return list;
  }
  return {collect,step,customer,actors,get release(){return release;},clear:()=>waiting.clear()};
}
