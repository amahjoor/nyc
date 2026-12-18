// Rows carry game data only. Geometry, textures and animation assets come from the installed game.
import { passengerSeat } from './car-seats.js';
import { seatHeight, SEAT_CLIPS } from './seating.js';
export const SCENE_INTERVAL = 250;
export const SCENE_RADIUS = 180;
export const MAX_CARS = 220;
export const MAX_ACTORS = 240;
export const MAX_BIKES = 64;
const finite = (n, limit = 100000) => Number.isFinite(n) && Math.abs(n) <= limit;
const text = (s, limit) => typeof s === 'string' && s.length <= limit;
const round = (v, scale = 100) => Math.round((Number.isFinite(v) ? v : 0) * scale) / scale;

// Signed door number. Front doors retain the original ±1 reports.
const doorNumber=car=>(car.doorSide||0)*(car.doorRear?2:1);
export function packDoor(sim){
  const m=sim.player.move;
  if(!m || !(m.access || m.kind==='bail') || m.approach?.length)return null;
  const car=sim.cars.find(c=>c.id===m.car);
  const open=round(car?.doorOpen);
  return open>0?[String(car.id),doorNumber(car),open]:null;
}
export const validDoor = d=>Array.isArray(d) && d.length===3 && text(d[0],96) && d[0].length>0 &&
  (d[1]===-1 || d[1]===1 || d[1]===-2 || d[1]===2) && finite(d[2],1) && d[2]>0;

// A flood travels with the driver's normal report. The receiving player
// owns their own breath and their own exit, even during a driver handoff.
export function waterFlags(w) {
  return w ? 64 | (w.entered?128:0) | (w.dir<0?256:0) |
    (Math.round(Math.max(0,Math.min(1,w.fill||0))*100)<<9) : 0;
}
export function waterState(flags) {
  return flags&64 ? {entered:!!(flags&128),dir:flags&256?-1:1,
    fill:Math.min(1,(flags>>9&127)/100)} : null;
}

const serviceUnit=unit=>unit==='medical' || unit==='recovery' || unit==='investigation';
const responseCar=(type,unit)=>type==='sedan' && serviceUnit(unit);
export function packCar(car) {
  const id = car.identity;
  return [String(car.id), car.type, round(car.x), round(car.y), round(car.z), round(car.angle,1000),
    round(car.speed), car.color, car.shape || '', id?.make || '', id?.model || '', id?.year || 0,
    car.unit || '', Number(!!car.parked) | Number(!!car._kerb)<<1 | Number(!!car.siren)<<2 |
    Number(!!car.destroyed)<<3 | Number(!!car.driverEjected)<<4 | Number(!!(car.ownRide && car.hired))<<5 | waterFlags(car.flood) |
    Number(!!((car.type==='police' || responseCar(car.type,car.unit)) && car._crewOut && !car.crewDoors))<<16 |
    Number(!!(car.type==='police' && car._abandoned))<<17 |
    (responseCar(car.type,car.unit)?Math.round(31*Math.min(1,Math.max(0,car.rearAccess||0)))<<17:0), round(car.damage), car.missingDoors || 0,
    round(car.doorOpen), doorNumber(car), car.plates || 0, round(car.glassDamage), car.shotGlass || 0, car.brokenGlass || 0, car.rims || '', id?.shape || ''];
}
export function validCar(r) {
  return Array.isArray(r) && r.length === 24 && text(r[0],96) && ['sedan','taxi','police'].includes(r[1]) &&
    r.slice(2,7).every(v => finite(v)) && text(r[7],7) && /^#[0-9a-f]{6}$/i.test(r[7]) && r.slice(8,11).every(v => text(v,96)) &&
    finite(r[11],2100) && text(r[12],32) &&
    // Above the flood bits, patrols have two crew flags. Service vehicles
    // have one crew flag and five bits of rear door travel.
    Number.isInteger(r[13]) && r[13]>=0 && r[13]<=(r[1]==='police'?0x3ffff:responseCar(r[1],r[12])?0x3fffff:0xffff) &&
    r.slice(14,22).every(v => finite(v)) && text(r[22],24) && text(r[23],48);
}

