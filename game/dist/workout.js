import {roomPoint} from './room.js';
import {stationBusy,stationPath,stationFor,nearbyStation} from './training-stations.js';
import {TRAINING_STATS} from './fitness.js';

const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const turn=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
const settleTime={weightBench:1.45,reformer:1.47,exerciseMat:1.16,spinBike:1.04,barbellRack:1.12};

export function setLoad(f,drill,hard){
  if(!drill.load)return 0;
  const base=drill.load*(1+f.stats.strength/100+(hard ? .35 : 0));
  return 5*Math.round(base/5);
}

export class Workout {
  constructor(sim){this.sim=sim;this.active=null;}

  start(machine,drill,hard=false){
    const sim=this.sim,{player:p,room:r,doorway:view,fitness:f}=sim;
    if(this.active || !machine || machine!==nearbyStation(sim) || !stationFor(machine)?.drills.includes(drill))return false;
    if(stationBusy(view,machine)){sim._say('Someone’s using this one.');return false;}
    if(f.status(drill.stat)!=='ready')return false;
    if(p.carry || sim.shopping?.stockInHand || sim.shopping?.eating || sim.shopping?.basket || sim.shopping?.order){
      sim._say('Free up both hands to train.');return false;
    }
    const from={a:r.a,b:r.b},route=stationPath(view,machine,from,p);
    if(!route){sim._say('Give the person next to you some room.');return false;}
    const load=setLoad(f,drill,hard);
    const active=this.active={
      ...route,view,machine,drill,hard,load,stage:'approach',at:0,time:0,
      reps:0,clean:0,missed:0,pulse:0,phase:0,blend:0,round:0,feedback:'',result:null,
      period:drill.period*(hard ? .914 : 1),width:hard ? .135 : .217,
      mountTime:settleTime[machine.shape]||.87,
    };
    (view.claims??=new Map()).set(machine,active);
    Object.assign(p,{speed:0,velocityX:0,velocityZ:0,vy:0,stealth:false,cover:null,duckAmount:0});
    return true;
  }

  // Score one edge per cycle. Holding a key and repeated inputs between
  // simulation frames cannot score twice. Credit waits for the return.
  tap(){
    const a=this.active;
    if(a?.stage!=='set' || a.pressed)return false;
    const delta=a.phase-.55;
    a.pressed=true;
    a.hit=Math.abs(delta)<=a.width;
    a.perfect=Math.abs(delta)<.072;
    a.feedback=a.perfect?'Perfect':a.hit?'Good':delta<0?'Early':'Late';
    a.pulse=.423;
    return a.hit;
  }

  stop(reason='Set stopped'){
    const a=this.active;
    if(!a || a.stage==='dismount')return;
    if(a.stage==='approach'){this.release();return;}
    a.stage='dismount';a.time=0;a.out=a.blend;a.feedback=reason;
  }

  release(dismount=true){
    const a=this.active;
    if(!a)return;
    const sim=this.sim;
    a.view.group?.userData.train?.(null);
    a.cleanup?.();
    if(dismount && sim.doorway===a.view && sim.room && sim.player.mode==='walk'){
      if(a.stage!=='approach')this.place(a.end,0,sim.player.angle);
      sim.player.velocityX=sim.player.velocityZ=sim.player.speed=0;
    }
    if(a.view.claims.get(a.machine)===a)a.view.claims.delete(a.machine);
    this.active=null;
    if(a.result){
      const {stat,gain,value}=a.result;
      sim._say(a.drill.name+'  ·  '+a.reps+' reps  ·  '+TRAINING_STATS[stat]+' '+(gain?'+'+gain+'   ':'')+value+'/100');
      this.onFinish?.(a.result);
    }
  }

  place(at,up,angle){
    const {player:p,room:r,doorway:v}=this.sim;
    const [x,z]=roomPoint(r,at.a,at.b);
    r.a=at.a;r.b=at.b;
    Object.assign(p,{x,z,y:v.floor+up,angle,speed:0,vy:0,grounded:true,velocityX:0,velocityZ:0});
  }

  step(input,dt,jumping){
    const a=this.active,sim=this.sim,{player:p,room:r}=sim;
    if(!a)return false;
    if(!r || sim.doorway!==a.view || p.reaction || p.armed || sim.ending || p.mode!=='walk' || a.view.handoff ||
       a.view.closed || a.view.claims.get(a.machine)!==a){
      this.release();return false;
    }
    if(jumping || Math.hypot(input.moveX,input.moveZ)>.31)this.stop();
    if(!this.active)return true;
    const {end,spot,drill}=a;
    a.time+=dt;
    a.pulse=Math.max(0,a.pulse-dt);
    if(a.stage==='approach'){
      const next=a.path[a.at],da=next.a-r.a,db=next.b-r.b;
      const dist=Math.hypot(da,db),step=Math.min(dist,dt*1.66);
      const t=dist>1e-5?step/dist:1;
      const aim=dist>.05?Math.atan2(da*r.tx-db*r.nx,da*r.tz-db*r.nz):spot.angle;
      this.place({a:r.a+da*t,b:r.b+db*t},0,turn(p.angle,aim,1-Math.exp(-12*dt)));
      p.speed=step/dt;
      if(dist<=step && ++a.at>=a.path.length){
        a.stage='mount';a.time=0;a.startAngle=p.angle;
      }
      return true;
    }
    if(a.stage==='mount' || a.stage==='dismount'){
      const leaving=a.stage==='dismount';
      const t=Math.min(1,a.time/(a.mountTime*(leaving ? .852 : 1)));
      a.blend=leaving?a.out*(1-smooth(t)):smooth(t);
      const shift=smooth(Math.min(1,a.blend*1.31));
      const rise=smooth(Math.min(1,a.blend*1.75));
      this.place({a:mix(end.a,spot.a,shift),b:mix(end.b,spot.b,shift)},
        spot.up*rise,turn(a.startAngle,spot.angle,smooth(Math.min(1,a.blend*2.57))));
      if(t>=1){
        if(leaving)this.release();
        else{a.stage='set';a.time=0;}
      }
      return true;
    }
    this.place(spot,spot.up,spot.angle);
    a.phase=a.time/a.period;
    if(a.phase>1-a.width*.6 && !a.pressed){
      a.feedback='Miss';a.pressed=true;a.pulse=.37;
    }
    if(a.phase>=1){
      if(a.hit){a.reps++;if(a.perfect)a.clean++;}
      else a.missed++;
      a.round++;a.pressed=a.hit=a.perfect=false;
      a.time-=a.period;a.phase=a.time/a.period;
      if(a.reps>=drill.reps){
        a.result=sim.fitness.finish(drill,a.clean,a.hard);
        this.stop('Set complete');
      }else if(a.missed>=3)this.stop('Missed three beats');
    }
    return true;
  }
}
