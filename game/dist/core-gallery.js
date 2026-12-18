import {ALLOY,OAK,STONE,BRICK,LIMESTONE,SLATS,trim,iron,wood,chalk} from './core-materials.js';

const black=0x242629;
const spectrum=[0x304057,0x729cac,0xb7c7d4,0xcdcbc6,0xf9e7ca,0xe6af77,0xef865f,0xa83a41,0x604879,0x546a43];

// A backlit accessory bay, with separate shelves, boxed cases and chargers.
// Place in pairs along the side walls. The interaction aisles end before
// the base cabinets, even in the narrow gallery at the transportation hub.
function bay(kit,x,y,z,facing,w,type,seed){
  const {m,lights,screens}=kit,angle=facing*Math.PI/2;
  const u=d=>x+facing*d;
  const poster=type!=='cases';
  m.box(u(.041),y+1.53,z,.1,2.9,w,wood,OAK);
  for(const side of [-1,1])m.box(u(.17),y+1.51,z+side*w*.49,.36,2.94,.08,wood,OAK);
  m.box(u(.185),y+.37,z,.38,.702,w-.041,wood,OAK);
  for(let i=-1;i<=1;i++)m.box(u(.377),y+.379,z+i*w*.239,.004,.536,.009,0x8d6441);
  m.box(u(.18),y+2.978,z,.361,.09,w,wood,OAK);
  lights.box(u(.189),y+2.92,z,.302,.031,w-.17,0xfff9df);
  if(poster){
    screens[type](u(.094),y+1.86,z,w-.16,2.08,angle);
    return;
  }
  m.box(u(.094),y+1.84,z,.012,2.14,w-.166,0xf4eee4);
  const count=Math.floor((w-.32)/.205);
  for(let j=0;j<4;j++){
    const h=y+.77+j*.431;
    m.box(u(.176),h,z,.19,.034,w-.126,wood,OAK);
    for(let i=0;i<count;i++){
      const a=z+(i-(count-1)*.5)*.204;
      const c=spectrum[(i+j*2+seed)%spectrum.length];
      m.box(u(.168),h+.167,a,.082,.277,.156,0xf9f8f3);
      m.box(u(.214),h+.166,a,.012,.201,.115,j===0?0xdedede:c);
      if(j)m.box(u(.222),h+.223,a+facing*.023,.006,.054,.046,black);
    }
  }
  screens.caption('Accessories')(u(.108),y+2.669,z,1.55,.292,angle);
}

function backWall(kit,room,width,top,depth,base,upper){
  const {m,lights,screens,mark}=kit;
  const d=room.core.design;
  const isForum=['cube','canopy','foundry','post','warehouse','garden'].includes(d);
  const offset=d==='cube'||d==='canopy'||d==='foundry'?1.62:0;
  const screen=width>21?7.28:5.67;
  const height=Math.min(screen/2.05,top-1.27);
  const centre=base+(top-height)*.52+height*.5;
  const finish=room.core.design==='bank'?LIMESTONE:SLATS;
  const color=finish===SLATS?wood:0xe3ddcc;
  m.box(0,base+top/2,-depth-.099,width,top,.2,color,finish);
  if(isForum || upper){
    const u=upper?0:offset;
    m.box(u,centre,-depth+.056,screen+.096,height+.096,.09,black);
    screens.board(u,centre,-depth+.108,screen,height);
  }else{
    mark(0,base+top*.58,-depth+.064,Math.min(1.48,top*.294));
  }
  const {a,b}=room.register;
  if(!upper){
    const service=d==='pickup'?'Express Pickup':'Service & Pickup';
    const px=d==='warehouse'||d==='garden'?a-5:a;
    const py=isForum?2.096:1.974;
    if(Math.abs(px-offset)>screen*.5+1.55 || !isForum){
      m.box(px,base+py,-depth+.065,2.89,.55,.079,chalk);
      screens.caption(service)(px,base+py,-depth+.109,2.84,.534);
    }
    if(d==='pickup')screens.caption('Order Online')( -6.5,base+2,-depth+.012,2.8,.528);
    if(b<depth-4)return;
  }
  const x=width/2-1.49;
  for(const s of [-1,1]){
    const a=x*s;
    m.box(a,base+1.23,-depth+.025,1.45,2.464,.041,0x715238,OAK);
    m.box(a,base+1.21,-depth+.058,1.36,2.398,.04,0xc7996a,OAK);
    m.box(a+s*.528,base+1.07,-depth+.09,.043,.38,.063,trim,ALLOY);
    lights.box(a,base+2.38,-depth+.078,1.34,.016,.029,0xffedbd);
  }
}

