// Food on the table is a separate object from the guest. A resting
// utensil belongs to that place setting until the fingers close on it.
import {phoneBreak} from './seated-phone.js';
import {portionKey} from './food-catalog.js';

const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);

export function positionUtensil(task){
  const {transfer,pickup}=task;
  const t=transfer.returning?task.time:task.meal.duration-task.time;
  const reach=task.meal.duration-.346;
  task.weight=Math.max(0,Math.min(1,t/reach));
  pickup.blend=1-ease((t-reach)/.346);
  transfer.utensil.hold(task.weight===1);
}

function transfer(person,setting,utensil,returning){
  const duration=1.139;
  const task={actor:person,phase:returning?'resting cutlery':'taking cutlery',time:duration,clip:'idle',
    transfer:{utensil,returning},pickup:{grip:utensil.grip,tip:utensil.tip},
    meal:{...setting,level:0,duration}};
  positionUtensil(task);
  return task;
}

export function* eatCourse(v,setting){
  v.courseState='served';
  const {view,person,table}=v;
  const utensil=v.utensil=setting && view.group?.userData.utensilAt?.(table,setting);
  const duration=8+view.random()*5;
  person.carry='fork';
  if(utensil)yield transfer(person,setting,utensil,false);
  for(const level of [2,1,0]){
    if(level<2)view.group?.userData.mealRemaining?.(table,v.item,level,setting);
    if(utensil && level===1){
      const check=phoneBreak(v,true);
      if(check){
        yield transfer(person,setting,utensil,true);
        person.carry=null;
        const start=view.lastServiceTime,end=start+check.duration;
        v.recess={start,end};
        v.phoneBreak={...check,start,end};
        yield {actor:person,phase:'checking messages',time:check.duration,clip:'idle'};
        v.recess=v.phoneBreak=null;
        person.carry='fork';
        yield transfer(person,setting,utensil,false);
      }
    }
    const time=duration*(level===0?.10:.45);
    const eat={actor:person,phase:'eating',time,face:table,clip:'idle'};
    if(setting)eat.meal={...setting,level,duration:time};
    // Stay with the hand that actually picked up the utensil.
    if(utensil)eat.pickup={grip:utensil.grip,tip:utensil.tip,blend:0};
    yield eat;
    v.courseState=level?'tasting':'finished';
  }
  if(utensil)yield transfer(person,setting,utensil,true);
  person.carry=null;
  v.utensil=null;
}

// An off-duty moment at the table belongs to this visit. Only this
// guest's next sip or bite can wait for a reply, never the staff.
export function* cafeBreak(v,recess,phase,quiet){
  const start=v.view.lastServiceTime;
  v.phoneBreak=phoneBreak(v);
  const time=Math.max(quiet,v.phoneBreak?.duration||0);
  v.recess=Object.assign(recess,{start,end:start+time});
  yield {actor:v.person,phase,time,recess,clip:'idle'};
  v.recess=v.phoneBreak=null;
}

export function holdBreak(v,time){
  const {recess,phoneBreak:phone}=v;
  const shift=time-recess.serviceAt;
  recess.serviceAt=time;
  recess.start+=shift;
  recess.end+=shift;
  if(phone){
    phone.start+=shift;
    phone.end+=shift;
  }
}

// Handheld food and the crockery have separate meshes. At rest the
// room owns both. While the hand moves, only the plate stays there.
export function* pastryCourse(v,setting,target,serving){
  v.courseState='served';
  const {view,person,table,item}=v;
  const base='plate-hand-'+serving.slice(6),recess={};
  const mark=level=>view.group?.userData.mealAt?.(table,true,item,level,setting);
  const seed=((Math.imul(Math.round((person.look?.height||1.7)*10000)+v.number,0x45d9f3b)>>>0)%997)/997;
  for(const level of [2,1]){
    mark(0);
    person.carry=portionKey(base,level);
    const duration=(level===2?4.52:4.03)+seed*.97;
    yield {actor:person,phase:'eating pastry',time:duration,clip:'idle',
      nextBreak:level===2?recess:null,meal:{...target,level,duration,pastry:base,seed}};
    person.carry=null;
    v.courseState=level===2?'tasting':'finished';
    if(level===2){
      mark(1);
      yield* cafeBreak(v,recess,'between bites',2.17+seed*3.21);
    }
  }
}
