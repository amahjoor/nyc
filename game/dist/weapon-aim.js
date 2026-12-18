import { seatHeight } from './seating.js';
import { roomOccupants, roomShotSpan, shopDoorShot } from './room.js';

// March against the same height-aware collision data used on the street.
export function shotObstruction(origin, direction, range, blocked, step = .2) {
  const at = distance => blocked(origin.x + direction.x * distance,
    origin.y + direction.y * distance, origin.z + direction.z * distance);
  for (let clear = 0; clear < range;) {
    let solid = Math.min(clear + step, range);
    if (!at(solid)) { clear = solid; continue; }
    for (let i = 0; i < 5; i++) {
      const middle = (clear + solid) / 2;
      if (at(middle)) solid = middle;
      else clear = middle;
    }
    return solid;
  }
  return range;
}

// Intersect a finite cylinder oriented along the unit vector up.
function cylinder(origin, ray, base, up, length, radius, range) {
  const x=origin.x-base.x, y=origin.y-base.y, z=origin.z-base.z;
  const h=x*up.x+y*up.y+z*up.z, slope=ray.x*up.x+ray.y*up.y+ray.z*up.z;
  let enter=.03, exit=range;
  if(Math.abs(slope)>1e-8){
    const a=-h/slope, b=(length-h)/slope;
    enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));
  }else if(h<0 || h>length)return null;
  const radial=x*x+y*y+z*z-h*h-radius*radius, across=1-slope*slope;
  if(across>1e-8){
    const toward=x*ray.x+y*ray.y+z*ray.z-h*slope;
    const discriminant=toward*toward-across*radial;
    if(discriminant<0)return null;
    const span=Math.sqrt(discriminant);
    enter=Math.max(enter,(-toward-span)/across);exit=Math.min(exit,(-toward+span)/across);
  }else if(radial>0)return null;
  return enter<=exit ? {distance:enter,height:h+enter*slope} : null;
}

function actorContact(origin,ray,actor,radius,range) {
  const height=actor.look?.height || actor.height || 1.76;
  const r=actor.reaction, heading=actor.heading ?? actor.angle ?? 0;
  const angle=r?.fall ? r.angle*(1-Math.min(1,(r.recover || 0)/1.5)) :
    actor.clip==='lying' || actor.dead && !actor.sitting && !actor.vehicleSeat ? Math.PI/2 : 0;
  const side=r?.side ?? 0, forward=r?.forward ?? -1, lean=Math.sin(angle);
  const up={x:lean*(side*Math.cos(heading)+forward*Math.sin(heading)),y:Math.cos(angle),
    z:lean*(forward*Math.cos(heading)-side*Math.sin(heading))};
  const base={x:actor.x+(actor.shove?.[0] || 0),y:(actor.y || 0)+(actor.rideLift || 0)+lean*radius,
    z:actor.z+(actor.shove?.[1] || 0)};
  const hip=actor.sitting && !angle ? (actor.seat ? seatHeight(actor.seat) : .45*height/1.76) : .47*height-.42*(actor.kneel||0);
  const top=hip+.53*height;
  const hit=cylinder(origin,ray,base,up,top,radius,range);
  if(hit){
    hit.zone=hit.height>top-.14*height ? 'head' : hit.height<hip ? 'legs' : 'torso';
    // Without a posed skeleton to ask, read the part off the height, and the side off where the round came in.
    const x=origin.x+ray.x*hit.distance-base.x, z=origin.z+ray.z*hit.distance-base.z;
    const side=x*Math.cos(heading)-z*Math.sin(heading)>=0 ? '_l' : '_r', level=hit.height/height;
    hit.part=hit.zone==='head' ? 'head' : hit.zone==='torso' ? (hit.height<hip+.2*height ? 'gut' : 'chest') :
      (level<.05 ? 'foot' : level<.22 ? 'shin' : level<.32 ? 'knee' : 'thigh')+side;
  }
  return hit;
}

