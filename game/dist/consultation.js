import {animalTable} from './pet-fittings.js';
import {fixtureFrame} from './room-model.js';

const equipment={dentist:'dentalChair',clinic:'examTable',vet:'vetTable',massage:'massageBed'};

// Reserve an open passage between the partition and the reception desk.
// All measurements are in the storefront frame, including corner lots.
export function workArea(r,side){
  const type=equipment[r.place.kind];
  if(!type||r.width<5.8||r.depth<6.55)return;
  const layout=(r.seed>>>4)%3;
  const span=Math.min(r.width-3.624,3.05+layout*.156,r.width*(.395+layout*.009));
  const width=Math.min(3.19,r.width-span-1.36);
  const window=r.returns.find(q=>q.side===-side)?.length||0;
  const from=Math.max(window+.094,r.depth-Math.min(4.82,3.926+(r.depth-6.6)*(.098+layout*.053)));
  if(r.depth-from<3.818)return;
  return {type,width,span,from};
}

export function furnishArea(r,area){
  const {side,wood,accent,metal,prints,tiles}=r.finish;
  const {type,width,from}=area,length=r.depth-from;
  const at=x=>side*(x-r.half),jamb=width-1.191;
  const divider=(a,b,w,d,face)=>r.add(a,b,w,d,2.762,wood,0,true,'privacyScreen',face);
  divider(at(width-.054),from+length/2,.104,length,[-side,0]);
  divider(at(jamb/2),from+.073,jamb,.104,[0,-1]);
  r.add(at(width/2),from+.064,width,.134,.337,wood,2.761,false,'transom');
  r.add(at((width-.1)/2),r.depth-.379,width-.166,.521,.926,wood,0,true,'workCabinet',[0,-1]);
  const b=from+.443*length;
  r.add(at(.681),b,.983,2.175,1.19,accent,0,true,type,[0,-1]);
  if(type!=='massageBed')r.add(at(width/2),b,width-.294,.557,.053,metal,2.906,false,'taskPanel');
  prints.push({a:at(0),side:-side,b,up:1.486,h:.842,tile:tiles[1],offset:.023});
  return from-.17;
}

const enamel=0xe5eaeb,aluminum=0xb3bdc3,grip=0x536370,rubber=0x222324;
function partition(m,crystal,t,f){
  const {box,width:w}=fixtureFrame(m,t),glass=fixtureFrame(crystal,t);
  const frame=f.panel==='flute'?f.wood:grip;
  const n=Math.ceil(w/1.45),pitch=w/n;
  box(0,0,w,.083,.781,.034,f.second,11);
  box(0,0,w,.101,.094,0,frame,5);
  for(let j=0;j<=n;j++)box((j-n/2)*(w-.047)/n,0,.045,.103,2.762,0,frame,5);
  for(const y of [.762,2.714])box(0,0,w,.103,.046,y,frame,5);
  glass.box(0,0,w-.052,.012,1.918,.798,0xa5d1d1,6);
  for(let i=0;i<6;i++){
    const y=1.08+i*.079;
    box(0,0,w-.062,.017,.041,y,enamel);
  }
  for(let j=0;j<n;j++){
    const x=(j+.5-n/2)*pitch;
    box(x,0,pitch-.078,.103,.557,.151,f.wood,1);
  }
}

function cabinet(m,t,f){
  const {box,width:w,lathe,rod}=fixtureFrame(m,t);
  box(0,0,w-.095,.424,.132,0,grip,5);
  box(0,-.051,w,.384,.781,.103,f.wood,1);
  box(0,0,w,.517,.042,.884,enamel,6);
  const n=Math.round(w/.526),step=(w-.018)/n;
  for(let i=0;i<n;i++){
    const u=(i+.5-n/2)*step;
    const drawers=i===0?3:1;
    for(let j=0;j<drawers;j++){
      const y=.113+j*(.76/drawers);
      box(u,.167,step-.009,.056,.76/drawers-.008,y,i?enamel:f.second,6);
      box(u,.207,.173,.023,.021,y+.76/drawers-.064,aluminum,5);
    }
    box(u,-.11,step-.009,.269,.492,2.083,f.wood,1);
    box(u,.038,step-.014,.038,.466,2.091,i===0?f.second:enamel,6);
    box(u,.062,.131,.018,.018,2.142,grip,5);
  }
  box(0,-.018,w-.074,.039,.019,2.064,0xfffcec,6);
  const a=w*.5-.368;
  box(a,.018,.526,.329,.045,.926,aluminum,5);
  box(a,.029,.462,.252,.009,.971,grip,5);
  rod([a,-.171,.942],[a,-.171,1.235],.022,aluminum);
  rod([a,-.171,1.235],[a,-.018,1.235],.021,aluminum);
  rod([a,-.018,1.235],[a,-.018,1.178],.021,aluminum);
  for(let k=0;k<4;k++){
    const x=-w*.5+.164+k*.127,h=k%2?.136:.188;
    lathe(x,-.071,[[.926,.046],[.926+h,.046],[.948+h,.024],[.982+h,.024]],k===2?f.accent:enamel,6,10);
    lathe(x,-.071,[[.98+h,.025],[1+h,.024]],grip,5,8);
  }
}

