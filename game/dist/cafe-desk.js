import {roomLocal} from './room.js';
import {tableForSeat} from './dining-place.js';
import {tableware} from './tableware.js';

function quietTable(view,actor){
  const {plan:room}=view;
  const {spot:seat,tableGlass:cup,heading}=actor;
  if(!actor.sitting || !cup || cup.timed || !seat || !actor.carry || actor.reading || actor.visit)return;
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
  return {table,c,s,gap};
}

// Test the four corners in room coordinates on skewed lots. The
// espresso and milk tea rooms sometimes round off a small table.
function onTop(room,table,x,z,angle,hw,hd){
  const c=Math.cos(angle),s=Math.sin(angle);
  const clear=(u,v)=>{
    const {a,b}=roomLocal(room,x+c*u+s*v,z-s*u+c*v);
    const da=Math.abs(a-table.a),db=Math.abs(b-table.b);
    if(da>table.w/2-.009 || db>table.d/2-.009)return false;
    if(!table.more?.shared && !table.shelf && table.w<1.05 &&
      (room.finish.cafe==='pearl'||room.finish.cafe==='espresso') &&
      Math.hypot(da,db)>Math.min(table.w,table.d)*.519-.018)return false;
    return true;
  };
  return clear(hw,-hd)&&clear(hw,hd)&&clear(-hw,-hd)&&clear(-hw,hd);
}

// An open computer belongs on a clear piece of table, with the saucer beside it.
export function cafeDesk(view,actor){
  const {plan:room}=view;
  const {tableGlass:cup,heading,look}=actor;
  if(!room.finish?.cafe || !look || look.height<1.52)return;
  const place=quietTable(view,actor);
  if(!place)return;
  const {table,c,s,gap}=place;
  if(Math.abs(gap)<.224)return;
  const shift=-Math.sign(gap)*.014;
  for(const forward of [.465,.489,.51,.444]){
    const x=actor.x+c*shift+s*forward,z=actor.z-s*shift+c*forward;
    if(!onTop(room,table,x,z,heading,.16,.108))continue;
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

// Some regulars keep the phone flat on their right. The drink and
// its entire return path belong on the left. Reserve the near edge
// within fingertip reach and keep shared table dressings clear.
export function phonePlace(view,actor){
  const {plan:room}=view;
  if(!actor.tableGlass || actor.laptop || actor.look.height<1.62)return;
  const place=quietTable(view,actor);
  if(!place || place.gap<.114)return;
  const {table,c,s}=place;
  const {look,tableGlass:cup,heading}=actor;
  const marks=tableware(room,table,[]);
  const hash=(Math.round(look.height*5e7)+Math.imul(look.member||0,13133))>>>0;
  const turn=.048+.126*((hash>>>14)%109)/109;
  for(const forward of [.403,.382,.429,.451])for(const side of [-.103,-.066,-.144]){
    const x=actor.x+c*side+s*forward,z=actor.z-s*side+c*forward;
    if(Math.hypot(cup.x-x,cup.z-z)<.18 || !onTop(room,table,x,z,heading+turn,.039,.078))continue;
    const {a,b}=roomLocal(room,x,z);
    if(marks.some(p=>Math.hypot(p.a-a+(room.skew||0)*(p.b-b),p.b-b)<p.radius+.09))continue;
    if(view.actors.some(p=>p.laptop && Math.hypot(p.laptop.x-x,p.laptop.z-z)<.294))continue;
    return {x,y:cup.y,z,heading:heading+turn,rank:(hash%113)/113};
  }
}

// Use an existing guest and leave room for different habits.
export function leavePhoneOut(view){
  let guest,place;
  for(const actor of view.actors){
    if(actor.tablePhone)return actor;
    const spot=phonePlace(view,actor);
    if(spot && (!place || spot.rank>place.rank)){guest=actor;place=spot;}
  }
  if(guest)guest.tablePhone=place;
  return guest;
}
