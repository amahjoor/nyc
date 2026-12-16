import {strawAxis,tumblerProfile,milkStraw,packedDrink,paperRadius,paperSleeve,paperGrip} from './drink-profile.js';
import {glassContact,sipElapsed,cupDown} from './service-timing.js';
import {Quaternion,Vector3} from './vendor/three.module.min.js';
import {qaxis,qmul,qinv,qrot,qslerp} from './body.js';
import {handleGrip,rimGrip} from './cup-handle.js';
import {cupGrip} from './hand-poses.js';
import {restOnLap} from './seated-rest.js';
import {limbFit,tiptoe} from './limb-fit.js';

// Heights include the rolled lip. The serving models in food-drinks have
// their origin at the bottom of the container, like a cup set on a table.
const paper={height:.108,grip:.448,radius:.0415,body:.0354,handle:false,taper:.11};
const mug={height:.087,grip:.496,radius:.041,body:.041,handle:true};
const tea={height:.074,grip:.455,radius:.036,body:.035,handle:false};
const china={height:.061,grip:.421,radius:.04,body:.035,handle:true,saucer:true,reach:.016};
// The straw ends 45 mm above the 130 mm tumbler. Turning it in the
// fingers brings its tip toward the drinker without tipping the milk.
const [radius,height]=tumblerProfile.at(-1);
const tumbler=withStraw({height:height*.01,grip:.464,radius:radius*.01,body:.038,handle:false,taper:.102},milkStraw.lean);
const highball={height:.14,grip:.459,radius:.0335,body:.032,tip:.51};
const icedTumbler={...tumbler,iced:true},icedHighball={...highball,iced:true};
const rocks={height:.086,grip:.52,radius:.041,body:.038,tip:.55};
const shot={height:.056,grip:.47,radius:.025,body:.022,tip:.63};
const bottle={bottle:true,height:.21,grip:.42,radius:.014,body:.031,tip:.79};
function withStraw(glass,lean){
  const [,tip]=strawAxis({top:glass.height*100,floor:0},lean);
  return {...glass,straw:tip.map(v=>v*.01)};
}
const wine={height:.16,grip:.376,radius:.035,body:.006,tip:.81};
const pint={height:.15,grip:.433,radius:.043,body:.035,tip:.529};
const vessels={'drink-red-wine':wine,'drink-white-wine':wine,'drink-beer':pint,'drink-stout':pint,
  'drink-soda':withStraw(icedTumbler),'drink-lemonade':withStraw(icedTumbler),'drink-iced-tea':withStraw(icedHighball),
  'drink-tea':{...china,height:.055,radius:.0425,body:.032,reach:.0085},'drink-chai':{height:.084,grip:.49,radius:.033,body:.03},
  'drink-soda-bottle':{...bottle,height:.20,body:.028},
  'drink-soda-can':{height:.122,grip:.49,radius:.029,body:.033,tip:.57},
  'drink-green-juice':highball,'drink-orange-juice':highball,'drink-carrot-juice':highball,
  'drink-wheatgrass':shot,'drink-horchata':{...icedTumbler,straw:null},'drink-sorrel':icedHighball,
  'drink-morir-sonando':withStraw(icedTumbler),'drink-jamaica':withStraw(icedTumbler),
  'drink-protein-shake':withStraw(tumbler),'drink-egg-cream':withStraw(pint),
  'drink-shake':withStraw({height:.16,grip:.49,radius:.046,body:.037}),
  'drink-lassi':withStraw(highball),'drink-vodka-soda':withStraw(icedHighball),'drink-mojito':withStraw(icedHighball),
  'drink-old-fashioned':rocks,'drink-whiskey':rocks,'drink-shot':{...shot,sideDish:true},
  'drink-champagne':{...wine,height:.20,grip:.29,radius:.023},
  'drink-martini':{...wine,height:.116,grip:.405,radius:.056},
  'drink-cocktail':{...wine,height:.112,grip:.416,radius:.051},
  'drink-margarita':{...wine,height:.132,grip:.41,radius:.060},
  'drink-water':bottle,'drink-soju':{...bottle,height:.215,body:.032},
  'drink-wine':{...bottle,height:.30,body:.037},'drink-ginger-beer':{...bottle,height:.19,body:.029},
  'drink-sake':{height:.037,grip:.49,radius:.026,body:.022,tip:.61,sideDish:true},
  cup:paper,mug,'drink-coffee':paper,'drink-hot-chocolate':mug,
  'drink-latte':{...mug,height:.081,radius:.044,body:.044},
  'drink-matcha':{...mug,height:.077,radius:.043,body:.043},
  'drink-green-tea':tea,'drink-barley-tea':tea,'drink-cappuccino':china,
  'drink-espresso':{...china,height:.053,radius:.031,body:.027},
  'drink-hk-milk-tea':{...china,height:.064,radius:.05,reach:.006},
  'drink-iced-coffee':icedTumbler,'drink-thai-tea':icedTumbler,'drink-boba':tumbler,'drink-smoothie':tumbler};
