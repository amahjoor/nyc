// A few light, free-standing objects share this response. The normal at
// the feet and the direction of a fall are independent so a second impact
// can push a chair on its side without swinging it through the pavement.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const models={
  chair:{kg:6.8,drag:3.6,tip:2.45,rebound:.23,spin:1.21},
  'cafe-table':{kg:22,drag:4.65,tip:4.28,rebound:.14,spin:.63},
  'patio-planter':{kg:88,drag:5.1,tip:8,rebound:.068,spin:.32},
  sandwichboard:{kg:9,drag:3.7,tip:2.72,rebound:.09,spin:1}
};

export function furnitureModel(kind){
  return models[kind];
}

export function pushFurniture(body,actor,vx,vz,nx,nz,vehicle,time){
  const model=models[body.kind],p=body.pose || {dx:0,dz:0,lift:0,tilt:0,air:0,vy:0,spin:0,yaw:0,twist:0};
  const relativeX=vx-(p.vx||0),relativeZ=vz-(p.vz||0);
  const closing=relativeX*nx+relativeZ*nz;
  if(body.half && !vehicle && !actor.transfer)return null;
  const overrun=vehicle && Math.hypot(vx,vz)>2.54;
  if(!overrun && closing < (vehicle ? .105:.23))return null;
  const kg=actor.mass || (vehicle?actor.identity?.performance?.kg||1550:79);
  const share=kg/(kg+model.kg);
  const launch=clamp(closing*share*(1+model.rebound),0,10.3);
  const across=clamp(relativeX*nz-relativeZ*nx,-launch,launch);
  p.vx=(p.vx||0)+nx*launch+nz*across*.21;
  p.vz=(p.vz||0)+nz*launch-nx*across*.21;
  let moment=across;
  if(vehicle && Number.isFinite(actor.angle) && launch>model.tip){
    // The bumper corner deflects loose objects out of the tyre path.
    // A central hit runs the piece over once it lies flat.
    const side=(body.x+p.dx-actor.x)*nz-(body.z+p.dz-actor.z)*nx;
    const push=clamp(side,-.73,.73)*launch*.52;
    p.vx+=nz*push;p.vz-=nx*push;
    moment+=push*1.84;
  }
  const limit=Math.max(1,Math.hypot(p.vx,p.vz)/10.3);
  p.vx/=limit;p.vz/=limit;
  p.twist=clamp((p.twist||0)+moment*model.spin,-8,8);
  if(p.tilt<.22 && (!actor.transfer || !p.restTilt)){
    p.nx=nx;p.nz=nz;
    p.restTilt=launch>model.tip || overrun && !body.half && closing>model.tip*.45?Math.PI/2:0;
    p.spin=p.restTilt?Math.min(11,2.8+launch*.59):0;
  }
  if(launch>model.tip)p.vy=Math.max(p.vy||0,Math.min(2.23,(launch-model.tip)*.21));
  p.settled=false;
  // A heavy box will stay under pressure from the bumper after the
  // first impact, even if it hits a second object almost immediately.
  if(overrun && body.half && launch>1.5)body.pushedBy=actor.id;
  if(!actor.transfer){
    p.actor=actor.id??'player';
    p.clearAt=time+(overrun?clamp(6.2/Math.max(1,Math.hypot(vx,vz))+.55,.81,2.93):.125);
  }
  body.pose=p;
  return closing<=0?1:1-(1-share)*(1+model.rebound);
}

// Integrate about the feet until the back hits the ground. The free
// flight and the angular bounce lose energy independently. Sweep both
// feet and backrest so a table can stop a chair half way through a fall.
export function stepFurniture(body,dt,contact,heightAt,transfer){
  const p=body.pose,model=models[body.kind];
  if(p.restTilt){
    p.spin+=12.7*Math.sin(p.tilt)*dt;
  }
  let tilt=clamp(p.tilt+p.spin*dt,0,p.restTilt);
  if(tilt>=p.restTilt && p.spin>0){
    p.spin=p.spin>2.15?-p.spin*model.rebound:0;
  }
  let dx=p.dx+p.vx*dt,dz=p.dz+p.vz*dt;
  const x=body.x+dx,z=body.z+dz,r=body.radius;
  const y=body.y+p.lift,reach=Math.sin(tilt)*body.height;
  let hit=body.loaded && (contact(x,z,r,y) ||
    (reach>r*.4 && contact(x+p.nx*reach,z+p.nz*reach,r,y+Math.cos(tilt)*body.height)));
  if(body.half && body.loaded && !hit){
    const ax=body.half*body.tx,az=body.half*body.tz;
    hit=contact(x+ax,z+az,r,y) || contact(x-ax,z-az,r,y);
  }
  if(hit){
    const other=hit.body;
    const shifting=models[other?.kind] && (transfer(hit,p,model.kg) ||
      other.pose && Math.hypot(other.pose.vx,other.pose.vz)>.2);
    if(!hit.nx && !hit.nz){dx=p.dx;dz=p.dz;p.vx=p.vz=0;}
    const inward=p.vx*hit.nx+p.vz*hit.nz;
    if(inward<0){
      const bounce=1+model.rebound;
      p.vx-=inward*hit.nx*bounce;
      p.vz-=inward*hit.nz*bounce;
      p.twist*=.46;
      dx=p.dx+p.vx*dt;dz=p.dz+p.vz*dt;
    }
    if(tilt>p.tilt){
      tilt=p.tilt;
      if(shifting)p.spin*=.83;
      else {
        p.restTilt=p.tilt;
        p.spin=0;
      }
    }
  }
  p.dx=dx;p.dz=dz;
  if(body.loaded){
    // Preserve any curb offset baked into the source mesh and let a
    // falling object briefly clear a step instead of following it down.
    const offset=heightAt(body.x+dx,body.z+dz)-heightAt(body.x,body.z);
    p.air=Math.max(0,p.air+(p.groundOffset||0)-offset);
    p.groundOffset=offset;
  }
  p.vy-=dt*9.81;
  p.air=Math.max(0,p.air+p.vy*dt);
  if(!p.air && p.vy<0)p.vy=p.vy<-1.2?-p.vy*model.rebound:0;
  p.tilt=tilt;
  p.lift=(p.groundOffset||0)+r*Math.sin(tilt)+p.air;
  p.yaw+=p.twist*dt;
  p.twist*=Math.exp(-(p.air ? .48:4.4)*dt);
  const speed=Math.hypot(p.vx,p.vz);
  const friction=p.air ? .28*speed:model.drag+.38*speed;
  const k=Math.max(0,1-friction*dt/Math.max(.0001,speed));
  p.vx*=k;p.vz*=k;
  if(!p.air && !p.vy && Math.abs(p.twist)<.05 && speed*k<.045 && p.tilt===p.restTilt && !p.spin){
    p.vx=p.vz=p.twist=0;
    p.settled=true;
  }
}
