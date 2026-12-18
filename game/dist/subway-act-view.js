import * as THREE from './vendor/three.module.min.js';
import {builder} from './metalwork.js';
import {PAN_FRONT,PAN_ROWS,PAILS,drumPoint,malletAt} from './subway-score.js';
import {tipAt,tipDuration} from './subway-tip.js';
import {cascade,cupAt} from './subway-motion.js';

const steel=0x9eacb1,rim=0xdce2df,black=0x202430,brass=0xd89a3d;
const red=0xbb3828,blue=0x26768a,cream=0xefe2c1;
const up=new THREE.Vector3(0,1,0);

function stage(m){
  // Freestanding fabric banner, a folding trolley and a shallow open case.
  for(const s of [-1,1]){
    m.box(.831*s,.021,-.529,.074,.036,.539,black);
    m.rod([.831*s,.02,-.529],[.831*s,2.55,-.529],.016,steel);
    m.box(.831*s,1.24,-.529,.047,.143,.049,black);
    for(const h of [1.94,2.47]){
      m.rod([s*.718,h,-.497],[s*.83,h,-.529],.009,cream);
      m.rod([s*.718,h,-.512],[s*.718,h,-.482],.023,brass,0,.023,12,true);
    }
  }
  m.box(0,2.204,-.515,1.506,.624,.015,black);
  for(const s of [-1,1]){
    m.rod([.747+.128*s,.089,-.24],[.747+.128*s,.998,-.24],.014,steel);
    m.rod([.747+.143*s,.093,-.24],[.747+.199*s,.093,-.24],.08,black,0,.079,14,true);
    m.box(.747,.315+s*.153,-.062,.431,.022,.366,black);
    m.box(.747+s*.193,.327,.099,.021,.442,.045,black);
  }
  m.box(.747,.97,-.24,.278,.052,.049,black);
  m.box(.747,.327,-.078,.422,.521,.326,0x555239);
  m.box(.747,.6,-.077,.43,.061,.347,0x41452f);
  m.box(0,.061,1.039,.764,.117,.419,black);
  m.box(0,.124,1.039,.729,.016,.394,0x762844);
  m.box(0,.258,.825,.761,.304,.041,black,0,-.186);
  m.box(0,.26,.849,.703,.243,.027,0x923656,0,-.186);
  for(const s of [-1,1]){
    m.box(s*.254,.082,1.255,.059,.045,.021,brass);
    m.rod([s*.082,.071,1.236],[s*.082,.071,1.289],.013,steel);
  }
  m.rod([-.093,.071,1.294],[.093,.071,1.294],.018,black);
  for(let i=0;i<5;i++){
    const bill=new THREE.BoxGeometry(.151,.002,.067);
    m.add(bill.rotateY(i*1.72).translate(-.244+i*.116,.135+.002*i,1.014+.074*Math.cos(3.4*i)),i%2?0xb7caa1:0x83ab88);
  }
  for(let i=0;i<9;i++){
    const x=.288*Math.cos(i*1.93),z=1.033+.142*Math.sin(i*1.063);
    m.rod([x,.135,z],[x,.144,z],.014,i%3?steel:brass,0,.014,9,true);
  }
}

function steelpan(m){
  const z=PAN_FRONT;
  for(const s of [-1,1]){
    m.rod([s*.342,.014,z],[s*.342,.979,z],.016,steel);
    m.rod([s*.346,.95,z],[s*.297,.911,z],.016,black);
    m.rod([s*.339,.026,z-.242],[s*.339,.026,z+.242],.019,steel);
    for(const side of [-1,1])m.box(s*.339,.025,z+side*.239,.062,.051,.088,black);
    m.rod([s*.345,.768,z],[s*.345,.55,z],.026,black);
    m.rod([s*.342,.727,z],[0,.448,z],.014,steel);
  }
  m.rod([-.335,.448,z],[.335,.448,z],.019,steel);
  m.turn([[.31,.595],[.317,.619],[.317,.932],[.307,.935],[.304,.625],[.31,.595]],blue,0,44,[0,0,z]);
  for(const [yy,h,c] of [[.613,.02,steel],[.676,.015,brass],[.703,.013,cream],[.858,.014,brass],[.94,.03,rim]]){
    m.turn([[.317,yy],[.324,yy+.005],[.323,yy+h],[.311,yy+h]],c,1,44,[0,0,z]);
  }
  m.turn([[.314,.96],[.28,.957],[.236,.929],[.171,.892],[.09,.863],[0,.852]],steel,1,44,[0,0,z]);
  for(const sign of [-1,1])for(let k=0;k<PAN_ROWS.length;k++){
    const [x,y,v]=drumPoint('pan',sign,k);
    const face=new THREE.SphereGeometry(.056,13,8).scale(.958,.227,1.035);
    face.rotateZ(Math.atan(x*2.7)).rotateX(-Math.atan((v-z)*2.7)).translate(x,y-.029,v);
    m.add(face,k%2?rim:0xc5d3da);
  }
}