// Model coordinates are in centimetres. Carry a packaged drink by its
// sleeve and aim at its actual opening, even on a short espresso cup.
for(const base of Object.keys(vessels)){
  if(!base.startsWith('drink-'))continue;
  const id=base.slice(6),pack=packedDrink(id);
  if(pack)vessels['drink-togo-'+id]=pack.paper?
    {height:pack.h*.01,radius:pack.slot*.01,body:(paperRadius(pack,pack.h*paperGrip)+paperSleeve)*.01,grip:paperGrip,taper:paperRadius(pack,1)-paperRadius(pack,0)}:
    withStraw({...tumbler,iced:!!pack.iced},pack.lean);
}
// The wrist rolls away from the wider upper rim of a sleeve.
export function vesselGrip(rig,vessel,side='l',scale=1){
  if(vessel.handle)return handleGrip(rig,side,scale);
  const radius=vessel.taper!=null?vessel.body/scale:vessel.body;
  return cupGrip(rig,radius,side,vessel.taper);
}
export function coffeeVessel(item){
  if(!item)return null;
  return vessels[item.split('@')[0]]||null;
}

const X=[1,0,0], Y=[0,1,0], Z=[0,0,1];
const palmIn=[0,Math.SQRT1_2,Math.SQRT1_2,0];
const sleeves=[1,-1].map(sign=>qmul(palmIn,qmul(qaxis(X,.085),qaxis(Y,-sign*.201))));
export function sleeveWrist(sign=1){return sleeves[sign<0?1:0];}
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const identity=[0,0,0,1];

// Hold the rim still against the mouth for a beat as the bottom tips up.
// A slow reach and a quicker release read differently from a looping wave.
export function sipCycle(time,seed,offset=seed*21.7){
  const length=8.2+4.54*seed;
  const t=((time+offset)%length+length)%length;
  return {
    lift:smooth(t/.83)*(1-smooth((t-1.78)/.86)),
    tilt:smooth((t-.765)/.53)*(1-smooth((t-1.39)/.43)),
    swallow:smooth((t-1.38)/.38)*(1-smooth((t-1.96)/.47))
  };
}

function rotate(rig,pose,chain,name,axis,angle){
  if(!angle)return;
  const i=rig.index.get(name),parent=chain.frame(rig.bones[i].parent).q;
  pose.q[i]=qmul(qmul(qmul(qinv(parent),qaxis(axis,angle)),parent),pose.q[i]);
}

export function lipPosition(rig,chain){
  const id=rig.index.get('Head'),head=chain.frame(id),bind=rig.bind[id];
  const shift=rig.lips.map((v,i)=>v-bind.p[i]);
  return head.p.add(new Vector3(...qrot(qmul(head.q,qinv(bind.q)),shift)));
}

