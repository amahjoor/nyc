import * as THREE from './vendor/three.module.min.js';
import { dress, seeded } from './crowd.js';
import { courtForPlayer, createPickupMatch, courtTargets, fromCourt, PICKUP_NAMES, pickupInput, toCourt } from './pickup-match.js';
import { dribbleRate, jumpLift, placeBasketball } from './basketball.js';
import {createShotMeter} from './shot-meter.js';
import { basketballPose } from './basketball-motion.js';

import {courtRegulars,PICKUP_COLORS as TEAM} from './basketball-regulars.js';
const bound=n=>Math.max(-1,Math.min(1,n));
const timecode=seconds=>{
  const whole=Math.ceil(seconds);
  return Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0');
};

// Share the same bounce, hand changes and interpolation on both sides of the
// sideline. Visual positions live separately from the authoritative snapshot.
export function pickupFrame(display,state,dt,basket,latency=null){
  const blend=latency===null?1:1-Math.exp(-dt*16);
  if(!display || state.phase==='restart' && display.phase!=='restart'){
    display={players:state.players.map(q=>({u:q.u,v:q.v})),ball:{...state.ball}};
  }
  display.phase=state.phase;
  const smooth=(present,next,keys)=>{
    for(const key of keys)present[key]+=(next[key]-present[key])*blend;
  };
  smooth(display.ball,state.ball,['u','v','y']);
  display.ball.du=state.ball.du;display.ball.dv=state.ball.dv;
  for(const q of state.players)smooth(display.players[q.id],q,['u','v']);
  const owner=state.players[state.ball.owner];
  display.handler=owner;
  if(latency!==null && basket && owner?.dribbleHand){
    // Averaging ball heights across the floor contact would leave a floating dribble.
    const ahead=Math.min(latency,.12),visual=display.players[owner.id];
    const handler=display.handler={...owner,u:visual.u,v:visual.v,jump:Math.max(0,owner.jump-ahead),
      actionTime:Math.max(0,owner.actionTime-ahead)};
    if(!owner.gather && !owner.delivery && !owner.catchPoint){
      const phase=owner.dribblePhase+dribbleRate(owner)*ahead;
      if(phase>=1){handler.dribbleFrom=owner.dribbleHand;handler.dribbleHand=owner.nextHand;}
      handler.dribblePhase=phase%1;
    }
    placeBasketball(handler,display.ball);
  }
  return display;
}

