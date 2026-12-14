// A wound is worn where it is. On their feet somebody holds a hit arm against them
// or folds over a round in the belly; on the ground they draw the knee up and take
// hold of it, and haul themselves along between spells of that. Poses arrive here
// already fitted for the walk or the fall (people-figures.js), in the actor's frame
// (+X left, +Y up, +Z forward), and this bends them round the wound.
import {Vector3} from './vendor/three.module.min.js';
import {qaxis,qinv,qmul,qrot,qslerp} from './body.js';
import {limbFit} from './limb-fit.js';

const X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const LEGS=new Set(['thigh','knee','shin','foot']);

function tools(rig,pose){
  const {index,bones,world}=rig;
  // Turn a bone about one of its own body's axes, whichever way the body is lying.
  const turn=(name,axis,angle)=>{
    if(!angle)return;
    const i=index.get(name),q=world[bones[i].parent].q;
    pose.q[i]=qmul(qmul(qmul(qinv(q),qaxis(axis,angle)),q),pose.q[i]);
  };
  const ids=(side,names)=>names.map(name=>index.get(name+(side>0?'_l':'_r')));
  // Bring a wrist or an ankle to a point, by `weight` of the way from where it was.
  const reach=(fit,[upper,lower,end],goal,pole,weight,straight=true)=>{
    if(weight<=0)return;
    const before=[upper,lower,end].map(i=>pose.q[i]);
    fit.solve(upper,lower,end,goal,fit.frame(end).q,pole.clone());
    // Let the hand lie along the forearm on what it holds.
    if(straight)pose.q[end]=bones[end].q.slice();
    if(weight<1)[upper,lower,end].forEach((i,k)=>{pose.q[i]=qslerp(before[k],pose.q[i],weight);});
  };
  return {turn,ids,reach,at:(fit,name)=>fit.frame(index.get(name)).p};
}

// Pain comes in waves and wears somebody out: strong and quick at first, slower as the shock sets in.
function throb(time,age,seed=0){
  const strength=.4+.6*Math.exp(-age/24);
  return {strength,rock:strength*(Math.sin(time*3.3+seed)+.5*Math.sin(time*5.1+1.7*seed)),
    clench:strength*(.5+.5*Math.sin(time*2.1+2.3+seed))};
}

/**
 * Bend a fitted pose round a wound. `wound` is what street-wounds.js made of the hit, with `age` the seconds since;
 * `time` runs on for the writhing; `reaction` is the fall, when there is one, and `pull` (0 to 1) how far through a
 * heave along the ground somebody is. Returns the pose.
 */
export function fitWound(rig,pose,wound,{time=0,reaction=null,pull=0,seed=0}={}){
  if(!wound || wound.region==='head')return pose;
  const lying=reaction?.fall;
  if(lying){
    // Not while they are still going down, and not once they are pushing themselves up.
    const settled=ease(.2,1,reaction.down||0)*(1-ease(0,.45,reaction.recover||0));
    return settled>0 ? onGround(rig,pose,wound,reaction,settled,time,pull,seed) : pose;
  }
  // The blow comes first. The hand goes to it as they find their feet.
  return onFeet(rig,pose,wound,ease(.3,.85,wound.age??1),time,seed);
}

/**
 * Running from shots: bent low with the head down between the shoulders, and for one in three an arm thrown up over
 * the head. `amount` is 1 while the shots are still coming and falls away after the last of them.
 */
export function fitDucking(rig,pose,amount,seed=0){
  if(!(amount>0))return pose;
  const {turn,ids,reach,at}=tools(rig,pose), s=rig.scale||1;
  turn('spine_01',X,.2*amount);turn('spine_02',X,.14*amount);turn('neck_01',X,.2*amount);turn('Head',X,.12*amount);
  turn('clavicle_l',Z,.16*amount);turn('clavicle_r',Z,-.16*amount);
  if(seed%3===0){
    const which=seed%2?1:-1, fit=limbFit(rig,pose);
    const over=at(fit,'Head').add(new Vector3(which*.07*s,.13*s,-.03*s));
    reach(fit,ids(which,['upperarm','lowerarm','hand']),over,new Vector3(which,.35,.2),amount);
  }
  return pose;
}

