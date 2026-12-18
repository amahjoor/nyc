import {stairFlight} from './stair-flight.js';

// Local a follows increasing facade U. Positive b points away from the
// windows. Inside and outside flights pass each other in plan with enough
// headroom for someone standing on either flight.
const depth=1.78, pad=.82, lane=.79, gate=.76;
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const normal={x:0,y:1,z:0};

export function fireEscape(wall,left,span,levels,cornice=0){
  const {tx,tz}=wall,scale=wall.length/(wall.to-wall.from);
  const mid=(left+span*.5-wall.from)*scale;
  const a=span*scale*.5,b=depth*.5;
  const inset=Math.min(pad,a*.4);
  const first=levels[0];
  const landings=levels.map(h=>h-first);
  // Keep a regular rung pitch with the bottom above foot traffic.
  const rungs=clamp(Math.round((first-2.54)/.285),2,16);
  const deck={
    id:'escape:'+Math.round((wall.x+mid*tx)*100)+':'+Math.round((wall.z+mid*tz)*100),
    kind:'escape',x:wall.x+mid*tx+tz*b,z:wall.z+mid*tz-tx*b,
    tx,tz,a,b,scale,left,rise:first,y:first,landings,guard:1,
    run:a-inset,ladder:-a+inset*.58,rungs,drop:rungs*.285,
    flights:landings.slice(1).map((next,i)=>{
      const sign=i%2?-1:1, count=Math.ceil((next-landings[i])/.215);
      return {from:landings[i],to:next,sign,count,angle:Math.atan2(tx*sign,tz*sign),
        b:-sign*lane*.5,run:2*(a-inset)/count,rise:(next-landings[i])/count};
    })
  };
  // Only fit a roof ladder where the parapet actually meets a flat
  // landing. A short wall of a courtyard may have open air behind it.
  const rise=wall.top-levels.at(-1);
  if(wall.roofHeight && rise>=1.35 && rise<=8.3){
    const end=landings.length%2?-1:1;
    const u=end*(a-inset*.48);
    const top=(along,inset)=>wall.roofHeight(wall.x+tx*(mid+along)-tz*inset,wall.z+tz*(mid+along)+tx*inset);
    const y=top(u,.73);
    if(Number.isFinite(y) && Math.abs(y-wall.top)<.18 &&
        [[0,.12],[0,1.12],[-.4,.73],[.4,.73]].every(([da,v])=>Math.abs(top(u+da,v)-y)<.15)){
      deck.exit={a:u,h:y-first,lip:Math.max(.3,.32*cornice+.075),
        steps:Math.max(0,Math.round((y-levels.at(-1)-2)/.285)),
        lastRung:Math.floor((y-levels.at(-1)-.16)/.285)};
    }
  }
  return deck;
}

