// Seated dining. The table is measured in the diner’s body frame once
// per draw. The wrist travels between the food and the posed lips.
// The chopsticks follow the actual finger span as the wrist rolls.
import {fitPlayerPastry} from './pastry-motion.js';
import {biteModel} from './bite-models.js';
import {plateContact} from './service-timing.js';
import {Matrix4,Quaternion,Vector3} from './vendor/three.module.min.js';
import {gripOffsetFor} from './body-motion.js';
import {qaxis,qinv,qmul,qrot,qslerp} from './body.js';
import {lipPosition} from './drink-motion.js';
import {limbFit} from './limb-fit.js';
import {pinchOffset,chopstickGrip} from './hand-poses.js';
import {restOnLap} from './seated-rest.js';
import {ceramicSpoon} from './flatware.js';
import {reachHand,wrist,toolWrist} from './hand-contact.js';

const up=new Vector3(0,1,0),X=[1,0,0],Y=[0,1,0];
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

export function biteRhythm(task){
  const {level,duration,style}=task.meal;
  const p=Math.min(1,Math.max(0,1-task.time/duration));
  const count=!task.player && (duration>4.68 || style==='roll')?2:1;
  const t=level?p*count-Math.min(count-1,Math.floor(p*count)):0;
  const reach=ease(t/.173)*(1-ease((t-.211)/.246));
  const lift=ease((t-.208)/.28)*(1-ease((t-.56)/.268));
  const load=ease((t-.173)/.037)*(1-ease((t-.467)/.068));
  const open=ease((t-.36)/.107)*(1-ease((t-.516)/.064));
  const chew=ease((t-.56)/.059)*(1-ease((t-.887)/.113))*(.5-.5*Math.cos(33*(t-.56)));
  return {p,t,lift,reach,load,open,chew};
}

function turn(rig,pose,chain,bone,axis,radians){
  const i=rig.index.get(bone),q=chain.frame(rig.bones[i].parent).q;
  pose.q[i]=qmul(qmul(qmul(qinv(q),qaxis(axis,radians)),q),pose.q[i]);
}

const tint={miso:0xb3844d,'wonton-soup':0xdda652,'tom-yum':0xce5731,'kimchi-jjigae':0xbe3f24,
  chowder:0xe9d8b2,bulgogi:0x7b3f23,japchae:0xcc9a59,bibimbap:0xe8843b,
  dumplings:0xf6cc8b,steak:0x713a2a,ribeye:0x845034,'fried-rice':0xd39853,
  'greek-salad':0x90a75d,'wedge-salad':0x90a75d,edamame:0x778c32};

function cutlery(props,meal,base,tip,heading,beat,pair){
  const dir=tip.clone().sub(base).normalize();
  const axis=pair?.spread??dir.clone().cross(up).normalize();
  const q=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(axis,dir,axis.clone().cross(dir)));
  const {utensil,style,food}=meal;
  const {p,t,load,lift}=beat;
  if(utensil==='sticks'){
    const {spread,spacing,travel,gap}=pair;
    for(const sign of [-1,1]){
      const point=base.clone().addScaledVector(spread,sign*spacing+(sign>0?travel:0));
      const aim=tip.clone().addScaledVector(spread,gap*sign).sub(point).normalize();
      props.add('prepChopstick',point,heading,new Quaternion().setFromUnitVectors(up,aim));
    }
  }else if(utensil==='spoon')props.add(ceramicSpoon(food)?'prepPorcelain':'prepSoupSpoon',base,heading,q);
  else props.add('fork',base,heading,q);
  if(load<=0)return;
  const size=new Vector3(load,load,load),bite=biteModel(food);
  if(style==='roll'){
    const turn=new Quaternion().setFromAxisAngle(up,heading).multiply(new Quaternion().setFromAxisAngle(
      new Vector3(1,0,0),-.29-.536*lift));
    props.add('prepMaki',tip,heading,turn,null,size);
  }else if(style==='noodles'){
    const arc=Math.sin(Math.PI*lift);
    size.y*=.54+1.073*arc;
    const tilt=.235*Math.sin(t*19)+.092*Math.sin(p*14);
    const turn=new Quaternion().setFromAxisAngle(up,heading).multiply(new Quaternion().setFromAxisAngle(
      new Vector3(1,0,0),tilt));
    turn.multiply(new Quaternion().setFromAxisAngle(up,.447*Math.sin(t*15)+arc*.55));
    props.add('prepNoodles',tip,heading,turn,null,size);
  }else if(bite){
    props.add(bite,tip,heading,q,null,size);
  }else if(utensil==='spoon'){
    props.add('prepBroth',tip,heading,q,tint[food]??0xd49953,size);
  }else{
    if(style==='fish')size.set(load*1.45,load*.814,load);
    props.add('prepBite',tip,heading,q,tint[food]??(style==='fish'?0xf68151:0xc68548),size);
  }
}