// Solve the arm last so it meets the moving head on any fitted body.
// The returned rotation and position are local to the posed character.
// Characters sharing a crowd skeleton can also have a small instance
// scale. Its inverse keeps every paper cup the same size in the street.
export function fitDrink(rig,pose,vessel,{time,seed=.5,lift=0,tilt=0,swallow=0,seated=false,seatWeight=Number(seated),scale=1,motion=0,shelter=0,table=null,carryHeight=0,cupRight=false}){
  const chain=limbFit(rig,pose),s=rig.scale,f=Math.sin(lift*Math.PI);
  const side=(table?table.x<0:cupRight)?'r':'l',sign=side==='l'?1:-1;
  const phase=table?Math.min(1,Math.max(0,Math.min(table.phase,1-table.phase)/.177)):1;
  const reach=smooth(phase);
  const restHand=phase<1 && chain.frame(rig.index.get('hand_'+side));
  if(table){
    // A lounge starts much farther back than a high stool. Use the
    // shoulder position in the actual seated pose to recover that reach.
    const shoulder=chain.frame(rig.index.get('upperarm_'+side)).p;
    const leanBack=smooth((.032-shoulder.z/s)/.175);
    const stretch=smooth((table.z/s-.51)/.319);
    const press=reach*(1-lift);
    const lean=(.156+.578*stretch+.453*leanBack)*press;
    rotate(rig,pose,chain,'spine_01',X,lean*.73);
    rotate(rig,pose,chain,'spine_02',X,lean*.27);
    rotate(rig,pose,chain,'spine_02',Y,sign*(.61*Math.abs(table.x)-.191)*stretch*press);
    rotate(rig,pose,chain,'clavicle_'+side,Z,sign*.484*stretch*press);
    rotate(rig,pose,chain,'clavicle_'+side,Y,-sign*.811*stretch*press);
    rotate(rig,pose,chain,'neck_01',X,-.391*lean);
  }
  const breath=Math.sin(time*(1.52+seed*.61)+seed*6.27);
  const lean=.075*lift+.067*f;
  rotate(rig,pose,chain,'neck_01',X,lean*.62);
  rotate(rig,pose,chain,'Head',X,lean*.38+(vessel.straw?.091:-.189)*tilt-.057*swallow);
  rotate(rig,pose,chain,'Head',Y,sign*.087*lift);
  rotate(rig,pose,chain,'clavicle_'+side,Z,sign*.061*lift);
  const {radius,height,body,handle}=vessel;
  const low=seated && !handle && height<.095;
  let arc=height*vessel.grip/scale;
  // A large hand needs more clearance over the table. Move up the
  // cylinder while it is supported, then settle into the carrying grip.
  if(table && !handle && !low){
    const clearance=vessel.taper!=null?.064:.054;
    arc+=Math.max(0,clearance*s-arc)*(1-lift);
  }
  const upper=rig.index.get('upperarm_'+side),elbow=rig.index.get('lowerarm_'+side),hand=rig.index.get('hand_'+side);
  const start=reach<1?pose.q.slice():null;
  // A diner hooks a smaller grip through the ceramic handle. The takeaway
  // cup meets all four fingers around the sleeve. Both use the same rim.
  const grip=low?rimGrip(rig,side,body,scale):vesselGrip(rig,vessel,side,scale);
  const pivot=chain.frame(upper).p;
  const jiggle=.019*breath*(1-lift);
  // Take some bounce out of the drink with the elbow. Measure the
  // actual step so a shorter stride or an interruption stays in sync.
  let stride=0,level=0;
  if(motion && !table && lift<1){
    const other=chain.frame(rig.index.get(sign>0?'upperarm_r':'upperarm_l')).p;
    const restHeight=(rig.bind||rig.world)[upper].p[1]-.043*s;
    const balance=motion*(1-lift);
    stride=balance*Math.max(-.017,Math.min(.017,.172*(other.z-pivot.z)/s));
    level=balance*Math.max(-.021,Math.min(.021,.408*(restHeight-pivot.y)/s));
  }
  const angle=(vessel.straw?-.193*lift-.074*tilt:-.055*lift-(vessel.tip??.347)*tilt)+(table?0:jiggle*.35)+stride;
  const turn=qaxis(X,angle);
  // Leave room above the counter while picking up a mug. Once it is
  // clear the elbow can settle, with the handle across the forearm.
  const supported=table?1-smooth(lift):smooth(carryHeight/.67)*(1-lift);
  const handleYaw=-sign*(.067+.09*lift);
  let heading=handle?handleYaw+(.33-handleYaw)*supported+(sign<0?Math.PI:0):vessel.straw?Math.PI*.5:0;
  if(table?.angle!=null){
    const delta=table.angle-heading;
    heading+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-smooth(lift));
  }
  const turnHandle=heading?qaxis(Y,heading):identity;
  const rotation=new Quaternion().fromArray(qmul(turn,turnHandle));
  const handleOffset=new Vector3(handle?(radius+(vessel.reach??.026))/scale:0,0,0).applyQuaternion(rotation);
  let wrist;
  if(low){
    const yaw=qaxis(Y,sign*(.62-1.07*lift));
    // Approach over the rim, then roll under once the last two
    // fingers can leave the table. Keep the wrist below eye level.
    const roll=qaxis(Z,-sign*.837*smooth(lift));
    wrist=qmul(turn,qmul(yaw,qmul(roll,grip.q)));
  }else if(handle){
    // A wrist above the saucer rolls under as the elbow comes forward.
    const sideAngle=heading-(sign<0?Math.PI:0);
    const stretch=(table?.z||0)/s;
    const start=.415+.328*smooth((stretch-.435)/.335)+.166*smooth((stretch-.72)/.16);
    const yaw=table?Math.min(1.124,Math.max(0,start-sign*Math.atan2(Math.sin(sideAngle),Math.cos(sideAngle)))):0;
    const swing=sign*(.5-.24*lift);
    const twist=qmul(qaxis(X,-.66-.08*lift+.16*tilt),qmul(qaxis(Y,swing),qaxis(Z,-sign*(.108+.812*lift))));
    const hook=supported?qslerp(twist,qaxis(Y,sign*yaw),supported):twist;
    wrist=qmul(turn,qmul(qaxis(Y,sideAngle),qmul(hook,grip.q)));
  }else{
    // Turn the palm inward with the elbow, then ease the twist as
    // the cup tips. Keep the pickup angle beside a second place setting.
    const yaw=-.27-(.1+.21*supported)*seed-(.91-.21*tilt)*lift;
    const roll=qaxis(Y,sign*(yaw+jiggle));
    const palm=vessel.taper!=null?sleeveWrist(sign):qmul(palmIn,qaxis(X,.055+.134*lift));
    wrist=qmul(turn,qmul(roll,palm));
    if(table)wrist=qmul(qaxis(X,-.07*smooth((.076-height*vessel.grip)/.026)*(1-lift)),wrist);
  }
  // At rest allow the forearm to follow the shoulder. The rim clears
  // the chest on its way up, rolls into the lower lip, then retreats.
  const tuck=1-supported;
  const rest=pivot.clone().add(new Vector3(
    sign*s*(-.047+.089*seed+.75*jiggle-(handle?.089:.061)*tuck),
    s*(-.231+.079*seatWeight+.129*seed+.61*jiggle+level-(handle?.023:.033)*tuck),
    s*(.252+.034*seatWeight+.055*seed+stride-(handle?.003:.02)*tuck)));
  // Draw a drink inward as another shoulder passes the carrying arm.
  // Keep the wrist level and preserve the target at the mouth.
  rest.x-=sign*.135*s*shelter;
  rest.z+=.056*s*shelter;
  rest.y+=.073*s*shelter;
  if(carryHeight)rest.z-=.036*smooth((carryHeight-1.04)/.108);
  if(carryHeight)rest.y=Math.max(rest.y,(carryHeight+.091)/scale+arc);
  if(table)rest.set(table.x,table.y+arc+(vessel.saucer?.003/scale:0),table.z);
  const lips=lipPosition(rig,chain);
  const contact=vessel.straw?new Vector3(...vessel.straw).divideScalar(scale)
    .sub(new Vector3(0,arc,0)).applyQuaternion(rotation):
    new Vector3(...qrot(turn,[0,height/scale-arc,-radius/scale]));
  const target=lips.clone().sub(contact);
  const centre=rest.lerp(target,lift);
  centre.z+=(table?-.045:.085)*s*f+.0024*lift;centre.x+=sign*.027*s*f;
  if(table)centre.y+=.052*f;
  const desired=centre.add(handleOffset).sub(new Vector3(...qrot(wrist,grip.offset)));
  const pole=new Vector3(sign*(.21+.21*seed+(handle?.69:1.29)*lift),-1+.225*lift,-.28+(handle?.58:0)*lift);
  if(table){
    const across=smooth((phase-.385)/.615);
    if(restHand){
      // Lift clear of the near edge before moving across the table.
      // Reverse the same arc to leave the drink and return to the lap.
      const settle=desired.y;
      const port=new Vector3(sign*.311*s,0,.109*s);
      const startPoint=restHand.p;
      port.lerp(startPoint,1-smooth(phase/.215));
      desired.lerp(port,1-across);
      desired.y=startPoint.y+smooth((phase-.122)/.438)*(table.y+.125*s-startPoint.y)+across*(settle-table.y-.125*s);
      // A wrist starting over the keyboard is already at table height.
      // Lift the fingertips before sweeping sideways across the keys.
      const above=smooth((startPoint.y-table.y)*scale/.062);
      desired.y+=.044*above*smooth(phase/.143)*(1-smooth((phase-.143)/.37))/scale;
      wrist=qslerp(restHand.q,wrist,smooth(phase/.735));
    }
    pole.lerp(new Vector3(sign*.937,-.251+.515*across,-1+.738*across),1-lift);
  }

  if(handle && table && reach && lift<.74){
    // A handle sits another 5–7 cm beyond the centre of the drink.
    // Follow that target with the shoulder, including a sideways lean
    // on angled tables. Leave enough elbow bend to turn the wrist.
    const shoulder=chain.frame(upper).p,toElbow=chain.frame(elbow).p;
    const radius=shoulder.distanceTo(toElbow)+toElbow.distanceTo(chain.frame(hand).p);
    const delta=desired.clone().sub(shoulder),extra=delta.length()-.875*radius;
    if(extra>0){
      const axis=new Vector3(delta.z,0,-delta.x).normalize().toArray();
      const move=Math.min(.397,extra/(.441*s))*reach*(1-smooth(lift/.74));
      rotate(rig,pose,chain,'spine_01',axis,move);
      rotate(rig,pose,chain,'neck_01',axis,-.56*move);
      const high=smooth((desired.y-shoulder.y+.044)/.119);
      rotate(rig,pose,chain,'clavicle_'+side,Z,sign*move*.72*high);
    }
  }
  if(table)restOnLap(rig,pose,side,reach,chain);
  chain.solve(upper,elbow,hand,desired,wrist,pole);
  chain.pronate(elbow,hand);
  for(const [id,q] of grip.rotations)pose.q[id]=q.slice();
  const real=chain.frame(hand);
  const gripCentre=real.p.add(new Vector3(...qrot(real.q,grip.offset))).sub(handleOffset);
  const position=gripCentre.clone().sub(new Vector3(...qrot(turn,[0,arc,0])));
  if(table){
    // During approach and release the glass is supported by the table.
    // When several sips are requested the same hand returns it each time.
    if(start){
      for(const i of [upper,elbow,hand])pose.q[i]=qslerp(start[i],pose.q[i],smooth(phase/.248));
      for(const [i] of grip.rotations)pose.q[i]=qslerp(start[i],pose.q[i],reach);
    }
    if(lift===0)position.set(table.x,table.y+(vessel.saucer?.003/scale:0),table.z);
  }
  return {position,gripCentre,rotation};
}

