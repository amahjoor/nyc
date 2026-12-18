// Nearby cyclists follow the directed DOT network. Junction connectors join the
// offset wheel tracks of two blocks which share a mapped intersection.
import * as THREE from './vendor/three.module.min.js';
import { receiveImpulse, stepImpulse } from './character-physics.js';
import { bicyclePaint } from './bicycle-model.js';
import { bikeGeometry, createBikeParts } from './bikes.js';
import { MAX_BIKES } from './shared-scene.js';
import { streetFrustum } from './street-instances.js';
import { streetShadows } from './street-shadows.js';
import { cycleBalance, PEDAL_PERIOD } from './cycling.js';
import {cyclePoint as point,cycleExit,onCycleLink} from './cycle-links.js';
import { passingOffset, passingPoint, rideAroundCar, scanCyclePath } from './cycle-passing.js';
import { vehicleAspect, stopDistance } from './signal-plan.js';

// Only consult the intersection at the approaching end of this block. An
// overpass never inherits the signal belonging to the road beneath it.
function intersectionLimit(r,context,dt) {
  const {edge}=r, remaining=edge.lane.length-r.d;
  if(remaining>32 || edge.lane.level!==13 || r.bridge)return Infinity;
  const end=point(edge,edge.lane.length);
  if(r.signalEdge!==edge || r.signalSource!==context.junctions){
    let dist=Infinity;
    r.signalEdge=edge;r.signalSource=context.junctions;r.signal=null;
    const x=edge.junction?edge.junction[0]/10:end.x,z=edge.junction?edge.junction[1]/10:end.z;
    for(const j of context.junctions||[]){
      if(!j.plan)continue;
      const gap=Math.hypot(j.x-x,j.z-z);
      if(gap<dist && gap<(edge.junction?10:18)){r.signal=j;dist=gap;}
    }
  }
  const nearest=r.signal;
  if(!nearest || r.cleared===nearest)return Infinity;
  const group=Math.abs(Math.cos(Math.atan2(end.dx,end.dz)-nearest.plan.axis))>Math.cos(.61)?0:1;
  const crossing=edge.reverse?edge.lane.entry:edge.lane.exit;
  const toLine=crossing>0 ? remaining-crossing :
    remaining+(nearest.x-end.x)*end.dx+(nearest.z-end.z)*end.dz-stopDistance(nearest.plan,group);
  if(toLine<-.6){r.cleared=nearest;return Infinity;}
  const {aspect}=vehicleAspect(nearest.plan,group,context.time);
  if(aspect==='green'){r.wait=0;return Infinity;}
  if(aspect==='yellow' && toLine<r.speed*r.speed/7+.6){r.cleared=nearest;return Infinity;}
  if(aspect==='stop' && toLine<.24 && r.speed<.25){
    r.wait+=dt;
    if(r.wait>=1){r.cleared=nearest;return Infinity;}
  }
  return Math.min(Math.sqrt(5*Math.max(0,toLine)),Math.max(0,toLine)*2.2);
}