// The low six bits describe the actor. A driver also names its car in this
// frame's car list, plus one so that legacy actors keep their world positions.
const DRIVER_SHIFT=6;
export function packActor(p, member, key, pedestrian=false, driverIndex=-1) {
  const l = p.look;
  const row=[round(p.x),round(p.y),round(p.z),round(p.heading ?? p.angle,1000),member,
    round(l.height), l.top ?? 0,l.bottom ?? 0,l.skin ?? 0,l.hair ?? 0,l.kit || 0,
    p.reaction?.clip || p.clip || (p.sitting ? 'sit' : (p.walkSpeed || p.stride) ? 'walk' : 'idle'),
    round(p.reaction?.time ?? p.time),round(p.phase), round(p.stride ?? Math.min(1,p.walkSpeed || 0)),
    Number(!!p.sitting) | Number(!!p.cycling)<<1 | Number(!!p.subway)<<2 | Number(pedestrian)<<3 | Math.min(3,p.wounds || 0)<<4 | (driverIndex+1)<<DRIVER_SHIFT,
    typeof p.carry === 'string' ? p.carry : '', key, Number(!!p.dead || (p.contactActor || p).health<=0)];
  const visit=p.sitting ? p.visit : p.clip==='cutHair' && p.serviceOwner;
  const service=visit?.haircut;
  if(p.responseRole){
    const grip=p.contact;
    row.push([l.haircut || '',p.task||'',round(grip?.side,1000),round(grip?.forward,1000),
      round(grip?.y,1000),round(grip?.engage),round(p.frameTilt,1000)]);
  }else if(service?.task && visit.item.design?.hair){
    const guest=visit.person,height=seatHeight(visit.seat),crown=service.crown;
    row.push([l.haircut || '',visit.item.design.hair,service.stage,round(Math.max(0,service.task.time)),service.duration,
      height,visit.seat.seatKind,round(crown?.x ?? guest.x),round(crown?.y ?? guest.y+height+.92*(guest.look.height || 1.76)/1.76),
      round(crown?.z ?? guest.z),round(service.headScale ?? 1)]);
  }else if(p.streetRole && !p.reaction){
    // Only expose what another player can see or act on. Never serialize
    // the actor references, destinations or callbacks steering the scene.
    const {phone:h,signal,credit,escort}=p.streetRole;
    const flags=Number(!!h) | Number(!!h?.rose)<<1 | Number(!!h?.empty)<<2 | Number(!!escort)<<3 | Number(!!h?.goal)<<4;
    row.push([l.haircut||'','street',flags,signal||0,credit||0,round(h?.seed,1000),round(h?.time),
      round(h?.lift),round(h?.typing),round(h?.pocket??1),round(h?.grasp),
      round(h?.goal?.[0],1000),round(h?.goal?.[1],1000),round(h?.goal?.[2],1000)]);
  }else if(p.calling?.active && !p.reaction && !p.calling.shop){
    row.push([l.haircut||'','call',round(p.calling.spoken),round(p.calling.talk)]);
  }else if(l.haircut)row.push([l.haircut]);
  return row;
}
const hairStages=['settling into the chair','combing sections','cutting hair','styling hair','checking the mirror'];
const hairId=id=>typeof id==='string' && /^[a-z\d_-]{1,64}$/.test(id);
const responseTasks=['','carry','notes','evidence','photograph','check','survey','treat','interview'];
const equipmentTypes=['camera','pad','marker','medicalKit','stretcher','transfer','chair','coveredChair'];
function validStreet(h){
  if(!Array.isArray(h) || h[0]!=='' && !hairId(h[0]))return false;
  if(h.length===4 && h[1]==='call')return finite(h[2],32) && finite(h[3],32) && h[2]>=0 && h[3]>0 && h[2]<=h[3]+.25;
  return h.length===14 && h[1]==='street' && Number.isInteger(h[2]) && h[2]>=0 && h[2]<=31 &&
    Number.isInteger(h[3]) && Math.abs(h[3])<=2 && Number.isSafeInteger(h[4]) && h[4]>=0 &&
    finite(h[6],100) && h[6]>=0 && [h[5],...h.slice(7,11)].every(n=>finite(n,1) && n>=0) &&
    finite(h[11],1) && finite(h[12],2.5) && finite(h[13],1);
}
function streetRole(h){
  if(h?.length!==14)return null;
  const flags=h[2];
  return {escort:!!(flags&8),signal:h[3],credit:h[4],phone:flags&1?{
    rose:!!(flags&2),empty:!!(flags&4),seed:h[5],time:h[6],lift:h[7],typing:h[8],pocket:h[9],grasp:h[10],
    goal:flags&16?h.slice(11):null}:null};
}
function validResponse(h){
  return Array.isArray(h) && h.length===7 && (h[0]==='' || hairId(h[0])) && responseTasks.includes(h[1]) &&
    h.slice(2,4).every(n=>finite(n,.35) && n>=0) && finite(h[4],1.2) && h[4]>=0 &&
    finite(h[5],1) && h[5]>=0 && finite(h[6],1.58);
}
export function validResponseGear(rows){
  return Array.isArray(rows) && rows.length<=8 && rows.every(r=>Array.isArray(r) &&
    (r.length===7 || r.length===8 && (r[1]==='chair' || r[1]==='coveredChair') && finite(r[7],.26) && r[7]>=0) &&
    text(r[0],96) && equipmentTypes.includes(r[1]) && r.slice(2,6).every(x=>finite(x)) && finite(r[6],1.58));
}
function validHaircut(h){
  if(!Array.isArray(h))return false;
  if(h.length===1)return hairId(h[0]);
  return h.length===11 && (h[0]==='' || hairId(h[0])) && hairId(h[1]) && hairStages.includes(h[2]) &&
    finite(h[4],30) && h[4]>0 && Number.isFinite(h[3]) && h[3]>=0 && h[3]<=h[4] && finite(h[5],2) && h[5]>0 &&
    typeof h[6]==='string' && Object.hasOwn(SEAT_CLIPS,h[6]) && h.slice(7,10).every(v=>finite(v)) && finite(h[10],4) && h[10]>0;
}
// A passenger names the car and the seat: metres across from its centre line
// (the driver's side is positive) and along it (the rear row is negative).
export const validSeat = s => Array.isArray(s) && s.length===3 && text(s[0],96) && s[0].length>0 && passengerSeat(s[1],s[2]);
// A craft is one of the city's aircraft, boats, bikes, buses and guided cars, named by its
// boarding point. Whoever has the controls says where it is: x, y, z, heading, pitch, roll,
// speed, climb, whether it rests on the ground or the water, and how far along a guided line.
const craftName = id => typeof id==='string' && /^[a-z0-9-]{1,32}$/i.test(id);
export const validCraft = r => Array.isArray(r) && r.length===11 && craftName(r[0]) && finite(r[1]) && finite(r[2],2500) && finite(r[3]) &&
  r.slice(4,7).every(v=>finite(v,100)) && finite(r[7],400) && finite(r[8],100) && (r[9]===0 || r[9]===1) && finite(r[10],1);
