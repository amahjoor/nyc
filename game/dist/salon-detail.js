import {clubSeat,magazineTable} from './upholstery.js';
import { fixtureFrame } from './room-model.js';

const bronze=0xbe925d,brass=0xe3bf86,chrome=0x99a3a5,iron=0x212224;
const lacquer=0x204038,wood=0x62402b,stone=0xcfc5b9,cream=0xf2e6cd;
const oak=1,marble=2,cloth=3,metal=5,ceramic=6,luminous=7,glass=10,leather=12;

// The actual reflecting plane and all its nested trims share a profile.
// The apex remains at the same height when a station gets narrower.
export function stationOpening(t,inset=0){
  const r=(t.d-.228)/2, spring=2.435-r, radius=r-inset;
  const {opening}=t.more||{};
  if(opening==='oval')return Array.from({length:32},(_,i)=>{
    const angle=i*Math.PI/16;
    return [radius*Math.cos(angle),1.73+(.661-inset)*Math.sin(angle)];
  });
  if(opening==='square'||opening==='stepped'){
    const lo=1.052+inset, hi=2.398-inset;
    const clip=opening==='square'?.016:.147;
    return [[-radius+clip,lo],[radius-clip,lo],[radius,lo+clip],[radius,hi-clip],
      [radius-clip,hi],[-radius+clip,hi],[-radius,hi-clip],[-radius,lo+clip]];
  }
  const contour=[[-radius,1.05+inset],[radius,1.05+inset]];
  for(let i=0;i<=18;i++){
    const phi=i*Math.PI/18;
    contour.push([Math.cos(phi)*radius,spring+Math.sin(phi)*radius]);
  }
  return contour;
}

function pump(f,u,v,base,i,tall=.19) {
  const r=.032+i%2*.004;
  const tint=[0x834322,0xb58b58,0x415f51,0x92513a,0x393732][i%5];
  f.lathe(u,v,[[base,r*.74],[base+.01,r],[base+tall-.05,r],[base+tall-.035,r*.54]],tint,glass,8);
  f.lathe(u,v,[[base+.035,r+.0008],[base+tall*.64,r+.0008]],i%3===2?0x242728:cream,0,8);
  for(const y of [.082,.089])f.box(u,v+r+.001,.037,.001,.003,base+y,i%3===2?cream:iron);
  f.lathe(u,v,[[base+tall-.037,.019],[base+tall-.017,.019],[base+tall-.014,.006],[base+tall,.006]],iron,metal,7);
  f.box(u+.012,v,.048,.011,.008,base+tall,iron,metal);
}

function tools(f,side){
  const {width,rod,box,lathe}=f, x=side*(width/2-.134);
  // A ceramic brush pot and a mix of round and paddle brushes.
  lathe(x,-.006,[[.98,.048],[.99,.052],[1.104,.057],[1.108,.051],[1.077,.045]],iron,ceramic);
  lathe(x,-.006,[[1.097,.058],[1.104,.058]],bronze,metal);
  for(let i=0;i<4;i++) {
    const stem=(k)=>[x+(i-1.5)*(.017+k*.021),-.021+(i%2)*.035,1.07+k*(.087+.016*(i%3))];
    rod(stem(0),stem(1),.009,i%2?wood:iron,oak,.008);
    rod(stem(.91),stem(1.04),.012,brass,metal);
    rod(stem(1.04),stem(1.61),.014,iron,cloth,.017);
  }
  // A dryer hangs below the free end. Its lead loops back to the wall.
  const h=-x;
  rod([h-.083,.087,.789],[h+.03,.087,.789],.047,iron,metal,.055,12);
  rod([h-.086,.087,.789],[h-.075,.087,.789],.049,bronze,metal,.049,12);
  rod([h+.03,.087,.789],[h+.14,.087,.789],.054,iron,metal,.022,12);
  rod([h+.131,.087,.789],[h+.14,.087,.789],.021,0x121113,metal);
  rod([h-.024,.087,.763],[h-.04,.087,.627],.025,iron,metal,.018,8);
  rod([h-.042,.087,.699],[h-.049,.083,.679],.007,brass,metal);
  const bend=t=>[h-.04-.035*Math.sin(t*Math.PI*2),.087-.192*t,.627+.19*t-.401*Math.sin(Math.PI*t)];
  for(let j=0;j<12;j++)rod(bend(j/12),bend((j+1)/12),.0047,iron,0);
  rod([h,-.134,.748],[h,.087,.748],.013,bronze);
  // The product tray lives at the same elevation as the countertop.
  box(-x*.55,.016,.298,.173,.016,.978,bronze,metal);
  box(-x*.55,.016,.281,.156,.004,.994,wood,oak);
  for(let j=0;j<3;j++)pump(f,-x*.55+.092*(j-1),.016+.022*(j%2),.998,side+2+j,.184+.034*(j%2));
  box(x*.34,.065,.172,.084,.012,.98,iron,cloth);
  for(const dir of [-1,1]){
    rod([x*.34-.057,.065+.017*dir,.996],[x*.34+.069,.065-.009*dir,.996],.004,chrome,metal,.001);
    lathe(x*.34-.057,.065+.017*dir,[[.995,.015],[.998,.015],[.998,.009],[.995,.009]],chrome,metal,7,false);
  }
}

