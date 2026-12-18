import {fixtureFrame} from './room-model.js';
import {fashionBays,fittingGlass} from './display-stock.js';

const honey=0x9a6844,grain=0x6f452e,paper=0xe6dbc3,clay=0xb4663c,brass=0xb99666;
const ink=0x262627,stone=0xdfd6c2,plaster=0xe9dfcd,steel=0x888b8b,red=0xe63b17;
const oak=1,marble=2,cloth=3,metal=5,lit=7;

function recess(m,print){
  // Concentric plaster reveals, including the narrow strip of light at
  // the back of each opening. No extra lights, alpha tests or render passes.
  const {a,b,side}=print;
  const outline=(depth,r)=>{
    const x=a-side*depth;
    const points=[[x,b-r,.22]];
    for(let i=0;i<=16;i++){
      const f=i*Math.PI/16;
      points.push([x,b-Math.cos(f)*r,2.09+Math.sin(f)*r]);
    }
    points.push([x,b+r,.22]);
    return points;
  };
  const base=outline(.025,.696);
  m.skin([outline(.011,.696),base],0xc9bda6,marble);
  m.skin([outline(.026,.69),outline(.04,.663)],0xffefd8,lit,false);
  m.skin([outline(.039,.663),outline(.121,.682),outline(.131,.706),outline(.123,.784),
    outline(.013,.791)],plaster,marble,false);
  m.box(a-side*.126,b,.212,1.65,.092,.184,stone,marble);
}

function denim(m,t){
  const {width:w,box,rod,point}=fixtureFrame(m,t);
  const tones=[0x22314a,0x233042,0x384b62,0x6d879c,0x3c5264];
  box(0,-.208,w,.056,t.h,.0,0x3e251b,oak);
  box(0,0,w-.082,.42,.161,0,ink,metal);
  for(const side of [-1,1]){
    for(const v of [-.19,.202])
      box(side*(w/2-.04),v,.058,.048,t.h-.119,.101,ink,metal);
    box(side*w*.165,0,.034,.424,1.67,.175,grain,oak);
  }
  box(0,0,w,.48,.172,2.317,honey,oak);
  for(let n=0;n<=5;n++){
    const h=.179+n*.427;
    box(0,0,w,.476,.047,h,honey,oak);
    box(0,.239,w-.04,.007,.008,h+.008,brass,metal);
    if(n===5)continue;
    if(n===4){
      // Rolled bolts in the open top cubby, including the cardboard cores.
      for(let j=0;j<7;j++){
        const x=(j-3)*.21, y=h+.193;
        rod([x,-.156,y],[x,.195,y],.094,tones[j%5],cloth,.094,10);
        for(const z of [-.073,.117])rod([x,z,y],[x,z+.031,y],.095,paper,cloth,.095,10);
        rod([x,.194,y],[x,.201,y],.036,clay,oak,.036,9);
        rod([x,.2,y],[x,.204,y],.028,ink,0,.028,8);
      }
      continue;
    }
    for(let j=-1;j<=1;j++){
      const layers=3+(n+2*j+3)%3;
      for(let k=0;k<layers;k++){
        const u=j*w*.317+.019*Math.sin((n+k)*7+j),v=.023+.012*Math.cos(j*9+k),y=h+.05+k*.061;
        const col=tones[(k+(n+2)*3+j)%5];
        const [a,b]=point(u,v,y);
        m.rounded(a,b,.369,.388,.058,y,.025,col,cloth);
        box(u,v+.184,.326,.015,.012,y+.027,0x1c2b3c,cloth);
        box(u+.045,v+.193,.012,.01,.054,y+.003,col,cloth);
        box(u-.101,v+.197,.089,.007,.046,y+.006,0xc18a52,oak);
        box(u-.104,v+.202,.061,.005,.012,y+.023,grain);
      }
      box(j*w*.317,.246,.129,.014,.039,h+.005,brass,metal);
      box(j*w*.317,.254,.108,.004,.026,h+.013,paper);
      box(j*w*.317,.257,.076,.002,.007,h+.022,ink);
    }
  }
  box(0,.18,w-.113,.049,.017,2.308,0xffecd2,lit);
}

