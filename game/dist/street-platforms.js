import {fireFloor,guardEscape} from './fire-escape.js';

// Elevated, walkable parts of street fixtures. Store these separately from
// the posts that support them: the pavement underneath is still walkable.
const cellSize=12;
const cell=v=>Math.floor(v/cellSize);
const key=(x,z)=>cell(x)*65536+cell(z);
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const normal={x:0,y:1,z:0};
export function platform(id,x,y,z,tx,tz,width,depth,guard=0){
  return {id,x,y,z,tx,tz,a:width/2,b:depth/2,guard};
}
export function onPlatform(deck,a,b,h=0){
  const {x,y,z,tx,tz}=deck;
  return {x:x+a*tx+b*tz,y:y+h,z:z+a*tz-b*tx};
}
const along=(deck,x,z)=>(x-deck.x)*deck.tx+(z-deck.z)*deck.tz;
const across=(deck,x,z)=>(x-deck.x)*deck.tz-(z-deck.z)*deck.tx;

export class StreetPlatforms {
  constructor(){
    this.groups=new Map();
    this.cells=new Map();
  }
  replace(group,items){
    for(const [id,deck] of this.groups.get(group)||[]){
      const bucket=this.cells.get(id);
      bucket.delete(deck);
      if(!bucket.size)this.cells.delete(id);
    }
    if(!items.length){this.groups.delete(group);return;}
    const links=[];
    for(const deck of items){
      const w=Math.abs(deck.tx)*deck.a+Math.abs(deck.tz)*deck.b+1.6;
      const d=Math.abs(deck.tz)*deck.a+Math.abs(deck.tx)*deck.b+1.6;
      for(let i=cell(deck.x-w);i<=cell(deck.x+w);i++)for(let j=cell(deck.z-d);j<=cell(deck.z+d);j++){
        const id=i*65536+j;
        let bucket=this.cells.get(id);
        if(!bucket)this.cells.set(id,bucket=new Set());
        bucket.add(deck);links.push([id,deck]);
      }
    }
    this.groups.set(group,links);
  }
  near(x,z){return this.cells.get(key(x,z));}
  floor(x,z,y){
    if(!Number.isFinite(y))return null;
    const decks=this.near(x,z);
    if(!decks)return null;
    let best=null;
    for(const deck of decks){
      if(deck.kind==='escape'){
        const hit=fireFloor(deck,along(deck,x,z),across(deck,x,z),y);
        if(hit && (!best || hit.elevation>best.elevation))best=hit;
        continue;
      }
      if(deck.y>y+.13 || deck.y<=(best?.elevation??-Infinity))continue;
      if(Math.abs(along(deck,x,z))>deck.a+.025 || Math.abs(across(deck,x,z))>deck.b+.025)continue;
      best={elevation:deck.y,normal,kind:'platform',deck};
    }
    return best;
  }

  ceiling(x,z,y){
    if(!Number.isFinite(y))return Infinity;
    const decks=this.near(x,z);
    let base=Infinity;
    if(decks)for(const d of decks){
      if(d.y<=y+.4 || d.y>=base || Math.abs(along(d,x,z))>d.a || Math.abs(across(d,x,z))>d.b)continue;
      base=d.y-.135;
    }
    return base;
  }

  roofLadder(p){
    const decks=this.near(p.x,p.z);
    if(!decks)return;
    for(const d of decks){
      if(!d.exit || Math.abs(d.y+d.exit.h-p.y)>.19)continue;
      const a=along(d,p.x,p.z),inset=-d.b-across(d,p.x,p.z);
      if(Math.abs(a-d.exit.a)<.75 && inset>=0 && inset<1.36)return d;
    }
  }

