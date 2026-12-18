// Distances are metres from the workpiece, +X to the worker's left and +Z
// away from their apron. Tool origins are inside the hand at the grip.
import { Vector3, Quaternion, Euler, Matrix4 } from './vendor/three.module.min.js';
import { qmul,qaxis,qinv,qrot,qslerp } from './body.js';
import { fingerPose,pinchOffset,fingertipOffset } from './hand-poses.js';
import {lidContact} from './drink-profile.js';
import { portionKey } from './food-catalog.js';
import { limbFit,tiptoe } from './limb-fit.js';

const clamp=n=>Math.max(0,Math.min(1,n));
const smooth=n=>clamp(n)**2*(3-2*clamp(n));
const hand=(x,y,z,grip='wrap',tool=null,tilt=0,pitch=0)=>({x,y,z,grip,tool,tilt,pitch});
const rest=side=>hand(side*.16,.13,-.18,'support');
const pair=(l,r)=>({l,r});
const holder=(y=.075,tool=null)=>hand(.088,y,-.012,'wrap',tool);
const onBoard=()=>hand(.078,.048,.008,'pinch');
const rim=y=>hand(.123,y,-.006,'support');
const spare=()=>rest(1);
const scoop=(a,h,tool='prepLadle')=>pair(rim(h+.01),hand(-.04+.07*a.wave,h+.13+.105*a.lift,-.045+.055*a.wave,'wrap',tool,-.32*a.wave));
const swipe=(a,tool,rise=.04)=>pair(onBoard(),hand(-.045,.055+rise*a.lift,-.115+.084*a.wave,'wrap',tool,0,.18*a.wave));
const turn=(a,press=false)=>pair(spare(),hand(-.053,.048+(press?.03:.082)*a.lift,-.13+.075*a.wave,'wrap','prepTurner',press?0:1.3*a.lift));
const pinch=(a,h=.05)=>pair(onBoard(),hand(-.07+.052*a.wave,h+.07*a.lift,.018*a.wave,'pinch'));
const circle=(a,h,r=.045,tool='prepSpoon')=>pair(rim(h),hand(r*a.wave,h+.122,r*a.cos,'wrap',tool,-.16*a.wave,.16*a.cos));
const push=(a,tool,ht=.06)=>pair(rim(ht),hand(-.028,ht+.135+.07*a.lift,-.013,'wrap',tool));
const carry=(a,width=.14)=>pair(...[1,-1].map(side=>hand(side*width,.041+.062*a.arch,-.08+.14*a.p,'support')));
const mouthHeight=cup=>/wine|champagne/.test(cup)?.16:/beer|stout|soda|mojito|iced/.test(cup)?.15:
  /martini|cocktail|margarita/.test(cup)?.13:cup==='prepJigger'?.05:.09;
// Lip offsets from the grip. Align the lip over the receiving vessel as the
// wrist turns, lowering it near the surface for the final stroke of latte art.
const lips={prepPitcher:[.094,.059,0],prepJug:[.093,.082,0],prepBottle:[0,.180,0],prepWineBottle:[0,.180,0],prepTin:[.040,.081,0],prepMixGlass:[.047,.080,0],prepJigger:[.025,.049,0]};
function pouringHand(a,tool,x,y,z,art=false){
  const tipped=smooth(Math.min(a.p/.26,(1-a.p)/.22));
  const angle=-(tool.includes('Bottle')?1.82:1.12)*tipped;
  const [lx,ly]=lips[tool];
  const wiggle=art?.008*a.wave*tipped:0;
  return hand(x+wiggle-.09*(1-tipped)-lx*Math.cos(angle)+ly*Math.sin(angle),
    y+(art?.075*(1-a.p):.047)+.018-ly*Math.cos(angle)-lx*Math.sin(angle),z,'wrap',tool,angle);
}
const pour=(a,tool,glass,art=false)=>pair(holder(.074,glass),pouringHand(a,tool,.063,.018+mouthHeight(glass),-.012,art));
const fill=(a,angle=0)=>pair(hand(.025,.075,-.045,'wrap',a.cup,angle),hand(-.012,.31,-.006,'wrap'));
const cap=(a,tool)=>pair(holder(.115,tool),hand(.068,.241+.045*a.p,-.01,'pinch',null,.55*a.wave));

