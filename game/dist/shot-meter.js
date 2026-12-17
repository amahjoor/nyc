import {Vector3} from './vendor/three.module.min.js';
import {shotTiming} from './basketball.js';

const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const point=new Vector3();

// Keep the meter in screen space so zoom, contact shadows and the player's
// own arms can't obscure a release. Measure the avatar after camera motion.
export function shotAnchor(camera,p,firstPerson,width,height){
  if(firstPerson)return {x:width*.5+Math.min(78,width*.15),y:height*.51,scale:clamp(height/960,.54,1.12)};
  point.set(p.x,p.y+.99,p.z).project(camera);
  if(Math.abs(point.z)>1 || Math.abs(point.x)>1.1 || Math.abs(point.y)>1.1)return null;
  const center=(point.x+1)*width/2,y=(1-point.y)*height/2;
  point.set(p.x,p.y+1.84,p.z).project(camera);
  const size=Math.abs((1-point.y)*height/2-y);
  const scale=clamp(1.58*size/194,Math.min(height/930,.7),Math.min(1.26,height/480));
  const offset=clamp(size*.52,24,width*.17);
  const x=center+offset+64*scale<width?center+offset:center-offset-62*scale;
  return {x:clamp(x,8,width-64*scale),y:clamp(y,126*scale,height-103*scale),scale};
}

// The timing target is measured in seconds. A centered release can still
// be contested, so report release timing independently of the score.
export function createShotMeter($){
  const arc=$('shot-arc'),fill=$('shot-fill'),zone=$('shot-window'),tick=$('shot-mark'),tip=$('shot-tip');
  const label=$('shot-feedback');
  let held=false,clock=0,mark=0,flash=0,tolerance=0;
  const rotation=value=>'rotate('+((.5-value)*1.24*180/Math.PI)+' -100 97)';
  function clear(){
    held=false;clock=flash=0;
    arc.hidden=true;label.textContent='';
  }
  function sample(dt,player,range,pressed,online,owns){
    const releasing=player.delivery && ['release','layup'].includes(player.delivery.kind);
    if(pressed && owns && !player.delivery && (player.gather || (online && !player.jump))){
      if(!held){flash=0;clock=0;label.textContent='';}
      held=true;
      // Predict the local hold between packets. The authoritative charge
      // can move ahead, but an old packet can't rewind the indicator.
      clock=online?Math.min(1,Math.max(clock+dt,player.charge)):player.charge;
      mark=shotTiming(range);
      tolerance=clamp(.092/(1+.18*range),.036,.079);
    }else if(held && (releasing || (online && !pressed && owns))){
      held=false;flash=.50;
    }else if(flash>0)flash=Math.max(0,flash-dt);
    else if(held){clear();return;}
    if(!held && flash<=0){arc.hidden=true;return;}
    if(releasing && flash>0)clock=player.delivery.power;
    const timed=Math.abs(clock-mark)<=tolerance;
    const verdict=held?'':timed?'On time':clock<mark?'Early':'Late';
    if(label.textContent!==verdict)label.textContent=verdict;
    arc.classList.toggle('timed',timed);
    arc.style.opacity=held?'1':String(Math.min(1,flash/.14));
    arc.setAttribute('aria-valuenow',Math.round(100*clock));
    arc.setAttribute('aria-valuetext',verdict || Math.round(clock*100)+'% · Release at '+Math.round(mark*100)+'%');
    fill.setAttribute('stroke-dasharray',clock*100+' 101');
    const at=(mark-tolerance)*100;
    zone.setAttribute('stroke-dasharray','0 '+at+' '+tolerance*200+' 101');
    tick.setAttribute('transform',rotation(mark));
    tip.setAttribute('transform',rotation(clock));
  }
  function project(camera,player,firstPerson){
    if(!held && !flash)return;
    const pose=camera && shotAnchor(camera,player,firstPerson,globalThis.innerWidth,globalThis.innerHeight);
    arc.hidden=!pose;
    if(pose)arc.style.transform='translate3d('+pose.x+'px,'+(pose.y-97)+'px,0) scale('+pose.scale+')';
  }
  return {sample,project,clear};
}
