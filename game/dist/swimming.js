// The simulation tracks the feet for walking and an upright reference
// point for swimming. Animation rotates the torso about the shoulders so
// a stroke does not move the swimmer's breath test through the surface.
export const FLOAT_DEPTH=1.42;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const damp=(a,b,rate,dt)=>a+(b-a)*(1-Math.exp(-rate*dt));
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};

function event(sim,kind,amount){
  const p=sim.player;
  sim.moveEvents.push({kind,waterEffect:true,x:p.x,y:p.water.level,z:p.z,amount,angle:p.angle,depth:p.water.depth});
}

export function swimStep(sim,column,input,dt){
  const p=sim.player, entry=!Number.isFinite(p.water?.age), speed=Math.abs(p.speed||0);
  if(entry)p.water={age:0,air:1,phase:0,depth:0,effort:0,tilt:0,held:0};
  const w=p.water;
  const {bed,level}=column;
  w.level=level;w.bed=bed;w.tidal=column.tidal;
  const surface=level-FLOAT_DEPTH, target=Math.max(bed,surface);
  const deep=bed<surface-.02, dive=input.lift<0 && deep, rise=input.lift>0;
  if(entry){
    p.standing=p.airCarry=p.touchdown=p.cover=null;
    p.transportId=null;p.slide=0;p.airGap=null;
    sim._footJump=null;
    const impact=Math.max(0,-p.vy||0);
    p.vy=-Math.min(10,impact*.58);
    w.plunge=deep?clamp((impact-5)/8,0,1):0;
    event(sim,'splash',clamp(.15+impact*.053+speed*.03,.15,1.6));
    if(deep)sim._say('Swim to a low edge to climb out. Shift dives. Space surfaces.',5);
  }
  w.age+=dt;
  // Retain downward momentum briefly on high entries. A wader slips
  // gently down to shoulder depth and a short drop barely dips the face.
  if(p.y>target || w.age<.32 && w.plunge>0){
    const sink=2.65+w.plunge*2.8;
    p.vy=damp(p.vy,-sink,5,dt);
    p.y=Math.max(bed,p.y+p.vy*dt);
    if(!dive && !w.plunge && p.y<target){p.y=target;p.vy=0;}
  }else{
    const vertical=dive?-1.64:rise?2.25:.76;
    p.vy=damp(p.vy,vertical,rise?6:4.4,dt);
    p.y=clamp(p.y+p.vy*dt,bed,target);
    if(p.y===bed && p.vy<0 || p.y===target && p.vy>0)p.vy=0;
  }
  p.grounded=!deep && p.y<=bed+.025;
  const previous=w.depth;
  w.depth=Math.max(0,level-p.y-1.57);
  const vertical=dive || rise || w.age<.4 && w.plunge?Math.abs(p.vy):0;
  w.effort=damp(w.effort,clamp(Math.hypot(speed,vertical)*.68,0,1),5,dt);
  // Pitch follows the actual direction of travel. A forward dive is
  // shallower than a straight descent at the same downward speed.
  const pitch=w.depth>0 || dive?Math.atan2(-p.vy,Math.max(.08,speed))/(Math.PI*.5):0;
  w.tilt=damp(w.tilt,pitch,4,dt);
  const phase=w.phase;
  w.phase+=dt*(.66+Math.min(2.5,speed)*.27);
  if(!p.grounded && speed>.4 && w.age>.52 && w.depth===0 && Math.floor(phase/.74)!==Math.floor(w.phase/.74))
    event(sim,'stroke',w.effort);
  if(w.depth>0){
    const held=w.held;
    w.held+=dt;
    if(!previous && w.age>.5)event(sim,'duckUnder',.48);
    w.air=Math.max(0,w.air-dt*(1+.23*w.effort)/36);
    if(Math.floor(held/1.42)!==Math.floor(w.held/1.42))event(sim,'bubbles',1-w.air);
    if(w.air<=.25 && !w.warned){sim._say('Low on air. Swim up to breathe.',3);w.warned=true;}
    if(!w.air && !sim.ending){
      sim.health=Math.max(0,sim.health-dt*13);
      if(!sim.health)sim._downed='drowning';
    }
  }else{
    if(previous && w.held>.45)event(sim,'resurface',Math.min(1,.18+w.held*.055));
    w.held=0;
    w.air=Math.min(1,w.air+dt*.19);
    if(w.air>.48)w.warned=false;
  }
}

// Check the landing as well as the lip. A wall, parked car or another
// strip of water behind a narrow rail must never become an exit.
export function reachBank(sim,next,radius){
  const p=sim.player,w=p.water;
  const dx=next.x-p.x,dz=next.z-p.z,d=Math.hypot(dx,dz);
  const floorAt=(x,z)=>sim._sampleSurface?.(x,z,{mode:'walk',referenceHeight:w.level+.5});
  const edge=floorAt(next.x,next.z);
  const height=edge?.elevation??0;
  if(w.depth>.05 || !d || height<w.level-.32 || !Number.isFinite(height))return false;
  if(height-p.y<.48){
    Object.assign(p,{x:next.x,z:next.z,water:null,y:height,grounded:true,vy:0});
    return true;
  }
  if(height>w.level+2.4){
    if(!w.hint || w.age>w.hint+5){
      sim._say('Too high. Look for a lower edge or a pier ladder.',3);w.hint=w.age;
    }
    return false;
  }
  const x=next.x+dx/d*.64,z=next.z+dz/d*.64;
  const top=floorAt(x,z)?.elevation??height;
  if(!Number.isFinite(top) || Math.abs(top-height)>.4 || sim.city.waterColumn(x,z,p) ||
     sim.isBlocked(x,z,radius,{baseHeight:top,ignoreWater:true}) || sim._nearCar(x,z,radius,null,top))return false;
  w.exit={t:0,start:{x:p.x,y:p.y,z:p.z},x,z,y:top,duration:.75+Math.max(0,top-w.level)*.32};
  p.angle=Math.atan2(dx,dz);p.speed=p.velocityX=p.velocityZ=p.vy=0;
  event(sim,'stroke',.8);
  return true;
}

export function climbOut(p,dt){
  const c=p.water.exit;
  c.t=Math.min(1,c.t+dt/c.duration);
  const forward=ease((c.t-.4)/.53),up=ease((c.t-.04)/.78);
  p.x=c.start.x+(c.x-c.start.x)*forward;p.z=c.start.z+(c.z-c.start.z)*forward;
  p.y=c.start.y+(c.y-c.start.y)*up;
  if(c.t===1){p.water=null;p.grounded=true;}
}