function onFeet(rig,pose,wound,weight,time,seed){
  if(weight<=0)return pose;
  const {turn,ids,reach,at}=tools(rig,pose), s=rig.scale||1, {region,side}=wound;
  const ache=throb(time,wound.age||0,seed), w=weight;
  const left=new Vector3(1,0,0),up=new Vector3(0,1,0),ahead=new Vector3(0,0,1);
  const elbowDown=which=>left.clone().multiplyScalar(which*.9).addScaledVector(up,-1).addScaledVector(ahead,-.35);
  if(region==='arm' || region==='hand'){
    // Hunched over it, the shoulder on that side drawn up, the arm held in against the body and the other hand on it.
    turn('spine_01',X,.13*w);turn('spine_03',X,.08*w);turn('spine_02',Z,side*.09*w);
    turn('neck_01',X,.1*w);turn('neck_01',Z,side*.12*w);turn('clavicle_'+(side>0?'l':'r'),Z,side*.13*w);
    let fit=limbFit(rig,pose);
    const arm=ids(side,['upperarm','lowerarm','hand']), other=ids(-side,['upperarm','lowerarm','hand']);
    const hold=at(fit,'spine_02').addScaledVector(ahead,.18*s).addScaledVector(left,-side*.03*s).addScaledVector(up,(-.07+.008*ache.rock)*s);
    reach(fit,arm,hold,elbowDown(side),w);
    fit=limbFit(rig,pose);
    const from=fit.frame(arm[region==='hand'?1:0]).p, to=fit.frame(arm[region==='hand'?2:1]).p;
    const grip=from.lerp(to,region==='hand'?.8:.55).addScaledVector(ahead,.035*s).addScaledVector(left,side*.02*s);
    reach(fit,other,grip,elbowDown(-side),w);
    return pose;
  }
  if(region==='gut' || region==='chest'){
    const deep=region==='gut';
    // Folded over it and sagging at the knees, both hands pressed to the belly or one flat on the chest.
    turn('spine_01',X,(deep?.3:.15)*w);turn('spine_02',X,(deep?.2:.1)*w);turn('spine_03',X,(deep?.1:.09)*w);
    turn('neck_01',X,(deep?.16:.12)*w);turn('Head',X,.06*ache.clench*w);
    const hip=rig.index.get('pelvis'),root=rig.world[rig.bones[hip].parent].q;
    const drop=qrot(qinv(root),[0,-(deep?.045:.02)*s*w,0]);
    for(let k=0;k<3;k++)pose.pelvis[k]+=drop[k];
    const fit=limbFit(rig,pose);
    const press=deep ? at(fit,'pelvis').addScaledVector(up,.16*s).addScaledVector(ahead,.14*s)
      : at(fit,'spine_03').addScaledVector(up,.03*s).addScaledVector(ahead,.17*s);
    const hands=deep?[1,-1]:[side||-1];
    for(const which of hands){
      reach(fit,ids(which,['upperarm','lowerarm','hand']),press.clone().addScaledVector(left,which*(deep?.045:-.02)*s),elbowDown(which),w);
    }
    return pose;
  }
  if(region==='thigh'){
    // A hand clamped on it as they hobble, leaning down that side to reach.
    turn('spine_01',X,.14*w);turn('spine_02',Z,side*.17*w);turn('neck_01',Z,-side*.1*w);
    const fit=limbFit(rig,pose), leg=ids(side,['thigh','calf']);
    const grip=fit.frame(leg[0]).p.lerp(fit.frame(leg[1]).p,.2).addScaledVector(ahead,.085*s).addScaledVector(left,side*.04*s);
    reach(fit,ids(side,['upperarm','lowerarm','hand']),grip,elbowDown(side).addScaledVector(ahead,-.4),w);
  }
  return pose;
}