function riderLimit(r,context,riders,dx,dz) {
  let limit=Infinity;
  let pedestrianLimit=Infinity,walker=null,leader=null;
  function yieldTo(other,width,spacing,pedestrian=false){
    if(!other || other===r || other.gone || Math.abs(r.y-(other.y??0))>1.8)return;
    const x=other.x-r.x,z=other.z-r.z,along=x*dx+z*dz;
    if(along<=0 || along>18)return;
    const cross=x*dz-z*dx+passingOffset(r.pass,r.d+along)-passingOffset(r.pass,r.d);
    if(Math.abs(cross)>width){
      if(!pedestrian || Math.abs(cross)>5 || r.speed<.6)return;
      const vx=other.velocityX??Math.sin(other.heading||0)*(other.walkSpeed||0);
      const vz=other.velocityZ??Math.cos(other.heading||0)*(other.walkSpeed||0);
      const closing=r.speed-vx*dx-vz*dz;
      if(closing<=0)return;
      const t=along/closing;
      if(t>1.8 || Math.abs(cross+(vx*dz-vz*dx)*t)>width)return;
    }
    const target=Math.max(0,along-spacing)*1.15;
    if(target<limit){limit=target;leader=other;}
    if(pedestrian && target<pedestrianLimit){pedestrianLimit=target;walker=other;}
  }
  for(const other of riders)yieldTo(other,.86,2.35);
  for(const car of context.cars||[]){
    // Stop far enough back to steer round a door or the rear bumper.
    // At a wheel's length even a fully clear adjacent lane is useless.
    const stationary=Math.abs(car.speed||0)<.3;
    // The tangent to a tight bend can point through a bumper while
    // the wheels clear it. Resume normal yielding as soon as it moves.
    const prev=r.bridge?.still?.get(car);
    if(prev && Math.abs(car.speed||0)<.14 && car.angle===prev.angle &&
       (prev.x-car.x)**2+(prev.z-car.z)**2<.01)continue;
    yieldTo(car,1.39,stationary?5.62:3.65);
    if(Math.abs(car.speed||0)<1 || Math.abs(r.y-(car.y??0))>1.8)continue;
    const x=car.x-r.x,z=car.z-r.z,gap=x*dx+z*dz,cross=x*dz-z*dx;
    if(gap<2||gap>16||Math.abs(cross)>18)continue;
    const vx=Math.sin(car.angle)*car.speed,vz=Math.cos(car.angle)*car.speed,lateral=vx*dz-vz*dx;
    if(Math.abs(lateral)<1)continue;
    const t=-cross/lateral,at=gap+t*(vx*dx+vz*dz);
    if(t>0 && t<2.2 && at>0 && Math.abs(at-r.speed*t)<3.8)limit=Math.min(limit,Math.max(0,at-3.4)*.62);
  }
  for(const person of context.people||[])yieldTo(person,.83,1.4,!person.gone && !person.cycling);
  if(context.player?.mode!=='drive' && context.player?.mode!=='passenger')
    yieldTo(context.player,.88,1.6,!context.player?.mode || context.player.mode==='walk' || context.player.mode==='skate');
  if(r.leader!==leader)r.queued=0;
  r.leader=leader;
  r.waitingForWalker=pedestrianLimit<r.cruise && pedestrianLimit<=limit;
  if(r.walker!==walker)r.blockedTime=0;
  r.walker=walker;
  return limit;
}

function nearestAlong(lane,focus) {
  let closest=Infinity,d=0;
  for(let i=1;i<lane.points.length;i++){
    const a=lane.points[i-1],b=lane.points[i],len=lane.cumulative[i]-lane.cumulative[i-1];
    if(!len)continue;
    const t=Math.max(0,Math.min(1,((focus.x-a[0])*(b[0]-a[0])+(focus.z-a[1])*(b[1]-a[1]))/(len*len)));
    const gap=Math.hypot(a[0]+t*(b[0]-a[0])-focus.x,a[1]+t*(b[1]-a[1])-focus.z);
    if(gap<closest){closest=gap;d=lane.cumulative[i-1]+len*t;}
  }
  return d;
}