// Player portions are timed by Shopping, including a bite extended to
// "finish". Ease into the first stroke and out of the last one only.
// Never clear the final stroke when the portion count changes at contact.
export function fitPlayerBite(rig,pose,meal,elapsed,matrix,props){
  if(meal.base?.startsWith('plate-hand-'))return fitPlayerPastry(rig,pose,meal,elapsed,matrix,props);
  const {start,until,duration,setting,utensil,withdraw=0}=meal;
  const t=elapsed-start,left=until-withdraw-elapsed;
  const phase=left<=0?duration:Math.max(0,t)%duration;
  const weight=utensil?Math.min(1,Math.max(0,1+Math.min(t,left)/withdraw)):
    ease(t/.196)*ease(left/.213);
  const task={meal:{...setting,duration,level:1},player:true,time:duration-phase,weight};
  if(utensil){
    // Take the handle first, then arc the tips out over the plate.
    // During the reach and withdrawal the utensil rests on the table.
    utensil.hold(weight===1);
    task.pickup={...utensil,blend:1-ease(t/.222)*ease(left/.237)};
  }
  return fitDiner(rig,pose,task,matrix,props);
}

export function fitDiner(rig,pose,task,matrix,props){
  const chain=limbFit(rig,pose),meal=task.meal,weight=task.weight??1;
  const beat=biteRhythm(task),{lift,load,reach,chew,t}=beat;
  const inverse=matrix.clone().invert(),local=p=>new Vector3(p.x,p.y,p.z).applyMatrix4(inverse);
  const plate=local(meal),pickup=task.pickup;
  const handle=pickup && local(pickup.grip);
  const scale=new Vector3().setFromMatrixScale(matrix).x;
  // Keep the elbow on the open side of the plate, especially where
  // the diner reaches past the rim of a built-in grill.
  const sign=(handle?handle.x>0:plate.x>.084)?1:-1,side=sign===1?'l':'r';
  const yaw=Math.atan2(plate.x,Math.max(.22,plate.z));
  const s=rig.scale;
  // A shorter guest needs the shoulder over the edge of the table
  // before the fingers can close on a flat handle. Let the eyes lead.
  const taking=pickup?.blend||0,moving=taking && weight<1;
  const across=taking?Math.min(.44,Math.max(.12,(handle.z-.32)*1.4+.4*(1.67-rig.height))):0;
  const lean=.056+across*taking+.159*lift+reach*(.14+.178*ease((plate.z-.47)/.22));
  turn(rig,pose,chain,'spine_01',X,lean*(moving?ease((weight-.39)/.61):weight));
  turn(rig,pose,chain,'spine_02',Y,.52*yaw*(.6+.4*reach)*weight);
  turn(rig,pose,chain,'neck_01',X,(.138+.061*reach-.126*lift)*weight+.145*taking*ease(weight*1.7));
  turn(rig,pose,chain,'Head',X,(.041+.024*chew+.035*reach-.112*lift)*weight);
  turn(rig,pose,chain,'Head',Y,yaw*(.38-.26*lift)*weight);
  restOnLap(rig,pose,side,weight,chain);
  const lips=lipPosition(rig,chain);
  const spoon=meal.utensil==='spoon',sticks=meal.utensil==='sticks';
  const length=(spoon?.116:sticks?.148:.119)/scale;
  const dir=new Vector3(-sign*(.463+.205*lift),-.574-.184*reach+.693*lift,.646-1.572*lift).normalize();
  // Player poses stand on the floor, crowd poses are relative to the
  // cushion. Rest above the actual plate in either coordinate frame.
  const rest=new Vector3(sign*.127*s,plate.y+.067/scale,.401*s);
  const near=plate.clone();
  near.x+=sign*.027;near.z-=.022;
  const aim=rest.lerp(near,reach).lerp(lips,lift);
  aim.y+=.043*load*(1-lift);
  aim.z+=.116*Math.sin(Math.PI*lift)+.008*lift;
  aim.x+=sign*.037*Math.sin(Math.PI*lift);
  const base=aim.clone().addScaledVector(dir,-length);
  if(pickup?.blend){
    const u=pickup.blend;
    base.lerp(handle,u);
    base.y+=.065*Math.sin(Math.PI*u);
    dir.lerp(local(pickup.tip).sub(handle).normalize(),u).normalize();
  }
  // Retract the fingers from under the apron, come up on the near
  // side, then clear the edge. Reverse the same path on release.
  const acrossTable=moving?ease((weight-.49)/.51):1;
  if(moving){
    const raised=ease((weight-.22)/.34);
    const low=plate.y+(-.229+.263*raised)/scale;
    base.lerp(new Vector3(.16*sign/scale,low,.164/scale),1-acrossTable);
    base.y+=.055*Math.sin(Math.PI*acrossTable)/scale;
    dir.lerp(new Vector3(-.655*sign,-.424,.634),1-acrossTable).normalize();
  }
  // Solve for the tip, with the utensil aligned to a constant axis in
  // the fingers. Independent wrist and tip targets can drive a handle
  // through the back of the hand as the elbow rotates.
  const forward=new Vector3(-sign*(.55+.13*lift),.048+.06*taking+.663*lift,.845-.741*lift);
  // Use a shallower grip for the pair so the lower stick clears
  // the palm on its way back through the web of the thumb.
  const sticksAxis=sticks?new Vector3(.523*sign,.611,-1).normalize():undefined;
  const {shaft,q}=toolWrist(side,dir,forward,sticksAxis);
  const gap=(meal.style==='roll'?.015:.008)*load+.021*reach*(1-load)+.003;
  const pair=sticks?chopstickGrip(rig,side,gap,scale):null;
  const pinch=new Vector3(...(pair?.offset??pinchOffset(rig,side)));
  const offset=pinch.clone().addScaledVector(shaft,length).toArray();
  // Before contact the hand can turn around the pinch. Once the
  // utensil is held, the distant tip must follow the food instead.
  const guide=moving?length*ease((weight-.76)/.24):length;
  const goal=base.addScaledVector(dir,guide);
  const pole=new Vector3(sign*(.764+.241*lift),-.83,-.373+.36*lift);
  if(moving)pole.lerp(new Vector3(sign*.47,-1.15,-.79),1-acrossTable);
  reachHand(rig,pose,chain,side,'pinch',q,goal,{
    offset:moving?pinch.clone().addScaledVector(shaft,guide).toArray():offset,
    rotations:pair?.rotations,amount:moving?ease(weight/.39):weight,
    bendLimit:.549+.4*taking+.27*(1-acrossTable),pole
  });
  const hand=chain.frame(rig.index.get('hand_'+side));
  const grip=hand.p.clone().add(new Vector3(...qrot(hand.q,pinch.toArray())));
  const tip=hand.p.clone().add(new Vector3(...qrot(hand.q,offset)));
  if(pair){
    // The sticks separate across the fingers, independent of which
    // way is up in the room. Use the solved wrist after the bend limit.
    const across=new Vector3(0,0,1).addScaledVector(shaft,-shaft.z).normalize().applyAxisAngle(shaft,sign*.44);
    pair.gap=gap;
    pair.spread=new Vector3(...qrot(hand.q,across.toArray()));
    if(!task.player)pair.spread.transformDirection(matrix);
  }
  if(task.player){
    if(pickup?weight===1:weight>.66)cutlery(props,meal,grip,tip,0,beat,pair);
  }else if(!pickup || weight===1){
    const heading=Math.atan2(matrix.elements[8],matrix.elements[10]);
    cutlery(props,meal,grip.clone().applyMatrix4(matrix),tip.clone().applyMatrix4(matrix),heading,beat,pair);
  }
  return {tip,lips,plate,side,...beat};
}