// Baked seating, cycling and fall animations can put the head well outside
// the standing cylinder. Read their submitted joints once per trigger pull.
const segments=[
  ['neck_01','Head',.15,'head'],['pelvis','neck_01',.225,'torso'],
  ...['l','r'].flatMap(side=>[
    ['upperarm_'+side,'lowerarm_'+side,.10,'torso'],['lowerarm_'+side,'hand_'+side,.09,'torso'],
    ['thigh_'+side,'calf_'+side,.145,'legs'],['calf_'+side,'foot_'+side,.11,'legs'],
    ['foot_'+side,'ball_'+side,.085,'legs'],
  ]),
];

/**
 * The part of the body a round landed on, from the bone it met and how far along that bone: 'head', 'chest', 'gut',
 * and with '_l' or '_r' for the person's own left or right, 'arm', 'hand', 'thigh', 'knee', 'shin' and 'foot'.
 * `along` is 0 at the joint the bone starts from and 1 at the joint it ends in.
 */
export function shotPart(bone,along){
  const side=bone.slice(-2), limb=bone.slice(0,-2);
  if(bone==='neck_01')return 'head';
  if(bone==='pelvis')return along<.4 ? 'gut' : 'chest';
  if(limb==='upperarm')return 'arm'+side;
  if(limb==='lowerarm')return (along>.8 ? 'hand' : 'arm')+side;
  if(limb==='thigh')return (along>.8 ? 'knee' : 'thigh')+side;
  if(limb==='calf')return (along<.16 ? 'knee' : along>.88 ? 'foot' : 'shin')+side;
  return 'foot'+side;
}

export function shotPose(jointFor,actor) {
  const points=new Map(), body=[], scale=(actor.look?.height || 1.76)/1.76;
  for(const [from,to,radius,zone] of segments){
    for(const name of [from,to])if(!points.has(name))points.set(name,jointFor(actor,name));
    const a=points.get(from), b=points.get(to);
    if(!a || !b)return null;
    const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,length=Math.hypot(dx,dy,dz);
    if(length<.001)continue;
    const up={x:dx/length,y:dy/length,z:dz/length}, r=radius*scale;
    const base={x:a.x-up.x*r*.4,y:a.y-up.y*r*.4,z:a.z-up.z*r*.4};
    body.push({base,up,length:length+r*(zone==='head'?1.65:.8),radius:r,zone,bone:from,span:length,inset:r*.4});
  }
  return body;
}

export function nearestShotActor(origin, direction, range, people, officers, poseFor) {
  let hit = null, nearest = range;
  for (const [actors, officer, radius] of [[people, false, .32], [officers, true, .33]]) {
    for (const actor of actors) {
      // A guest (guest-cast.js) is somebody real: a shot passes them by.
      if (actor.player || actor.guest || actor.gone) continue;
      // Health is also zero on hidden/retired actors. Only an actual
      // body stays solid, for as long as its owner keeps it in the scene.
      const bodyOnly=Boolean(actor.dead || actor.contactActor?.dead);
      if (!bodyOnly && actor.health<=0) continue;
      const x=actor.x-origin.x, y=(actor.y || 0)+(actor.rideLift || 0)-origin.y, z=actor.z-origin.z;
      const along=Math.max(0,Math.min(nearest,x*direction.x+y*direction.y+z*direction.z));
      if((x-along*direction.x)**2+(y-along*direction.y)**2+(z-along*direction.z)**2>9)continue;
      let contact;
      const body=poseFor?.(actor);
      if(body){
        for(const part of body){
          const hit=cylinder(origin,direction,part.base,part.up,part.length,part.radius,contact?.distance ?? nearest);
          if(hit)contact={distance:hit.distance,zone:part.zone,part:shotPart(part.bone,(hit.height-part.inset)/part.span)};
        }
      }else contact=actorContact(origin, direction, actor, radius, nearest);
      if (!contact || contact.distance >= nearest) continue;
      nearest = contact.distance;
      hit = { actor, officer, bodyOnly, ...contact };
    }
  }
  return hit;
}

const shotPoint = (origin, ray, distance) => ({
  x:origin.x+ray.x*distance,y:origin.y+ray.y*distance,z:origin.z+ray.z*distance,
});

