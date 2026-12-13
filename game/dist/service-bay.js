import {roomPoint} from './room.js';
import {createPlateMesh} from './vehicle-plates.js';
import {plateFor} from './license-plates.js';
import {Color,MeshBasicMaterial} from './vendor/three.module.min.js';
import {buildVehicle} from './vehicle-generator.js';
import {designFor} from './vehicle-designs.js';

const cars=[
  ['Honda','Accord',2018,'sedan'],['Honda','Civic',2016,'sedan'],['Ford','Mustang',2007,'coupe'],
  ['Mazda','CX-5',2015,'suv'],['Toyota','Camry',2012,'sedan'],
];
const paint=[0x731c1b,0x9aa4aa,0x1c4667,0xebe8db,0x2d363c,0x9d622c,0x304439];
const library=new Map(),tone=new Color();
const rubber=0x222527,inner=0x111619,steel=0x5a6366,rim=0xc3c4bd,bright=0xd6d6cd;

// Service stock and fitted wheels use the same rolled sidewall, inset
// barrel and hubs. A wheel at the bench shows its bead on the back too.
export function serviceWheel(m,at,r,model=0,{car=false,alloy=true}={}){
  const parts=car?20:15;
  function turn(profile,color,tile=5){
    const rings=profile.map(([v,k])=>Array.from({length:parts},(_,i)=>{
      const angle=Math.PI*2*i/parts;
      return at(k*r*Math.sin(angle),v*r,k*r*Math.cos(angle));
    }));
    m.skin(rings,color,tile,false);
  }
  const bead=[[-.323,.591],[-.363,.785],[-.337,.943],[-.259,1]];
  turn([...bead,[.259,1],[.337,.943],[.363,.785],[.323,.591],[-.323,.591]],rubber,4);
  turn([[.36,.772],[.368,.822],[.359,.853]],0x383b3b,4);
  if(car)turn([[-.343,.64],[-.355,.74],[-.344,.86]],0x1c1f20,4);
  for(let i=-1;i<=1;i++)turn([[i*.163-.016,1.002],[i*.163+.016,1.002]],inner,4);
  if(!alloy)return;
  const silver=model%3===1?0x888e92:rim;
  turn([[.165,0],[.182,.615]],inner,5);
  turn([[.218,.27],[.219,.501]],steel);
  turn([[.202,.542],[.333,.544],[.361,.563],[.357,.641],[.228,.632]],silver);
  turn([[.197,.186],[.296,.206],[.339,.159],[.351,0]],silver);
  const spokes=model%4===1?7:model%4===2?6:5;
  const radial=(angle,k,d)=>at(Math.sin(angle)*k*r,d*r,Math.cos(angle)*k*r);
  for(let i=0;i<spokes;i++){
    const a=i*Math.PI*2/spokes;
    const spin=model%2===1?-.15:.111;
    const ring=(k,b,w,v)=>[radial(b-w,k,v-.069),radial(b+w,k,v-.069),radial(b+w,k,v),radial(b-w,k,v)];
    m.skin([ring(.125,a,.411,.353),ring(.245,a,.167,.337),ring(.556,a+spin,.086,.341)],silver,5);
    if(car || model%3===0){
      m.skin([ring(.242,a,.115,.335),ring(.537,a-.187,.054,.311)],silver,5);
      m.rod(radial(a,.117,.329),radial(a,.117,.362),r*.027,inner,5,r*.029,5);
    }
  }
  turn([[.362,0],[.362,.08]],model%2?inner:0x853229);
}

function bodyFor(model){
  if(library.has(model))return library.get(model);
  const spec=designFor(...cars[model]);
  const {body,lamps,plates}=buildVehicle(spec.design);
  const cache={wheels:spec.wheels,body,lamps,plates};
  library.set(model,cache);
  return cache;
}

// Keep the shell rigid on a skewed lot. The forward axis follows the
// service lane, with the transverse axis perpendicular to it in world space.
export function garageFrame(room,t){
  const k=room.skew||0,s=Math.hypot(1,k),into=t.face[1],right=room.right??(room.tx*room.nz-room.tz*room.nx>0?1:-1);
  return (x,y,z)=>[t.a-into*right*s*x,t.b+into*(z+k*right*x)/s,y+t.more.level];
}