// A guest starts sitting with the weight of the dish on the same
// palm that carried it across the room. Keep the underside clear of
// the near edge until the seated reach slides the fingers out.
export function supportPlate(rig,pose,matrix,top,weight){
  const chain=limbFit(rig,pose),hand=rig.index.get('hand_l');
  const scale=new Vector3().setFromMatrixScale(matrix).x;
  const {p,q}=chain.frame(hand),offset=gripOffsetFor(rig,'tray');
  const centre=p.add(new Vector3(...qrot(q,offset)));
  const minimum=(top-matrix.elements[13]+.103)/scale;
  const up=Math.max(0,minimum-centre.y);
  if(weight>0 && up>0){
    const elbow=chain.frame(rig.index.get('lowerarm_l')).p;
    const pole=elbow.sub(chain.frame(rig.index.get('upperarm_l')).p);
    centre.y+=up*ease(weight/.37);
    return reachHand(rig,pose,chain,'l','platter',q,centre,{offset,pole}).actual;
  }
  return centre;
}

// Solve the wrist along an arc clear of the table edge. A direct
// blend between the palm-up hold and the lap can flip the forearm.
function releasePlate(rig,pose,chain,progress){
  const u=ease(progress);
  const shoulder=rig.index.get('upperarm_l'),elbow=rig.index.get('lowerarm_l'),hand=rig.index.get('hand_l');
  const start=chain.frame(hand);
  const out=new Vector3(.467,-1.1,-.54);
  restOnLap(rig,pose,'r',1,chain);
  if(u===1)return;
  const end=chain.frame(hand);
  const point=start.p.clone().lerp(end.p,u);
  const arc=Math.sin(Math.PI*u);
  point.x+=.049*arc;
  point.y=start.p.y+(end.p.y-start.p.y)*ease((progress-.173)/.702);
  point.z-=.086*arc;
  const near=new Vector3(.39,-.83,-.71);
  chain.solve(shoulder,elbow,hand,point,qslerp(start.q,end.q,u),out.lerp(near,u));
  chain.pronate(elbow,hand,.753-.053*u);
  pose.q[hand]=qslerp(pose.q[hand],rig.bones[hand].q,.64*arc);
}

