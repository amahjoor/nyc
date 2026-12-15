import {keepsakeStand} from './keepsake-stand.js';
import * as THREE from './vendor/three.module.min.js';
import {fixtureFrame,roomModel} from './room-model.js';
import {useRoomShade} from './shop-daylight.js';
import {buildRoomMirror} from './salon-mirrors.js';
import {vase} from './house-plants.js';
import {makeBed,bedCushions} from './hotel-bedroom.js';
import {tiledBath} from './hotel-bath.js';
import {bedsideLamp,hardbacks,hotelFixture} from './hotel-furniture.js';

const sides=[-1,1],ebony=0x242322,cream=0xfff8ed;

function shell(m,r){
  const {width:w,depth:d,finish:h,ceiling:c,side}=r;
  const oak=h.wood;
  const plain=h.hotel==='gallery',loft=h.hotel==='warehouse';
  const width=w/Math.round(w/.164);
  const floor=[0xa37b57,0x926f4f,0x896344,0x977053,0x835d3e];
  m.box(0,d/2,w+.02,d+.01,.066,-.075,0x463637);
  for(let j=0;j<Math.round(w/width);j++){
    let b=0;
    for(let i=0;b<d-.001;i++){
      const l=Math.min(d-b,i?2.12:.62+(j%5)*.31);
      m.box((j+.5)*width-w/2,b+l/2,width-.003,l-.004,.026,-.026,floor[(j*19+i*11)%5],1);
      b+=l;
    }
  }
  if(r.rug){
    const {a,b,w,d}=r.rug;
    m.rounded(a,b,w,d,.013,.002,.017,0x4f352b,3);
    const p=(x,z)=>[a+x*w/2,b+z*d/2,.016];
    m.quad(p(-1,-1),p(1,-1),p(1,1),p(-1,1),cream,3,h.rug);
  }
  m.box(0,d/2,w+.08,d+.1,.073,c,h.ceiling);
  m.box(0,d+.061,w+.07,.122,c+.035,-.02,r.wall);
  for(const q of sides){
    m.box(q*(w/2+.05),d/2,.1,d+.01,c+.033,-.02,loft&&side===q?0xaca397:r.wall);
    m.box(q*(w/2-.02),d/2,.042,d,.14,0,oak,1);
    m.box(q*(w/2-.036),d/2,.078,d,.083,c-.091,plain?h.ceiling:oak,1);
    m.box(q*(w/2-.065),d/2,.03,d,.021,c-.105,loft?ebony:h.metal,5);
  }
  m.box(0,d-.022,w,.055,.146,0,oak,1);
  m.box(0,d-.031,w,.071,.081,c-.087,oak,1);
  for(const x of sides)for(let i=0;i<2;i++){
    const a=x*w*.239,b=Math.min(d-.46,i?Math.max(2.98,Math.min(4.5,d-.94)):1.5);
    m.lathe(a,b,[[c-.042,.095],[c-.023,.108],[c,.108]],loft?ebony:h.metal,5,14);
    m.lathe(a,b,[[c-.045,.074],[c-.042,.074]],0xffe9bb,7,14);
  }
}

function windows(m,glass,r){
  const {width:w,ceiling:c,finish:h}=r;
  const half=w/2,loft=h.hotel==='warehouse',modern=h.hotel==='gallery';
  const metal=loft?0x262422:modern?0x5c574a:h.wood;
  const sill=modern?.437:.635,top=Math.min(c-.286,loft?2.64:2.39);
  const glassW=w-(loft?.641:1.039);
  const panes=loft?6:w>5.4?4:3,step=glassW/panes;
  m.box(0,0,w,.176,sill,0,r.wall);
  m.box(0,0,w,.184,c-top,top,r.wall);
  m.box(0,.046,w,.26,.063,sill-.035,h.wood,1);
  m.box(0,.09,w,.205,.147,0,h.wood,1);
  for(const q of sides){
    m.box(q*(w+glassW)/4,0,(w-glassW)/2,.138,top-sill,sill,r.wall);
    m.box(q*glassW/2,.027,.117,.159,top-sill+.035,sill-.017,metal,5);
  }
  glass.quad([-glassW/2,.012,sill],[glassW/2,.012,sill],[glassW/2,.012,top],[-glassW/2,.012,top],cream,13);
  for(let j=1;j<panes;j++){
    const x=-glassW/2+j*step;
    m.box(x,.031,.062,.105,top-sill,sill,metal,5);
    m.box(x,.088,.031,.016,top-sill,sill,loft?ebony:h.metal,5);
  }
  for(const y of [sill+.039,top-.029,...(modern?[]:loft?[1.418,2.061]:[1.572])]){
    m.box(0,.031,glassW,.113,.063,y-.031,metal,5);
  }
  if(!modern)for(const q of sides){
    const a=q*(glassW/2-step*.5);
    const y=loft?1.421:1.574;
    m.box(a,.087,.171,.052,.014,y,h.metal,5);
    m.rod([a-.042,.123,y],[a+.042,.119,y+.019],.012,h.metal);
  }
  m.rod([-half,.208,c-.162],[half,.208,c-.162],.023,h.metal);
  for(const q of sides){
    const n=72,position=[],index=[];
    for(let i=0;i<=n;i++)for(let j=0;j<=8;j++){
      const f=i/n,t=j/8,k=position.length/3;
      const phi=f*38.1+Math.sin(f*32)*.236;
      const x=q*(half-.036-f*(.835-.237*t-.101*Math.sin(Math.PI*t)));
      const b=.257+.063*Math.cos(phi+.49*t)+.013*Math.cos(phi*2)+.154*(1-t)**8;
      position.push(x,b,.029+t*(c-.219)+.018*Math.cos(phi)*(1-t));
      if(j&&i)index.push(k-10,k-1,k,k,k-9,k-10);
    }
    m.indexed({position},index,(a,b,y)=>[a,b,y],()=>[loft?0xcec3af:modern?0xd9c09f:h.accent,35]);
    for(let j=0;j<7;j++){
      const a=q*(half-.073-j*.086);
      m.rod([a,.212,c-.158],[a,.229,c-.225],.012,h.metal);
    }
  }
}

