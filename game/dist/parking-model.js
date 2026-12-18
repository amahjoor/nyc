import * as THREE from './vendor/three.module.min.js';
import {siteKit,parts} from './site-model.js';
import {parkingHeight} from './parking-plan.js';
import {buildDecks} from './parking-decks-view.js';
import {formatMoney} from './money.js';

const steel=0x626a6c,aluminum=0xafb5b3,black=0x1c2325,dark=0x33383b;
const yellow=0xf9bc33,white=0xe7e4d9,red=0xac3d2c,block=0xc4c5bd;
const palettes=[
  {color:0x155d68,field:'#075963',stripe:0x39a59a,ink:'#fff5da'},
  {color:0x29437b,field:'#223b68',stripe:0x4a91c8,ink:'#ffffff'},
  {color:0x892722,field:'#932e28',stripe:0xdea950,ink:'#fff4df'},
  {color:0x21292d,field:'#222d30',stripe:0xe69e25,ink:'#ffd45f'}
];
const positive=Math.PI*.5,negative=-positive;
const caution={field:'#efb931',ink:'#202327'};
const exit={field:'#115746',ink:'#efffe7'};
const depthY=(f,b)=>parkingHeight(f,b)-f.floor;

function forecourt(kit,f,palette){
  const {m,sign}=kit,{box,rod}=m;
  const {left:l,right:r,clearHeight:h,arm,gateAt}=f;
  const x=(l+r)*.5,w=r-l,y=f.street-f.floor;
  const {color,field,ink}=palette;
  const height=f.clearance+y,top=h+.012;
  const doorL=f.joint?l:f.lo,doorR=f.joint?r:f.hi;
  const feet=Math.floor(f.clearance/.3048),inch=Math.floor(f.clearance/.0254-12*feet);
  // Street wall. Louvered air intakes occupy the long stretches on
  // either side of the opening in full-width structures.
  for(const [a,b] of [[doorL,l+.16],[r-.16,doorR]]){
    const width=b-a,mid=(a+b)/2;
    box(mid,.018,width,.36,top-y+.53,y-.49,f.seed%2?0x98604a:0x938f83,f.seed%2?3:2);
    box(mid,-.162,width,.096,.68,y-.35,0x555351,1);
    box(mid,-.168,width,.104,.18,top-.16,steel,5);
    if(width<2.38)continue;
    const count=Math.ceil(width/4.8);
    for(let i=0;i<count;i++){
      const u=a+width*(i+.5)/count,sz=width/count-.62;
      box(u,-.185,sz,.096,1.78,y+.89,black);
      for(let k=0;k<13;k++)box(u,-.245,sz-.084,.12,.054,y+.98+k*.128,steel,5);
      for(const side of [-1,0,1])box(u+side*(sz-.1)/2,-.315,.044,.096,1.81,y+.88,dark,5);
    }
  }
  for(const side of [-1,1]){
    const a=side<0?l:r;
    box(a,-.16,.34,.53,h-y+.25,y-.24,dark,5);
    for(let j=0;j<5;j++)box(a,-.436,.322,.052,.112,y+.12+j*.244,yellow,5);
    for(const t of [-.122,.122])box(a+t,-.448,.017,.048,h-y,y,steel,5);
    box(a+.19*side*-1,.35,.063,.44,h-y,y,steel,5);
    const u=a-.279*side;
    m.lathe(u,.57,[[y,.137],[y+.07,.137],[y+.08,.092],[y+.988,.092],[y+1.014,.065]],yellow,5);
    for(const band of [.59,.763])m.lathe(u,.57,[[y+band,.093],[y+band+.09,.093]],black);
  }
  // Rolled shutter, channel letters, underside lights, clearance bar.
  box(x,-.162,w+.28,.52,top-height+.067,height-.045,black,5);
  box(x,-.442,w+.28,.062,.07,top-.056,palette.stripe,7);
  const panelH=top-height-.14;
  const logo=Math.min(.99,panelH);
  box(x,-.471,w-.02,.08,panelH+.043,height+.033,color,5);
  sign(r-logo*.5-.06,-.522,height+.061,logo-.04,panelH-.02,'P',{field:ink,ink:field,large:true});
  sign(x-logo/2,-.522,height+.05,w-logo-.13,panelH-.016,'PARK  •  24 HRS',{field,ink,large:true});
  for(let i=0;i<4;i++){
    const a=l+(i+.5)*w/4;
    box(a,-.25,.34,.124,.035,height-.06,0xfff7de,8);
  }
  for(let k=0;k<7;k++)box(x,.197,w-.21,.028,.047,height+.02+.06*k,steel,5);
  box(f.lane,.351,r-arm-.23,.073,.19,height-.065,yellow,5);
  sign(f.lane,.306,height-.053,r-arm-.39,.168,'CLEARANCE   '+feet+' FT  '+inch+' IN',caution);
  sign(f.lane,.437,height+.02,r-arm-.35,.232,'EXIT    •    LOOK BOTH WAYS',{...exit,face:Math.PI});
  const bladeX=l+.06,bladeY=height-.036;
  box(bladeX,-.79,.21,1.31,.99,bladeY,color,5);
  for(const side of [-1,1]){
    sign(bladeX+side*.111,-.856,bladeY+.166,1.13,.756,'P ↘',{field,ink,face:-side*positive,large:true});
    sign(bladeX+side*.111,-.856,bladeY+.006,1.13,.156,'OPEN  24 / 7',{field:ink,ink:field,face:-side*positive});
  }
  const signW=Math.min(1.36,w*.23);
  // A board sits on the inside wall where a driver sees it, clear of
  // the only walking path on a narrow floor.
  const [first,second,add,,cap]=f.rates;
  const at=doorL<l-1.62?l-.95:l+.23;
  const face=doorL<l-1.62?0:negative,z=face?1.67:-.5;
  box(at,z,face?.07:signW,face?signW:.077,1.373,y+.674,dark,5);
  for(const [i,text] of [formatMoney(first)+'     1 HR',formatMoney(second)+'     2 HRS',
    '+'+formatMoney(add)+'    ADDL HR',formatMoney(cap)+'    24 HRS'].entries()){
    sign(at+(face?.046:0),z-(face?0:.044),y+1.619-i*.29,signW-.06,.272,text,
      {ink:i===3?'#ffcf65':'#f5f7ef',face});
  }
  sign(at+(face?.046:0),z-(face?0:.044),y+1.902,signW,.134,'ALL TAXES INCLUDED',{face,field});
  // Hooded camera, wall plate, cable and a ticket dispenser on the island.
  rod([r-.23,.35,height-.16],[r-.53,.5,height-.16],.043,black);
  box(r-.539,.56,.16,.32,.173,height-.26,0xd9d7c7);
  box(r-.539,.728,.117,.08,.122,height-.244,black);
  box(r-.539,.772,.052,.021,.059,height-.21,0x496474,5);
  const base=depthY(f,gateAt);
  box(arm,gateAt,.397,1.5,.181,base-.09,0x837d6e,1);
  box(arm,gateAt,.394,1.49,.067,base+.069,yellow);
  for(const a of [arm-.168,arm+.168])box(a,gateAt,.036,1.45,.023,base+.134,black);
  for(const s of [-1,1]){
    const b=gateAt+s*.47;
    box(arm,b,.286,.32,1.02,base+.09,steel,5);
    box(arm,b,.371,.34,.415,base+.957,color,5);
    box(arm,b+.17*s,.298,.018,.249,base+1.06,black);
    box(arm,b+.185*s,.231,.014,.093,base+1.183,0x73cf9a,7);
    box(arm,b+.194*s,.165,.035,.026,base+1.1,aluminum);
    box(arm,b,.399,.405,.046,base+1.373,dark);
    sign(arm,b+.218*s,base+.806,.31,.134,s<0?'TICKET':'PAY',{face:s<0?0:Math.PI,...caution});
  }
}

