import {railContact,overSchoolRail} from './school-rails.js';
import {isOpen} from './places.js';
import {roomLocal} from './room.js';
import {roomContact} from './site-physics.js';
import {stairFlight} from './stair-flight.js';

const flat={x:0,y:1,z:0};
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const floorFor=(f,h)=>f.floors[clamp(Math.floor((h+.24)/f.rise),0,f.levels-1)];

// Index walls, lockers, desks and seats by level and by position. A
// sprint past the school never needs to test an entire floor of desks.
function indexFloor(f,level){
  const grid=new Map(),key=(a,b)=>Math.floor((a-f.lo)/3)*64+Math.floor(b/3);
  for(const solid of level.boxes){
    // Index an extra metre for the player, their camera, and a car nose.
    for(let i=Math.floor((solid.l-f.lo-1)/3);i<=Math.floor((solid.r-f.lo+1)/3);i++)
      for(let j=Math.floor((solid.start-1)/3);j<=Math.floor((solid.end+1)/3);j++){
        const k=i*64+j;
        if(!grid.has(k))grid.set(k,[]);
        grid.get(k).push(solid);
      }
  }
  const empty=[];
  return (a,b,r=0)=>r<=1?grid.get(key(a,b))??empty:level.boxes;
}

export function schoolSurface(f,a,b,feet=f.floor){
  const h=feet-f.floor,S=f.stair;
  let level=floorFor(f,h),lift=level.y,flight=null;
  if(f.levels>1 && a>=S.l && a<=S.r && b>=S.start && b<=S.end){
    // At the landing either lane gives the same elevation. Keep a
    // jump on its original flight until the feet reach another tread.
    const ascending=a<S.mid,up=ascending?1:-1;
    const half=f.rise*.5,step=half/S.count;
    const t=(b-S.start)/S.run;
    if(b<S.turn)flight=stairFlight(t+.5,S.run,up*step,S.count,S.angle);
    const height=b>=S.turn?half:(ascending?0:f.rise)+up*step*(flight?.index??S.count);
    const below=clamp(Math.floor((h-height+.247)/f.rise),0,f.levels-2);
    if(height+below*f.rise<=h+.247 && !(level.k===f.levels-1 && ascending && b<S.turn)){
      lift=height+below*f.rise;
    }else flight=null;
  }else if(!level.k && b<f.ramp && a>f.lobby.l && a<f.lobby.r){
    lift=(f.street-f.floor)*(1-clamp(b/f.ramp,0,1));
  }else{
    for(const stage of level.stages){
      if(a>=stage.l && a<=stage.r && b>=stage.start && b<=stage.end && h>=stage.high-.15)lift=stage.high;
    }
  }
  return {kind:'school',normal:flat,elevation:f.floor+lift,flight};
}

export function schoolSite(plan){
  const f=plan;
  const solids=f.floors.map(level=>indexFloor(f,level));
  return {plan,open:true,
    schedule(sim,hours){
      // Respect the existing hours setting. A closing campus never
      // locks the player inside or catches them between the leaves.
      const p=sim.player,{a,b}=roomLocal(f,p.x,p.z);
      this.leaving=(b>=0 || this.leaving && b>=-1.12 && Math.abs(a)<1.8) && b<=f.depth &&
        a>=f.lo && a<=f.hi && p.y<f.floor+f.ceiling && p.y>=f.street-1;
      this.open=isOpen('school',hours,f.place)||Boolean(this.leaving);
    },
    floorAt:(a,b,y)=>schoolSurface(f,a,b,y),
    vault:(a,b,y,dx,dz)=>overSchoolRail(f,a,b,y,dx,dz),
    contact(a,b,r,y,h,actor){
      const level=floorFor(f,y);
      const walls=solids[level.k](a,b,r);
      // Vehicles cannot follow a pedestrian through the pivot doors.
      if((actor?.controlled || !this.open) && b<r+.38 && Math.abs(a)<2)
        return {nx:f.nx,nz:f.nz,depth:r+.38-b};
      const rail=railContact(f,a,b,r,y+.0001,h??1.76);
      return (rail && roomContact(f,[rail],a,b,r,y+.0001,h)) || roomContact(f,walls,a,b,r,y+.0001,h);
    },
    nearSeats(a,b,feet){
      const level=floorFor(f,feet-f.floor);
      return level.seats;
    },
    clearSeatPath(seat,from,to){
      const p=roomLocal(f,from.x,from.z),q=roomLocal(f,to.x,to.z);
      const y=seat.y-f.floor,near=solids[floorFor(f,y).k];
      const steps=Math.max(1,Math.ceil(Math.hypot(q.a-p.a,q.b-p.b)/.09));
      for(let i=0;i<=steps;i++){
        const a=p.a+(q.a-p.a)*i/steps,b=p.b+(q.b-p.b)*i/steps;
        for(const w of near(a,b)){
          if(w.skip!==seat.fixture && a>w.l-.08 && a<w.r+.08 && b>w.start-.08 && b<w.end+.08)return false;
        }
      }
      return true;
    },
    visit(sim){
      const p=sim.player;
      if(p.mode!=='walk' || sim.room || p.move || sim.seat || p.y<f.street-1 || p.y>f.floor+f.ceiling)return;
      const {a,b}=roomLocal(f,p.x,p.z);
      if(b< -2.7 || b>=f.depth || a<=f.lo || a>=f.hi || b<0 && Math.abs(a)>2.6)return;
      if(!this.open)return {hint:f.place.name+'    ·    Closed',school:true};
      const level=floorFor(f,p.y-f.floor);
      const room=level.rooms.find(t=>t.l<a&&t.r>a&&t.start<b&&t.end>b);
      const label=room&&!room.atrium&&room.type!=='gallery'?room.id+'   '+room.name:
        b>f.cross.end && a>=f.stair.l && a<=f.stair.r?'Stairs':level.k?'Floor '+(level.k+1):'Main hall';
      return {hint:f.campus[Math.min(level.k,f.campus.length-1)].name+'   ·   '+label,school:true};
    }
  };
}