// A visual accessory never occupies an interaction slot. A shopping bag,
// work prop or umbrella takes precedence. Use stable character data so a
// person keeps their cup while waiting to cross and after a camera turn.
export function sidewalkCoffee(actor,look,clip,from,fade,room){
  if(!actor?.run || room>=0 || actor.seat || actor.sitting || actor.visit || actor.serviceOwner ||
    actor.escape || actor.preparation || actor.player || actor.suspendCarry || actor.busPassenger ||
    actor.onPhone || actor.contactActor || actor.talkingTo || actor.reaction)return false;
  if(clip!=='idle' && clip!=='walk' || from && fade>0 && from!=='walk' && from!=='idle')return false;
  if(!['walk','wait','rest','cross'].includes(actor.state) || !(look?.height>1.46))return false;
  const seed=Math.imul(Math.round(look.height*1e7)+11987*(look.member||0),0x2c1b3c6d)>>>0;
  return seed%100<11;
}

export function drinkRhythm(actor,look,time,kind){
  const seed=(Math.imul((look.member||0)*1223+Math.round((look.height||1.71)*1e7),0x45d9f3b)>>>0)/4294967296;
  const serving=actor.serviceOwner || actor.spot && !actor.sitting || actor.talkingTo ||
    actor.visit?.phase && !['drinking','eating'].includes(actor.visit.phase);
  // A takeaway returns to walking just after the last seated sip.
  // Keep the next lift on that rhythm even after a camera turn.
  const cycle=serving || actor.patioStop || kind.startsWith('plate-') || kind.endsWith('@0')?{}:
    actor.lastPatioSip==null?sipCycle(time,seed):sipCycle(actor.age-actor.lastPatioSip,seed,2.75);
  // The grip stays at pickup height until the guest starts to turn
  // away. Lower it into the walking pose over that first step.
  const job=actor.serviceOwner||actor.visit,raised=job?.liftedCup;
  let carryHeight=actor.serviceOwner?.table?.h||0;
  if(job?.pickupSpot)carryHeight=job.pickupSpot.carryHeight??job.pickupSpot.y;
  else if(raised)carryHeight=raised.height*(1-smooth((job.view.lastServiceTime-raised.at)/1.08));
  return {time,seed,...cycle,cupRight:actor.visit?.cupRight,carryHeight};
}

