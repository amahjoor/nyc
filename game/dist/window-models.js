// Furnished, non-enterable windows. Each room has a small 3D model,
// shared across the city. X goes across the window, Y up from the floor,
// Z into the building. The facade supplies actual dimensions in metres.
// Walk-in stores and their moving actors have their own geometry.
import {WINDOW_WIDTH_BITS} from './window-display.js';
import * as THREE from './vendor/three.module.min.js';

import {PAINT,METAL,WOOD,LIGHT,BOOKS,LABELS,FRAME,ROUND,walnut,oak,gilt,dark,ivory,fabric} from './window-materials.js';
import {salonWindow} from './window-services.js';
import {baseWalls,tradeModels} from './window-trades.js';
export const WINDOW_MODEL_COUNT=baseWalls.length+tradeModels.length;

export function windowModel(id){
  let seed=(id+1)*135791;
  const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const parts=[];
  function solid(x,y,z,w,h,d,color,finish=PAINT){
    const lo=[Math.max(0,x-w/2),Math.max(0,y),Math.max(.001,z-d/2)];
    const hi=[Math.min(1,x+w/2),Math.min(1,y+h),Math.min(1,z+d/2)];
    if(hi[0]>lo[0] && hi[1]>lo[1] && hi[2]>lo[2])parts.push({lo,hi,color,finish});
  }
  function oval(x,y,z,w,h,d,color,finish=PAINT){
    solid(x,y-h/2,z,w,h,d,color,finish+ROUND);
  }
  // A tapered elliptical section. The two end radii share the same
  // aspect ratio. Encode slope alongside the material in the fourth
  // component so these have the same bounds and storage as a box.
  function turned(x,y,z,w,h,d,ratio,color,finish=PAINT){
    const code=Math.max(1,Math.round(ratio*64));
    solid(x,y,z,w,h,d,color,finish+16*code);
  }
  function coat(x,z,base,shade,lining,skirt){
    const y=base;
    // A fabric-covered dress form on a thin brass upright.
    turned(x,y,z,.092,.009,.08,.86,dark);
    turned(x,y+.008,z,.012,.252,.012,.88,gilt,METAL);
    turned(x,y+.231,z,.047,.319,.042,.8,ivory);
    turned(x,y+.541,z,.039,.016,.035,.84,gilt,METAL);
    oval(x,y+.563,z,.012,.02,.013,gilt,METAL);
    if(skirt){
      turned(x,y+.114,z,.121,.218,.093,.56,shade);
      turned(x,y+.123,z,.12,.003,.092,1,lining);
    }else{
      for(const s of [-1,1])turned(x+s*.021,y+.063,z,.035,.251,.058,1.32,lining);
      turned(x,y+.24,z,.1,.099,.076,.78,shade);
    }
    turned(x,y+.329,z,.112,.15,.085,1.42,shade);
    turned(x,y+.479,z,.112,.034,.085,.41,shade);
    turned(x,y+.499,z,.06,.021,.053,.86,lining);
    for(const s of [-1,1]){
      const a=x+s*.059;
      turned(a,y+.234,z,.025,.244,.051,1.41,shade);
      turned(a,y+.24,z,.026,.008,.052,1,lining);
      oval(a,y+.468,z,.037,.049,.056,shade);
      turned(x+s*.04,y+.299,z-.023,.018,.028,.014,1,shade);
      for(let i=0;i<5;i++){
        const spread=.008+i*.0041;
        solid(x+s*spread,y+.401+i*.019,z-.041,.011,.021,.008,lining);
      }
    }
    turned(x,y+.333,z,.082,.014,.065,1,lining);
    for(let j=0;j<4;j++)oval(x,y+.354+.023*j,z-.041,.006,.009,.007,gilt,METAL);
  }
  function rail(x,z,start,width,back){
    const hang=back?.643:.582;
    solid(x,hang,z,width,.006,.007,gilt,METAL);
    for(const s of [-1,1])solid(x+s*(width*.5-.008),start,z,.007,hang-start+.013,.008,gilt,METAL);
    const count=Math.floor(width/.027);
    for(let j=0;j<count;j++){
      const a=x+(j-(count-1)*.5)*(width-.057)/(count-1);
      const h=.245+next()*.114;
      const tone=fabric[(j%7+Math.floor(j*.315))%fabric.length];
      solid(a,hang-.06,z,.003,.061,.004,gilt);
      turned(a,hang-h-.03,z,.024,h,.128,.69,tone);
      turned(a,hang-.035,z,.019,.017,.094,.13,tone);
      solid(a,hang-h+.01,z-.063,.015,.005,.005,walnut);
    }
  }
  function pendant(x,z,base=.737,size=.072){
    solid(x,base,z,.0027,1-base,.0027,0x332b20);
    solid(x,base+.036,z,.018,.038,.018,gilt,METAL);
    oval(x,base,z,size,.086,size,id===14?0xdef6ff:0xffe2a5,LIGHT);
    oval(x,base+.014,z,size+.004,.068,size+.004,id%2?dark:gilt,METAL);
  }
  function millwork(x,z,w,d,h,paint=walnut){
    solid(x,.023,z,w-.018,h-.044,d-.018,paint,WOOD);
    solid(x,0,z,w-.047,.025,d-.038,dark);
    solid(x,h-.026,z,w,.026,d,ivory);
    solid(x,.036,z,w-.015,.012,d-.013,gilt,METAL);
  }
  function table(x,z,w,d,h=.295){
    solid(x,h-.02,z,w,.02,d,oak,WOOD);
    for(const side of [-1,1])for(const end of [-1,1])
      solid(x+side*(w*.5-.015),0,z+end*(d*.5-.015),.016,h-.02,.016,walnut);
  }
  function stool(x,z,h=.22,color=0x8c4126){
    turned(x,0,z,.09,.014,.09,.78,dark);
    turned(x,.01,z,.053,.032,.053,.3,gilt,METAL);
    solid(x,0,z,.014,h,.014,gilt,METAL);
    turned(x,.076,z,.079,.006,.079,1,0x412817,METAL);
    oval(x,h,z,.101,.043,.101,color);
  }
  function plant(x,z,h,base=0,bloom=false){
    const scale=Math.min(.12,h*.32);
    turned(x,base,z,scale*.85,h*.32,scale*.85,1.38,id%2?ivory:0x955948);
    turned(x,base+h*.267,z,scale*.93,h*.057,scale*.93,1,0x663b2f);
    for(let i=0;i<9;i++){
      const a=i*2.4,r=.21*Math.sqrt(i)*scale;
      const px=x+Math.sin(a)*r,pz=z+Math.cos(a)*r;
      const top=base+h*(1-i*.041-next()*.11);
      oval(px,(base+h*.27+top)/2,pz,scale*.46,top-base-h*.27,scale*.5,[0x406238,0x658139,0x274837][i%3]);
      if(bloom)oval(px,top,pz,scale*.48,h*.168,scale*.54,[0xffcf55,0xffcabb,0xde4758,0xfdeed4][(i+Math.round(x*8))%4]);
    }
  }
  function picture(x,y,z,w,h,color){
    solid(x,y,z,w,h,.018,walnut);
    solid(x,y+.013,z-.011,w-.018,h-.026,.008,ivory);
    solid(x,y+.043,z-.017,w-.046,h-.086,.006,color,FRAME);
  }
  function bottle(x,y,z,h,color){
    turned(x,y,z,.019,h*.715,.019,1,color);
    turned(x,y+.712*h,z,.019,h*.081,.019,.44,color);
    turned(x,y+.28*h,z,.020,h*.32,.020,1,ivory);
    solid(x,y+.765*h,z,.009,h*.235,.009,color);
    solid(x,y+.895*h,z,.01,h*.105,.01,gilt,METAL);
  }
  function shoe(x,y,z,w,accent){
    oval(x,y+.011,z,w,.022,.065,ivory);
    oval(x,y+.025,z,w*.97,.04,.06,accent);
    solid(x-w*.24,y+.022,z,w*.4,.043,.048,accent);
    solid(x-w*.067,y+.039,z-.018,w*.24,.009,.024,ivory);
  }
  // Stock against the side walls. Books, bottles and folded garments
  // share the joinery but each has its own shelf height and depth.
  function shelf(x,z,levels,length,type){
    const side=x<.5?-1:1,step=.642/levels;
    solid(x+side*.042,.018,z,.016,.68,length,walnut,WOOD);
    for(const end of [-1,1])solid(x,.012,z+end*length*.5,.11,.694,.015,oak,WOOD);
    for(let i=0;i<=levels;i++){
      const y=i*step+.034;
      solid(x,y,z,.118,.014,length,oak,WOOD);
      if(i<levels)solid(x-side*.008,y+.014,z,.078,step*.74,length*.96,
        fabric[(id+i)%fabric.length],type);
    }
  }
  function backRack(x,w,count,type){
    solid(x,.03,.978,w,.717,.034,dark);
    for(let i=0;i<count;i++){
      const y=.052+i*.66/count;
      solid(x,y,.914,w,.016,.119,oak,WOOD);
      solid(x,y+.016,.91,w-.021,.526/count,.079,fabric[(id+i+1)%7],type);
    }
    solid(x,.721,.916,w,.027,.132,walnut,WOOD);
  }
  const trade=tradeModels[id-baseWalls.length];
  if(trade){
    trade.build({solid,oval,turned,coat,rail,pendant,millwork,table,stool,plant,picture,bottle,shoe,shelf,backRack,next});
    return {wall:trade.wall,floor:trade.floor,parts};
  }
  if(id===0){
    for(const s of [-1,1]){
      const x=.5+s*.294;
      millwork(x,.265,.205,.19,.076,walnut);
      coat(x,.267,.076,s===1?0xae815d:0x25344a,s===1?0x4b2d25:0xc5b8a9,s===1);
      rail(x,.848,.095,.375,true);
      millwork(x,.846,.373,.201,.091);
      pendant(x,.425,.862,.061);
    }
    table(.498,.425,.323,.215,.236);
    for(let i=0;i<5;i++){
      const col=fabric[(i+4)%fabric.length];
      solid(.432,.236+i*.017,.41,.134,.016,.126,col);
      solid(.432,.237+i*.017,.358,.013,.014,.023,0xdbccbb);
    }
    for(let i=0;i<3;i++)solid(.574,.236+i*.018,.442,.091,.016,.122,fabric[4-i]);
    plant(.538,.561,.328,.236,true);
    picture(.497,.321,.948,.206,.402,0x39312c);
    for(const z of [.36,.72]){
      solid(.5,.968,z,.852,.025,.021,dark);
      for(let i=0;i<4;i++){
        const x=.083+.276*i;
        turned(x,.903,z,.028,.073,.028,1,dark);
        turned(x,.901,z,.024,.003,.024,1,ivory,LIGHT);
      }
    }
  }else if(id===1){
    backRack(.53,.758,4,LABELS);
    millwork(.386,.421,.608,.19,.233);
    for(let i=0;i<2;i++){
      const y=.245+i*.095;
      solid(.386,y,.419,.592,.009,.18,gilt,METAL);
      for(let j=0;j<9;j++)oval(.126+j*.065,y+.032,.394,.059,.054,.116,i%2?0xebac58:0xb46631);
    }
    for(const x of [.097,.675])solid(x,.228,.372,.009,.233,.012,gilt,METAL);
    solid(.386,.438,.419,.592,.009,.18,ivory);
    for(const x of [.16,.381,.605])pendant(x,.409,.69);
    table(.823,.695,.213,.259);
    plant(.867,.711,.267,.295);
  }else if(id===2){
    for(const x of [.057,.943])shelf(x,.53,5,.76,BOOKS);
    for(const x of [.25,.503,.755])backRack(x,.246,6,BOOKS);
    table(.49,.334,.45,.22);
    for(let i=0;i<5;i++)solid(.324+i*.081,.296,.332,.073,.039+.07*next(),.135,fabric[i],BOOKS);
    for(const z of [.29,.705])pendant(.47,z,.68,.122);
  }else if(id===3||id===7){
    const pub=id===7;
    if(pub){
      for(let i=0;i<3;i++){
        const base=.31+i*.164;
        solid(.505,base,.939,.804,.014,.12,oak,WOOD);
        for(let j=0;j<16;j++)bottle(.135+j*.049,base+.014,.924,.087+next()*.044,[0x324936,0xa86a25,0xb0482a][j%3]);
      }
    }else{
      for(const x of [.223,.506,.789])picture(x,.462,.964,.252,.27,0x203330);
      solid(.71,.391,.544,.274,.123,.116,0x874c40,METAL);
      for(let i=0;i<6;i++)solid(.616+i*.037,.513,.543,.026,.044,.033,ivory);
    }
    millwork(.5,.58,.848,.208,.391,pub?walnut:oak);
    for(const x of [.22,.5,.78]){
      stool(x,.348,.255,pub?0x67261b:0x21443e);
      pendant(x,.438,.69,.083);
    }
    if(pub){
      for(const x of [.182,.748]){
        bottle(x,.391,.498,.12,0x836431);
        turned(x+.048,.392,.462,.034,.051,.034,1.19,0xf2c285,METAL);
      }
      for(const x of [.075,.93]){
        table(x,.124,.143,.131,.239);
        turned(x,.24,.121,.045,.06,.045,.83,0xffd8a2,LIGHT);
      }
    }else plant(.1,.149,.55);
  }else if(id===4){
    for(const x of [.13,.297,.692,.862]){
      table(x,.449,.166,.32,.187);
      plant(x,.38,.347,.187,true);plant(x,.555,.53,.187);
      plant(x,.21,.273,0,true);
    }
    for(const x of [.233,.766])pendant(x,.36);
    picture(.499,.334,.977,.358,.319,0x487063);
  }else if(id===5){
    for(let i=0;i<4;i++){
      const y=.147+i*.151;
      solid(.5,y,.917,.806,.009,.116,ivory);
      for(let j=0;j<5;j++)shoe(.18+j*.16,y+.011,.911,.109,fabric[(5*i+j)%7]);
    }
    for(const x of [.237,.511,.775]){
      const h=x<.4?.35:x<.6?.26:.412;
      solid(x,0,.283,.183,h,.156,0xd7d2c4);
      shoe(x,h,.273,.155,0xbe4c2e);pendant(x,.285);
    }
  }else if(id===6){
    for(const x of [.057,.943])shelf(x,.55,4,.72,LABELS);
    backRack(.502,.732,5,LABELS);
    for(const x of [.221,.764]){
      millwork(x,.31,.277,.285,.242,oak);
      for(let j=0;j<5;j++)for(let i=0;i<4;i++)
        oval(x+.051*(j-2),.274+next()*.018,.31+.065*(i-1.5),.061,.092,.067,
          [0xeba93a,0xb3bf48,0xcf4425,0x63954b][(i+Math.round(x*8))%4]);
      pendant(x,.426,.712,.124);
    }
  }else if(id===8||id===10||id===11){
    // Apartment, office and hotel entrances.
    const cool=id===10;
    for(const side of [-1,1]){
      const x=.5+side*.17;
      solid(x,0,.962,.324,.72,.071,0x332922);
      solid(x,.014,.914,.306,.667,.033,cool?0x8a8c8b:walnut,METAL);
      solid(x,.007,.891,.004,.692,.006,dark);
      solid(x,.714,.919,.085,.026,.022,0xffd693,LIGHT);
    }
    if(id===11)backRack(.149,.225,6,LABELS);
    else plant(.141,.68,.67);
    if(id!==8){
      millwork(.735,.488,.402,.188,.385,cool?0x54575a:walnut);
      solid(.748,.38,.481,.138,.129,.016,dark);
      solid(.714,.386,.493,.02,.083,.02,dark);
      plant(.911,.45,.175,.385);
    }else plant(.864,.176,.43);
    for(const x of [.286,.708])pendant(x,.397,.802,cool?.093:.137);
  }else if(id===9){
    salonWindow({solid,turned,oval},true);
  }else if(id===12){
    millwork(.5,.849,.953,.3,.357,0x526053);
    for(let i=0;i<5;i++){
      const x=.152+i*.175;
      solid(x,.595,.906,.171,.317,.186,ivory);
      solid(x+.051,.621,.806,.01,.054,.016,dark);
      if(i<3)solid(x,.344,.806,.087,.14*next()+.042,.092,0x976347);
    }
    table(.462,.348,.49,.271,.3);
    stool(.453,.122);plant(.576,.37,.225,.3);pendant(.46,.379,.665,.11);
  }else if(id===13){
    picture(.459,.448,.988,.423,.35,0x6a798a);
    solid(.5,0,.744,.535,.064,.391,walnut,WOOD);
    solid(.5,.05,.743,.621,.173,.482,0xd4b39a);
    solid(.5,.182,.706,.628,.072,.465,ivory);
    solid(.5,.236,.582,.645,.057,.23,0x85413a);
    for(const x of [.361,.65])oval(x,.274,.844,.247,.119,.157,0xf2e1c6);
    solid(.89,0,.829,.134,.238,.174,oak);
    solid(.892,.238,.827,.015,.157,.02,gilt,METAL);
    solid(.89,.359,.832,.124,.14,.135,0xffcb90,LIGHT);
    plant(.099,.283,.47);
  }else if(id===14){
    for(const x of [.247,.745])for(const z of [.303,.761]){
      table(x,z,.409,.21);
      solid(x,.297,z,.038,.104,.06,dark);
      solid(x,.361,z,.218,.172,.012,dark);
      solid(x,.369,z-.008,.205,.156,.002,0xb6daf2);
      solid(x,.222,z+.164,.147,.238,.028,0x3b484f);
      solid(x,.201,z+.128,.147,.026,.123,dark);
      solid(x,.002,z+.114,.019,.204,.023,dark);
      solid(x,.957,z,.287,.034,.095,0xe6f8ff,LIGHT);
    }
  }else{
    picture(.625,.441,.969,.38,.31,0xb67258);
    solid(.6,0,.676,.523,.06,.218,walnut,WOOD);
    solid(.6,.047,.675,.59,.152,.259,0x4d6259);
    solid(.6,.195,.773,.59,.155,.069,0x45574e);
    for(const x of [.35,.85])solid(x,.168,.672,.082,.133,.25,0x506962);
    for(const x of [.449,.692])oval(x,.244,.707,.146,.135,.086,x<.5?ivory:0xcb903d);
    table(.562,.344,.417,.211,.16);plant(.67,.321,.184,.16);
    plant(.134,.691,.6);pendant(.259,.422,.611,.18);
  }
  return {wall:baseWalls[id],floor:id===10?0x919897:id===5||id===14?0xb2a599:0x80513a,parts};
}

