import {roomLocal} from './room.js';
import {inSite} from './site-fit.js';
import {parkingHeight} from './parking-plan.js';
import {garageSurface,passageWalls} from './garage-decks.js';
import {GarageLift} from './garage-lift.js';
import {GarageValet} from './garage-valet.js';
import {ParkingGate} from './parking-gate.js';

const flat={x:0,y:1,z:0};
const limit=(n,l,h)=>Math.min(h,Math.max(l,n));

// Walls behind a real, driveable aperture replace only their own surveyed
// building. Other lots, street furniture and vehicles remain solid.
export function roomContact(f,boxes,a,b,r,y,height){
  let hit=null;
  for(const w of boxes){
    if(a+r<=w.l || a-r>=w.r || b+r<=w.start || b-r>=w.end ||
        y+height<w.low || y>=w.high)continue;
    let u=a-limit(a,w.l,w.r),v=b-limit(b,w.start,w.end);
    let d=Math.sqrt(u*u+v*v);
    if(d>=r)continue;
    if(d<1e-7){
      d=-Math.min(a-w.l,w.r-a,b-w.start,w.end-b);
      u=d===w.l-a?-1:d===a-w.r?1:0;
      v=u?0:d===w.start-b?-1:1;
    }else {u/=d;v/=d;}
    if(!hit || r-d>hit.depth){
      if(f.skew){
        v-=f.skew*u;
        const mag=Math.hypot(u,v);u/=mag;v/=mag;
      }
      hit={nx:f.tx*u-f.nx*v,nz:f.tz*u-f.nz*v,depth:r-d};
    }
  }
  return hit;
}

function garageWalls(f){
  const {lo,hi,depth,left,right,joint,arm,gateAt}=f;
  const walls=[];
  const add=(l,r,start,end,high)=>walls.push({l,r,start,end,high});
  add(lo-.14,hi+.14,depth-.16,depth+.05);
  add(lo-.13,lo+.15,joint,depth);
  add(hi-.15,hi+.13,joint,depth);
  if(joint){
    add(lo,left+.15,joint-.11,joint+.11);add(right-.15,hi,joint-.11,joint+.11);
    add(left-.12,left+.15,0,joint);add(right-.15,right+.12,0,joint);
  }
  add(lo,left+.18,-.04,.18);add(right-.18,hi,-.04,.18);
  add(arm-.19,arm+.19,gateAt-.69,gateAt+.79,f.clearHeight);
  if(f.booth)add(f.booth.l,f.booth.r,f.booth.start,f.booth.end,f.clearHeight);
  if(f.levels>1){
    walls.push({l:left,r:right,start:-.04,end:.18,low:f.rise-.21});
    passageWalls(f,walls);
  }
  return walls;
}

export function parkingSite(f){
  const gate=new ParkingGate(f),lift=f.lift?new GarageLift(f):null;
  const walls=garageWalls(f);
  const arm=[{l:f.arm,r:f.right-.11,start:f.gateAt-.055,end:f.gateAt+.055,high:f.clearHeight}];
  const valet=f.service==='valet'?new GarageValet(f,gate,lift):null;
  return {plan:f,gate,lift,valet,
    floorAt(a,b,y){
      const ramp=parkingHeight(f,b);
      return f.levels>1?garageSurface(f,a,b,y,ramp):ramp;
    },
    contact(a,b,r,y,h,actor){
      const solid=roomContact(f,walls,a,b,r,y,h);
      const shutter=lift && !solid && lift.closed(y) && roomContact(f,lift.gates,a,b,r,y,h);
      return solid || shutter || (gate.blocks(actor)?roomContact(f,arm,a,b,r,y,h):null);
    }
  };
}