// Each method describes the contact at work, including the other hand.
export const techniques={
  chop:a=>swipe(a,'prepKnife',.09), slice:a=>swipe(a,'prepKnife',.018),
  carve:a=>pair(hand(.10,.07,.01,'wrap','prepFork'),hand(-.035,.12+.13*a.lift,-.11+.055*a.wave,'wrap','prepKnife',0,.7)),
  shuck:a=>pair(onBoard(),hand(-.057,.051,-.08+.035*a.wave,'wrap','prepKnife',.62*a.wave)),
  grate:a=>pair(hand(.075,.108,.025,'wrap','prepGrater'),hand(.028,.12+.054*a.wave,-.012+.06*a.wave,'pinch')),
  shred:a=>pair(hand(.06+.024*a.lift,.14,.025,'wrap','prepFork'),hand(-.06-.055*a.lift,.14,-.015,'wrap','prepFork')),
  turn:a=>turn(a), press:a=>turn(a,true),
  scrape:a=>pair(hand(.075,.06+.025*a.lift,-.12,'wrap','prepTurner'),hand(-.033,.05+.06*a.lift,-.13+.06*a.wave,'wrap','prepTurner')),
  stir:a=>circle(a,a.height), whisk:a=>pair(rim(.073),hand(.032*a.wave,.189,.014*a.cos,'wrap','prepWhisk')),
  toss:a=>pair(hand(0,.105+.055*a.lift,-.19-.035*a.wave,'wrap'),hand(-.052,.19+.05*a.lift,-.08+.06*a.cos,'wrap','prepSpoon')),
  tongs:a=>pair(spare(),hand(-.045+.055*a.wave,a.height+.10+.065*a.lift,-.105+.04*a.wave,'wrap','prepTongs',.4*a.lift,.35)),
  scoop:a=>scoop(a,a.height,'prepScoop'),ladle:a=>scoop(a,a.height),baste:a=>scoop(a,.07,'prepSpoon'),
  lower:a=>pair(spare(),hand(0,.20+.065*(1-a.p),-.18,'wrap')),
  drain:a=>pair(spare(),hand(0,.20+.11*a.arch,-.18-.025*a.arch,'wrap')),
  tray:a=>carry(a), peel:a=>pair(hand(.008,.119,-.20,'wrap','prepPeel'),hand(-.018,.125,-.34,'wrap')),
  stretch:a=>pair(...[1,-1].map(s=>hand(s*(.052+.075*a.lift),.075+.045*a.lift,.02*a.cos,'support'))),
  roll:a=>pair(...[1,-1].map(s=>hand(.065*s,.054+.014*a.lift,-.045+.10*a.p,'support'))),
  fold:a=>pair(hand(.075-.032*a.p,.056+.035*a.arch,.004,'pinch'),hand(-.089+.05*a.p,.049+.045*a.arch,-.055+.055*a.p,'pinch')),
  shape:a=>pair(hand(.052,.079,-.005,'ball'),hand(-.023,.115-.033*a.lift,.016*a.wave,'ball')),
  dredge:a=>pair(rim(.072),hand(-.025+.053*a.wave,.08+.075*a.lift,.023*a.cos,'pinch')),
  spread:a=>swipe(a,'prepSpreader',.008),brush:a=>swipe(a,'prepBrush',.014),
  garnish:a=>pinch(a,.15),place:a=>pinch(a,.06),
  fetch:a=>pair(spare(),hand(-.04,a.height+.07+.065*a.p,.04-.16*a.p,'wrap',a.pack)),
  mash:a=>push(a,'prepPestle'),pound:a=>push(a,'prepMallet',.025),
  pipe:a=>pair(hand(.02,.102,.008,'pinch'),hand(-.014,.20+.018*a.wave,-.026,'wrap','prepBag')),
  drizzle:a=>pair(rim(.04),hand(.06*a.wave,.177,.035*a.cos,'wrap','prepSqueeze',0,2.55)),
  invert:a=>pair(hand(.09,.09+.09*a.arch,0,'support'),hand(-.09,.09+.09*a.arch,0,'support',null,Math.PI*a.p)),
  crack:a=>pair(hand(.02+.055*a.p,.125+.02*a.arch,.01,'pinch'),hand(-.02-.055*a.p,.125+.02*a.arch,.01,'pinch')),
  torch:a=>pair(spare(),hand(-.06+.043*a.wave,.171,-.10,'wrap','prepTorch',0,.74)),
  rest:()=>pair(rest(1),rest(-1)),
  dose:()=>pair(hand(.007,.105,-.093,'wrap','prepFilter'),hand(-.05,.19,-.018,'point')),
  tamp:a=>pair(hand(.018,.055,-.09,'wrap','prepFilter'),hand(.018,.118-.028*a.arch,.007,'wrap','prepTamper')),
  lock:a=>pair(spare(),hand(.045*(1-a.p),.252-.045*(1-a.p),-.098,'wrap','prepFilter',.20*(1-a.p))),
  extract:a=>pair(spare(),hand(-.006,.355,-.045-.13*a.p,'point')),
  steam:a=>pair(hand(.037,.090-.022*a.arch,-.050,'ball'),hand(-.052,.121-.022*a.arch,-.052,'wrap','prepPitcher',-.15)),
  steamFoam:a=>pair(hand(.036,.088-.034*a.arch,-.050,'ball'),hand(-.052,.119-.034*a.arch,-.052,'wrap','prepPitcher',-.21)),
  milkArt:a=>pour(a,'prepPitcher',a.cup,true),milkPour:a=>pour(a,'prepPitcher',a.cup),
  pour:a=>a.drink?pour(a,'prepJug',a.cup):pair(rim(a.height),pouringHand(a,'prepJug',0,a.height+.045,0)), bottlePour:a=>pour(a,'prepBottle',a.cup),winePour:a=>pour(a,'prepWineBottle',a.cup),
  measure:a=>pour(a,'prepBottle','prepJigger'),
  decant:a=>pair(holder(.071,'prepTin'),pouringHand(a,'prepJigger',.088,.154,-.012)),
  strain:a=>pair(hand(.055,.166,-.054,'pinch','prepStrainer'),pouringHand(a,a.cup==='drink-martini'?'prepMixGlass':'prepTin',.055,.177,-.012)),
  stirGlass:a=>pair(holder(.08,a.cup),hand(.064+.018*a.wave,.193,-.012+.018*a.cos,'pinch','prepBarSpoon')),
  shake:a=>pair(hand(.091+.065*a.wave,.294+.054*a.wave,-.145,'wrap'),hand(-.021+.065*a.wave,.24+.054*a.wave,-.145,'wrap','prepShaker',-.98)),
  barStir:a=>pair(holder(.083,'prepMixGlass'),hand(.056+.021*a.wave,.229,.021*a.cos,'pinch','prepBarSpoon')),
  muddle:a=>pair(holder(.082,a.cup),hand(.079,.235+.042*a.lift,0,'wrap','prepMuddler')),
  twist:a=>pair(hand(.034,.172,0,'pinch'),hand(-.025,.17,.022*a.wave,'pinch','prepPeelZest',.55*a.wave)),
  rim:a=>pair(hand(.016,.113,-.03,'wrap',a.cup,2.85),hand(-.058,.079,0,'pinch')),
  tap:a=>fill(a,-Math.PI/4*(1-a.p)),topOff:a=>fill(a),settle:()=>pair(rest(1),rest(-1)),
  dispense:a=>fill(a), open:a=>cap(a,a.pack||'prepBottle'),uncork:a=>cap(a,'prepWineBottle'),
  steep:a=>pair(rim(.08),hand(.017,.18+.022*a.wave,0,'pinch')),
  seal:a=>a.press?pair(
    hand(.025,.056,-.011-.089*(1-a.arch),'wrap',a.cup),
    hand(-.086,.31,-.099+.032*smooth(a.p*3),'point')):pair(holder(.066,a.cup),hand(.073,.149-.025*a.arch,-.01,'support')),
  blend:a=>pair(hand(0,a.blender?.427:.236,0,'support'),hand(-.035,.071,-.105,'point')),
  juice:a=>pair(hand(.072,.14,-.02,'support'),hand(0,.248-.065*a.arch,a.chute?0:.005,'wrap','prepPusher')),
  crank:a=>pair(rim(.10),hand(-.084,.15+.046*a.cos,-.032+.046*a.wave,'wrap'))
};
const wareHeight={pot:.15,bowl:.085,ladle:.08,wok:.085,tray:.035,pan:.073,cup:.13,board:.023,basket:.12};
// Follow the rim through the transfer. Author the path at the bowl of
// the dipper, then move the working wrist back along its tilted handle.
function iceHands(work,local,gap=.471,height=1.72,yaw){
  const {elapsed=0,duration=work.duration}=work.scoopTime||{};
  const phase=clamp((elapsed+local*work.duration)/duration);
  const cone=work.frozen==='cone';
  const count=['sundae','ice-cream-cup'].includes(work.frozen)?2:1;
  const turn=Math.min(count-1,Math.floor(phase*count)),p=phase*count-turn;
  const dip=smooth((p-.061)/.162)-smooth((p-.328)/.212);
  const move=smooth((p-.337)/.285)-smooth((p-.773)/.197);
  const press=smooth((p-.57)/.105)-smooth((p-.718)/.117);
  const roll=smooth((p-.161)/.229)-smooth((p-.789)/.211);
  const pull=smooth((p-.353)/.186)-smooth((p-.763)/.209);
  const pitch=-.16-.33*dip+.094*press,tilt=.21-.52*roll+1.482*move;
  const tuck=clamp((1.79-height)*3.36);
  const x=.119-(.064+.027*tuck)*move,h=.113+(.007-.055*tuck)*move;
  const z=-.116-Math.max(0,gap-.436+.113*tuck)*pull;
  const rim=cone?.073:.052;
  const deposit=turn?.021:count===2?-.016:0;
  // Locate the actual pan in the worker's frame. A doorway on a
  // diagonal block can shear the counter relative to the shoulders.
  const centre=new Vector3(-.097,0,.034);
  if(work.pans && yaw){
    const [a,b]=work.pans;
    // Start crossing to the other pan on the return swing. A change
    // of flavour must not teleport the hand between consecutive frames.
    const t=work.frozen==='ice-cream-cup'?smooth((phase-.436)/.139):0;
    centre.set(a.x-work.x+t*(b.x-a.x),0,a.z-work.z+t*(b.z-a.z)).applyQuaternion(yaw.clone().invert());
  }
  const dx=centre.x+(x+deposit-centre.x)*move;
  const dy=.107-dip*.093+(h+rim-.064)*move-.042*press;
  const dz=centre.z+(.056-.101*roll)*dip+(z-centre.z)*move;
  const handle=new Vector3(0,.124,0).applyEuler(new Euler(pitch,0,tilt));
  const hands=pair(hand(x,h,z,'wrap',cone?'prepWaffle':'prepIceCup'),
    hand(dx+handle.x,dy+handle.y,dz+handle.z,'wrap','prepDipper',tilt,pitch));
  return {hands,rim,turn,p,deposit,phase,berry:turn && work.frozen==='ice-cream-cup'};
}

