import * as THREE from './vendor/three.module.min.js';
import {builder} from './metalwork.js';
import {PLATFORM_ROWS, CAR_ROWS, CAR_FLOOR} from './subway-seating.js';

// Keep the small fittings in the same draw as their support. One geometry
// for each length of bench is shared down both sides of all three cars.
export function fitRows(parent,rows,make,material){
  const parts=new Map(),matrix=new THREE.Matrix4();
  for(const row of rows){
    const count=row.seats.length;
    if(!parts.has(count))parts.set(count,[]);
    parts.get(count).push(row);
  }
  for(const group of parts.values()){
    const geometry=make(group[0]);
    const seats=new THREE.InstancedMesh(geometry,material,group.length);
    seats.name=geometry.name;
    group.forEach(({x,z,heading},i)=>seats.setMatrixAt(i,matrix.makeRotationY(heading).setPosition(x,0,z)));
    parent.add(seats);
  }
}

// The profile travels from the front lip up the seat back. Its end
// plates have their own normals so the silhouette doesn't round off.
function extrusion(m,profile,w,tint,finish=0){
  const edge=sign=>profile.map(([z,y])=>[sign*w/2,y,z]);
  m.loft([edge(-1),edge(1)],tint,finish,false,true);
  const faces=THREE.ShapeUtils.triangulateShape(profile.map(([z,y])=>new THREE.Vector2(y,z)),[]);
  for(const side of [-1,1]){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(edge(side).flat(),3));
    g.setIndex(faces.flatMap(([a,b,c])=>side>0?[a,b,c]:[a,c,b]));
    g.computeVertexNormals();m.add(g,tint,finish);
  }
}

const steel=0xc4cbd2,collar=0x828892;
export function saloonBench({width}){
  const m=builder(), w=width/2;
  const shell=[
    [.209,.337],[.251,.357],[.267,.384],[.268,.433],[.261,.451],
    [.246,.461],[.208,.465],[.116,.46],[-.046,.447],[-.109,.451],
    [-.144,.465],[-.168,.487],[-.183,.522],[-.184,.574],[-.178,.665],
    [-.18,.761],[-.208,.91],[-.218,.928],[-.238,.937],[-.287,.937],
    [-.3,.922],[-.3,.35],[-.238,.336]
  ].map(([z,y])=>[z,y+CAR_FLOOR]);
  extrusion(m,shell,width,0x8baad0,2);
  m.box(0,.965,-.268,width,.021,.08,steel,1);
  m.box(0,.341,-.088,width-.053,.055,.39,0x404855,1);
  for(const x of [-w+.346,w-.346]){
    m.box(x,.245,-.258,.127,.192,.086,0x555861,1);
    m.box(x,.254,-.112,.12,.069,.31,collar,1,-.46);
  }
  for(const side of [-1,1]){
    const x=side*(w+.016);
    // A continuous curved handhold shields each end of the seat.
    const elbow=(path,radius=.019,n=10)=>m.wire(path.map(([z,y])=>[x,y,z]),radius,steel,1,n);
    const bar=(y0,z0,y1,z1,r=.019)=>m.rod([x,y0,z0],[x,y1,z1],r,steel,1,r,9);
    bar(.383,.209,1.369,.209);
    bar(1.679,.015,2.055,-.25);
    elbow([[.209,1.369],[.207,1.426],[.188,1.496],[.147,1.565],[.015,1.679]]);
    elbow([[-.25,2.055],[-.269,2.082],[-.275,2.135],[-.275,2.171]]);
    for(let i=0;i<5;i++){
      const y=.625+i*.175;
      bar(y,.209,y+.149,-.302,.012);
    }
    m.rod([x,.371,.209],[x,.434,.209],.026,collar,1,.026,10,true);
    m.rod([x,2.08,-.266],[x,2.097,-.273],.036,collar,1,.034,10,true);
  }
  const g=m.geometry();
  g.name='Moulded blue subway benches and end rails';
  return g;
}

export function timberBench({width,pitch}){
  const m=builder(),iron=0x313939,wear=0x737268;
  const colours=[0x9d5934,0x98502b,0xb26a3b,0x965032,0xad6233,0x99512d];
  const plank=(z,y,d,h,c,slope=0)=>{
    const b=.006;
    const shape=[[d,-h+b],[d,h-b],[d-b,h],[-d+b,h],[-d,h-b],[-d,-h+b],[-d+b,-h],[d-b,-h]];
    extrusion(m,shape.map(([u,v])=>[z+u+v*slope,y+v-u*slope]),width+.04,c,3);
  };
  for(let i=0;i<6;i++)plank(.245-i*.091,.427,.043,.023,colours[i]);
  for(let i=0;i<5;i++)plank(-.219-i*.013,.571+i*.111,.019,.051,colours[5-i],-.117);
  // The rail underneath carries the planks between the two shoes.
  for(const z of [-.193,.199])m.box(0,.348,z,width-.08,.074,.055,iron,1);
  for(const side of [-1,1]){
    const x=side*.794;
    m.box(x,.042,0,.144,.084,.465,iron,1);
    for(const z of [-.17,.17]){
      m.rod([x,.054,z],[x,.361,z*.62],.041,iron,1,.054,8);
      for(const dx of [-.049,.049])m.rod([x+dx,.084,z],[x+dx,.096,z],.009,wear,1,.009,6,true);
    }
    m.box(x,.37,0,.117,.063,.525,iron,1);
  }
  for(let i=-2;i<=2;i++){
    const x=i*pitch;
    m.box(x,.38,0,.039,.054,.536,iron,1);
    m.box(x,.73,-.286,.04,.667,.04,iron,1,-.117);
    const point=(z,y)=>[x,y,z];
    m.rod(point(.19,.454),point(.19,.617),.018,iron,1);
    m.wire([point(.19,.617),point(.182,.651),point(.157,.674),point(.117,.683),point(.064,.683)],.018,iron,1,8);
    m.rod(point(.064,.683),point(-.254,.683),.018,iron,1);
    for(const z of [-.16,.19])m.rod(point(z,.45),point(z,.465),.024,iron,1,.023,8,true);
    for(let j=0;j<5;j++){
      const z=-.2-j*.013,y=.571+j*.111;
      m.rod(point(z-.003,y),point(z+.006,y),.008,wear,1,.006,6,true);
    }
  }
  const g=m.geometry();
  g.name='Varnished platform benches';
  return g;
}

export function fitSubwaySeats(station,train,material){
  fitRows(station,PLATFORM_ROWS,timberBench,material);
  fitRows(train,CAR_ROWS,saloonBench,material);
}