// As a plate touches down, draw the fingers out along the near lip.
// The last fraction glides along the table when a diner is seated on
// the far side. It ends exactly at the room renderer’s plate anchor.
export function fitDelivery(rig,pose,task,matrix,radius=.112){
  const {delivery}=task;
  if(delivery.seated)supportPlate(rig,pose,matrix,delivery.y,1);
  const left=Math.max(0,Math.min(1,task.time/delivery.duration));
  const progress=delivery.collect?left:1-left;
  const retreat=delivery.seated?(progress-.667)/.333:0;
  const p=delivery.seated?Math.min(1,progress/.667):progress;
  const set=ease(p/.851),lower=ease((p-.163)/(plateContact-.163)),withdraw=ease((p-.752)/.248);
  const chain=limbFit(rig,pose),hand=rig.index.get('hand_l');
  const scale=new Vector3().setFromMatrixScale(matrix).x;
  const goal=new Vector3(delivery.x,delivery.y,delivery.z).applyMatrix4(matrix.clone().invert());
  const palm=chain.frame(hand),offset=gripOffsetFor(rig,'tray');
  const start=palm.p.add(new Vector3(...qrot(palm.q,offset)));
  const angle=Math.atan2(matrix.elements[8],matrix.elements[10]);
  const delta=delivery.heading-angle;
  // Boards and platters are symmetric, so turn at most a quarter circle.
  const heading=angle+(delivery.seated?Math.atan2(Math.sin(delta),Math.cos(delta)):
    Math.atan2(Math.sin(2*delta),Math.cos(2*delta))*.5)*set;
  const centre=start.clone().lerp(goal,set);
  centre.y=start.y+(goal.y-start.y)*lower+.029*Math.sin(Math.PI*lower);
  const bend=(.27+.237*ease((goal.z-.49)/.38))*set*(1-.705*withdraw)*(1-ease(retreat));
  turn(rig,pose,chain,'spine_01',X,bend);
  turn(rig,pose,chain,'neck_01',X,(.164*set-.081*withdraw)*(1-ease(retreat)));
  // Keep the palm level until the last fingers reach the rim. Tipping
  // the wrist earlier drives the heel of the hand through the porcelain.
  const depth=offset[1]*1.38;
  const slide=ease((p-.207)/.458),open=ease((p-.438)/.226);
  const yaw=-.56*ease(p/.517),dip=.41*open;
  const rim=Math.max(.064,Math.min(.176,radius));
  const reach=((rim-.007)/scale+depth)*slide+.093*withdraw/scale;
  const guide=centre.clone();
  guide.x-=Math.sin(yaw)*reach;
  guide.z-=Math.cos(yaw)*reach;
  guide.y+=Math.sin(dip)*depth+offset[0]*.898*ease((p-.579)/.116)+.109*withdraw/scale;
  const q=qmul(qaxis(Y,yaw),qmul(qaxis(X,dip),palm.q));
  // Taller servers flex at the knees as they come level with a low
  // tabletop. Keep both soles planted where the walking clip left them.
  const dipBody=Math.min(.153,Math.max(0,rig.height*.436-goal.y))*ease((p-.372)/.284)*(1-.75*withdraw);
  if(!delivery.seated && dipBody>0){
    const root=chain.frame(rig.bones[rig.index.get('pelvis')].parent);
    const shift=qrot(qinv(root.q),[0,-dipBody,0]);
    for(let k=0;k<3;k++)pose.pelvis[k]+=shift[k];
    for(const side of ['l','r']){
      const foot=rig.index.get('foot_'+side),ankle=chain.frame(foot);
      ankle.p.y+=dipBody;
      chain.solve(rig.index.get('thigh_'+side),rig.index.get('calf_'+side),foot,
        ankle.p,ankle.q,new Vector3(side==='l'?.213:-.213,0,1));
    }
  }
  const pole=chain.frame(rig.index.get('lowerarm_l')).p.sub(chain.frame(rig.index.get('upperarm_l')).p);
  pole.normalize().lerp(new Vector3(.467,-1.1,-.54),ease(p/.237));
  const contact=reachHand(rig,pose,chain,'l','platter',q,guide,{offset,pole,
    bendLimit:delivery.seated?2-1.04*ease((p-.423)/.436):0});
  // Any overreach is taken up before the plate slides to its table mark.
  centre.addScaledVector(contact.actual.clone().sub(guide),1-lower);
  if(retreat>0)releasePlate(rig,pose,chain,retreat);
  return {point:centre.applyMatrix4(matrix),heading,contact};
}