// How a home is furnished, as its owner's game sends it to the friends standing in it: up to 160
// pieces, each a model, where it stands, its size, its turn in quarters, height and what it rests on.
export const validDecor = rows => Array.isArray(rows) && rows.length<=160 && rows.every(r=>Array.isArray(r) && r.length===9 &&
  typeof r[0]==='string' && /^[\w:.-]{1,64}$/.test(r[0]) && r.slice(1,6).every(v=>finite(v,100)) && finite(r[6],4) && r[6]>=0 && r[6]<4 &&
  finite(r[7],10) && Number.isInteger(r[8]) && r[8]>=-2 && r[8]<160);
/** Whoever rides along names the craft alone. */
export const validAboard = r => Array.isArray(r) && r.length===1 && craftName(r[0]);
export const packCraft = ride => [ride.home.id,round(ride.x),round(ride.y),round(ride.z),
  round(Math.atan2(Math.sin(ride.angle),Math.cos(ride.angle)),1000),round(ride.pitch,1000),
  round(ride.roll,1000),round(ride.speed),round(ride.vy),Number(!!ride.grounded),round(ride.t ?? 0,10000)];
export function validActor(r) {
  return Array.isArray(r) && (r.length===19 || r.length===20 && (validHaircut(r[19]) || validResponse(r[19]) || validStreet(r[19]))) && r.slice(0,11).every(v => finite(v,0xffffff)) &&
    Number.isInteger(r[4]) && r[4]>=0 && r[4]<100000 && text(r[11],40) &&
    Number.isInteger(r[15]) && (r[15]<64 || (r[15]&15)===1) && (r[15]>>>DRIVER_SHIFT)<=MAX_CARS &&
    r.slice(12,16).every(v=>finite(v,1e8)) && text(r[16],40) && Number.isSafeInteger(r[17]) && r[17]>0 && [0,1].includes(r[18]);
}
export function unpackActor(r) {
  const [x,y,z,heading,member,height,top,bottom,skin,hair,kit,clip,time,phase,stride,flags,carry] = r;
  const h=r[19],sitting=!!(flags&1),look={height,top,bottom,skin,hair,kit};
  if(h?.[0])look.haircut=h[0];
  const replicaHaircut=h?.length===11?{style:h[1],stage:h[2],task:{time:h[3]},duration:h[4],headScale:h[10],
    crown:sitting?null:{x:h[7],y:h[8],z:h[9]}}:null;
  const seat=sitting && replicaHaircut?{seatHeight:h[5],seatKind:h[6]}:null;
  const wounds=(flags>>4)&3,job=h?.length===7?h:null;
  return {sceneId:r[17],pedestrian:!!(flags&8),dead:!!r[18],wounds,wounded:wounds>0,x,y,z,heading,member,look,clip:seat?null:clip,time,phase,stride,
    streetRole:streetRole(h),replicaCall:h?.length===4?{active:true,shop:true,spoken:h[2],talk:h[3]}:null,
    responseRole:!!job,task:job?.[1]||null,contact:job?.[1]==='carry'?{side:job[2],forward:job[3],y:job[4],engage:job[5]}:null,
    frameTilt:job?.[6]||0,seat,replicaHaircut,sitting,cycling:!!(flags&2),subway:!!(flags&4),carry:carry||null,driverIndex:(flags>>>DRIVER_SHIFT)-1};
}
export function validScene(s) {
  return s && Object.keys(s).every(key=>['cars','actors','air','bikes','doors','glass','equipment','props','aid'].includes(key)) &&
    (s.aid===undefined || validResponseGear(s.aid)) && Array.isArray(s.cars) && s.cars.length<=MAX_CARS && s.cars.every(validCar) &&
    Array.isArray(s.actors) && s.actors.length<=MAX_ACTORS && s.actors.every(r=>validActor(r) && (r[15]>>>DRIVER_SHIFT)<=s.cars.length) &&
    Array.isArray(s.bikes) && s.bikes.length<=MAX_BIKES && s.bikes.every(r=>Array.isArray(r) && r.length===7 && r.every(v=>finite(v))) &&
    Array.isArray(s.doors) && s.doors.length<=64 && s.doors.every(r=>Array.isArray(r) && r.length===3 && text(r[0],96) && finite(r[1],2) && finite(r[2],12)) &&
    Array.isArray(s.props) && s.props.length<=64 && s.props.every(r=>Array.isArray(r) && (r.length===14 || r.length===16) &&
      text(r[0],96) && r.slice(1).every(v=>finite(v,100000))) &&
    Array.isArray(s.equipment) && s.equipment.length<=48 && s.equipment.every(r=>Array.isArray(r) && r.length===6 &&
      text(r[0],96) && ['boat','horse','dog','motor','inspect'].includes(r[1]) && r.slice(2).every(v=>finite(v))) &&
    Array.isArray(s.glass) && s.glass.length<=96 && s.glass.every(r=>Array.isArray(r) && r.length===2 && text(r[0],96) && validPane(r[1])) &&
    (s.air===null || Array.isArray(s.air) && s.air.length===9 && s.air.every(v=>finite(v)));
}

export const validPane = value => typeof value==='string' && /^(?:door|fixture:\d{1,4}:\d{1,2}|front:-?1(?::inner)?|side:-?1(?::rear)?)$/.test(value);
