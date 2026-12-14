import {hangingLamp} from './room-lamps.js';
import {fixtureFrame} from './room-model.js';

const steel=0xb1b3ac,gold=0xcc9950,dark=0x292623,white=0xf2e7cc,black=0x16181a;
const tau=2*Math.PI;
const shade=0x543123;

function ceilingFan(m,r,turns,b,seed){
  const y=2.712;
  m.lathe(0,b,[[y-.085,.056],[y-.062,.089],[y+.012,.114],[y+.097,.123],
    [y+.116,.051],[y+.134,.016],[3.025,.016],[3.054,.076],[3.077,.084]],dark,5,16);
  m.lathe(0,b,[[y-.013,.114],[y+.003,.115]],gold,5,16);
  m.lathe(0,b,[[y-.17,.022],[y-.153,.061],[y-.093,.087],[y-.075,.063]],0xffebbd,7);
  m.rod([.058,b,y-.026],[.084,b,y-.311],.002,steel);
  m.lathe(.084,b,[[y-.338,.009],[y-.312,.012]],gold,5,6);
  const start=m.mark(),n=seed%2?5:4;
  for(let i=0;i<n;i++){
    const phi=i*tau/n+.1*seed,c=Math.cos(phi),s=Math.sin(phi);
    // Keep the blade hubs round in rooms with a skewed front.
    const pt=(x,z,up)=>{
      const v=s*x+c*z;
      return [x*c-z*s-(r.skew||0)*v,b+v,y+.045+up-z*.155];
    };
    m.rod(pt(.093,0,0),pt(.243,0,0),.011,gold,5,.023);
    const blade=(radius,w)=>[pt(radius,-w,-.008),pt(radius,w,-.008),pt(radius,w,.008),pt(radius,-w,.008)];
    m.skin([blade(.173,.042),blade(.223,.062),blade(.606,.077),blade(.653,.064),blade(.69,.031)],seed%2?shade:0x794629,1);
    m.rod(pt(.19,-.043,.009),pt(.19,.043,.009),.006,gold);
  }
  turns.push({start,end:m.mark(),pivot:[0,b],period:1.091+(seed%5)*.143});
}

// A cord and folded paper garland between the two beam ends. Different
// pierced designs leave a silhouette and actual holes under backlight.
function banderitas(m,w,b){
  const colors=[0xd65862,0xe79b24,0x259273,0x197495,0xb35597,0xe1c563];
  const n=Math.floor(w/.384);
  const pos=(u,v,h)=>[w*(u/n-.5),b+v,2.924-.343*Math.sin(Math.PI*u/n)+h];
  for(let i=0;i<n;i++){
    const color=colors[(i+Math.round(b*3))%colors.length];
    m.rod(pos(i,0,0),pos(i+1,0,0),.004,shade,1,.004,4);
    const edge=(x,y)=>pos(i+x,y*.15+(x-.5)*.069,-y);
    for(let j=0;j<7;j++){
      const a=.083+.119*j,c=a+.116;
      const y=.178+.029*(j%2)+.011*(j===3?1:0);
      const hole=(i+j)%3===0?.077:0;
      m.quad(edge(a,.006),edge(c,.006),edge(c,.069),edge(a,.069),color,3);
      m.quad(edge(a,.069+hole),edge(c,.069+hole),edge(c,y),edge(a,y),color,3);
    }
  }
}


