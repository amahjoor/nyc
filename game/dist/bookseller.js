import { jackets } from './book-catalog.js';
import { classics } from './classics.js';
import { placeSeed } from './places.js';

// Each quartet has its own mix of subjects. Choose the jacket and edition
// at the same address for the front display, the till and returning visits.
const subjects={
  corner:[0,1,2,3], stacks:[0,8,4,9], study:[4,5,6,7],
  picture:[12,13,14,15], gallery:[8,9,10,11], cafe:[3,11,1,10]
};
export function bookseller(place){
  const title=place.registeredName||place.name||'';
  if(/myster|crime|detective|thriller/i.test(title))return 'study';
  if(/wonder|magic|child|kids?|storybook|picture book|comic|manga/i.test(title))return 'picture';
  if(/housing works|caf[eé]|coffee|tea room|wine bar/i.test(title))return 'cafe';
  if(/dashwood|mcnally|photo|art\b|design|printed matter|gallery|architect|rizzoli|museum/i.test(title))return 'gallery';
  if(/strand|barnes|bargain|outlet|discount|used books|warehouse/i.test(title))return 'stacks';
  if(/three lives|community|bookshop|bookseller/i.test(title))return 'corner';
  return Object.keys(subjects)[(placeSeed(place)>>>3)%6];
}

export function frontTable(place){
  const row=subjects[bookseller(place)],seed=placeSeed(place);
  const start=(seed>>>10)%4;
  return row.map((_,i)=>{
    const subject=row[(i+start)%4];
    // Always leave two illustrated covers at eye level.
    return subject+16*((seed>>>(14+3*i))%(i<2?2:3));
  });
}

function volume(id){
  const {title,author}=jackets[id];
  return {sku:'folio-'+id,edition:'folio-'+id,name:title,author,price:[19,24,16,22][Math.floor(id%16/4)]+(id>=32?8:0),model:'book',jacket:id};
}

export function booksForSale(place,room){
  const all=typeof place==='string'||(place.id==null && !place.name && !place.registeredName && place.x==null);
  // Keep the four staff picks first. Customers at the front table and
  // the little counter signs use that order, even on a return visit.
  const local=all?jackets.map(({id})=>volume(id)):frontTable(place).map(volume);
  if(!all && room?.place===place){
    for(const t of room.things||[]){
      if(!t.selection)continue;
      for(const id of t.selection)if(jackets[id]&&!local.some(row=>row.jacket===id))local.push(volume(id));
    }
  }
  const backlist=classics.map(({id,title,author},i)=>({
    sku:'folio-'+(i+48),edition:id,name:title,author,price:14+i%3*2,model:'book',jacket:i+48
  }));
  return [...local,...backlist];
}

// Four featured covers in the same local frame as the printed geometry.
// Both the flat stack and the upright copy behind it select one edition.
export const displayGap=(w,table)=>(w-(table?.117:.108))/4;
export const stackDepth=d=>Math.min(d*.411,.348);
export const easelDepth=d=>-d*.097-.046;

export function bookPositions(t,right,visit){
  const table=t.shape==='bookTable',[da,db]=t.face;
  const gap=displayGap(da?t.d:t.w,table),d=da?t.w:t.d;
  for(let i=0;i<t.selection.length;i++){
    const u=-right*gap*(i-1.5);
    const at=v=>visit(t.selection[i],t.a+db*u+da*v,t.b-da*u+db*v);
    if(table){at(stackDepth(d));at(easelDepth(d));}
    else at(Math.min(d,.362)-d*.5-.067);
  }
}
