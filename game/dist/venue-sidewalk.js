import {walkTowards} from './pedestrian-motion.js';

// Counter guests use a room actor. A paying visitor already belongs to
// the pavement crowd. Pass the same face, exchange and dispute to either
// representation exactly once, at the last step of the exit route.
export function crossThreshold(source,walker){
  const d=source.venueDuel;
  if(!d || d.phase!=='leaving')return;
  if(walker!==source){
    delete source.venueDuel;
    for(const key of ['shopIdentity','socialContact','exchange','voiceKey','name','bold','hp'])
      if(source[key]!=null)walker[key]=source[key];
  }
  d.actor=walker;d.phase='waiting';d.outFor=0;d.near=0;
  Object.assign(walker,{venueDuel:d,robbery:null,state:'wait',clip:'walk',fear:null,mad:0,escape:null});
}

export function waitOutside(p,dt,player,nearby,allowed){
  const d=p.venueDuel;
  if(!d?.goal){
    const room=d.view.lobby?.plan||d.view.plan;
    const side=d.seed%2?1:-1;
    // Stay on this stretch of sidewalk. If a news box or a parked car
    // blocks the preferred side, try the other side of the same doorway.
    for(const step of [1.94,-1.94,1.23,-1.23]){
      const dx=side*step*room.tx,dz=side*step*room.tz;
      if(allowed(p.x+dx,p.z+dz) && allowed(p.x+dx*.5,p.z+dz*.5)){
        d.goal={x:p.x+dx,z:p.z+dz};break;
      }
    }
    d.goal??={x:p.x,z:p.z};
  }
  d.outFor+=dt;
  const gap=Math.hypot(d.goal.x-p.x,d.goal.z-p.z);
  if(d.outFor<2.8 && gap>.16 && !d.engage){
    walkTowards(p,d.goal.x,d.goal.z,Math.min(gap,dt*1.54),nearby,allowed,nearby,dt);
    return;
  }
  p.steerX=p.steerZ=0;
  const aim=player??d.view.plan;
  const angle=Math.atan2(aim.x-p.x,aim.z-p.z)-p.heading;
  p.heading+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*9));
  d.stopped=true;
}