// Rear kitchen stock lives above shoulder height. The shelf skips the
// glazed return at a corner, even where the steam line continues past it.
export function kitchenShelves(m,r){
  const f=r.finish,side=-r.width/2;
  const offset=Math.max(.59,r.returns?.find(t=>t.side===-1)?.length||0)+.171;
  const end=r.depth-1.573;
  const n=Math.floor((end-offset)/1.276);
  if(n<1)return;
  const run=(end-offset)/n;
  const palettes=f.comedor==='grill'?[0xcd783a,0x791a0c,0x724331,0xa29c56]:
    f.fast?[0xcf3e15,0xe48a10,0xf2da92,0x56713e]:[0x35382e,0x7b3e26,0x416052,0x916238];
  const y=2.064;
  for(let i=0;i<n;i++){
    const b=offset+run*(i+.5);
    if(i%3===0){
      // A framed placard beside the pass is hung above staff.
      const size=Math.min(run-.169,1.043);
      m.box(side+.029,b,.041,size+.09,size+.09,1.407,shade,1);
      m.box(side+.052,b,.011,size+.036,size+.036,1.434,f.accent,5);
      const tile=f.tiles[(i/3+(f.fast?0:2))%4];
      m.picture(side+.063,b,1.451,size,size,tile,-1);
      continue;
    }
    const wood=f.fast?steel:shade;
    const width=run-.032;
    const frame=fixtureFrame(m,{a:side,b,face:[1,0],w:.25,d:width});
    const {box,rod,lathe}=frame;
    box(0,.126,width,.226,.036,y-.036,wood,f.fast?5:1);
    box(0,.229,width,.022,.032,y-.051,f.accent,5);
    box(0,.191,width-.082,.023,.006,y-.039,0xffe6b8,7);
    for(const s of [-1,1]){
      const u=s*(width/2-.097);
      box(u,.037,.023,.038,.227,y-.265,dark,5);
      rod([u,.042,y-.224],[u,.211,y-.04],.009,steel);
    }
    const count=Math.floor(width/.128);
    for(let j=0;j<count;j++){
      const u=(j+.5-count/2)*(width-.026)/count;
      const v=.116+.021*Math.sin(j*8.661+i);
      const index=i*9+Math.floor(j*.333)+f.seed%53;
      const tone=palettes[index%4],paper=index%2?white:0xf4b844;
      if(index%5===2){
        for(let k=0;k<2+(j%3);k++){
          const h=y+k*.069;
          lathe(u,v,[[h,.055],[h+.045,.058],[h+.061,.049]],0xe6e0cb,6,10);
          lathe(u,v,[[h+.054,.061],[h+.066,.06]],steel,5,10);
        }
      }else if(index%5===3){
        const level=y+.216+.024*(j%2);
        box(u,v,.103,.149,level-y,y,0xb97c49,3);
        box(u,v+.072,.079,.012,.089,y+.083,paper,3);
        box(u,v+.078,.057,.009,.014,y+.122,tone,3);
        box(u,v,.122,.041,.016,level,shade,3);
      }else{
        const top=y+.233+(index%3)*.038;
        lathe(u,v,[[y,.037],[y+.014,.044],[top-.113,.044],[top-.066,.019],[top,.016]],tone,10,9);
        lathe(u,v,[[y+.04,.045],[top-.14,.045]],paper,3,9);
        lathe(u,v,[[y+.062,.0455],[y+.079,.0455]],tone,3,9);
        lathe(u,v,[[top-.026,.02],[top+.002,.021]],index%2?dark:gold,5,7);
      }
    }
  }
}

export function comedorDetails(m,r,turns){
  if(r.things.some(t=>t.shape==='hotServery' && t.solid))kitchenShelves(m,r);
  const {finish:f,width:w,depth:d}=r;
  const mexican=r.place.kind==='mexican'&&f.comedor!=='habana';
  for(let b=1.5;b<d-.26;b+=3)for(const s of [-1,1]){
    if(b>d-1.68 && Math.abs(b-(r.board?.b??d))<.38)continue;
    hangingLamp(m,s*w*.24,b,r.light.height,f.lamp,f.lamp==='pleat'?f.accent:f.feature);
  }
  if(mexican && f.comedor!=='maguey'){
    for(let b=2.55;b<d-3.24;b+=3.62)banderitas(m,w,b);
  }else if(d>=5 && (f.comedor!=='patio' || f.variant===2)){
    for(let b=2.637;b<d-2.68;b+=4.104)ceilingFan(m,r,turns,b,(f.seed%71)+turns.length);
  }
  const wood=f.fast||f.setting==='diner'?steel:0x67402a;
  for(const s of [-1,1]){
    const from=Math.max(.064,r.returns?.find(t=>t.side===s)?.length||0);
    const span=d-.036-from;
    if(span<.106)continue;
    const end=s*w/2,mid=from+span/2;
    for(const [y,g,depth] of [[.015,.093,.037],[1.164,.035,.042],[2.911,.134,.067]]){
      m.box(end-s*(depth/2+.008),mid,depth,span,g,y,wood,f.fast?5:1);
    }
    m.box(end-s*.047,mid,.052,span,.029,2.896,f.accent,5);
    if(f.fast||f.setting==='diner'||f.comedor==='milpa'){
      const n=Math.ceil(span/.177),pitch=span/n;
      for(let k=0;k<n;k++)m.picture(end-s*.015,from+pitch*(k+.5),.987,pitch-.006,.166,f.pattern,s);
    }
  }
}

function juice(f,u,v,y,color,pearls){
  f.lathe(u,v,[[y,.119],[y+.083,.097]],dark,4);
  f.lathe(u,v,[[y+.084,.102],[y+.119,.134],[y+.33,.134],[y+.376,.115],[y+.409,.095]],color,10,20);
  for(let i=0;i<7;i++){
    const b=y+.138+i*.032;
    f.lathe(u,v,[[b,.133],[b+.003,.138],[b+.008,.134]],pearls,10,20);
  }
  f.lathe(u,v,[[y+.397,.112],[y+.414,.112],[y+.439,.032],[y+.459,.021]],steel,5);
  f.rod([u,v-.104,y+.163],[u,v-.181,y+.163],.012,black);
  f.rod([u,v-.183,y+.136],[u,v-.181,y+.202],.011,steel);
  f.box(u,v-.173,.042,.016,.014,y+.199,black,4);
  f.box(u,v+.135,.086,.009,.042,y+.266,white,3);
}

