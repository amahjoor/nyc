import * as THREE from './vendor/three.module.min.js';
import { roomPoint, roomLocal, roomRayDistance, DOOR, WINDOW_SILL, WINDOW_HEAD, WINDOW_JAMB } from './room.js';

const frustum=new THREE.Frustum(), matrix=new THREE.Matrix4();

// A nearby door is eligible for interaction even when walking parallel to
// the wall. Bring in the chase camera only when the view crosses the door.
// Leave the actual threshold continuous, including a backwards step out.
export function doorwayFraming(player,room,yaw) {
  if(!room)return Infinity;
  const dx=player.x-room.x,dz=player.z-room.z, distance=Math.hypot(dx,dz);
  const x=Math.sin(yaw),z=Math.cos(yaw);
  const crossing=Math.abs(x*room.nx+z*room.nz);
  const miss=Math.abs(dx*z-dz*x);
  const aim=THREE.MathUtils.smoothstep(crossing,.24,.8)*
    (1-THREE.MathUtils.smoothstep(miss,.53,1.57));
  const outside=Math.abs(dx*room.nx+dz*room.nz);
  return distance+(1-aim)*THREE.MathUtils.smoothstep(outside,.08,.36)*4.4;
}

// When taking a station, keep the requested orbit if the whole motion
// will fit. Otherwise find the closest open view of it. Sample at the
// mounting point only, so a passerby cannot drag the camera along.
function trainingOrbit(room,set,yaw,focus,slope,ray,bounds,hit){
  const {spot,view}=set;
  const margin=.155;
  const people=[...view.actors||[],...view.visitors||[]]
    .filter(p=>!p.gone && !p.escape && !p.reaction)
    .map(p=>roomLocal(room,p.x,p.z));
  ray.origin.set(spot.a,focus,spot.b);
  let best=-Infinity,offset=0;
  for(let i=0;i<=24;i++){
    const delta=Math.ceil(i/2)*.221*(i%2?-1:1),angle=yaw+delta;
    const x=-Math.sin(angle),z=-Math.cos(angle);
    const db=-x*room.nx-z*room.nz,da=x*room.tx+z*room.tz-(room.skew||0)*db;
    ray.direction.set(da,slope,db);
    const scale=ray.direction.length();
    ray.direction.divideScalar(scale);
    bounds.min.set(-room.width/2+margin,.13,margin);
    bounds.max.set(room.width/2-margin,(room.ceiling||3.1)-margin,room.depth-margin);
    let back=ray.intersectBox(bounds,hit)?Math.min(2.72,ray.origin.distanceTo(hit)/scale):0;
    for(const t of room.things){
      if(!t.solid || t===set.machine)continue;
      const low=t.y||0;
      if(low+t.h+margin<focus+Math.min(0,slope*back))continue;
      bounds.min.set(t.a-t.w/2-margin,low-margin,t.b-t.d/2-margin);
      bounds.max.set(t.a+t.w/2+margin,low+t.h+margin,t.b+t.d/2+margin);
      if(ray.intersectBox(bounds,hit))back=Math.min(back,ray.origin.distanceTo(hit)/scale);
    }
    for(const {a,b} of people){
      const d=(a-spot.a)*da+(b-spot.b)*db;
      if(d>.23 && d<back+.23 && focus+d*slope<1.96 &&
          Math.abs((a-spot.a)*db-(b-spot.b)*da)<.48)back=Math.min(back,d-.31);
    }
    // Avoid looking from inside the rack or through the heavy bag.
    const front=Math.cos(angle-spot.angle);
    if(front<-.64 && ['heavyBag','cableStation','barbellRack','dumbbells'].includes(set.machine.shape))
      back*=.54;
    const score=Math.min(back,2.45)-Math.abs(delta)*.325;
    if(score>best){best=score;offset=delta;}
    if(best>=2.45-Math.abs(delta)*.325)break;
  }
  return offset;
}