// A threaded bounding volume hierarchy. Miss a whole shelf and jump past
// every bottle on it. Leaves are still individual solids, so their depth,
// silhouettes and occlusion change continuously as the camera moves.
function bounds(parts){
  const lo=[1,1,1],hi=[0,0,0];
  for(const p of parts)for(let a=0;a<3;a++){
    lo[a]=Math.min(lo[a],p.lo[a]);hi[a]=Math.max(hi[a],p.hi[a]);
  }
  return {lo,hi};
}

// Find a low-overlap split by sweeping the cost of both child boxes.
// A long wall rail and the furniture down its length should not keep
// each other alive on every ray. Prefer a front-to-back split on ties.
function splitParts(parts){
  const n=parts.length;
  if(n===2){
    if(parts[0].lo[2]>parts[1].lo[2])parts.reverse();
    return 1;
  }
  let best=Infinity,axis=2,split=n>>1,order;
  const costs=new Float64Array(n);
  for(let a=2;a>=0;a--){
    parts.sort((p,q)=>p.lo[a]+p.hi[a]-q.lo[a]-q.hi[a]);
    for(const step of [-1,1]){
      let x=1,y=1,z=1,u=0,v=0,w=0;
      for(let k=1;k<n;k++){
        const i=step===1?k-1:n-k;
        const {lo,hi}=parts[i];
        x=Math.min(x,lo[0]);y=Math.min(y,lo[1]);z=Math.min(z,lo[2]);
        u=Math.max(u,hi[0]);v=Math.max(v,hi[1]);w=Math.max(w,hi[2]);
        const area=(u-x)*(v-y)+(w-z)*(u-x+v-y);
        if(step<0)costs[i]=area*k;
        else{
          const cost=area*k+costs[k];
          if(cost<best){best=cost;axis=a;split=k;}
        }
      }
    }
    // Preserve the order of ties used for the winning cost.
    if(axis===a && a!==0)order=parts.slice();
  }
  if(axis!==0)for(let i=0;i<n;i++)parts[i]=order[i];
  return split;
}

