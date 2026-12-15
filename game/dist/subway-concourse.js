import * as THREE from './vendor/three.module.min.js';
import {STAIR_START,STAIR_END,STAIR_COUNT,STAIR_DEPTH,LANDING,localFloor} from './subway-space.js';
import {GATE_Z} from './subway-service.js';
import {builder} from './metalwork.js';

const length=STAIR_END-STAIR_START,mid=(STAIR_END+STAIR_START)/2;
const steel=0xcdd3d3,shadow=0x343d3e,trim=0x919b9f;
const enamel=8,cast=9,metal=10,tube=7;

function add(parent,name,m,material){
  const mesh=new THREE.InstancedMesh(m.geometry(),material,1);
  mesh.name=name;
  parent.add(mesh);
}

// A single nosing pattern serves both directions. The ribbed rubber is
// recessed into each tread and the metal edge curls over the riser below.
function nosing(){
  const m=builder(),e=STAIR_DEPTH*.5;
  m.box(0,-.128,0,3.68,.25,STAIR_DEPTH,0xa8a598,cast);
  m.box(0,-.021,e-.048,3.643,.043,.105,trim,metal);
  m.box(0,-.028,e+.004,3.655,.026,.009,steel,4);
  m.box(0,-.047,e+.005,3.655,.009,.008,shadow,enamel);
  m.box(0,-.001,e-.063,3.625,.008,.077,0x373936,cast);
  m.box(0,.001,e-.012,3.634,.005,.022,0xe7ce74,enamel);
  for(let i=0;i<4;i++)m.box(0,.004,e-.034-.018*i,3.63,.003,.006,0x61665f,cast);
  for(const x of [-1.718,-.87,0,.87,1.718]){
    m.rod([x,-.031,e+.005],[x,-.031,e+.012],.007,0x555d5f,metal,.006,6,true);
  }
  return m.geometry();
}

function rails(m,side,open){
  const startY=open?-LANDING:LANDING;
  const x=side*1.665;
  const high=y=>y+.941;
  const a=high(startY),b=high(0),slope=Math.atan2(startY,length);
  const line=(y,z)=>[x,y,z];
  // Continuous stainless tube with extensions and returns, clear of the
  // deck. Each post and shoe sits on the flat of its own tread.
  m.rod(line(a,STAIR_START),line(b,STAIR_END),.031,steel,1,.031,12);
  for(const [z,y,k] of [[STAIR_START,a,-1],[STAIR_END,b,1]]){
    m.wire([line(y,z),line(y,z+k*.29),line(y-.036,z+k*.408),
      line(y-.121,z+k*.419),line(y-.175,z+k*.341),line(y-.175,z+k*.178)],.031,steel,1,15);
    m.rod(line(y-.175,z+k*.188),[side*1.808,y-.175,z+k*.188],.024,trim,1);
    m.rod([side*1.803,y-.175,z+k*.188],[side*1.785,y-.175,z+k*.188],.059,trim,4,.047,12,true);
  }
  for(const i of [0,3,7,10,13]){
    const z=STAIR_START+(i+.5)*STAIR_DEPTH,base=localFloor(z,open);
    const y=high(startY*(1-(i+.5)/STAIR_COUNT));
    m.rod(line(base,z),line(y,z),.022,steel,1,.022,9);
    m.rod(line(base+.002,z),line(base+.06,z),.065,trim,4,.033,12,true);
    m.rod(line(y-.079,z),line(y-.027,z),.028,trim,4,.028,9,true);
  }
  m.box(side*1.788,startY/2+.153,mid,.028,.213,Math.hypot(length,LANDING),shadow,cast,slope);
  if(open)m.rod(line(a-.41,STAIR_START),line(b-.41,STAIR_END),.018,trim,4,.018,9,true);
}

function fluorescent(m,y,z,angle=0){
  const c=Math.cos(angle),s=Math.sin(angle);
  const at=(x,h,d)=>[x,y+h*c-d*s,z+h*s+d*c];
  m.box(...at(0,.069,0),.395,.13,1.91,0x6b736f,metal,angle);
  m.box(...at(0,.002,0),.376,.017,1.854,0xd7d0b8,enamel,angle);
  for(const side of [-1,1]){
    m.box(...at(.189*side,-.019,0),.021,.068,1.892,trim,metal,angle);
    m.box(...at(0,-.022,.912*side),.369,.072,.054,shadow,enamel,angle);
    const x=.081*side;
    m.rod(at(x,-.032,-.911),at(x,-.032,.911),.026,0xfff6df,tube,.026,10);
  }
}

function ceiling(parent,material){
  const m=builder();
  // Suspended enamel direction board, junction housings and conduit.
  m.box(0,2.68,GATE_Z,3.312,.495,.071,0x111517,enamel);
  for(const side of [-1,1]){
    const x=1.23*side;
    m.rod([x,2.91,GATE_Z],[x,3.42,GATE_Z],.022,shadow,metal);
    m.box(x,3.38,GATE_Z,.094,.044,.131,shadow,metal);
    m.box(x,2.955,GATE_Z,.087,.071,.068,trim,metal);
    m.rod([side*1.636,3.334,-13.91],[side*1.636,3.334,-4],.027,shadow,metal);
    m.rod([side*1.543,3.341,-13.91],[side*1.543,3.341,-4],.02,trim,metal);
    for(const z of [-12.9,-10.85,-8.8,-6.75,-4.71]){
      m.box(1.59*side,3.295,z,.245,.026,.049,shadow,metal);
      m.box(1.69*side,3.344,z,.032,.112,.044,trim,metal);
    }
  }
  m.box(0,3.344,-9,.074,.118,9.93,0x565a57,metal);
  for(const z of [-12.17,-9.05,-5.41])fluorescent(m,3.256,z);
  add(parent,'Fare hall lights and hangers',m,material);
}

export function concourse(hall,stairDown,stairUp,material,ceramic){
  ceiling(hall,material);
  const g=nosing(),transform=new THREE.Matrix4();
  const slope=Math.atan2(LANDING,length);
  for(const [parent,open] of [[stairDown,false],[stairUp,true]]){
    const m=builder();
    const treads=new THREE.InstancedMesh(g,material,STAIR_COUNT);
    treads.name=open?'Elevated treads':'Subway treads';parent.add(treads);
    m.box(0,(open?-LANDING:LANDING)-.148,-9,3.7,.28,10,0x797d76,cast);
    for(let i=0;i<STAIR_COUNT;i++){
      const z=STAIR_START+(i+.5)*STAIR_DEPTH;
      treads.setMatrixAt(i,transform.makeRotationY(open?Math.PI:0).setPosition(0,localFloor(z,open),z));
    }
    for(const side of [-1,1])rails(m,side,open);
    if(!open){
      const panel=Math.hypot(length,LANDING);
      m.box(0,LANDING*.5+3.49,mid,3.84,.15,panel,0x979991,cast,slope);
      for(const side of [-1,1]){
        m.box(side*1.91,2.65,mid,.14,5.6,length,0xd6d4be,cast);
        ceramic.face(parent,'Stairwell tile',side*1.803,1.6,mid,length,3.65,-side*Math.PI/2,LANDING);
        for(const x of [1.543,1.636])m.box(side*x,LANDING*.5+3.321,mid,.048,.048,panel,shadow,metal,slope);
      }
      for(const offset of [-1.42,1.42]){
        fluorescent(m,LANDING*.5+3.258-offset*LANDING/length,mid+offset,slope);
      }
    }
    add(parent,open?'Elevated handrails':'Stairwell lighting and rails',m,material);
  }
}