function checkout(m,t,r){
  const f=r.finish,g=fixtureFrame(m,t);
  const {width:w,depth:d,box,rounded,print}=g;
  const front=d/2-.011,h=t.h,diner=f.setting==='diner',metal=f.fast||diner;
  rounded(0,0,w-.096,d-.093,.162,0,.023,dark,5);
  rounded(0,0,w-.049,d-.031,h-.156,.12,.026,f.feature,metal?6:1);
  rounded(0,0,w-.023,d-.018,.028,h-.089,.026,f.accent,5);
  rounded(0,0,w,d,.064,h-.064,.046,diner?0xe4c799:f.fast?0xccc5ad:0x925232,metal?2:1);
  const n=Math.ceil((w-.091)/.209),span=(w-.091)/n;
  const v=front+.002;
  for(let k=0;k<n;k++){
    const u=(k+.5-.5*n)*span;
    if(diner){
      box(u,v,span-.008,.037,h-.325,.159,f.lower,6);
      box(u,v+.022,span-.009,.013,.026,h-.359,steel,5);
    }else if(f.fast){
      for(let i=0;i<3;i++)box(u+span*(i-1)*.32,v,.027,.028,h-.24,.139,f.lower,5);
    }else{
      for(let i=0;i<3;i++)print(u,v,.206+i*.214,span-.006,.207,f.pattern);
    }
  }
  for(const y of [.141,h-.171])box(0,front+.014,w-.058,.029,.021,y,metal?steel:gold,5);

}

// Three things that catch the eye across a table. The caddy never
// occupies the centre, which is the plate and cup position in service.
function tableKit(m,t,room){
  const f=fixtureFrame(m,t),y=t.y;
  const bottle=(x,z,hue,cap)=>{
    f.lathe(x,z,[[y+.018,.021],[y+.023,.025],[y+.118,.025],[y+.136,.017],
      [y+.149,.011],[y+.184,.011]],hue,10,10);
    f.lathe(x,z,[[y+.044,.026],[y+.099,.026]],white,3,10);
    f.lathe(x,z,[[y+.058,.0265],[y+.08,.0265]],cap,3,10);
    f.lathe(x,z,[[y+.169,.013],[y+.19,.013]],cap,4,10);
  };
  f.rounded(0,0,.207,.147,.018,y,.018,shade,1);
  bottle(-.065,.028,0xa4330c,0xb82019);
  bottle(-.011,.028,0xaebe39,0x2e592a);
  f.lathe(.057,.03,[[y+.018,.024],[y+.086,.024]],0xece4c8,6,8);
  f.lathe(.057,.03,[[y+.085,.024],[y+.102,.022],[y+.106,.006]],steel,5,8);
  for(const s of [-1,1]){
    f.box(.005,-.037+s*.021,.136,.009,.087,y+.016,room.finish.accent,5);
    for(let k=-2;k<=2;k++)f.box(.005+k*.025,-.037+s*.026,.011,.003,.036,y+.048,shade,1);
  }
  f.box(.005,-.037,.119,.026,.107,y+.018,white,3);
  for(let j=-1;j<=1;j++)f.box(.005,-.037+j*.01,.114,.003,.011+.005*j,y+.125,0xf8f0d9,3);
}

export function counterTable(m,t,r,supplies=tableKit){
  const f=r.finish,{a,b,w,d,y}=t,h=t.h+y;
  const retro=f.fast||f.setting==='diner';
  m.rounded(a,b,w,d,.048,h-.048,.025,f.wood,retro?2:1);
  m.rounded(a,b,w+.003,d+.003,.014,h-.036,.029,retro?steel:f.accent,5);
  m.rounded(a,b,w-.029,d-.029,.02,h-.064,.026,dark,5);
  if(t.more?.rail){
    const side=t.more.side;
    for(const s of [-1,1]){
      const z=b+s*(d/2-.156);
      m.rod([a+.226*side,z,.648],[a-.179*side,z,h-.052],.013,shade);
      m.box(a+.225*side,z,.027,.041,.346,.613,steel,5);
    }
    const kit={a:a+side*.091,b:b+d/2-.134,face:[-side,0],y:h};
    supplies(m,kit,r);
    return;
  }
  m.lathe(a,b,[[.002,.211],[.025,.203],[.058,.109],[.089,.045],
    [h-.141,.045],[h-.048,.167]],retro?steel:dark,5);
  m.lathe(a,b,[[.071,.061],[.089,.059]],gold,5);
}
export function comedorFixture(m,t,r){
  switch(t.shape){
    case 'aguaFresca':juice(fixtureFrame(m,t),0,0,t.y,t.color,t.more.milk?0xead1a9:0xaf3c32);break;
    case 'tableSupplies':tableKit(m,t,r);break;
    case 'checkoutCounter':checkout(m,t,r);break;
    case 'table':counterTable(m,t,r);break;
    default:return false;
  }
  return true;
}
