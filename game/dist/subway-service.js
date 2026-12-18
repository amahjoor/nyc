import {TRAIN_X, CAR_CENTRES, BENCHES} from './subway-seating.js';
export {TRAIN_X, CAR_CENTRES, BENCHES};
// Times are scheduled seconds from Monday midnight on a repeating service week.
// Trips after midnight can belong to the previous service day (e.g. 25:10).
const DAY=86400;
export const RAMP_FRACTION=.18;
// Real seconds for an occupied ride. GTFS times advance on the game clock.
// Bound both cruising speed (m/s) and starting/braking acceleration (m/s²).
function rideSeconds(distance,timetableSeconds){
  const cruise=distance/(24*(1-RAMP_FRACTION));
  const acceleration=Math.sqrt(distance/(1.25*RAMP_FRACTION*(1-RAMP_FRACTION)));
  return Math.max(4,timetableSeconds/12,cruise,acceleration);
}
export function createTimetable(data, stations) {
  const platforms=data?.platforms || {}, patterns=data?.patterns || [];
  const tracks=data?.tracks||[];
  const trackLengths=tracks.map(points=>{
    let metres=0;
    for(let i=2;i<points.length;i+=2)metres+=Math.hypot(points[i]-points[i-2],points[i+1]-points[i-1]);
    return metres;
  });
  const byId=new Map(stations.map(station=>[station.id,station])), calls=new Map();
  for(const pattern of patterns)pattern.stops.slice(0,-1).forEach((stop,index)=>{
    const id=platforms[stop].complex;
    if(!calls.has(id))calls.set(id,[]);
    calls.get(id).push({pattern,index});
  });
  function departures(station,now) {
    const options=new Map(), today=Math.floor(now/DAY);
    for(const {pattern,index} of calls.get(station.id)||[]){
      // Variants with different stops ahead are distinct passenger choices.
      const onward=pattern.stops.slice(index);
      const path=platforms[onward[0]].path;
      const key=(path?'PATH':pattern.route+' '+pattern.headsign)+' '+onward.join('/');
      const passed=path && pattern.route==='PATH-ATW' && !onward.slice(1).includes('PATH-HOB');
      const shown=passed?{...pattern,headsign:platforms[onward.at(-1)].name}:pattern;
      let best=options.get(key);
      for(let day=today-1;day<=today+7;day++){
        const midnight=day*DAY, mask=1<<((day%7+7)%7);
        if(best && midnight>best.time)break;
        for(const [start,days,profile] of pattern.runs){
          if(!(days&mask))continue;
          const offsets=pattern.profiles[profile], base=midnight+start;
          const time=base+offsets[index*2+1];
          if(time<now || best && time>=best.time)continue;
          best={pattern:shown,index,base,offsets,time,route:data.routes[pattern.route],key};
        }
      }
      if(best)options.set(key,best);
    }
    const list=[...options.values()].sort((a,b)=>a.time-b.time);
    return list.filter(row=>row.time<=Math.max(list[0].time,now+3600));
  }
  return {departures,platforms,tracks,trackLengths,stationAt:stop=>byId.get(platforms[stop]?.complex)};
}

const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
export const FARE=3;
export const fareStation=s=>!s.lines.includes('SIR') && !s.lines.includes('SI') || /^(St George|Tompkinsville)$/i.test(s.name);
export const clockTime=seconds=>{
  const minutes=Math.floor(seconds/60)%1440,hours=Math.floor(minutes/60);
  return (hours%12||12)+':'+String(minutes%60).padStart(2,'0')+(hours<12?' AM':' PM');
};

// Local station coordinates share the floor, edge and doors drawn by the view.
export const PLATFORM_EDGE=-3.5, GATE_Z=-6.5, GATE_CONTACT=.35;
export const READER={x:.715,y:1.161,z:.475,tilt:1.035};