// A continuous orbit for walking, waiting and reaching across the counter.
// Only geometry limits the boom. A passerby can cross in front of the
// player without changing the camera, and controls never switch lenses.
export function createRoomCamera(){
  const ray=new THREE.Ray(),bounds=new THREE.Box3(),hit=new THREE.Vector3();
  let lastRoom=null,reach=0,tilt=0,work=0;
  let training=null,requested=0,assist=0,correction=0;
  let chair,shoulder=1,company=0,duel=0;
  return function update(camera,room,p,yaw,centre,vertical,dt,seat,working=false,workout=null,listener=null){
    const stairs=room.stairs;
    const sameStairs=stairs && (room.venue?lastRoom?.place===room.place:lastRoom?.property===room.property);
    const changed=lastRoom!==room && !sameStairs;
    if(changed){tilt=0;work=0;company=0;duel=0;chair=null;}
    lastRoom=room;
    // Raise the same orbit over the worktop for the duration of a shift.
    // Switching stations, hand poses and tickets never changes its direction.
    work=THREE.MathUtils.damp(work,working?1:0,6,dt);
    tilt=THREE.MathUtils.clamp(tilt+(vertical||0),-.5,.65);
    const gap=Math.hypot(room.a,room.b),inside=THREE.MathUtils.smoothstep(gap,.72,1.98);
    // A bench, mat or reformer moves the subject below the standing
    // axis. Lower the target smoothly without taking away the orbit.
    const bench=workout && ['weightBench','reformer'].includes(workout.machine.shape);
    const mat=workout && ['push','climber'].includes(workout.drill.id);
    const floorWork=(bench || mat)?workout.blend:0;
    centre=THREE.MathUtils.lerp(centre,mat ? .265 : .532,floorWork);
    const floor=room.floor??p.y,focus=p.y-floor+THREE.MathUtils.lerp(1.45,centre+.14+.51*work,inside);
    const pad=.134,b=Math.max(pad,room.b),skew=room.skew||0;
    const mounted=workout?.spot && workout.view?workout.blend:0;
    let slope=.18+tilt+.39*work+.322*floorWork+(seat?.bed?.lean||0)*.405;
    if(mounted){
      if(training!==workout || Math.abs(yaw-requested)>.137){
        const centre=mat ? .405:bench ? .672:1.08+workout.spot.up;
        requested=yaw;
        assist=trainingOrbit(room,workout,yaw,centre,.18+tilt+(mat || bench ? .322 : 0),ray,bounds,hit);
        if(training!==workout)correction=assist;
        training=workout;
      }
      correction=THREE.MathUtils.damp(correction,assist,9,dt);
      yaw+=correction*mounted;
    }else training=null;
    const sin=Math.sin(yaw),cos=Math.cos(yaw);
    // A centred view hides the face opposite the player. Pick the open
    // shoulder once per chair, then ease out of it when looking away.
    let facing=0;
    if(listener && !mounted && !working){
      const x=listener.x-p.x,z=listener.z-p.z,d=Math.max(.1,Math.hypot(x,z));
      facing=THREE.MathUtils.smoothstep((x*sin+z*cos)/d,.65,.98)*(seat?.weight??1);
      if(chair!==(seat||listener) && facing>.01){
        chair=seat||listener;
        const origin={x:p.x,y:p.y+1.19,z:p.z};
        const space=side=>roomRayDistance(room,origin,
          ray.direction.set(-sin-side*cos*.68,.28,-cos+side*sin*.68).normalize(),2.46);
        shoulder=space(1)+.09>=space(-1)?1:-1;
      }
    }else if(!seat)chair=null;
    company=THREE.MathUtils.damp(company,facing,8,dt);
    // Open up the angle as the other person closes to arm's length.
    // The same collision ray still limits the orbit in a tight aisle.
    duel=THREE.MathUtils.damp(duel,listener && !seat?facing:0,8,dt);
    slope+=company*.118+duel*.18;
    const side=THREE.MathUtils.lerp((.146+.143*work)*inside*(1-mounted),(.68+.42*duel)*shoulder,company);
    const dx=-sin-side*cos,dz=-cos+side*sin;
    const db=-dx*room.nx-dz*room.nz,da=dx*room.tx+dz*room.tz-skew*db;
    const onStair=stairs && b>room.depth;
    if(onStair){
      const blend=THREE.MathUtils.smoothstep(b,stairs.start-.63,stairs.start+.36)*
        (1-THREE.MathUtils.smoothstep(b,stairs.turn-.32,stairs.turn+.65));
      const climbing=(room.a-stairs.mid)*stairs.side>=0?1:-1;
      slope+=blend*(db*climbing*stairs.rise*.39/stairs.run-.045);
    }
    ray.origin.set(room.a-skew*(b-room.b),focus,b);
    ray.direction.set(da,slope,db);
    const scale=ray.direction.length();
    ray.direction.divideScalar(scale);
    // The radiator, blind cords and pleats project in front of the
    // residential window frame. Keep the near plane on their room side.
    const front=room.style==='residence'?(room.panoramic?.245:.356):pad;
    const lift=onStair?p.y-floor:0;
    const gallery=room.core?.gallery;
    const upper=room.core?.design==='cube' && !room.downstairs && room.arc==null;
    const half=upper?room.core.span/2:room.width/2;
    bounds.min.set(-half+pad,Math.min(lift,room.core?.entryY??lift)+pad,Math.min(b,front));
    bounds.max.set(half-pad,lift+(room.ceiling||3.1)-pad,(upper?room.core.span:stairs?.end??room.depth)-pad);
    let back=ray.intersectBox(bounds,hit)?Math.min(2.72,hit.distanceTo(ray.origin)/scale,Math.max(.025,gap*1.4)):0;
    if(company)back=Math.min(back,2.72-company*.77);
    if(room.arc!=null)back=Math.min(back,1.69);
    if(room.downstairs && slope>0)back=Math.min(back,Math.max(0,(room.core.entryY-.46-focus)/slope));
    if(gallery && !room.onFlight && slope>0)
      back=Math.min(back,Math.max(0,(((room.deck||0)+1)*gallery.rise-.37-focus)/slope));
    for(const t of stairs?.solids??(room.core&&room.deck?room.core.upper:room.things)){
      if(!t.solid || t===seat?.fixture || t===workout?.machine)continue;
      const low=t.y||0;
      if(low+t.h+pad<focus+Math.min(0,slope*back)||low-pad>focus+Math.max(0,slope*back))continue;
      bounds.min.set(t.a-t.w/2-pad,low-pad,t.b-t.d/2-pad);
      bounds.max.set(t.a+t.w/2+pad,low+t.h+pad,t.b+t.d/2+pad);
      if(bounds.containsPoint(ray.origin)){back=0;break;}
      if(ray.intersectBox(bounds,hit))back=Math.min(back,hit.distanceTo(ray.origin)/scale);
    }
    if(stairs && b+Math.max(0,db)*back>stairs.start){
      // Keep the eye below the next run and above the treads even if
      // the player looks steeply up or down the flights.
      for(let d=.075;d<=back+.074;d+=.075){
        const t=Math.min(back,d),z=b+db*t;
        const height=focus+slope*t;
        const sign=z>=stairs.turn?Math.sign(lift):((room.a+da*t-stairs.mid)*stairs.side>=0?1:-1);
        const foot=sign*stairs.rise*.5*THREE.MathUtils.clamp((z-stairs.start)/stairs.run,0,1);
        if(height<foot+.17 || height>foot+stairs.rise-.35){back=Math.max(.025,t-.075);break;}
      }
    }
    // Pull in before an obstruction and ease back out after passing it.
    reach=changed||back<reach?back:THREE.MathUtils.damp(reach,back,10,dt);
    const x=p.x-room.nx*(b-room.b),z=p.z-room.nz*(b-room.b);
    // When the wall shortens the boom, stay above the cook's head.
    const close=mounted*(1-THREE.MathUtils.smoothstep(reach,.41,2.19));
    const rise=Math.max(work*(1-THREE.MathUtils.smoothstep(reach,.14,1.21))*inside,close);
    const eye=focus+slope*reach+Math.max(0,2.59-focus-slope*reach)*rise;
    camera.position.set(x+dx*reach,floor+eye,z+dz*reach);
    const lead=1.44*(1-THREE.MathUtils.smoothstep(reach,.23,1.67))*(1-mounted);
    const offset=side*reach*(.82-.62*company)-.22*duel*shoulder;
    camera.lookAt(x+sin*lead-cos*offset,floor+focus-(.083+tilt+.31*work)*lead,z+cos*lead+sin*offset);
    camera.near=.025;camera.fov=57+15*close;camera.updateProjectionMatrix();
  };
}

