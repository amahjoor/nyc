import {displayHeld} from './stock-hand.js';
import {giftMount} from './gift-mount.js';
import {roomLocal,roomPoint} from './room.js';
import {shopAisle} from './room-walk.js';

export function viewingDistance(mount,height=1.76){
  const stride=height/1.76;
  const reach=mount.y<.92?Math.min(.532,.493*stride):Math.min(.572,.537*stride);
  return Math.max(mount.edge+.318,reach);
}

// Cases behind glass and displays facing the street are for looking.
// Only offer objects with a reachable, clear standing position in front
// of them. Reserve the bay as well as the item until the hands leave it.
export function chooseSample(visit){
  const {room,view,person}=visit,aisle=shopAisle(view);
  const available=room.things.filter(t=>t.featured && !view.claims.has(t) && !displayHeld(t));
  const first=available.findIndex(t=>t.sku===visit.item.sku);
  const start=first<0?Math.floor(view.random()*available.length):first;
  for(let j=0;j<available.length;j++){
    const t=available[(start+j)%available.length],mount=giftMount(room,t);
    if(!mount)continue;
    const item=view.menu.find(i=>i.sku===t.sku);
    if(!item)continue;
    const {x,z,angle}=mount;
    const gap=viewingDistance(mount,person.look?.height);
    const approach=roomLocal(room,x+Math.sin(angle)*gap,z+Math.cos(angle)*gap);
    approach.reach=true;
    if(approach.b<1.055 || approach.b>room.depth-.334 || Math.abs(approach.a)>room.width*.5-.315)continue;
    if(!aisle.clear(approach,approach,.291) || !aisle.nearest(approach,true))continue;
    if([...view.claims.values()].some(v=>v.exhibit &&
      Math.hypot(v.exhibit.approach.a-approach.a,v.exhibit.approach.b-approach.b)<.934))continue;
    const form=item.form;
    const duration=(form==='card'?3.724:mount.flat?4.568:4.23)+view.random()*1.263;
    view.claims.set(t,visit);visit.item=item;
    return visit.exhibit={fixture:t,mount,approach,duration,floor:view.floor,held:false,
      variation:Math.floor(view.random()*3),progress:0};
  }
  return null;
}

function showCopy(v,held){
  const sample=v.exhibit;
  if(held===sample.held)return;
  v.view.group?.userData.giftAt?.(sample.fixture,!held);
  sample.held=held;
}

export function handleSample(v,progress){
  // The shelf is the sole owner during approach and release. During
  // the lift the very same SKU is drawn by the pose renderer.
  v.exhibit.progress=Math.max(0,Math.min(1,progress));
  showCopy(v,progress>=.203 && progress<.797);
}

export function returnSample(v){
  if(!v.exhibit)return;
  const {fixture}=v.exhibit;
  if(v.view.claims.get(fixture)===v){
    showCopy(v,false);
    v.view.claims.delete(fixture);
  }
  v.exhibit=null;
}

// The register and wrapping rolls occupy the ends of the worktop.
// Leave one landing place at its centre and turn both walkers toward
// it. Normal offsets keep the handoff perpendicular to a slanted desk.
export function parcelStation(view){
  const room=view.plan,desk=room.things.find(t=>t.counter==='gifts');
  if(!desk)return null;
  const aisle=shopAisle(view);
  const [x,z]=roomPoint(room,desk.a,desk.b);
  const {nx,nz}=room;
  const mark=side=>{
    const f=side*(desk.d/2+.341),u=side*.112;
    return {...roomLocal(room,x+f*nx+u*nz,z+f*nz-u*nx),reach:true};
  };
  const customer=mark(1),clerk=mark(-1);
  if(![customer,clerk].every(p=>aisle.clear(p,p,.27)&&aisle.nearest(p,true)))return null;
  return {customer,clerk,desk,x,z,nx,nz,top:view.floor+desk.h,angle:Math.atan2(nx,nz),
    id:'parcel-'+room.finish.edition,duration:3.296};
}

export function atParcelStation(view,mark,actor){
  const [x,z]=roomPoint(view.plan,mark.a,mark.b);
  return Math.hypot(x-actor.x,z-actor.z)<.099;
}
