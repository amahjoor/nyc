import { fixtureFrame } from './room-model.js';

const brass=0xc09354, walnut=0x603922, leather=0x462420,iron=0x211f21, silver=0xb5b1a2;
const glass=10, steel=5, oak=1, lit=7, ceramic=6, fabric=3;
const tau=Math.PI*2;

// Keep the seated pelvis and table setting on the positions owned by the
// room plan. Upholstery curves backwards above the lower spine.
function booth(m,t){
  const {a,b,h,y,color}=t;
  const {point,box,rod,width:w,depth:d}=fixtureFrame(m,t);
  const top=y+h,side=t.face[0],back=-d/2+.052;
  box(0,0,w-.08,d-.092,.134,y,iron,steel);
  box(0,0,w-.024,d-.055,h-.228,y+.13,walnut,oak);
  box(0,d/2-.028,w-.01,.024,.024,y+.119,brass,steel);
  box(0,back,w,.09,.711,top-.117,walnut,oak);
  box(0,back-.045,w-.086,.013,.54,top+.019,leather,fabric);
  m.rounded(a,b,side?d:w,side?w:d,.099,top-.099,.068,color,11);
  rod([-w*.5+.036,d*.5-.007,top-.025],[w*.5-.036,d*.5-.007,top-.025],.006,0xc49860,fabric);
  const count=Math.max(3,Math.round(w/.182)),pitch=(w-.036)/count;
  for(let i=0;i<count;i++){
    const u=pitch*(i-(count-1)*.5);
    const pad=(z,depth,width,rise)=>Array.from({length:10},(_,j)=>{
      const t=tau*j/10;
      return point(u+width*pitch*Math.sin(t),back+rise+depth*Math.cos(t),top+z);
    });
    m.skin([pad(-.02,.055,.47,.077),pad(.044,.082,.49,.075),pad(.262,.067,.5,.056),
      pad(.504,.061,.491,.037),pad(.555,.04,.482,.027),pad(.572,.014,.435,.023)],color,11);
    rod([u,back+.105,top+.257],[u,back+.128,top+.256],.014,leather,fabric,.011);
  }
  rod([-w/2,back-.008,top+.588],[w/2,back-.008,top+.588],.023,walnut,oak,.023,9);
  for(const s of [-1,1])rod([s*(w/2-.003),back+.055,top-.073],
    [s*(w/2-.003),back+.009,top+.57],.01,brass,steel);
}