function boom(kit,f){
  const hub=new THREE.Group(),elbow=new THREE.Group();
  kit.group.add(hub);hub.add(elbow);
  const length=f.right-f.arm-.42,base=depthY(f,f.gateAt);
  hub.position.set(f.arm,base+.961,f.gateAt);
  const half=length/2;
  elbow.position.x=half;
  for(const parent of [hub,elbow]){
    const m=parts();
    m.box(half/2,0,half,.084,.118,-.059,white,5);
    const n=Math.ceil(half/.52);
    for(let k=0;k<n;k++)m.box(half*(k+.5)/n,0,half/n*.49,.09,.121,-.06,red);
    m.box(.025,0,.13,.139,.157,-.079,steel,5);
    kit.add(m,parent);
  }
  const mat=new THREE.MeshBasicMaterial({color:0xff4b31});
  const lamp=new THREE.Mesh(new THREE.BoxGeometry(.236,.078,.097),mat);
  lamp.position.set(f.arm,base+1.416,f.gateAt);kit.group.add(lamp);
  return {update(gate){
    const arc=gate.open*1.52;
    // The second section folds under the slab rather than piercing it.
    hub.rotation.z=arc;elbow.rotation.z=-2*arc;
    hub.scale.x=Math.min(1,(f.clearHeight-base-1.13)/half);
    if(half>f.clearHeight-base-1.13)hub.scale.x=1-(1-hub.scale.x)*gate.open;
    mat.color.setHex(gate.broken?0xffae30:gate.open>.72?0x51ff98:0xff3428);
  },dispose(){mat.dispose();lamp.geometry.dispose();}};
}

