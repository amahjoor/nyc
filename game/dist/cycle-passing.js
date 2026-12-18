import {cyclePullout} from './cycle-links.js';

// Offset a rider's existing wheel track, in metres along its surveyed
// block. Both wheels and the rider use this one route until it merges.
function ramp(x){
  return x<=0?0:x>=1?1:x*x*(3-2*x);
}
export function passingOffset(pass,d){
  if(!pass)return 0;
  return pass.side*ramp((d-pass.start)/pass.out)*ramp((pass.end-d)/pass.back);
}

export function passingPoint(point,pass,d){
  const offset=passingOffset(pass,d);
  const slope=(passingOffset(pass,d+.04)-passingOffset(pass,d-.04))/.08;
  const {x,z,dx,dz}=point,stretch=Math.hypot(1,slope);
  return {x:x-dz*offset,z:z+dx*offset,dx:(dx-dz*slope)/stretch,dz:(dz+dx*slope)/stretch,stretch};
}

const sameLevel=(r,p)=>p && !p.gone && Math.abs((p.y??0)-r.y)<1.8;
function nearCar(car,x,z,t){
  const dx=Math.sin(car.angle||0),dz=Math.cos(car.angle||0);
  const width=car.identity?.asset?.design?.W??1.93;
  const length=car.identity?.asset?.design?.L??(car.type==='bus'?12:4.75);
  return Math.abs((x-car.x)*dz-(z-car.z)*dx)<width/2+.55 &&
    Math.abs((x-car.x)*dx+(z-car.z)*dz-(car.speed||0)*t)<length/2+1.12;
}

// At a corner a car may already be alongside the bicycle when the
// rider stops. There's no room for an ordinary gradual lane change.
// Check the low-speed turn against the rounded ends of each stopped
// vehicle, including the part of the curve that leads back into traffic.
export function rideAroundCar(r,ctx,riders,heightAt) {
  const near=p=>sameLevel(r,p) && p!==r && Math.abs(p.x-r.x)<21 && Math.abs(p.z-r.z)<21;
  const people=(ctx.people||[]).filter(near);
  if(near(ctx.player) && !['drive','passenger'].includes(ctx.player.mode))people.push(ctx.player);
  const others=riders.filter(near);
  const still=new Map(),moving=[];
  for(const c of ctx.cars){
    if(!sameLevel(r,c))continue;
    if(Math.abs(c.speed||0)>.13){
      if(Math.hypot(c.x-r.x,c.z-r.z)<21+Math.abs(c.speed)*6)moving.push(c);
    }else if(near(c)){
      const radius=(c.identity?.asset?.design?.W??1.93)*.5;
      const half=(c.identity?.asset?.design?.L??4.75)*.5-radius;
      still.set(c,{x:c.x,z:c.z,angle:c.angle,dx:Math.sin(c.angle||0),dz:Math.cos(c.angle||0),half,radius:radius+.54});
    }
  }
  if(!still.has(r.leader))return null;
  const speed=1.85;
  const link=cyclePullout(r,ctx,heightAt,({x,z},d)=>{
    for(const c of still.values()){
      const u=x-c.x,v=z-c.z,f=Math.max(-c.half,Math.min(c.half,u*c.dx+v*c.dz));
      if((u-f*c.dx)**2+(v-f*c.dz)**2<c.radius**2)return false;
    }
    const t=.7+d/speed;
    for(const c of moving){
      if(nearCar(c,x,z,0)||nearCar(c,x,z,t)||nearCar(c,x,z,t-.6)||nearCar(c,x,z,t+.6))return false;
    }
    for(const b of others){
      const u=x-b.x,v=z-b.z;
      if(u*u+v*v<1.96**2)return false;
      const f=u*Math.sin(b.heading)+v*Math.cos(b.heading);
      if(f>=0 && f<b.speed*(t+.65)+1.98 && Math.abs(u*Math.cos(b.heading)-v*Math.sin(b.heading))<1.08)return false;
    }
    for(const p of people)if((x-p.x)**2+(z-p.z)**2<1.05**2)return false;
    return true;
  });
  if(!link)return null;
  link.still=still;link.speed=speed;
  return link;
}

