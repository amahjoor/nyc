import { localPoint, worldPoint, clamp } from './subway-space.js';
import { stairFlight } from './stair-flight.js';

// The Oculus runs from Greenwich Street to Church Street. Calatrava's
// 350 × 115 ft room is set into a block rising east by more than two metres.
// Y=0 is the concourse. The two surrounding galleries share a level datum.
export const OCULUS={x:-834.8,z:1332,angle:-.381};
export const DOOR=53.35, GALLERY=5.27, UPPER=37.4, VESTIBULE=49.6;
export const LOWER=22.8, TURN=33.15, RAIL=13.34, HALF=3.22, WALL=19.1;
export const HALL_GATES=[
  {side:-1,z:-6,stop:'138',lines:'1',title:'WTC Cortlandt'},
  {side:-1,z:6,stop:'PATH-WTC',lines:'PATH',title:'PATH Hall'},
  {side:1,z:-9,stop:'E01',lines:'E A C 2 3',title:'World Trade Center'},
  {side:1,z:0,stop:'R25',lines:'R W',title:'Cortlandt St'},
  {side:1,z:9,stop:'A38',lines:'A C 2 3 4 5 J Z',title:'Fulton Center'},
];
export function oculusSide(entry) {
  if(entry.kind!==2)return 0;
  if(entry.stop==='138' && entry.x===-883 && entry.z===1297)return -1;
  if(entry.stop==='R25' && entry.x===-785 && entry.z===1374)return 1;
  return 0;
}
export function hallPlan(heightAt) {
  function sidewalk(side) {
    const p=worldPoint({...OCULUS,y:0},side*DOOR,0,0);
    const y=heightAt(p.x,p.z);
    return Number.isFinite(y)?y:0;
  }
  const west=sidewalk(-1),east=sidewalk(1),y=(west+east)/2-10.68;
  return {...OCULUS,y,west:west-y,east:east-y};
}

export function streetDoor(hall,side,source) {
  const p=worldPoint(hall,side*DOOR,side>0?hall.east:hall.west,0);
  return {...source,...p,source,angle:hall.angle-side*Math.PI/2,grade:0,open:false,oculus:side,hall};
}

// The first frame of an ordinary subway passage is 2.15 m in front of
// its stair pivot and 1.94 m below it. Put that frame at the actual
// mouth of the corridor on the concourse.
export function hallConnection(hall,gate,station) {
  const {side,z,stop}=gate;
  const p=worldPoint(hall,side*(DOOR-2.15),1.94,z);
  return {...p,station,stop,open:false,kind:0,grade:0,entry:true,
    angle:hall.angle+side*Math.PI/2,hall,hallGate:gate};
}

export function flightPlan(hall,side,upper) {
  const start=upper?UPPER:LOWER, end=upper?VESTIBULE:TURN;
  const base=upper?GALLERY:0, height=upper?(side>0?hall.east:hall.west)-GALLERY:GALLERY;
  const count=clamp(Math.round(height/.17),20,42);
  return {start,end,base,count,run:(end-start)/count,rise:height/count,angle:hall.angle+side*Math.PI/2};
}

export function hallFlight(hall,q) {
  if (q.deck!=='lower' && q.deck!=='upper')return null;
  const {start,run,rise,count,angle}=flightPlan(hall,Math.sign(q.x),q.deck==='upper');
  return stairFlight((Math.abs(q.x)-start)/run+.5,run,rise,count,angle);
}
export function hallFloor(hall,q) {
  if(q.deck==='gallery')return GALLERY;
  if(q.deck==='floor')return 0;
  const f=flightPlan(hall,Math.sign(q.x),q.deck==='upper');
  return f.base+clamp(1+Math.floor((Math.abs(q.x)-f.start)/f.run),0,f.count)*f.rise;
}
export const hallSide=q=>q.x<0?-1:1;
const aisle=HALF-.38;
export const hallShop={x:DOOR/3,z:-WALL,title:'Core World Trade Center',note:'Phones & pickup · Concourse',shop:true};