function bucketKit(m){
  for(const sign of [-1,1])for(let i=0;i<3;i++){
    const [x,z,h]=PAILS[i],at=sign*x,b=h-.012;
    if(i===2){
      m.rod([at,.025,z],[at,b-.01,z],.014,steel);
      m.rod([at,.002,z],[at,.026,z],.112,black,0,.11,16,true);
      m.turn([[0,-.037],[.137,-.046],[.138,-.035],[.051,-.013],[.028,.004],[0,.003]],brass,1,26,[at,b,z]);
      m.rod([at,b,z],[at,b+.036,z],.012,black,0,.013,10,true);
      continue;
    }
    const r=i?.111:.135;
    for(let stack=0;stack<2;stack++){
      const bottom=stack?b*.49:.014,top=stack?b:b*.49;
      m.turn([[r,bottom],[r*.919,top-.014],[r*.89,top],[0,top]],stack?sign>0?cream:0xe97933:i?0x353b47:blue,0,27,[at,0,z]);
      for(const y of [bottom+.024,bottom+.047,top-.025]){
        m.turn([[r-.009,y],[r+.004,y+.006],[r+.003,y+.016],[r-.007,y+.018]],stack?0xbfc1bd:black,0,27,[at,0,z]);
      }
      m.wire([[at-r,bottom+.06,z],[at-r*.96,bottom+.177,z+r*.774],[at,bottom+.193,z+r*1.14],[at+r*.96,bottom+.177,z+r*.774],[at+r,bottom+.06,z]],.004,steel,1,13);
      m.box(at,bottom+.193,z+r*1.141,.086,.02,.022,black);
    }
  }
}

function freshMesh(group,geometry,material,name){
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name=name;group.add(mesh);
  return mesh;
}

function banner(parent){
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=308;
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const plane=freshMesh(parent,new THREE.PlaneGeometry(1.48,.59),new THREE.MeshBasicMaterial({map:tex}),'Sessions banner');
  plane.position.set(0,2.204,-.501);
  return a=>{
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=a.kind==='pan'?'#125266':'#88223e';ctx.fillRect(0,0,768,308);
    for(let i=0;i<7;i++){
      ctx.fillStyle=['#eea630','#f2dbc6','#ef6755','#eb9b31'][i%4];
      ctx.fillRect(75,64+i*28,51+57*Math.sin(1.3*i)**2,15);
    }
    ctx.fillStyle='#ffdb7b';ctx.font='bold 31px Arial';ctx.fillText('C I T Y   S E S S I O N S',215,84);
    ctx.fillStyle='#fffaf0';ctx.font='bold 77px Arial';ctx.fillText(a.billed,207,177,509);
    ctx.font='bold 32px Arial';ctx.fillText(a.kind==='pan'?'STEEL PAN  /  LIVE':'BUCKET SET  /  LIVE',215,244);
    tex.needsUpdate=true;
  };
}