// Curved labels follow the section of glass in front of the shelf.
function bottle(m,f,u,v,y,id){
  const [body,label,cap]=[
    [0x28533a,6,0x1c2624],[0x985020,5,brass],[0x40777b,3,silver],
    [0x4b1917,7,0x25161a],[0x41402d,4,0x953c28],[0xa95f18,2,0x231a19],
    [0x376153,0,brass],[0x603322,1,0x952e1c],
  ][id%8];
  const h=[.311,.264,.307,.323,.27,.302,.283][id%7];
  const r=[.044,.052,.042,.041,.05,.045,.046][id%7];
  const shoulder=h*(id%3===1?.659:.544),labelH=.093+(id%4)*.007;
  const circle=(up,rad)=>[y+up,rad];
  f.lathe(u,v,[circle(0,r*.73),circle(.009,r*.98),circle(.021,r),circle(shoulder,r),
    circle(shoulder+.021,r*.91),circle(h*.78,.019),circle(h-.004,.016)],body,glass,12);
  f.lathe(u,v,[circle(.008,r),circle(.014,r+.001)],0x453122,glass,12);
  f.lathe(u,v,[circle(h-.042,.018),circle(h-.013,.018),circle(h-.011,.021),circle(h,.021)],cap,steel,9);
  f.lathe(u,v,[circle(h-.032,.0188),circle(h-.026,.0188)],brass,steel,9);
  const point=(x,t)=>{
    const angle=m.right*(1-2*x)*1.13;
    return f.point(u+Math.sin(angle)*(r+.0025),v+Math.cos(angle)*(r+.0025),y+.044+labelH*t);
  };
  for(let j=0;j<6;j++){
    const a=j/6,b=(j+1)/6;
    m.quad(point(a,0),point(b,0),point(b,1),point(a,1),0xfffbe5,0,label,a,b);
  }
}
function bottles(m,t){
  const f=fixtureFrame(m,t),{width:w,depth:d,box,rod}=f,top=t.y+.046;
  const n=Math.max(1,Math.floor((w-.051)/.137));
  box(0,0,w,d,.046,t.y,walnut,oak);
  box(0,d*.5,w,.023,.021,t.y+.009,brass,steel);
  box(0,-d*.5+.013,w,.027,.396,top,0x34211c,oak);
  // Backlit panel and task-light strip, recessed above the labels.
  const rear=-d*.5+.03;
  const band=[[.011,0x4c291a],[.103,0x70401e],[.252,0x986035],[.337,0xc0793c],[.351,0xd6a765]];
  for(let i=1;i<band.length;i++){
    const [low,c]=band[i-1],[high,c2]=band[i],u=w/2-.029;
    const p=(a,y)=>f.point(a,rear,top+y);
    m.quad(p(-u,low),p(u,low),p(u,high),p(-u,high),c,lit,-1,0,1,c2);
  }
  for(let j=1;j<3;j++)box((j/3-.5)*w,rear+.004,.008,.006,.346,top+.009,brass,steel);
  box(0,-.021,w,d-.042,.037,top+.361,walnut,oak);
  box(0,d*.31,w-.06,.018,.012,top+.35,0xffdb9e,lit);
  for(const side of [-1,1]){
    const u=side*(w*.5-.016);
    box(u,-.005,.032,d,.377,top,walnut,oak);
    rod([u,0,top],[u,0,top+.369],.014,brass);
    box(u,d*.5-.007,.027,.03,.45,t.y-.003,brass,steel);
  }
  rod([-.5*w,d*.43,top+.043],[.5*w,d*.43,top+.043],.008,brass);
  const seed=Math.floor(Math.abs(t.a*103+t.b*22));
  for(let j=0;j<n;j++){
    const u=(w-.056)*((j+.5)/n-.5);
    if(j%5===3)continue;
    bottle(m,f,u,.017+.019*Math.cos((seed+j)*54),top,seed+j*5);
    if(j%5===2)bottle(m,f,u+.105,-.064,top,seed+j*5);
  }
}

// Brass tower with a trio of handles, narrow spouts and a slotted tray.
function taps(m,t){
  const f=fixtureFrame(m,t),{width:w,depth:d,box,rod,lathe}=f,y=t.y;
  box(0,0,w,d,.017,y,iron,steel);
  for(let j=-12;j<=12;j++)box(j*.023,.076,.015,.124,.01,y+.017,silver,steel);
  for(const s of [-1,1]){
    const u=s*w*.38;
    lathe(u,-.043,[[y+.013,.06],[y+.036,.061],[y+.058,.041],[y+.261,.036]],brass,steel,12);
    lathe(u,-.043,[[y+.067,.044],[y+.078,.044]],walnut,oak,12);
  }
  rod([-w*.48,-.044,y+.264],[w*.48,-.044,y+.264],.052,brass,steel,.052,16);
  for(let i=0;i<3;i++){
    const u=(i-1)*.172,paint=[0x844227,0x193935,0x923032][i];
    rod([u,-.043,y+.268],[u,.069,y+.268],.022,silver,steel,.025,9);
    rod([u,.069,y+.268],[u,.105,y+.211],.018,silver,steel,.009,9);
    rod([u,.041,y+.281],[u,.016,y+.443],.007,brass,steel,.013);
    rod([u,.03,y+.327],[u,.016,y+.428],.021,paint,oak,.031,9);
    rod([u,.018,y+.402],[u,.015,y+.411],.031,brass,steel,.032,9);
    rod([u,-.113,y+.263],[u,-.085,y+.263],.067,brass,steel,.067,16);
    const p=(x,h)=>f.point(u+m.right*x,-.116,y+h);
    m.quad(p(-.044,.219),p(.044,.219),p(.044,.307),p(-.044,.307),0xffffff,0,[1,6,3][i]);
  }
}