function transferScoop(ice,props){
  const [vessel,dipper]=props;
  const {p,turn,deposit,rim}=ice;
  const target=x=>new Vector3(x,rim,0).applyQuaternion(vessel.rotation).add(vessel.point);
  if(turn)props.push({tool:'prepVanilla',point:target(-.016),rotation:vessel.rotation});
  if(p<.28)return;
  // These positions come from the solved palms, so a shorter worker
  // cannot leave the scoop hanging in space above a moving cup.
  const point=new Vector3(0,-.127,0).applyQuaternion(dipper.rotation).add(dipper.point);
  const receive=smooth((p-.647)/.079);
  point.lerp(target(deposit),receive);
  const s=.47+.53*smooth((p-.28)/.086);
  const size=new Vector3(s,s*(1-.18*Math.sin(receive*Math.PI)),s);
  props.push({tool:ice.berry?'prepBerry':'prepVanilla',point,rotation:vessel.rotation,size});
}

// The left hand braces the wall. The right brings the cover above
// the straw first, then slides down its axis and presses the near rim.
function lidHands(work,p,yaw){
  const {radius,height,run,id}=work.lid;
  const across=smooth((p-.073)/.328),press=smooth((p-.406)/(lidContact-.406));
  const lift=.078*(1-press);
  const slide=new Vector3(run*lift,0,0);
  slide.applyAxisAngle(new Vector3(0,1,0),work.heading||0);
  if(yaw)slide.applyQuaternion(yaw.clone().invert());
  const away=smooth((p-.714)/.235),release=1-across+away;
  const x=slide.x-.184*release,z=slide.z-.233*release;
  const y=height+lift+.049*Math.sin(across*Math.PI)-.096*(1-across)+.081*Math.sin(away*Math.PI);
  const brace=hand(radius+.006+.10*release,height*.57+.04*release,-.004-.154*release,'pinch');
  const edge=hand(x-radius+.005,y+.002,z,'pinch',p<lidContact?'prepLid-'+id:null);
  return pair(brace,edge);
}