// Track only the cups assigned to passersby, separate from purchased
// items and table service. Keep the last two rendered palm positions so
// a release mid-sip inherits the arm's motion as well as the walk.
export function streetCups(onDrop){
  const held=new WeakMap(),released=new WeakMap(),orders=new WeakMap();
  return {
    // A purchased drink stays on its owner. Remember only a recent
    // lowered grip, separately from the loose cups that can be dropped.
    followOrder(actor,tick,lift){
      if(lift>=.025)return;
      let order=orders.get(actor);
      if(!order){order={};orders.set(actor,order);}
      order.tick=tick;order.carry=actor.carry;
    },
    ready(actor,tick){
      if(actor.carry){
        const order=orders.get(actor);
        return order?.tick===tick-1 && order.carry===actor.carry;
      }
      const cup=held.get(actor);
      return cup?.tick===tick-1 && cup.lift<.025;
    },
    available(actor,tick){
      if(!actor)return false;
      const cup=held.get(actor);
      if(cup===null)return false;
      if(!cup)return true;
      if(!actor.reaction && !actor.trafficDodge?.urgent &&
        !['flee','cower','down','fight'].includes(actor.state))return true;
      held.set(actor,null);
      // Never drop from a stale hand position after a camera cut.
      if(cup.tick===tick-1 && onDrop){
        if(cup.arm)released.set(actor,cup);
        const cs=Math.cos(actor.heading),sn=Math.sin(actor.heading);
        const r=actor.reaction;
        onDrop({grip:cup.grip,rotation:cup.rotation,vy:cup.vy,
          vx:cup.vx+.78*cs+.32*sn+.21*(r?.vx||0),
          vz:cup.vz-.78*sn+.32*cs+.21*(r?.vz||0)});
      }
      return false;
    },
    // Open the fingers as the paper slips out, then unwind the elbow
    // and shoulder into the new stride. Keep the hips free to turn.
    recovering(actor,time){
      const cup=released.get(actor);
      if(!cup)return null;
      const age=time-cup.time;
      if(age>=.26){released.delete(actor);return null;}
      return pose=>{
        for(const {id,span,rotation} of cup.arm){
          if(age>=span)continue;
          const t=Math.max(0,age/span);
          pose.q[id]=qslerp(rotation,pose.q[id],t*t*(3-2*t));
        }
      };
    },
    follow(actor,tick,time,grip,rotation,rig,pose,lift=0){
      let cup=held.get(actor);
      if(!cup){
        cup={grip:new Vector3(),rotation:new Quaternion()};
        held.set(actor,cup);
      }
      if(rig && pose){
        if(cup.rig!==rig){
          cup.rig=rig;cup.arm=[];
          for(const [name,id] of rig.index){
            if(!/^(?:clavicle|upperarm|lowerarm|hand|(?:thumb|index|middle|ring|pinky)_0[123])_l$/.test(name))continue;
            const span=name.includes('_0')?.086:name==='hand_l'?.155:.26;
            cup.arm.push({id,span,rotation:[]});
          }
        }
        for(const {id,rotation} of cup.arm)for(let i=0;i<4;i++)rotation[i]=pose.q[id][i];
      }
      const dt=time-cup.time;
      const rate=cup.tick===tick-1 && dt>.002?1/dt:0;
      const limit=v=>Math.max(-2.6,Math.min(2.6,v));
      cup.vx=limit((grip.x-cup.grip.x)*rate);
      cup.vy=limit((grip.y-cup.grip.y)*rate);
      cup.vz=limit((grip.z-cup.grip.z)*rate);
      cup.grip.copy(grip);
      cup.rotation.copy(rotation);
      cup.time=time;cup.tick=tick;cup.lift=lift;
    }
  };
}