// The concourse continues underneath the landings. A walker enters a
// flight only over its end. A side contact slides past its balustrade.
export function moveInHall(q,dx,dz,gates=HALL_GATES,shopOpen=false) {
  const side=hallSide(q),before=Math.abs(q.x),across=Math.abs(q.z);
  let x=q.x+dx,z=q.z+dz;
  if(q.deck==='lower' || q.deck==='upper'){
    z=clamp(z,-aisle,aisle);
    if(q.deck==='upper'){
      if(Math.abs(x)<UPPER)q.deck='gallery';
      if(Math.abs(x)>DOOR+.36)return {street:side};
    }else if(Math.abs(x)<LOWER)q.deck='floor';
    else if(Math.abs(x)>TURN)q.deck='gallery';
  }else if(q.deck==='gallery'){
    z=clamp(z,-WALL+.44,WALL-.44);
    if(before>=TURN && Math.abs(z)<=aisle) {
      if(Math.abs(x)<TURN)q.deck='lower';
      if(Math.abs(x)>UPPER)q.deck='upper';
    }else{
      x=clamp(x,-UPPER,UPPER);
      if(Math.abs(x)<TURN && Math.abs(z)<RAIL+.38){
        if(before>=TURN)x=side*TURN;
        else z=Math.sign(q.z)*(RAIL+.38);
      }
    }
  }else{
    const atShop=shopOpen && Math.abs(x-hallShop.x)<.31;
    if(atShop && z<=-WALL){
      q.x=x;q.z=-WALL;
      return {shop:true};
    }
    z=clamp(z,-WALL+(atShop?0:.44),WALL-.44);
    if (before<=LOWER && Math.abs(x)>LOWER && Math.abs(z)<=aisle)q.deck='lower';
    else if(Math.abs(x)>LOWER && Math.abs(x)<TURN+.48 && Math.abs(z)<HALF+.39) {
      if(across>=HALF+.39)z=Math.sign(q.z)*(HALF+.39);
      else x=side*(before<=LOWER?LOWER:TURN+.48);
    }
    const gate=Math.abs(x)>DOOR-1.1 && gates.find(g=>g.side===side && Math.abs(z-g.z)<.69);
    if(gate && Math.abs(x)>=DOOR)return {gate};
    if(gate && Math.abs(x)>DOOR-.49)z=clamp(z,gate.z-.63,gate.z+.63);
    else x=clamp(x,-DOOR+.49,DOOR-.49);
  }
  q.x=x; q.z=z;
  return null;
}

export function hallStart(door,point) {
  const q=localPoint(door.hall,point),side=door.oculus;
  return {x:side*clamp(side*q.x,VESTIBULE+.04,DOOR),z:clamp(q.z,-aisle,aisle),deck:'upper'};
}

// Route between the ends of the stairs, never across a railing. Travel
// remains under the ordinary walking controller and can be interrupted.
export function hallRoute(q,dest) {
  const out=[],side=hallSide(q),end=dest.side;
  const point=(x,z)=>out.push({x,z});
  const toGallery=s=>point(s*(TURN+UPPER)/2,0);
  const toFloor=s=>point(s*(LOWER-1.65),0);
  const up=!!dest.street;
  if(q.deck==='upper'||q.deck==='gallery') {
    if(q.deck==='gallery' && Math.abs(q.x)<TURN) {
      const s=up?end:side;
      point(q.x,Math.sign(q.z)*15.5);
      point(s*35,Math.sign(q.z)*15.5);
      toGallery(s);
      if(!up)toFloor(s);
    }else{
      toGallery(side);
      if(up && side!==end){
        const z=q.z<0?-15.5:15.5;
        point(side*35,z);point(end*35,z);toGallery(end);
      }else if(!up)toFloor(side);
    }
  }
  if(q.deck==='lower'){
    if(up && end===side)toGallery(side);
    else toFloor(side);
  }
  if(q.deck==='floor'){
    const z=q.z<0?-6.6:6.6;
    // Clear the jamb before turning down the arcade from a narrow gate.
    const x=side*Math.min(Math.abs(q.x),DOOR-1.65);
    if(x!==q.x)point(x,q.z);
    if(Math.abs(x)>TURN+.4)point(x,z);
    if(Math.abs(q.x)>=LOWER)point(side*(LOWER-2),z);
  }
  if(dest.shop){
    point(hallShop.x,-14.38);point(hallShop.x,-WALL-.7);
  }else if(up){
    if(q.deck==='floor' || q.deck==='lower' && end!==side){
      toFloor(end);toGallery(end);
    }
    point(end*(DOOR+1),0);
  }else{
    const z=dest.z<0?-6.6:6.6;
    point(end*(LOWER-2),z);
    point(end*39,z);
    point(end*47,dest.z);
    point(end*(DOOR+1),dest.z);
  }
  return out;
}
