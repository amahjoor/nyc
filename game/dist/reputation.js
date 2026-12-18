// Long-term conduct belongs to the player. Individual relationships live
// in phone-relationships.js. Neither score files a police report.
const harms={
  fare:[1,'Skipped a fare'], glass:[2,'Broke into a car'], brandish:[3,'Threatened someone with a weapon'],
  threat:[2,'Intimidated someone'], theft:[4,'Stole property'], check:[4,'Walked out on a check'],
  pickpocket:[5,'Took someone’s wallet'], robbery:[12,'Held up a store'], carjack:[10,'Took an occupied car'],
  ramPatrol:[4,'Rammed a patrol car'], runDown:[8,'Hit someone with a vehicle'],
  assault:[5,'Struck someone'], hitOfficer:[6,'Struck a police officer'], shooting:[11,'Shot someone'],
  killing:[20,'Killed someone'], officerDown:[20,'Killed a police officer'],
};
const benefits={
  intervene:[3,'Stopped a street theft'],
  tip:[1,'Left a generous tip'], gift:[2,'Shared a meal or drink'], aid:[3,'Helped a neighbor'],
};
const QUIET_TIME=90, KINDNESS_INTERVAL=120;
const whole=(n,limit)=>Number.isFinite(n)?Math.max(0,Math.min(limit,Math.floor(n))):0;
export const reputationBands=[
  {min:0,name:'Low profile',color:'#fffdf7'},
  {min:1,name:'Noticed',color:'#ffe135'},
  {min:15,name:'Trouble',color:'#ff8432'},
  {min:35,name:'Dangerous',color:'#ff3541'},
  {min:65,name:'Feared',color:'#bc61ff'},
  {min:85,name:'Notorious',color:'#424347',outline:'#f4f6f6'},
];

// The key and the marker change at the same score, including at 85.
export const reputationScale='linear-gradient(90deg,'+reputationBands.map((band,i)=>
  band.color+' '+band.min+'% '+(reputationBands[i+1]?.min??100)+'%').join(',')+')';

export function reputationLevel(score){
  return reputationBands.findLast(band=>band.min<=whole(score,100));
}

const reason=key=>key==='quiet'?'Time out of trouble':
  Object.hasOwn(harms,key)?harms[key][1]:Object.hasOwn(benefits,key)?benefits[key][1]:'';

export class Reputation {
  constructor(record){this.restore(record);}
  restore(record){
    this.score=whole(record?.score,100);
    this.goodTurns=whole(record?.goodTurns,1e6);
    this.quiet=whole(record?.quiet,QUIET_TIME-1);
    this.cooldown=whole(record?.cooldown,KINDNESS_INTERVAL);
    this.last=typeof record?.last==='string' && reason(record.last)?record.last:'';
    this.targets=new WeakMap();
    this.lastThreat=-Infinity;
  }
  record(){
    // Progress is sampled frequently. Quantize timers to avoid a storage
    // write on every frame, and never serialize references to actors.
    return {score:this.score,goodTurns:this.goodTurns,last:this.last,
      quiet:Math.floor(this.quiet/10)*10,cooldown:Math.ceil(this.cooldown/10)*10};
  }
  get band(){return reputationLevel(this.score);}
  get description(){return reason(this.last);}
  get title(){return this.score===0 && this.goodTurns>=3?'Good neighbor':this.band.name;}
  step(dt,safe){
    if(!(dt>0) || !Number.isFinite(dt))return;
    if(this.cooldown>0)this.cooldown=Math.max(0,this.cooldown-dt);
    if(!safe || !this.score)return;
    this.quiet+=dt;
    if(this.quiet+1e-8<QUIET_TIME)return;
    const amount=Math.floor((this.quiet+1e-8)/QUIET_TIME);
    this.score=Math.max(0,this.score-amount);
    this.quiet=this.score?Math.max(0,this.quiet-amount*QUIET_TIME):0;
    this.last='quiet';
  }
  help(kind){
    if(!Object.hasOwn(benefits,kind) || this.cooldown>0)return false;
    this.goodTurns=Math.min(1e6,this.goodTurns+1);
    this.score=Math.max(0,this.score-benefits[kind][0]);
    if(!this.score)this.quiet=0;
    this.cooldown=KINDNESS_INTERVAL;this.last=kind;
    return true;
  }
  harm(kind,now,{target,weapon}={}){
    if(weapon && (kind==='assault'||kind==='hitOfficer'))kind='shooting';
    if(!Object.hasOwn(harms,kind))return;
    if(kind==='brandish' || kind==='threat'){
      if(now-this.lastThreat<8)return;
      this.lastThreat=now;
    }
    let amount=harms[kind][0];
    // During one encounter, escalating a punch to a shooting or a death
    // counts the worst outcome for that person. Other victims still count.
    if(target && typeof target==='object' &&
      ['assault','shooting','hitOfficer','runDown','killing','officerDown'].includes(kind)){
      const previous=this.targets.get(target);
      const spent=previous && now-previous.at<12?previous.cost:0;
      this.targets.set(target,{at:now,cost:Math.max(spent,amount)});
      amount-=spent;
    }
    this.quiet=0;
    if(amount<=0)return;
    this.score=Math.min(100,this.score+amount);
    this.last=kind;
  }
}
