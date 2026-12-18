import {beginHighClimb} from './bus-roof.js';
import {onPlatform} from './street-platforms.js';

function support(sim){
  const p=sim.player;
  if(p.mode!=='walk'||!p.grounded||p.reaction||p.move||p.water||p.standing||sim.ending||
     sim.room||sim.subway||sim.busPassenger||sim.seat||p.inPickup)return;
  const hit=sim.streetObjects.platforms.floor(p.x,p.z,p.y);
  if(hit?.kind==='escape' && Math.abs(hit.elevation-p.y)<.27)return hit;
  const deck=sim.streetObjects.platforms.roofLadder(p);
  if(deck)return {deck,roof:true};
}

function direction(hit,p){
  const {index,flight,deck:d}=hit;
  if(flight)return Math.cos(p.angle-flight.angle)<0?-1:1;
  if(index===d.flights.length)return -1;
  const across=(p.x-d.x)*d.tz-(p.z-d.z)*d.tx;
  const outward=Math.sin(p.angle)*d.tz-Math.cos(p.angle)*d.tx;
  if(index===0)return outward>.53?-1:1;
  return Math.sign(across)===Math.sign(d.flights[index].b)?1:-1;
}

export function escapePrompt(sim){
  const hit=support(sim);
  if(!hit)return;
  if(sim.escapeGuide)return 'Stop following stairs';
  if(hit.roof)return 'Climb down';
  if(direction(hit,sim.player)>0)return 'Follow stairs up';
  return 'Climb down';
}

// Use the regular walking, turning, and foot placement systems. Cross to
// the other lane on a flat return only. A directional input takes over.
function path(hit,dir){
  const {index,flight,deck:d}=hit;
  const points=[];
  const put=(a,b)=>points.push(onPlatform(d,a,b));
  const pad=d.run+(d.a-d.run)*.52;
  const start=index-(dir<0 && !flight?1:0);
  for(let i=start;i>=0 && i<d.flights.length;i+=dir){
    const f=d.flights[i],end=f.sign*dir*pad;
    if(i!==start || !flight)put(-end,f.b);
    put(end,f.b);
  }
  if(dir<0)put(d.ladder,-.335);
  return points;
}

export function toggleEscape(sim){
  if(sim.escapeGuide){sim.escapeGuide=null;return true;}
  const hit=support(sim);
  if(!hit)return false;
  if(hit.roof){
    const d=hit.deck,p=sim.player,{a,h,steps}=d.exit;
    const grip=onPlatform(d,a,d.exit.lip-d.b,h);
    const ground=onPlatform(d,a,-.28,d.landings.at(-1));
    if(sim.isBlocked(ground.x,ground.z,.36,{baseHeight:ground.y})){
      sim._say('Something is blocking the top landing.',2.5);
      return true;
    }
    const to={x:p.x,y:p.y,z:p.z},cost=Math.hypot(grip.x-p.x,grip.z-p.z);
    return beginHighClimb(p,{grip,to,ground,steps,lastRung:d.exit.lastRung,cost,angle:Math.atan2(-d.tz,d.tx)});
  }
  const dir=direction(hit,sim.player);
  sim.escapeGuide={dir,id:hit.deck.id,points:path(hit,dir),time:0};
  return true;
}

function descend(sim,d){
  const p=sim.player,grip=onPlatform(d,d.ladder,d.b+.065);
  for(const distance of [.68,.98,1.24]){
    const ground=onPlatform(d,d.ladder,d.b+distance);
    ground.y=sim.groundHeight(ground.x,ground.z);
    const y=ground.y;
    if(!Number.isFinite(y)||grip.y-y>d.drop+3.1||grip.y-y<1.7)continue;
    if(sim.isBlocked(ground.x,ground.z,.4,{baseHeight:y}) || sim._nearCar(ground.x,ground.z,.4,null,y))continue;
    if((sim.nearbyPeople?.(ground,1)??sim.bystanders).some(a=>!a.gone && !a.dead &&
      Math.abs((a.y??y)-y)<1.65 && Math.hypot(a.x-ground.x,a.z-ground.z)<.79))continue;
    const to={x:p.x,y:p.y,z:p.z};
    return beginHighClimb(p,{grip,to,cost:distance,angle:Math.atan2(-d.tz,d.tx),steps:d.rungs,ground});
  }
  sim._say('The landing below the ladder is blocked.',2.5);
}

export function followEscape(sim,input,jumping,dt){
  const guide=sim.escapeGuide;
  if(!guide)return input;
  const p=sim.player,hit=support(sim);
  if(!hit || guide.id!==hit.deck.id || jumping || p.swing>0 || Number.isFinite(input.aimYaw) ||
      Math.hypot(input.moveX,input.moveZ)>.15 || (guide.time+=dt)>15){
    sim.escapeGuide=null;
    return input;
  }
  while(guide.points.length){
    const q=guide.points[0],x=q.x-p.x,z=q.z-p.z,gap=Math.hypot(x,z);
    if(gap>.114){
      const pace=1/Math.max(gap,.39);
      return {...input,moveX:x*pace,moveZ:z*pace};
    }
    guide.points.shift();
    guide.time=0;
  }
  sim.escapeGuide=null;
  if(guide.dir<0 && Math.abs(hit.deck.y-p.y)<.04)descend(sim,hit.deck);
  return input;
}