// Molded running shoes. The heel, throat and toe box vary in width,
// height, rocker angle and piping instead of scaling a single oval.
function trainer(m,f,x,v,h,color,accent){
  const {point,rod}=f;
  const last=[[-.146,.022,.014,.064],[-.126,.044,0,.111],[-.084,.058,0,.136],
    [-.045,.053,.006,.115],[-.009,.046,.008,.139],[.035,.058,.002,.107],
    [.072,.064,.0,.081],[.119,.056,.009,.074],[.145,.024,.028,.065]];
  const section=(i,a,b,stretch)=>Array.from({length:8},(_,j)=>{
    const a1=j*Math.PI/4,[u,r]=last[i];
    return point(x+u,v+Math.sin(a1)*r*stretch,h+a+(.5+.5*Math.cos(a1))*(b-a));
  });
  m.skin(last.map((q,i)=>section(i,q[2],q[2]+.014,1)),ink,4);
  m.skin(last.map((q,i)=>section(i,q[2]+.007,q[2]+.037,1.04)),paper,4);
  m.skin(last.map((q,i)=>section(i,q[2]+.022,q[3],1)),color,cloth);
  for(let j=0;j<4;j++){
    const u=x-.02+j*.021, y=h+.13-j*.009;
    rod([u,v-.028,y-.011],[u+.01,v+.029,y-.003],.0038,paper,cloth);
  }
  const seam=(a,b)=>rod([x+a[0],v+a[1],h+a[2]],[x+b[0],v+b[1],h+b[2]],.006,accent,cloth,.004);
  seam([-.108,.051,.082],[-.023,.046,.058]);
  seam([-.023,.046,.058],[.069,.061,.058]);
  f.box(x-.078,v,.057,.04,.013,h+.111,ink,4);
}

function shoeWall(m,t){
  const f=fixtureFrame(m,t), {box,width:w}=f;
  box(0,-.163,w,.052,t.h,0,ink,metal);
  for(let i=0;i<22;i++)box((i-10.5)*.063,-.12,.017,.032,t.h-.05,.014,0x4d5052,metal);
  for(const side of [-1,1])box(side*(w*.5-.019),-.099,.031,.143,t.h,.004,steel,metal);
  const tints=[red,0xd9c6a5,0x242c3f,0x819392,0xc3c834,ink];
  for(let i=0;i<4;i++){
    const h=.481+i*.456;
    for(let j=-1;j<=1;j++){
      const u=.446*j,z=.084;
      box(u,0,.416,.316,.031,h,steel,metal);
      box(u,.132,.35,.024,.009,h-.009,0xfff5dc,lit);
      trainer(m,f,u,.046,h+.031,tints[(2*i+j+1)%6],i%2?ink:red);
      box(u,.148,.092,z*.25,.041,h,paper);
      box(u,.16,.069,.004,.009,h+.021,ink);
    }
  }
  box(0,-.01,w,.322,.26,.009,ink,metal);
  for(const key of [2.17,.231])box(0,.003,w,.341,.061,key,red,metal);
}

function desk(m,t,house){
  const {a,b,w,d,h}=t, gallery=house==='gallery',track=house==='track';
  const top=gallery?stone:track?steel:honey,detail=gallery?marble:track?metal:oak;
  m.rounded(a,b,w-.097,d-.067,.108,0,.041,ink,metal);
  m.rounded(a,b,w-.025,d-.016,h-.162,.104,.065,track?ink:gallery?plaster:grain,detail);
  m.rounded(a,b,w+.006,d+.014,.064,h-.064,.049,top,detail);
  if(gallery)return;
  if(track){
    for(let i=0;i<5;i++)m.rod([a-.513+i*.152,b-d/2,.175],[a-.274+i*.152,b-d/2,.885],.042,i<2?red:steel,metal,.042,4);
  }else {
    for(let i=0;i<4;i++)for(const s of [-1,1]){
      const x=a+s*.333,z=b-d/2,y=.122+i*.20;
      m.box(x,z,.65,.031,.186,y,honey,oak);
      m.box(x,z-.023,.181,.019,.065,y+.07,brass,metal);
      m.rod([x-.084,z-.045,y+.075],[x+.084,z-.045,y+.075],.013,ink,metal);
    }
  }
}

