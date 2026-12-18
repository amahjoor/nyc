import {fixtureFrame} from './room-model.js';
import {sewingMachine,garmentRack} from './garment-detail.js';

const wood=1,canvas=3,metal=5,light=7;
const ivory=0xece8df,iron=0x272927,oak=0xa77749,brass=0xb69756,chrome=0x979e9e;

// Instead of a row of tinted squares, every stack is folded around a
// short rounded end. Its ticket and its sale colour follow one column.
function stack(m,f,x,z,y,w,d,count,shade,seed){
  const rise=.053;
  for(let j=0;j<count;j++){
    const dx=.006*Math.sin(j*3.2+seed),dz=.009*Math.sin(1.45*j+seed);
    const ring=u=>[[0,.004],[.921,.004],[.985,.009],[1,.023],[.993,.039],[.966,.05],[0,.052]]
      .map(([p,q])=>f.point(u+dx,z+dz+(p-.5)*d,y+rise*j+q));
    m.skin([ring(x-.5*w),ring(x+.5*w)],shade,canvas);
  }
  const top=y+rise*count;
  f.box(x,z-.04,w*.63,d*.56,.008,top-.003,shade,canvas);
  f.box(x+w*.23,z+d/2+.014,.067,.009,.037,top-.047,ivory);
  f.box(x+w*.23,z+d/2+.019,.036,.002,.007,top-.027,iron);
}

function cotton(m,t,r){
  const f=fixtureFrame(m,t),{width:w,box}=f;
  const edge=r.finish.feature;
  if(t.shape==='foldColumn'){
    const seed=t.more.seed;
    if(t.more.wall){
      for(let i=0;i<6;i++)stack(m,f,0,.017,t.y+i*.383,.34,.385,4+(seed+i*7)%3,t.color,seed+i);
    }else{
      stack(m,f,0,.165,t.y,.319,.294,4+seed%3,t.color,seed);
      stack(m,f,0,-.167,t.y,.319,.295,8+seed%2,t.color,seed+1);
    }
    return;
  }
  if(t.shape==='cottonTable'){
    box(0,0,w-.108,.66,.122,0,iron,metal);
    box(0,0,w-.032,.733,.661,.12,ivory);
    for(const side of [-1,1]){
      const v=side*.368;
      for(let j=-1;j<=1;j++){
        box(.49*j,v,.481,.022,.612,.132,0xd5cdc3);
        box(.49*j,v+side*.012,.11,.006,.017,.683,chrome,metal);
      }
    }
    box(0,0,w,.756,.066,.774,0xc7a97d,wood);
    box(0,.38,w,.011,.034,.78,edge);
    return;
  }
  box(0,-.206,w,.03,2.55,0,0xcdbda7,wood);
  box(0,0,w,.438,.112,0,0x453732);
  for(let i=0;i<5;i++)box((i-2)*.411,0,.026,.467,2.319,.107,ivory);
  for(let j=0;j<=6;j++){
    const y=.115+j*.383;
    box(0,0,w,.479,.032,y,ivory);
    if(j)box(0,.141,w-.036,.028,.009,y-.009,0xfff3d9,light);
  }
  box(0,0,w,.453,.103,2.445,edge);
  for(let j=0;j<4;j++){
    const u=(j-1.5)*.411;
    box(u,.232,.173,.016,.065,2.464,ivory);
    for(let i=0;i<=j;i++)box(u+(i-j/2)*.017,.241,.009,.002,.035,2.48,edge);
  }
}

function alterations(m,t){
  const f=fixtureFrame(m,t),{box,rod,width:w,point}=f;
  const h=t.h;
  for(const x of [-.64,.64]){
    for(const z of [-.286,.286])box(x,z,.051,.051,h-.063,0,iron,metal);
    box(x,0,.053,.62,.048,.145,iron,metal);
  }
  box(0,0,w-.151,.582,.038,.193,oak,wood);
  for(let i=-1;i<=1;i++)stack(m,f,i*.394,0,.231,.344,.426,4+((i+2)%3),[0x435875,0x212c40,0x5d7895][i+1],i);
  box(0,0,w-.104,.599,.13,h-.207,0x573421,wood);
  for(let j=-1;j<=1;j++){
    box(j*.464,.311,.453,.052,.124,h-.205,oak,wood);
    box(j*.464,.342,.11,.026,.034,h-.159,brass,metal);
  }
  box(0,0,w,t.d,.08,h-.08,0xb88757,wood);
  const [a,b]=point(.305,.072,0);
  sewingMachine(m,{a,b,y:h,face:t.face,color:0x32504e});
  // Half-fed pant leg, thread spools, chalk and the brass tailor’s rule.
  box(-.182,.118,.609,.295,.027,h,0x324466,canvas);
  box(-.48,.122,.056,.302,.039,h,0x7591ad,canvas);
  for(const y of [.019,.235])rod([-.445,y,h+.03],[.103,y,h+.03],.0029,0xd79453,canvas);
  box(-.24,.331,.9,.049,.009,h,brass,metal);
  for(let i=0;i<41;i++)box(-.664+.021*i,.341,.003,.012+(i%5===0?.02:0),.002,h+.009,iron);
  box(-.592,.044,.031,.062,.015,h,ivory);
  for(let j=0;j<8;j++){
    const x=-.627+.091*j;
    f.lathe(x,-.211,[[h,.031],[h+.107,.031]],0xd6be93,wood,8);
    f.lathe(x,-.211,[[h+.013,.041],[h+.095,.041]],[0xb73e26,0xd09f47,0x284979,0x463629,ivory,iron,0x477164,0xcca279][j],canvas,10);
  }
}

