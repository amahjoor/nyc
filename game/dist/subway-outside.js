import * as THREE from './vendor/three.module.min.js';
import {builder} from './metalwork.js';
import {COLUMN_BAYS,stationBatch} from './subway-bays.js';
import {STAIR_START,STAIR_END,LANDING} from './subway-space.js';

const iron=0x414f4e,lip=0x596867,shade=0x263334,black=0x1e2729;
const paint=8,satin=10,stone=9,wood=3,lamp=7;
const deckZ=21.325,span=38.65;
const astoria=new Set(['R04','R05','R06','R08']);

// The cantilever reaches over the yellow strip while the column stays
// behind the benches. These caps share the seven column positions.
function cantilever(){
  const m=builder();
  m.box(.267,3.82,0,6.61,.31,.079,iron,paint);
  m.box(.267,3.949,0,6.61,.043,.291,shade,paint);
  m.box(.267,3.655,0,6.61,.048,.311,lip,paint);
  // Haunch under the beam and a short knee brace at the rear.
  m.box(2.085,3.426,0,1.219,.2,.091,iron,paint,0,-.246);
  m.box(2.084,3.342,0,1.296,.045,.24,lip,paint,0,-.246);
  m.box(3.133,3.416,0,.504,.151,.14,iron,paint,0,.63);
  for(const x of [-2.821,-1.44,-.01,1.53,2.524,2.986]){
    m.box(x,3.804,0,.041,.291,.265,lip,paint);
    for(const k of [-1,1]){
      m.box(x,3.808,k*.048,.166,.265,.048,shade,paint);
      for(const y of [3.738,3.869]){
        m.rod([x+.049,y,k*.072],[x+.049,y,k*.088],.02,lip,satin,.014,6,true);
      }
    }
  }
  // A downpipe hugs the back of the column. The outboard inspection
  // channel stays clear of both passengers and the train's doors.
  m.rod([3.129,.09,0],[3.129,3.663,0],.061,iron,paint,.061,9);
  for(const y of [.224,1.09,2.882,3.216]){
    m.rod([3.129,y,0],[3.129,y+.072,0],.073,lip,satin,.073,9,true);
    m.box(3.276,y+.031,0,.322,.045,.046,iron,paint);
  }
  return m;
}

function soffit(timber){
  const m=builder();
  const tones=timber?[0xb48357,0xc19064,0xcd996b,0x976a48,0xae7a4e]:[0x908d81,0x80857c,0x959789,0x818577,0x8a8e81];
  const count=timber?40:25,pitch=6.56/count;
  for(let i=0;i<count;i++){
    const x=-3.02+pitch*(i+.5);
    m.box(x,3.99,deckZ,pitch-(timber?.011:.028),.048,span-.08,
      tones[(i*i+11*i+Math.floor(i/8))%5],timber?wood:paint);
    if(!timber)m.box(x+pitch*.492,3.957,deckZ,.044,.079,span-.09,0x62675e,satin);
  }
  return m;
}

function canopy(){
  const m=builder();
  m.box(.28,4.077,deckZ,6.722,.134,span,shade,paint);
  for(const x of [-3.056,3.613]){
    m.box(x,3.87,deckZ,.117,.594,span+.047,iron,paint);
    m.box(x,3.568,deckZ,.144,.043,span+.053,lip,satin);
    m.box(x,4.169,deckZ,.166,.053,span+.053,0x758482,satin);
  }
  for(const z of [1.988,40.662]){
    m.box(.274,3.88,z,6.742,.554,.094,iron,paint);
    m.box(.274,3.591,z,6.756,.042,.111,lip,satin);
    m.box(.274,4.159,z,6.776,.062,.114,0x728481,satin);
  }
  for(const x of [-2.653,-.208,1.962]){
    m.box(x,3.607,deckZ,.191,.133,span,black,paint);
    m.box(x,3.546,deckZ,.141,.036,span-.05,lip,satin);
    for(let i=0;i<13;i++){
      const z=3.483+i*2.971;
      m.box(x,3.522,z,.094,.022,2.845,0xdedacc,lamp);
    }
  }
  // The end board is attached to the roof at the stair head.
  for(const x of [.347,2.094])m.box(x,3.576,3,.041,.782,.045,black,satin);
  return m;
}

function windbreak(){
  const m=builder(),x=3.484;
  m.box(x,.14,0,.167,.274,2,0x626862,stone);
  m.box(x,.291,0,.151,.067,2,lip,satin);
  m.box(x,1.594,-.976,.08,2.573,.065,shade,paint);
  m.box(x,2.831,0,.109,.103,2,iron,paint);
  m.box(x,1.037,0,.106,.059,2,lip,satin);
  m.box(x,1.078,0,.089,.023,2,0xb0b8ae,satin);
  // Ceramic frit and the glass clamps on both sides of the panel.
  for(const y of [1.269,1.315])m.box(x,y,0,.025,.016,1.903,0xb0c6c2,paint);
  for(const z of [-.899,.947])for(const y of [.401,.941,1.154,2.69]){
    m.box(x,y,z,.072,.064,.103,0x87928f,satin);
    m.rod([x-.036,y,z],[x-.044,y,z],.017,shade,satin,.014,7,true);
  }
  return m;
}

function alternateBack(){
  const m=builder();
  m.box(3.486,.69,0,.049,.71,1.908,0x627970,paint);
  for(let i=0;i<9;i++)m.box(3.446,.69,-.783+.208*i,.038,.71,.036,0x819087,paint);
  return m;
}