function onGround(rig,pose,wound,r,weight,time,pull,seed){
  const {turn,ids,reach,at}=tools(rig,pose), s=rig.scale||1, {region,side}=wound, w=weight;
  const ache=throb(time,wound.age||0,seed);
  // On their back somebody can curl up round it. Face down they are half turned to it, one knee out to the side.
  const prone=r.forward>.1, leg=LEGS.has(region), hold=1-.85*pull, favour=side||(seed%2?1:-1);
  const curl={knee:.3,shin:.32,foot:.34,thigh:.22,gut:.24,chest:.06,arm:.1,hand:.1}[region]*w*hold;
  if(prone){
    turn('spine_01',Z,-favour*.16*w*hold);turn('spine_02',Z,-favour*.14*w*hold);
    turn('neck_01',Y,favour*.5*w*hold);turn('Head',Y,(favour*.35+.15*ache.rock)*w);
  }else{
    turn('pelvis',Y,((leg?side*.12:0)+.07*ache.rock*hold)*w);
    turn('spine_01',X,curl);turn('spine_02',X,curl*.9);turn('spine_03',X,curl*.75);
    turn('neck_01',X,.2*w*hold);turn('Head',Y,.2*ache.rock*w);
  }
  let fit=limbFit(rig,pose);
  // The body's own directions as it lies: feet to head, right to left, and the way the chest faces.
  const along=at(fit,'neck_01').sub(at(fit,'pelvis')).normalize();
  const left=at(fit,'thigh_l').sub(at(fit,'thigh_r')).normalize();
  const face=left.clone().cross(along).normalize(), up=new Vector3(0,1,0);
  const floor=-(r.clearance||0);
  const flat=v=>{v.y=0;return v.normalize();};
  // Draw a leg up. On the back the knee comes to the chest: the ankle goes `tuck` of the leg's length towards the
  // head and `lift` clear of the body. Face down it goes out to the side along the ground instead.
  const drawUp=(which,tuck,lift,amount)=>{
    const [thigh,calf,foot]=ids(which,['thigh','calf','foot']);
    const hip=fit.frame(thigh).p, knee=fit.frame(calf).p, length=hip.distanceTo(knee)+knee.distanceTo(fit.frame(foot).p);
    const out=flat(left.clone().multiplyScalar(which)), head=flat(along.clone());
    const goal=prone ? hip.clone().addScaledVector(out,(.2+lift)*length).addScaledVector(head,(tuck-.3)*length)
      : hip.clone().addScaledVector(along,tuck*length).addScaledVector(face,lift*length).addScaledVector(left,which*.05*s);
    goal.y=prone ? floor+.09*s : Math.max(goal.y,floor+.085*s);
    const pole=prone ? out.addScaledVector(head,.8).addScaledVector(up,.12) : face.clone().addScaledVector(along,.7).addScaledVector(left,which*.15);
    reach(fit,[thigh,calf,foot],goal,pole,amount,false);
    fit=limbFit(rig,pose);
  };
  // What the hands go to.
  let target=null;
  if(leg){
    const [tuck,lift]={knee:[.04,.25],shin:[.08,.28],foot:[.15,.22],thigh:[-.06,.3]}[region];
    drawUp(side,tuck+.03*ache.clench,lift,w*(prone?1-pull:1));
    const [thigh,calf,foot]=ids(side,['thigh','calf','foot']).map(i=>fit.frame(i).p);
    target=region==='knee'?calf:region==='thigh'?thigh.lerp(calf,.55):calf.lerp(foot,region==='foot'?.85:.45);
  }else if(region==='gut'){
    // Knees up round a belly wound: both on the back, the one they are turned to face down.
    for(const which of prone?[favour]:[1,-1])drawUp(which,prone?.1:-.45,prone?.2:.02,w*hold);
    target=at(fit,'pelvis').lerp(at(fit,'spine_02'),.45).addScaledVector(face,.11*s);
  }else if(region==='chest'){
    target=at(fit,'spine_03').addScaledVector(face,.12*s);
  }else{
    // An arm: folded on the chest with the other hand round it.
    const arm=ids(side,['upperarm','lowerarm','hand']);
    const fold=at(fit,'spine_02').addScaledVector(face,.14*s).addScaledVector(left,-side*.02*s);
    fold.y=Math.max(fold.y,floor+.05*s);
    reach(fit,arm,fold,left.clone().multiplyScalar(side).addScaledVector(face,-.6),w);
    fit=limbFit(rig,pose);
    target=fit.frame(arm[region==='hand'?1:0]).p.lerp(fit.frame(arm[region==='hand'?2:1]).p,.6);
  }
  target.y=Math.max(target.y,floor+.05*s);
  // Face down only the hand on that side can get to it. The other stays under them.
  const hands=region==='arm'||region==='hand'?[-side]:region==='chest'||prone?[favour]:[1,-1];
  for(const which of hands){
    const elbow=prone ? flat(left.clone().multiplyScalar(which)).addScaledVector(up,.7)
      : left.clone().multiplyScalar(which).addScaledVector(face,-.55).addScaledVector(along,.25);
    const lead=which===favour;
    // Between spells of holding it, one arm goes to the ground to haul with.
    const grip=target.clone().addScaledVector(left,which*.045*s).addScaledVector(face,(lead||prone?0:.03)*s);
    grip.y=Math.max(grip.y,floor+.05*s);
    reach(fit,ids(which,['upperarm','lowerarm','hand']),grip,elbow,w*(lead||!leg?hold:1-pull));
  }
  if(pull>0){
    fit=limbFit(rig,pose);
    // The heave: an arm planted beyond the head to drag by, and the good leg shoving.
    const good=leg?-side:-favour, shoulder=at(fit,'upperarm_'+(good>0?'l':'r'));
    const plant=shoulder.clone().addScaledVector(flat(along.clone()),(.36-.22*pull)*s).addScaledVector(flat(left.clone()),good*.2*s);
    plant.y=floor+.04*s;
    reach(fit,ids(good,['upperarm','lowerarm','hand']),plant,flat(left.clone()).multiplyScalar(good).addScaledVector(up,.6),w*ease(0,.5,pull));
    if(region!=='gut'){fit=limbFit(rig,pose);drawUp(good,prone?-.05-.25*pull:-.5-.35*pull,prone?.12*(1-pull):.02,w*ease(0,.4,pull));}
  }
  return pose;
}
