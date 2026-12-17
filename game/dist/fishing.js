// Species found in Hudson River Park's Estuarine Sanctuary.
// https://hudsonriverpark.org/app/uploads/2020/03/FishPoster.pdf
// Sizes, lure preferences and fight parameters are game tuning.
export const FISHING_SPOTS=[
  {name:'Fishing · Brooklyn waterfront',borough:'Brooklyn',x:514.07,z:2225.09,angle:-.635,exact:true},
  {name:'Fishing · Pier 11',borough:'Manhattan',x:-431.43,z:2250.52,angle:-2.417,exact:true},
  {name:'Fishing · Hudson River',borough:'Manhattan',x:-968.99,z:218.15,angle:2.984,exact:true},
];
export const BAITS=['Sandworm','Silver plug','Clam'];
export const SPECIES=[
  {id:'perch',name:'White perch',low:16,high:34,build:.015,pull:.49,baits:[8,1,3],color:0x678984},
  {id:'scup',name:'Scup',low:18,high:41,build:.018,pull:.57,baits:[6,1,7],color:0x8d8aa9},
  {id:'toadfish',name:'Oyster toadfish',low:17,high:34,build:.017,pull:.63,baits:[3,0,7],color:0x7f6738},
  {id:'fluke',name:'Summer flounder',low:29,high:66,build:.011,pull:.78,baits:[3,4,4],color:0x92784d},
  {id:'tautog',name:'Tautog',low:26,high:59,build:.019,pull:.86,baits:[1,0,5],color:0x4f5750},
  {id:'weakfish',name:'Weakfish',low:31,high:70,build:.011,pull:.84,baits:[4,5,1],color:0x8e8b73},
  {id:'bluefish',name:'Bluefish',low:31,high:83,build:.012,pull:1.03,baits:[1,7,0],color:0x456b88},
  {id:'striper',name:'Striped bass',low:35,high:97,build:.013,pull:1.07,baits:[2,6,2],color:0x606e78},
];
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const damp=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const forward=(p,angle,r)=>({x:p.x+Math.sin(angle)*r,z:p.z+Math.cos(angle)*r});
const feet=m=>(m*3.28084).toFixed(0)+' ft';
export const sizeLabel=({length,weight})=>(length/2.54).toFixed(1)+' in · '+(weight/453.592).toFixed(2)+' lb';

export function fishFor(random,bait,distance,depth,hour){
  const lowSun=hour<8 || hour>=17;
  const weights=SPECIES.map(f=>{
    const rock=['toadfish','tautog','scup'].includes(f.id),runner=f.pull>1;
    let w=f.baits[bait];
    if(rock && distance<13)w*=2;
    if(runner)w*=(lowSun?1.65:1)*(distance>=19?1.7:.67);
    if(depth>4 && (f.id==='fluke' || rock))w*=1.35;
    return w;
  });
  let draw=random()*weights.reduce((a,b)=>a+b,0);
  const species=SPECIES.find((_,i)=>(draw-=weights[i])<0)??SPECIES[0];
  const fraction=Math.pow(random(),1.62);
  const length=Math.round(species.low+(species.high-species.low)*fraction);
  return {species,length,weight:Math.round((.9+.2*random())*species.build*length**3),
    strength:species.pull*(.86+.29*fraction)};
}

function allowed(sim){
  const p=sim.player;
  return p.mode==='walk' && !p.vehicleId && !sim.ending && !sim.room && !sim.subway && !sim.busPassenger &&
    !sim.ferry?.ride && !sim.seat && !sim.heat && !p.armed && !p.move && !p.inPickup && !p.standing &&
    !p.water && !p.carry && !sim.shopping?.basket && !sim.shopping?.outsideCheck?.() && p.grounded!==false && !p.reaction && !p.swing;
}

export function hullAt(boats,x,z){
  if(!boats)return false;
  for(const boat of boats){
    const {spec,angle}=boat;
    if(spec.kind!=='boat')continue;
    const dx=x-boat.x,dz=z-boat.z;
    if(Math.abs(dx)>spec.length || Math.abs(dz)>spec.length)continue;
    const c=Math.cos(angle),s=Math.sin(angle);
    if(Math.abs(dx*c-dz*s)<spec.radius+.28 && Math.abs(dx*s+dz*c)<spec.length*.5+.28)return true;
  }
  return false;
}

