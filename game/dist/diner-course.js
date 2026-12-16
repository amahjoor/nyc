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

export function* eatCourse(v,setting,handheld){
  const {view,person,table}=v;
  const utensil=v.utensil=setting && view.group?.userData.utensilAt?.(table,setting);
  const duration=8+view.random()*5;
  person.carry='fork';
  if(utensil)yield transfer(person,setting,utensil,false);
  for(const level of [2,1,0]){
    if(handheld)person.carry=level?portionKey(handheld,level):null;
    else if(level<2)view.group?.userData.mealRemaining?.(table,v.item,level,setting);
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
  }
  if(utensil)yield transfer(person,setting,utensil,true);
  person.carry=null;
  v.utensil=null;
}

// Handheld food and the crockery have separate meshes. At rest the
// room owns both. While the hand moves, only the plate stays there.
export function* pastryCourse(v,setting,target,serving){
  const {view,person,table,item}=v;
  const base='plate-hand-'+serving.slice(6);
  const mark=level=>view.group?.userData.mealAt?.(table,true,item,level,setting);
  const seed=((Math.imul(Math.round((person.look?.height||1.7)*10000)+v.number,0x45d9f3b)>>>0)%997)/997;
  for(const level of [2,1]){
    mark(0);
    person.carry=portionKey(base,level);
    const duration=(level===2?4.52:4.03)+seed*.97;
    yield {actor:person,phase:'eating pastry',time:duration,clip:'idle',
      meal:{...target,level,duration,pastry:base,seed}};
    person.carry=null;
    if(level===2){
      mark(1);
      const start=view.lastServiceTime;
      v.phoneBreak=phoneBreak(v);
      const time=v.phoneBreak?.duration??(2.17+seed*3.21);
      v.recess={start,end:start+time};
      yield {actor:person,phase:'between bites',time,clip:'idle'};
      v.recess=v.phoneBreak=null;
    }
  }
}
