// Both walk-in customers and the room's regular cast need the same
// wall and furniture constraints while a collision is playing out.
import {stepImpulse} from './character-physics.js';
import {crossesFixture,roomLocal,roomPoint,walkRoom} from './room.js';

// A wall or tabletop catches a falling shoulder. Keep the initial
// impulse, but let the torso turn into the nearest available space.
// Choose once so a recovering body never flips between sides.
function roomForFall(room,actor,hit){
  const {x,z,heading=0}=actor;
  const origin=roomLocal(room,x,z),fixture=actor.backToSeat?.seat.fixture;
  const toward=heading+Math.atan2(hit.side,hit.forward);
  const side=room.width/2-.36*Math.hypot(1,room.skew||0);
  const scale=(actor.look?.height||1.76)/1.76;
  let best=-Infinity,turn=toward;
  for(let i=0;i<16;i++){
    const angle=toward+Math.ceil(i/2)*(i%2?1:-1)*Math.PI/8;
    const dx=Math.sin(angle),dz=Math.cos(angle);
    // Keep the head, shoulders and trailing legs together as the pelvis
    // slides. In a tight booth prefer a clear torso over extended feet.
    function reach(step,count){
      for(let n=count;n>0;n--){
        const end=roomLocal(room,x+dx*n*step,z+dz*n*step);
        if(Math.abs(end.a)<=side && end.b>=.36 && end.b<=room.depth-.36 &&
           !room.things.some(t=>t.solid && t!==fixture && crossesFixture(origin,end,t,.18)))return n;
      }
      return 0;
    }
    const front=reach(.19*scale,5),back=reach(-.2*scale,3);
    const score=front+.41*back+Math.cos(angle-toward);
    if(score>best){
      turn=angle;best=score;
      const db=-dx*room.nx-dz*room.nz,da=dx*room.tx+dz*room.tz-(room.skew||0)*db;
      const head=front*.19*scale,feet=back*.2*scale;
      hit.roomSpan={da,db,offset:(head-feet)/2,radius:(head+feet)/2,fixture};
    }
    if(front===5 && back===3)break;
  }
  hit.side=Math.sin(turn-heading);hit.forward=Math.cos(turn-heading);
}

// Sweep the fallen body against a padded box. The possible separating
// axes are the two faces of the box and the normal of the body segment.
// Return the first contact so the remaining momentum slides along its edge.
function catchFixture(room,span,from,to){
  const va=to.a-from.a,vb=to.b-from.b;
  if(!span || !span.radius || Math.abs(va)+Math.abs(vb)<1e-7)return;
  const {da,db,offset,radius,fixture}=span;
  const a=from.a+da*offset,b=from.b+db*offset;
  let stop=1,normal;
  for(const thing of room.things){
    if(!thing.solid || thing===fixture)continue;
    const x=thing.a-a,y=thing.b-b,w=thing.w*.5+.18,d=thing.d*.5+.18;
    const ea=w+Math.abs(da)*radius,eb=d+Math.abs(db)*radius;
    if(Math.abs(x)>ea+Math.abs(va) || Math.abs(y)>eb+Math.abs(vb))continue;
    let enter=-Infinity,leave=stop,na,nb;
    function overlaps(gap,speed,extent,u,v){
      if(Math.abs(speed)<1e-9)return Math.abs(gap)<=extent;
      const sign=speed>0?1:-1;
      const first=(gap-sign*extent)/speed;
      leave=Math.min(leave,(gap+sign*extent)/speed);
      if(first>enter){enter=first;na=-sign*u;nb=-sign*v;}
      return enter<=leave;
    }
    if(!overlaps(x,va,ea,1,0) || !overlaps(y,vb,eb,0,1) ||
       !overlaps(x*db-y*da,va*db-vb*da,w*Math.abs(db)+d*Math.abs(da),db,-da) ||
       enter<0 || enter>=stop)continue;
    stop=enter;
    const nn=na*(room.skew||0)-nb;
    const length=Math.hypot(na,nn);
    normal={nx:(na*room.tx+nn*room.nx)/length,nz:(na*room.tz+nn*room.nz)/length};
  }
  if(!normal)return;
  const t=Math.max(0,stop-1e-5);
  const [x,z]=roomPoint(room,from.a+t*va,from.b+t*vb);
  return {x,z,hit:normal};
}

export function stepRoomInjury(view, actor, dt) {
  if (!actor.reaction) return false;
  const room = view.plan, reaction = actor.reaction;
  // The same clearance matters for a standing worker between a
  // counter and the back bar. Pick the fall axis once, before moving.
  if(!reaction.age && reaction.fall)roomForFall(room,actor,reaction);
  stepImpulse(actor,dt,(person,x,z)=>{
    const from=roomLocal(room,person.x,person.z), to=roomLocal(room,x,z);
    // The guest starts inside their own chair's footprint. Ejecting
    // them from that box can push them straight into the opposite table.
    const moved=walkRoom(room,from.a,from.b,to.a-from.a,to.b-from.b,.20,person.backToSeat?.seat.fixture);
    // Include the shoulder and the falling upper body in the wall
    // constraint. The head can travel almost a metre beyond the pelvis.
    const heading=person.heading||0,c=Math.cos(heading),s=Math.sin(heading);
    const span=reaction.fall ? Math.sin(reaction.angle||0)*Math.max(0,1-(reaction.recover||0)/.9) : 0;
    const dx=span*(s*(reaction.forward||0)+c*(reaction.side||0));
    const dz=span*(c*(reaction.forward||0)-s*(reaction.side||0));
    const skew=room.skew||0,db=-dx*room.nx-dz*room.nz,da=dx*room.tx+dz*room.tz-skew*db;
    const side=room.width/2-.35*Math.hypot(1,skew);
    const a=Math.max(-side-Math.min(0,da),Math.min(side-Math.max(0,da),moved.a));
    const b=Math.max(.35-Math.min(0,db),Math.min(room.depth-.35-Math.max(0,db),moved.b));
    if(reaction.roomSpan && !reaction.recover){
      const stopped=catchFixture(room,reaction.roomSpan,from,{a,b});
      if(stopped)return stopped;
    }
    const [wx,wz]=roomPoint(room,a,b);
    let hit;
    if(a!==moved.a){
      const n=Math.sign(a-moved.a)/Math.hypot(1,skew);
      hit={nx:n*(room.tx+skew*room.nx),nz:n*(room.tz+skew*room.nz)};
    }else if(b!==moved.b){
      const n=Math.sign(moved.b-b);
      hit={nx:n*room.nx,nz:n*room.nz};
    }
    return {x:wx,z:wz,hit};
  },()=>view.floor);
  actor.clip = reaction.clip;
  actor.time = reaction.time;
  if (!actor.reaction && !actor.dead) {
    actor.state = actor.backToSeat ? (actor.visit?'shopping':null) : 'flee';
    if (actor.escape) actor.escape.path = null;
  }
  return true;
}
