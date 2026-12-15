import {roomLocal} from './room.js';
import {tableForSeat} from './dining-place.js';

// An open computer belongs on a clear piece of table, with the saucer
// beside it. Test the four corners in room coordinates on skewed lots.
// Keep a guest opposite free for a conversation, even on a shared desk.
export function cafeDesk(view,actor){
  const {plan:room}=view;
  const {spot:seat,tableGlass:cup,heading,look}=actor;
  if(!room.finish?.cafe || !actor.sitting || !cup || cup.timed || !seat ||
    !actor.carry || look.height<1.52 || actor.reading || actor.visit)return;
  const table=tableForSeat(room,seat);
  if(!table || table.bar || table.plateOffset!=null || table.round)return;
  const c=Math.cos(heading),s=Math.sin(heading);
  const distance=(x,z)=>s*(x-actor.x)+c*(z-actor.z);
  const across=(x,z)=>c*(x-actor.x)-s*(z-actor.z);
  for(const p of view.actors){
    if(actor===p || !p.sitting || distance(p.x,p.z)<.6 || distance(p.x,p.z)>1.91)continue;
    if(Math.abs(across(p.x,p.z))<.775 && Math.cos(p.heading-heading)<-.68)return;
  }
  // Certain roast houses set a hardback and a plant on alternate
  // two-tops. Leave that table alone.
  if(room.finish.cafe==='roast' && !table.more?.shared){
    const tables=room.things.filter(t=>t.shape==='table' && !t.more?.shared);
    if(tables.indexOf(table)%2===1)return;
  }
  const gap=across(cup.x,cup.z);
  if(Math.abs(gap)<.224)return;
  const shift=-Math.sign(gap)*.014;
  for(const forward of [.465,.489,.51,.444]){
    const x=actor.x+c*shift+s*forward,z=actor.z-s*shift+c*forward;
    const clear=(u,v)=>{
      const {a,b}=roomLocal(room,x+c*u+s*v,z-s*u+c*v);
      const da=Math.abs(a-table.a),db=Math.abs(b-table.b);
      if(da>table.w/2-.009 || db>table.d/2-.009)return false;
      if(!table.more?.shared && !table.shelf && table.w<1.05 &&
        (room.finish.cafe==='pearl'||room.finish.cafe==='espresso') &&
        Math.hypot(da,db)>Math.min(table.w,table.d)*.519-.018)return false;
      return true;
    };
    if(!clear(.16,-.108)||!clear(.16,.108)||!clear(-.16,-.108)||!clear(-.16,.108))continue;
    const hash=(Math.round(look.height*5e7)+Math.imul(look.member||0,13133))>>>0;
    return {x,y:cup.y,z,heading,index:hash%4,rank:(table.more?.shared?2:0)+(hash%109)/109};
  }
}

// Pick from the people already cast. Do not fill another chair or
// advance the shop random stream. A room always keeps its casual diners.
export function workCorner(view){
  let writer,desk,count=0;
  for(const person of view.actors){
    if(person.laptop)return person;
    if(!person.tableGlass)continue;
    count++;
    const spot=cafeDesk(view,person);
    if(spot && (!desk || spot.rank>desk.rank)){desk=spot;writer=person;}
  }
  if(!writer || count<2 || count===2 && desk.rank<.51)return;
  writer.laptop=desk;
  const mark=writer.tableGlass;
  mark.interval+=10.7;
  return writer;
}