  // From the pavement or a parked car, grab the first accessible lip.
  // Only outside faces catch the hands. Jumping under a canopy stays below.
  handhold(p,reach,clear,approach){
    const decks=this.near(p.x,p.z);
    if(!decks)return null;
    const dx=Math.sin(p.angle),dz=Math.cos(p.angle);
    let best=null;
    for(const deck of decks){
      const a=along(deck,p.x,p.z),b=across(deck,p.x,p.z);
      const da=dx*deck.tx+dz*deck.tz,db=dx*deck.tz-dz*deck.tx;
      if(approach){
        if(deck.kind!=='escape' || db>-.79)continue;
        const toward=approach.moveZ*deck.tx-approach.moveX*deck.tz;
        if(toward<.84*Math.hypot(approach.moveX,approach.moveZ))continue;
        const upper=deck.exit && Math.abs(p.y-deck.y-deck.landings.at(-1))<.1;
        const gap=b-(upper?deck.exit.lip-deck.b:deck.b+.065);
        if(gap<-.035 || gap>.48 || Math.abs(a-(upper?deck.exit.a:deck.ladder))>.32)continue;
      }
      if(deck.exit && Math.abs(p.y-deck.y-deck.landings.at(-1))<.1){
        const {exit}=deck;
        if(db>.22 || Math.abs(a-exit.a)>.76 || b<.3-deck.b || b>deck.b)continue;
        const grip=onPlatform(deck,exit.a,exit.lip-deck.b,exit.h);
        const to=onPlatform(deck,exit.a,-.73-deck.b,exit.h);
        const cost=Math.hypot(grip.x-p.x,grip.z-p.z);
        if(cost<(best?.cost??Infinity) && clear(grip,to,true)){
          best={grip,to,cost,deck,angle:Math.atan2(-deck.tz,deck.tx),steps:exit.steps,lastRung:exit.lastRung,roof:true};
        }
        continue;
      }
      if(deck.y-p.y<.45)continue;
      if(deck.kind==='escape'){
        // The ladder can be caught from the kerb or a parked vehicle.
        // Catch the highest reachable rung, not necessarily the first one.
        const gap=b-deck.b-.06,offset=a-deck.ladder;
        if(db>-.46 || gap<-.16 || gap>1.35 || Math.abs(offset-da*gap/db)>.78)continue;
        const grip=onPlatform(deck,deck.ladder,deck.b+.065),cost=Math.hypot(grip.x-p.x,grip.z-p.z);
        if(cost>1.47 || cost>=(best?.cost??Infinity))continue;
        const steps=Math.max(0,Math.ceil((grip.y-p.y-reach)/.285));
        if(steps>deck.rungs)continue;
        const to=onPlatform(deck,deck.ladder,-.34);
        if(!clear(grip,to))continue;
        best={deck,grip,to,cost,angle:Math.atan2(-deck.tz,deck.tx),steps,lastRung:deck.rungs};
        continue;
      }
      if(deck.y+deck.guard>p.y+reach)continue;
      for(const end of [true,false]){
        const sign=Math.sign(end?a:b);
        const half=end?deck.a:deck.b,edge=end?deck.b:deck.a;
        const gap=(end?a:b)*sign-half;
        const inward=-sign*(end?da:db);
        if(inward<.54 || gap<-.07 || gap>1.32)continue;
        const u=(end?b:a)+gap*(end?db:da)/inward;
        if(Math.abs(u)>edge+.04)continue;
        const center=clamp(u,.38-edge,edge-.38);
        const point=(depth,h=0)=>end?onPlatform(deck,sign*(half-depth),center,h):
          onPlatform(deck,center,sign*(half-depth),h);
        const grip=point(.02,deck.guard),to=point(Math.min(.65,half));
        const cost=Math.hypot(grip.x-p.x,grip.z-p.z);
        if(cost>1.38 || cost>=(best?.cost??Infinity) || !clear(grip,to))continue;
        const angle=end?Math.atan2(-sign*deck.tx,-sign*deck.tz):Math.atan2(-sign*deck.tz,sign*deck.tx);
        best={grip,to,cost,angle,deck};
      }
    }
    return best;
  }

  // A hop on an iron stair still has side rails. Only an outward launch
  // from the outside lane, or a jump directly over an end rail from a
  // landing, asks to leave the structure.
  stayOnEscape(hit,p,input){
    const d=hit.deck;
    const a=along(d,p.x,p.z),b=across(d,p.x,p.z);
    const da=input.moveX*d.tx+input.moveZ*d.tz,db=input.moveX*d.tz-input.moveZ*d.tx;
    if(b>.18 && db>.66 && db>Math.abs(da))return false;
    if(Math.abs(a)>d.run+.1 && da*Math.sign(a)>.72 && Math.abs(da)>Math.abs(db))return false;
    return true;
  }

  // Track the stair directly below the arc. Looking up the highest step
  // below the airborne feet can switch floors at a return, or lose the
  // flight entirely as soon as a rising tread passes the player's soles.
  jumpStep(hit,next,p){
    const d=hit.deck;
    if(!this.near(p.x,p.z)?.has(d))return null;
    this.limit(d,next,p,hit.elevation);
    const step=fireFloor(d,along(d,next.x,next.z),across(d,next.x,next.z),hit.elevation);
    if(!step || step.elevation>p.y+.225){
      next.x=p.x;next.z=p.z;
      return hit;
    }
    return step;
  }

  // The green parapet is high enough to stop an ordinary walking step.
  // A deliberate jump releases the guard and preserves takeoff velocity.
  limit(deck,next,p,feet=p.y){
    const a=along(deck,next.x,next.z),b=across(deck,next.x,next.z);
    const safe=deck.kind==='escape'?guardEscape(deck,a,b,p,feet):null;
    const u=safe?.a??clamp(a,.235-deck.a,deck.a-.235);
    const v=safe?.b??clamp(b,.235-deck.b,deck.b-.235);
    if(u===a && v===b)return;
    const at=onPlatform(deck,u,v);
    next.x=at.x;next.z=at.z;
    const tx=u!==a?deck.tx:deck.tz,tz=u!==a?deck.tz:-deck.tx;
    const speed=p.velocityX*tx+p.velocityZ*tz;
    if(speed*(u!==a?a:b)>0){p.velocityX-=speed*tx;p.velocityZ-=speed*tz;}
  }
}