export function station(m,t,accessories=tools){
  const f=fixtureFrame(m,t), {point,box,rod,width:w,depth:d}=f;
  const back=-d/2+.133, panel=t.more?.panel||lacquer;
  const surround=(inner,outer,offset,color,tile)=>{
    const ring=(n,up)=>stationOpening(t,n).map(([x,h])=>point(x,back+up,h));
    m.skin([ring(inner,offset),ring(outer,offset),ring(outer,-.028)],color,tile,false);
  };
  // Hide the backboard behind the glass. Keep the glass itself out of
  // the opaque furniture batch so the renderer can omit it on reflection.
  m.skin([-.024,-.008].map(v=>stationOpening(t,-.006).map(([u,h])=>point(u,back+v,h))),iron,0);
  surround(-.034,-.079,.012,wood,oak);
  surround(-.024,-.045,.019,bronze,metal);
  surround(-.006,-.026,.022,0xffe4be,luminous);
  surround(.004,-.007,.028,brass,metal);
  // Floating stone counter with a fluted base and recessed pulls.
  box(0,-.014,w,d-.01,.052,.926,stone,marble);
  box(0,-.012,w-.021,d-.023,.018,.908,bronze,metal);
  box(0,-.013,w-.065,d-.061,.035,.873,wood,oak);
  const side=t.more.index%2===0?1:-1;
  const centre=side*w*.302;
  box(centre,-.023,w*.33,d-.062,.732,.139,iron,0);
  for(let j=0;j<3;j++){
    const h=.145+j*.242;
    box(centre,d*.34,w*.322,.036,.229,h,panel,oak);
    box(centre,d*.38,w*.176,.017,.015,h+.163,iron,metal);
    box(centre,d*.414,w*.178,.016,.009,h+.174,brass,metal);
  }
  for(const k of [-1,1]){
    box(centre+k*w*.162,d*.34,.014,.038,.746,.134,wood,oak);
    box(k*w*.446,-.133,.045,.095,.095,.791,wood,oak);
    rod([k*w*.446,-.11,.779],[k*w*.446,.08,.904],.009,bronze);
  }
  box(centre,-.044,w*.27,d*.68,.14,.001,iron);
  accessories(f,side);
}

function stylingChair(m,t) {
  const {point,rod,box,lathe,width:w,depth:d}=fixtureFrame(m,t);
  const {a,b,h,face}=t;
  const cover=t.color;
  // Rubber ring, spun disc, hydraulic ram and pump pedal.
  lathe(0,0,[[.002,.281],[.016,.288],[.027,.286]],iron,0,24);
  lathe(0,0,[[.024,.286],[.043,.285],[.057,.242],[.071,.134],[.083,.113]],chrome,metal,24);
  lathe(0,0,[[.069,.124],[.102,.121],[.172,.079],[h-.23,.068]],iron,metal,12);
  lathe(0,0,[[h-.239,.074],[h-.221,.073],[h-.216,.049],[h-.15,.049],[h-.126,.162]],chrome,metal,16);
  for(const sign of [-1,1])rod([.052*sign,-.016,.136],[.073*sign,-.266,.111],.012,chrome);
  rod([-.099,-.266,.111],[.099,-.266,.111],.022,iron,0,.022,10);
  const pad=(u,v,y,width,depth,h,r,col,tile)=>{
    const [x,z]=point(u,v,y);
    m.rounded(x,z,face[0]?depth:width,face[0]?width:depth,h,y,r,col,tile);
  };
  pad(0,-.018,h-.145,w*.86,d*.77,.038,.062,wood,oak);
  pad(0,-.018,h-.109,w*.83,d*.79,.073,.071,cover,leather);
  pad(0,-.018,h-.043,w*.837,d*.80,.012,.067,iron,leather);
  pad(0,-.018,h-.035,w*.835,d*.797,.035,.071,cover,leather);
  // Wrap a padded back around the seat. Separate strips at the shoulders
  // form rolled piping and follow the rake of the backrest.
  const ring=(z,r,thickness)=>{
    const edge=[];
    for(const side of [1,-1])for(let i=0;i<=14;i++) {
      const phi=(i/14-.5)*1.98*side;
      const radius=r+side*thickness;
      edge.push(point(Math.sin(phi)*radius, .073-.19*z-Math.cos(phi)*radius*.9,h+z-.032*Math.sin(phi)**2));
    }
    return edge;
  };
  const radius=w*.48;
  m.skin([ring(.014,radius,.021),ring(.053,radius,.045),ring(.375,radius,.044),ring(.40,radius,.035),ring(.416,radius,.017)],cover,leather);
  m.skin([ring(.37,radius,.046),ring(.38,radius,.046)],iron,leather,false);
  for(const sign of [-1,1]) {
    const u=sign*w*.439;
    rod([u*.70,-.21,h-.1],[u,-.20,h+.18],.023,chrome,metal,.022,8);
    rod([u*.69,.19,h-.09],[u,.18,h-.073],.021,chrome);
    rod([u,.18,h-.073],[u,.178,h+.154],.021,chrome);
    pad(u,0,h+.143,.077,.485,.031,.033,brass,metal);
    pad(u,0,h+.168,.077,.499,.046,.035,cover,leather);
    rod([u*.44,.19,h-.106],[.176*sign,d*.526,.207],.016,chrome);
  }
  pad(0,d*.53,.176,.462,.135,.027,.017,chrome,metal);
  box(0,d*.53,.406,.104,.012,.203,iron);
  for(let i=-6;i<=6;i++)box(i*.03,d*.53,.009,.10,.004,.215,chrome,metal);
}

