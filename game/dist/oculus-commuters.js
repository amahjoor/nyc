import {dress,seeded,figureOf} from './crowd.js';
import {clamp,worldPoint,turnBetween} from './subway-space.js';
import {DOOR,UPPER,VESTIBULE,TURN,LOWER,GALLERY,hallFloor,hallFlight} from './oculus-plan.js';

const looks=['office','suit','casual','worker','visitor','evening','athletic'];
const smooth=t=>t*t*(3-2*t);
const wrap=(d,n)=>((d%n)+n)%n;

// Routes start and end beyond the door leaves. A person in the middle
// of the floor keeps their direction and pace as the player turns.
export function concourseCrowd(plan,gates,now=0){
  const people=[],walking=[],used=new Set();
  const random=seeded(20711);
  function cast(){
    let look;
    for(let k=0;k<5;k++){
      look=dress(looks[Math.floor(random()*looks.length)],random);
      if(!used.has(look.member))break;
    }
    used.add(look.member);
    const actor={subway:true,look,member:figureOf(look),phase:random()*6.28,idlePhase:random()*2.5,stride:0,localHeading:0};
    people.push(actor);
    return actor;
  }
  function place(a,x,z,y,heading){
    a.localX=x;a.localZ=z;a.floor=y;a.localHeading=heading;
    Object.assign(a,worldPoint(plan,x,y,z));
    a.heading=plan.angle+heading;
  }
  function lane(dir,z,pace,n,kind,end=z){
    const length=kind==='gallery'?63:DOOR*2+1.98;
    for(let i=0;i<n;i++){
      const actor=cast(),step=length/n;
      const start=wrap((i+random()*.57)*step+pace*now/12,length);
      walking.push({actor,kind,z,end,dir,length,start,pace,drift:random()*.26+.11,
        repeat:random()*1.7+1.6,offset:0,side:0});
    }
  }
  for(const dir of [-1,1]){
    // Separate up and down stairs. People spread out where the two
    // flights meet the concourse, then form up again for the next flight.
    lane(dir,dir*.82,1.45,5,'through');
    lane(dir,dir*1.92,1.24,3,'through');
    const west=gates.filter(g=>g.side<0),east=gates.filter(g=>g.side>0);
    for(const a of west){
      const b=east.find(g=>Math.sign(g.z)===Math.sign(a.z));
      if(b)lane(dir,a.z+dir*.42,1.42+random()*.2,4,'train',b.z+dir*.42);
    }
    lane(dir,dir*17.47,1.19,4,'gallery');
    // Two people meeting and others pausing by a display or a railing.
    const x=(12+random()*5)*dir,z=-dir*11.45;
    place(cast(),x,z,0,1.03);
    place(cast(),x+.86,z+.45,0,-2.07);
    place(cast(),-dir*24.4,-dir*14.56,GALLERY,dir<0?2.85:.21);
    place(cast(),dir*10.2,dir*18.14,0,dir<0?3.3:-.18);
  }
  function advance(dt,q){
    const y=hallFloor(plan,q);
    for(const w of walking){
      const {actor:a,dir,kind,pace,length}=w;
      const gallery=kind==='gallery';
      let d=w.start,run=pace;
      if(kind==='through'){
        const span=Math.abs(d-length/2);
        if(span>LOWER && span<TURN || span>UPPER && span<VESTIBULE)run*=.78;
      }
      d+=run*dt;
      if(gallery && d>length+5){
        d=0;w.dir=-dir;
      }
      if(!gallery && d>=length)d-=length;
      w.start=d;
      const x=(Math.min(d,length)-length*.5)*w.dir;
      const span=Math.abs(x),free=1-smooth(clamp(span/LOWER,0,1));
      const walkingNow=d<length;
      let deck='floor',z=w.z;
      if(kind==='through'){
        deck=span>=UPPER?'upper':span>TURN?'gallery':span>=LOWER?'lower':'floor';
        z+=free*(z*1.13+w.drift*Math.sin(x*.24+w.repeat));
      }else if(gallery){
        deck='gallery';z+=w.drift*Math.sin(x*.16+w.repeat);
      }else{
        z+=(w.end-w.z)*smooth(clamp((x+39)/78,0,1));
        z+=w.drift*Math.sin(x*.17+w.repeat)*free;
      }
      const step={x,z,deck},level=hallFloor(plan,step);
      // Pick one passing side before contact and keep it until clear.
      const nearX=(q.x-x)*w.dir,dz=z-q.z;
      const near=Math.abs(level-y)<.78 && nearX>-.82 && nearX<3.2 && Math.abs(dz)<.93;
      if(!near)w.side=0;
      else if(!w.side)w.side=Math.abs(dz)>.14?Math.sign(dz):Math.sign(z);
      const goal=near?w.side*(.94-Math.abs(dz))*smooth(clamp((3.2-nearX)/2.63,0,1)):0;
      w.offset+=(goal-w.offset)*Math.min(1,dt*6.9);
      z+=w.offset;
      if(gallery)z=Math.sign(z)*clamp(Math.abs(z),16.18,18.44);
      else if(kind==='through' && !free)z=clamp(z,-2.76,2.76);
      const flight=hallFlight(plan,step);
      const heading=walkingNow?Math.atan2(w.dir*run,clamp((z-a.localZ)/(dt||1),-.65,.65)||0):w.z<0?Math.PI:0;
      const angle=dt?a.localHeading+turnBetween(a.localHeading,heading)*Math.min(1,dt*9):heading;
      place(a,x,z,level+(flight?.offset||0),angle);
      a.floor=level;
      a.stride=walkingNow?1:0;
      if(walkingNow)a.phase+=run*dt*(flight?Math.PI/flight.run:4.61);
    }
  }
  advance(0,{x:0,z:0,deck:'floor'});
  return {people,advance};
}
