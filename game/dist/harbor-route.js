// A common timetable lets the islands, shoreline and people on the boat
// see the same sailing. Times are real seconds. Points use city metres.
// https://www.nps.gov/elis/planyourvisit/directions.htm
const TAU=Math.PI*2;
const wrap=(n,len)=>(n%len+len)%len;
const lerp=(a,b,t)=>a+(b-a)*t;
const turn=(a,b,t)=>a+(wrap(b-a+Math.PI,TAU)-Math.PI)*t;
const step=t=>t*t*(3-2*t);
const gap=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const direction=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const shifted=(p,angle,d)=>({x:p.x+Math.sin(angle)*d,z:p.z+Math.cos(angle)*d});
export const HEADWAY=120, BOATS=7, DWELL=36;
export const CIRCUIT=HEADWAY*BOATS;
const TURN=13, BACK_IN=21;

function landing(id,name,at,edgeX,edgeZ,nx,nz){
  const edge={x:edgeX,z:edgeZ},angle=Math.atan2(nx,nz);
  const berth=shifted(edge,angle,15.8);
  return {id,name,at,edge,angle,berth,board:shifted(edge,angle,-3.2),
    approach:shifted(berth,angle,52)};
}

export const LANDINGS=[
  landing('battery','The Battery',0,-1305.7,2330,-.82,.57),
  landing('liberty','Liberty Island',344,-3890.4,3731.15,-.56,-.83),
  landing('ellis','Ellis Island',560,-3142.59,2856.8,.705,.709),
];

export function ferryDestination(stop){
  return {name:stop.name+' · Harbor Line',...stop.board,exact:true,borough:'Manhattan',
    type:'Ferry landing',ferryStop:stop.id};
}

// Shorten the handles at tight corners to keep the hull out of the seawall.
// Resampling by distance avoids an unintended stop at every waypoint.
function fairway(start,end,bends){
  const points=[start.berth,shifted(start.berth,start.angle,92),
    ...bends.map(([x,z])=>({x,z})),end.approach];
  const controls=points.map((p,i)=>{
    const a=points[i-1],b=points[i+1];
    if(!a)return {angle:start.angle,handle:31};
    if(!b)return {angle:direction(a,p),handle:gap(a,p)/3};
    const angle=turn(direction(a,p),direction(p,b),.5);
    return {angle,handle:Math.min(gap(a,p),gap(p,b))*.37};
  });
  const table=[{...start.berth,angle:start.angle,s:0}];
  for(let i=1;i<points.length;i++){
    const a=points[i-1],d=points[i],c0=controls[i-1],c1=controls[i];
    const b=shifted(a,c0.angle,c0.handle),c=shifted(d,c1.angle,-c1.handle);
    const count=Math.max(36,Math.ceil(gap(a,d)/4));
    for(let j=1;j<=count;j++){
      const t=j/count,u=1-t;
      const value=(a,b,c,d)=>u*u*u*a+3*u*t*(u*b+t*c)+t*t*t*d;
      const slope=(a,b,c,d)=>u*u*(b-a)+2*t*u*(c-b)+t*t*(d-c);
      const p={x:value(a.x,b.x,c.x,d.x),z:value(a.z,b.z,c.z,d.z),
        angle:Math.atan2(slope(a.x,b.x,c.x,d.x),slope(a.z,b.z,c.z,d.z))};
      const last=table.at(-1);
      p.s=last.s+gap(last,p);table.push(p);
    }
  }
  // Cap speed where the heading changes rapidly, then propagate the
  // acceleration and braking limits along the whole channel. Stretch
  // the resulting run to meet the timetable exactly.
  const last=table.at(-1),duration=(end.at||CIRCUIT)-start.at-DWELL-BACK_IN-TURN;
  const reachable=(v,d)=>Math.sqrt(v*v+2*.82*d);
  table[0].v=0;table[0].t=0;
  for(let i=1;i<table.length;i++){
    const a=table[i-1],b=table[i],d=b.s-a.s;
    const bend=Math.abs(wrap(b.angle-a.angle+Math.PI,TAU)-Math.PI)/d;
    b.v=Math.min(17,Math.sqrt(1.08/bend),reachable(a.v,d));
  }
  last.v=0;
  for(let i=table.length-2;i>0;i--){
    const a=table[i],b=table[i+1];
    a.v=Math.min(a.v,reachable(b.v,b.s-a.s));
  }
  for(let i=1;i<table.length;i++){
    const a=table[i-1],b=table[i];
    b.t=a.t+2*(b.s-a.s)/(a.v+b.v);
  }
  const scale=last.t/duration;
  return {last,position(time){
    const t=time*scale;
    let lo=0,hi=table.length-1;
    while(hi>lo+1){const mid=(lo+hi)>>1;if(table[mid].t<t)lo=mid;else hi=mid;}
    const a=table[lo],b=table[hi],dt=t-a.t,v=lerp(a.v,b.v,dt/(b.t-a.t));
    const u=dt*(a.v+v)*.5/(b.s-a.s);
    return {x:lerp(a.x,b.x,u),z:lerp(a.z,b.z,u),angle:turn(a.angle,b.angle,u),speed:v*scale};
  }};
}

const [battery,liberty,ellis]=LANDINGS;
const lanes=[
  fairway(battery,liberty,[[-1970,2820],[-2860,3270],[-3640,3250],[-3980,3330],[-4050,3480]]),
  fairway(liberty,ellis,[[-3860,3440],[-3580,3230],[-3110,3170],[-2910,3100],[-2880,2980],[-2950,2900]]),
  fairway(ellis,battery,[[-2950,3020],[-2680,3000],[-2140,2670],[-1600,2340]]),
];

export function harborPosition(time,index=0){
  const local=wrap(time-index*HEADWAY,CIRCUIT);
  const leg=local<liberty.at?0:local<ellis.at?1:2;
  const here=LANDINGS[leg],next=LANDINGS[(leg+1)%3];
  const phase=local-here.at,lane=lanes[leg];
  const eta=(next.at||CIRCUIT)-local;
  const state={index,from:here,to:next,eta,at:null,speed:0,remaining:0};
  if(phase<DWELL)return {...state,...here.berth,angle:here.angle,at:here,remaining:DWELL-phase};
  // Stop, swing the stern toward the gangway, then back in gently.
  if(eta<=BACK_IN){
    const t=eta/BACK_IN;
    return {...state,...shifted(next.berth,next.angle,52*step(t)),angle:next.angle,speed:-52*6*t*(1-t)/BACK_IN};
  }
  if(eta<=TURN+BACK_IN){
    const t=1-(eta-BACK_IN)/TURN;
    return {...state,...next.approach,angle:turn(lane.last.angle,next.angle,step(t))};
  }
  return {...state,...lane.position(phase-DWELL)};
}

export function nextDeparture(time,stop){
  const since=wrap(time-stop.at,HEADWAY);
  const wait=since<DWELL-4?0:HEADWAY-since;
  const index=wrap(Math.round((time-stop.at+wait-(wait?0:since))/HEADWAY),BOATS);
  return {index,wait,remaining:wait?0:DWELL-since};
}

export function deckPoint(ship,across,along){
  const c=Math.cos(ship.angle),s=Math.sin(ship.angle);
  return {x:ship.x+c*across+s*along,z:ship.z-s*across+c*along};
}

export function deckHeight(along){
  const stair=Math.min(1,Math.max(0,(along+12.05)/3.3));
  return 1.23+2.4*stair;
}