function glassFlight(kit,room,floor){
  const {m,glass,lights}=kit;
  const {width,depth}=room,half=width/2;
  const {start,end,count,rise,half:lane,a=0,levels=1}=room.core.gallery;
  const length=end-start,up=rise/count,run=length/count,mid=-(start+end)/2;
  const slab=(l,r,b,d)=>{
    if(r<=l || d<=b)return;
    m.box((l+r)/2,floor+rise-.158,-(b+d)/2,r-l,.316,d-b,0xe1e1de,STONE);
    lights.box((l+r)/2,floor+rise-.324,-(b+d)/2,r-l,.015,d-b,0xf2f2ed);
  };
  slab(-half,a-lane,0,depth);slab(a+lane,half,0,depth);
  slab(a-lane,a+lane,end,depth);slab(a-lane,a+lane,0,start);
  const rail=0xafc9ca;
  const base=floor+rise;
  if(floor+rise>=levels*rise){
    glass.box(a,base+.541,-start,lane*2,1.08,.03,rail);
    m.box(a,base+1.09,-start,lane*2,.04,.038,trim,ALLOY);
  }
  for(const s of [-1,1]){
    const x=a+s*lane;
    const point=(b,h)=>[x,floor+h,-b];
    glass.box(x,base+.551,mid,.025,1.1,length,rail);
    m.box(x,base+1.1,mid,.045,.047,length,trim,ALLOY);
    m.box(x,base+.047,mid,.056,.094,length,trim,ALLOY);
    m.rod(point(start,1.02),point(end,rise+1.02),.033,trim,ALLOY,.033,10);
    m.rod(point(start,-.053),point(end,rise-.053),.053,trim,ALLOY,.053,8);
    for(let j=0;j<count;j+=3){
      const k=Math.min(j+3,count);
      const row=(u,g)=>[point(start+u*run+g,up*u-.068),point(start+u*run+g,up*u+1.028)];
      glass.loft([row(j,.01),row(k,-.01)],rail,2);
      m.rod(point(start+j*run,j*up),point(start+j*run,j*up+1.02),.012,trim);
    }
  }
  for(let i=0;i<count;i++){
    const y=floor+(i+1)*up,z=-(start+(i+.5)*run);
    glass.box(a,y-.042,z,2*lane,.083,run,0x80b4bd,7);
    m.box(a,y-.024,z+run*.47,lane*2,.045,.021,0x86afb6,ALLOY);
    lights.box(a,y-.014,z+run*.39,lane*1.997,.016,.04,0xe2f5f7);
    for(const s of [-1,1])m.box(a+s*(lane-.181),y-.098,z,.36,.033,.083,trim,ALLOY);
  }
}

export function gallery(kit,room){
  const {m,lights}=kit,{design,gallery:g}=room.core;
  const {width,depth}=room,half=width/2;
  const ceiling=design==='cube'?room.core.entryY-.43:room.ceiling;
  const wooden=design==='atrium' || design==='garden';
  m.box(0,-.102,-depth/2,width,.204,depth,wooden?0xe3c9a4:0xd0cfc9,wooden?OAK:STONE);
  const flat=design==='canopy',bank=design==='bank',foundry=design==='foundry',hall=design==='warehouse';
  const sideStart=flat?7.73:0;
  for(const side of [-1,1]){
    const span=depth-sideStart;
    m.box(side*(half+.096),ceiling/2,-sideStart-span/2,.19,ceiling,span,foundry?0xa9583d:bank?0xf0e9dd:chalk,
      foundry?BRICK:bank?LIMESTONE:0);
  }
  for(let k=0;k<=(g?.levels??(g?1:0));k++){
    const base=g?k*g.rise:0,top=g && base+g.rise<ceiling-1?g.rise:ceiling-base;
    if(g && base+g.rise<ceiling-1)glassFlight(kit,room,base);
    backWall(kit,room,width,top,depth,base,k);
    const begin=flat?8.1:design==='cube'?2.98:1.51;
    const end=depth-1.456;
    const n=Math.max(1,Math.floor((end-begin)/3.42)),span=(end-begin)/n;
    for(const s of [-1,1]){
      for(let i=0;i<n;i++){
        const z=-begin-span*(i+.5);
        const type=['campaign','cases','feature','cases','other'][(i+k+(s<0?0:1))%5];
        bay(kit,half*s,base,z,-s,span-.153,type,i);
      }
    }
    if(hall || design==='post' || design==='oculus'){
      for(let i=0;i<width/3-1;i++){
        const x=-half+(i+1)*3;
        if(g && Math.abs(x-(g.a||0))<g.half+.14 && k<1)continue;
        lights.box(x,base+top-(g && base+g.rise<ceiling-1?.354:.029),-depth/2,.101,.045,depth-.42,0xfffcef);
        if(hall && i%2===0){
          const a=x<0?-half+.18:half-.18;
          m.box(a,base+top/2,-(i+1)*1.87,.46,top,.58,chalk);
        }
      }
    }
  }
}