// A solid partition hides a window only if the projection of all four
// corners lies inside that one wall. Leave the view intact through gaps,
// over short walls and whenever the eye is against the partition itself.
function behindPartition(walls,eye,y,head,a0,b0,a1,b1){
  for(const wall of walls){
    const across=wall.w>wall.d;
    const depth=across?eye.b:eye.a, delta=(across?wall.b:wall.a)-depth;
    if(Math.abs(delta)<.16)continue;
    const t0=delta/((across?b0:a0)-depth), t1=delta/((across?b1:a1)-depth);
    if(!(t0>0 && t0<1 && t1>0 && t1<1))continue;
    const t=Math.max(t0,t1),base=wall.y||0;
    if(y+(-.1-y)*t<base+.025 || y+(head-y)*t>base+wall.h-.025)continue;
    const center=across?wall.a:wall.b,span=(across?wall.w:wall.d)*.5-.025;
    const from=across?eye.a:eye.b;
    if(Math.abs(from+((across?a0:b0)-from)*t0-center)<span &&
       Math.abs(from+((across?a1:b1)-from)*t1-center)<span)return true;
  }
  return false;
}

// A long wall can straddle every plane separately while missing the
// frustum at a corner. Clip its aperture in two coordinates (distance
// along the opening and height) so every surviving point satisfies all
// six planes together. A clipped quad has at most ten vertices.
const apertureA=new Float64Array(24),apertureB=new Float64Array(24);
const vertex=new THREE.Vector4();
function inFrame(ax,az,bx,bz,low,high,bounds,padding){
  let src=apertureA,dst=apertureB,n=8;
  src[0]=0;src[1]=low;src[2]=1;src[3]=low;
  src[4]=1;src[5]=high;src[6]=0;src[7]=high;
  for(const plane of frustum.planes){
    const {x,y,z}=plane.normal;
    const along=x*(bx-ax)+z*(bz-az),offset=x*ax+z*az+plane.constant+padding;
    let a=src[n-2],h=src[n-1],d=offset+along*a+y*h,count=0;
    for(let i=0;i<n;i+=2){
      const b=src[i],k=src[i+1],next=offset+along*b+y*k;
      if((d<0)!==(next<0)){
        const t=d/(d-next);
        dst[count++]=a+t*(b-a);dst[count++]=h+t*(k-h);
      }
      if(next>=0){dst[count++]=b;dst[count++]=k;}
      a=b;h=k;d=next;
    }
    if(!count)return false;
    const swap=src;src=dst;dst=swap;n=count;
  }
  if(bounds)for(let i=0;i<n;i+=2){
    const u=src[i];
    vertex.set(ax+u*(bx-ax),src[i+1],az+u*(bz-az),1).applyMatrix4(matrix);
    if(vertex.w<.04){
      bounds.min.set(-1,-1);bounds.max.set(1,1);
      break;
    }
    bounds.expandByPoint(vertex.multiplyScalar(1/vertex.w));
  }
  return true;
}

