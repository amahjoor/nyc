import {RAMP_FRACTION,platformTrainOffset,CAR_CENTRES,CAR_HALF_LENGTH,TRAIN_X} from './subway-service.js';
import {StationPA} from './station-pa.js';

const unit=x=>Math.max(0,Math.min(1,x));
const tau=Math.PI*2;

// Use the derivative of the train's actual distance curve. Timetable
// seconds advance faster than real seconds and have no useful pitch.
export function railMotion(j){
  if(j.impact)return {speed:j.impact.velocity,load:0,brake:1};
  if(j.phase==='running'){
    const f=unit(1-j.remaining/j.duration);
    const cruise=j.metres/(j.duration*(1-RAMP_FRACTION));
    const speed=cruise*Math.min(1,f/RAMP_FRACTION,(1-f)/RAMP_FRACTION);
    return {speed,load:unit(1.17-f/RAMP_FRACTION),brake:unit((f-.79)/.049)};
  }
  const offset=platformTrainOffset(j);
  if(j.phase==='waiting' && offset!=null)
    return {speed:28.8*j.remaining/5,load:0,brake:1};
  if(j.phase==='departing')
    return {speed:37*(1-j.remaining/j.duration),load:1,brake:0};
  return {speed:0,load:0,brake:0};
}

// A single reusable mono buffer for wheelsets, traction and flange tones.
// Each repeating region is an integer number of cycles or crossfaded.
export function rollingStock(c){
  const rate=22050,times={rail:3,drive:1,brakes:2,air:1.5};
  const buffer=c.createBuffer(1,rate*7.5,rate),data=buffer.getChannelData(0);
  const regions={};
  let start=0,state=1092231;
  const noise=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/2147483648-1);
  for(const [name,length] of Object.entries(times)){
    const count=Math.round(length*rate),overlap=1024;
    let low=0,bass=0,last=0;
    for(let i=0;i<count+overlap;i++){
      const n=noise(),t=i/rate;
      low+=.088*(n-low);bass+=.014*(low-bass);
      let y;
      if(name==='rail'){
        // A pair of wheelsets passes each joint. The closer pair under
        // the seat has a brighter attack than the other end of the car.
        const a=t%1.5,b=(t+.79)%1.5;
        const hit=u=>Math.exp(-u*46)+.86*Math.exp(-((u+1.363)%1.5)*46);
        const impact=hit(a)+.58*hit(b);
        const grain=.58+.12*Math.sin(tau*3*t)+.085*Math.sin(tau*19*t);
        y=grain*(.97*bass+.59*low+.042*n)+impact*(.31*Math.sin(tau*79*t)+.26*low+.15*n);
      }else if(name==='drive'){
        const shaft=tau*68*t+.12*Math.sin(tau*11*t);
        y=.125*Math.sin(shaft)+.078*Math.sin(shaft*2)+.042*Math.sin(shaft*7)
          +.026*Math.sin(shaft*10)+.036*Math.sin(shaft*13)+.015*Math.sin(shaft*15);
      }else if(name==='brakes'){
        const bend=tau*894*t+2.2*Math.sin(tau*1.5*t)+.241*Math.sin(tau*7*t);
        y=(.63+.23*Math.cos(tau*3*t)+.1*Math.sin(tau*8*t))*
          (.088*Math.sin(bend)+.042*Math.sin(bend*1.5)+.076*Math.sin(tau*913*t)+.21*low)+.054*n;
      }else{
        y=.46*(n-last)*Math.min(1,t*24)*Math.exp(-t*2.92)+.12*low*Math.exp(-t*1.7);
        last=n;
      }
      y=Math.max(-.96,Math.min(.96,y));
      if(name==='air'){
        if(i>=count)break;
        y*=unit(i/80)*unit((count-1-i)/500);
      }
      if(i<count)data[start+i]=y;
      else{
        const u=(i-count)/overlap;
        data[start+i-count]=data[start+i-count]*u+y*(1-u);
      }
    }
    regions[name]=[start/rate,length];start+=count;
  }
  return {buffer,regions};
}

// The mix belongs to the moving train. From the platform the same train
// recedes along the tracks. At a fare gate only the muffled low end carries.
export function railPosition(visit,yaw=0){
  const j=visit.journey;
  if(j.aboard)return {gain:1,pan:0,cutoff:1};
  const off=platformTrainOffset(j);
  if(visit.section!=='station' || off==null)return {gain:0};
  const x=TRAIN_X-j.x;
  const z=Math.max(CAR_CENTRES[0]+off-CAR_HALF_LENGTH-j.z,
    Math.min(0,CAR_CENTRES.at(-1)+off+CAR_HALF_LENGTH-j.z));
  const angle=yaw-(visit.trackAngle||0);
  const pan=.76*(z*Math.sin(angle)-x*Math.cos(angle))/Math.max(2,Math.hypot(x,z));
  const front=unit((j.z+14)/15);
  const gain=front*unit((72-Math.abs(off))/14)/(1+(z/25)**2);
  return {gain,pan,cutoff:.33+.55*front};
}

export function mixRail(world,visit,bank,speech,position){
  const j=visit.journey;
  const {speed,load,brake}=railMotion(j);
  const travel=unit(speed/23);
  const {gain:reach,pan:side}=position;
  const dip=speech ? .61 : 1;
  const loop=(name,gain,rate,cutoff,pan=side,pack=bank)=>{
    const at={gain:reach*dip,pan,cutoff:cutoff*position.cutoff};
    world.mixLoop('train-'+name,name,at,gain,rate,pack);
  };
  loop('subway',j.aboard ? .357+.16*travel : .31,.95+travel*.079,5200,side,null);
  if(speed<.045)return;
  const roll=Math.sqrt(travel);
  loop('rail',(.13+.52*roll)*unit(speed/2),.28+.9*travel,1260+travel*3840);
  loop('drive',(.065+.38*load+.11*brake)*unit(speed/2),.38+1.41*travel,3200);
  loop('brakes',.39*brake*unit(speed/2)*unit((17-speed)/8),.78+.53*travel,5200,-side*.45);
}

export class TrainSound{
  constructor(world){
    this.world=world;
    this.pa=new StationPA(world);
  }
  update(visit){
    const {world}=this,j=visit?.journey;
    if(!j?.service || !j.inside){
      this.pa.silence();
      this.service=null;
      return;
    }
    const pos=railPosition(visit,world.yaw);
    const speaking=this.pa.update(j,pos);
    if(pos.gain<.005){
      this.service=null;
      return;
    }
    this.bank??=rollingStock(world.c);
    mixRail(world,visit,this.bank,speaking,pos);
    // Door edges are physical events. Boarding, pausing, and switching
    // platforms mid-dwell must not restart the pneumatic motor.
    if(this.service===j.service && j.phase==='dwell'){
      const play=(name,level,rate,bank)=>world.source(name,false,level*pos.gain,pos.pan,
        rate,pos.cutoff*5400,bank);
      if(this.phase!=='dwell')play('air',.32,.87,this.bank);
      if(this.open!==j.doorsOpen){
        const rate=j.doorsOpen ? .94 : 1.09;
        const door=play('railDoor',j.doorsOpen ? .44 : .53,rate);
        if(door)door.gain.gain.setTargetAtTime(0,door.started+door.length/rate-.21,.039);
      }
    }
    this.phase=j.phase;
    this.service=j.service;
    this.open=j.doorsOpen;
  }
}
