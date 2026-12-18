import {offer,tip,nearbyLine} from './subway-acts.js';
import {trainImpact,stepTrainImpact,impactView} from './subway-impact.js';
import { payFor, paymentMethod } from './money.js';
import { FARE, advanceTap, GATE_Z, PLATFORM_EDGE, TRACK_FLOOR, TRAIN_X, platformTrainOffset, trainSpans, trackContact, clockTime, createSubwayJourney, fareStation } from './subway-service.js';
import { JOIN, HALL, LIFT_TRAVEL, localFloor, localPoint, worldPoint, stationFrame, platformFlight, passageStep, platformAt, streetPassage, passage, cabinCamera, trainLeg, turnBetween, clamp } from './subway-space.js';
import {entranceFlight,raisedFollowDistance,raisedFollowDip,RAISED_EYE} from './subway-entrance.js';
import {climbStride} from './stair-flight.js';
import { boardingSeat } from './subway-sitting.js';
import { takeTransitSeat, rideSeated } from './transit-seat.js';
import {hallPlan,hallConnection,HALL_GATES} from './oculus-plan.js';
import {createOculusWalk} from './oculus-walk.js';
import {streetGuide,catchPlatform} from './subway-exit.js';
import { createSubwayRiders } from './subway-riders.js';

export function createSubwayVisit(table,entrance,now,{$,interaction,sim,pay,exit,chime,tapped,reply,view,resolveExit,hubSite=entrance.site,heightAt=()=>entrance.y,stairSurface,turnCamera},tracks) {
  const j=createSubwayJourney(table,entrance,now);
  const guide=streetGuide(j);
  let hall=null,towardFare=false;
  function portalFor(station,stop){
    if(station.transferOnly){
      const platform=table.platforms[stop],{x,z,angle}=platform;
      return {x:x-50*Math.sin(angle),z:z-50*Math.cos(angle),y:heightAt(x,z),
        angle,station,stop,open:false,kind:0,grade:0};
    }
    // Keep ordinary entrances usable at the complex. Riders arriving by
    // train at the WTC platforms follow the signs through the Oculus.
    const gate=(hubSite || stop==='PATH-WTC') && HALL_GATES.find(g=>g.stop===stop && g.stop!=='A38');
    if(gate && (entrance.oculus || j.hasRidden || stop!==entrance.stop)){
      return {...hallConnection(hallPlan(heightAt),gate,station),site:hubSite};
    }
    return resolveExit?.(station,stop);
  }
  function dock(stop,portal){
    const platform=table.platforms[stop];
    return platformAt(platform,portal,heightAt(platform.x,platform.z));
  }
  let platformFrame=dock(j.stop,entrance),carFrame=platformFrame,leg=null,transfer=null;
  let entry=stationFrame(entrance),access=streetPassage(entrance,platformFrame,heightAt,tracks);
  let lift=entrance.kind===0?1:0,liftTarget=1,lastFloor,portalCheck=0;
  const at=localPoint(entry,sim.player);
  j.x=clamp(at.x,-.45,.45);j.z=at.z;
  function connect(frame){
    platformFrame=carFrame=frame;entry=stationFrame(frame.portal);
    access=streetPassage(frame.portal,frame,heightAt,tracks);lift=liftTarget=1;
  }
  function stairs(){
    if(j.aboard || transfer?.walking || j.onTrack || sim.seat || !sim.player.grounded)return null;
    if(hall)return hall.stairs;
    if(j.z<JOIN)return entry.portal.kind===0 ? entranceFlight(entry.portal,j.z-JOIN) : null;
    if(j.z<HALL)return access.stairs((j.z-JOIN)*access.length/(HALL-JOIN));
    return platformFlight(platformFrame,j.z);
  }
  function pose(){
    if(j.aboard)return {frame:carFrame,z:j.z,floor:0};
    if(transfer?.walking)return {frame:transfer.path.at(transfer.d),z:0,floor:0};
    if(j.z<JOIN)return {frame:entry,z:j.z,floor:localFloor(JOIN,entry.open)};
    if(j.z<HALL)return {frame:access.at((j.z-JOIN)*access.length/(HALL-JOIN)),z:0,floor:0};
    return {frame:platformFrame,z:j.z,floor:j.onTrack?TRACK_FLOOR:localFloor(j.z,!platformFrame.belowGrade)};
  }
  function select(service){
    if(service.pattern.stops[service.index]!==j.stop && j.z>=2){
      const stop=service.pattern.stops[service.index],dest=dock(stop,portalFor(j.station,stop));
      const start={...worldPoint(platformFrame,0,0,2),angle:platformFrame.angle+Math.PI};
      const end={...worldPoint(dest,0,0,2),angle:dest.angle};
      transfer={service,dest,source:platformFrame,path:passage(start,end),d:0,walking:false};
      return;
    }
    transfer=null;
    if(!j.select(service)){
      const next=j.options().find(s=>s.key===service.key);
      if(next)j.select(next);else j.notice='That departure has left.';
    }
  }
  const riders=createSubwayRiders();j.clearRiders=riders.clear;
  const panel=$('subway-status'), title=$('subway-location'), detail=$('subway-service'), prompt=$('subway-action');
  panel.hidden=false;
  function openHall(portal){
    towardFare=false;
    const leaving=guide.active;
    guide.stop();
    const gates=HALL_GATES.filter(g=>table.platforms[g.stop]);
    hall=createOculusWalk(portal,sim.player,interaction,gates,j.now,()=>sim.doorway?.stationShop?sim.doorway:null);
    j.z=JOIN;j.x=0;
    riders.visible.length=0;
    if(view.root)view.root.visible=false;
    if(leaving)hall.walkOut();
  }
  function closeHall(){
    hall.dispose();hall=null;
    riders.visible.length=0;
    if(view.root)view.root.visible=true;
  }
  function enterPassage(gate){
    const station=table.stationAt(gate.stop);
    const portal={...hallConnection(hall.plan,gate,station),site:hubSite};
    towardFare=hall.guiding;
    closeHall();
    connect(dock(gate.stop,portal));
    Object.assign(j,{station,stop:gate.stop,z:JOIN+.001,x:clamp(localPoint(entry,sim.player).x,-.45,.45),
      leaving:false,notice:'',tap:null});
  }
  if(entrance.oculus)openHall(entrance);
  function fare(dir){
    const price=j.station.fare??FARE;
    const rows=[{name:'Tap to pay',note:'$'+price.toFixed(2),disabled:!paymentMethod(sim,price)}];
    interaction.openList(j.station.name,rows,()=>{
      if(dir>0 ? j.inside || j.entryPaid : !j.inside || !j.exitFare)return;
      if(!payFor(sim,price,j.platform.path?'PATH fare':'Subway fare'))return;
      if(dir>0)j.entryPaid=true;else {j.hasRidden=false;guide.start();}
      j.tap={dir,reach:0,read:false,away:0,angle:platformFrame.angle};
      pay();
    },{cash:sim.cash,message:'Fare control · Jump while moving through the gate to hop it.'});
  }
  function chooseTrain(){
    const choices=j.options().map(service=>{
      const {pattern,index,route}=service;
      const platform=table.platforms[pattern.stops[index]], next=table.platforms[pattern.stops[index+1]];
      const direction=pattern.direction===0?platform.north:platform.south;
      return {name:route.name+'  '+pattern.headsign,note:clockTime(service.time)+' · '+direction+' · Next '+next.name,
        color:'#'+route.color,service};
    });
    if(j.phase==='waiting' && j.remaining>4)choices.unshift({name:'Wait for selected train',note:j.service.route.name+'  '+j.service.pattern.headsign});
    if(!j.station.transferOnly)choices.push({name:'Walk to street exit',note:'Follow the stairs through fare control',exit:true});
    interaction.openList(j.station.name+' · Departures',choices,row=>{
      if(row.exit)walkOut();
      else if(!row.service)j.waitForTrain();
      else select(row.service);
    },{message:j.station.transferOnly?'Transfers only here. Take a World Trade Center or 33rd Street train for Manhattan.':choices.length>1?'Choose a platform and direction.':'No scheduled departures from this stop.'});
  }
  function seatHere(){
    if(transfer || sim.seat || sim.ending || !sim.player.grounded || sim.player.reaction || sim.player.move)return;
    const frame=j.aboard?carFrame:platformFrame;
    return boardingSeat(j,sim.player.angle-frame.angle,riders.clear);
  }
  function tipAction(){
    if(!j.inside || hall || transfer || guide.active || sim.seat)return null;
    const heading=sim.player.angle-(j.aboard?carFrame:platformFrame).angle;
    return offer(riders.guest(j.aboard),j,sim,heading);
  }
  function seatAction(){
    if(hall)return hall.guiding?'STOP':'EXIT';
    if(guide.active || towardFare)return 'STOP';
    if(sim.seat?.subway)return 'STAND';
    if(tipAction())return 'TIP $1';
    if(seatHere())return 'SIT';
    if(j.onTrack)return 'STEPS';
    if(!j.aboard && j.station.transferOnly)return 'TRAINS';
    if(j.aboard || transfer?.walking || !j.action || j.action==='exit')return 'EXIT';
  }
  function walkOut(){
    if(hall)return hall.walkOut();
    if(towardFare){towardFare=false;return;}
    if(guide.active){guide.stop();return;}
    if(sim.ending)return;
    if(sim.seat?.subway && !sim.seat.leaving)sim.stand();
    if(!transfer?.walking)transfer=null;
    if(j.station.transferOnly && !j.aboard && !j.onTrack){chooseTrain();return;}
    guide.start();
  }
  function steer(input,dt,jumping){
    if(hall)return hall.steer(input,jumping);
    if(towardFare){
      // Passing under a concourse sign isn't the end of the walk. Carry
      // on along the curved passage, stopping within reach of the reader.
      if(jumping || input.jump || interaction.open || Math.hypot(input.moveX||0,input.moveZ||0)>.15 || j.z>=GATE_Z-1.24){
        towardFare=false;return input;
      }
      const a=pose().frame.angle,side=clamp(-j.x*1.76,-.6,.6);
      return {...input,moveX:Math.sin(a)+side*Math.cos(a),moveZ:Math.cos(a)-side*Math.sin(a),run:false,jog:false};
    }
    if(!guide.active)return input;
    if(jumping || interaction.open){guide.stop();return input;}
    if(j.station.transferOnly && !j.aboard && !j.onTrack){
      guide.stop();chooseTrain();return input;
    }
    if(j.inside && j.exitFare && !j.aboard && j.z<GATE_Z+1.7){
      guide.stop();fare(-1);return input;
    }
    return guide.steer(input,dt,pose().frame.angle,transfer?.walking);
  }
  function interact(){
    if(hall)return hall.interact();
    if(towardFare || guide.active || transfer?.walking){walkOut();return;}
    if(sim.player.move?.platformPull)return;
    if(j.onTrack){guide.start(true);return;}
    if(sim.seat?.subway){sim.stand();return;}
    if(j.gift)return;
    if(tipAction()){
      const actor=riders.guest(j.aboard);
      if(tip(actor,sim,pay,reply))j.gift={actor,t:0,angle:(j.aboard?carFrame:platformFrame).angle};
      return;
    }
    const seat=seatHere();
    if(seat){takeTransitSeat(sim,j,j.aboard?carFrame:platformFrame,seat,'subway');return;}
    if(transfer && j.z>=2){chooseTrain();return;}
    switch(j.action){
      case 'gate':
        if(!j.entryPaid && fareStation(j.station))fare(1);
        break;
      case 'leave':
        if(j.exitFare)fare(-1);else walkOut();
        break;
      case 'services':chooseTrain();break;
      default:walkOut();break;
    }
  }
  // The fixed-step walker supplies its normal acceleration, facing and jump.
  // Only its supporting floor and the horizontal contact bounds change here.
  function walk(p,dt,pulling=false){
    if(hall){
      j.update(dt);
      const {floor,out}=hall.walk(p,dt);
      lastFloor=floor;
      if(out?.shop && sim.doorway?.stationShop){
        sim.enterRoom(sim.doorway.plan);
        sim.doorway.door.angle=Math.max(.58,sim.doorway.door.angle);
      }
      if(out?.street)exit();
      if(out?.gate)enterPassage(out.gate);
      return floor;
    }
    const before=pose(),wasTransferring=Boolean(transfer?.walking);
    const warn=j.phase==='dwell' && j.remaining>1.75;
    const wasRunning=j.phase==='running';
    const oldOffset=platformTrainOffset(j),wasAboard=j.aboard;
    j.update(dt);
    if(advanceTap(j,dt,p))tapped?.();
    if(warn && j.remaining<=1.75 && j.nextPlatform && !transfer?.walking && j.z>HALL)chime();
    if(j.phase==='running'){
      if(!leg){
        const pattern=j.service.pattern,next=pattern.stops[j.index+1],to=table.stationAt(next);
        const dest=dock(next,portalFor(to,next));
        leg={from:platformFrame,to:dest,station:to,point:trainLeg(table,pattern,j.index,platformFrame,dest)};
      }
      const t=1-j.remaining/j.duration;
      carFrame=leg.point(t);
      platformFrame=t>.5?leg.to:leg.from;
    }else if(wasRunning && leg){
      connect(leg.to);leg=null;portalCheck=0;
    }
    // Streaming can refine an exit's pavement and kerb while the train is on
    // its way. Only move the street connection, never the occupied rail car.
    if(!leg && !transfer && (j.aboard || j.z>HALL+1) && (portalCheck-=dt)<=0){
      portalCheck=1;
      const p=portalFor(j.station,j.stop),old=platformFrame.portal;
      if(p && (p.x!==old.x||p.y!==old.y||p.z!==old.z||p.angle!==old.angle) && j.hasRidden){
        connect({...platformFrame,portal:p});
      }
    }
    const visibleStation=leg && platformFrame===leg.to?leg.station:j.station;
    riders.step(j,visibleStation,dt);
    if(j.gift){
      j.gift.t+=dt;j.gift.angle=(j.aboard?carFrame:platformFrame).angle;
      if(j.gift.t>=1.075 || j.gift.actor!==riders.guest(j.aboard) || p.reaction)j.gift=null;
    }
    if(sim.seat?.subway){
      const frame=j.aboard?carFrame:platformFrame;
      const turn=turnBetween(before.frame.angle,frame.angle);
      if(turn)turnCamera(turn);
      rideSeated(j,frame,p,sim.seat,dt);
      lastFloor=frame.y;
      return lastFloor;
    }
    const c=Math.cos(before.frame.angle),s=Math.sin(before.frame.angle);
    const dx=(p.velocityX*c-p.velocityZ*s)*dt,dz=(p.velocityX*s+p.velocityZ*c)*dt;
    const beforeX=j.x,beforeZ=j.z;
    const gateFloor=platformFrame.y+localFloor(GATE_Z,!platformFrame.belowGrade);
    // Keep a jump that already cleared the leading arm through its descent.
    const jumpingGate=!p.grounded && (j.hopping || p.y-gateFloor>.76);
    const portal=platformFrame.portal;
    if(pulling){
      // The same climb and grip animation used on the street owns the
      // body. Keep the train and the contact sweep running underneath it.
      const point=localPoint(platformFrame,p);
      j.x=point.x;j.z=point.z;
      if(!p.move && guide.platformOnly)guide.stop();
    }else if(!j.inside && portal.kind!==0 && j.z<JOIN){
      if(lift===1 && dz<0 && j.z<JOIN-.5)liftTarget=0;
      if(lift===0 && dz>0)liftTarget=1;
      if(lift!==liftTarget){
        lift+=Math.sign(liftTarget-lift)*Math.min(Math.abs(liftTarget-lift),dt*.66);
      }else j.walk(dx,dz);
    }else if(transfer?.walking){
      j.x=clamp(j.x+dx,-1.02,1.02);
      transfer.d+=dz;
      if(transfer.d>=transfer.path.length){
        const {dest,service}=transfer;transfer=null;connect(dest);
        j.stop=service.pattern.stops[service.index];j.z=2.05;j.service=null;j.phase='station';
        select(service);
      }else if(transfer.d<0){
        transfer.walking=false;transfer.d=0;j.x=-j.x;j.z=2.05;
      }
    }else{
      const step=j.aboard?dz:passageStep(j.z,dz,access.length);
      const climbing=catchPlatform(j,p,platformFrame,dx,guide.active);
      const hopped=!climbing && j.walk(dx,step,p.y-platformFrame.y,jumpingGate);
      if(hopped)sim.offence('fare',{x:p.x,y:p.y,z:p.z});
      if(transfer && beforeZ>=2 && j.z<2){
        transfer.walking=true;transfer.d=0;j.x=-j.x;j.z=2;
      }
    }
    const hit=!wasAboard && !wasTransferring && beforeZ>=2 && trackContact(j,oldOffset,beforeX,beforeZ,dt);
    if(hit){
      guide.stop();
      trainImpact(sim,j,platformFrame,hit);
      return lastFloor=platformFrame.y+TRACK_FLOOR;
    }
    if(pulling || p.move?.platformPull)return lastFloor=p.y;
    if(guide.platformOnly && !j.onTrack)guide.stop();
    if(portal.hallGate && !j.inside && dz<0 && j.z<JOIN){
      openHall(portal);
      return lastFloor=portal.hall.y;
    }
    const after=pose();
    if(after.frame.width)j.x=clamp(j.x,-after.frame.width+.24,after.frame.width-.24);
    const pos=worldPoint(after.frame,j.x,0,after.z);
    // Carry both the body and its velocity with a turning car or passage.
    // Crossing a transfer threshold reverses its local axes, not the viewer.
    const reversed=transfer && wasTransferring!==transfer.walking;
    const angleChange=turnBetween(before.frame.angle+(reversed?Math.PI:0),after.frame.angle);
    if(reversed && guide.active && !transfer.walking)transfer=null;
    if(angleChange){
      p.angle+=angleChange;turnCamera(angleChange);
      const co=Math.cos(angleChange),si=Math.sin(angleChange),vx=p.velocityX,vz=p.velocityZ;
      p.velocityX=co*vx+si*vz;p.velocityZ=co*vz-si*vx;
    }
    let floor=after.frame.y+after.floor;
    if(!j.aboard && j.z<JOIN && portal.kind===0)floor=stairSurface(pos.x,pos.z)?.elevation??portal.y;
    if(!j.aboard && j.z<JOIN && portal.kind!==0)floor=portal.y+(portal.open?1:-1)*lift*LIFT_TRAVEL;
    const distance=j.aboard?Math.hypot(j.x-beforeX,j.z-beforeZ):Math.hypot(p.x-pos.x,p.z-pos.z);
    Object.assign(p,{x:pos.x,z:pos.z,speed:Math.min(distance/dt,Math.hypot(p.velocityX,p.velocityZ))});
    if(p.grounded && !(j.onTrack && beforeX>=PLATFORM_EDGE))p.y=floor;
    else if(j.aboard && lastFloor!==undefined)p.y+=floor-lastFloor;
    lastFloor=floor;
    if(!j.inside && dz<0 && j.z<=JOIN-(portal.kind===0?4.36:1.42))exit();
    if(j.notice && (dx||dz))j.notice='';
    return floor;
  }
  function railBand(out){
    if(hall || transfer?.walking || !j.aboard && j.z<2)return;
    const frame=j.aboard?carFrame:platformFrame;
    const tx=Math.cos(frame.angle),tz=-Math.sin(frame.angle);
    const x=j.aboard?TRAIN_X:-.36;
    out.set(tx,tz,frame.y+(j.aboard?2.49:3.37),frame.x*tx+frame.z*tz+x);
  }
  function draw(figures){
    if(hall){hall.draw(title,detail,prompt,figures);return;}
    view.update(j,platformFrame,carFrame,lift,transfer?.walking?transfer.path:access);
    riders.draw(view,platformFrame,figures);
    view.contacts?.(riders.visible,j,sim.player,sim.seat);
    if(j.impact){panel.hidden=true;return;}
    const train=j.service, name=train?train.route.name+'  '+train.pattern.headsign:'';
    title.textContent=j.aboard?name:j.station.name;
    const state=j.phase==='running'?'Next stop · '+j.nextPlatform.name:
      j.phase==='departing'?name+' · Departing':j.phase==='waiting'?name+' · '+clockTime(train.time):j.phase==='dwell'?(j.aboard?j.platform.name+' · ':name+' · ')+'Train at platform':
      j.station.routes+' · '+clockTime(j.now);
    detail.textContent=state;
    if(j.gift){
      prompt.textContent=j.gift.actor.act.kind==='change'?'Gave $1':'Tipped $1';return;
    }
    if(towardFare){
      prompt.textContent='Walking to fare control · Move or E to stop';
      return;
    }
    if(sim.player.move?.platformPull){
      prompt.textContent='Climbing onto the platform';return;
    }
    if(!guide.active && !transfer && !sim.ending && !interaction?.open){
      const guest=riders.guest(j.aboard);
      const line=nearbyLine(guest,j);
      if(line)reply?.(guest,line);
      const label=tipAction();
      if(label){
        prompt.textContent=(guest.act.billed?guest.act.billed+' · ':'')+'E · '+label+' cash   /   G · Street exit';
        return;
      }
    }
    if(guide.active){
      const target=j.aboard?'Exit at the next open doors':j.onTrack?'Reaching the platform edge':
        transfer?.walking?'Returning to the platform':j.inside?'Walking to fare control':'Walking to the street';
      prompt.textContent=target+' · Move or press E to stop';
      return;
    }
    const hints={gate:j.entryPaid?'Fare paid · Walk through':fareStation(j.station)?'E · Pay fare   /   Jump + move · Hop gate':'Walk through to the platform',
      exit:j.leaving?'E · Walk to street exit':'Follow the passage to fare control',leave:'E · Walk through to exit fare control',board:'Walk through the open doors',alight:j.nextPlatform?'Walk through an open door to exit':'Last stop · Walk through an open door to exit',services:'E · Choose train or transfer'};
    if(j.action==='leave' && j.exitFare)hints.leave='E · Pay exit fare   /   Jump + move · Hop gate';
    if(j.tap && !j.tap.read){
      prompt.textContent=j.tap.reach?'Tapping pass':'Fare paid · Walk up to the reader';
      return;
    }
    if(j.onTrack){
      prompt.textContent='Tracks · E to climb onto the platform   /   G · Street exit';return;
    }
    if(transfer){prompt.textContent=(transfer.walking?'Follow the passage to the '+transfer.service.route.name+' platform':'Transfer to '+transfer.service.route.name+' · Walk to the stairs at the end of this platform')+'   /   G · Street exit';return;}
    if(j.station.transferOnly && !j.aboard && !j.onTrack){
      const action=sim.seat?.subway?'Stand':seatHere()?'Sit':'Choose a train';
      prompt.textContent='Transfer only · E · '+action+'   /   G · Departures for Manhattan';return;
    }
    const seat=seatAction();
    if(seat && seat!=='EXIT'){
      prompt.textContent=({SIT:'E · Sit down   /   G · Street exit',STAND:j.aboard && !j.nextPlatform?'Last stop · E to stand':'E · Stand up'})[seat]||'E · Walk to street exit';
      return;
    }
    const hint=j.notice||hints[j.action]||(j.aboard?'Stay aboard for the next stop':
      j.inside?'Follow the stairs to the platform':'Walk to the fare gates');
    prompt.textContent=hint+(j.aboard?'   /   G · Get off and exit':j.action==='leave'||j.leaving?'':'   /   G · Street exit');
  }
  function cameraReach(yaw,pitch,eye){
    const {frame}=pose();
    const a=yaw-frame.angle,backX=-Math.sin(a),backZ=-Math.cos(a);
    const portal=platformFrame.portal;
    const closed=portal.station.transferOnly;
    const street=portal.kind===0 && j.z<JOIN;
    const path=transfer?.walking?transfer.path:j.z>=JOIN && j.z<HALL?access:null;
    const along=transfer?.walking?transfer.d:(j.z-JOIN)*access.length/(HALL-JOIN);
    const up=portal.kind===0 && portal.open;
    const cars=j.aboard?null:platformTrainOffset(j);
    const reach=street?(up?raisedFollowDistance(j.z-JOIN+4.3,pitch):3.5+3*clamp((JOIN-j.z)/4.3,0,1)):3.5;
    for(let d=.08;d<=reach;d+=.08){
      const x=j.x+backX*d,z=j.z+backZ*d;
      if(closed && !j.aboard && z<GATE_Z+.22)return d-.08;
      if(path){
        // The eye may still be over the lower flight as the walker leaves
        // the street frame. Keep it in the same stair opening until it clears.
        if(up && path===access && along+backZ*d<0 && Math.abs(x)<.765 &&
           d<raisedFollowDistance(4.3,pitch))continue;
        const point=worldPoint(frame,x,eye-frame.y+Math.sin(pitch)*d,backZ*d);
        if(!path.containsEye(point,along))return d-.08;
      }else{
        if(street && z<JOIN && eye+Math.sin(pitch)*d>portal.y+1.1)continue;
        const half=z<JOIN?.69:z < -14?1.42:1.77;
        // Allow for the projecting cable banks, signal lamps and the
        // occupied train envelope, including when looking away from a car.
        if(z<2 && Math.abs(x)>half || z>=2 && (x>3.38||x< -6.74||z>40.5))return d-.08;
        if(x<PLATFORM_EDGE+.035 && trainSpans(z,cars))return d-.08;
        const height=eye+Math.sin(pitch)*d-frame.y-localFloor(z,frame.belowGrade===undefined?frame.open:!frame.belowGrade);
        if(!frame.open && z>=JOIN && height>(z< -14?2.02:z<2?3.35:3.85))return d-.08;
      }
    }
    return reach;
  }
  return {
    get musician(){
      if(hall || transfer?.walking || j.impact || j.aboard && !j.doorsOpen)return null;
      const actor=riders.guest(false);
      return actor?.act.score && actor.act.ready && Number.isFinite(actor.x)?actor:null;
    },
    get trackAngle(){return platformFrame.angle;},
    stepImpact(p,dt){stepTrainImpact(p,j,platformFrame,dt);},
    impactView(p){return impactView(p,j,platformFrame);},
    railBand,journey:j,get actors(){return hall?hall.actors:riders.visible;},stairs,walk,draw,interact,cameraReach,seatAction,walkOut,steer,
    returnToHall(a){hall?.returnToHall(a);},
    get hall(){return hall?.q;},
    get guiding(){return hall?hall.guiding:towardFare||guide.active;},
    climb(){
      const flight=stairs();
      return flight && climbStride(flight,sim.player);
    },
    follow(yaw,pitch,y){
      if(hall)return hall.follow(yaw,pitch,y);
      // Keep the same framing over the landings between flights. Return
      // to normal height over the last few metres before the concourse.
      const raised=entry.open && entry.portal.kind===0 && !j.aboard && !transfer?.walking;
      const w=raised?clamp((HALL-j.z)*access.length/(HALL-JOIN)/3.8,0,1):0;
      const blend=w*w*(3-2*w);
      const eye=y+(stairs()?.offset??0)+1.38+(RAISED_EYE-1.38)*blend;
      const cabinEye=j.aboard?cabinCamera(j,carFrame,yaw,pitch,eye):null;
      const back=cabinEye?0:cameraReach(yaw,pitch,eye);
      return {eye,cabinEye,back,dip:blend*raisedFollowDip(back)};
    },
    get cabin(){return !hall && platformFrame.portal.kind!==0?platformFrame.portal:null;},
    get belowStreet(){
      if(hall)return true;
      const lower=platformFrame.belowGrade || (!j.aboard && !platformFrame.portal.open && j.z<2);
      return lower && (j.z>=JOIN || j.aboard || this.cabin && lift>.65);
    },
    get enclosed(){return this.belowStreet && (!!hall || !!platformFrame.portal.hallGate || j.aboard || transfer?.walking || j.z>=HALL || (j.z-JOIN)*access.length/(HALL-JOIN)>2 || this.cabin && lift>.85);},
    // A line can emerge midway to an open cut or an elevated station.
    // Only skip furnishing intermediate blocks on wholly underground legs.
    get inTunnel(){return Boolean(leg && j.aboard && !leg.from.open && !leg.to.open);},
    get section(){return hall?'oculus':transfer?.walking?'transfer':j.aboard?'car':j.z<JOIN?'entrance':j.z<HALL?'passage':'station';},
    ceiling(floor){
      if(hall)return hall.ceiling;
      if(j.aboard)return floor+2.6;
      if(this.cabin && j.z<JOIN)return floor+2.2;
      if(transfer?.walking || platformFrame.belowGrade && j.z>=JOIN && j.z<HALL)return floor+(pose().frame.clearance??2.52)-.04;
      if(!platformFrame.open && j.z>=HALL)return floor+(j.z<2?3.4:3.9);
      return Infinity;
    },
    dispose(){if(hall)closeHall();if(sim.seat?.subway)sim.seat=null;panel.hidden=true;}
  };
}