export function ballTexture(basketball) {
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=basketball?'#bc6030':'#ece8de';ctx.fillRect(0,0,512,256);
  ctx.strokeStyle=basketball?'#34221a':'#aaa69a';ctx.lineWidth=basketball?4:2;
  if(basketball){
    const grain=seeded(9481);
    for(let i=0;i<14000;i++){
      ctx.fillStyle=i%3?'#954e2b':'#d47d45';
      ctx.fillRect(grain()*512,grain()*256,1.35,1.05);
    }
    ctx.beginPath();
    for(const x of [128,384]){ctx.moveTo(x,0);ctx.lineTo(x,256);}
    ctx.moveTo(0,128);ctx.lineTo(512,128);
    for(const sign of [-1,1]){
      for(let x=0;x<=512;x+=4){
        const y=128+sign*(54+31*Math.cos(x*Math.PI/128));
        if(x)ctx.lineTo(x,y);else ctx.moveTo(x,y);
      }
    }
    ctx.lineWidth=5;ctx.strokeStyle='#d38552';ctx.stroke();
    ctx.lineWidth=3;ctx.strokeStyle='#382a22';ctx.stroke();
  }else{
    for(let row=0;row<4;row++)for(let column=0;column<8;column++){
      const x=column*64+(row%2)*32,y=row*64,r=17;
      ctx.beginPath();
      for(let i=0;i<5;i++){
        const a=i*Math.PI*2/5;
        const px=x+Math.sin(a)*r,py=y+Math.cos(a)*r;
        if(i)ctx.lineTo(px,py);else ctx.moveTo(px,py);
      }
      ctx.closePath();ctx.fillStyle=(row+column)%3?'#171e21':'#365c70';ctx.fill();ctx.stroke();
    }
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  return map;
}

export const pickupHeading=(court,p)=>Math.atan2(p.aimU*Math.cos(court.angle)-p.aimV*Math.sin(court.angle),
    p.aimU*Math.sin(court.angle)+p.aimV*Math.cos(court.angle));
export function soccerPose(player,speed,gait,piece) {
  if(player.actionTime>0){
    const action=player.action;
    if(action==='keeperDive' && player.save){
      const suffix=player.save.side<0?'Right':'Left';
      return {clip:'soccerKeeperDive'+(player.save.high?'High':'Low')+suffix,time:.79-player.actionTime};
    }
    const poses={keeperCatch:['soccerKeeperCatch',.55],keeperHigh:['soccerKeeperHigh',.64],keeperThrow:['soccerKeeperThrow',.55],
      kick:['pickupKick',.52],pass:['soccerPass',.38],lob:['soccerLob',.38],tackle:['soccerTackle',.39],
      slide:['soccerSlide',.68],throwIn:['soccerThrowIn',.64]};
    if(poses[action]){
      const [clip,seconds]=poses[action];return {clip,time:Math.max(0,seconds-player.actionTime)};
    }
  }
  if(piece?.kind==='throwIn' && piece.kicker===player.id)return {clip:'soccerThrowIn',time:0};
  if(player.handBall>0)return {clip:'soccerKeeperHold',time:gait};
  const sideways=player.dv*player.aimU-player.du*player.aimV;
  if((player.keeperReady || player.jockey) && Math.abs(sideways)>.52){
    return {clip:'soccerShuffle'+(sideways<0?'Left':'Right'),time:gait};
  }
  if(player.keeperReady && speed<1.1)return {clip:'soccerKeeperSet',time:gait};
  if(player.jockey && speed<.6)return {clip:'soccerDefend',time:gait};
  if(player.touchTime>0 && speed>.75)return {clip:'soccerTouch'+(player.dribbleFoot<0?'Left':'Right'),time:.22-player.touchTime,weight:.53};
  return null;
}

function badgeMaterial(color,teammate){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');
  ctx.beginPath();
  if(teammate){ctx.moveTo(32,5);ctx.lineTo(57,30);ctx.lineTo(32,58);ctx.lineTo(7,30);ctx.closePath();}
  else ctx.roundRect(5,23,54,18,7);
  ctx.lineJoin='round';ctx.strokeStyle='#14212a';ctx.lineWidth=10;ctx.stroke();
  ctx.strokeStyle='#fff8e9';ctx.lineWidth=4;ctx.stroke();
  ctx.fillStyle='#'+color.toString(16);ctx.fill();
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({map,sizeAttenuation:false,depthTest:false,depthWrite:false,toneMapped:false});
}

export function createPickupPlay({courts,scene,floorAt,turfAt,$,sim,notice,lobby,sound=()=>{},swish=()=>{},onTeamChange=()=>{}}) {
  const panel=$('pickup-hud'),score=$('pickup-score'),clock=$('pickup-clock'),prompt=$('pickup-prompt');
  const meter=$('pickup-charge'),shotMeter=createShotMeter($);
  const coarsePointer=globalThis.matchMedia?.('(pointer:coarse)');
  const group=new THREE.Group();group.name='Pickup match';group.visible=false;scene.add(group);
  const markers=[], badges=[], actors=[], touch=new Set();
  const badgeMaterials=TEAM.map(color=>[badgeMaterial(color,false),badgeMaterial(color,true)]);
  const fieldLines=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xf6f1df}));
  group.add(fieldLines);
  const markerShape=new THREE.RingGeometry(.32,.46,32).rotateX(-Math.PI/2);
  const markerMaterials=TEAM.map(color=>new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
  const ball=new THREE.Mesh(new THREE.SphereGeometry(1,20,12),new THREE.MeshStandardMaterial({roughness:.83}));
  ball.name='Pickup ball';ball.castShadow=true;group.add(ball);
  const maps=new Map(), roll=new THREE.Vector3();
  let venue=null,match=null,state=null,slot=null,online=false,origin=null,waiting=0,lastSent=0;
  let near=null,lastNear=null,sentShoot=false;
  const heldButtons=new Set(),pendingButtons=new Set();
  let display=null,lastImpact=-1;
  const actionSounds=[];
  const text=(el,value)=>{if(el.textContent!==value)el.textContent=value;};

  let courtside=null;
  function watching(now=performance.now()){
    if(venue || !courtside || now-courtside.received>800)return null;
    return courtside;
  }
  function shirtFor(user){
    const player=user===undefined?state?.players[slot]:(online?state:watching()?.state)?.players.find(q=>q.user===user);
    return player?TEAM[player.team]:null;
  }

  for(const key of ['pass','lob','shoot','guard','slide']){
    const button=$('pickup-'+key);
    button.addEventListener('pointerdown',event=>{
      event.preventDefault();touch.add(key);button.setPointerCapture?.(event.pointerId);
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture'])
      button.addEventListener(event,()=>touch.delete(key));
  }
  $('pickup-leave').addEventListener('click',()=>leave());
  $('pickup-restart').addEventListener('click',()=>restart());
  const help=$('pickup-help'), helpButton=$('pickup-controls');
  function toggleControls(){help.hidden=!help.hidden;helpButton.setAttribute('aria-expanded',String(!help.hidden));}
  helpButton.addEventListener('click',toggleControls);

  function nearby(){
    const p=sim.player;
    if(!lastNear || Math.hypot(p.x-lastNear.x,p.z-lastNear.z)>.8){
      near=courtForPlayer(courts,p);lastNear={x:p.x,z:p.z};
    }
    return near;
  }
  function fieldFor(court) {
    fieldLines.visible=Boolean(court.portableGoals);
    if(!fieldLines.visible)return;
    const {end,side,goalWidth,goalHeight,penaltyDepth,penaltyWidth,penaltySpot}=courtTargets(court),points=[];
    const line=(u,v,x,z,a=0,b=0)=>{
      for(const [l,w,h] of [[u,v,a],[x,z,b]]){
        const p=fromCourt(court,l,w);
        points.push(p.x,floorAt(venue.id,p.x,p.z)+.035+h,p.z);
      }
    };
    line(-end,-side,end,-side);line(-end,side,end,side);
    line(0,-side,0,side);
    for(const sign of [-1,1]){
      const u=end*sign, back=u+1.2*sign;
      line(u,-side,u,side);
      const area=u-sign*penaltyDepth,spot=u-sign*penaltySpot;
      line(area,-penaltyWidth,area,penaltyWidth);
      for(const v of [-penaltyWidth,penaltyWidth])line(area,v,u,v);
      line(spot,-.1,spot,.1);line(spot-.1,0,spot+.1,0);
      for(const v of [-goalWidth,goalWidth]){
        line(u,v,u,v,0,goalHeight);
        line(u,v,back,v,goalHeight,0);
        line(u,v,back,v);
      }
      line(u,-goalWidth,u,goalWidth,goalHeight,goalHeight);
      line(back,-goalWidth,back,goalWidth);
      for(let i=1;i<10;i++){
        const v=goalWidth*(i/5-1);
        line(u,v,back,v,goalHeight,0);
      }
    }
    fieldLines.geometry.dispose();fieldLines.geometry=new THREE.BufferGeometry();
    fieldLines.geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  }
  function enter(target,shared) {
    if(venue)return;
    courtside=null;venue=target;online=shared;origin={x:sim.player.x,y:sim.player.y,z:sim.player.z,angle:sim.player.angle};
    Object.assign(sim.player,{inPickup:true,speed:0,velocityX:0,velocityZ:0,vy:0,slide:0,standing:null,cover:null,stealth:false,guard:0});
    state=null;display=null;slot=null;marksLooks=[];actionSounds.length=0;lastImpact=-1;waiting=0;lastSent=0;
    heldButtons.clear();pendingButtons.clear();sentShoot=false;
    panel.hidden=false;fieldFor(target.court);
    help.hidden=true;helpButton.setAttribute('aria-expanded','false');
    text($('pickup-title'),PICKUP_NAMES[target.court.sport]);
    text($('pickup-pass'),target.court.sport==='basketball'?'Pass / steal':'Pass / tackle');
    const soccer=target.court.sport==='soccer';
    text($('pickup-slide'),soccer?'Slide tackle':'Crossover');
    text($('pickup-guard'),soccer?'Shield':'Guard');
    text($('pickup-key-help'),soccer?
      'WASD Move · Mouse Look · E Pass / tackle · Q Cross · Space Shoot · X Slide · R Shield · Shift Sprint · V Camera':
      'WASD Move · Mouse Look · Shift Sprint · E Pass / steal · Q Lob · X Crossover · Space Shoot / jump · R Guard · V Camera');
    text(prompt,shared?'Joining court…':'Get ready');
    text(score,'');text(clock,'');
    meter.hidden=true;shotMeter.clear();$('pickup-status').hidden=true;
    $('pickup-restart').hidden=true;
    const basketball=target.court.sport==='basketball';
    let map=maps.get(target.court.sport);
    if(!map){map=ballTexture(basketball);maps.set(target.court.sport,map);}
    ball.material.map=map;ball.material.needsUpdate=true;ball.scale.setScalar(basketball?.12:.11);
    if(shared){
      if(!lobby()?.sendPickup('join',target.id)){leave(false);notice('The online court is unavailable.');}
    }else{
      match=createPickupMatch(target.court);slot=match.join(0);match.start();state=match.snapshot();
      onTeamChange();
    }
  }
  function leave(send=true){
    if(!venue)return;
    if(online && send)lobby()?.sendPickup('leave');
    delete sim.player.inPickup;
    if(origin){
      Object.assign(sim.player,origin,{speed:0,velocityX:0,velocityZ:0});
      delete sim.player.pickupPose;delete sim.player.pickupHands;
      sim.updateGrounding();
    }
    const wasAssigned=slot!=null;
    venue=match=state=display=slot=origin=null;online=false;
    touch.clear();shotMeter.clear();actors.length=0;group.visible=false;panel.hidden=true;
    if(wasAssigned)onTeamChange();
  }
  function restart(){
    if(online)lobby()?.sendPickup('restart');
    else match?.start();
  }
  function receive(message){
    if(message.watch){
      if(!venue && message.state?.players && courts[message.court]?.sport==='basketball')
        courtside={id:message.court,state:message.state,received:performance.now()};
      return;
    }
    if(message.court===null) courtside=null;
    if(!online || !venue)return;
    if(message.error){leave(false);notice(message.error);return;}
    if(message.court===null){leave(false);return;}
    if(message.court!==venue.id || !message.state?.players?.[message.slot])return;
    const oldShirt=shirtFor();
    slot=message.slot;state=message.state;waiting=0;
    if(shirtFor()!==oldShirt)onTeamChange();
  }
  function pressEdge(name,down){
    const pressed=down && !heldButtons.has(name);
    if(down)heldButtons.add(name);else heldButtons.delete(name);
    if(pressed)pendingButtons.add(name);
    return pressed;
  }
  function read(controls,keys,firstPerson){
    const {court}=venue;
    const stick=toCourt({...court,x:0,z:0},controls.moveX||0,controls.moveZ||0);
    const down=(key,button)=>keys.has(key)||Boolean(controls.pickup?.[button])||touch.has(button);
    const pass=down('KeyE','pass'),lob=down('KeyQ','lob');
    const skill=down('KeyX',court.sport==='soccer'?'slide':'crossover') || touch.has('slide');
    const guard=down('KeyR','guard'),shoot=down('Space','shoot');
    if(pressEdge('pass',pass) && state?.phase==='finished')restart();
    pressEdge('lob',lob);pressEdge('skill',skill);pressEdge('shoot',shoot);
    const useLook=firstPerson || guard || pendingButtons.has('pass') || pendingButtons.has('lob') || shoot || Math.hypot(stick.u,stick.v)<.12;
    const aim=useLook?controls.pickupAim:null;
    const face=toCourt({...court,x:0,z:0},aim?.x||0,aim?.z||0);
    return [bound(stick.u),bound(stick.v),bound(face.u),bound(face.v),Number(Boolean(controls.run)),
      Number(guard),Number(pendingButtons.has('pass')),Number(pendingButtons.has('lob')),
      Number(shoot || pendingButtons.has('shoot')),Number(pendingButtons.has('skill'))];
  }
  function draw(dt,device,shooting){
    if(!state)return;
    const {court}=venue,me=state.players[slot],p=sim.player;
    const basket=court.sport==='basketball',owner=state.players[state.ball.owner];
    display=pickupFrame(display,state,dt,basket,online?waiting:null);
    const {handler}=display;
    const b=display.ball, ballPos=fromCourt(court,b.u,b.v);
    ball.position.set(ballPos.x,floorAt(venue.id,ballPos.x,ballPos.z)+b.y,ballPos.z);
    actors.length=0;group.visible=true;
    state.players.forEach((q,i)=>{
      const visual=display.players[i], owns=q===owner;
      if(owns)q=handler;
      const pos=fromCourt(court,visual.u,visual.v),floor=floorAt(venue.id,pos.x,pos.z);
      const y=floor+(basket?jumpLift(q):.036);
      let mark=markers[i];
      if(!mark){
        mark=new THREE.Mesh(markerShape.clone(),markerMaterials[q.team]);
        mark.geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
        mark.name='Pickup team marker';markers[i]=mark;group.add(mark);
        const badge=new THREE.Sprite(badgeMaterials[q.team][Number(q.team===me.team)]);
        badge.renderOrder=12;badges[i]=badge;group.add(badge);
      }
      const ally=q.team===me.team,badge=badges[i];
      badge.material=badgeMaterials[q.team][Number(ally)];badge.visible=i!==slot;
      badge.name=ally?'Pickup teammate':'Pickup opponent';badge.scale.setScalar(ally?.036:.030);
      badge.position.set(pos.x,y+2.18,pos.z);
      mark.material=markerMaterials[q.team];mark.visible=true;mark.position.set(pos.x,floor+.04,pos.z);
      const scale=i===slot?1.45:1, ring=mark.geometry.attributes.position;
      mark.scale.set(scale,1,scale);
      if(!basket || mark.userData.draped){
        const turf=basket?null:turfAt(venue.id,pos.x,pos.z);
        for(let vertex=0;vertex<ring.count;vertex++){
          const ringFloor=turf===null?null:turfAt(venue.id,pos.x+ring.getX(vertex)*scale,pos.z+ring.getZ(vertex)*scale);
          ring.setY(vertex,ringFloor===null?0:ringFloor-turf);
        }
        ring.needsUpdate=true;mark.userData.draped=!basket;
      }
      const speed=Math.hypot(q.du,q.dv), running=q.sprinting && speed>4.65;
      visual.gait=(visual.gait??i*.109)+dt*(speed<.15?1:speed<2.3?Math.max(.26,speed/1.48):speed/(running?6.25:3.75));
      const gait=running?'sprint':speed>2.3?'jog':speed>.15?'walk':'idle';
      const pose=basket?basketballPose(q,owns,speed,visual.gait):soccerPose(q,speed,visual.gait,state.setPiece);
      const angle=pickupHeading(court,q),delta=angle-(visual.heading??angle);
      visual.heading=i===slot?angle:(visual.heading??angle)+Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*17));
      let hands=null;
      if(basket && owns){
        const dx=ballPos.x-pos.x,dz=ballPos.z-pos.z,sin=Math.sin(visual.heading),cos=Math.cos(visual.heading);
        const hand=q.dribblePhase<.5?q.dribbleFrom:q.dribbleHand;
        hands={x:dx*cos-dz*sin,y:ball.position.y-y,z:dx*sin+dz*cos,
          dribbleHand:q.gather || q.delivery || q.catchPoint?null:hand<0?'l':'r',
          releaseHand:q.delivery && ['release','layup'].includes(q.action)?(q.dribbleHand<0?'l':'r'):null};
      }
      if(q.actionTime>0 && q.actionTick!==undefined && actionSounds[i]!==q.actionTick){
        actionSounds[i]=q.actionTick;
        if(['pass','lob','kick','release','layup','tackle','throwIn','keeperThrow'].includes(q.action))sound(court.sport,'contact',{...pos,y},.8);
      }
      if(i===slot){
        const velocity=fromCourt({...court,x:0,z:0},q.du,q.dv);
        p.speed=speed;p.pickupPose=pose;p.pickupHands=hands;
        p.x=pos.x;p.y=y;p.z=pos.z;p.angle=visual.heading;p.grounded=true;p.vy=0;
        p.velocityX=velocity.x;p.velocityZ=velocity.z;
      }else if(q.user===null){
        const regular=basket?courtRegulars(court)[i]:null;
        visual.look=regular?.look ?? (marksLooks[i]??={...dress('athletic',seeded(venue.id*131+i*43+514)),variant:1,top:TEAM[q.team]});
        const clip=pose?.clip??gait,time=pose?.time??visual.gait;
        if(clip!==visual.clip){
          visual.from=visual.clip;visual.fromTime=visual.time;visual.fade=visual.from?1:0;visual.clip=clip;
        }
        visual.fade=Math.max(0,visual.fade-dt*8.4);visual.time=time;
        actors.push({regular:regular?.id,shotOwner:regular || visual.look,...pos,y,heading:visual.heading,look:visual.look,clip,time,pickupHands:hands,
          from:pose?.weight?gait:visual.from,fromTime:pose?.weight?visual.gait:visual.fromTime,
          fade:pose?.weight?1-pose.weight:visual.fade});
      }
    });
    for(let i=state.players.length;i<markers.length;i++)markers[i].visible=badges[i].visible=false;
    let spinU=b.du,spinV=b.dv;
    const dribbling=basket && handler?.dribbleHand && !handler.gather && !handler.delivery && !handler.catchPoint && state.phase==='play';
    if(dribbling){
      // The hand imparts a little forward spin and sends a crossover across the body.
      const across=(handler.dribbleHand-handler.dribbleFrom)*Math.sin(Math.PI*handler.dribblePhase);
      spinU=handler.du*.56+handler.aimU*.6-handler.aimV*across;
      spinV=handler.dv*.56+handler.aimV*.6+handler.aimU*across;
    }
    const speed=Math.hypot(spinU,spinV);
    if(speed>.025){
      const movement=fromCourt({...court,x:0,z:0},spinU,spinV);
      roll.set(movement.z,0,-movement.x).normalize();
      const spin=dribbling?.46:basket && state.ball.shot?-.25:b.y>ball.scale.y+.03?.23:1;
      ball.rotateOnWorldAxis(roll,speed*dt/ball.scale.x*spin);
    }
    const impact=state.ball.impact;
    if(impact && impact.tick!==lastImpact){
      lastImpact=impact.tick;
      if(basket && impact.kind==='score')swish(venue.id);
      sound(court.sport,impact.kind,{...ballPos,y:ball.position.y},impact.force);
    }
    $('pickup-status').hidden=false;panel.classList.toggle('orange-side',me.team===1);
    $('pickup-energy').value=me.energy;
    const pad=device?.pad,coarse=!pad && coarsePointer?.matches;
    const sprintKey=pad?(device.playstation?'R2':'RT'):coarse?'':'Shift';
    const shootKey=pad?(device.playstation?'□':'X'):coarse?'Shoot':'Space';
    text($('pickup-pace'),me.winded?'Recovering':me.sprinting?'Sprinting':sprintKey?sprintKey+' Sprint':'Stamina');
    text(score,(me.team===0?'Blue (you) ':'Blue ')+state.score[0]+'  ·  '+state.score[1]+(me.team===1?' Orange (you)':' Orange'));
    text(clock,timecode(state.remaining)+(basket?' · Shot '+Math.ceil(Math.max(0,state.shotClock)):''));
    const owns=state.ball.owner===slot;
    if(basket){
      const range=Math.hypot(courtTargets(court).hoop-me.u,me.v);
      shotMeter.sample(dt,me,range,shooting,online,owns && state.phase==='play');
    }else{
      meter.hidden=!(me.charge>0);meter.value=me.charge;
    }
    $('pickup-restart').hidden=state.phase!=='finished';
    const piece=state.setPiece, ownRestart=piece?.kicker===slot;
    const setPiecePrompt=piece&&ownRestart?state.event+(piece.kind==='penalty'?' · Aim and release to shoot':
      piece.kind==='throwIn'?' · Aim infield and pass or lob':' · Aim, then pass, cross or shoot'):state.event;
    text(prompt,setPiecePrompt || (basket&&owns&&!state.cleared?'Take it back beyond the arc':
      owns?'Hold '+shootKey+(basket?' · Release at the mark':' to set shot power'):
      state.ball.owner===null?'Loose ball':state.players[state.ball.owner]?.team===me.team?'Get open · Call for a pass':basket?'Stay in front · Steal':'Close down · Tackle'));
  }
  let marksLooks=[];
  function tick(dt,controls,keys,now,firstPerson=false){
    if(!venue)return;
    if(online){
      if((waiting+=dt)>5){leave();notice('The online court stopped responding.');return;}
    }
    panel.classList.toggle('using-pad',Boolean(controls.pickup?.pad));
    text(helpButton,controls.pickup?.pad?'Controls · D-pad ↑':'Controls · Z');
    if(controls.pickup?.pad){
      const soccer=venue.court.sport==='soccer', ps=controls.pickup.playstation;
      const pass=soccer?'Pass / tackle':'Pass / steal',shoot=soccer?'Shoot':'Shoot / jump';
      const actions=ps?'✕ '+pass+' · △ Lob · □ '+shoot+' · L2 Guard · R2 Sprint':'A '+pass+' · Y Lob · X '+shoot+' · LT Guard · RT Sprint';
      text($('pickup-pad-help'),'Left stick Move · Right stick Look · '+actions+(soccer?(ps?' · ○ Slide':' · B Slide'):(ps?' · L1 Crossover':' · LB Crossover'))+(ps?' · Create Camera':' · View Camera'));
    }
    const row=read(controls,keys,firstPerson);
    if(match){
      const tick=match.tick;
      match.input(slot,pickupInput(row,venue.court.sport));match.advance(dt);state=match.snapshot();
      if(match.tick!==tick)pendingButtons.clear();
    }else if(slot!=null){
      // Get timed releases and quick rebound taps to the 60 Hz lobby promptly.
      const interval=Boolean(row[8])!==sentShoot?24:70;
      if(now-lastSent>=interval && lobby()?.sendPickup('input',row)){
        lastSent=now;sentShoot=Boolean(row[8]);pendingButtons.clear();
      }
    }
    draw(dt,controls.pickup,Boolean(row[8]));
  }
  return {nearby,enter,leave,receive,tick,actors,toggleControls,shirtFor,watching,projectMeter:shotMeter.project,
    get active(){return venue!==null;}, get state(){return state;},get online(){return online;},
    get courtId(){return venue?.id??null;},
    get soccer(){return venue?.court.sport==='soccer';},
    get label(){return venue?PICKUP_NAMES[venue.court.sport]:null;}};
}