// Derive a work station from an axle, never from a guessed wheelbase.
// A shift at a counter or a parked cart can make one side inaccessible.
export function staffWheel(r,t){
  const {wheels}=designFor(...cars[t.more.model]),point=garageFrame(r,t);
  const side=t.face[1]*r.right*t.more.wall,hub=wheels.x+.359*wheels.radius;
  const reach=t.more.level<.41?.619:.552;
  for(const z of [wheels.front,wheels.rear]){
    const [a,b]=point(side*(hub+reach),wheels.radius,z);
    if(Math.abs(a)>r.half-.428 || b<.48||b>r.depth-.48)continue;
    if(r.people.some(p=>Math.hypot(a-p.a,b-p.b)<.961))continue;
    if(r.things.some(q=>q.solid && Math.abs(a-q.a)<q.w*.5+.276 && Math.abs(b-q.b)<q.d*.5+.276))continue;
    const [u,v,h]=point(side*hub,wheels.radius,z);
    r.staff(a,b,r.skew?(u-a)/reach:t.more.wall,(v-b)/reach);
    const spot=r.people.at(-1);
    spot.role='mechanic';
    spot.wheel={a:u,b:v,h,radius:wheels.radius};
    return;
  }
}

function lacquer(m,project,body,lamps,enamel){
  const {data,index}=body;
  m.indexed(data,index,project,i=>{
    if(data.aPaintWeight[i/3])return [enamel,15];
    const c=tone.fromArray(data.color,i).getHex();
    const [rough,metal]=[data.aFinish[i],data.aFinish[i+1]];
    return [c,rough<.095?16:metal>.57?5:rough>.59?4:6];
  });
  m.indexed(lamps.data,lamps.index,project,i=>[tone.fromArray(lamps.data.color,i).multiplyScalar(.416).getHex(),16]);
}

function chassis(m,point,wheels){
  const {front,rear}=wheels;
  const join=(x,y,z,x1,y1,z1,r,tone)=>m.rod(point(x,y,z),point(x1,y1,z1),r,tone);
  for(const z of [front,rear]){
    join(-.771,.317,z,.771,.317,z,.063,steel);
    join(-.465,.198,z,.465,.198,z,.079,inner);
    for(const s of [-1,1]){
      for(const k of [-1,1])join(s*.666,.28,z,s*.399,.165,z+.224*k,.031,rubber);
      join(s*.591,.247,z,s*.62,.591,z,.039,inner);
    }
  }
  for(const s of [-1,1])join(s*.582,.205,front,s*.582,.205,rear,.043,steel);
  join(.138,.157,front,.138,.153,rear-.39,.041,0x887d6b);
  join(.138,.164,rear-.004,.138,.164,rear-.417,.105,steel);
  join(.138,.149,rear-.441,.368,.158,rear-.664,.041,0x887d6b);
}

function twoPost(m,t,lift,finish){
  const {a,b}=t;
  for(const s of [-1,1]){
    const x=a+s*1.306,h=2.705;
    for(const edge of [-1,1]){
      m.box(x,b+edge*.143,.251,.049,h,.047,finish.second,5);
      m.box(x,b+edge*.172,.156,.013,.577,h-.797,bright,5);
      for(let j=0;j<5;j++)m.box(x,b+edge*.18,.134,.01,.028,h-.752+j*.107,rubber,4);
    }
    m.box(x,b,.239,.268,h,.047,finish.second,5);
    m.box(x-s*.113,b,.032,.192,h-.085,.09,rubber,5);
    m.box(x-s*.121,b,.045,.061,h-.088,.09,steel,5);
    m.box(x,b,.481,.524,.054,0,steel,5);
    m.box(x,b,.258,.33,.049,h+.053,rubber,4);
    for(const i of [-1,1])for(const j of [-1,1])
      m.lathe(x+i*.181,b+j*.197,[[.053,.024],[.077,.022]],rim,5,6);
    const y=lift-.01;
    m.box(x-s*.163,b,.144,.307,.538,y-.091,finish.accent,5);
    for(const k of [-1,1]){
      const toe=[a+s*.644,b+k*.876];
      m.rod([x-s*.152,b+k*.065,y],[...toe,y],.069,finish.accent,5,.053,6);
      m.lathe(...toe,[[y-.058,.057],[y+.069,.057],[y+.079,.091],[y+.174,.091]],inner,4);
    }
    if(s!==t.more.wall){
      m.box(x,b-.207,.215,.138,.359,1.155,inner,4);
      for(const [i,color] of [0xc23930,0x31a560].entries())m.rod([x,b-.271,1.281+i*.097],[x,b-.303,1.281+i*.097],.034,color,11);
      m.rod([x,b-.196,1.51],[x,b-.196,2.622],.018,rubber,4);
    }
  }
}

