import {payFor} from './money.js';
import {clamp,localPoint,turnBetween,worldPoint} from './subway-space.js';
import {rideSeated,takeTransitSeat} from './transit-seat.js';
import {LANDINGS,deckHeight,harborPosition,nextDeparture} from './harbor-route.js';

export const HARBOR_FARE=24;
const gate=-12.05,top=3.63,pace=2.15;
const gap=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const still={velocityX:0,velocityZ:0,speed:0,vy:0,grounded:true};
const centre=z=>({x:0,z});
const aboard=centre(-6.58);
const bench=(side,row)=>({x:side*1.31,z:-8.06+row*1.48,heading:0,seatKind:'bench',seatHeight:.455,seatWidth:.58});
export const HARBOR_SEATS=[-1,1].flatMap(side=>Array.from({length:5},(_,i)=>bench(side,i)));
// Keep the inner end of each bench free on alternating rows.
export const riderSeats=index=>HARBOR_SEATS.filter((_,i)=>(i+index)%3===0);
export const crossingY=(ship,along,pier)=>{
  const ramp=clamp((gate-along)/4.15,0,1);
  return deckHeight(along)*(1-ramp)+(pier-ship.y)*ramp;
};
const timeLabel=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');

function returnPath(local){
  const path=[];
  if(Math.abs(local.x)>.65)path.push({x:local.x,z:-.69},centre(-.69));
  path.push(centre(Math.min(local.z,-8.67)),centre(gate),centre(-16.2),centre(-19));
  return path;
}

function outside(sim){
  const p=sim.player;
  return p.mode==='walk' && !p.armed && !sim.ending && !sim.room && !sim.seat && !sim.busPassenger && !sim.subway &&
    !p.water && !p.move && !p.inPickup && !p.reaction && !p.standing && p.grounded!==false;
}