function examTable(m,t,f){
  const {box,rod,rounded}=fixtureFrame(m,t);
  rounded(0,0,.617,1.57,.104,0,.086,rubber,5);
  rounded(0,0,.649,1.581,.61,.081,.061,enamel,6);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      box(s*.329,0,.019,1.113,.155,.147+i*.17,f.second,6);
      rod([s*.366,-.134,.251+i*.17],[s*.366,.134,.251+i*.17],.015,aluminum);
    }
    box(s*.311,-.957,.052,.046,.216,.665,grip,5);
  }
  rounded(0,.864,.51,.319,.104,.062,.045,grip,5);
  rounded(0,0,.773,1.961,.065,.668,.116,aluminum,5);
  rounded(0,0,.761,1.948,.094,.733,.109,f.accent,11);
  box(0,.016,.579,1.927,.005,.828,0xeceae2);
  rod([-.286,-.954,.863],[.286,-.954,.863],.075,0xe7e8df,11,.075,16);
  rounded(0,-.668,.51,.314,.078,.828,.109,enamel,11);
}

function dentalChair(m,t,f){
  const {box,rod,lathe,point,rounded}=fixtureFrame(m,t);
  rounded(0,0,.645,1.331,.076,0,.135,grip,5);
  rounded(0,0,.585,1.171,.063,.067,.131,enamel,6);
  rod([0,-.28,.131],[0,.13,.471],.135,aluminum,5,.097,12);
  rod([0,.31,.13],[0,-.071,.411],.097,enamel,6,.092,12);
  rounded(0,0,.528,.764,.112,.393,.123,enamel,6);
  // Bevelled cross-sections along the recline, with a separate neck rest.
  const pad=(spine,color,tile)=>m.skin(spine.map(([v,h,w])=>[
    point(-w+.04,v,h),point(w-.04,v,h),point(w,v,h+.021),
    point(w,v,h+.065),point(w-.032,v,h+.096),point(w-.086,v,h+.11),
    point(-w+.086,v,h+.11),point(-w+.032,v,h+.096),
    point(-w,v,h+.065),point(-w,v,h+.021)
  ]),color,tile);
  pad([[1.014,.312,.199],[.982,.307,.237],[.498,.46,.259],[.237,.475,.307],
    [-.15,.45,.287],[-.368,.571,.281],[-.774,.855,.29]],enamel,6);
  pad([[.992,.371,.188],[.948,.385,.227],[.46,.548,.262],[.341,.567,.281],[.308,.563,.26]],grip,11);
  pad([[.302,.56,.284],[.279,.565,.317],[.16,.559,.34],[-.166,.545,.338],[-.196,.557,.281]],f.accent,11);
  pad([[-.181,.562,.232],[-.228,.569,.277],[-.387,.692,.267],
    [-.641,.844,.302],[-.731,.912,.279],[-.764,.913,.229]],f.accent,11);
  rod([0,-.73,.906],[0,-.965,1.082],.036,aluminum);
  pad([[-.775,.963,.119],[-.824,.982,.171],[-.968,1.054,.161],[-1.014,1.053,.113]],f.accent,11);
  for(const q of [-1,1]){
    rod([q*.283,-.169,.48],[q*.348,-.11,.777],.027,aluminum);
    rod([q*.348,-.103,.776],[q*.348,.294,.803],.033,enamel,6);
    rod([q*.348,-.111,.813],[q*.348,.263,.837],.04,f.accent,11);
  }
  const pole=f.side*.425;
  lathe(pole,0,[[.011,.084],[.106,.077],[.125,.037],[1.597,.034],[1.61,.056],[1.725,.056]],enamel,6);
  lathe(pole,0,[[.634,.07],[.68,.067]],aluminum,5);
  for(const d of [-1,1]){
    rod([pole+.019*d,0,1.698],[pole+.019*d,-.789,1.84],.031,aluminum);
    rod([pole,-.789+d*.022,1.84],[0,-.46+d*.022,1.665],.028,enamel,6);
  }
  rod([pole-.067,-.789,1.84],[pole+.067,-.789,1.84],.071,enamel,6,.071,12);
  rod([0,-.46,1.65],[0,-.46,1.516],.032,aluminum);
  rounded(0,-.46,.33,.233,.095,1.456,.075,enamel,6);
  rounded(0,-.46,.291,.189,.047,1.425,.066,grip,5);
  for(const q of [-1,1]){
    box(q*.171,-.46,.074,.031,.038,1.464,grip,5);
    rod([q*.209,-.532,1.464],[q*.209,-.388,1.464],.018,f.accent,6);
    for(let k=-1;k<=1;k++)
      lathe(k*.088,-.46+q*.042,[[1.41,.031],[1.435,.036]],0xfffad9,6,8);
  }
}

export function treatmentFixture(m,glass,t,room){
  const f=room.finish;
  if(t.shape==='privacyScreen')partition(m,glass,t,f);
  else if(t.shape==='transom')m.box(t.a,t.b,t.w,t.d,t.h,t.y,t.color,1);
  else if(t.shape==='taskPanel'){
    m.box(t.a,t.b,t.w,t.d,t.h,t.y,t.color,5);
    m.box(t.a,t.b,t.w-.068,t.d-.057,.016,t.y-.016,0xfffff7);
  }
  else if(t.shape==='workCabinet')cabinet(m,t,f);
  else if(t.shape==='vetTable')animalTable(m,t,f);
  else if(t.shape==='examTable')examTable(m,t,f);
  else if(t.shape==='dentalChair')dentalChair(m,t,f);
  else return false;
  return true;
}