export class SitePhysics {
  constructor(sim,minutes=()=>sim.elapsed*1440/4020){
    this.sim=sim;
    this.minutes=minutes;
    this.active=new Map();
    this.spaces=[];
  }
  set(sites){
    this.riding=false;
    const previous=this.active;
    this.active=new Map();
    this.spaces=[];
    for(const site of sites){
      const f=site.plan;
      this.active.set(f.building.id??f.building,site);
      if(f.spaces)this.spaces.push(...f.spaces);
    }
    for(const [key,site] of previous)if(this.active.get(key)!==site)site.valet?.detach();
    for(const car of this.sim.cars||[])if(!car.controlled && car.parkingTicket)this.restore(car);
  }
  // A car can arrive from a saved title before its building streams in.
  // Restore from a validated floor number, never an absolute client height.
  restore(car){
    const ticket=car.parkingTicket;
    if(!ticket?.valet && !ticket?.level)return;
    const p=this.at(car.x,car.z);
    if(!p || p.site.plan.id!==ticket.site || !p.site.gate)return;
    const f=p.site.plan;
    if(ticket.valet){
      if(p.site.valet?.restore(car))return;
      delete ticket.valet;
    }
    if(!Number.isInteger(ticket.level) || ticket.level<=0 || ticket.level>=f.levels)return;
    const q=f.lift;
    if(q && !q.trip && p.a>q.l && p.a<q.r && p.b>=q.start){
      q.level=ticket.level;q.height=q.level*f.rise;
    }
    car.y=f.floor+ticket.level*f.rise;
  }
  step(dt){
    if(!this.active.size)return;
    const car=this.sim.vehicle,minutes=this.minutes();
    this.riding=false;
    for(const site of this.active.values()){
      site.lift?.step(this.sim,dt);
      if(site.lift?.rider(this.sim))this.riding=true;
      site.gate?.step(this.sim,car,dt,minutes);
      site.valet?.step(this.sim,dt);
    }
  }
  visit(){
    for(const site of this.active.values()){
      const v=site.valet?.visit(this.sim)??site.lift?.visit(this.sim)??site.gate?.visit(this.sim)??site.visit?.(this.sim);
      if(v)return v;
    }
  }
  interact(open){
    for(const site of this.active.values())if(site.valet?.interact(this.sim,open) ||
        site.lift?.interact(this.sim,open) || site.gate?.pay(this.sim))return true;
    return false;
  }
  // Return the original wall for street-only probes (including address
  // arrival), upper storeys and the far side of this parcel.
  contact(building,wall,x,z,r,y,h,actor){
    const site=this.active.get(building.id??building);
    if(!site || !Number.isFinite(y) && !actor)return wall;
    const f=site.plan;
    if(y<f.street-1 || y>f.floor+f.ceiling+.05)return wall;
    const {a,b}=roomLocal(f,x,z);
    if(b<0 ? b< -r-.08 || a<f.left || a>f.right : !inSite(f,a,b))return wall;
    if(Number.isFinite(y) && y>f.floor+f.ceiling-.02)return wall;
    return site.contact(a,b,r,(y??f.floor)-f.floor,h,actor);
  }
  at(x,z,y){
    for(const site of this.active.values()){
      const f=site.plan;
      if(x<f.minX || x>f.maxX || z<f.minZ || z>f.maxZ || y<f.street-1 || y>f.floor+f.ceiling+.3)continue;
      const {a,b}=roomLocal(f,x,z);
      if(inSite(f,a,b))return {site,a,b};
    }
  }
  forFront(front){
    const {building,place}=front;
    if(!building || place.kind!=='school' && place.kind!=='parking')return;
    const f=this.active.get(building.id??building)?.plan;
    if(f?.id===place.id || f?.campus?.some(p=>p.id===place.id))return f;
  }
  flight(p){
    if(!this.active.size)return;
    const pos=this.at(p.x,p.z,p.y);
    if(pos?.site.plan.kind==='school')return pos.site.floorAt(pos.a,pos.b,p.y)?.flight;
  }
  surfaceAt(x,z,options){
    const y=options?.referenceHeight;
    const pos=this.at(x,z,y);
    if(pos){
      const {site,a,b}=pos;
      const floor=site.floorAt(a,b,y,options);
      if(floor!=null)return typeof floor==='number'?{elevation:floor,kind:site.plan.kind,normal:flat}:floor;
    }
  }
  // Leave a little room above the lens for the entrance lintel, a
  // folded barrier and the strips below the slab when reversing.
  headroom(x,z,y){
    const p=this.at(x,z,y);
    if(!p?.site.gate)return Infinity;
    const f=p.site.plan;
    const surface=f.levels>1?p.site.floorAt(p.a,p.b,y).elevation:f.floor;
    const under=surface+f.clearHeight-(f.levels>1?.93:.48);
    return (surface>f.floor+.32?under:Math.min(under,f.street+f.clearance-.69+p.b*.15))-y;
  }
  // Reserve the approach even when the kerb's parking survey predates
  // the entrance. Check a car length past each jamb.
  approach(p,buffer){
    if(this.driveway(p,buffer))return true;
    for(const {plan:f} of this.active.values()){
      if(f.kind!=='school' || Math.abs(p.x-f.x)+Math.abs(p.z-f.z)>18)continue;
      const {a,b}=roomLocal(f,p.x,p.z);
      if(Math.abs(a)<1.97+buffer && b>=-9 && b<.5)return true;
    }
    return false;
  }
  driveway(p,buffer=2.53){
    for(const {plan:f} of this.active.values()){
      if(!f.spaces || Math.abs(p.x-f.x)+Math.abs(p.z-f.z)>30)continue;
      const {a,b}=roomLocal(f,p.x,p.z);
      if(a>=f.left-buffer && a<=f.right+buffer && b>=-13 && b<1.2)return true;
    }
    return false;
  }
}