// Begin with the same grip and vessel transform as a walking server.
// The glass settles upright on the measured surface before the fingers
// loosen. From that instant the hand can retreat independently.
export function fitGlassDelivery(rig,pose,vessel,task,matrix,rhythm,partner=false){
  const {x,y,z,heading,duration}=task.glass;
  let p=task.glass.collect?task.time/duration:1-task.time/duration;
  if(task.glass.exchange){
    // Meet above the case. Keep the cone still for a beat as the
    // receiving fingers close and the other hand opens around it.
    p=partner?1-(1-glassContact)*smooth(p):glassContact*smooth(p/.84);
  }
  const scale=new Vector3().setFromMatrixScale(matrix).x;
  const end=new Vector3(x,y,z).applyMatrix4(matrix.clone().invert());
  const arc=vessel.height*vessel.grip/scale;
  end.y+=arc;
  const extend=smooth(p/.589),down=smooth((p-.135)/.41);
  const rest=smooth((p-.503)/(glassContact-.503)),back=smooth((p-.621)/.262);
  const release=smooth((p-.661)/.265);
  const drop=task.glass.exchange?smooth((p-.752)/.242):smooth((p-.789)/.205);
  const side=rhythm.cupRight?'r':'l',sign=side==='l'?1:-1;
  const hand=rig.index.get('hand_'+side),h=(end.y-arc)*scale;
  const chain=limbFit(rig,pose),neutral=chain.frame(hand);
  const idle=pose.q.slice();
  const initial=fitDrink(rig,pose,vessel,{...rhythm,scale,lift:0,tilt:0,carryHeight:h-(vessel.clearance||0)});
  const palm=chain.frame(hand);
  const offset=qrot(qinv(palm.q),initial.gripCentre.clone().sub(palm.p).toArray());
  const reach=Math.hypot(end.x,end.z)*scale;
  const low=smooth((rig.height-end.y-.62)/.51);
  // At a high counter, shorter staff need shoulder elevation instead
  // of a deep bow that would put the upper sleeve below the bar.
  const high=smooth((h-.78)/.23);
  const shelf=smooth((h-1.042)/.103);
  const short=smooth((1.738+.073*shelf-rig.height*scale)/(.218+.095*shelf));
  const press=(1-release)*smooth(p/.54);
  const passing=task.glass.exchange;
  const lowReach=passing?smooth((1.562-rig.height*scale)/.207):0;
  if(passing)tiptoe(rig,pose,chain,press*Math.max(lowReach,short*smooth((reach-.657)/.125)));
  const lean=passing?
    (.09+.103*smooth((reach-.652)/.14)-.171*lowReach)*press:
    (.231+.42*smooth((reach-.414)/.45)+.315*low-.204*high-.108*shelf*short)*press;
  rotate(rig,pose,chain,'spine_01',X,.69*lean);
  rotate(rig,pose,chain,'spine_02',X,.31*lean);
  const yaw=passing?.287-.311*lowReach:.4;
  rotate(rig,pose,chain,'spine_02',Y,(.74*Math.atan2(end.x,end.z)-sign*yaw)*press);
  const rise=passing?.54+.37*lowReach:(.724+.61*shelf)*high;
  rotate(rig,pose,chain,'clavicle_'+side,Z,sign*rise*short*press);
  rotate(rig,pose,chain,'clavicle_'+side,Y,-sign*(passing?.54-.166*lowReach:.654)*press);
  rotate(rig,pose,chain,'neck_01',X,.171*extend*(1-release)-.37*lean);
  const goal=initial.gripCentre.clone().lerp(end,extend);
  const start=initial.gripCentre.y;
  goal.y=start+(end.y-start)*down+(passing?.019:.094)*Math.sin(Math.PI*down)/scale;
  goal.y=Math.max(goal.y,start+smooth(p/.18)*(end.y+.074*(1-down)/scale-start));
  // Lift the heel of the hand on small cups.
  const roll=(passing?.268:(.546+.215*shelf)*smooth((.066+.011*shelf-arc*scale)/.039))*extend;
  const hold=qmul(qaxis(Z,sign*roll),qmul(qaxis(Y,sign*.532*press),palm.q));
  const wrist=qslerp(hold,neutral.q,smooth((p-.732)/.241));
  // Draw the arm back across the top before letting the wrist drop.
  // A direct blend to idle swings through the counter on the way down.
  const pivot=goal.clone().sub(new Vector3(...qrot(hold,offset)));
  const y0=pivot.y;
  pivot.lerp(neutral.p,back);
  pivot.x+=sign*.082*Math.sin(Math.PI*back);
  // Approach the cone from below the clerk's fingers. Only the
  // upper hand arcs up and over it during the exchange.
  const lower=task.glass.exchange && partner!==Boolean(task.glass.collect);
  pivot.y=y0+(neutral.p.y-y0)*drop+(lower?.017:.136)*Math.sin(Math.PI*back);
  const upper=rig.index.get('upperarm_'+side),elbow=rig.index.get('lowerarm_'+side);
  const out=smooth((pivot.z*scale-.177)/.359);
  const fold=smooth((p-.664)/.141);
  const bend=new Vector3(sign*(.21+.21*(rhythm.seed??.5)),-1,-.28).lerp(
    new Vector3(sign*(.56+.39*out),-.753+out*(.57+.47*high)+.49*fold+1.21*lowReach,-.32-.92*fold),
    smooth(p/.237));
  chain.solve(upper,elbow,hand,pivot,wrist,bend);
  chain.pronate(elbow,hand);
  const now=chain.frame(hand);
  const contact=now.p.add(new Vector3(...qrot(now.q,offset)));
  const gripCentre=contact.clone().lerp(goal,rest);
  gripCentre.y=Math.max(gripCentre.y,end.y);
  if(p>.587){
    for(const i of [upper,elbow,hand])pose.q[i]=qslerp(pose.q[i],idle[i],smooth((p-.85)/.15));
    const open=smooth((p-.587)/.146);
    const handGrip=vesselGrip(rig,vessel,side,scale);
    for(const [i] of handGrip.rotations)
      pose.q[i]=qslerp(pose.q[i],idle[i],open);
  }
  const angle=heading-Math.atan2(matrix.elements[8],matrix.elements[10]);
  const rotation=initial.rotation.slerp(new Quaternion().setFromAxisAngle(new Vector3(0,1,0),angle),extend);
  const position=gripCentre.clone().sub(new Vector3(0,arc,0).applyQuaternion(rotation));
  return {position,gripCentre,rotation,contact};
}
// Regulars take their time. A guest on a timed visit follows the
// duration of that sip, so a portion changes only after the glass lands.
export function tableSip(mark,time,task){
  if(mark.takeaway)task=mark;
  if(mark.timed && !task?.sip)return null;
  const phase=task?.sip?1-task.time/task.sip:Math.min(1,sipElapsed(mark,time)/mark.duration);
  const fromHand=!!task?.fromHand && phase<.515;
  const toHand=!!task?.toHand && phase>=.515;
  if((phase<=0 && !fromHand) || phase>=1)return null;
  const rise=fromHand?(phase-.053)/.432:(phase-.182)/.303;
  const lower=toHand?(.947-phase)/.388:(cupDown-phase)/.267;
  const lift=smooth(Math.min(rise,lower));
  return {phase,lift,fromHand,toHand,tilt:smooth((lift-.86)/.14),swallow:smooth((phase-.467)/.072)*(1-smooth((phase-.54)/.068))};
}

// The crowd's rig origin is on the cushion. Convert the measured glass
// from floor coordinates using the full instance transform, including scale.
export function fitTableSip(rig,pose,vessel,mark,matrix,rhythm,sip){
  const local=new Vector3(mark.x,mark.y,mark.z).applyMatrix4(matrix.clone().invert());
  const angle=mark.heading-Math.atan2(matrix.elements[8],matrix.elements[10]);
  const scale=new Vector3().setFromMatrixScale(matrix).x;
  // Both paths agree on the lip contact. Join them there so the first
  // sip flows from a carried cup to its permanent place on this table.
  const table=sip.fromHand||sip.toHand?null:{x:local.x,y:local.y,z:local.z,phase:sip.phase,angle};
  const result=fitDrink(rig,pose,vessel,{...rhythm,...sip,table,scale,seated:true,cupRight:local.x<0});
  const arc=vessel.height*vessel.grip/scale;
  result.gripCentre.copy(result.position).add(new Vector3(0,arc,0).applyQuaternion(result.rotation));
  return result;
}
