import * as THREE from './vendor/three.module.min.js';
import {builder} from './metalwork.js';
import {TRAIN_X} from './subway-seating.js';

// One instanced batch per repeating bay. Positions are platform metres.
// The three finishes above 7 use the fittings shader's enamel, dark
// masonry and satin metal responses. 7 is the tube diffuser.
const lamp=7,enamel=8,concrete=9,metal=10;
const iron=0x365f52,green=0x48725f,edge=0x5a826e,shade=0x21392f;
const black=0x1b201f,sheath=0x30332f;
export const COLUMN_BAYS=[4,10,16,22,28,34,40];

export function stationBatch(parent,name,material,layout,copies){
  const g=layout.isBufferGeometry?layout:layout.geometry();
  const mesh=new THREE.InstancedMesh(g,material,copies.length);
  mesh.name=name;
  const m=new THREE.Matrix4();
  copies.forEach(([x,z,angle=0],i)=>mesh.setMatrixAt(i,m.makeRotationY(angle).setPosition(x,0,z)));
  parent.add(mesh);
  return mesh;
}

function column(){
  const m=builder();
  const bolt=(x,y,z,side)=>{
    m.rod([x,y,z],[x,y,z+side*.019],.023,edge,enamel,.013,7,true);
  };
  // Shoe, masonry pad, I-section and two bolted fishplates.
  m.box(0,.064,0,.489,.128,.504,0x575952,concrete);
  m.box(0,.153,0,.474,.05,.488,iron,enamel);
  m.box(0,1.84,0,.073,3.37,.317,shade,enamel);
  m.box(0,1.66,0,.51,.344,.45,black,enamel);
  for(const side of [-1,1]){
    m.box(0,1.89,side*.158,.327,3.45,.043,green,enamel);
    m.box(0,.394,side*.188,.33,.444,.022,iron,enamel);
    m.box(0,3.16,side*.19,.328,.582,.029,iron,enamel);
    m.box(0,3.471,side*.21,.419,.087,.05,green,enamel);
    for(const x of [-.109,.109]){
      for(const y of [.248,.385,.533])bolt(x,y,side*.199,side);
      for(const y of [2.94,3.075,3.21,3.347])bolt(x,y,side*.204,side);
    }
    m.box(side*.116,3.296,0,.18,.347,.114,iron,enamel,0,side*-.58);
  }
  m.box(0,3.525,0,.595,.074,.525,edge,enamel);
  m.box(0,3.608,0,.684,.103,.57,green,enamel);
  return m;
}

function crossbeam(){
  const m=builder();
  m.box(-1.93,3.777,0,10.7,.413,.086,shade,enamel);
  m.box(-1.93,3.958,0,10.7,.047,.34,0x333b34,enamel);
  m.box(-1.93,3.577,0,10.7,.062,.35,iron,enamel);
  m.box(-1.93,3.536,0,10.7,.023,.371,green,enamel);
  for(const x of [-6.87,-5.63,-4.39,-3.15,-1.91,-.67,.57,1.81,2.85]){
    for(const side of [-1,1]){
      m.box(x,3.77,.102*side,.049,.335,.129,iron,enamel);
      m.box(x,3.77,.063*side,.168,.335,.045,green,enamel);
      for(const y of [3.67,3.86])m.rod([x+.059,y,.081*side],[x+.059,y,.099*side],.024,edge,enamel,.015,6,true);
    }
  }
  return m;
}

function cableTray(){
  const m=builder();
  // Recesses in the ceiling terminate in a cream cove over the tiles.
  for(const x of [-5.83,-4.33,-2.94,-1.54,.1,1.49,2.75]){
    m.box(x,3.92,0,.1,.13,39.26,0x3b3a32,concrete);
    m.box(x,3.86,0,.216,.046,39.26,0x524f44,concrete);
  }
  m.box(3.48,3.69,0,.68,.53,39.36,0xc8c4ad,concrete,0,-.54);
  m.box(3.329,3.39,0,.228,.092,39.5,0xc1b99c,enamel);
  m.box(3.378,3.322,0,.207,.061,39.5,0x7d806f,enamel);
  for(const [x,y,r,tint] of [[-3.46,3.439,.051,black],[-3.33,3.467,.033,sheath],
    [-3.19,3.449,.046,0x393633],[-3.05,3.45,.042,0x393633],[.71,3.41,.034,0x75766c],
    [.83,3.43,.043,0x8d8d76],[.976,3.43,.045,0x8d8d76],[3.06,3.31,.029,0x9a9487]]){
    m.rod([x,y,-19.47],[x,y,19.47],r,tint,enamel,r,8);
  }
  return m;
}

