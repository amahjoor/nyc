import * as THREE from './vendor/three.module.min.js';
import {builder} from './metalwork.js';
import {FARE,READER,GATE_CONTACT,GATE_Z} from './subway-service.js';

const steel=0xbcc4c6,chrome=0xd5d9d9,rim=0x758188,shadow=0x252c30;
const polished=1,brushed=4;
const {tilt}=READER;
const spindle=new THREE.Vector3(Math.SQRT1_2,-Math.SQRT1_2,0);
const pitch=2*Math.PI/3;

function fitting(parent,name,m,material){
  const mesh=new THREE.InstancedMesh(m.geometry(),material,1);
  mesh.name=name;
  parent.add(mesh);
  return mesh;
}

function arms(){
  const m=builder();
  // Three identical radial sockets. The diagonal bearing brings each
  // arm up from below the waist to exactly horizontal once per pass.
  m.turn([[0,-.124],[.099,-.124],[.109,-.109],[.11,-.068],[.097,-.044],[.087,.032],[.068,.057],[.024,.069],[0,.069]],
    chrome,polished,24,[0,0,0],spindle.toArray());
  for(let i=0;i<3;i++){
    const axis=new THREE.Vector3(1,0,0).applyAxisAngle(spindle,i*pitch).toArray();
    m.turn([[.035,.03],[.035,.132],[.03,.149],[.022,.16]],rim,brushed,12,[0,0,0],axis);
    m.turn([[.024,.152],[.024,.787],[.023,.797],[.016,.804],[0,.807]],chrome,polished,12,[0,0,0],axis);
    m.turn([[.026,.157],[.026,.181],[.024,.184]],steel,brushed,12,[0,0,0],axis);
  }
  return m;
}

function cabinet(m,x){
  // Stepped base, removable panels, a dark reveal under the folded cap.
  m.box(x,.058,0,.317,.116,1.339,shadow);
  m.box(x,.112,0,.341,.06,1.37,rim,brushed);
  m.box(x,.53,0,.332,.79,1.353,steel,brushed);
  m.box(x,.946,0,.337,.058,1.36,shadow);
  m.box(x,.991,0,.352,.066,1.385,steel,brushed);
  m.box(x,1.024,0,.33,.012,1.354,chrome,polished);
  for(const side of [-1,1]){
    m.box(x+side*.17,.536,0,.012,.717,1.305,0x909799,brushed);
    m.box(x+side*.177,.536,0,.012,.708,1.291,0xbac1c2,brushed);
    m.rod([x+side*.174,.989,-.68],[x+side*.174,.989,.68],.016,chrome,polished);
    m.rod([x+side*.12,.966,-.68],[x+side*.12,.966,.68],.009,rim,brushed);
    m.box(x,.532,side*.68,.297,.748,.015,0x576064,brushed);
    m.box(x,.533,side*.691,.29,.733,.012,steel,brushed);
    m.box(x,.8,side*.703,.246,.143,.019,shadow);
    m.box(x,.693,side*.699,.233,.022,.009,0xefb136);
    for(let i=0;i<6;i++)m.box(x,.281+i*.016,side*.699,.153,.005,.006,0x6e7576);
    for(const off of [-.118,.118])for(const h of [.196,.876]){
      m.rod([x+off,h,.689*side],[x+off,h,.703*side],.009,rim,polished,.007,6,true);
    }
    for(const off of [-.155,.155])m.rod([x+off,.14,side*.669],[x+off,.959,side*.669],.019,chrome,polished);
    for(const h of [.21,.855])for(const z of [-.606,.606]){
      m.rod([x+side*.18,h,z],[x+side*.19,h,z],.01,rim,polished,.007,6,true);
    }
  }
  // Contactless reader on the right in the direction of travel.
  const side=Math.sign(x);
  m.box(x,1.053,side*.406,.259,.052,.324,shadow);
  m.box(x,1.103,side*.358,.248,.116,.154,shadow);
  m.box(x,1.118,side*.449,.264,.326,.061,0x34404a,brushed,-side*tilt);
  m.box(x,1.15,side*.469,.252,.313,.018,0x101b23,0,-side*tilt);
  m.box(x,1.042,-side*.336,.069,.027,.511,0x475155,brushed);
  m.box(x,1.056,-side*.336,.022,.003,.489,0x1d2326);
  m.box(x+.022,1.057,-side*.336,.011,.004,.462,0xe7b440);
}

function barriers(m){
  for(const side of [-1,1]){
    for(const at of [.947,1.728]){
      const x=side*at;
      m.box(x,.64,0,.064,1.28,.075,steel,brushed);
      m.box(x,.05,0,.099,.1,.142,rim,brushed);
      m.box(x,1.274,0,.079,.029,.09,chrome,polished);
    }
    const x=side*1.337;
    for(const y of [.155,.707,1.219])m.box(x,y,0,.768,.061,.052,steel,brushed);
    for(let i=-3;i<=3;i++)m.rod([x+i*.102,.159,0],[x+i*.102,1.209,0],.016,steel,polished);
    m.box(x,.961,0,.65,.314,.051,rim,brushed);
    m.box(x,.961,0,.634,.299,.062,shadow);
    for(const h of [.34,.69,.993])m.box(side*.906,h,0,.123,.051,.041,rim,brushed);
    m.box(side*.687,.979,0,.341,.036,.736,rim,brushed);
  }
  m.rod([-.566,1.027,0],[-.479,.94,0],.129,rim,brushed,.116,18,true);
  m.rod([-.512,.974,0],[-.485,.947,0],.12,shadow,0,.12,18,true);
}

