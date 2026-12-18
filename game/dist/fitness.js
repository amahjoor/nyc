// The receipt follows the city's business clock, including time skipped
// during a hotel stay. A pass is local to one branch, on both its floors.
const DAY=1440;
export const SETS_PER_DAY=6;
const count=(n,limit)=>Number.isSafeInteger(n) && n>=0?Math.min(n,limit):0;
export const TRAINING_STATS={strength:'Strength',cardio:'Endurance',boxing:'Boxing'};
const validId=id=>(typeof id==='string' && id.length>0 && id.length<=192) || Number.isSafeInteger(id);
const branch=place=>place?.kind==='gym' && validId(place.id)?String(place.id):null;

export class Fitness {
  constructor(sim){
    this.sim=sim;
    this.passes=new Map();
    this.restore();
  }

  get minute(){return Math.floor(this.sim.sites.minutes());}
  get day(){return Math.floor(this.minute/DAY);}

  restore(record){
    this.passes.clear();
    this.lastSet=this.sim.elapsed??0;
    const now=record?this.minute:0;
    this.stats={};
    for(const key of Object.keys(TRAINING_STATS))this.stats[key]=count(record?.stats?.[key],100);
    this.sets=count(record?.sets,1e7);
    this.reps=count(record?.reps,1e8);
    this.today=record?.today?.day===Math.floor(now/DAY)?{
      day:record.today.day,sets:count(record.today.sets,SETS_PER_DAY),last:count(record.today.last,now),
      stat:Object.hasOwn(TRAINING_STATS,record.today.stat)?record.today.stat:null,
    }:null;
    if(Array.isArray(record?.passes))for(const row of record.passes.slice(0,64)){
      if(!Array.isArray(row))continue;
      const [id,until]=row;
      if(validId(id) && Number.isSafeInteger(until) && until>now && until<=now+DAY)
        this.passes.set(String(id),until);
    }
  }

  record(){
    const now=this.minute;
    for(const [id,until] of this.passes)if(until<=now)this.passes.delete(id);
    return {passes:Array.from(this.passes),stats:{...this.stats},sets:this.sets,reps:this.reps,today:this.today && {...this.today}};
  }

  remaining(place=this.sim.room?.place){
    return Math.max(0,(this.passes.get(branch(place))||0)-this.minute);
  }

  get done(){return this.today?.day===this.day?this.today.sets:0;}
  get free(){return !this.done && !this.remaining();}
  get level(){return Math.floor(this.stats.strength/5);}

  // One free introductory set a day, even before earning any money.
  // Rest only the muscle group just trained, so changing stations works.
  status(stat,place=this.sim.room?.place){
    if(this.done && !this.remaining(place))return 'pass';
    if(this.done>=SETS_PER_DAY)return 'tomorrow';
    // Till time is monotonic and can stay put if a save resumes at an
    // earlier hour. Also count nine active seconds of recovery in that case.
    if(this.done && this.today.stat===stat && this.minute-this.today.last<3 &&
       (this.sim.elapsed??0)-this.lastSet<9)return 'rest';
    return 'ready';
  }

  finish({stat,reps},clean,hard){
    if(!Object.hasOwn(TRAINING_STATS,stat) || !Number.isInteger(reps) || reps<1 || reps>20)return;
    // The pass was checked at the start. A set already in progress still
    // counts if the receipt expires between the last two repetitions.
    const done=this.done;
    if(done>=SETS_PER_DAY)return;
    const previous=this.level;
    this.lastSet=this.sim.elapsed??0;
    this.sets++;this.reps+=reps;
    this.today={day:this.day,sets:done+1,last:this.minute,stat};
    const quality=count(clean,reps)/reps;
    const gain=Math.min(100-this.stats[stat],(hard?6:4)+Math.round(quality*3));
    this.stats[stat]+=gain;
    return {stat,gain,value:this.stats[stat],grew:this.level!==previous};
  }

  // Shape is always derived from the player's original design. Saving
  // clothes, changing teams or reconnecting cannot apply the gains twice.
  build(design){
    if(!this.level)return design;
    const t=Math.sqrt(this.level/20);
    const grow=(n,amount)=>Math.min(1,(n||0)+amount*t);
    const dials={...design.dials};
    for(const [name,amount] of [['torso-vshape-decr-incr',.29],['torso-scale-depth-decr-incr',.135]]){
      dials[name]=grow(dials[name],amount);
    }
    return {...design,muscle:grow(design.muscle,.78),dials};
  }

  get impact(){return 1+(34*this.stats.strength+16*this.stats.boxing)/10000;}
  get stride(){return 1+.0009*this.stats.cardio;}
  get resistance(){return 1+(32*this.stats.strength+13*this.stats.cardio)/10000;}

  canIssue(place){return branch(place)!==null;}

  issue(place){
    const id=branch(place);
    if(id===null || this.remaining(place))return false;
    this.passes.set(id,this.minute+DAY);
    return true;
  }
}