// The visible treads and the foot contact use exactly the same pitch,
// end pads, lane centres and elevations. No second set of guessed stairs.
export function fitEscape(d,box,beam,iron){
  const {a,b,run,ladder,scale}=d;
  const u=s=>d.left+(s+a)/scale;
  const slab=(x0,x1,y0,y1,z0,z1)=>box(u(x0),u(x1),y0,y1,z0,z1,iron);
  const bar=(x0,y0,z0,x1,y1,z1,r)=>beam(u(x0),y0,z0,u(x1),y1,z1,r,iron);
  const rail=(x0,x1,y)=>{
    for(const h of [.49,.99])slab(x0,x1,y+h,y+h+.036,depth-.018,depth+.018);
    const n=Math.ceil((x1-x0)/.17);
    for(let k=0;k<=n;k++){
      const x=x0+(x1-x0)*k/n;
      slab(x-.013,x+.013,y,y+.998,depth-.013,depth+.013);
    }
  };
  for(let i=0;i<d.landings.length;i++){
    const y=d.rise+d.landings[i];
    for(const end of [-a,run]){
      slab(end,end+a-run,y-.065,y,.06,depth);
      for(const z of [.11,b,depth-.038])slab(end,end+a-run,y-.12,y-.065,z-.036,z+.036);
    }
    const last=i===d.flights.length;
    // An outside grate on the bottom and top floors leaves the entire
    // width available to turn, with an opening only for the flight.
    if(i===0 || last){
      const side=i===0 || i%2===1 ? 1 : -1;
      const start=b+side*lane*.5-.378;
      for(let k=0;k<9;k++)slab(-run,run,y-.06,y,start+k*.087,start+k*.087+.053);
      for(const z of [start,start+.74])slab(-run,run,y-.12,y-.05,z,z+.033);
      if(!i)rail(ladder+gate/2,a,y);
      else rail(-a,a,y);
    }else{
      rail(-a,-run,y);rail(run,a,y);
    }
    for(const x of [-a,a]){
      for(const h of [.49,.99])slab(x-.023,x+.023,y+h,y+h+.037,.05,depth+.014);
      for(let k=1;k<=10;k++)slab(x-.015,x+.015,y,y+1,k*.165-.015,k*.165+.015);
      bar(x,y-.89,0,x,y-.1,depth,.058);
    }
    const f=d.flights[i];
    if(!f)continue;
    const z=b+f.b,to=d.rise+f.to;
    const x0=-run*f.sign,x1=run*f.sign;
    for(const side of [-1,1]){
      const outside=z+side*lane*.48;
      bar(x0,y-.06,outside,x1,to-.06,outside,.06);
      if(outside<.29)continue;
      bar(x0,y+.91,outside,x1,to+.91,outside,.041);
      for(let k=1;k<f.count;k+=3){
        const x=x0+f.sign*f.run*k,h=y+f.rise*k;
        slab(x-.015,x+.015,h-.06,h+.91,outside-.015,outside+.015);
      }
    }
    for(let k=1;k<f.count;k++){
      const x=x0+f.sign*f.run*k,h=y+f.rise*k;
      slab(x-f.run*.55,x+f.run*.55,h-.037,h,z-lane*.476,z+lane*.476);
    }
  }
  if(d.exit){
    // Wall brackets clear the window trim. The two rails continue above
    // the last rung so the way back down is visible from the roof.
    const x=d.exit.a,z=d.exit.lip,bottom=d.rise+d.landings.at(-1),top=d.rise+d.exit.h;
    for(const side of [-1,1]){
      const rail=x+.325*side;
      slab(rail-.023,rail+.023,bottom,top+.94,z-.023,z+.023);
      for(let h=top-.5;h>bottom;h-=1.9)slab(rail-.021,rail+.021,h,h+.05,0,z);
      bar(rail,top+.91,z,rail,top+.91,-.32,.044);
      slab(rail-.023,rail+.023,top,top+.93,-.34,-.296);
    }
    for(let h=top;h>=bottom+.16;h-=.285)slab(x-.32,x+.32,h-.03,h,z-.018,z+.018);
  }
  // Down ladder and a break in the front rail above the first step.
  for(const side of [-1,1]){
    const x=ladder+side*.336;
    slab(x-.023,x+.023,d.rise-d.drop-.08,d.rise+.99,depth+.04,depth+.086);
    for(const h of [-.10,.96])slab(x-.02,x+.02,d.rise+h,d.rise+h+.035,depth-.03,depth+.09);
  }
  for(let i=0;i<=d.rungs;i++){
    const h=d.rise-i*.285;
    slab(ladder-.34,ladder+.34,h-.028,h,depth+.044,depth+.082);
  }
}

export function fireFloor(d,a,b,feet){
  if(Math.abs(a)>d.a+.018 || Math.abs(b)>d.b+.018 || feet<d.y-.25)return null;
  let best=null;
  const level=feet-d.y;
  const accept=(h,flight,index)=>{
    if(h>level+.247 || best && best.elevation>=h+d.y)return;
    best={elevation:d.y+h,normal,kind:'escape',deck:d,flight,index};
  };
  const end=Math.abs(a)>d.run-.01;
  const n=d.flights.length;
  if(end){
    // End pads are not a solid column. The floor above must never
    // catch a jump from the landing directly underneath.
    for(let i=0;i<=n;i++)accept(d.landings[i],null,i);
  }
  if(b>=0)accept(0,null,0);
  if((n%2 ? b:-b)>=0)accept(d.landings[n],null,n);
  for(let i=0;i<n;i++){
    const f=d.flights[i];
    if((!end && b*f.b<0) || Math.abs(b-f.b)>.46 || level<f.from-.25 || level>f.to+2.1)continue;
    const u=(a*f.sign+d.run)/f.run;
    const flight=stairFlight(u,f.run,f.rise,f.count,f.angle);
    if(flight)accept(f.from+flight.index*f.rise,flight,i);
  }
  return best;
}

// Walk the flat return to change flights. Where the rails divide the
// stairs, retain the existing lane until both feet can reach the next tread.
export function guardEscape(d,a,b,p,feet=p.y){
  const oldA=(p.x-d.x)*d.tx+(p.z-d.z)*d.tz,oldB=(p.x-d.x)*d.tz-(p.z-d.z)*d.tx;
  a=clamp(a,.215-d.a,d.a-.215);
  b=clamp(b,.41-d.b,d.b-.215);
  const safe=(u,v)=>Math.abs((fireFloor(d,u,v,feet)?.elevation??-Infinity)-feet)<.26;
  if(Math.abs(a)<d.run-.025 && oldB*b<0 && Math.abs(oldA)<d.run-.025)b=Math.sign(oldB)*.085;
  if(!safe(a,b)){
    if(safe(a,oldB))b=oldB;
    else if(safe(oldA,b))a=oldA;
    else {a=oldA;b=oldB;}
  }
  return {a,b};
}
