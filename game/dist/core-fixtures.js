import * as THREE from './vendor/three.module.min.js';
import {corePhones,cameraPositions} from './core-products.js';
import {ALLOY,OAK,LEAF,wood,chalk,trim,iron} from './core-materials.js';

function phone(kit,t){
  const {m,shade,screens}=kit,[da,db]=t.face;
  const i=corePhones.findIndex(item=>item.sku===t.more.sku);
  const {color,size:k,lenses}=corePhones[i];
  const x=t.a,z=-t.b,y=t.y+.092*k,pitch=-.403,heading=Math.atan2(da,-db);
  const cs=Math.cos(pitch),sn=Math.sin(pitch);
  // The front edge of the display faces the shopper. A white tether runs
  // from the head of each charger to the groove down the centre of the table.
  function point(u,v,d){
    const a=v*sn+d*cs;
    return [x-u*db+a*da,y+v*cs-d*sn,z-u*da-a*db];
  }
  function shell(w,h,d,c,f,shift=0){
    const box=new THREE.BoxGeometry(w,h,d);
    box.rotateX(pitch).rotateY(heading).translate(...point(0,0,shift));m.add(box,c,f);
  }
  shade(x,t.y,z,.099,.08);
  m.box(x,t.y+.007,z,.085,.014,.067,0xf6f4ef);
  m.rod([x,t.y+.009,z],point(0,-.006,-.018),.012,trim,ALLOY,.018,6);
  const p=point(0,-.017,-.018);
  m.wire([p,[x-.079*da,t.y+.018,z+.079*db],[x-.18*da,t.y+.003,z+.18*db],[x-.285*da,t.y+.003,z+.285*db]],.0021,chalk,0,5);
  shell(.078*k,.156*k,.01,color,0);
  shell(.075*k,.153*k,.002,0x141416,0,.0054);
  for(let j=0;j<lenses;j++){
    const [a,b]=cameraPositions[j],u=a*k,v=b*k;
    m.rod(point(u,v,-.005),point(u,v,-.009),.008,0x22262c,0,.008,7,true);
  }
  screens.phones[i](...point(0,0,.00665),.071*k,.145*k,heading,pitch);
  const label=point(.095,-.081,.039);
  screens.cards[i](label[0],t.y+.003,label[2],.1,.069,heading,-Math.PI/2);
}

function device(kit,x,y,z,side,type,i){
  const {m,screens,shade}=kit;
  const angle=side<0?Math.PI:0;
  if(type==='watches'){
    const band=[0x6e809c,0xff986f,0x2d3731,0x9284b9,0xf3efe4][i%5];
    m.box(x,y+.017,z,.236,.034,.22,chalk);
    for(const a of [-.051,.051]){
      m.turn([[.038,-.014],[.042,-.014],[.042,.014],[.038,.014],[.038,-.014]],band,0,12,[x+a,y+.079,z],[1,0,0]);
      m.box(x+a,y+.106,z+.031*side,.042,.051,.016,iron,ALLOY,-side*.49);
      m.box(x+a,y+.11,z+.038*side,.037,.047,.009,0x191923,0,-side*.49);
      m.box(x+a,y+.114,z+.044*side,.022,.007,.004,0xffba65,0,-side*.49);
    }
  }else{
    const notebook=type==='laptops',w=notebook?.364:.272,h=notebook?.232:.19,pitch=notebook?-.256:-.51;
    const u=z-(notebook?.115:.024)*side,v=y+h*.5+(notebook?.012:.002);
    shade(x,y,z,w,.25);
    if(notebook){
      m.box(x,y+.009,z,w,.017,.235,i%2?0x91989d:0xd9d9da,ALLOY);
      m.box(x,y+.019,z-side*.042,.323,.003,.129,0x3b3c40);
      for(let j=-2;j<=2;j++)m.box(x,y+.021,z-side*(.043+j*.022),.31,.001,.002,0x989899);
      m.box(x,y+.018,z+side*.068,.131,.002,.077,0xa7a8ac);
    }else m.box(x,y+.041,z-.081*side,.183,.083,.014,trim,ALLOY,.75*side);
    m.box(x,v,u,w,h,.014,iron,0,side*pitch);
    (notebook?screens.laptop:screens.tablet)(x,v-.008*Math.sin(pitch),u+side*.008*Math.cos(pitch),w-.013,h-.016,angle,pitch);
  }
}