// Carry the folio level, lower the near edge and slide it the last few
// centimetres. Pick it back up along the same path. Once released it
// belongs to the table, even if the server takes a step or turns away.
export function fitCheck(rig,pose,task,matrix){
  const {phase,duration,book}=task.receipt;
  const {target,spot}=book;
  const p=phase==='carry'?0:phase==='collect'?task.time/duration:1-task.time/duration;
  const reach=ease(p/.738),lower=ease((p-.158)/.48),withdraw=ease((p-.662)/.338);
  const chain=limbFit(rig,pose),scale=new Vector3().setFromMatrixScale(matrix).x;
  const aim=new Vector3(target.x,target.y,target.z).applyMatrix4(matrix.clone().invert());
  const yaw=Math.atan2(matrix.elements[8],matrix.elements[10]);
  const delta=target.heading-yaw;
  const angle=Math.atan2(Math.sin(delta),Math.cos(delta));
  const heading=yaw+angle*reach;
  const lean=(.268+.414*ease((aim.z*scale-.538)/.408))*reach*(1-withdraw);
  turn(rig,pose,chain,'spine_01',X,lean*.64);
  turn(rig,pose,chain,'spine_02',X,lean*.36);
  turn(rig,pose,chain,'neck_01',X,.294*reach*(1-withdraw)-lean*.33);
  const start=new Vector3(.209*rig.scale,rig.height*.68,.353*rig.scale);
  const centre=start.clone().lerp(aim,reach);
  centre.y=start.y+(aim.y-start.y)*lower+Math.sin(Math.PI*lower)*.076/scale;
  // The contact is just inside the nearest edge, including a sideways
  // handoff. Do not put the fingertips through the top of the table.
  const radius=.49/Math.max(Math.abs(Math.sin(angle))/spot.w,Math.abs(Math.cos(angle))/spot.d);
  const grip=centre.clone();
  grip.z-=(.078+(radius-.078)*reach+.178*withdraw)/scale;
  grip.y+=(.016+.136*withdraw)/scale;
  grip.x+=(.041*withdraw)/scale;
  const q=wrist([-.43,-.88,-.19],[-.31,-.254,.916]);
  const hold=reachHand(rig,pose,chain,'l','pinch',q,grip,{
    pole:new Vector3(.839,-.85,-.392),amount:1-ease((withdraw-.112)/.888),bendLimit:.88
  });
  if(hold)centre.addScaledVector(hold.actual.clone().sub(grip),1-lower);
  const point=centre.applyMatrix4(matrix);
  book.place(point,heading);
  return {point,hold,heading};
}