// Check the full outward, passing and return arcs. A slow rider takes
// longer than a fast one to clear an oncoming file. Include cars coming
// from behind and people standing beside the obstruction.
function clearPass(r,pass,ctx,riders,point,heightAt){
  const lane=r.edge.lane, speed=Math.min(pass.speed,Math.max(1.6,r.speed));
  const nearby=p=>p!==r && sameLevel(r,p) && Math.abs(p.x-r.x)<20 && Math.abs(p.z-r.z)<20;
  const people=(ctx.people||[]).filter(nearby);
  if(nearby(ctx.player))people.push(ctx.player);
  const others=riders.filter(b=>b!==r && sameLevel(r,b));
  const cars=(ctx.cars||[]).filter(c=>sameLevel(r,c) && Math.hypot(c.x-r.x,c.z-r.z)<20+Math.abs(c.speed||0)*4);
  const count=Math.ceil((pass.end-pass.start)/.36);
  for(let i=1;i<=count;i++){
    const d=pass.start+(pass.end-pass.start)*i/count;
    const {x,z}=passingPoint(point(r.edge,d),pass,d), y=heightAt(x,z,lane.level);
    if(y==null || Math.abs(y-r.y)>1.45 || ctx.blocked?.(x,z,y))return false;
    const fromCenter=(lane.both?lane.halfWidth*.52:0)+passingOffset(pass,d);
    // Outside the stripe, require actual riding surface. Don't escape
    // into a building, onto a sidewalk or off the side of a bridge.
    if(Math.abs(fromCenter)>lane.halfWidth-.36 && !ctx.rideable?.(x,z,y,lane))return false;
    const t=(d-pass.start)/speed;
    for(const p of people){
      if(Math.hypot(x-p.x,z-p.z)<.97)return false;
    }
    for(const b of others){
      const forward=(x-b.x)*Math.sin(b.heading)+(z-b.z)*Math.cos(b.heading);
      const side=(x-b.x)*Math.cos(b.heading)-(z-b.z)*Math.sin(b.heading);
      if(Math.abs(side)>=1.04 || forward< -1.98)continue;
      const sameDirection=Math.cos(b.heading-r.heading)>.8;
      if(sameDirection && b.speed>1 && forward<b.speed*t-2.1)continue;
      if(forward<=b.speed*(t+.65)+1.98)return false;
    }
    for(const c of cars){
      if(nearCar(c,x,z,t) || (c.speed && (nearCar(c,x,z,t+.45)||nearCar(c,x,z,Math.max(0,t-.45)))))return false;
    }
  }
  return true;
}

// Keep a stop line in lane distance, independent of the rider's speed.
// A single sample at a speed-dependent lookahead can miss a narrow post,
// or repeatedly start and stop as that sample moves back and forth.
export function scanCyclePath(r,ctx,riders,point,heightAt,red) {
  const lane=r.edge.lane,end=r.next?.start??lane.length;
  let first=Infinity,last=0;
  const inspect=d=>{
    const base=point(r.edge,d);
    const {x,z}=r.pass?passingPoint(base,r.pass,d):base;
    const y=heightAt(x,z,lane.level);
    return y==null || Math.abs(y-r.y)>2.5 || ctx.blocked?.(x,z,y);
  };
  const reach=Math.min(end,r.d+Math.max(4.2,2.7+r.speed*.6+r.speed*r.speed/8.4));
  for(let d=r.d+.36;d<=reach;d+=.51){
    if(!inspect(d))continue;
    first=d;
    let lo=Math.max(r.d,d-.51);
    for(let i=0;i<4;i++){
      const mid=(first+lo)/2;
      if(inspect(mid))first=mid;else lo=mid;
    }
    break;
  }
  if(r.pass)return first-.99;
  if(Number.isFinite(first)){
    last=first;
    while(last<end && last-first<7 && inspect(last+.42))last+=.42;
  }
  // A person crossing gets time to move. A parked vehicle, fallen bike
  // or someone staying in the lane can be passed if the route is clear.
  const base=point(r.edge,r.d);
  const consider=(p,w,len)=>{
    if(!sameLevel(r,p))return;
    const x=p.x-r.x,z=p.z-r.z,along=x*base.dx+z*base.dz;
    if(along<=0 || along>12 || Math.abs(x*base.dz-z*base.dx)>w)return;
    if(r.d+along-len>last+1 && Number.isFinite(first))return;
    first=Math.min(first,r.d+along-len);
    last=Math.max(last,r.d+along+len);
  };
  if(ctx.rideable && r.blockedTime>1.6 && r.walker && Math.hypot(r.walker.velocityX||0,r.walker.velocityZ||0,r.walker.walkSpeed||0)<.35)
    consider(r.walker,.93,.24);
  for(const p of riders)if(p.crash||p.abandoned)consider(p,.95,.8);
  for(const c of ctx.cars||[]){
    if(!c.parked && !c.destroyed && !(r.queued>2.7 && r.leader===c))continue;
    // A car stopped across the stripe has a much wider profile than
    // one parked parallel to it. Leave room for the corners in a turn.
    const heading=(c.angle??r.heading)-Math.atan2(base.dx,base.dz);
    const f=Math.abs(Math.cos(heading)),s=Math.abs(Math.sin(heading));
    const half=(c.identity?.asset?.design?.L??4.75)*.5;
    const width=(c.identity?.asset?.design?.W??1.93)*.5;
    consider(c,width*f+half*s+.48,half*f+width*s+.16);
  }
  if(!Number.isFinite(first))return Infinity;
  const room=first-r.d,stop=first-1.32;
  if(room<.8 || last>end-2.8 || red || r.crash)return stop;
  const prefer=lane.both?-1:lane.trafficSide;
  for(const width of (r.queued>2.7 && ctx.cars?.includes(r.leader)?[1.12,1.62,2.1,2.64,3.13]:[1.12,1.62,2.1])){
    const out=Math.min(4.6,room-.37),back=Math.min(4.4,end-last-.9);
    if(back<1.7)break;
    for(const side of [prefer,-prefer]){
      const pass={start:r.d,out,back,side:side*width,end:last+.78+back,
        speed:Math.min(r.cruise,Math.max(1.25,1.2*out/width))};
      if(!clearPass(r,pass,ctx,riders,point,heightAt))continue;
      r.pass=pass;
      return Infinity;
    }
  }
  return stop;
}
