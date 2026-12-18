import {Euler,Vector3,Quaternion,MathUtils} from './vendor/three.module.min.js';
import {limbFit} from './limb-fit.js';
import {turn as tilt} from './standing-reach.js';
import {sidearmGrip} from './sidearm.js';
import {GUN} from './player-moves.js';

const {clamp,lerp,damp,smoothstep}=MathUtils;
const X=[1,0,0],Y=[0,1,0];
const upper=['spine_02','spine_03','neck_01','Head','upperarm_r','lowerarm_r','hand_r','upperarm_l','lowerarm_l','hand_l'];
const arc=2.15;

// Work in the character's seat frame so pitch and roll of the chassis
// don't drift into the barrel. Keep the hips, pedals and left grip where
// the driving pose put them, even through a tight turn.
export function seatGrip(rig,pose,mount,heading,pitch,amount,driver,recoil=0,reload=0){
  const arm=limbFit(rig,pose),index=name=>rig.index.get(name);
  const wheel=driver && arm.frame(index('hand_l'));
  const turn=clamp(heading,-arc,arc)*amount,twist=clamp(.43*turn,-.71,.79);
  tilt(rig,pose,arm,'spine_02',Y,twist*.56);
  tilt(rig,pose,arm,'spine_03',Y,twist*.44);
  tilt(rig,pose,arm,'neck_01',Y,(turn-twist)*.54);
  tilt(rig,pose,arm,'Head',Y,(turn-twist)*.36);
  tilt(rig,pose,arm,'neck_01',X,pitch*amount*.48+.32*reload);
  if(wheel){
    arm.solve(index('upperarm_l'),index('lowerarm_l'),index('hand_l'),wheel.p,wheel.q,new Vector3(.19,-.95,-.94));
    arm.pronate(index('lowerarm_l'),index('hand_l'));
  }
  const pivot=arm.frame(index('pelvis')).p;
  const shoulder=arm.frame(index('upperarm_r')).p;
  const k=rig.height/1.76,up=amount*(1-.86*reload),s=Math.sin(turn);
  // Reach across the front of the body to the left window, outside the
  // rim. The right window needs less extension and a tucked elbow.
  const reach=new Vector3(pivot.x+k*(-.105+.35*s),
    shoulder.y+k*(.068-.21*Math.sin(pitch)+.025*recoil),
    pivot.z+k*(.17+.195*Math.cos(turn)+.05*s-.048*recoil));
  const wrist=new Vector3(pivot.x-.215*k,pivot.y+.233*k,pivot.z+.185*k).lerp(reach,up);
  const yaw=lerp(-.31,turn,up),dip=lerp(.62,pitch-.157*recoil,up)-1.42*reload;
  const barrel=new Quaternion().setFromEuler(new Euler(dip,yaw,.28*(1-up)+.56*reload-.13*s,'YXZ'));
  const grip=barrel.multiply(mount.clone().invert());
  arm.solve(index('upperarm_r'),index('lowerarm_r'),index('hand_r'),wrist,grip.toArray(),new Vector3(-.3,-1,-.86));
  arm.pronate(index('lowerarm_r'),index('hand_r'));
  const fingers=sidearmGrip(rig).rotations;
  for(const [i,q] of fingers)pose.q[i]=q.slice();
  return fingers;
}

export class CabinAim {
  amount=0;
  pitch=.055;
  active=false;
  shoulder=null;
  blocked=false;
  step(player,enabled,raise,dt){
    this.shoulder=null;
    this.blocked=false;
    if(player.mode!=='drive' && player.mode!=='passenger' || this.vehicle!==player.vehicleId){
      this.vehicle=player.vehicleId;this.amount=0;this.pitch=.055;
    }
    this.active=enabled && (player.mode==='drive' || player.mode==='passenger') && !(player.duckAmount>.25);
    this.raised=this.active && raise;
    this.amount=damp(this.amount,Number(this.raised),this.raised?18:10,dt);
    if(this.amount<.001){this.pitch=.055;this.amount=0;}
  }
  // The camera keeps its ordinary collision-checked boom. Aiming adjusts
  // the optical axis separately so the reticle can rise above the horizon.
  target(point,eye,angle){
    if(!this.amount)return;
    const reach=Math.max(.25,Math.hypot(point.x-eye.x,point.z-eye.z));
    point.x=lerp(point.x,eye.x+reach*Math.sin(angle),this.amount);
    point.z=lerp(point.z,eye.z+reach*Math.cos(angle),this.amount);
    point.y=lerp(point.y,eye.y-reach*Math.tan(this.pitch),this.amount);
  }
  fit(body,pose,gun,camera,p,time){
    if(!this.active || !gun || !body?.mesh.visible || gun.parent!==body.bones[body.rig.index.get('hand_r')])return;
    const local=body.mesh.getWorldQuaternion(new Quaternion()).invert();
    const dir=camera.getWorldDirection(new Vector3()).applyQuaternion(local);
    const angle=Math.atan2(dir.x,dir.z),pitch=-Math.asin(clamp(dir.y,-1,1));
    this.blocked=Math.abs(angle)>arc || Math.abs(pitch)>.94;
    const since=time-(p.firedAt??-Infinity);
    const kick=since>=0 && since<.44?Math.exp(-since/.074):0;
    const u=clamp(1-(p.reloading||0)/GUN.reload,0,1);
    const reload=smoothstep(u,.06,.38)*(1-smoothstep(u,.7,.992));
    const fingers=seatGrip(body.rig,pose,gun.quaternion,angle,pitch,this.amount,p.mode==='drive',kick,reload);
    for(const name of upper){
      const i=body.rig.index.get(name);
      body.bones[i].quaternion.fromArray(pose.q[i]);
    }
    for(const [i,q] of fingers)body.bones[i].quaternion.fromArray(q);
    gun.visible=true;
    this.shoulder=body.bones[body.rig.index.get('upperarm_r')].getWorldPosition(new Vector3());
  }
}