// Include the lower part of the doorway and both returns on a corner lot.
// Only the street instance batches need the union of all visible openings.
export function seesStreet(view,camera,bounds=null) {
  if(view.liftCab)return false;
  const {plan:r,floor}=view, eye=camera.position;
  if(r.core)return r.core.design!=='cube' || eye.y>floor+r.core.entryY-.49;
  const local=roomLocal(r,eye.x,eye.z), half=r.width/2;
  // Mirrors can see outside even when the eye is turned to the back.
  // Apartments and showrooms can have higher windows than store glass.
  const ceiling=view.premises?r.ceiling:3.05;
  const head=view.premises?ceiling:WINDOW_HEAD+.075;
  if((view.privateRoom && !view.premises) || r.style==='salon' || !Number.isFinite(floor) ||
      local.b<.07 || local.b>r.depth || Math.abs(local.a)>half-.04 ||
      eye.y<floor || eye.y>floor+ceiling)return true;
  if(r.style==='homeGarage')return false;
  camera.updateMatrixWorld();
  matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(matrix);
  // Both ends of the pane are known. At a distance leave a centimetre
  // for rounding, keeping the wider guard around near-plane crossings
  // and private interiors where the openings are only estimates.
  const near=Math.min(local.b,half-Math.abs(local.a))<.2;
  const padding=(near || view.premises) ? .035 : .01;
  function possible(a0,b0,a1,b1,sill=-.1){
    const [ax,az]=roomPoint(r,a0,b0),[bx,bz]=roomPoint(r,a1,b1);
    if(!inFrame(ax,az,bx,bz,floor+sill,floor+head,bounds,padding))return false;
    return !view.premises || !r.walls?.length ||
      !behindPartition(r.walls,local,eye.y-floor,head,a0,b0,a1,b1);
  }
  // Private premises can have floor-to-ceiling glazing. In a street
  // shop only the door reaches the floor. Stop at the solid end posts
  // that bound the real glass. Include narrow mullions and retain the
  // frustum padding even on the last sliver of a pane.
  const sill=view.premises?-.1:WINDOW_SILL-.035,front=view.premises?0:.04;
  const jamb=view.premises?0:WINDOW_JAMB;
  const span=Math.max(DOOR/2,half-jamb);
  let visible=possible(-span,front,span,front,sill);
  if(!view.premises && (bounds || !visible) && possible(-DOOR/2,front,DOOR/2,front))visible=true;
  for(const edge of r.returns||[]){
    if(!bounds && visible)break;
    const a=edge.side*half;
    const inset=edge.length>.49?jamb:0;
    if(possible(a,inset,a,edge.length-inset,sill))visible=true;
  }
  return visible;
}