function hallDoor(m,r){
  const {a,b}=r.exit,{finish:h}=r;
  const frame=fixtureFrame(m,{a,b,face:[0,-1]});
  const {wood,metal}=h;
  frame.box(0,.026,1.124,.067,2.254,.001,wood,1);
  frame.box(0,.062,.973,.027,2.131,.029,ebony);
  frame.box(0,.077,.944,.042,2.108,.036,wood,1);
  for(const q of sides){
    frame.box(.503*q,.065,.062,.063,2.163,.012,wood,1);
    for(const y of [.235,1.051,1.831])frame.lathe(.471*q,.106,[[y,.008],[y+.123,.008]],metal,5,8);
  }
  for(const y of [.239,.737,1.882])frame.box(0,.101,.726,.018,.017,y,metal,5);
  frame.box(.379,.113,.088,.052,.262,.895,metal,5);
  frame.box(.379,.142,.058,.011,.066,1.061,ebony);
  frame.rod([.38,.138,.985],[.38,.196,.985],.021,metal);
  frame.rod([.38,.196,.985],[.237,.196,.985],.017,metal);
  frame.rod([0,.099,1.543],[0,.134,1.543],.019,metal);
  frame.box(-.116,.131,.254,.06,.052,2.029,metal,5);
  frame.rod([-.128,.158,2.056],[.097,.229,2.112],.009,metal);
  frame.rod([.097,.229,2.112],[.281,.119,2.196],.009,metal);
}

function writingTable(m,r){
  const {desk:t,finish:h,side}=r;
  const f=fixtureFrame(m,{...t,face:[side,0]});
  const w=t.d,y=t.h;
  const {metal,wood}=h;
  for(const s of sides){
    for(const q of sides){
      f.rod([s*(w/2-.102),q*.189,.009],[s*(w/2-.135),q*.169,y],.018,wood,1,.031);
      f.lathe(s*(w/2-.102),q*.189,[[.009,.021],[.123,.021]],metal,5,8);
    }
    f.box(s*(w/4-.023),.02,w/2-.063,.418,.136,y-.195,wood,1);
    f.rod([s*w*.252,.226,y-.13],[s*w*.252,.266,y-.13],.015,metal);
  }
  f.rounded(0,0,w,t.w,.071,y-.071,.032,wood,1);
  f.rounded(0,0,w+.009,t.w+.007,.008,y-.061,.033,metal,5);
  hardbacks(m,f,w*.5-.201,-.039,y,h.second,h.art[2]);
  const [a,b]=f.point(.067,.017,0);
  vase(m,a,b,y,.123,h.metal);
  // Hotel stationery, a brass pen and the courtesy tray.
  const left=-w/2+.296;
  f.rounded(left,-.107,.477,.209,.023,y,.026,h.accent,3);
  f.box(left+.048,-.082,.108,.123,.011,y+.024,cream);
  f.rod([left+.115,-.166,y+.028],[left+.111,-.032,y+.028],.005,metal);
  for(const delta of [-.159,-.051]){
    f.lathe(left+delta,-.081,[[y+.024,.031],[y+.095,.044],[y+.098,.04],[y+.039,.033]],cream,6,14);
    f.lathe(left+delta,-.081,[[y+.082,.038],[y+.084,.038]],0x4e3727,6);
  }
  const height=1.247,span=Math.min(w*.589,.899);
  f.box(0,-.231,span+.176,.074,.835,height,wood,1);
  f.box(0,-.192,span+.092,.024,.766,height+.036,cream);
  f.print(0,-.172,height+.091,span,.64,h.art[(r.level+2)%4]);
  f.rod([0,-.207,2.119],[0,-.089,2.119],.013,metal);
  f.rod([-.274,-.089,2.121],[.274,-.089,2.121],.026,metal);
  f.box(0,-.088,.51,.035,.007,2.092,0xffe8bd,7);
}