function pack(nodes,parts){
  if(parts.length===1){
    const {lo,hi,color,finish}=parts[0];
    nodes.push([...lo,color],[...hi,finish]);
    return;
  }
  const {lo,hi}=bounds(parts);
  // An internal branch only rejects rays. Round the bounds outwards
  // to 12 bits per endpoint and store both in one exact float per axis.
  // Actual surfaces retain full precision and their separate finish.
  const node=[0,0,0,0];
  for(let k=0;k<3;k++)node[k]=Math.floor(lo[k]*4095)+4096*Math.ceil(hi[k]*4095);
  nodes.push(node);
  const split=splitParts(parts);
  pack(nodes,parts.slice(0,split));pack(nodes,parts.slice(split));
  node[3]=-nodes.length;
}

// Project the actual feet of the displays onto the floor. High objects
// spread a softer, fainter shadow. Accumulate in a 48-cell scalar field,
// separate from the model itself. No brightness, texture or view is baked.
const CELLS=48;
function shadowField(parts){
  const size=CELLS+1,field=new Float32Array(size*size);
  for(const {lo,hi,finish} of parts){
    if(lo[1]>.54 || (finish&7)===LIGHT)continue;
    const x=(lo[0]+hi[0])*.5,z=(lo[2]+hi[2])*.5;
    const a=(hi[0]-lo[0])*.5,b=(hi[2]-lo[2])*.5;
    const weight=Math.min(.92,.72+(a+b)*1.6)/(1+lo[1]*5);
    for(const contact of [true,false]){
      const r=(contact?.026:.067)+lo[1]*.33;
      const u=contact?x:x+(x-.46)*Math.min(.3,hi[1]*.55);
      const v=contact?z:z+(z-.28)*Math.min(.3,hi[1]*.55);
      const strength=weight*(contact?1:.63);
      const right=Math.min(CELLS,Math.ceil((u+a+r)*CELLS));
      const bottom=Math.min(CELLS,Math.ceil((v+b+r)*CELLS));
      for(let j=Math.max(0,Math.floor((v-b-r)*CELLS));j<=bottom;j++){
        const dz=Math.max(0,Math.abs(j/CELLS-v)-b)/r;
        for(let i=Math.max(0,Math.floor((u-a-r)*CELLS));i<=right;i++){
          const dx=Math.max(0,Math.abs(i/CELLS-u)-a)/r;
          const k=Math.max(0,1-dx*dx-dz*dz),index=j*size+i;
          field[index]=Math.max(field[index],k*k*strength);
        }
      }
    }
  }
  return field;
}