// Trace from the pavement to a point INSIDE a room. The normal street
// test treats the entire footprint as opaque. Only exclude the host wall
// at the opening itself, leaving pillars and neighbouring buildings intact.
export function streetRoomLine(view,origin,target,streetBlocked) {
  if(!view || view.privateRoom || view.partitioned)return null;
  const dx=target.x-origin.x,dy=target.y-origin.y,dz=target.z-origin.z;
  const range=Math.hypot(dx,dy,dz);
  if(!(range>.01))return null;
  const ray={x:dx/range,y:dy/range,z:dz/range};
  const span=roomShotSpan(view,origin,ray,range);
  if(!span || span.wall || span.fixture<=range || !span.enter && !span.startsInside)return null;
  const door=shopDoorShot(view,origin,ray,range);
  if(door && !door.id)return null;
  const wall=view.front?.building;
  if(span.enter){
    const near=span.start-span.enter.grace;
    const aperture=wall?[wall]:[];
    const blocked=(x,y,z)=>{
      const d=(x-origin.x)*ray.x+(y-origin.y)*ray.y+(z-origin.z)*ray.z;
      return streetBlocked(x,y,z,d>=near?aperture:[]);
    };
    if(shotObstruction(origin,ray,span.start,blocked,.25)<span.start)return null;
  }
  const panes=span.panes;
  if(span.enter?.id)panes.push(span.enter);
  if(door?.id)panes.push(door);
  return {ray,panes};
}

/** Trace successive stretches of street and furnished room through window openings. */
export function traceShopShot(origin, ray, range, {views, people, officers, streetBlocked, step, occupants = roomOccupants, poseFor}) {
  const doorHits = views.map(view=>shopDoorShot(view,origin,ray,range)).filter(Boolean);
  const leaf = doorHits.reduce((first,hit)=>!hit.id ? Math.min(first,hit.distance) : first,Infinity);
  const result = traceShotRooms(origin,ray,Math.min(range,leaf),views,people,officers,streetBlocked,step,occupants,poseFor);
  result.solid ||= leaf<=result.distance;
  result.panes.push(...doorHits.filter(hit=>hit.id && hit.distance<=result.distance));
  return result;
}

function traceShotRooms(origin, ray, range, views, people, officers, streetBlocked, step, occupants, poseFor) {
  const spans = views.map(view=>roomShotSpan(view,origin,ray,range))
    .filter(span=>span && (span.startsInside || span.enter)).sort((a,b)=>a.start-b.start);
  const panes = [];
  let cursor = 0, last = null;
  function street(end, next) {
    const start = shotPoint(origin,ray,cursor);
    const hit = nearestShotActor(start,ray,end-cursor,people,officers.filter(officer=>!officer.room),poseFor);
    const limit = hit?.distance ?? end-cursor;
    const blocked = (x,y,z) => {
      const distance = (x-origin.x)*ray.x+(y-origin.y)*ray.y+(z-origin.z)*ray.z;
      const buildings = [];
      if (last && distance-last.distance<=last.grace) buildings.push(last.view.front?.building);
      if (next && next.distance-distance<=next.grace) buildings.push(next.view.front?.building);
      return streetBlocked(x,y,z,buildings);
    };
    const distance = shotObstruction(start,ray,limit,blocked,step);
    const point = shotPoint(start,ray,distance);
    const solid = distance<limit || limit>0 && blocked(point.x,point.y,point.z);
    return hit && !solid ? {...hit,distance:cursor+distance,panes} : {distance:cursor+distance,panes,solid};
  }
  for (const span of spans) {
    if (span.start<cursor) continue;
    if (span.start>cursor) {
      const result=street(span.start,span.enter);
      if (result.actor || result.solid) return result;
    }
    if (span.enter?.id) panes.push(span.enter);
    const start = shotPoint(origin,ray,span.start);
    const stop = Math.min(span.fixture,span.end);
    const hit = nearestShotActor(start,ray,stop-span.start,people.concat(occupants(span.view)),
      officers.filter(officer=>officer.room===span.view),poseFor);
    const reached = hit ? span.start+hit.distance : stop;
    panes.push(...span.panes.filter(pane=>pane.distance<=reached));
    if (hit) return {...hit,distance:span.start+hit.distance,panes,view:span.view};
    if (span.fixture<=span.end || !span.exit) return {distance:stop,panes,solid:span.fixture<=span.end || span.wall};
    if (span.exit.id) panes.push(span.exit);
    cursor=span.end;last=span.exit;
  }
  return street(range,null);
}