// Look at the subtotal, bring the money up on the near side of the
// table, then slide it onto the folio. Its mesh stays with the book
// once the fingers open, even when the guest is drawn from far away.
export function fitGuestPayment(rig,pose,task,matrix){
  const {duration,exchange}=task.payment;
  const p=Math.min(1,Math.max(0,1-task.time/duration));
  const read=ease(p/.197)*(1-ease((p-.79)/.21));
  const hand=ease((p-.221)/.179)*(1-ease((p-.81)/.19));
  const reach=ease((p-.391)/.256)*(1-ease((p-.717)/.198));
  const chain=limbFit(rig,pose);
  const target=new Vector3(exchange.x,exchange.y,exchange.z).applyMatrix4(matrix.clone().invert());
  const sign=target.x>.013?1:-1,side=sign>0?'l':'r';
  const yaw=Math.atan2(target.x,Math.max(.12,target.z));
  const distance=Math.hypot(target.x,target.z)/rig.scale;
  const lean=.105*read+(.131+.626*ease((distance-.435)/.346))*reach;
  turn(rig,pose,chain,'spine_01',X,lean);
  turn(rig,pose,chain,'spine_02',Y,.53*yaw*read);
  turn(rig,pose,chain,'neck_01',X,.193*read-.235*lean);
  turn(rig,pose,chain,'Head',X,.128*read);
  turn(rig,pose,chain,'Head',Y,.329*yaw*read);
  restOnLap(rig,pose,side,read,chain);
  if(!hand)return;
  const home=new Vector3(.248*sign*rig.scale,target.y+.096,.166*rig.scale);
  const goal=home.clone().lerp(target,reach);
  goal.y+=.098*Math.sin(Math.PI*reach);
  const q=wrist([-.51,-.89*sign,-.16*sign],[-.247*sign,-.332,1]);
  const contact=reachHand(rig,pose,chain,side,'pinch',q,goal,{amount:hand,bendLimit:.825});
  if(!contact)return;
  const point=contact.actual.applyMatrix4(matrix);
  exchange.follow(point,Math.min(1,(p-.4)/.533)*.72);
  return {point,side};
}
