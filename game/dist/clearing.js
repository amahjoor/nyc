import {portionBase,portionLevel} from './food-catalog.js';
import {tabletop} from './dining-place.js';

// Stack crockery by its footprint. The tall takeaway boxes and boards
// in the menu don't nest like china. An order still being eaten never
// enters the cleanup queue, even when someone at the next seat is done.
const deep=new Set(['bowl','ramen','pho','mixian','bibimbap','onion-soup','moules','fruit','sundae']);
const bowls=new Set(['miso','kimchi-jjigae','green-curry','wonton-soup','matzo-ball','salmon-poke','ahi-poke',
  'tom-yum','soup','ice-cream-cup','chowder','mushroom-soup','borscht','acai','caesar','greek-salad',
  'misir','shiro','gomen','tteokbokki','shepherds-pie','pasta','meatballs','alfredo','edamame','coleslaw']);
const bulky=new Set(['pizza-combo','doughnut-box','popcorn','chips','fried-rice','lo-mein',
  'gyro','shawarma','falafel','cone','soft-serve','italian-ice','cut-fruit','mango-cup','banana-pudding','shrimp-cocktail']);
const tumblers=new Set(['drink-horchata','drink-beer','drink-stout','cup']);

function piece(job){
  const key=job.emptyCarry,base=portionBase(key);
  const style=base.slice(6),empty=portionLevel(key)===0;
  const cup=Boolean(job.mug),bowl=!cup && (bowls.has(style)||deep.has(style));
  return {job,key,base,empty,cup,bowl,deep:deep.has(style),bulky:!cup && (bulky.has(style)||!empty),
    stem:Boolean(job.mug?.stem||job.mug?.wine),nested:false};
}
const rank=d=>d.cup?4:d.bulky?3:d.deep?1:d.bowl?2:0;

// Only reserve the items that fit on this trip. The last drink stays
// in the collecting hand. Extra glasses ride upright on the nonslip
// tray. Identical tapered tumblers nest, stemware and handles never do.
export function clearingLoad(jobs,first,time){
  const top=tabletop(first.table);
  if(!first.emptyCarry || first.server || first.batch)return;
  const available=[];
  for(const j of jobs){
    if(!j.emptyCarry || j.cleared || j.finished || j.batch || j.server || j.retryAt>time || tabletop(j.table)!==top)continue;
    available.push(piece(j));
  }
  if(available.length<2)return;
  available.sort((a,b)=>rank(a)-rank(b));
  const dishes=[],cups=[];
  let height=0,blocked=false;
  for(const p of available){
    if(p.cup){
      if(cups.length<3)cups.push(p);
      continue;
    }
    if(blocked || dishes.length===6 || height>.158)continue;
    p.y=height;
    if(p.bulky)blocked=true;
    const last=dishes.at(-1);
    if(last?.bowl && p.bowl)p.y-=last.deep?.042:.026;
    height=p.y+(p.deep?.09:p.bowl?.069:.022);
    dishes.push(p);
  }
  const entries=[...dishes,...cups];
  if(entries.length<2)return;
  const tray=cups.length>1;
  for(const p of dishes)Object.assign(p,{x:tray?.052:0,z:0});
  for(const [i,p] of cups.entries()){
    const last=cups[i-1];
    p.right=i===cups.length-1;
    p.nested=!!(last && !p.right && p.empty && last.empty && !last.stem && !p.stem &&
      p.base===last.base && tumblers.has(p.base));
    p.x=dishes.length?-.126:0;
    p.z=p.nested?last.z:i===0?-.073:.073;
    p.y=p.nested?.043:0;
  }
  return {entries,index:0,tray};
}

// The server and the player lift the same setting. Preserve a live
// ticket and any other course still waiting for its own collection.
export function clearSurface(view,job){
  if(job.mug)view.group?.userData.drinkAt?.(job.mug,'mug',false);
  else view.group?.userData.mealAt?.(job.table,false);
}

export function busTable(view,job){
  if(!job.lifted)clearSurface(view,job);
  job.cleared=true;
  const owner=view.claims.get(job.table);
  if(owner?.dineIn && !owner.released)return;
  if(!view.cleanups.some(other=>other.table===job.table && !other.cleared))view.claims.delete(job.table);
}