function pack(m,f,u,y,shade,contrast){
  const {point,box,rod}=f;
  const ring=(h,r,d)=>Array.from({length:12},(_,i)=>{
    const angle=i*Math.PI/6;
    return point(u+Math.sin(angle)*r,.012+Math.cos(angle)*d,y+h);
  });
  m.skin([ring(.012,.135,.072),ring(.049,.193,.1),ring(.32,.183,.124),ring(.516,.169,.092),
    ring(.57,.136,.078),ring(.589,.058,.055)],shade,canvas);
  m.skin([ring(.446,.188,.13),ring(.503,.196,.129),ring(.558,.149,.108)],contrast,canvas);
  f.rounded(u,.135,.284,.098,.159,y+.092,.037,shade,canvas);
  box(u,.184,.212,.011,.009,y+.221,iron,metal);
  box(u,.19,.057,.013,.027,y+.201,brass,metal);
  for(const s of [-1,1]){
    const x=u+s*.108;
    box(x,.117,.025,.03,.352,y+.127,iron,canvas);
    box(x,.14,.036,.018,.058,y+.353,0x3f4040,metal);
    box(x,.153,.023,.009,.011,y+.367,brass,metal);
    rod([x,-.04,y+.513],[x,-.151,y+.357],.021,iron,canvas);
    rod([x,-.151,y+.357],[x,-.052,y+.048],.021,iron,canvas);
    rod([u+s*.061,-.007,y+.552],[u+s*.043,-.01,y+.654],.01,iron,canvas);
  }
  rod([u-.043,-.01,y+.654],[u+.043,-.01,y+.654],.01,iron,canvas);
  box(u,.142,.095,.008,.042,y+.471,ivory);
}

function field(m,t){
  const f=fixtureFrame(m,t),{box,rod,width:w}=f;
  box(0,0,w,.57,.114,0,iron,metal);
  for(const s of [-1,1]){
    const x=s*(w*.5-.059);
    box(x,-.18,.057,.057,1.81,.107,iron,metal);
    for(let j=0;j<2;j++){
      const u=(j+.5)*.289*s,shade=[0x992f18,0xf09936,0x314e4c,0x294263][2*j+(s>0?1:0)];
      rod([u,-.123,.253],[u,.194,.253],.134,shade,canvas,.134,14);
      for(const v of [-.08,.112])rod([u,v,.253],[u,v+.031,.253],.139,iron,canvas,.139,14);
      rod([u,.19,.253],[u,.201,.253],.073,iron,canvas,.073,12);
      rod([u,.201,.253],[u,.21,.253],.06,shade,canvas,.06,12);
    }
  }
  for(let j=0;j<2;j++){
    const up=.453+j*.723;
    box(0,.015,w,.524,.037,up,oak,wood);
    box(0,.236,w-.05,.026,.009,up-.01,0xffeab8,light);
    for(let k=-1;k<=1;k++){
      const id=j*3+k+1;
      pack(m,f,k*.44,up+.028,
        [0x263e36,0xb87f38,0x1f2024,0xb3532c,0x444c59,0x66704d][id],id%2?0x382c24:0xbda27b);
    }
  }
  box(0,-.174,w,.084,.073,1.847,iron,metal);
}

function audioCabinet(m,t){
  const {box,rod,lathe}=fixtureFrame(m,t);
  box(0,0,1.103,.466,.131,0,iron,metal);
  box(0,0,1.232,.604,.71,.121,0x764526,wood);
  const colours=[0xd0a372,0x2d393a,0xe9daba,0x913f3c,0x26546c,0x493943];
  for(const s of [-1,1]){
    box(.3*s,.292,.535,.041,.556,.187,0x261b17,wood);
    for(let i=0;i<27;i++)box(s*.3+(i-13)*.018,.308,.016,.038,.436+.067*Math.sin(i*.72),.186,colours[(i*7+s+1)%6]);
    const x=.489*s;
    box(x,0,.231,.355,.382,.832,0x4a3128,wood);
    box(x,.174,.205,.023,.365,.84,0x25201e,canvas);
    for(const [h,r] of [[.965,.086],[1.12,.052]]){
      rod([x,.18,h],[x,.193,h],r,iron,metal,r,18);
      rod([x,.193,h],[x,.204,h],r*.8,0x675652,canvas,.021,18);
      rod([x,.204,h],[x,.215,h],.021,brass,metal);
    }
  }
  box(0,0,.678,.485,.074,.832,iron,metal);
  lathe(-.071,0,[[.906,.204],[.934,.204]],chrome,metal,24);
  lathe(-.071,0,[[.934,.191],[.94,.191]],0x191a1d,0,32);
  lathe(-.071,0,[[.94,.06],[.942,.06]],0xcaa249,0,20);
  lathe(-.071,0,[[.942,.006],[.968,.006]],chrome,metal);
  lathe(.223,-.115,[[.906,.045],[.981,.045]],chrome,metal);
  rod([.223,-.115,.977],[.123,.068,.958],.006,brass,metal);
  rod([.123,.068,.958],[.064,.099,.955],.011,iron,metal);
  box(.064,.099,.033,.025,.021,.94,0xd96141);
}

export function collectionFixture(m,t,room){
  switch(t.shape){
    case 'cottonWall':case 'cottonTable':case 'foldColumn':cotton(m,t,room);break;
    case 'alterations':alterations(m,t);break;
    case 'packDisplay':field(m,t);break;
    case 'listeningCabinet':audioCabinet(m,t);break;
    case 'vintageRail':garmentRack(m,t);break;
    default:return false;
  }
  return true;
}