// Both readers, direction lights and rail notices share one upload. Move
// the UV window between the three printed rows when a fare is accepted.
function readerFaces(parent){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=768;
  const ctx=canvas.getContext('2d');
  ctx.textAlign='center';ctx.textBaseline='middle';
  function fill(x,y,w,h,c){
    ctx.fillStyle=c;ctx.fillRect(x,y,w,h);
  }
  function words(x,y,size,c,str){
    ctx.font='bold '+size+'px Helvetica,Arial,sans-serif';
    ctx.fillStyle=c;ctx.fillText(str,x,y);
  }
  const dark='#101823',green='#13c56c',white='#f6fcff',blue='#1873a9';
  for(let state=0;state<3;state++){
    const y=state*256;
    fill(0,y,1024,256,dark);
    for(let side=0;side<=1;side++){
      const left=side*196,x=left+98;
      const go=side?state!==2:state===1;
      const end=side?'Exit':'Enter';
      fill(left+7,y+8,182,240,go?'#006744':'#0f263d');
      fill(left+8,y+9,180,44,go?green:blue);
      words(x,y+33,25,white,go?end:'Tap here');
      if(go){
        words(x,y+130,114,white,'✓');
        words(x,y+214,26,white,'GO');
      }else{
        // Contactless waves and the actual fare from the simulation.
        ctx.lineWidth=8;ctx.strokeStyle=white;
        for(let i=0;i<4;i++){
          ctx.beginPath();ctx.arc(x-53,y+126,32+17*i,-.78,.78);ctx.stroke();
        }
        words(x,y+216,29,white,'$'+FARE.toFixed(2));
      }
      const lamp=405+side*218;
      fill(lamp,y+12,203,104,go?'#063228':'#142d40');
      words(lamp+48,y+67,71,go?'#4cff93':'#7ee8ff','↑');
      words(lamp+137,y+66,36,white,go?end:'Tap');
    }
    ctx.fillStyle='#ee362d';
    ctx.beginPath();ctx.arc(933,y+64,41,0,Math.PI*2);ctx.fill();
    fill(905,y+56,56,16,white);
    fill(405,y+125,268,120,white);fill(405,y+125,268,45,'#c83229');
    words(539,y+148,26,white,'Keep clear');
    words(539,y+193,20,dark,'Do not lean');
    words(539,y+220,20,dark,'on railing');
    fill(682,y+125,327,120,blue);
    words(845,y+162,30,white,'Tap to ride');
    words(845,y+208,22,white,'One person per tap');
  }
  const positions=[],uv=[],indices=[];
  function face(side,x,y,z,w,h,angle,u,v,width,height){
    const base=positions.length/3;
    for(const [i,j] of [[0,0],[1,0],[1,1],[0,1]]){
      const dy=(j-.5)*h;
      positions.push(x+side*(i-.5)*w,y+dy*Math.cos(angle),z-side*dy*Math.sin(angle));
      uv.push((u+width*i)/canvas.width,1-(v+height*(1-j))/canvas.height);
    }
    indices.push(base,base+1,base+2,base,base+2,base+3);
  }
  for(const side of [-1,1]){
    face(side,side*READER.x,READER.y,side*READER.z,.214,.276,tilt,side===-1?4:200,4,188,248);
    face(side,side*READER.x,.8,side*.714,.22,.111,0,side===-1?405:623,12,203,104);
    face(side,-side*READER.x,.8,side*.714,.189,.111,0,846,12,174,104);
    face(side,1.337,.961,side*.033,.589,.259,0,406,126,266,118);
    face(side,-1.337,.961,side*.033,.589,.259,0,683,126,325,118);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);
  const screen=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map}));
  screen.name='Fare reader displays';parent.add(screen);
  let price=FARE;
  screen.userData.setPrice=next=>{
    if(price===next)return;
    price=next;
    fill(12,194,172,46,'#0f263d');
    words(98,216,29,white,'$'+price.toFixed(2));
    map.needsUpdate=true;
  };
  return screen;
}

export function fareControl(parent,material){
  parent.position.z=GATE_Z;
  const cases=builder();
  cabinet(cases,-READER.x);cabinet(cases,READER.x);
  barriers(cases);
  fitting(parent,'Turnstile housings',cases,material);
  const rotor=fitting(parent,'Tripod arms',arms(),material);
  rotor.position.set(-.419,.911,0);
  const screen=readerFaces(parent);
  const map=screen.material.map;
  return {
    update(j){
      screen.userData.setPrice(j.station?.fare??FARE);
      const contact=(j.z-GATE_Z)/GATE_CONTACT;
      const angle=!j.hopping && Math.abs(contact)<1?(contact+1)*.5*pitch:0;
      rotor.quaternion.setFromAxisAngle(spindle,angle);
      if(j.tap && !j.tap.read)map.offset.y=j.tap.dir>0?0:-2/3;
      else if(j.exitFare)map.offset.y=-2/3;
      else if(j.entryPaid)map.offset.y=-1/3;
      else if(!(j.inside && contact<1 && map.offset.y===-1/3))map.offset.y=0;
    },
    dispose(){
      map.dispose();screen.material.dispose();screen.geometry.dispose();
    }
  };
}