// Check the entire stretch from the bank to the target. A thin pier,
// island or boat in the middle blocks a cast even if the endpoint is wet.
export function castLane(origin,angle,waterAt,blocked,max=32){
  let first=0,last=0,level;
  for(let i=1;i<=Math.ceil(max*2);i++){
    const d=i*.5,pt=forward(origin,angle,d);
    const water=waterAt(pt.x,pt.z);
    if(!water || water.level-water.bed<.32){
      if(first)break;
      if(d>4)return null;
      continue;
    }
    if(!first){
      first=d;level=water.level;
      if(origin.y-level>7 || origin.y<level+.08)return null;
    }
    if(blocked?.(pt.x,pt.z,water.level))break;
    last=d;
  }
  if(!first || last<first+4)return null;
  return {angle,edge:first,level,min:first+1.42,max:last-.27};
}

export class PierFishing {
  constructor(sim,{waterAt,nearWater,blocked,hour,random=Math.random}={}){
    this.sim=sim;this.random=random;this.bait=0;this.active=null;
    this.waterAt=waterAt??((x,z)=>sim.city.waterColumn?.(x,z));
    this.nearWater=nearWater??this.waterAt;
    this.blocked=blocked??((x,z)=>hullAt(sim.transport?.rides,x,z));this.hour=hour??(()=>12);
    this.log={};
  }
  restore(data){
    this.log={};
    for(const f of SPECIES){
      const item=data?.[f.id];
      if(item && Number.isSafeInteger(item.count) && item.count>0 && item.count<=1e7 &&
          Number.isInteger(item.length) && item.length>=f.low && item.length<=f.high &&
          Number.isInteger(item.weight) && item.weight>0 && item.weight<=20000){
        this.log[f.id]={count:item.count,length:item.length,weight:item.weight};
      }
    }
  }
  journal(){
    return SPECIES.map(f=>{
      const item=this.log[f.id];
      const note=item?item.count+' landed · Best '+sizeLabel(item):'No catches yet';
      return {name:f.name,note};
    });
  }
  site(yaw,force=false){
    const sim=this.sim,p=sim.player;
    if(!allowed(sim) || this.active || sim.ferry?.near() || p.y>8)return null;
    const angle=Number.isFinite(yaw)?yaw:p.angle;
    if(!force && this.cache && this.cache.until>sim.elapsed && gap(p,this.cache)<.45 &&
      Math.cos(angle-this.cache.angle)>.91)return this.cache.site;
    const cache=this.cache={x:p.x,z:p.z,angle,until:sim.elapsed+.3,site:null};
    for(const t of [0,-.52,.52,-1.05,1.05]){
      const a=angle+t,test=forward(p,a,4);
      if(!this.nearWater(test.x,test.z))continue;
      const lane=castLane(p,a,this.waterAt,this.blocked,22);
      if(lane){cache.site=lane;break;}
    }
    return cache.site;
  }
  start(yaw){
    const site=this.site(yaw,true);
    if(!site)return false;
    const p=this.sim.player;
    const origin={x:p.x,y:p.y,z:p.z};
    this.active={origin,site,angle:site.angle,aim:0,stage:'ready',age:0,power:.4,
      tension:0,turn:0,crank:0,line:0,lean:0,held:false};
    Object.assign(p,{angle:site.angle,speed:0,velocityX:0,velocityZ:0,cover:null,guard:0,stealth:false});
    this.target();
    return true;
  }
  pack(){
    this.active=null;this.cache=null;
  }
  target(){
    const r=this.active;
    const lane=castLane(r.origin,r.angle,this.waterAt,this.blocked);
    r.lane=lane;
    const distance=lane?lane.min+r.power*(lane.max-lane.min):6;
    r.target={...forward(r.origin,r.angle,distance),y:r.site.level,distance};
  }
  changeBait() {
    if(this.active?.stage!=='ready')return false;
    this.bait=(this.bait+1)%BAITS.length;return true;
  }
  enter(stage){
    const r=this.active;
    r.stage=stage;r.age=0;r.held=false;r.reeling=false;
  }
  cast(){
    const r=this.active;
    this.target();
    if(!r.lane){this.sim._say('Aim over open water.',2);this.enter('ready');return;}
    r.charge=r.age;
    r.duration=.53+.036*r.target.distance;
    r.line=r.target.distance;r.lean=0;
    this.enter('cast');
  }
  splash(amount,kind='splash'){
    const r=this.active;
    this.sim.moveEvents.push({kind,waterEffect:true,...r.float,y:r.site.level,angle:r.angle,amount,depth:0});
  }
  land(){
    const r=this.active;
    const {length,weight,species}=r.fish;
    const last=this.log[species.id],count=(last?.count??0)+1;
    r.best=!last || weight>last.weight;
    this.log[species.id]=r.best?{length,weight,count}:{...last,count};
    this.enter('landed');
  }
  miss(message){
    this.enter('miss');
    this.active.message=message;
    this.active.tension=0;
  }
  press(){
    const r=this.active;
    if(!r)return false;
    switch(r.stage){
      case 'ready':
        this.enter('power');r.power=0;r.held=true;this.target();break;
      case 'power':this.cast();break;
      case 'wait':this.miss('Too soon. Wait for the float to dive.');break;
      case 'bite':
        this.enter('fight');
        Object.assign(r,{stamina:1,tension:.39,danger:0,slack:0,run:1.55,activeRun:true,side:this.random()>.5?1:-1,
          lateral:0,distance:r.line,reeling:false,held:false});
        this.splash(.46);break;
      case 'fight':r.reeling=!r.reeling;r.held=r.reeling;r.pressed=r.age;break;
      case 'landed':this.enter('release');break;
      case 'miss':this.reset();break;
      default:return false;
    }
    return true;
  }
  release(){
    const r=this.active;
    if(!r?.held)return;
    r.held=false;
    // A short tap also works on a controller or touch screen. Tap again
    // to cast or to stop reeling. A long press ends on release.
    if(r.stage==='power' && r.age>.17)this.cast();
    else if(r.stage==='fight' && r.age-r.pressed>.17)r.reeling=false;
  }
  reset(){
    const r=this.active;
    this.enter('ready');
    Object.assign(r,{tension:0,line:0,lean:0,power:.4,fish:null,float:null,activeRun:false,side:0,stamina:0});
    this.target();
  }
  fight(r,dt,turn){
    const f=r.fish,rand=this.random;
    r.run-=dt;
    if(r.run<=0){
      r.activeRun=!r.activeRun && r.stamina>.065;
      r.side=rand()<.3?r.side:-r.side;
      r.run=r.activeRun ? .79+rand()*.71*f.strength:1.29+rand()*1.51;
      if(r.activeRun)this.splash(.15+.23*f.strength);
    }
    const pull=r.activeRun?(.53+.23*f.strength)*(.85+.15*r.stamina):.225+.075*r.stamina;
    const counter=r.activeRun?turn*r.side:0;
    r.lean=damp(r.lean,turn,7,dt);
    // The spool yields under a run. Pulling against the run softens
    // the peak. Cranking hard through it risks a broken leader.
    const load=pull+(r.reeling ? .495:0)+.1*counter+.034*Math.sin(r.age*7);
    r.tension=damp(r.tension,Math.max(.02,load),5.5,dt);
    r.danger=clamp(r.danger+dt*(r.tension>.97?1:-2),0,.48);
    r.slack=clamp(r.slack+dt*(!r.reeling && !r.activeRun?1:-2),0,2.4);
    if(r.danger>=.48){this.miss('Line snapped. Ease off during a run.');return;}
    if(r.slack>=2.4 || r.age>90){this.miss('The hook slipped. Reel when the fish slows.');return;}
    const gain=1.2-.4*f.strength;
    if(r.reeling || r.activeRun)r.stamina=Math.max(0,r.stamina-dt*gain*(r.activeRun ? .065-.032*counter:.17));
    const payout=r.activeRun?1.32*f.strength*(.6+r.stamina*.4)*(1+.41*counter):0;
    const retrieve=r.reeling?(r.activeRun?1.68:2.7+1.72*(1-r.stamina)):0;
    r.line=clamp(r.line+(payout-retrieve)*dt,r.lane.min-.15,r.lane.max);
    r.crank+=dt*retrieve*4.5;
    const sideMotion=r.activeRun ? -.18*r.side : .035*Math.sin(r.age*1.9);
    r.lateral=damp(r.lateral,sideMotion,1.04,dt);
    const pos=forward(r.origin,r.angle+r.lateral,r.line);
    // Drift back to the tested cast direction when a fish runs toward a pier.
    if(!this.waterAt(pos.x,pos.z)){r.lateral=0;Object.assign(pos,forward(r.origin,r.angle,r.line));}
    r.float={...pos,y:r.site.level+.025*Math.sin(r.age*6)};
    if(r.line<=r.lane.min && r.stamina<=.33){
      r.hoistFrom={...r.float};this.splash(.37);this.enter('lift');
    }
  }
  step(input,dt){
    const r=this.active,p=this.sim.player;
    if(!r)return false;
    const sim=this.sim;
    if(!allowed(sim) || gap(p,r.origin)>.48 || Math.abs((p.y??0)-r.origin.y)>.5 || input.forward<-.45){
      this.pack();return false;
    }
    r.age+=dt;
    const turn=Math.abs(input.turn)>.12?input.turn:0;
    r.turn=damp(r.turn,turn,10,dt);
    const rand=this.random;
    if(r.stage==='ready'||r.stage==='power'){
      r.aim=clamp(r.aim-r.turn*dt*1.1,-1.23,1.23);
      p.angle=r.angle=r.site.angle+r.aim;
      if(r.stage==='power')r.power=.5-.5*Math.cos(r.age*Math.PI/1.36);
      if(r.stage==='power' && r.age>8){this.reset();return true;}
      if((r.nextProbe??0)<=sim.elapsed){
        this.target();r.nextProbe=sim.elapsed+.055;
      }
    }else if(r.stage==='cast'){
      const t=clamp((r.age-.21)/r.duration);
      const height=p.y+2.06;
      r.float={...forward(p,r.angle,1.74+(r.line-1.74)*t),
        y:height+(r.site.level-height)*t+(.46*r.line+2.2)*t*(1-t)};
      if(t===1){
        this.enter('wait');this.splash(.23);
        r.bite=3.5+rand()*5.4;
        r.window=1.35+rand()*.63;
        const depth=r.site.level-(this.waterAt(r.target.x,r.target.z)?.bed??r.site.level-3);
        r.fish=fishFor(rand,this.bait,r.line,depth,this.hour());
      }
    }else if(r.stage==='wait' || r.stage==='bite'){
      const down=r.stage==='bite';
      r.nibble=!down && ((r.bite-r.age<1.57 && r.bite-r.age>1.36) || (r.bite-r.age<.71 && r.bite-r.age>.52));
      const drift=.064*Math.sin(r.age*1.6);
      r.float={x:r.target.x+drift,z:r.target.z+.08*Math.sin(r.age*.98),
        y:r.site.level+.04*Math.cos(r.age*3.9)-(down ? .28 : r.nibble ? .105 : 0)};
      if(!down && r.age>=r.bite){this.enter('bite');this.splash(.17);}
      if(down && r.age>r.window)this.miss('It spat the bait. Strike as the float dives.');
    }else if(r.stage==='fight')this.fight(r,dt,turn);
    else if(r.stage==='lift' && r.age>=1.26)this.land();
    else if(r.stage==='release' && r.age>=1){
      r.float={...r.hoistFrom};this.splash(.47);this.reset();
    }else if(r.stage==='miss' && r.age>3.3)this.reset();
    return true;
  }
}

