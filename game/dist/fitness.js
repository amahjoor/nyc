// The receipt follows the city's business clock, including time skipped
// during a hotel stay. A pass is local to one branch, on both its floors.
const DAY=1440;
const validId=id=>(typeof id==='string' && id.length>0 && id.length<=192) || Number.isSafeInteger(id);
const branch=place=>place?.kind==='gym' && validId(place.id)?String(place.id):null;

export class Fitness {
  constructor(sim){
    this.sim=sim;
    this.passes=new Map();
  }

  get minute(){return Math.floor(this.sim.sites.minutes());}
  get day(){return Math.floor(this.minute/DAY);}

  restore(record){
    this.passes.clear();
    const now=this.minute;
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
    return {passes:Array.from(this.passes)};
  }

  remaining(place=this.sim.room?.place){
    return Math.max(0,(this.passes.get(branch(place))||0)-this.minute);
  }

  canIssue(place){return branch(place)!==null;}

  issue(place){
    const id=branch(place);
    if(id===null || this.remaining(place))return false;
    this.passes.set(id,this.minute+DAY);
    return true;
  }
}
