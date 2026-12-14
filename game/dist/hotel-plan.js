import {hotelFloors} from './hotel-floors.js';
import {CEILING,roomLocal} from './room.js';

const clamp=(x,min,max)=>Math.max(min,Math.min(x,max));

// A BIN describes a licensed premises. The survey may predate its tower
// or place that address on a much lower wing. Fit every bedroom between
// the actual lobby floor and the roof of the shell this entrance occupies.
export function hotelTower(lobby){
  const {plan,front,floor}=lobby;
  const building=front?.building;
  const recorded=hotelFloors[plan.place.bin];
  const offset=Number.isFinite(building?.baseElevation)?building.baseElevation-floor:0;
  const high=building?.height>0?building.height+offset:(recorded||6)*3.34;
  const firstRise=CEILING+.25,span=high-firstRise-.32;
  const fits=recorded>1&&span/(recorded-1)>=2.66&&span/(recorded-1)<=4.85;
  const decks=fits?recorded-1:clamp(Math.round(span/3.24),span>=2.66?1:0,Math.floor(span/2.66));
  const rise=decks?span/decks:0;
  // A single-storey address has a room down the hall on the same level.
  return {first:decks?2:1,last:decks+1,base:floor+(decks?firstRise:0),rise,
    ceiling:decks?clamp(rise-.19,2.47,3.36):2.63,recorded:fits};
}

export function hotelLevel(tower,level,seed){
  if(!Number.isInteger(level)||level<tower.first||level>tower.last)return null;
  return {level,floor:tower.base+(level-tower.first)*tower.rise,ceiling:tower.ceiling,
    number:level*100+1+(seed>>>3)%14};
}

// Lift doors are opposite the occupied end of reception. Pick a clear
// landing even in a very shallow lobby or when guests are in the way.
export function liftLanding(lobby){
  const r=lobby.plan;
  const people=[...(lobby.actors||[]),...(lobby.visitors||[])].filter(p=>!p.gone).map(p=>roomLocal(r,p.x,p.z));
  let fallback;
  for(const deep of [.81,.59,1.08,1.36])for(const lift of r.finish.lifts){
    for(const shift of [0,.34,-.34]){
      const a=lift.a+shift,b=r.depth-deep;
      if(Math.abs(a)>r.width/2-.42||r.things.some(t=>t.solid&&Math.abs(a-t.a)<t.w/2+.41&&Math.abs(b-t.b)<t.d/2+.41))continue;
      fallback??={a,b};
      if(people.every(p=>Math.hypot(p.a-a,p.b-b)>.76))return {a,b};
    }
  }
  return fallback||{a:0,b:.87};
}

// The partitioned bath, furniture, seated pose, controls and camera all
// share these footprints. There is a continuous aisle from hall to window.
export function guestPlan(lobby,level){
  const {plan:r}=lobby,f=r.finish,seed=f.seed;
  const deck=hotelLevel(hotelTower(lobby),level,seed);
  if(!deck)return null;
  const depth=Math.min(r.depth,7.65+(seed%4)*.23);
  // Straighten the furniture against skewed lots where a rectangular bay
  // will fit. Leave the minimum circulation width in narrow corner rooms.
  const slack=Math.max(0,r.width-4);
  const inset=Math.min(Math.abs(r.skew)*depth,slack)*Math.sign(r.skew);
  const width=Math.min(r.width-Math.abs(inset),5.19+(seed>>>7)%5*.29),half=width/2;
  const side=(seed+level)%2?1:-1;
  const room={...deck,name:r.name+' · Room '+deck.number,place:r.place,kind:'guest',style:'guest',guestRoom:true,
    width,depth,x:r.x+r.tx*inset/2,z:r.z+r.tz*inset/2,tx:r.tx,tz:r.tz,nx:r.nx,nz:r.nz,skew:r.skew-inset/depth,
    staff:[],things:[],seats:[],returns:[],side,
    light:{...r.light,height:deck.ceiling-.19,power:f.hotel==='gallery'?51:43},
    wall:f.hotel==='warehouse'?'#e2d5bf':r.wall,finish:{...f,brickSide:side}};
  function add(shape,a,b,w,d,h,solid=true){
    const t={shape,a,b,w,d,h,solid,y:0};
    room.things.push(t);
    return t;
  }
  function chair(a,b,da,db){
    const fixture=add('armchair',a,b,.77,.76,.86);
    room.seats.push({a,b,da,db,seatHeight:.436,seatKind:'lounge',seatWidth:.77,seatDepth:.76,fixture});
  }
  const full=depth>=6.04,small=depth<4.89;
  const bathW=Math.min(2.43,width-1.91),bathD=Math.min(2.48,depth*.347);
  const aisle=-side*(width>=5.01?.397:.857);
  const doorA=full?-side*bathW/2:small?aisle:0;
  // The player has taken a few steps through the door when the ride
  // ends. Leave room for the chase camera against the back wall.
  room.entry={a:full?doorA:aisle,b:depth-(full?2.26:small?1.487:1.827)};
  room.exit={a:doorA,b:depth};
  const bedD=small?1.51:width<4.47?1.64:1.86;
  const foot=side*(half-2.24);
  const far=full?depth-bathD:depth;
  const b=clamp((far+.21)*.5,1.83,2.62+(seed%3)*.18);
  room.bed=add('bed',side*(half-1.16),b,2.16,bedD,.635);
  room.headboard=add('headboard',side*(half-.04),b,.08,bedD+1.34,1.36);
  for(const q of [-1,1])add('nightstand',side*(half-.347),b+q*(bedD/2+.322),.513,.506,.542);
  room.desk=add('desk',-side*(half-.263),Math.min(b+.06,2.7),.526,small?1.32:1.89,.779);
  if(width>=5.01)chair(-side*(half-1.061),room.desk.b,-side,0);
  if(width>=5.42&&b>2.51)chair(side*(half-1.471),.716,0,1);
  if(full){
    const start=depth-bathD;
    const u=x=>side*(half-x);
    const wall=u(bathW);
    room.bath={w:bathW,d:bathD,start,wall};
    add('bathWall',u(bathW/2),start,bathW,.096,deck.ceiling);
    const len=bathD-1.18;
    add('bathWing',wall,depth-len/2,.096,len,deck.ceiling);
    add('vanity',u(.27),start+.573,.54,.832,.861);
    add('wc',u(bathW-.55),depth-.42,.422,.81,.757);
    add('screen',u(.955),depth-.422,.027,.844,2.092);
    const wardrobe=add('wardrobe',-side*(half-.264),depth-bathD/2-.04,.528,bathD-.369,2.296);
    // Keep the exit clear for a walking body, including on a 4 m frontage.
    if(width-bathW<2.23){
      wardrobe.w=.425;
      wardrobe.a=-side*(half-wardrobe.w/2);
      room.entry.a=room.exit.a=doorA+side*.135;
    }
  }else if(!small&&width>=4.3){
    add('wardrobe',-side*(half-.243),depth-.687,.486,1.32,2.285);
  }
  if(width>=4.66&&depth>4.51){
    room.rug={a:foot+side*.16,b,w:Math.min(width-1.63,3.08),d:Math.min(far-.39,3.44)};
  }
  return room;
}