export function createBikeTraffic({scene,index,heightAt,appearance,onDisplaced,onCrash,onBell,capacity=14,random=Math.random}) {
  const riders=[],bicycles=[],figures=[],matrix=new THREE.Object3D(),meshes=[];
  // A peer may simulate more cyclists than this device spawns locally.
  const slots=Math.max(capacity,MAX_BIKES);
  const parts=createBikeParts(scene,slots);
  const paint=bicyclePaint();
  for(const personal of [false,true]){
    const mesh=new THREE.InstancedMesh(bikeGeometry(personal,true,false),paint,slots);
    mesh.name=personal?'Commuter bicycles':'Citi Bike riders';mesh.count=0;
    streetShadows(mesh,.025);
    mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;scene?.add(mesh);meshes.push(mesh);
  }
  let counter=0,spawnIn=0,origin=null;
  function spawn(focus,context){
    const pool=[...index.within({minX:focus.x-125,maxX:focus.x+125,minZ:focus.z-125,maxZ:focus.z+125})];
    if(!pool.length)return;
    const hours=context.hours??12, target=Math.min(capacity,hours<6||hours>=23?4:hours<10||hours>=16&&hours<20?14:10);
    const cold=!origin || Math.hypot(focus.x-origin.x,focus.z-origin.z)>180;
    origin={x:focus.x,z:focus.z};
    for(let tries=0;tries<target*6 && riders.length<target;tries++){
      const lane=pool[Math.floor(random()*pool.length)];
      if(lane.length<8)continue;
      const edge=lane.edges[Math.floor(random()*lane.edges.length)],near=nearestAlong(lane,focus);
      const lo=Math.max(2,near-120),hi=Math.min(lane.length-2,near+120);
      const along=lo+random()*(hi-lo),d=edge.reverse?lane.length-along:along;
      const p=point(edge,d),gap=Math.hypot(p.x-focus.x,p.z-focus.z),y=heightAt(p.x,p.z,lane.level);
      if(gap<(cold?14:40) || gap>130 || y==null || Math.abs(y-(focus.y??0))>12 ||
        riders.some(r=>Math.hypot(r.x-p.x,r.z-p.z)<9) || context.blocked?.(p.x,p.z,y))continue;
      const id=++counter,cruise=3.45+random()*2.7;
      riders.push({id,edge,d,x:p.x,z:p.z,y,heading:Math.atan2(p.dx,p.dz),speed:cruise,cruise,
        look:appearance(id,p.x,p.z),style:id%3===0?0:1,pedal:random(),wheel:0,wait:0,bridge:null,cleared:null});
    }
  }
  function afterImpact(r,dt,ctx){
    const bike=r.crash;
    if(r.reaction){
      bike.lean=Math.min(1.34,bike.lean+dt*3.8);
      stepImpulse(r,dt,(actor,x,z)=>ctx.blocked?.(x,z,actor.y)?{x:actor.x,z:actor.z}:{x,z},
        actor=>heightAt(actor.x,actor.z,r.edge.lane.level)??bike.y);
    }else{
      const dx=bike.x-r.x,dz=bike.z-r.z,gap=Math.hypot(dx,dz);
      if(gap>.18){
        r.heading=Math.atan2(dx,dz);const distance=Math.min(1.2*dt,gap);
        r.x+=dx*distance/gap;r.z+=dz*distance/gap;r.y=heightAt(r.x,r.z,r.edge.lane.level)??bike.y;
        r.returnTime+=dt;
      }else{
        bike.lean=Math.max(0,bike.lean-dt*1.9);
        if(!bike.lean){
          Object.assign(r,{x:bike.x,y:bike.y,z:bike.z,heading:bike.heading,crash:null,footDown:1,bank:0,balanceHeading:bike.heading});
        }
      }
    }
  }
  function step(r,dt,ctx){
    if(r.crash){afterImpact(r,dt,ctx);return;}
    const hit=ctx.contactCar?.(r.x,r.z,r.y);
    if(hit && Math.abs(hit.car.speed)>3.2){
      const car=hit.car,vx=Math.sin(car.angle)*car.speed,vz=Math.cos(car.angle)*car.speed;
      const closing=(vx-r.speed*Math.sin(r.heading))*hit.nx+(vz-r.speed*Math.cos(r.heading))*hit.nz;
      if(closing>2.6){
        r.crash={x:r.x,y:r.y,z:r.z,heading:r.heading,lean:0};r.returnTime=0;
        onCrash?.(r,car);
        receiveImpulse(r,vx*.35+hit.nx*1.4,vz*.35+hit.nz*1.4,{fall:true,lift:1.7,rest:.8});
        r.speed=0;afterImpact(r,dt,ctx);return;
      }
    }
    let direction=r.bridge?onCycleLink(r.bridge,r.bridge.d):point(r.edge,r.d);
    const endDistance=r.edge.lane.length-r.d;
    r.retryIn=Math.max(0,(r.retryIn||0)-dt);
    if(!r.bridge && endDistance<28 && (r.next===undefined || r.next===null&&!r.retryIn)){
      r.next=cycleExit(r,index,ctx,heightAt);r.retryIn=1.2;
    }
    if(r.pass && (r.bridge || r.d>=r.pass.end))r.pass=null;
    const trafficLimit=riderLimit(r,ctx,riders,direction.dx,direction.dz);
    const line=intersectionLimit(r,ctx,dt);
    r.queued=r.leader && line>=r.cruise && trafficLimit<.75 && Math.abs(r.leader.speed||0)<.3?
      (r.queued||0)+dt:0;
    if(r.queued>2.8 && line===Infinity && r.speed<.2 && !r.pass && !r.bridge?.still &&
       r.queued>=(r.retryAt??0) && ctx.rideable && ctx.cars?.includes(r.leader)){
      r.retryAt=r.queued+.9+r.id%4*.1;
      const link=rideAroundCar(r,ctx,riders,heightAt);
      if(link){
        r.bridge=link;r.next=undefined;r.queued=0;r.surfaceCheck=0;
        direction=link.a;
      }
    }
    if(!r.queued)r.retryAt=0;
    r.surfaceCheck=(r.surfaceCheck||0)-dt;
    if(r.surfaceCheck<=0){
      if(r.bridge){
        const probe=onCycleLink(r.bridge,r.bridge.d+1.17);
        const floor=heightAt(probe.x,probe.z,r.edge.lane.level);
        r.stopAt=floor==null || Math.abs(floor-r.y)>2.5 || ctx.blocked?.(probe.x,probe.z,floor)?r.d:Infinity;
      }else r.stopAt=scanCyclePath(r,ctx,riders,point,heightAt,line<r.cruise);
      r.obstructed=Number.isFinite(r.stopAt);
      r.surfaceCheck=.22+(r.id%5)*.016;
    }
    const room=Math.max(0,r.stopAt-r.d);
    const bend=r.bridge?.speed??(r.next?Math.sqrt(r.next.speed**2+5*Math.max(0,r.next.start-r.d)):Infinity);
    const pathLimit=Math.min(Math.sqrt(7*room),room*2.4,r.pass?.speed??r.cruise,line,bend,
      r.next===null?Math.max(0,endDistance-.55)*1.5:Infinity);
    const desired=Math.min(pathLimit,trafficLimit);
    r.bellCooldown=Math.max(0,(r.bellCooldown||0)-dt);
    r.blockedTime=r.waitingForWalker && trafficLimit<pathLimit ? (r.blockedTime||0)+dt : 0;
    const sudden=r.blockedTime && r.blockedTime<=dt && r.speed>3.3 && trafficLimit<r.speed*.56 &&
      (trafficLimit<.5 || Math.hypot(r.walker.velocityX||0,r.walker.velocityZ||0,r.walker.walkSpeed||0)>.6);
    if((sudden || r.blockedTime>1+(r.id%4)*.15) && !r.bellCooldown){
      onBell?.(r,Boolean(sudden && r.walker===ctx.player));r.bellCooldown=7+r.id%5;
    }
    if(r.bridge?.still && r.bridge.d===0){
      const yaw=Math.atan2(direction.dx,direction.dz)-r.heading;
      const turn=Math.atan2(Math.sin(yaw),Math.cos(yaw)),step=dt*2.8;
      if(Math.abs(turn)>step){
        r.speed=0;r.heading+=Math.sign(turn)*step;
        cycleBalance(r,r.heading,0,dt);
        return;
      }
    }
    const braking=sudden?8.5:4.6;
    r.speed+=Math.max(-braking*dt,Math.min(1.55*dt,desired-r.speed));
    if(r.waitingForWalker && trafficLimit<.04)r.speed=0;
    let travel=Math.min(room,r.speed*dt);
    if(r.pass)travel/=passingPoint(direction,r.pass,r.d).stretch;
    for(let steps=0;travel>0 && steps<4;steps++){
      if(r.bridge){
        const c=r.bridge,available=c.length-c.d,advance=Math.min(travel,available);
        c.d+=advance;travel-=advance;direction=onCycleLink(c,c.d);
        if(advance>=available-1e-7){
          r.edge=c.edge;r.d=c.arrive;r.bridge=null;r.next=undefined;r.cleared=null;r.wait=0;
          r.surfaceCheck=0;r.stopAt=Infinity;
        }
        continue;
      }
      const remaining=Math.max(0,(r.next?.start??r.edge.lane.length)-r.d),advance=Math.min(travel,remaining);
      r.d+=advance;travel-=advance;direction=point(r.edge,r.d);
      if(remaining-advance>.00001)break;
      const link=r.next||cycleExit(r,index,ctx,heightAt);
      if(!link){r.next=null;r.speed=0;break;}
      r.bridge=link;r.next=undefined;r.surfaceCheck=0;r.pass=null;
    }
    if(r.pass)direction=passingPoint(direction,r.pass,r.d);
    const y=heightAt(direction.x,direction.z,r.edge.lane.level);
    if(y!=null){r.x=direction.x;r.z=direction.z;r.y=y;}
    if(r.speed>.04)r.heading=Math.atan2(direction.dx,direction.dz);
    cycleBalance(r,r.heading,r.speed,dt);
    r.wheel+=r.speed*dt/(.345*((r.look.height||1.76)/1.76));
    r.pedal+=dt*Math.min(1.55,r.speed/4.3);
  }
  function abandon(r) {
    r.crash??={x:r.x,y:r.y,z:r.z,heading:r.heading,lean:1.34};
    r.abandoned=true;r.speed=0;
  }
  function take(bike) {
    const r=bike.owner, i=riders.indexOf(r);
    if(i<0)return false;
    riders.splice(i,1);
    const slot=bicycles.indexOf(bike);
    if(slot>=0)bicycles.splice(slot,1);
    if(!r.abandoned)onDisplaced?.(r);
    return true;
  }
  // The final camera follows the simulation step. Build the render
  // batches only once that view is known. Contacts and traffic always
  // have the complete bicycles and riders lists.
  const sight=streetFrustum(),center=new THREE.Vector3();
  let replicas=null;
  function clearDraw(){
    parts.reset();
    for(const mesh of meshes)mesh.count=0;
  }
  function submit(camera,light,hidden){
    clearDraw();
    sight.look(camera,light);
    let drawn=0;
    function draw(x,y,z,angle,personal,scale,wheel,pedal,lean){
      if(drawn>=slots || !sight.visible(center.set(x,y+.65*scale,z),2.6*scale,1.7*scale,hidden))return;
      const mesh=meshes[personal?1:0];
      matrix.scale.setScalar(scale);matrix.position.set(x,y,z);
      matrix.rotation.set(0,angle,lean,'YXZ');matrix.updateMatrix();
      mesh.setMatrixAt(mesh.count++,matrix.matrix);
      parts.draw(x,y,z,angle,wheel,pedal*2*Math.PI/PEDAL_PERIOD,scale,lean);
      drawn++;
    }
    if(replicas){
      for(const [x,y,z,angle,personal,scale,pedal] of replicas)draw(x,y,z,angle,personal,scale,pedal,pedal,0);
    }else{
      for(const {x,y,z,angle,personal,owner:r} of bicycles){
        draw(x,y,z,angle,personal,(r.look.height||1.76)/1.76,r.wheel,r.pedal,r.crash?.lean??r.bank??0);
      }
    }
    for(const mesh of meshes)if(mesh.count)mesh.instanceMatrix.needsUpdate=true;
  }
  return {riders,bicycles,figures,meshes,take,submit,clearDraw,update(focus,dt,context={}){
    figures.length=0;bicycles.length=0;
    replicas=context.visible?context.networkBikes:null;
    if(!context.visible){spawnIn=0;return;}
    if(replicas){riders.length=0;return;}
    for(let i=riders.length-1;i>=0;i--)if(Math.hypot(riders[i].x-focus.x,riders[i].z-focus.z)>165)riders.splice(i,1);
    spawnIn-=dt;
    if(spawnIn<=0){spawn(focus,context);spawnIn=.85;}
    // Cap substeps so signal stops and wheel tracks stay stable on slow frames.
    let remaining=Math.min(.5,dt);
    while(remaining>1e-6){const slice=Math.min(remaining,1/30);for(const r of riders)if(!r.abandoned)step(r,slice,context);remaining-=slice;}
    for(const r of riders){
      const bike=r.crash||r,lean=r.crash?.lean??0;
      bicycles.push({id:'rider-bike-'+r.id,x:bike.x,y:bike.y,z:bike.z,angle:bike.heading,personal:Boolean(r.style),owner:r});
      r.leaveBike??=()=>abandon(r);
      const phase=r.pedal*2*Math.PI/PEDAL_PERIOD;
      if(r.abandoned)continue;
      if(r.crash){
        const returning=Math.hypot(bike.x-r.x,bike.z-r.z)>.18;
        figures.push({contactActor:r,x:r.x,y:r.y,z:r.z,heading:r.heading,look:r.look,reaction:r.reaction,clip:r.reaction?.clip||(returning?'walk':'pickUp'),
          time:r.reaction?.time??(returning?r.returnTime:(1.34-lean)/1.9),stride:returning?1:0,phase:r.returnTime*5,
          downUntil:r.reaction?.fall && !r.reaction.recover?Infinity:0});
        continue;
      }
      figures.push({contactActor:r,x:r.x,y:r.y,z:r.z,heading:r.heading,look:r.look,
        clip:r.footDown===1?'cycleStop':'cycle',from:r.footDown>0&&r.footDown<1?'cycleStop':null,
        fade:r.footDown,fromTime:r.pedal,time:r.pedal,cycling:true,phase});
    }
  }};
}