function endRail(m,a,b,z){
  const length=b-a;
  const n=Math.ceil(length/.133);
  m.box((a+b)*.5,.146,z,length,.191,.122,iron,paint);
  m.box((a+b)*.5,1.111,z,length,.068,.087,iron,paint);
  m.rod([a,1.165,z],[b,1.165,z],.031,0xb7c1bc,satin,.031,9,true);
  for(let i=0;i<=n;i++){
    const x=a+length*i/n;
    if(i===0 || i===n || i%9===0)m.box(x,.593,z,.073,1.164,.089,lip,paint);
    else m.box(x,.661,z,.026,.886,.031,iron,paint);
  }
}

function endCaps(){
  const m=builder();
  endRail(m,-3.318,3.421,40.614);
  endRail(m,-3.333,-1.851,1.967);
  endRail(m,1.851,3.449,1.967);
  m.box(3.484,1.564,40.687,.081,2.615,.079,shade,paint);
  m.box(3.484,.146,40.326,.167,.275,.623,0x626862,stone);
  m.box(3.484,1.045,40.326,.103,.086,.623,lip,satin);
  m.box(3.484,2.831,40.326,.109,.103,.623,iron,paint);
  return m;
}

// Carry the slab down to the same crossheads as the rails. The inner
// ends meet the track girder. Keep the stairs and walking surface clear.
function platformSteel(){
  const m=builder(),z=deckZ;
  for(const x of [-1.757,2.844]){
    m.box(x,-1.402,z,.114,1.906,span,iron,paint);
    for(const y of [-.487,-2.321]){
      m.box(x,y,z,.426,.101,span,shade,paint);
      m.box(x,y+.038,z,.442,.039,span,lip,paint);
    }
    for(const at of COLUMN_BAYS){
      m.box(x,-1.401,at,.316,1.755,.103,iron,paint);
      m.box(x,-1.402,at,.173,1.759,.282,lip,paint);
      for(const side of [-1,1]){
        m.box(x+side*.097,-1.389,at,.036,1.642,.215,shade,paint);
        for(const y of [-.719,-1.125,-1.692,-2.119]){
          m.rod([x+side*.11,y,at],[x+side*.159,y,at],.039,lip,paint,.031,6,true);
        }
      }
    }
  }
  for(let i=0;i<13;i++){
    const at=3.735+i*2.981;
    m.box(.579,-.787,at,5.619,.729,.074,iron,paint);
    m.box(.579,-1.136,at,5.63,.052,.22,shade,paint);
    for(const side of [-1,1]){
      m.box(.545+side*1.562,-1.712,at,1.901,.144,.099,iron,paint,0,-side*.609);
    }
  }
  for(const x of [-.68,1.22]){
    m.box(x,-1.278,z,.116,.152,span,shade,paint);
    m.box(x,-1.361,z,.214,.052,span,lip,paint);
  }
  m.box(3.412,-.573,z,.15,.294,span+.024,iron,paint);
  m.box(3.457,-.706,z,.186,.051,span+.033,lip,paint);
  return m;
}

function stairScreens(stairUp,material,glazing){
  const frame=builder(),glass=builder();
  const slope=Math.atan2(-LANDING,STAIR_END-STAIR_START);
  const waist=Math.hypot(LANDING,STAIR_END-STAIR_START);
  const z=(STAIR_START+STAIR_END)/2;
  for(const side of [-1,1]){
    const x=1.853*side;
    frame.box(x,.123-LANDING/2,z,.091,.203,waist,iron,paint,slope);
    frame.box(x,1.563-LANDING/2,z,.083,.062,waist,lip,satin,slope);
    frame.box(x,.906-LANDING/2,z,.033,.04,waist,0xb4c6bd,satin,slope);
    const panel=u=>[x,LANDING*(u-1),STAIR_START+(STAIR_END-STAIR_START)*u];
    for(let i=0;i<=4;i++){
      const [,base,at]=panel(i/4);
      frame.box(x,base+.77,at,.089,1.646,.081,iron,paint);
      frame.box(x,base+1.58,at,.106,.033,.104,lip,satin);
    }
    const line=u=>{
      const [,base,at]=panel(u);
      return [[x,base+.208,at],[x,base+1.551,at]];
    };
    glass.loft([line(0),line(1)],0xffffff);
  }
  stationBatch(stairUp,'Stair screen clamps',material,frame,[[0,0]]);
  stationBatch(stairUp,'Elevated stair screens',glazing,glass,[[0,0]]);
}

export function openPlatform(outside,stairUp,material,glazing){
  // Build once and switch the soffit and infill with the service plan.
  const bays=Array.from({length:19},(_,i)=>[0,3+2*i]);
  const part=(name,model,copies=[[0,0]])=>stationBatch(outside,name,material,model,copies);
  part('Canopy cantilevers',cantilever(),COLUMN_BAYS.map(z=>[0,z]));
  part('Platform eaves and strip lights',canopy());
  const frame=part('Platform bearing steel',platformSteel());
  frame.receiveShadow=frame.castShadow=true;
  const timber=part('Astoria timber ceiling',soffit(true));
  const steel=part('Ribbed steel ceiling',soffit(false));
  part('Back screen frames',windbreak(),bays);
  part('Platform end rails',endCaps());
  const infill=part('Painted screen infill',alternateBack(),bays);
  const pane=new THREE.PlaneGeometry(1.949,2.464).rotateY(-Math.PI/2).translate(3.484,1.55,0);
  stationBatch(outside,'Platform wind screens',glazing,pane,bays);
  stairScreens(stairUp,material,glazing);
  return (stop,raised)=>{
    frame.visible=raised;
    timber.visible=astoria.has(stop);
    steel.visible=infill.visible=!timber.visible;
  };
}