export function tackleHint(r,bait){
  switch(r.stage){
    case 'ready':return [BAITS[bait]+' · '+(r.lane?feet(r.target.distance):'Obstructed'),'A / D aim · Hold E to cast · G switch bait'];
    case 'power':return [r.lane?'Cast · '+feet(r.target.distance):'Aim over open water',r.held?'Release E to cast':'E · Cast'];
    case 'cast':return ['Casting',feet(r.line)];
    case 'wait':return [r.nibble?'Nibble…':'Watch the float','Wait for it to go under'];
    case 'bite':return ['Strike!','E · Set the hook'];
    case 'fight':return [r.activeRun?(r.run<.36?'Slowing down':'Running '+(r.side>0?'right':'left')):'Reel in · '+feet(r.line),
      r.activeRun?(r.reeling?'Ease off!':r.side>0?'A · Pull left':'D · Pull right'):r.run<.36 && r.stamina>.065?'Another run coming':r.reeling?'Reeling · E to ease':'Hold E to reel'];
    case 'lift':return ['Landing…',r.fish.species.name];
    case 'landed':return [r.fish.species.name+(r.best?' · Personal best':''),sizeLabel(r.fish)+' · E release'];
    case 'release':return ['Back to the river',r.fish.species.name];
    case 'miss':return ['Fish got away',r.message];
  }
}
