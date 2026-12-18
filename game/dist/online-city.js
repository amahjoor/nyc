import { SCENE_INTERVAL, MAX_CARS, MAX_ACTORS, MAX_BIKES, packActor, packCar, waterState, unpackActor, validCar, validActor } from './shared-scene.js';
import { CAB_DRIVERS } from './cab-share.js';
import { receiveFlood } from './flooded-car.js';
import { advanceHours } from './city-clock.js';
import { strikeVehicleGlass } from './vehicle-damage.js';
import { figureOf } from './crowd.js';
import { createOnlineTransport } from './online-transport.js';

// A neighbourhood has one running game simulation. Followers use its live cars in
// the normal collision/vehicle lists and its cast in the regular crowd renderer.
export function createOnlineCity(sim, crowd, gfx, getExtras, setDay, environment, applyNpcShot) {
  let replica = null, actors = [], air = null, lastFrameAt=0;
  const tracked = new Set(), ids=new WeakMap(), bodies=new Map(), replicas=new Map();
  const staffedCars=new Set();
  function clearDrivers(){
    for(const car of staffedCars)delete car.onlineMotorist;
    staffedCars.clear();
  }
  // Aircraft, boats and bikes are shared across the whole lobby, not by neighbourhood.
  const transport = sim.transport ? createOnlineTransport(sim.transport) : null;
  let serial=0;
  function actorRow(person,pedestrian,carRows) {
    const driving=person.sitting && person.driverCar && !pedestrian;
    const index=driving ? carRows.get(String(person.driverCar.id)) : -1;
    if(index===undefined)return null; // The car was outside this street update.
    const actor=person.shotOwner || person.contactActor || person;
    if(!ids.has(actor))ids.set(actor,++serial);
    const id=ids.get(actor);
    bodies.set(id,person);
    return packActor(person,person.member ?? figureOf(person.look),id,pedestrian,index);
  }
  const carIndex = new Map();
  function updateCar(row) {
    const [id,type,x,y,z,angle,speed,color,shape,make,model,year,unit,flags,damage,missingDoors,doorOpen,doorSide,plates,glassDamage,shotGlass,brokenGlass,rims,identityShape] = row;
    let car = carIndex.get(id);
    if (!car) car = sim._makeCar(id,type,{x,z},angle);
    const bodyShape = identityShape || shape || 'sedan';
    if (!car.identity || car.identity.make!==make || car.identity.model!==model ||
        car.identity.year!==year || car.identity.shape!==bodyShape) {
      const plain={make,model,year,shape:bodyShape};
      car.identity=type==='taxi'?{...plain,plain}:plain;
    }
    Object.assign(car,{type,x,y,z,angle,speed,color,shape:shape||undefined,unit:unit||undefined,rims:rims||undefined,
      parked:!!(flags&1),_kerb:!!(flags&2),siren:!!(flags&4),destroyed:!!(flags&8),driverEjected:!!(flags&16),
      // A cab another player booked: their game moves it, and it has its own driver at the wheel.
      chauffeured:!!(flags&32),
      damage,missingDoors,plates,glassDamage,shotGlass,brokenGlass,velocityX:Math.sin(angle)*speed,velocityZ:Math.cos(angle)*speed});
    if(type==='police'){
      if(flags&131072 && car._crewOut)sim.police.releaseCar(car);
      car._crewOut=!!(flags&65536);car._abandoned=!!(flags&131072);
    }
    if(type==='sedan' && (flags>=65536 || car.rearAccess || car._crewOut)){
      car._crewOut=!!(flags&65536);car.rearAccess=(flags>>>17&31)/31;
    }
    if(flags&64 || car.flood)receiveFlood(sim,car,waterState(flags));
    // The local step through the door owns both the hinge and the angle. A
    // street or driver report can arrive after that step, just before drawing.
    const move=sim.player.move;
    if(move?.car!==car.id || !(move.access || move.kind==='bail')){
      car.doorSide=Math.sign(doorSide);
      car.doorRear=Math.abs(doorSide)===2;
      car.doorOpen=doorOpen;
    }
    carIndex.set(id,car);
    return car;
  }
  function indexCars() {
    carIndex.clear();
    for(const car of sim.cars) carIndex.set(String(car.id),car);
  }
  return {
    get replica(){return replica;}, get actors(){return actors;}, get air(){return air;}, transport,
    capture() {
      const visible = p=>Number.isFinite(p.x) && Number.isFinite(p.z) && !p.gone;
      const gap = p=>(p.x-sim.player.x)**2+(p.z-sim.player.z)**2;
      const cars = sim.cars.filter(car=>!car.personalId && visible(car)).sort((a,b)=>gap(a)-gap(b)).slice(0,MAX_CARS).map(packCar).filter(validCar);
      const carRows=new Map(cars.map(([id],index)=>[id,index]));
      const walking=new Set(crowd?.people);
      const people = [...walking,...getExtras()].filter(p=>p.look && visible(p));
      people.sort((a,b)=>gap(a)-gap(b));
      const helicopter=sim.police.helicopter;
      bodies.clear();
      const {bikes, rooms,fronts,policeScene}=environment();
      const props=[];
      for(const [id,p] of sim.streetObjects.damage){
        const body=sim.streetObjects.byId.get(id);
        if(body && gap(body)<240**2){
          const pose=[id,...[p.dx,p.dz,p.lift,p.tilt,p.nx,p.nz,p.vx,p.vz,p.vy,p.air,p.spin,p.restTilt].map(v=>Math.round((v||0)*1000)/1000),Number(!!p.settled)];
          if(p.yaw || p.twist)pose.push(Math.round((p.yaw||0)*1000)/1000,Math.round((p.twist||0)*1000)/1000);
          props.push(pose);
        }
      }
      return {props:props.slice(-64),cars,actors:people.slice(0,MAX_ACTORS).map(p=>actorRow(p,walking.has(p),carRows)).filter(validActor),
        bikes:(bikes?.bicycles || []).slice(0,MAX_BIKES).map(b=>[b.x,b.y||0,b.z,b.angle,Number(b.personal),
          (b.owner?.look?.height || 1.76)/1.76,b.owner?.pedal||0]),
        equipment:policeScene.captureEquipment(),
        ...policeScene.captureResponse?.(),
        glass:[...(fronts?.brokenPanes || [])].flatMap(([key,panes])=>[...panes].map(pane=>[String(key),pane])).slice(-96),
        doors:[...(rooms || [])].filter(v=>Math.abs(v.door.angle)>.008 || Math.abs(v.door.velocity)>.02)
          .slice(0,64).map(v=>[String(v.plan.place.id),v.door.angle,v.door.velocity]),
        air:helicopter?[helicopter.x,helicopter.y,helicopter.z,helicopter.angle,helicopter.vx,helicopter.vz,
          helicopter.light.x,helicopter.light.z,Number(!!helicopter.leaving)]:null};
    },
    receive(frame) {
      indexCars();
      const local=sim.vehicle;
      const driven=new Map([...tracked].map(car=>[String(car.id),car]));
      // The player's own cars and the cab they booked are this game's to move, whoever runs the street.
      const waiting=sim.freeWheel?.();
      // A local garage keeps its ticketed cars even when their street
      // block drops out of the host's traffic feed. A real remote driver
      // still takes precedence over a stale local parking claim.
      const mine=new Set();
      const next=new Set();
      for(const car of sim.cars){
        if(car===local)continue;
        if(car.ownRide || car.personalId || car.parkingTicket && !car.onlineDriver){
          mine.add(String(car.id));
          next.add(car);
        }else if(car===waiting)next.add(car);
      }
      for(const row of frame.cars) {
        if(local && row[0]===String(local.id) || mine.has(row[0]))continue;
        // A player's car follows that player's own reports, which are fresher than the host's copy of it.
        if(driven.has(row[0]))continue;
        next.add(updateCar(row));
      }
      for(const car of driven.values())next.add(car);
      if(local)next.add(local);
      sim.cars=[...next];
      const keep=new Set();
      clearDrivers();
      actors=[];
      for(const row of frame.actors){
        const key=row[17], actor=replicas.get(key) || {};
        Object.assign(actor,unpackActor(row));
        replicas.set(key,actor);keep.add(key);
        if(actor.driverIndex<0){actors.push(actor);continue;}
        // The car moves between reports. Draw its driver from the current
        // seat transform, never as a second person left at the last report.
        const source=frame.cars[actor.driverIndex];
        const car=source && carIndex.get(source[0]);
        if(car && next.has(car) && !car.controlled && (!car.onlineDriver || car.chauffeured)){
          car.onlineMotorist=actor;
          staffedCars.add(car);
        }
      }
      for(const key of replicas.keys())if(!keep.has(key))replicas.delete(key);
      for(const [key,...pose] of frame.props)sim.streetObjects.applyPose(key,pose);
      const doors=new Map(frame.doors.map(d=>[d[0],d]));
      const {rooms,fronts}=environment(), views=new Map();
      for(const view of rooms || []){
        views.set(String(view.plan.place.id),view);
        const door=doors.get(String(view.plan.place.id));
        if(door){view.door.angle=door[1];view.door.velocity=door[2];}
      }
      for(const [key,pane] of frame.glass)if(views.has(key))fronts.breakGlass(views.get(key),pane);
      const a=frame.air;
      air=a?{x:a[0],y:a[1],z:a[2],angle:a[3],vx:a[4],vz:a[5],light:{x:a[6],z:a[7]},leaving:!!a[8]}:null;
      lastFrameAt=performance.now();replica=frame;sim.onlineReplica=true;
    },
    contact(event, source) {
      const [kind,id,dx,dz,zone]=event;
      if(kind==='prop'){
        const body=sim.streetObjects.byId.get(id);
        if(body && Math.hypot(body.x+(body.pose?.dx||0)-source.x,body.z+(body.pose?.dz||0)-source.z)<12)
          sim.streetObjects.strike({body,nx:zone[0],nz:zone[1]},source,dx,dz,zone[2],sim.elapsed);
        return;
      }
      if(kind==='window'){
        const car=sim.cars.find(c=>String(c.id)===id);
        if(car && Math.hypot(car.x-source.x,car.z-source.z)<160)strikeVehicleGlass(car,dx,dz);
        return;
      }
      if(kind==='glass'){
        const {rooms,fronts}=environment();
        const view=[...(rooms || [])].find(v=>String(v.plan.place.id)===id);
        if(view && Math.hypot(view.plan.x-source.x,view.plan.z-source.z)<160)fronts.breakGlass(view,zone);
        return;
      }
      if(kind==='door'){
        const view=[...(environment().rooms || [])].find(v=>String(v.plan.place.id)===id);
        if(view && Math.hypot(view.plan.x-source.x,view.plan.z-source.z)<25){
          view.door.angle=dx;view.door.velocity=dz;
        }
        return;
      }
      const figure=bodies.get(id), actor=figure?.contactActor || figure;
      if(!figure || Math.hypot(figure.x-source.x,figure.z-source.z)>(kind==='strike'?5:160))return;
      if(kind==='intervene'){
        sim.police.encounters?.assist(actor,source,Math.atan2(dx,dz),zone);
      }else if(kind==='shot'){
        applyNpcShot(figure,{x:dx,z:dz},zone);
      }else if(kind==='strike'){
        if(!sim.police.strike(source.x,source.z,dx,1,source.y,false,actor))crowd.strike(source.x,source.z,dx,{target:actor,y:source.y,time:sim.elapsed,bystanders:[actor]});
      }
    },
    advance(dt) {
      // A driver reports ten times a second. Carry each report forward at the car's speed and
      // ease the drawn car onto it, so the car and whoever rides in it move on every frame.
      const ease=1-Math.exp(-dt*12);
      transport?.advance(dt,sim.player);
      for(const car of tracked){
        const net=car.net;
        if(!net)continue;
        net.x+=car.velocityX*dt;net.z+=car.velocityZ*dt;
        car.x+=(net.x-car.x)*ease;car.z+=(net.z-car.z)*ease;
        car.angle+=Math.atan2(Math.sin(net.angle-car.angle),Math.cos(net.angle-car.angle))*ease;
      }
      if(!replica || performance.now()-lastFrameAt>SCENE_INTERVAL*1.5)return;
      for(const {replicaHaircut} of actors)if(replicaHaircut){
        const task=replicaHaircut.task;task.time=Math.max(0,task.time-dt);
      }
      for(const car of sim.cars){
        if(car.controlled || car.onlineDriver || car.ownRide || car.parked || car.destroyed)continue;
        car.x+=car.velocityX*dt;car.z+=car.velocityZ*dt;
      }
    },
    /** The car with this shared ID as it stands in this game, driven here or by someone else. */
    car(id) { return sim.cars.find(car=>String(car.id)===id) || null; },
    /** Another player ran into this one. */
    bump(vx,vz,fall) { sim.pushPlayer(vx,vz,{fall,lift:fall ? .55 : 0,rest:.5}); },
    cabInfo(car,owner,row){
      if(!row){car.cabService=null;return;}
      const [key,phase,member,remaining,name]=row;
      const driver=CAB_DRIVERS.find(d=>d.member===member);
      if(!driver)return;
      if(car.rideDriver!==driver || car.driverAppearance?.member!==member){
        car.rideDriver=driver;car.driverAppearance=null;
        if(car.onlineMotorist && car.onlineMotorist.member!==member)delete car.onlineMotorist;
      }
      car.cabService={key,owner,phase,driver,remaining,name};
    },
    seatChange(asked,seat){
      const p=sim.player,car=sim.cars.find(c=>String(c.id)===asked[0]);
      if(!car || p.mode!=='passenger' || p.vehicleId!==car.id || sim.ending)return;
      const current=p.onlineRide?.seat ?? car.passengerSeat;
      if(!current || current.side!==asked[1] || current.along!==asked[2])return;
      if(seat){
        const next={side:seat[1],along:seat[2]};
        if(p.onlineRide)p.onlineRide.seat=next;
        car.passengerSeat=next;sim._say('That seat filled up. You moved over.');
      }else if(p.onlineRide){
        sim.endSharedRide(car,'No free seat on this ride.');
      }
    },
    denyDrive(id) {
      if(sim.player.mode==='drive' && String(sim.vehicle?.id)===id)sim.interact();
    },
    drivers(rows) {
      indexCars();
      const next=new Set();
      for(const row of rows) {
        if(sim.vehicle && String(sim.vehicle.id)===row[0] || carIndex.get(row[0])?.ownRide)continue;
        const exists=carIndex.has(row[0]), before=carIndex.get(row[0]);
        const shown=before?.onlineDriver && before.net ? [before.x,before.z,before.angle] : null;
        const car=updateCar(row);
        car.net={x:car.x,z:car.z,angle:car.angle};
        // Keep the drawn position unless the car was moved somewhere else entirely.
        if(shown && Math.hypot(shown[0]-car.x,shown[1]-car.z)<12)[car.x,car.z,car.angle]=shown;
        if(car.parkingTicket)delete car.parkingTicket;
        car.onlineDriver=true;
        if(!exists)sim.cars.push(car);
        next.add(car);
      }
      for(const car of tracked.keys())if(!next.has(car)) {
        const cab=car.chauffeured;
        delete car.onlineDriver;delete car.onlineDriverId;delete car.net;
        if(car.controlled)continue;
        car.parked=true;car.speed=0;car.velocityX=car.velocityZ=0;car._edge=null;
        car.chauffeured=false;car.cabService=null;
        if(sim.player.onlineRide && sim.player.vehicleId===car.id && !sim.ending && !car.flood){
          if(cab)sim.endSharedRide(car,'The cab let you out.');
          else if(sim.freeWheel())sim._say('Driver stepped out. G to take the wheel or F to get out.',9);
        }
      }
      tracked.clear();
      for(const car of next)tracked.add(car);
    },
    /** The lobby's clock in seconds, and how far it has brought the bus and subway timetables forward. */
    time(seconds, transit=0) {
      const hours=advanceHours(19.55,seconds);
      gfx.hours=hours%24;
      sim.onlineClock=seconds;sim.onlineTransit=transit;
      setDay((2+Math.floor(hours/24))%7);
    },
    release(resume=false) {
      clearDrivers();
      if(replica) {
        sim.onlineReplica=false;
        if(resume)crowd?.resumePedestrians(actors);
        for(const car of sim.cars){
          const serial=/^traffic-(\d+)$/.exec(car.id);
          if(serial)sim._trafficSerial=Math.max(sim._trafficSerial||100,Number(serial[1]));
        }
        sim._rebindTraffic();
      }
      replica=null;actors=[];replicas.clear();air=null;
    },
    disconnect() {
      this.release();this.drivers([]);transport?.disconnect();delete sim.onlineClock;delete sim.onlineTransit;carIndex.clear();
    }
  };
}