export function fashionFixture(m,t,house){
  if(t.more?.wrap)desk(m,t,house);
  else if(t.shape==='runningWall')shoeWall(m,t);
  else if(t.shape==='denimShelves')denim(m,t);
  else return false;
  return true;
}

function tracks(m,room){
  // A slotted panel carries backlit direction stripes and signed uprights.
  for(const s of [-1,1]){
    const start=Math.max(.14,room.returns?.find(r=>r.side===s)?.length||0);
    const span=room.depth-start-.05;
    if(span<.1)continue;
    const b=start+span/2,x=s*room.width/2;
    m.box(x-s*.031,b,.053,span,.165,.01,ink,metal);
    for(const up of [1.222,2.79,2.901]){
      m.box(x-s*.038,b,.062,span,.068,up,ink,metal);
      m.box(x-s*.074,b,.022,span,.026,up+.02,up<2?red:0xfff2df,up<2?metal:lit);
    }
    const n=Math.ceil(span/2.2);
    for(let j=0;j<n;j++){
      const at=start+.08+j*span/n;
      m.box(x-s*.036,at,.057,.099,2.63,.17,steel,metal);
      for(let k=0;k<19;k++)m.box(x-s*.067,at,.009,.026,.072,.236+k*.13,ink,metal);
    }
  }
  for(let i=0;i<3;i++){
    const run=room.depth-.36;
    m.box((i-1)*.145,room.depth/2,.046,run,.037,2.98,i===1?red:steel,metal);
  }
}

function collectionLights(m,{finish,width,depth,returns}){
  const basics=finish.house==='basics',w=width;
  const rows=Math.ceil(depth/2.2),length=(depth-.24)/rows;
  for(let i=0;i<rows;i++){
    const b=.12+(i+.5)*length;
    if(basics){
      const cols=Math.floor(w/1.9),span=(w-.34)/cols;
      for(let j=0;j<cols;j++){
        const x=(j-(cols-1)/2)*span;
        m.box(x,b,span-.182,length-.21,.041,3.026,0xb9baba,metal);
        m.box(x,b,span-.241,length-.257,.023,3.01,0xfffcf0,lit);
      }
    }else{
      m.box(0,b,w-.05,.184,.167,2.905,grain,oak);
      for(const s of [-1,1])m.box(s*.414,b,.062,length,.042,2.867,0xffdb92,lit);
    }
  }
  for(const side of [-1,1]){
    const start=Math.max(.14,returns?.find(r=>r.side===side)?.length||0);
    const x=side*(w*.5-.046),len=depth-start-.134,b=start+len/2;
    if(len<=.12)continue;
    m.box(x,b,.061,len,.134,.01,basics?steel:grain,basics?metal:oak);
    for(let y=2.694;y<2.98;y+=.097)m.box(x,b,.078,len,.052,y,basics?paper:honey,oak);
    m.box(x-side*.03,b,.045,len,.027,2.666,basics?0xfffbf3:0xffd285,lit);
  }
  if(!basics)for(let x=-w/2+.047;x<w/2-.03;x+=.132){
    m.box(x,depth-.055,.084,.082,1.70,.013,honey,oak);
  }
  m.box(0,.103,w-.03,.146,.71,2.341,basics?0xefece9:grain,basics?metal:oak);
  m.box(0,.131,w-.03,.076,.024,2.331,basics?finish.feature:0xffd283,basics?0:lit);
}