function setup(parent,kind,material,fittings){
  const group=new THREE.Group();
  group.name='Subway performance · '+kind;
  parent.add(group);
  const m=builder();
  let step,book;
  if(kind==='pan' || kind==='pails'){
    stage(m);
    if(kind==='pan')steelpan(m);
    else bucketKit(m);
    // Polished instrument faces share the train's metal finish and
    // strip reflections. The moving mallets stay in the performer frame.
    const stageMesh=new THREE.InstancedMesh(m.geometry(),fittings,1);
    stageMesh.name='Instrument and case';
    group.add(stageMesh);
    book=banner(group);
    const mallet=builder(),length=kind==='pan'?.279:.321;
    mallet.rod([0,-.073,0],[0,length,0],.013,0xefbe7c,0,.009,10,true);
    mallet.rod([0,-.059,0],[0,.064,0],.014,black,0,.014,9);
    mallet.rod([0,length-.029,0],[0,length+.012,0],.015,kind==='pan'?red:cream,0,.012,12,true);
    const geometry=mallet.geometry(),direction=new THREE.Vector3();
    const sticks=['l','r'].map(s=>freshMesh(group,geometry,material,'Mallet '+s));
    step=a=>{
      for(const [i,stick] of sticks.entries()){
        const {tip,grip}=malletAt(a.score,a.time,i?-1:1);
        stick.position.fromArray(grip);
        stick.quaternion.setFromUnitVectors(up,direction.fromArray(tip).sub(stick.position).normalize());
      }
    };
  }else if(kind==='juggle'){
    // An upturned cap at the unused door keeps the aisle clear.
    m.turn([[.02,.002],[.089,.021],[.122,.116],[.113,.119],[.106,.108],[.071,.024],[0,.021]],0x243c59,0,24,[.241,0,.276]);
    m.add(new THREE.SphereGeometry(.1,12,8).scale(.87,.079,1.1).translate(.241,.109,.421),0x213e63);
    m.turn([[.122,.093],[.124,.114],[.112,.122],[.107,.115]],cream,0,24,[.241,0,.276]);
    freshMesh(group,m.geometry(),material,'Tip cap');
    const balls=[0xf9442f,0x2197ff,0xffd120].map((tone,i)=>{
      const ball=builder();
      ball.add(new THREE.SphereGeometry(.036,14,10),tone);
      ball.turn([[.035,-.007],[.0364,-.004],[.0364,.004],[.035,.007]],cream,0,14);
      return freshMesh(group,ball.geometry(),material,'Cascade '+i);
    });
    step=a=>{
      const {balls:positions}=cascade(a);
      for(let i=0;i<3;i++){
        balls[i].position.fromArray(positions[i]);
        balls[i].rotation.z=(i+1)*1.3+(a.elapsed||0)*7.1*(a.juggling||0);
      }
    };
  }else{
    m.turn([[0,-.059],[.031,-.059],[.045,.072],[.041,.074],[.027,-.016],[0,-.016]],cream,0,20);
    m.turn([[.034,-.032],[.039,.002],[.041,.028]],0xb07b4e,0,20);
    m.turn([[.042,.066],[.047,.069],[.046,.073],[.041,.074]],rim,0,20);
    const cup=freshMesh(group,m.geometry(),material,'Paper cup');
    step=a=>cup.position.fromArray(cupAt(a));
  }
  const note=builder();
  note.box(0,0,0,.15,.002,.065,0x7f9c73);
  note.box(0,.0014,0,.137,.001,.052,0xc1cca5);
  note.rod([0,.001,0],[0,.003,0],.014,0x678a6a,0,.014,10,true);
  const gift=freshMesh(group,note.geometry(),material,'One dollar');
  gift.rotation.set(.037,.62,kind==='change'?1.45:.032);
  let current;
  return {group,pose(actor){
    const a=actor.act;
    if(a!==current){
      current=a;
      group.position.set(actor.localX,actor.aboard?.015:0,actor.localZ);
      group.rotation.y=actor.localHeading;
      book?.(a);
    }
    step(a);
    gift.visible=a.tipped && a.ack<=3.51-tipDuration(a.kind);
    if(gift.visible)gift.position.fromArray(tipAt(a));
  }};
}

// Only one act on each side of the open doors. Create its props when
// first booked and reuse them on later visits, even after a transfer.
export function subwayActView(station,train,lamps,fittings){
  const kit=lamps.apply(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.14}));
  const cache=new Map();
  function show(parent,actor){
    if(!actor || !parent.visible)return;
    const key=(actor.aboard?'car/':'platform/')+actor.act.kind;
    if(!cache.has(key))cache.set(key,setup(parent,actor.act.kind,kit,fittings));
    const item=cache.get(key);
    item.group.visible=true;
    if(item.group.layers.mask!==parent.layers.mask)item.group.traverse(m=>{m.layers.mask=parent.layers.mask;});
    item.pose(actor);
  }
  return {
    update(platform,car){
      for(const row of cache.values())row.group.visible=false;
      show(station,platform);show(train,car);
    },
    dispose(){
      const geometry=new Set();
      for(const {group} of cache.values()){
        group.traverse(m=>{
          if(!m.isMesh)return;
          geometry.add(m.geometry);
          if(m.isInstancedMesh){m.dispose();return;}
          if(m.material!==kit){m.material.map.dispose();m.material.dispose();}
        });
        group.removeFromParent();
      }
      for(const g of geometry)g.dispose();
      kit.dispose();
      cache.clear();
    }
  };
}