function counter(m,t){
  const f=fixtureFrame(m,t),{width:w,depth:d,point,box,rod}=f,top=t.y+t.h,lip=d*.5;
  box(0,0,w-.042,d-.057,.152,t.y,iron);
  box(0,0,w,d-.045,t.h-.236,t.y+.145,walnut,oak);
  const n=Math.ceil(w/.95);
  for(let i=0;i<n;i++){
    const u=w*((i+.5)/n-.5);
    box(u,lip-.016,w/n-.046,.024,.61,top-.785,0x372019,oak);
    box(u,lip-.005,w/n-.071,.01,.588,top-.774,0x935732,oak);
    box(u,lip+.002,w/n-.081,.01,.576,top-.768,0x47261b,oak);
    rod([u,lip-.018,.25],[u,lip+.163,.223],.017,brass);
    rod([u,lip+.176,.205],[u,lip+.097,.011],.012,brass);
  }
  rod([-w*.495,lip+.165,.222],[w*.495,lip+.165,.222],.026,brass,steel,.026,10);
  box(0,lip-.012,w,.045,.044,.14,0xb98949,steel);
  box(0,lip-.016,w,.072,.045,top-.134,0x46271d,oak);
  const [a,b]=point(0,0,top);
  m.rounded(a,b,t.w+.073,t.d+.073,.096,top-.096,.052,0x734431,oak);
  box(0,lip+.038,w,.009,.019,top-.054,brass,steel);
  // Coasters along the public edge of the bar clear the till and taps.
  for(let i=0;i<w-1.2;i+=1.18){
    const u=w*.5-1.15-i;
    if(Math.abs(u)<.44 || u < -w*.5+.76)continue;
    f.lathe(u,.197,[[top+.001,.066],[top+.006,.065]],0x492d1c,oak,12);
    f.lathe(u,.197,[[top+.006,.06],[top+.007,.06]],0xc5a16f,oak,12);
  }
}

// The centre of each setting stays free for served dishes.
function lamp(m,x,z,y){
  m.lathe(x,z,[[y,.053],[y+.017,.052],[y+.031,.019],[y+.13,.007],[y+.15,.023]],brass,steel,12);
  m.lathe(x,z,[[y+.137,.074],[y+.146,.076],[y+.232,.041],[y+.24,.039]],0xe9ba75,lit,14);
  m.lathe(x,z,[[y+.132,.076],[y+.14,.076]],brass,steel,14);
  m.lathe(x,z,[[y+.235,.046],[y+.243,.042],[y+.249,.009]],brass,steel,12);
}
function napkin(m,x,z,y,across){
  const roll=(a,b,h)=>[x+(across?b:a),z+(across?a:b),y+h];
  m.skin([-.064,.064].map(b=>[
    roll(-.031,b,.002),roll(.03,b,.002),roll(.033,b,.009),roll(.012,b,.015),roll(-.026,b,.019),
  ]),0xefdec0,fabric);
  m.skin([-.018,.018].map(b=>[
    roll(-.033,b,.001),roll(.034,b,.001),roll(.035,b,.012),roll(.012,b,.018),roll(-.031,b,.023),
  ]),0xaf813e,steel);
}
function wine(m,crystal,x,z,y,tone){
  crystal.lathe(x,z,[[y,.036],[y+.004,.036],[y+.008,.011],[y+.013,.003],[y+.084,.003],
    [y+.095,.02],[y+.109,.038],[y+.132,.046],[y+.158,.042],[y+.178,.037]],0xffffff,glass,16,false);
  // A hollow rim and foot, with the contents visible between them.
  for(const [h,r] of [[.003,.036],[.177,.037]])m.lathe(x,z,
    [[y+h,r],[y+h+.0017,r],[y+h+.0017,r-.0014]],0xb5c0b8,glass,16,false);
  m.lathe(x,z,[[y+.091,.011],[y+.103,.029],[y+.113,.038],[y+.128,.043]],tone,ceramic,16);
}
export function diningAxis(t,room){
  if(t.more?.across!=null)return t.more.across;
  const {a,b}=t;
  // Either table can end up off centre in a narrow shop. Match the
  // direction of the actual facing pair and leave space for the lamp.
  const adjacent=room.things.find(s=>{
    if(s.shape!=='chair' || !s.face)return false;
    const dx=a-s.a,dz=b-s.b,[u,v]=s.face;
    return dx*u+dz*v>.4 && dx*u+dz*v<.92 && Math.abs(dx*v-dz*u)<.16;
  });
  return adjacent ? !!adjacent.face[0] : t.w>.64;
}
function votive(m,crystal,x,b,y,f){
  m.lathe(x,b,[[y,.047],[y+.005,.049],[y+.019,.045]],f.accent,steel);
  crystal.lathe(x,b,[[y+.018,.046],[y+.123,.048],[y+.124,.045]],0xfadaaf,glass,16,false);
  m.lathe(x,b,[[y+.016,.037],[y+.078,.037],[y+.08,.029]],0xffdfa4,lit);
  m.lathe(x,b,[[y+.08,.002],[y+.089,.007],[y+.111,.001]],0xffeedc,lit,7);
  m.lathe(x,b,[[y+.121,.049],[y+.125,.049],[y+.125,.046]],f.accent,steel,16,false);
}