export function createHarborService(sim,{waterLevel=-.12,heightAt,turnCamera=()=>{},wait=()=>{}}={}){
  let offset=0;
  const now=()=>sim.onlineClock??(sim.elapsed+offset);
  const pierHeight=stop=>heightAt?.(stop.edge.x,stop.edge.z,stop)??[1.75,1.555,1.245][LANDINGS.indexOf(stop)];
  function shipAt(index,t=now()){
    const ship=harborPosition(t,index);
    ship.y=waterLevel+.045*Math.sin(t*1.54+index*2.8);
    return ship;
  }
  function availableSeat(r){
    if(r.path || r.local.z<-8.6)return null;
    const taken=riderSeats(r.ship.index);
    let best=null,near=1.4;
    for(const seat of HARBOR_SEATS){
      if(taken.includes(seat) || Math.abs(r.local.z-seat.z)>.65)continue;
      const d=gap(r.local,seat);
      if(d<near){near=d;best=seat;}
    }
    return best;
  }
  function leave(r){
    const path=returnPath(r.local);
    const distance=path.reduce((sum,p,i)=>sum+gap(i?path[i-1]:r.local,p),0);
    if(!r.ship.at || r.ship.remaining<distance/pace+1.25){
      sim._say('Gangway closing. Stay aboard for the next stop.',3);return false;
    }
    r.path=path;r.off=true;r.request=false;
    return true;
  }
  const api={
    ride:null,now,shipAt,pierHeight,
    near(){
      if(api.ride || !outside(sim))return null;
      return LANDINGS.find(stop=>gap(sim.player,stop.board)<4.5 && Math.abs(sim.player.y-pierHeight(stop))<2.3)??null;
    },
    departure(stop){
      const trip=nextDeparture(now(),stop);
      return {...trip,stop,fare:stop===LANDINGS[0]?HARBOR_FARE:0};
    },
    use(){
      const p=sim.player,r=api.ride;
      if(r){
        if(r.path)return false;
        if(!r.ship.at){
          r.request=!r.request;
          sim._say(r.request?'Getting off at '+r.ship.to.name+'.':'Staying aboard.',2);
          return true;
        }
        if(sim.seat){r.request=true;sim.stand();return true;}
        return leave(r);
      }
      const stop=api.near();
      if(!stop)return false;
      const dep=api.departure(stop);
      if(dep.wait){
        if(sim.onlineClock!=null){sim._say('Next ferry in '+timeLabel(dep.wait)+'.',2);return false;}
        offset+=dep.wait+.1;wait(dep.wait);
        sim._say('Now boarding at '+stop.name+'.',2);
        return true;
      }
      const ship=shipAt(dep.index);
      const local=localPoint(ship,p);
      if(ship.at!==stop || ship.remaining<(gap(local,centre(-18.4))+6.4)/pace+.5){
        sim._say('The gangway is closing. Catch the next ferry.',3);return false;
      }
      if(dep.fare && !payFor(sim,dep.fare,'Harbor Line · round trip')){
        sim._say('You need $'+dep.fare+' for a round trip.',3);return false;
      }
      api.ride={ship,local,path:[centre(-18.4),centre(-16.2),centre(gate),aboard],
        off:false,request:false};
      Object.assign(p,still,{swing:0,slide:0,armed:false,guard:0,cover:null,transportId:null,stealth:false});
      sim._say('Welcome aboard. Next stop, '+ship.to.name+'.',3);
      return true;
    },
    useSeat(){
      const r=api.ride;
      if(!r || r.path)return false;
      if(sim.seat?.ferry)return sim.stand();
      const anchor=availableSeat(r);
      return !!anchor && takeTransitSeat(sim,r.local,r.ship,anchor,'ferry',top);
    },
    seatAction(){
      const r=api.ride;
      if(!r || r.path || sim.seat?.leaving)return null;
      if(sim.seat?.ferry)return 'STAND';
      return availableSeat(r)?'SIT':null;
    },
    prompt(){
      const r=api.ride;
      if(!r){
        const dock=api.near();
        if(!dock)return null;
        const {wait,remaining,fare}=api.departure(dock);
        const service=wait?'Next sailing in '+timeLabel(wait):'Boarding · '+Math.ceil(remaining)+'s';
        const action=wait?(sim.onlineClock==null?'E · Wait for the ferry':'Board when the gangway opens'):
          'E · Board'+(fare?' · $'+fare+' round trip':' · Return included');
        return {location:'Harbor Line · '+dock.name,service,action,touch:wait?'WAIT':'BOARD'};
      }
      const {ship,path,request,off}=r;
      const service=ship.at?'At '+ship.at.name+' · Departs in '+Math.ceil(ship.remaining)+'s':
        'Next · '+ship.to.name+' · '+timeLabel(ship.eta);
      const secondary=api.seatAction();
      const primary=ship.at?'Disembark':request?'Stay aboard':'Get off at next stop';
      const action=path?off?'Going ashore':'Boarding the ferry':
        'E · '+primary+(secondary?' · G · '+(secondary==='SIT'?'Sit':'Stand'):'');
      return {location:'Harbor Line · '+(ship.index+1),service,action,touch:ship.at?'EXIT':request?'STAY':'STOP'};
    },
    release(){
      if(sim.seat?.ferry)sim.seat=null;
      api.ride=null;
    },
    walk(input,dt){
      const r=api.ride,p=sim.player,{local}=r,old=r.ship;
      const ship=r.ship=shipAt(old.index);
      const delta=turnBetween(old.angle,ship.angle);
      if(delta){
        p.angle+=delta;turnCamera(delta);
        const {velocityX:vx,velocityZ:vz}=p;
        p.velocityX=vx*Math.cos(delta)+vz*Math.sin(delta);
        p.velocityZ=vz*Math.cos(delta)-vx*Math.sin(delta);
      }
      if(old.at!==ship.at && ship.at)sim._say(ship.at.name+'. Watch your step on the gangway.',3);
      if(r.request && ship.at && !r.path){
        if(sim.seat)sim.stand();
        else if(!leave(r))r.request=false;
      }
      if(sim.seat?.ferry){
        rideSeated(local,ship,p,sim.seat,dt);
        if(sim.seat.leaving && sim.seat.progress===0)sim.seat=null;
        return;
      }
      const c=Math.cos(ship.angle),s=Math.sin(ship.angle);
      const x0=local.x,z0=local.z;
      if(r.path){
        const target=r.path[0],d=gap(target,local),amount=d>0?Math.min(1,pace*dt/d):1;
        local.x+=(target.x-local.x)*amount;local.z+=(target.z-local.z)*amount;
        if(amount===1){
          r.path.shift();
          if(!r.path.length){
            r.path=null;
            if(r.off && ship.at){
              const stop=ship.at;
              api.release();
              Object.assign(p,still,stop.board,{y:pierHeight(stop),angle:stop.angle+Math.PI});
              sim.updateGrounding();return;
            }
          }
        }
      }else{
        const gain=1-Math.exp(-dt*13),speed=input.run?3.35:2.04;
        const pace=speed/Math.max(1,Math.hypot(input.moveX,input.moveZ));
        p.velocityX+=(pace*input.moveX-p.velocityX)*gain;
        p.velocityZ+=(pace*input.moveZ-p.velocityZ)*gain;
        const dx=(c*p.velocityX-s*p.velocityZ)*dt,dz=(s*p.velocityX+c*p.velocityZ)*dt;
        // A clear centre aisle leads from the boarding stairs past the
        // bench backs to the open lookout behind the wheelhouse.
        let z=clamp(z0+dz,-11.83,1.49);
        if(z<-1.59 && Math.abs(x0)>.54 && (Math.abs(x0)<2.8 || z<-8.33))z=z0;
        let x=clamp(x0+dx,-3.06,3.06);
        if(z<-1.59)x=Math.abs(x0)<1?clamp(x,-.54,.54):Math.sign(x0)*Math.max(2.8,Math.abs(x));
        local.x=x;local.z=z;
      }
      const vx=(local.x-x0)/dt,vz=(local.z-z0)/dt;
      const speed=Math.hypot(vx,vz);
      if(speed>.02)p.angle+=turnBetween(p.angle,Math.atan2(vx,vz)+ship.angle)*(1-Math.exp(-dt*14));
      const floor=local.z<gate && ship.at?crossingY(ship,local.z,pierHeight(ship.at)):deckHeight(local.z);
      Object.assign(p,worldPoint(ship,local.x,floor,local.z),{speed,grounded:true,vy:0});
      if(r.path)p.velocityX=p.velocityZ=0;
    },
  };
  return api;
}
