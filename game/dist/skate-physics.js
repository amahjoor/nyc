const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));

// Speed is measured in the horizontal plane. Project gravity onto the
// surface, then back onto the board's horizontal direction of travel.
export function rollBoard(board,speed,grade,input,dt,canPush){
  const gravity=-9.81*grade/(1+grade*grade);
  const brake=input.brake ? 7:Math.max(0,-input.forward)*7;
  board.braking=brake>0 && speed>.1 && canPush;
  const wasPushing=board.pushing;
  // Hysteresis keeps both feet planted over short seams in the terrain.
  // If we cross pace during a stroke, finish the sweep before tucking.
  const cruising=8.6-clamp(gravity-.29,0,.85)*1.5;
  if(speed<cruising-1.1)board.coasting=false;
  if(speed>=cruising && (!wasPushing || board.phase>=.68 || board.phase<.09))board.coasting=true;
  board.pushing=canPush && !board.coasting && !board.braking && !board.manual && !board.load && input.forward>.05;
  const foot=input.pushFoot||1;
  if(board.pushing && (!wasPushing || foot!==board.pushFoot) && !board.kickWait){
    speed+=.62*clamp((9-speed)/3,0,1);
    board.kickWait=.32;
    board.pushFoot=foot;
    board.phase=0;
  }
  board.phase=board.pushing ? (board.phase+dt*1.36)%1:0;
  const tuck=canPush && !board.pushing && !board.braking && !board.manual && !board.load ?
    clamp((speed-6.2)/5,0,1)*clamp((gravity+.12)/.65,0,1):0;
  board.crouch=(board.crouch||0)+(tuck-(board.crouch||0))*(1-Math.exp(-5*dt));
  const stroke=Math.max(0,Math.sin((board.phase-.16)*2*Math.PI));
  const force=board.pushing ? input.forward*(1.1+7.8*stroke)*clamp((9.5-speed)/2,0,1):0;
  const drag=.11+.37*Math.abs(board.manual)+(.009-.0052*board.crouch)*speed*speed;
  const pace=speed+(gravity+force-brake-drag)*dt;
  // A rider who runs out of momentum on a bank rolls back fakie.
  board.reverse=pace<0 && gravity<-.8 && !brake && !board.pushing;
  return clamp(board.reverse?-pace:pace,0,17);
}