export function prepHands(work,yaw){
  const p=clamp(1-work.task.time/work.duration),angle=2*Math.PI*(work.duration-work.task.time)*({whisk:4,shake:3,slice:1.55,chop:2.7}[work.action]||1.3);
  if(work.dressing){
    const {tool,progress:t}=work.dressing;
    const motion=Math.cos(t*Math.PI*5),lift=1-smooth(Math.min(t,1-t)*6);
    return pair(rim(.024),hand(.062*motion,.254+.053*lift,.104*(t-.5),'wrap',tool,.016*motion,.084));
  }
  if(work.lid)return lidHands(work,p,yaw);
  if(work.frozen)return iceHands(work,p).hands;
  const arch=Math.sin(Math.PI*p);
  return techniques[work.action]({p,arch,wave:Math.sin(angle),cos:Math.cos(angle),lift:(1-Math.cos(angle))*.5,
    height:wareHeight[work.ware]??.025,press:work.station==='teaSealer',chute:work.chute,drink:work.drink,blender:work.station==='blenders',cup:work.cup,pack:work.pack});
}

// Fit the grip centre, not the wrist joint, to each target. Return actual
// contact points after reach limiting so a utensil always follows its hand.
export function fitPrepHands(rig,pose,work,matrix){
  const chain=limbFit(rig,pose),{frame,solve,pronate}=chain,inverse=matrix.clone().invert();
  const carrying=work.stage==='carry';
  const anchor=carrying?new Vector3():new Vector3(work.x,work.y,work.z).applyMatrix4(inverse);
  const scale=new Vector3().setFromMatrixScale(matrix).x;
  const yaw=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(matrix));
  const p=clamp(1-work.task.time/work.duration);
  const ice=work.frozen?iceHands(work,p,anchor.z*scale,rig.height*scale,yaw):null;
  let hands=ice?.hands||prepHands(work,yaw);
  const props=[];
  let source,receiving;
  const [before,after]=work.level||[0,1];
  const level=Math.round(8*(before+(after-before)*smooth(p)))/4;
  const mat=work.mesh?.userData?.makisu,bagel=work.mesh?.userData?.bagel;
  let engage=mat?(work.action==='spread'?smooth(p*work.duration/.304):
    work.action==='slice'?smooth((1-p)*work.duration/.263):1):smooth(Math.min(p,1-p)*work.duration/.14);
  if(bagel)engage=1;
  if(ice)engage=smooth(Math.min(ice.phase,1-ice.phase)*(work.scoopTime?.duration??work.duration)/.181);
  const serving=work.stage==='pass' && work.slice;
  if(work.slice){
    const pan=work.stage==='case',blend=pan?smooth((p-.438)/.534):carrying?1:serving?1-smooth(p/.553):
      1-smooth(p/.251)+smooth((p-.728)/.268);
    // The origin is the middle of the peel blade. The grips are behind
    // it by the same distances in the tool model, regardless of stature.
    if(pan){
      anchor.z-=.099*(1-smooth(p/.31))/scale;
      anchor.y+=.003/scale;
    }else if(serving){
      anchor.z-=.158*smooth((p-.557)/.339)/scale;
      anchor.y+=.009/scale;
    }else if(!carrying){
      // Leave the square on the stone, pull the blade back clear, then
      // slip it under the crust once more before bringing the peel out.
      const empty=smooth((p-.256)/.159)*(1-smooth((p-.569)/.16));
      anchor.z+=.096/scale;
      anchor.z=Math.max(anchor.z,.661/scale);
      anchor.z-=(.189+.014*Math.sin(Math.PI*8*p))*empty/scale;
      anchor.y+=(-.007+.004*empty)/scale;
    }
    anchor.lerp(new Vector3(.021,1.122,.649).multiplyScalar(rig.scale),blend);
    anchor.y+=.048*Math.sin(Math.PI*blend)/scale;
    // Bring a retracted handle alongside the ribs, clear of the apron.
    // The rear hand slides up the shaft before the elbow folds inward.
    const tucked=smooth((.652-anchor.z*scale)/.146);
    anchor.x-=.096*tucked/scale;
    anchor.z=Math.max(anchor.z,.539/scale);
    engage=pan?smooth(p/.151):serving?1-smooth((p-.814)/.186):1;
    hands=pair(hand(0,.014,-.167,'wrap','prepPeel'),hand(0,.014,-.349+.067*tucked,'wrap'));
  }
  // Hinge at the waist to keep a tall worker's elbows bent above a low board.
  const spine=rig.index.get('spine_01'),parent=frame(rig.bones[spine].parent).q;
  const stretch=ice?Math.max(0,hands.r.z)*.78/scale:0;
  const overhead=work.lid?.74:work.chute?clamp((anchor.y+hands.r.y/scale-1.39*rig.scale)*5):0;
  const reach=anchor.z-(work.slice?.167/scale:0)+stretch+overhead*.135;
  const lean=clamp((reach-.39)*2.69+(1.11-anchor.y)*.91)*(work.lid?.615:work.slice?.212:.434)*engage;
  // Turn the right shoulder toward the press as the hand rises to its
  // feed tube, even for shorter workers at a metre-high counter.
  if(work.lid){
    const short=smooth((1.688-rig.height*scale)/.214);
    tiptoe(rig,pose,chain,short*smooth((anchor.z*scale-.497)/.189)*engage);
  }
  let upper=qaxis([1,0,0],lean);
  if(overhead)upper=qmul(qaxis([0,1,0],.273*overhead*engage),upper);
  pose.q[spine]=qmul(qmul(qmul(qinv(parent),upper),parent),pose.q[spine]);
  // Drop the gaze to the contact. On the walk between stations the
  // carrier looks ahead over the blade, then back to the next surface.
  const look=carrying?.069:Math.min(.431,Math.max(.061,.638*(1.57*rig.scale-anchor.y)-lean*.54));
  const down=engage*(look+.019*Math.sin(work.task.time*3.4));
  for(const [name,weight] of [['neck_01',.41],['Head',.59]]){
    const i=rig.index.get(name),basis=frame(rig.bones[i].parent).q;
    pose.q[i]=qmul(qmul(qmul(qinv(basis),qaxis([1,0,0],down*weight)),basis),pose.q[i]);
  }
  if(bagel){
    const {topX,topY,made,split,seal}=bagel(p,Math.atan2(matrix.elements[8],matrix.elements[10]));
    const steady=(x,y)=>({...hand(x,y,0,'support'),press:true});
    const sawing=Math.sin(p*Math.PI*10);
    if(split){
      // Cut along the equator, slide the blade clear, then lift the cap.
      const pass=smooth((p-.092)/.412),pull=smooth((p-.515)/.175);
      const blade=hand(-.106+.148*pass-.15*pull,.043+.063*pull,-.132+.016*sawing-.062*pull,'wrap',p<.708?'prepBreadKnife':null);
      hands=pair(steady(topX+.028,topY+.002),blade);
    }else if(work.action==='spread'){
      // Dip into the crock, then wipe the cream cheese across the exposed crumb.
      const dip=smooth(p/.136),take=smooth((p-.135)/.201),clear=smooth((p-.793)/.197);
      const x=-.143+.068*take+.108*made-.158*clear;
      const y=.081+.016+.063*(1-dip)+.066*Math.sin(take*Math.PI)-.015*take+.063*clear;
      const blade=hand(x,y,-.093+.016*sawing,'wrap',p>.144&&p<.66?'prepSchmear':'prepSpreader');
      hands=pair(steady(topX+.012,topY+.007),blade);
    }else if(seal){
      hands=pair(steady(topX+.018,topY+.002),hand(-.14,.127,-.142,'support'));
    }else{
      const depth=smooth((p-.16)/.436)*(1-smooth((p-.701)/.263));
      hands=pair(steady(.024,topY+.007),hand(-.021,.154-.106*depth,-.122+.025*sawing,'wrap','prepKnife'));
    }
  }else if(mat){
    const heading=Math.atan2(matrix.elements[8],matrix.elements[10]);
    const {at,top,lift,shift,arrive,made}=mat(p,heading);
    const press=(x,y,z)=>({...hand(x,y,z,'support'),press:true});
    // Keep the working posture between successive actions. Each new
    // grip travels from the last job before taking the weight.
    const join=smooth(p/.155);
    const lerp=(a,b)=>a+(b-a)*join;
    if(work.action==='spread'){
      const z=-.104+.169*made;
      hands=pair(...[1,-1].map(s=>press(.064*s,.036+.005*Math.cos(6*Math.PI*p),z+.008*s)));
    }else if(work.action==='place'){
      hands=pair(...[1,-1].map(s=>hand(lerp(.063*s,shift+.062*s),
        lerp(.051,.042+lift)+.079*Math.sin(Math.PI*join),lerp(.048,arrive-.058),'pinch')));
    }else if(work.action==='roll'){
      hands=pair(...[1,-1].map(s=>press(.064*s,lerp(.052,top+.016)+.036*Math.sin(Math.PI*join),lerp(-.058,at))));
    }else if(work.action==='slice'){
      const stroke=5*clamp((p-.058)/.843),cut=Math.min(4,Math.floor(stroke)),beat=stroke-cut;
      const high=Math.cos(beat*Math.PI)**2;
      hands=pair(press(lerp(.064,.092),.076,.071),
        hand(-.066+.033*cut,.043+.074*high,-.063+.027*Math.sin(beat*Math.PI),'wrap','prepKnife'));
    }
  }else if(work.mesh){
    const height=work.action==='toss'?hands.l.y-.105:work.action==='drain'||work.action==='lower'?hands.r.y-.20:0;
    const press=work.action==='seal' && work.station==='teaSealer';
    work.mesh.position.y=press?-.051*smooth((p-.24)/.21)*smooth((.76-p)/.21):height;
  }
  for(const side of ['l','r']){
    const h=hands[side],sign=side==='l'?1:-1,id=name=>rig.index.get(name+'_'+side);
    // Let each collarbone advance on a long reach before the elbow
    // runs out of travel. The shoulder stays relaxed on nearer jobs.
    const clav=id('clavicle');
    const extension=smooth((anchor.z+(work.slice||ice?h.z/scale:0)-.395*rig.scale)/(.286*rig.scale))*engage;
    const basis=frame(rig.bones[clav].parent).q;
    const press=side==='r'?overhead*engage:0;
    let push=qaxis([0,1,0],-sign*.417*Math.max(extension,press));
    if(press)push=qmul(push,qaxis([0,0,1],sign*.247*press));
    pose.q[clav]=qmul(qmul(qmul(qinv(basis),push),basis),pose.q[clav]);
    const tilt=new Quaternion().setFromEuler(new Euler(h.pitch,0,h.tilt));
    const target=anchor.clone().add(new Vector3(h.x,h.y,h.z).divideScalar(scale));
    const i=id('hand'),knuckle=rig.bones[id('middle_01')].t;
    const grip=h.press?fingertipOffset(rig,side):h.grip==='pinch'?pinchOffset(rig,side):knuckle.map((v,k)=>v*.73+(k===0 && h.grip==='wrap'?sign*.025:0));
    const restQ=rig.world[i].q;
    const toward=new Vector3(...qrot(restQ,knuckle)).normalize();
    const direction=new Vector3(-sign*.24,h.grip==='support'?-.24:-.47,.78).normalize().applyQuaternion(tilt);
    const aligned=qmul(new Quaternion().setFromUnitVectors(toward,direction).toArray(),restQ);
    const palm=new Vector3(...qrot(aligned,[sign,0,0]));
    const inward=h.grip==='wrap'||h.grip==='ball';
    const normal=new Vector3(inward?-sign:0,inward?-.22:-1,0).applyQuaternion(tilt);
    for(const v of [palm,normal])v.addScaledVector(direction,-v.dot(direction)).normalize();
    const twist=Math.atan2(direction.dot(palm.clone().cross(normal)),palm.dot(normal));
    let wrist=qmul(qaxis(direction.toArray(),twist),aligned);
    const joints=[id('upperarm'),id('lowerarm'),i],base=joints.map(j=>pose.q[j]);
    // Share the axial rotation with the forearm. When a bent wrist
    // would turn too far back, shorten the wrist rotation and solve
    // the arm again around the same point in the palm.
    const goal=new Vector3();
    for(let iteration=0;iteration<3;iteration++){
      goal.copy(target).sub(new Vector3(...qrot(wrist,grip)));
      solve(joints[0],joints[1],i,goal,wrist,new Vector3(sign*.752,-1,-.465));
      pronate(joints[1],i,.89);
      const neutral=rig.bones[i].q;
      const delta=qmul(qinv(neutral),pose.q[i]);
      const angle=2*Math.acos(Math.min(1,Math.abs(delta[3])));
      if(angle<=.66 || iteration===2)break;
      const bend=.66+.15*Math.tanh((angle-.66)/.15);
      const limited=qslerp(neutral,pose.q[i],bend/angle);
      wrist=qmul(frame(joints[1]).q,limited);
      for(let j=0;j<3;j++)pose.q[joints[j]]=base[j];
    }
    for(const [k,j] of joints.entries())pose.q[j]=qslerp(base[k],pose.q[j],engage);
    for(const [joint,q] of fingerPose(rig,h.grip,side))pose.q[joint]=qslerp(pose.q[joint],q,engage);
    if(h.tool){
      const actual=frame(i);
      const atWork=actual.p.add(new Vector3(...qrot(actual.q,grip))).applyMatrix4(matrix);
      const rotation=yaw.clone().multiply(new Quaternion(...qmul(actual.q,qinv(wrist)))).multiply(tilt);
      let tool=h.tool;
      if((work.slice||mat) && engage<.55)continue;
      if(work.slice && tool==='prepPeel' && (work.stage!=='case' || p>.309) && (!serving || p<.557)){
        const blade=new Vector3(0,-.014,.167).applyQuaternion(rotation).add(atWork);
        if(work.stage!=='oven'||p<.256||p>.729)work.slice.lift(blade,rotation);
      }
      if(work.lid){
        // Once the straw enters the hole it guides the cover. On the
        // approach, a short reach still leaves the lid in the fingers.
        const guided=smooth((p-.271)/.129);
        const offset=new Vector3(work.lid.radius-.005,-.002,0).applyQuaternion(yaw);
        atWork.lerp(target.clone().applyMatrix4(matrix),guided).add(offset);
        rotation.setFromAxisAngle(new Vector3(0,1,0),work.heading);
      }
      if(tool===work.cup){
        // The model origin is its foot. Grip the bowl or stem as appropriate.
        const stem=/wine|martini|champagne|cocktail/.test(tool);
        const offset=new Vector3(side==='l'?-.025:.025,stem?-.063:-.056,0).applyQuaternion(rotation);
        atWork.add(offset);
        if(tool!==work.pack){
          tool=portionKey(tool,level);
        }
      }
      if(work.dressing && side==='r'){
        const t=work.dressing.progress;
        // The mesh's neck tapers toward local -Y. Keep the stream attached
        // to its actual tip even when a short reach limits the stroke.
        const offset=new Vector3(.056*Math.cos(t*5*Math.PI),0,.071*(t-.5)).applyQuaternion(yaw);
        offset.x+=work.x-atWork.x;offset.z+=work.z-atWork.z;
        offset.clampLength(0,.109);
        const down=new Vector3(0,-1,0);
        offset.y=-Math.sqrt(.154**2-offset.lengthSq());
        rotation.setFromUnitVectors(down,offset.normalize()).multiply(yaw);
        if(t>.135 && t<.864){
          const lip=new Vector3(0,-.154,0).applyQuaternion(rotation).add(atWork);
          const flow=lip.y-work.y-.061;
          const landing=Math.hypot(lip.x-work.x,lip.z-work.z);
          if(flow>.003 && landing<.105){
            lip.y-=flow*.5;
            props.push({tool:tool+'Flow',point:lip,rotation:new Quaternion(),size:new Vector3(1,flow,1)});
          }
        }
      }
      props.push({tool,point:atWork,rotation});
      if(side==='r' && lips[tool] && h.tilt<-.74)source=new Vector3(...lips[tool]).applyQuaternion(rotation).add(atWork);
      if(side==='l' && (h.tool===work.cup || ['prepJigger','prepTin'].includes(h.tool))){
        const rim=h.tool==='prepTin'?.081:mouthHeight(h.tool);
        receiving=new Vector3(0,rim-.011,0).applyQuaternion(rotation).add(atWork);
      }
    }
  }
  if(work.cup && ![hands.l.tool,hands.r.tool].includes(work.cup) && ['strain','settle','twist','garnish','extract'].includes(work.action) && work.drink){
    const point=(work.action==='extract'?new Vector3(0,.11,.005):new Vector3(.055,0,-.012)).applyQuaternion(yaw).add(new Vector3(work.x,work.y,work.z));
    const vessel=work.action==='extract'?'drink-espresso':work.cup;
    props.push({tool:portionKey(vessel,work.action==='extract'?Math.round(p*8)/4:level),point,rotation:yaw});
    receiving=point.clone();receiving.y+=mouthHeight(vessel)-.015;
    if(work.action==='extract'){
      source=point.clone();source.y+=.145;
      props.push({tool:'prepFilter',point:new Vector3(0,.25,-.097).applyQuaternion(yaw).add(new Vector3(work.x,work.y,work.z)),rotation:yaw});
    }
  }
  if(['tap','topOff'].includes(work.action) && work.station==='draftTaps'){
    source=new Vector3(work.x,work.y+.15,work.z);
  }
  if(source && receiving && engage>.98 && source.y>receiving.y+.003){
    const delta=source.clone().sub(receiving),length=delta.length();
    const tool=work.action==='extract'?'prepCoffeeFlow':work.action.startsWith('milk')?'prepMilkFlow':work.cup==='drink-red-wine'?'prepWineFlow':'prepPourFlow';
    props.push({tool,point:source.lerp(receiving,.5),rotation:new Quaternion().setFromUnitVectors(new Vector3(0,1,0),delta.normalize()),size:new Vector3(1,length,1)});
  }
  if(ice && props.length===2)transferScoop(ice,props);
  return props;
}