function bench(kit,t){
  const {m,shade}=kit;
  const x=t.a,z=-t.b,y=t.y,w=t.w,d=t.d,top=y+t.h;
  const wide=w>d,type=t.more?.type;
  const desk=t.shape==='serviceDesk',long=wide?w:d;
  shade(x,y,z,w,d);
  m.box(x,top-.048,z,w,.096,d,wood,OAK);
  m.box(x,top-.1,z,w-.038,.018,d-.038,0xad8052,OAK);
  for(const s of [-1,1]){
    const v=s*(long*.5-.073);
    m.box(x+(wide?v:0),y+t.h*.5-.046,z+(wide?0:v),wide?.135:w-.026,t.h-.095,wide?d-.026:.135,wood,OAK);
    m.box(x+(wide?v:0),y+.02,z+(wide?0:v),wide?.118:w-.078,.04,wide?d-.078:.118,0x604931,OAK);
  }
  if(desk){
    m.box(x,y+.39,z,w-.22,.72,d-.24,0xc69361,OAK);
    for(let i=-1;i<=1;i++)m.box(x+i*w*.222,top-.16,z-d*.5+.117,w*.202,.017,.016,iron);
    return;
  }
  m.box(x,top+.001,z,wide?w-.37:.023,.002,wide?.023:d-.37,0x966941,OAK);
  if(type==='phones')return;
  const count=Math.floor(long/.656);
  for(let i=0;i<count;i++)for(const s of [-1,1]){
    const u=(i-(count-1)/2)*.653;
    device(kit,x+(wide?u:s*.23),top,z+(wide?s*.31:u),wide?s:1,type,i);
  }
}

// Grow the crown in small clusters from visible forks. The same seed
// produces identical branches on the next visit to this address.
export function coreTree(kit,x,y,z,seed){
  const {m,shade}=kit,bark=0x806148;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  shade(x,y,z,1.67,1.67);
  m.turn([[.635,0],[.754,.45],[.742,.493],[.671,.494],[.65,.28]],chalk,0,28,[x,y,z]);
  m.rod([x,y+.284,z],[x,y+.399,z],.646,0x544530,0,.671,26,true);
  m.rod([x,y+.35,z],[x+.048,y+2.6,z],.092,bark,0,.033,9);
  const leaves=new THREE.BufferGeometry(),pos=[],normals=[];
  function leaf(a,b,c,width,angle){
    const r=Math.cos(angle)*width,s=Math.sin(angle)*width,h=width*(random()-.33);
    pos.push(a-r,b-h,c-s, a-s*.36,b+width*.42,c+r*.36, a+r,b+h,c+s,
      a+r,b+h,c+s, a+s*.36,b-width*.37,c-r*.36, a-r,b-h,c-s);
    const u=Math.cos(angle+.9),v=Math.sin(angle+.9);
    for(let j=0;j<6;j++)normals.push(u,.72,v);
  }
  for(let i=0;i<19;i++){
    const a=i*2.4+random()*.34,r=.34+.62*random();
    const u=x+Math.cos(a)*r,v=y+2.44+random()*.93+(1-r)*.49,w=z+Math.sin(a)*r;
    const joint=[(u+x*2)/3,v-.86,(w+z*2)/3];
    m.rod([x+.03,v-1.37,z],joint,.029,bark,0,.019,5);
    m.rod(joint,[u,v,w],.019,bark,0,.006,5);
    for(let j=0;j<64;j++){
      const d=.47*Math.cbrt(random()),t=random()*6.28,k=random()*2-1;
      const f=d*Math.sqrt(1-k*k);
      leaf(u+Math.cos(t)*f,v+d*k,w+Math.sin(t)*f,.066+random()*.074,random()*6.28);
    }
    if(i%5===4 || i===18){
      leaves.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      leaves.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
      m.add(leaves,[0x45743e,0x719440,0x8da945,0x355e36][Math.floor(i/5)],LEAF);
      pos.length=normals.length=0;
    }
  }
}

export function coreFixtures(kit,room){
  const {m,shade}=kit;
  let seed=room.finish.seed>>>0;
  for(const t of [...room.things,...room.core.upper]){
    const {a:x,y,b,w,h,d}=t;
    if(t.shape==='phone')phone(kit,t);
    if(t.shape==='coreTree')coreTree(kit,x,y,-b,seed++);
    if(t.shape==='coreTable'||t.shape==='serviceDesk')bench(kit,t);
    if(t.shape==='coreStool'){
      shade(x,y,-b,w,d);
      m.box(x,y+h/2,-b,w,h,d,wood,OAK);
      m.box(x,y+h,-b,w-.011,.013,d-.011,0xd5a373,OAK);
      m.box(x,y+h-.082,-b+d/2,.13,.026,.003,0x7f583b);
    }
  }
}