function basin(m,t) {
  const f=fixtureFrame(m,t),{lathe,rod,point}=f,h=t.h;
  lathe(0,0,[[.006,.191],[.045,.18],[.43,.126],[.546,.142],[.65,.194]],iron,ceramic,16);
  const ring=(r,z)=>Array.from({length:28},(_,i)=>{
    const a=i*Math.PI/14, neck=Math.max(0,Math.cos(a*1.0))**28;
    return point(Math.sin(a)*r,Math.cos(a)*r*.88,h+z-.056*neck*r/.326);
  });
  m.skin([ring(.163,-.299),ring(.255,-.238),ring(.318,-.13),ring(.33,-.026),ring(.318,.008),
    ring(.284,.008),ring(.263,-.067),ring(.228,-.157),ring(.12,-.214),ring(.043,-.221)],0xe3e1d7,ceramic);
  lathe(0,0,[[h-.226,.05],[h-.212,.045]],chrome,metal);
  lathe(0,0,[[h-.213,.032],[h-.21,.031]],iron);
  for(const side of [-1,1]){
    lathe(side*.161,-.211,[[h-.051,.026],[h+.028,.027],[h+.04,.025]],chrome,metal,10);
    rod([side*.161,-.211,h+.027],[side*.16,-.173,h+.066],.008,chrome);
  }
  const arc=t=>[0,-.24+.19*t,h+.171*Math.sin(t*Math.PI*.81)-.024];
  for(let i=0;i<7;i++)rod(arc(i/7),arc((i+1)/7),.016,chrome,metal,.016,8);
  rod(arc(1),[0,-.059,h+.045],.025,chrome);
  rod([-.086,.258,h-.021],[0,.265,h-.054],.029,iron,leather,.03,9);
  rod([.086,.258,h-.021],[0,.265,h-.054],.029,iron,leather,.03,9);
}

function reception(m,t) {
  const {w,d,h,a,b}=t;
  const f=fixtureFrame(m,t);
  m.rounded(a,b,w-.08,d-.12,.105,.0,.052,iron,metal);
  m.rounded(a,b,w-.05,d-.055,h-.162,.105,.062,wood,oak);
  m.rounded(a,b,w,d,.052,h-.052,.037,stone,marble);
  m.rounded(a,b,w-.048,d-.042,.013,h-.068,.042,brass,metal);
  const count=Math.floor((w-.16)/.047);
  for(let j=0;j<count;j++)f.box((j-count/2+.5)*.047,d*.5-.021,.034,.021,h-.184,.107,j%3===1?0x785136:0x71472e,oak);
  const u=w*.312;
  f.box(u,.04,.242,.18,.038,h,wood,oak);
  f.box(u,.04,.236,.178,.009,h+.038,cream);
  f.box(u,.04,.234,.176,.017,h+.047,lacquer,leather);
  f.rod([u-.05,-.025,h+.07],[u+.06,.018,h+.07],.006,brass);
  // Glazed bud vase and cut stems by the till.
  const x=-w*.354;
  f.lathe(x,.055,[[h,.061],[h+.022,.072],[h+.109,.067],[h+.156,.032],[h+.19,.031]],0x496c54,glass,10);
  for(let i=0;i<5;i++){
    const a=x+.072*Math.sin(i*1.3), b=.055+.061*Math.cos(i*1.3), y=h+.284+.032*(i%3);
    f.rod([x,.055,h+.16],[a,b,y],.003,0x444921,0);
    f.lathe(a,b,[[y-.016,.009],[y,.032],[y+.028,.026],[y+.044,.011]],i%3?0xd07658:cream,cloth,7);
    f.rod([x,.055,h+.201],[a+(i%2?.042:-.042),b,y-.026],.018,0x506234,0,.001,4);
  }
}