function tubes(){
  const m=builder();
  for(const [x,y,w] of [[-2.36,3.325,.36],[-.45,3.329,.283]]){
    m.box(x,y+.141,0,w,.161,2.965,0x343736,enamel);
    m.box(x,y+.074,0,w+.06,.038,2.964,0x888981,metal);
    m.box(x,y+.042,0,w+.035,.039,2.915,0xebe7d9,enamel);
    for(const side of [-1,1]){
      m.box(x+side*w*.54,y+.057,0,.02,.096,2.95,0xc6c0aa,metal);
      m.box(x,y+.012,side*1.447,w,.113,.049,0xaaa999,metal);
      m.rod([x+side*.074,y,-1.438],[x+side*.074,y,1.438],.024,
        x< -2?0xfff1d0:0xf6f5e6,lamp,.024,8);
      m.box(x,y+.306,side*1.1,.043,.29,.049,0x6e726d,metal);
    }
  }
  for(const [x,w] of [[-3.24,.598],[.838,.471]]){
    m.box(x,3.374,0,w,.04,.067,0x716e5f,metal);
    for(const side of [-1,1])m.box(x+side*(w/2-.02),3.496,0,.022,.241,.052,0x716e5f,metal);
  }
  return m;
}

// The back of the bore remains dark. Brackets, joints and cables give
// both waiting passengers and seated riders a near-field motion cue.
function wayside(){
  const m=builder();
  m.box(0,1.023,0,.072,4.57,4,0x2c2e2a,concrete);
  m.box(.061,1.23,0,.121,4.96,.34,0x363c39,enamel);
  m.box(.135,1.23,0,.053,4.96,.51,0x3e4643,enamel);
  m.box(.087,3.119,0,.213,.142,4,0x30322e,concrete);
  m.box(.082,-.547,0,.216,.158,4,0x484840,concrete);
  for(const [base,num,space] of [[.235,3,.095],[1.82,5,.111],[2.68,2,.145]]){
    for(const z of [-1,1]){
      m.box(.055,base+(num-1)*space*.5,z,.143,num*space+.122,.092,0x1d1e1a,enamel);
      m.box(.167,base-.086,z,.281,.067,.09,0x696862,enamel);
      m.box(.272,base+(num-1)*space*.5,z,.032,num*space+.13,.04,0x616460,metal);
    }
    for(let i=0;i<num;i++){
      const y=base+i*space,r=(i+1)%3===0?.044:.029;
      m.rod([.213,y,-2],[.213,y,2],r,i===0?0x55524a:sheath,enamel,r,7);
      if(i%2)m.rod([.213,y,-.56],[.213,y,-.312],r+.012,0x7b7267,metal,r+.012,7,true);
    }
  }
  m.box(.125,.932,0,.116,.68,.367,0x242725,enamel);
  m.box(.192,1.19,0,.046,.116,.28,0xbb7c34,enamel);
  m.box(.192,.67,0,.045,.036,.28,0x626b66,enamel);
  return m;
}

function signalLamps(){
  const m=builder();
  m.box(.14,1.497,0,.146,.464,.379,black,enamel);
  m.box(.226,1.492,0,.062,.335,.177,0xa3987f,enamel);
  m.box(.265,1.49,0,.05,.267,.113,0xf7ba70,lamp);
  for(const z of [-.047,.047])m.box(.302,1.49,z,.012,.348,.014,sheath,enamel);
  for(const y of [1.421,1.56])m.box(.302,y,0,.013,.012,.178,sheath,enamel);
  m.box(.217,1.722,0,.241,.031,.383,0x696b62,enamel,0,-.147);
  return m;
}

const stations=(n,first,step)=>Array.from({length:n},(_,i)=>[0,first+i*step]);

export function fitStationBays({station,cutCover,underground,movingWalls,material}){
  const add=(parent,label,batch,poses)=>stationBatch(parent,label,material,batch,poses);
  const bays=COLUMN_BAYS.map(z=>[0,z]);
  add(station,'Bolted platform columns',column(),COLUMN_BAYS.map(z=>[2.75,z]));
  add(cutCover,'Riveted cross girders',crossbeam(),bays);
  add(cutCover,'Cove and overhead conduits',cableTray(),[[0,21]]);
  add(cutCover,'Parallel fluorescent runs',tubes(),stations(13,3,3));

  const back=stations(19,-19,4).map(([,z])=>[-7.174,z]);
  const wall=add(underground,'Trackside cable trays',wayside(),back);
  add(underground,'Trackside work lights',signalLamps(),back.filter((_,i)=>i%3===0));
  // The tunnel frame wraps by exactly one bay. Keep every detail on
  // that cadence, including the luminaires, to avoid an end-of-loop pop.
  const tunnel=stations(22,-30,4).flatMap(([,z])=>[[TRAIN_X-2.144,z],[TRAIN_X+2.144,z,Math.PI]]);
  add(movingWalls,'Continuous tunnel cable banks',wall.geometry,tunnel);
}