function budVase(m,x,b,y,f){
  m.lathe(x,b,[[y,.042],[y+.013,.047],[y+.092,.045],[y+.138,.02],[y+.153,.023]],f.feature,ceramic);
  m.lathe(x,b,[[y+.15,.025],[y+.159,.024]],f.accent,steel);
  for(let i=0;i<3;i++){
    const angle=i*2.232, at=[x+Math.sin(angle)*.043,b+Math.cos(angle)*.043,y+.262+.034*(i%2)];
    m.rod([x,b,y+.143],at,.0024,0x485532,3);
    for(let j=0;j<5;j++){
      const a=angle+j*tau/5, c=j%2?0xf5d599:0xffefe5;
      m.rod(at,[at[0]+Math.sin(a)*.023,at[1]+Math.cos(a)*.023,at[2]+.013],.006,c,fabric,.012);
    }
  }
}

function diningPlace(m,t,room,crystal){
  const {a,b}=t,y=t.y+.002,across=diningAxis(t,room);
  const f=room.finish, single=t.more?.single, pale=room.place.kind==='seafood';
  for(const s of single?[-single]:[-1,1]){
    const x=a+(across?s*(single?.08:.224):0),z=b+(across?0:s*.221);
    const p=(u,v,h)=>[x+s*(across?v:u),z+s*(across?u:v),y+h];
    m.lathe(x,z,[[y,.073],[y+.008,.091],[y+.019,.121],[y+.024,.12],[y+.01,.077]],0xfff4e1,ceramic,18);
    m.lathe(x,z,[[y+.019,.1215],[y+.022,.1215],[y+.023,.118]],pale?f.feature:brass,steel,18,false);
    // Keep the cloth off the plate. Orders arrive directly over it.
    napkin(m,...p(-.213,.012,0),across);
    for(const side of [-1,1]){
      const i=side*.154;
      m.rod(p(i,.098,.008),p(i,-.04,.008),.008,silver,steel,.004);
      if(side<0)for(let j=-1;j<=1;j++)m.rod(p(i,-.036,.008),p(i+j*.007,-.087,.015),.003,silver,steel,.002);
      else m.rod(p(i,-.023,.008),p(i,-.107,.012),.01,silver,steel,.004);
    }
    wine(m,crystal,...p(.194,-.135,.002),pale?0xe1c880:0x58101d);
  }
  const x=a+(across?0:Math.sign(a||1)*.315),z=b+(across?.3:0);
  if(f.lamp==='pleat'||f.supper==='lounge')lamp(m,x,z,y);
  else if(f.lamp==='school'||f.lamp==='globe')budVase(m,x,z,y,f);
  else votive(m,crystal,x,z,y,f);
}
function condiments(m,t){
  const s=Math.sign(t.a||1),x=t.a+s*(t.w/2-.143),b=t.b,y=t.y+t.h;
  lamp(m,x,b-.123,y+.001);
  m.rounded(x,b+.072,.118,.172,.017,y+.001,.027,walnut,oak);
  for(const j of [-1,1]){
    const z=b+.07+j*.036;
    m.lathe(x,z,[[y+.019,.026],[y+.089,.026],[y+.104,.019]],j===1?0xe7dabc:0x351d13,ceramic,8);
    m.lathe(x,z,[[y+.096,.024],[y+.112,.02],[y+.118,.01]],silver,steel,8);
  }
}

export function diningDetails(m,t,room,crystal){
  const {shape}=t;
  if(shape==='bottleShelf')bottles(m,t);
  else if(shape==='draftTaps')taps(m,t);
  else if(shape==='bench' && (room.style==='bar'||room.style==='club'||room.style==='pizza'||room.finish?.comedor))booth(m,t);
  else if(shape==='serviceDesk' && room.style==='bar')counter(m,t);
  else if(shape==='placeSetting' && room.style==='fine')diningPlace(m,t,room,crystal);
  else {
    if(shape==='table' && room.style==='bar')condiments(m,t);
    return false;
  }
  return true;
}
