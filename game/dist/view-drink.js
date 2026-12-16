import {Quaternion,Vector3} from './vendor/three.module.min.js';
import {vesselGrip,sleeveWrist} from './drink-motion.js';

const downFront=new Quaternion(0,Math.SQRT1_2,Math.SQRT1_2,0);
const yAxis=new Vector3(0,1,0);

// The camera sees a separate copy of the player's forearm. Bind its
// wrist to the same point on the vessel as the full body, once per grip.
// The hand and cup then move as one throughout the lift.
export function holdViewDrink(group,hand){
  const contact=new Vector3(),rim=new Vector3(),start=new Vector3();
  let source,shape,turn;
  function bind(rig,v){
    const {height,radius,handle,grip,straw}=v;
    const fingers=vesselGrip(rig,v);
    hand.pose(fingers,'hand_l');
    const {position,quaternion}=hand.group;
    // Cup-local +X goes through the handle. The slot on a lid is at -Z.
    turn=straw?-.16:Math.PI;
    if(handle)quaternion.setFromAxisAngle(new Vector3(0,0,1),-1.19)
      .multiply(new Quaternion().fromArray(fingers.q));
    else{
      const palm=v.taper!=null?new Quaternion().fromArray(sleeveWrist()):downFront;
      quaternion.setFromAxisAngle(yAxis,Math.PI-turn-.555).multiply(palm);
    }
    position.fromArray(fingers.offset).negate().applyQuaternion(quaternion);
    position.y+=height*grip;
    if(handle)position.x+=radius+(v.reach??.026);
    if(straw)contact.fromArray(straw);
    else contact.set(0,height,-radius);
    start.set(-.126,-.112-.62*height,-.405);
    source=rig;shape=v;
  }
  return (v,lift)=>{
    const rig=hand.rig;
    if(!v || !rig){source=null;return false;}
    if(source!==rig || shape!==v)bind(rig,v);
    const arc=Math.sin(Math.PI*lift);
    // A straw only needs the small wrist tilt used to bring it in.
    // A rim rolls toward the face near the end of the approach.
    const tip=v.straw?.196*lift:.092*lift+((v.tip??.396)-.092)*lift**4;
    const yaw=turn+(v.straw?-.704*lift:v.handle?.31-.31*lift:.142-.142*lift);
    group.rotation.set(.009+tip,yaw,-.035*(1-lift),'ZXY');
    // Register the contact, not the base, in the lower part of the
    // view. Leave enough room for the camera's 7 cm near plane.
    rim.copy(contact).applyQuaternion(group.quaternion);
    group.position.set(0,-.037,-.134).sub(rim).lerp(start,1-lift);
    group.position.y+=.047*arc;
    group.position.x-=.016*arc;
    return true;
  };
}