function dressing(m,r,t){
  const f=fixtureFrame(m,{...t,face:[r.side,0]});
  const {metal,wood}=r.finish;
  f.box(0,0,t.d,t.w,t.h-.121,.107,wood,1);
  for(const q of sides){
    const u=q*t.d*.25;
    f.box(u,t.w*.5,t.d*.5-.024,.029,t.h-.216,.124,wood,1);
    for(const y of [.93,1.27])f.rod([q*.073,t.w*.5,y],[q*.073,t.w*.5+.056,y],.011,metal);
    f.lathe(q*.073,t.w*.5+.056,[[.89,.013],[1.3,.013]],metal,5,10);
    for(let j=0;j<6;j++)f.box(u,t.w*.5+.018,t.d*.375,.009,.017,1.694+.042*j,ebony,1);
  }
}

function bedsides(m,r,t){
  const {finish:h,side}=r;
  const f=fixtureFrame(m,{...t,face:[-side,0]});
  for(const s of sides)for(const q of sides){
    f.lathe(s*.19,q*.196,[[.013,.014],[.334,.021]],h.metal,5,8);
  }
  f.rounded(0,0,.491,.486,.214,.295,.031,h.wood,1);
  f.rounded(0,0,t.d,t.w,.047,.495,.036,0xe0d6c2,2);
  f.box(0,.245,.452,.035,.143,.323,h.wood,1);
  f.rod([0,.261,.393],[0,.286,.393],.019,h.metal);
  bedsideLamp(f,0,0,t.h,h);
  if(t.b>r.bed.b){
    f.box(.063,.178,.171,.114,.054,t.h,ebony,4);
    f.box(.047,.178,.085,.073,.011,t.h+.054,0xb7ac9f,5);
    f.rounded(.119,.178,.035,.101,.035,t.h+.051,.017,0x282525,4);
  }else{
    f.rounded(.016,.17,.196,.127,.019,t.h,.015,h.accent,1);
    f.box(.021,.17,.181,.112,.014,t.h+.016,cream);
    f.rod([-.035,.203,t.h+.034],[.092,.193,t.h+.034],.005,h.metal);
  }
}

// Two material batches and, near the basin only, one live reflection.
// All coordinates are local in height, keeping precision at high floors.
export function buildGuestRoom(plan,keepsake){
  const group=new THREE.Group(),m=roomModel(plan,0),glass=roomModel(plan,0);
  group.name=plan.name;
  group.position.y=plan.floor;
  group.userData.floorY=plan.floor;
  shell(m,plan);
  windows(m,glass,plan);
  hallDoor(m,plan);
  const pillows=makeBed(m,plan),end=m.mark();
  writingTable(m,plan);
  for(const t of plan.things){
    if(t.shape==='wardrobe')dressing(m,plan,t);
    if(t.shape==='nightstand')bedsides(m,plan,t);
  }
  for(const s of plan.seats){
    hotelFixture(m,{...s.fixture,face:[s.da,s.db],shape:'bench',h:s.seatHeight,color:plan.finish.second},plan);
  }
  let disposeMirror;
  if(plan.bath){
    tiledBath(m,glass,plan);
    const a=plan.side*(plan.width/2-.109),b=plan.bath.start+.573;
    disposeMirror=buildRoomMirror(plan,0,group,{side:-plan.side,name:'Vanity mirror',
      sections:[[[a,b-.339,1.167],[a,b+.339,1.167],[a,b+.339,2.112],[a,b-.339,2.112]]],
      visible:eye=>eye.b>plan.bath.start-.056&&eye.b<plan.depth-.02&&plan.side*(eye.a-plan.bath.wall)>-.86});
  }
  const inside=m.mesh(),panes=glass.mesh(null,true);
  const release=useRoomShade(plan);
  inside.name='Hotel bedroom and joinery';
  panes.name='Window and shower glass';
  group.add(inside,panes);
  group.traverse(o=>o.layers.set(1));
  const setKeepsake=keepsakeStand(plan,group);
  setKeepsake(keepsake);
  const settle=bedCushions(plan,inside.geometry,pillows,end);
  return {plan,group,setKeepsake,settle,floor:plan.floor,privateRoom:true,guestRoom:true,actors:[],occupied:new Set(),
    dispose(){
      setKeepsake();
      group.removeFromParent();
      release();disposeMirror?.();
      for(const model of [inside,panes]){
        model.geometry.dispose();model.material.dispose();
      }
    }};
}