function concrete(kit,f,palette){
  const {m,sign}=kit,{box,rod}=m;
  const {lo,hi,joint,left,right,depth,ceiling:h,ramp,lane}=f;
  const slab=0x686967;
  const {stripe,color,field,ink}=palette;
  const plane=(a,b,start,end,tone,tile=0,lift=0)=>{
    const y=depthY(f,start)+lift,t=depthY(f,end)+lift;
    m.quad([a,start,y],[a,end,t],[b,end,t],[b,start,y],tone,tile);
  };
  function stretch(a,b,start,end){
    const center=(a+b)*.5,w=b-a;
    for(const [from,to] of [[start,Math.min(ramp,end)],[Math.max(ramp,start),end]]){
      if(to<=from)continue;
      plane(a,b,from,to,slab,1);
      for(const x of [a+.22,b-.22])plane(x-.074,x+.074,from,to,0x383935,1,.002);
      if(to<=Math.max(5.5,joint)){
        for(const x of [left+.25,right-.23,f.arm-.32])plane(x-.042,x+.042,from,to,yellow,0,.008);
      }
    }
    box(center,(start+end)/2,w,end-start,.155,h-.03,0xa1a09c,1);
    for(const x of [a,b]){
      const wall=(y,height,tint,tile=2,d=.262)=>box(x,(start+end)*.5,d,end-start,height,y,tint,tile);
      wall(-1.55,h+1.57,block);
      wall(-1.55,2.33,color,2,.264);
      wall(.79,.107,stripe,0,.271);
      wall(.92,.024,stripe,0,.271);
      wall(-1.4,1.58,dark,1,.29);
      // Exposed sprinkler line, riser and service conduit.
      const edge=x+(x===a?.324:-.324);
      rod([edge,start+.24,h-.265],[edge,end-.23,h-.265],.046,red);
      rod([edge,end-.3,.12],[edge,end-.3,h-.25],.048,red);
      for(let z=start+1.64;z<end-.22;z+=2.2)rod([x,z,h-.26],[edge,z,h-.26],.027,black);
    }
    const n=Math.max(1,Math.round(w/5.4));
    for(let i=0;i<n;i++){
      const x=a+(i+.5)*w/n;
      rod([x,start+.35,h-.078],[x,end-.05,h-.078],.02,steel);
    }
    for(let b0=start+2.72;b0<end-.52;b0+=5){
      box(center,b0-.74,w,.445,.204,h-.232,0x928f84,1);
      for(let i=0;i<n;i++){
        const x=a+(i+.5)*w/n;
        box(x,b0,2.06,.262,.071,h-.147,steel,5);
        for(const d of [-.063,.063])box(x,b0+d,1.984,.056,.045,h-.184,0xe6fff9,8);
        for(const u of [-.899,.899])box(x+u,b0,.046,.13,.146,h-.18,steel,5);
      }
    }
  }
  function cap(l,r,z){
    if(l>=r)return;
    const panel=(y,height,tone,tile=2,d=.19)=>box((l+r)*.5,z,r-l,d,height,y,tone,tile);
    panel(-.29,h+.4,block);panel(-.17,.95,color,2,.202);panel(.79,.105,stripe,0,.204);
    panel(-.04,.16,dark,1,.228);
  }
  if(joint){
    stretch(left,right,0,joint);
    cap(lo,left,joint);cap(right,hi,joint);
  }
  stretch(lo,hi,joint,depth);
  cap(lo,hi,depth);
  const rearX=(lo+hi)*.5;
  const name=(f.place.name||'Public Parking').toUpperCase();
  sign(rearX,depth-.116,1.87,Math.min(hi-lo-1,7.6),.56,name,{field,ink,large:true});
  sign(lane,depth-.135,1.36,2.48,.232,'PARK  TO  LINE',{field:'#262e2c'});
  const after=Math.max(joint,ramp);
  // Expansion joints, paired tyre scuffs, drain and lane arrows.
  for(let z=after+1.1;z<depth-.33;z+=4.75)plane(lo+.17,hi-.17,z,z+.024,0x434340,1,.004);
  for(let x=lo+3.5;x<hi-.3;x+=5.2)plane(x,x+.02,after,depth-.15,0x4c4c4a,1,.003);
  for(const dx of [-.82,.82]){
    const x=lane+dx;
    for(let b=.1;b<Math.min(depth-3,12);b+=.58){
      plane(x-.092,x+.092,b,b+.586,0x5a5b58,1,.004);
    }
  }
  const drainB=Math.min(ramp+.09,depth-3.3);
  box(lane,drainB,2.765,.182,.009,.002,dark,5);
  for(let x=-1.36;x<1.37;x+=.072)box(lane+x,drainB,.036,.197,.017,.002,steel,5);
  for(let b=ramp+1.31;b<depth-5.73;b+=6.8){
    plane(lane-.089,lane+.089,b-.75,b+.49,white,0,.013);
    for(const sign of [-1,1]){
      m.quad([lane,b+.978,.015],[lane+sign*.54,b+.233,.015],[lane+sign*.22,b+.275,.015],[lane,b+.49,.015],white);
    }
  }
  for(const s of f.spaces){
    const {a,b,along,deep}=s;
    const side=along>deep,dir=Math.sign(a-lane);
    const x0=a-along/2,x1=a+along/2,z0=b-deep/2,z1=b+deep/2;
    if(side){
      for(const z of [z0,z1])plane(x0,x1,z-.041,z+.041,white,0,.014);
    }else{
      for(const x of [x0,x1])plane(x-.041,x+.041,z0,z1,white,0,.014);
    }
    const curbX=side?a+dir*(along*.5-.56):a;
    const curbZ=side?b:z1-.56;
    for(const offset of [-.739,.739]){
      const x=side?curbX:a+offset,z=side?b+offset:curbZ;
      box(x,z,side?.154:.56,side?.56:.154,.098,0,yellow,1);
      for(const t of [-.166,.166])box(side?x:x+t,side?z+t:z,.055,.048,.105,0,black);
    }
    if(side){
      const x=dir>0?hi-.152:lo+.152;
      sign(x,b,1.16,.76,.398,s.label,{field,ink,face:dir*positive});
      if(Number(s.label.slice(1))%2===0){
        const colX=x-dir*.13,colB=z0;
        box(colX,colB,.33,.337,h-.035,0,0xb3b1a9,1);
        box(colX,colB,.344,.35,.884,.02,color);
        for(let j=0;j<4;j++)box(colX,colB,.349,.356,.084,.04+j*.218,yellow);
      }
    }else sign(a,depth-.125,.89,.702,.358,s.label,{field,ink});
  }
  for(const [x,b] of [[lo+.2,depth-1.02],[hi-.193,depth-1.77]]){
    box(x,b,.113,.407,.682,.78,red);
    box(x,b,.126,.35,.587,.828,white);
    m.lathe(x,b,[[.844,.083],[1.265,.083],[1.338,.032]],red,5);
    box(x,b,.056,.138,.041,1.333,dark);
    box(x,b,.035,.038,.083,1.354,yellow);
  }
  if(f.booth)office(kit,f,palette);
}