function girders(m,room) {
  for(let i=0,b=2.87;b<room.depth-.178;b+=3,i++){
    const span=room.width-.145;
    for(const y of [2.786,3.032])m.box(0,b,span,.23,.026,y,ink,metal);
    m.box(0,b,span,.057,.226,2.811,ink,metal);
    for(let x=-span/2+.275;x<span/2-.13;x+=.89)m.box(x,b,.019,.174,.216,2.815,0x443f39,metal);
    for(const s of [-1,1]){
      if(room.returns?.some(r=>r.side===s && r.length>b-.22))continue;
      const x=s*(room.width/2-.095);
      m.box(x,b,.131,.14,2.83,.02,ink,metal);
      m.box(x,b,.166,.22,.186,.03,ink,metal);
      for(const z of [-1,1]){
        m.box(x,b+z*.076,.177,.018,2.55,.19,0x393439,metal);
        for(const y of [.27,1.1,2.61])m.rod([x,b+z*.081,y],[x,b+z*.099,y],.018,brass,metal);
      }
      m.rod([x,b,2.21],[x-s*.638,b,2.83],.061,ink,metal,.063,4);
    }
  }
  for(let j=0;j<3;j++){
    const x=(j-1)*.132;
    m.rod([x,.07,2.96],[x,room.depth-.076,2.96],j===2?.046:.024,j===1?clay:ink,metal);
  }
  for(let b=1.47;b<room.depth-.46;b+=3){
    m.lathe(0,b,[[2.69,.014],[3.09,.014]],ink,metal);
    m.lathe(0,b,[[2.48,.263],[2.504,.266],[2.622,.103],[2.71,.069]],0x36504b,metal,18);
    m.lathe(0,b,[[2.472,.244],[2.48,.245]],0xffd296,lit,18);
  }
}

export function fittingMirror(m,room){
  const glass=fittingGlass(room);
  if(!glass)return;
  const {b,outline}=glass, rib=(z,edge)=>outline(edge).map(([a,y])=>[a,b+z,y]);
  const track=room.finish.house==='track', edge=track?ink:brass;
  m.skin([rib(.025,.043),rib(.013,.043)],ink,metal);
  m.skin([rib(.009,-.005),rib(-.005,-.003),rib(-.018,.011),rib(-.02,.039),
    rib(-.005,.057),rib(.083,.057)],edge,metal,false);
  m.skin([rib(-.021,.021),rib(-.021,.031)],track?red:0xffedc4,lit,false);
}

export function fashionInterior(m,room){
  const {width:w,depth:d,finish}=room;
  const museum=finish.house==='gallery', track=finish.house==='track';
  if(finish.house==='basics'||finish.house==='trail')return collectionLights(m,room);
  if(track)tracks(m,room);
  else if(!museum)girders(m,room);
  for(const print of fashionBays(room)){
    if(museum)recess(m,print);
    else {
      const x=print.a-print.side*.046,at=print.up+print.h+.126;
      m.box(x,print.b,.066,print.h*.661+.11,print.h+.074,print.up-.021,track?ink:grain,track?metal:oak);
      m.box(x-print.side*.083,print.b,.175,.516,.036,at,track?ink:brass,metal);
      m.box(x-print.side*.144,print.b,.038,.421,.011,at-.011,0xffe1bb,lit);
    }
  }
  if(!track)for(const side of [-1,1]){
    const start=Math.max(.13,room.returns?.find(r=>r.side===side)?.length||0),span=d-start;
    if(span<.24)continue;
    const x=side*(w/2-.04),b=d-span/2;
    m.box(x,b,.064,span,.15,.015,museum?stone:grain,museum?marble:oak);
    m.box(x,b,.071,span,.012,.168,brass,metal);
    m.box(x,b,.074,span,.103,2.951,museum?plaster:ink,museum?marble:metal);
    m.box(x-side*.037,b,.021,span,.018,2.93,museum?0xfff4d1:brass,museum?lit:metal);
  }
  if(museum){
    // Closely spaced battens stop at the shop's name over the tills.
    for(let x=-w/2+.072;x<w/2-.043;x+=.092)m.box(x,d-.046,.054,.065,1.76,.019,stone,marble);
    m.box(0,d-.082,w-.17,.146,.049,1.775,plaster,marble);
    m.box(0,d-.089,w-.19,.105,.012,1.824,0xffdfb6,lit);
  }
  m.box(0,.079,w-.04,.086,.739,2.315,museum?plaster:ink,museum?marble:metal);
  m.box(0,.121,w-.06,.072,.062,2.306,track?red:brass,metal);
  m.box(0,.154,w-.09,.028,.017,2.329,0xffedd0,lit);
}