function tracks(m,t,lift,finish){
  const {a,b}=t;
  for(const s of [-1,1]){
    const x=a+s*.779;
    m.box(x,b,.631,4.422,.048,lift-.048,steel,5);
    for(const k of [-1,1]){
      m.box(x+k*.303,b,.037,4.431,.099,lift-.083,finish.second,5);
      m.box(x,b+1.237*k,.418,.474,lift-.046,0,inner,4);
      m.box(x,b+1.237*k,.516,.545,.057,.006,steel,5);
      m.rod([x,b+k*.703,.061],[x,b-k*.642,lift-.04],.058,finish.accent,5);
      m.rod([x,b-k*.694,.061],[x,b+k*.65,lift-.04],.051,finish.second,5);
      const u=b+2.207*k,v=b+2.645*k;
      m.quad([x-.316,u,lift],[x+.316,u,lift],[x+.316,v,.027],[x-.316,v,.027],finish.second,5);
      for(let j=0;j<9;j++){
        const w=(j+.5)/9,z=u+(v-u)*w,h=lift+(.027-lift)*w;
        m.rod([x-.317,z,h],[x+.317,z,h],.011,steel,5);
      }
    }
  }
}

export function serviceBay(m,t,room){
  const {model,level,style}=t.more,f=room.finish;
  const {body,lamps,wheels}=bodyFor(model);
  const project=garageFrame(room,t),enamel=paint[(f.seed>>>14)%paint.length];
  lacquer(m,project,body,lamps,enamel);
  chassis(m,project,wheels);
  for(const s of [-1,1])for(const z of [wheels.front,wheels.rear]){
    const point=(u,v,h)=>project(s*(wheels.x+v),wheels.radius+h,z+s*u);
    serviceWheel(m,point,wheels.radius,model,{car:true});
  }
  if(style==='posts')twoPost(m,t,level,f);
  else tracks(m,t,level,f);
}

// Both workshop plates share the artwork and glyphs of street traffic.
// Transform the eight corners into room space for the storefront clipping
// plane. The room owns its own lighting material, never the shared plates.
export function bayTags(room,y,mask){
  const t=room.finish.bay,project=garageFrame(room,t);
  const id='bay-'+room.finish.seed,year=cars[t.more.model][2];
  const mesh=createPlateMesh(bodyFor(t.more.model),plateFor({id,identity:{year}}));
  const {position:p}=mesh.geometry.attributes;
  for(let i=0;i<p.count;i++){
    const [a,b,h]=project(p.getX(i),p.getY(i),p.getZ(i));
    const [x,z]=roomPoint(room,a,b);
    p.setXYZ(i,x,y+h,z);
  }
  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingSphere();
  const shared=mesh.material;
  mesh.material=new MeshBasicMaterial({map:shared.map,fog:false});
  mesh.material.onBeforeCompile=(shader,renderer)=>{
    shared.onBeforeCompile(shader,renderer);
    mask?.(shader,renderer);
  };
  mesh.material.customProgramCacheKey=()=>mask?'garage-plate-window':'garage-plate-interior';
  return mesh;
}