function office({m,sign},f,palette){
  const {l,r,start,end}=f.booth,x=(l+r)/2,z=(start+end)/2;
  const {box}=m;
  const y=f.street-f.floor;
  box(x,z,r-l,end-start,.166,y-.048,steel);
  for(const a of [l,r]){
    box(a,z,.084,end-start,.958,y,palette.color);
    for(const b of [start,z,end])box(a,b,.081,.081,2.39,y,aluminum);
    for(const up of [.948,1.998,2.24])box(a,z,.076,end-start,.093,y+up,aluminum);
  }
  for(const b of [start,end]){
    box(x,b,r-l,.086,.958,y,palette.color);
    box(x,b,r-l,.077,.11,y+2.04,aluminum);
  }
  box(x,z,r-l+.24,end-start+.24,.126,y+2.254,dark);
  box(x,z,.79,.164,.043,y+2.222,0xfff2d6,8);
  box(r-.32,z,.671,end-start,.079,y+.947,0xb99067);
  box(r-.395,z,.166,.209,.317,y+1.013,dark);
  box(r-.4,z,.1,.52,.289,y+1.263,black);
  box(r-.452,z,.015,.449,.229,y+1.298,0x699aa4,7);
  box(r-.321,z-.566,.345,.317,.115,y+1.036,aluminum);
  // Pigeonholes, numbered tickets and hanging sets of keys.
  box(l+.109,z,.068,1.943,.943,y+1.013,0x46382a,4);
  for(let i=0;i<13;i++)for(let j=0;j<4;j++){
    const b=z-.883+i*.147,h=y+1.17+j*.186;
    box(l+.146,b,.072,.078,.039,h,steel);
    if((i+j*5)%4===2)continue;
    box(l+.183,b,.026,.036,.056,h-.062,black);
    box(l+.19,b,.021,.05,.078,h-.113,(i+j)%2?yellow:white);
  }
  sign(x,end+.058,y+.276,r-l-.13,.48,'CASHIER',{...palette,face:Math.PI});
}

export function buildParking(site){
  const f=site.plan,kit=siteKit(f),palette=palettes[f.seed%palettes.length];
  forecourt(kit,f,palette);
  const move=f.levels>1?buildDecks(kit,f):null;
  if(f.levels===1)concrete(kit,f,palette);
  else if(f.booth)office(kit,f,palette);
  const arm=boom(kit,f);
  const view=kit.finish();
  return {...view,update(){arm.update(site.gate);move?.();},dispose(){arm.dispose();view.dispose();}};
}