// A 3x3 block of floor cells shares a lattice of 4x4 corners. Pack
// each lattice row as four six-bit weights in one channel. Any floor
// sample, including one at a block edge, still costs a single fetch.
const FLOOR_TEXELS=(CELLS/3)**2;
function packFloor(data,offset,field){
  const stride=CELLS+1,q=i=>Math.round(field[i]*63);
  for(let z=0;z<CELLS;z+=3)for(let x=0;x<CELLS;x+=3){
    for(let row=0;row<4;row++){
      const i=(z+row)*stride+x;
      data[offset++]=q(i)+64*q(i+1)+4096*q(i+2)+262144*q(i+3);
    }
  }
}

export function windowSolids(){
  // One header texel per window. Each model pays only for its own
  // hierarchy and shadow field, even if the next has hundreds of parts.
  const width=1<<WINDOW_WIDTH_BITS;
  let next=(WINDOW_MODEL_COUNT+1)&~1;
  const windows=Array.from({length:WINDOW_MODEL_COUNT},(_,id)=>{
    const {wall,floor,parts}=windowModel(id),nodes=[];
    pack(nodes,parts);
    const base=next;
    next+=nodes.length+FLOOR_TEXELS;
    return {wall,floor,nodes,base,field:shadowField(parts)};
  });
  const height=Math.ceil(next/width),data=new Float32Array(width*4*height);
  windows.forEach(({wall,floor,nodes,base,field},id)=>{
    data.set([wall,floor,nodes.length,base],4*id);
    nodes.forEach((values,i)=>data.set(values,(base+i)*4));
    packFloor(data,(base+nodes.length)*4,field);
  });
  const model=new THREE.DataTexture(data,width,height,THREE.RGBAFormat,THREE.FloatType);
  model.name='Window solids · furniture and fittings';
  model.needsUpdate=true;
  return model;
}