// Crop only the frustum used to compact outdoor instance buffers. Leave the
// render camera, indoor geometry, street simulation and shadow padding alone.
// Secondary views (especially the mirrors in salons) need the full street.
export function createShopLens(){
  const bounds=new THREE.Box2(),projectionMatrix=new THREE.Matrix4();
  const lens={projectionMatrix,matrixWorldInverse:null};
  return (view,camera)=>{
    if(!view?.group || view.privateRoom || view.premises || view.liftCab || view.plan.style==='salon')return null;
    const r=view.plan,{a,b}=roomLocal(r,camera.position.x,camera.position.z);
    let distance=b;
    // The chase camera can be backed against a solid side wall.
    for(const edge of r.returns||[])distance=Math.min(distance,r.width/2-edge.side*a);
    if(distance<.2)return null;
    bounds.makeEmpty();
    if(!seesStreet(view,camera,bounds))return camera;
    // Include the reveals and door jambs even at oblique angles.
    const pad=.035+.055/distance;
    const left=Math.max(-1,bounds.min.x-pad),right=Math.min(1,bounds.max.x+pad);
    const bottom=Math.max(-1,bounds.min.y-pad),top=Math.min(1,bounds.max.y+pad);
    const w=right-left,d=top-bottom;
    if(!(w>0 && d>0))return null;
    if(w*d>=3.95)return camera;
    projectionMatrix.set(2/w,0,0,-(right+left)/w, 0,2/d,0,-(top+bottom)/d, 0,0,1,0, 0,0,0,1);
    projectionMatrix.multiply(camera.projectionMatrix);
    lens.matrixWorldInverse=camera.matrixWorldInverse;
    return lens;
  };
}

// Occluded objects can still cast shadows. Reuse the last complete street
// shadow maps until a window comes back into view. Keep all light objects,
// the player's own equipment, and people, who share both sides of the wall.
export function renderEnclosedShop(gfx,view,rooms,exterior) {
  const map=gfx.renderer.shadowMap, auto=map?.autoUpdate, dirty=map?.needsUpdate;
  const hidden=[];
  function hide(root){
    if(root?.visible){root.visible=false;hidden.push(root);}
  }
  try{
    if(map){map.autoUpdate=false;map.needsUpdate=false;}
    for(const root of exterior)hide(root);
    for(const other of rooms)if(other!==view && !(view.plan?.venue && other===view.lobby))hide(other.group);
    gfx.render();
  }finally{
    for(const root of hidden)root.visible=true;
    if(map){map.autoUpdate=auto;map.needsUpdate=dirty;}
  }
}

// A narrow pole directly behind a pedestrian can force the damped camera
// closer than the avatar's shoulders. Look round that pole on the same side
// until it clears. This only moves the lens, never the movement yaw.
export function streetShoulder(eye,p,fx,fz,blocked,state){
  const span=Math.hypot(eye.x-p.x,eye.z-p.z);
  if(span>=.78 && !(state.shoulderHeld && span<1.52 && blocked(p.x-.60*fx,p.z-.60*fz,.60))){
    state.shoulderHeld=false;
    return 0;
  }
  state.shoulderHeld=true;
  const first=state.shoulderSide||1;
  for(const angle of [.42,.77,1.13,1.39]){
    for(const side of [first,-first]){
      const c=Math.cos(angle),s=Math.sin(angle)*side;
      const x=fz*s-fx*c,z=-fx*s-fz*c;
      let clear=true;
      for(let i=1;i<=4;i++){
        const d=.328*i;
        if(blocked(p.x+d*x,p.z+d*z,d)){clear=false;break;}
      }
      if(!clear)continue;
      state.shoulderSide=side;
      eye.x=p.x+1.312*x;eye.z=p.z+1.312*z;
      return .87;
    }
  }
  // In a genuinely tight corner, keep the lens inside the free space
  // and aim past the head. The caller clips the back of the jacket.
  return 1.66;
}