// The menu can open a few steps before the reader. Hold the paid pass
// until it is within reach, then follow the moving player back to rest.
export function advanceTap(j,dt,player){
  const tap=j.tap;
  if(!tap)return;
  if(tap.read){
    tap.away+=dt;
    if(tap.away>=.423)j.tap=null;
    return;
  }
  const range=(GATE_Z-j.z)*tap.dir;
  if(range<-.05 || j.aboard){j.tap=null;return;}
  const goal=clamp((1.454-range)/.711,0,1);
  tap.reach=clamp(goal,tap.reach-dt/.26,tap.reach+dt/.38);
  if(tap.reach>=1){
    tap.read=true;
    // Let the arm return from the last local grip even if the player
    // accelerates through the gate or turns back immediately afterwards.
    tap.release={x:j.x,z:j.z,angle:player?.angle};
    return true;
  }
}
const laneHalf=z=>clamp(.175+.76*(Math.abs(z-GATE_Z)-.88),.175,1.4);
export const WAITING_RIDERS=[[-1.15,8.6],[.9,17.4],[-1.6,23.1],[1.25,31.4],[-.55,37.5]];
export const DOORS=CAR_CENTRES.flatMap(z=>[-6,0,6].map(offset=>z+offset));
export const TRACK_FLOOR=-1.18, CAR_HALF_LENGTH=9.9;
export const TRACK_LADDERS=[3.18,39.12];
export const atTrackLadder=z=>TRACK_LADDERS.some(rung=>Math.abs(z-rung)<=.72);
const doorAt=z=>z>=2 && z<=40 && DOORS.some(door=>Math.abs(z-door)<=.55);
export function platformTrainOffset(j){
  if(j.impact)return j.impact.offset;
  const sign=j.service?.pattern.direction===1?-1:1;
  if(j.phase==='waiting' && j.remaining<=5)return -sign*72*(j.remaining/5)**2;
  if(j.phase==='departing')return sign*74*(1-j.remaining/j.duration)**2;
  return j.phase==='dwell' || j.aboard ? 0 : null;
}
export function trainSpans(z,offset){
  return offset!==null && z>=CAR_CENTRES[0]-CAR_HALF_LENGTH+offset-.18 &&
    z<=CAR_CENTRES.at(-1)+CAR_HALF_LENGTH+offset+.18;
}
// Sweep both coordinates over the same interval. Crossing the platform
// edge after a train has passed is different from standing in its path.
export function trackContact(j,oldOffset,oldX,oldZ,dt){
  if(j.aboard || j.impact || Math.min(oldX,j.x)>=PLATFORM_EDGE || !(dt>0))return null;
  const to=platformTrainOffset(j);
  if(to===null || to===oldOffset)return null;
  const sign=j.service?.pattern.direction===1?-1:1;
  const from=oldOffset??(-72*sign);
  const leading=sign>0?CAR_CENTRES.at(-1)+CAR_HALF_LENGTH:CAR_CENTRES[0]-CAR_HALF_LENGTH;
  const a=sign*(oldZ-leading-from)-.23,b=sign*(j.z-leading-to)-.23;
  if(a<0 || b>0 || a===b)return null;
  const t=a/(a-b),x=oldX+(j.x-oldX)*t;
  if(x>=PLATFORM_EDGE || x<TRAIN_X-1.7)return null;
  return {offset:from+(to-from)*t,speed:Math.abs(to-from)/dt,sign,x,z:oldZ+(j.z-oldZ)*t};
}
export function trackStrike(j,oldOffset,oldX,oldZ){
  return !!trackContact(j,oldOffset,oldX,oldZ,1);
}
export function createSubwayJourney(table,entrance,now) {
  const journey={
    origin:entrance,station:entrance.station,stop:entrance.stop||entrance.station.stops[0],now,
    x:0,z:-10.5,inside:false,aboard:false,service:null,index:0,
    phase:'station',remaining:0,duration:0,metres:0,notice:'',
    get platform(){return table.platforms[this.stop];},
    get nextPlatform(){return this.service && table.platforms[this.service.pattern.stops[this.index+1]];},
    options(){return table.departures(this.station,this.now);},
    select(service){
      if(!this.inside || this.aboard || !service || service.time<this.now ||
          table.stationAt(service.pattern.stops[service.index])!==this.station)return false;
      this.service=service;this.index=service.index;this.stop=service.pattern.stops[this.index];
      this.phase='waiting';this.remaining=Math.max(0,(service.time-this.now)/12);
      return true;
    },
    enterPaidArea(z=GATE_Z+.7){
      if(this.inside)return;
      this.inside=true;this.leaving=false;this.z=z;this.entryPaid=false;this.notice='';
      this.select(this.options().find(s=>s.pattern.stops[s.index]===this.stop));
    },
    get onTrack(){return !this.aboard && this.z>=2 && this.x<PLATFORM_EDGE;},
    get atDoor(){return doorAt(this.z) && this.x<PLATFORM_EDGE+1.5 && !this.onTrack;},
    get doorsOpen(){return this.phase==='dwell' && this.duration-this.remaining>=.7 && this.remaining>.7;},
    platformClear(x,z,pad=0){
      return !BENCHES.some(bench=>Math.abs(z-bench)<1.72+pad && Math.abs(x-2.2)<.59+pad) &&
        !(x>2.31-pad && x<3.19+pad && z>=3.55-pad && z<=40.45+pad && Math.abs((z-4)-6*Math.round((z-4)/6))<.45+pad) &&
        (!this.clearRiders || this.clearRiders(x,z,false,pad));
    },
    walk(dx,dz,feet=0,overGate=false){
      const open=this.doorsOpen && doorAt(this.z);
      if(this.aboard){
        const centre=CAR_CENTRES.reduce((a,b)=>Math.abs(b-this.z)<Math.abs(a-this.z)?b:a);
        const x=clamp(this.x+dx,TRAIN_X-.55,open?PLATFORM_EDGE+.25:TRAIN_X+(doorAt(this.z)?1.15:.79));
        if(open && dx>0 && x>=PLATFORM_EDGE){
          this.aboard=false;this.x=x;this.notice='';return;
        }
        if(!this.clearRiders || this.clearRiders(x,this.z,true))this.x=x;
        const z=clamp(this.z+dz,centre-9.3,centre+9.3);
        if((this.x<=TRAIN_X+.79 || doorAt(z)) && (!this.clearRiders || this.clearRiders(this.x,z,true)))this.z=z;
        // Closing leaves push a passenger in the vestibule back inside.
        if(!this.doorsOpen)this.x=Math.min(this.x,TRAIN_X+1.15);
        return;
      }
      // The hall meets one end of the platform. Its side walls continue around the stairs.
      const wide=this.z>=2;
      const clear=(x,z)=>this.platformClear(x,z);
      const half=this.z < -20 ? .45 : 1.4;
      let nextX=clamp(this.x+dx,wide?-6.66:-half,wide?3.1:half);
      if(wide && this.x>=PLATFORM_EDGE && dx<0 && trainSpans(this.z,platformTrainOffset(this))){
        if(open && nextX<PLATFORM_EDGE){
          this.aboard=true;this.hasRidden=true;this.x=nextX;return;
        }
        if(!open)nextX=Math.max(PLATFORM_EDGE+.19,nextX);
      }
      const onTrack=this.onTrack,offset=onTrack?platformTrainOffset(this):null;
      if(onTrack && dx>0 && (trainSpans(this.z,offset) || feet<-.22 && !atTrackLadder(this.z))){
        nextX=Math.min(nextX,PLATFORM_EDGE-.32);
      }
      const blocked=this.z>=2 && Math.abs(this.x)>1.4;
      // The mapped city ends at the river. New Jersey has playable
      // transfers behind the fare line and a closed street shutter.
      const limit=this.station.transferOnly?GATE_Z+GATE_CONTACT:-26;
      let nextZ=clamp(this.z+dz,blocked?2:limit,40);
      // After the last car passes, the newly cleared stretch of track
      // can be reached on foot. Do not let a runner enter its rear face.
      if(onTrack && trainSpans(nextZ,offset) && !trainSpans(this.z,offset)){
        const sign=this.service?.pattern.direction===1?-1:1;
        if(dz*sign>0)nextZ=this.z;
      }
      if(Math.min(this.z,nextZ)<=GATE_Z+2.6 && Math.max(this.z,nextZ)>=GATE_Z-2.6 && fareStation(this.station)){
        // The entrance narrows to the gap between the two cabinets. Slide
        // along the edge of the lane without gaining speed or snapping across.
        const entering=!this.inside;
        const dir=entering?1:-1;
        const reading=this.tap && !this.tap.read && this.tap.dir===dir;
        const locked=reading || (entering?!this.entryPaid:this.exitFare);
        if(locked && dir*dz>0 && !overGate){
          const stop=GATE_Z-GATE_CONTACT*dir;
          nextZ=entering?Math.min(nextZ,Math.max(stop,this.z)):Math.max(nextZ,Math.min(stop,this.z));
        }
        const room=laneHalf(this.z);
        let x=clamp(this.x+dx,-room,room);
        const half=laneHalf(nextZ);
        if(Math.abs(x)>half){
          x=clamp(x,-half,half);
          const scale=Math.min(1,Math.hypot(dx,dz)/Math.hypot(x-this.x,nextZ-this.z));
          x=this.x+(x-this.x)*scale;
          nextZ=this.z+(nextZ-this.z)*scale;
        }
        if(clear(x,this.z))this.x=x;
        if(Math.abs(this.x)>laneHalf(nextZ)+1e-6)return;
        if(overGate && dir*dz>0 && Math.abs(nextZ-GATE_Z)<=GATE_CONTACT)this.hopping=true;
      }else if(clear(nextX,this.z))this.x=nextX;
      if(!clear(this.x,nextZ) || this.z===nextZ)return;
      this.z=nextZ;
      if(this.hopping && Math.abs(this.z-GATE_Z)>GATE_CONTACT)this.hopping=false;
      // Count a walking pass at the spindle. During a vault the leading foot
      // reaches the bar ahead of the hips, even with a very short run-up.
      const reach=overGate && this.hopping?.16:0;
      if(!this.inside && dz>0 && this.z>=GATE_Z-reach){
        const hop=!this.entryPaid && fareStation(this.station);
        this.enterPaidArea(this.z);
        return hop;
      }
      if(this.inside && dz<0 && this.z<GATE_Z+reach){
        const hop=this.exitFare;
        this.hasRidden=false;this.inside=false;this.leaving=true;this.service=null;this.phase='station';
        this.notice='';
        return hop;
      }
    },
    get exitFare(){return !!this.hasRidden && this.station.lines.includes('SIR') && fareStation(this.station);},
    get action(){
      if(this.aboard)return this.doorsOpen?'alight':null;
      if(!this.inside)return this.z<-10.9?'exit':this.z>=GATE_Z-2.4?'gate':null;
      if(this.station.transferOnly && this.z<2)return 'services';
      if(this.z<GATE_Z+1.9)return 'leave';
      if(this.z<2 || this.onTrack)return null;
      if(this.doorsOpen && this.atDoor)return 'board';
      return 'services';
    },
    waitForTrain(){
      if(this.phase!=='waiting' || this.remaining<=4)return;
      this.now+=(this.remaining-4)*12;this.remaining=4;
    },
    update(dt){
      if(dt<=0 || this.impact)return;
      const service=this.service;
      if(!service){this.now+=dt*12;return;}
      // Keep the terminal doors open until the last passenger steps off.
      // Leave a full closing interval once the car is empty.
      const terminalHold=this.phase==='dwell' && this.aboard && !this.nextPlatform;
      this.remaining=Math.max(terminalHold?1:0,this.remaining-dt);
      // A scheduled ride uses the published times between calls. Give riders
      // a playable door interval even where GTFS has zero scheduled dwell.
      if(this.phase==='running'){
        const arrive=service.base+service.offsets[(this.index+1)*2];
        this.now+=Math.min(Math.max(0,arrive-this.now),dt*this.legRate);
      }else if(this.phase==='waiting' || this.phase==='departing')this.now+=dt*12;
      if(this.remaining>0)return;
      if(this.phase==='departing'){
        this.now+=.01;this.service=null;this.phase='station';this.select(this.options().find(s=>s.pattern.stops[s.index]===this.stop));return;
      }
      if(this.phase==='running' || this.phase==='waiting'){
        if(this.phase==='running'){
          this.index++;this.stop=service.pattern.stops[this.index];this.station=table.stationAt(this.stop);
        }
        this.phase='dwell';this.remaining=this.duration=Math.max(8,(service.offsets[this.index*2+1]-service.offsets[this.index*2])/12);
        return;
      }
      this.now=Math.max(this.now,service.base+service.offsets[this.index*2+1])+.01;
      if(this.aboard && this.index+1<service.pattern.stops.length){
        const seconds=Math.max(1,service.base+service.offsets[(this.index+1)*2]-this.now);
        const metres=table.trackLengths[service.pattern.tracks[this.index]];
        this.metres=metres;
        this.phase='running';this.remaining=this.duration=rideSeconds(metres,seconds);this.legRate=seconds/this.duration;
      }else{
        this.phase='departing';this.remaining=this.duration=4;
      }
    },
  };
  return journey;
}