export function salonFitOut(m,room) {
  const {depth,width}=room, left=-width/2, panel=room.finish.feature;
  const sideStart=Math.max(.06,room.returns?.find(r=>r.side===1)?.length||0);
  if(depth-sideStart>.14){
    const x=width/2-.045,run=depth-sideStart-.04;
    m.box(x,sideStart+run/2,.062,run,.164,.007,wood,oak);
    m.box(x,sideStart+run/2,.047,run,.056,1.112,wood,oak);
    m.box(x,sideStart+run/2,.05,run,.008,1.168,bronze,metal);
    m.box(x,sideStart+run/2,.066,run,.105,2.926,wood,oak);
    m.box(x,sideStart+run/2,.033,run,.035,2.89,brass,metal);
  }
  const side=room.returns?.find(r=>r.side===-1)?.length||.04;
  const span=depth-side-.04;
  if(span>.2){
    const centre=side+span/2;
    // A recessed cove washes the tops of the arches. Stay off the
    // glazed return of a second street on a corner lot.
    m.box(left+.045,centre,.068,span,2.77,.034,panel,oak);
    m.box(left+.104,centre,.061,span,.18,.003,iron);
    m.box(left+.113,centre,.034,span,.031,.166,bronze,metal);
    m.box(left+.092,centre,.042,span,.04,1.026,wood,oak);
    m.box(left+.103,centre,.062,span,.04,2.636,brass,metal);
    m.box(left+.148,centre,.119,span,.116,2.68,wood,oak);
    m.box(left+.143,centre,.039,span,.021,2.662,0xffdfb4,luminous);
    const n=Math.max(1,Math.round(span/.396));
    for(let i=0;i<n;i++)m.box(left+.084,side+i*span/n,.024,.021,2.44,.191,0x1b342f,oak);
  }
  for(let x=-width/2+.18;x<width/2-.07;x+=.42){
    m.box(x,depth-.046,.012,.036,.948,.053,wood,oak);
  }
  for(const t of room.things.filter(t=>t.shape==='stylingStation')){
    const b=t.b;
    for(const sign of [-1,1]){
      const z=b+sign*(t.d/2+.13);
      if(z>depth-.47 || z<side+.07)continue;
      m.box(left+.117,z,.072,.052,.61,1.42,bronze,metal);
      m.lathe(left+.195,z,[[1.447,.034],[1.98,.034]],0xffe3b8,luminous,9);
      for(const h of [1.406,1.97])m.lathe(left+.195,z,[[h,.041],[h+.05,.041]],brass,metal,8);
    }
  }
}

function trolley(m,t) {
  const f=fixtureFrame(m,t);
  for(const i of [-1,1])for(const j of [-1,1]){
    const x=i*.191, z=j*.16;
    f.rod([x-.024,z,.04],[x+.024,z,.04],.04,iron,4,.04,9);
    f.rod([x-.025,z,.04],[x+.025,z,.04],.019,chrome,metal,.019,8);
    f.rod([x,z,.062],[x,z,.932],.012,chrome);
  }
  for(const i of [-1,1])f.rod([.191*i,-.16,.932],[.191*i,.16,.932],.013,chrome);
  for(const h of [.146,.39,.624,.8]){
    f.box(0,0,.452,.372,.024,h,t.color,metal);
    if(h<.7){
      f.box(0,0,.341,.338,.139,h+.024,iron,metal);
      f.box(0,.171,.132,.018,.022,h+.102,chrome,metal);
    }
  }
  for(let j=0;j<3;j++)pump(f,.114*(j-1),-.063,.824,j);
  for(let j=0;j<2;j++){
    f.rod([-.152,.052+j*.086,.87],[.152,.052+j*.086,.87],.042,cream,cloth,.042,10);
    f.rod([.086,.052+j*.086,.87],[.097,.052+j*.086,.87],.0426,lacquer,cloth,.0426,10);
  }
}

export function salonDetails(m,t){
  switch(t.shape){
    case 'bench':if(!t.more?.salon)return false;clubSeat(m,t);break;
    case 'salonReading':magazineTable(m,t);break;
    case 'salonTrolley':trolley(m,t);break;
    case 'cuttingChair':stylingChair(m,t);break;
    case 'stylingStation':station(m,t);break;
    case 'serviceDesk':reception(m,t);break;
    case 'shampooBasin':basin(m,t);break;
    default:return false;
  }
  return true;
}
