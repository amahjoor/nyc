import {fixtureFrame} from './room-model.js';
import {hangingLamp} from './room-lamps.js';
import {changingRoom} from './apparel-detail.js';
import {washFixture} from './wash-fixtures.js';

const nickel=0xbac0bf,oak=1,steel=5,silk=3,yellow=0xf6c641,navy=0x22334a,
  paper=0xefe3c9,ivory=0xf1efeb,brass=0xc59354,iron=0x242527,cedar=0x845036;
const linen=[0xddd5ca,0xfffcf7,0x7d9faa,0xacb8af,0xd1876d,0xbeb995,0x979dbc,0xeddef0];
const suits=[0x283440,0xb69776,0x3d3f41,0xc3d0d3,0x908681,0x625449,0x444657,0x553036];

export function garmentDetails(m,r){
  const f=r.finish;
  for(const s of [-1,1]){
    const a=r.width*.24*s;
    if(!f.tailoring){
      m.rod([a,0,2.988],[a,r.depth,2.988],.019,nickel,steel);
      m.rod([a+.08,0,2.997],[a+.08,r.depth,2.997],.016,nickel,steel);
    }
    for(let b=1.5;b<r.depth-.208;b+=3){
      if(f.tailoring)hangingLamp(m,a,b,2.378,f.care==='bespoke'?'pleat':'school',f.feature);
      else{
        const length=Math.min(1.768,(r.depth-b)*1.88);
        for(const k of [-1,1]){
          const z=b+k*length*.366;
          m.rod([a,z,2.808],[a,z,3.052],.008,nickel,steel);
        }
        m.box(a,b,.268,length,.069,2.754,0xabaead,steel);
        for(const k of [-1,1]){
          m.rod([a+k*.067,b-length*.49,2.749],[a+k*.067,b+length*.49,2.749],.023,0xfff9ee,7,.023,9);
          m.box(a,b+k*length*.488,.256,.03,.055,2.719,ivory,steel);
        }
      }
    }
  }
}

function towels(f,u,v,y,n,seed,packed=false){
  for(let i=0;i<n;i++){
    const x=u+Math.cos(i*3+seed)*.029,z=v+Math.sin(i*.98+seed)*.019,h=.047;
    const color=linen[(Math.floor(i*.5)+seed)%8];
    if(packed&&i<n-1){
      f.box(x,z,.339,.319,h,y,color,silk);
      f.rod([x-.149,z+.153,y+.024],[x+.149,z+.153,y+.024],.022,color,silk,.022,5);
      y+=h+.001;
      continue;
    }
    f.rounded(x,z,.342,.317,h,y,.026,color,silk);
    f.rod([x-.141,z+.146,y+.024],[x+.141,z+.146,y+.024],.024,color,silk);
    for(const side of [-1,1]){
      f.box(x+side*.116,z,.016,.288,.002,y+h,ivory,silk);
      f.box(x+side*.116,z+.17,.016,.003,h*.59,y+.01,ivory,silk);
    }
    y+=h+.001;
  }
}

function table(m,t,r){
  const f=fixtureFrame(m,t),{width:w,depth:d}=f,{h,color}=t,desk=t.shape==='serviceDesk',tailor=r.finish.tailoring;
  if(desk){
    const top=r.finish.top;
    f.rounded(0,0,w-.115,d-.1,.083,0,.034,iron);
    f.rounded(0,0,w-.041,d-.052,h-.141,.079,.036,color,tailor?oak:steel);
    const n=Math.round(w/(tailor?.102:.436));
    for(let i=0;i<n;i++){
      f.box((i+.5-n*.5)*(w-.09)/n,d/2-.026,(w-.09)/n-.011,.029,h-.274,.137,color,tailor?oak:steel);
    }
    for(const up of [.115,h-.143])f.box(0,d/2-.019,w-.056,.029,.024,up,r.finish.accent,steel);
    f.rounded(0,0,w,d,.079,h-.079,.038,top,tailor?oak:2);
    return;
  }
  for(const s of [-1,1]){
    const v=s*(d/2-.118),u=s*(w/2-.097);
    for(const k of [-1,1]){
      const x=k*(w/2-.097);
      f.lathe(x,v,[[0,.042],[.044,.039],[.071,.029],[h-.076,.032],[h-.049,.067]],iron,steel,9);
    }
    f.rod([-u,v,.187],[u,v,.187],.017,nickel);
    f.box(u,0,.052,d-.144,.109,h-.181,cedar,oak);
  }
  f.rounded(0,0,w-.074,d-.153,.043,.188,.033,tailor?cedar:nickel,tailor?oak:steel);
  f.rounded(0,0,w,d,.082,h-.082,.044,color,oak);
  if(tailor)return cutting(m,t,r);
  if(t.pressing){
    const z=-d/2+.269;
    f.rounded(0,z,.946,.535,.017,h,.082,0x7a99a5,silk);
    // Taper the body, then let the sleeves splay out over the pad.
    const bands=[[-.242,.283],[-.173,.294],[.034,.295],[.123,.321],[.194,.309],[.228,.091]];
    m.skin(bands.map(([d,w])=>[-1,1,1,-1].map((s,k)=>f.point(w*s,z+d,h+(k<2?.022:.016)))),ivory,silk);
    for(const s of [-1,1]){
      const cuff=(x,d,y)=>f.point(s*x,z+d,h+y);
      m.quad(cuff(.289,.038,.021),cuff(.427,-.047,.018),cuff(.494,.099,.019),cuff(.308,.194,.022),0xe0e6e9,silk);
      m.quad(cuff(.403,-.029,.021),cuff(.426,-.048,.022),cuff(.499,.098,.023),cuff(.472,.113,.022),ivory,silk);
      m.rod(cuff(.406,-.028,.022),cuff(.473,.11,.024),.0012,0x8099aa,silk);
      m.rod(cuff(.292,.035,.022),cuff(.304,.187,.023),.0016,0x869199,silk);
      for(let i=0;i<4;i++){
        const w=.265+.012*Math.sin(i*2.21),d=-.207+i*.077;
        m.quad(cuff(w,d,.024),cuff(w-.073,d-.026,.023),cuff(w,d+.01,.024),cuff(w+.021,d,.024),0xd9dcda,silk);
      }
    }
    // Collar faces the far edge, under the shoulders of the shirt.
    f.box(0,z-.044,.032,.399,.003,h+.022,0xe1e1da,silk);
    const collar=(s,x,d,y)=>f.point(s*x,z+d,h+y);
    for(const s of [-1,1]){
      const at=(t,y)=>collar(s,.077*Math.sin(t),.187-.053*Math.cos(t),y);
      for(let j=0;j<12;j++){
        const a=.183+j*.245,b=a+.245;
        m.quad(at(a,.024),at(b,.024),at(b,.057),at(a,.057),0xb3c1c4,silk);
        m.quad(at(a,.055),at(b,.055),at(b,.059),at(a,.059),paper,silk);
      }
      m.quad(collar(s,.009,.123,.056),collar(s,.061,.064,.035),collar(s,.113,.174,.032),collar(s,.063,.158,.06),0xc0d4de,silk);
      m.rod(collar(s,.009,.122,.057),collar(s,.061,.064,.036),.0024,ivory,silk);
      f.box(s*.262,z-.06,.003,.29,.001,h+.022,0xbecacf,silk);
    }
    for(let j=0;j<5;j++)f.lathe(0,z-.197+j*.072,[[h+.025,.006],[h+.027,.006]],0x879799,6,6);
  }
  for(let i=t.pressing?1:0;i<Math.floor(d/.559);i++){
    const v=-d/2+.325+i*.559;
    towels(f,i%2?.219:-.212,v,h,2+(i+t.more.seed)%6,i+1);
    if(i%2===0)towels(f,.043,v,.231,5,i+6);
  }
}

function shelf(m,t){
  const f=fixtureFrame(m,t),{width:w,depth:d}=f,{h}=t;
  f.box(0,-d/2+.031,w,.052,h,0,iron);
  for(const i of [-1,1])f.box(i*(w/2-.024),0,.036,d,h,0,t.color,oak);
  const n=Math.floor((w-.04)/.404);
  for(let i=0;i<5;i++){
    const y=.106+i*(h-.366)/4;
    f.box(0,0,w,d,.036,y-.036,t.color,oak);
    for(let j=0;j<n;j++)towels(f,(j-(n-1)/2)*.406,.034,y,3+(t.more.seed+i+j)%5,(i+3*j)%7,true);
  }
}

// A jacket is built on an oval form. The neck, front panels and tape
// all share its height, so a long coat and a short sample can use it.
function dressForm(m,t,r){
  const f=fixtureFrame(m,t),{h}=t,n=t.more.seed,front=n%3===0&&!r.finish.tailoring;
  const color=front?0x88472e:[navy,0x483e3a,0x384652,0x343636][n%4];
  const oval=(profile,tint)=>{
    m.skin(profile.map(([x,z,dh])=>Array.from({length:20},(_,i)=>{
      const a=i*Math.PI/10;
      return f.point(x*Math.cos(a),z*Math.sin(a),h+dh);
    })),tint,silk);
  };
  f.lathe(0,0,[[.007,.222],[.041,.211],[.064,.122],[.08,.047],[h-.637,.017]],iron,steel,18);
  f.lathe(0,0,[[.068,.056],[.173,.029],[.348,.022],[.364,.032],[.383,.021]],brass,steel);
  f.lathe(0,0,[[h-.226,.108],[h-.092,.066],[h-.061,.063],[h-.05,.076]],0xd2bfa7,silk,16);
  f.lathe(0,0,[[h-.052,.071],[h-.031,.056],[h-.022,.019],[h,.021]],cedar,oak,16);
  oval([[.184,.124,-.911],[.173,.117,-.818],[.163,.106,-.618],[.148,.102,-.514],
    [.188,.119,-.359],[.213,.105,-.245],[.226,.073,-.202],[.119,.076,-.133],[.076,.062,-.124]],color);
  for(const s of [-1,1]){
    const p=(x,z,y)=>f.point(x*s,z,h-y);
    if(!front){
      const arm=[[.243,.093,.057,.865],[.232,.034,.062,.607],[.204,-.013,.073,.39],[.19,-.003,.081,.264],[.187,.006,.059,.203]];
      m.skin(arm.map(([x,z,w,y])=>Array.from({length:10},(_,i)=>p(x+w*Math.cos(i*Math.PI/5),z+.97*w*Math.sin(i*Math.PI/5),y))),color,silk);
      for(let i=0;i<4;i++)m.rod(p(.303,.101,.761+i*.019),p(.307,.101,.761+i*.019),.006,iron,4);
    }
    const button=(x,z,y,c)=>m.rod(p(x,z,y),p(x,z+.003,y),.008,c,steel,.009,8);
    m.quad(p(0,.127,.437),p(.086,.115,.195),p(.074,.087,.118),p(0,.101,.151),ivory,silk);
    m.quad(p(0,.131,.452),p(.137,.121,.249),p(.089,.126,.231),p(.068,.119,.181),front?0x78311e:color,silk);
    m.quad(p(.137,.121,.226),p(.091,.108,.15),p(.066,.084,.116),p(.062,.117,.197),color,silk);
    m.quad(p(0,.111,.151),p(.058,.132,.209),p(.076,.095,.123),p(.046,.078,.088),paper,silk);
    f.box(s*.11,.098,.111,.027,.041,h-.665,color,silk);
    f.rod([s*.071,.112,h-.619],[s*.155,.085,h-.613],.0022,paper,silk);
    for(let i=0;i<14;i++){
      const x=.129-i*.0087,y=.259+i*.0132;
      m.rod(p(x,.129,y),p(x-.004,.129,y+.007),.00176,ivory,silk,.00176,4);
    }
    for(let j=0;j<(front?3:2);j++)button(.021,.123,.505+j*.111,0x644126);
  }
  f.rod([.014,.112,h-.155],[0,.131,h-.372],.021,0x873638,silk,.028);
  f.box(.104,.12,.094,.019,.013,h-.344,navy,silk);
  // A silk measuring tape hangs down the neck on unequal sides.
  for(const s of [-1,1]){
    const at=(t,w)=>f.point(s*(.097+.032*Math.sin(t*5.72)+w),.082+.071*Math.sin(Math.min(1,t*4)*1.55),h-.109-t*(s===1?.773:.509));
    for(let i=0;i<30;i++){
      const a=i/30,b=(i+1)/30;
      m.quad(at(a,-.009),at(a,.009),at(b,.009),at(b,-.009),i===29?brass:yellow,3);
      const edge=at(b,-.009),tick=at(b,i%3?.001:.007);
      edge[0]+=t.face[0]*.001;edge[1]+=t.face[1]*.001;
      m.rod(edge,tick,.0014,iron,4,.0014,4);
    }
  }
}

function bolts(m,t){
  const f=fixtureFrame(m,t),{width:w,depth:d}=f,h=t.h;
  f.box(0,-d*.432,w,.067,h,0,0x302522,oak);
  for(const s of [-1,1])f.box(s*(w*.5-.026),0,.039,d,h,0,t.color,oak);
  const rows=h>2?3:2,step=(h-.126)/rows,cols=Math.floor((w-.087)/.173);
  for(let i=0;i<=rows;i++){
    const y=.106+step*i;
    f.box(0,0,w,d,.044,y-.035,t.color,oak);
    f.box(0,d/2,w-.014,.01,.011,y-.018,brass,steel);
    if(i===rows)break;
    const pitch=(w-.09)/cols;
    for(let j=0;j<cols;j++){
      const seed=t.more.seed+i*7+j,up=y+.009;
      const u=(j-(cols-1)*.5)*pitch,v=d*.171+.027*Math.cos(seed),R=pitch*.48;
      const high=step-.087-.035*(seed%4),color=suits[seed%8];
      f.lathe(u,v,[[up,R*.887],[up+.017,R],[up+high-.011,R],[up+high,R*.95]],color,silk,12);
      f.lathe(u,v,[[up+high,.031],[up+high+.016,.028]],0x8f7758,oak,8);
      // Print the pattern around the rolled front, not on a planar label.
      const p=(a,h)=>f.point(u-(R+.002)*Math.sin(a)*m.right,v+(R+.002)*Math.cos(a),up+h);
      for(let k=0;k<8;k++){
        const a=(k-4)*.389,b=a+.389;
        m.quad(p(a,.001),p(b,.001),p(b,high-.006),p(a,high-.006),0xffffff,silk,
          8+((seed+(seed>>>3))%4),k/8,(k+1)/8);
      }
      const band=up+.082+(seed%3)*.031;
      f.lathe(u,v,[[band,R+.004],[band+.051,R+.004]],seed%4?0xcebaa1:navy,3,14,false);
      f.box(u,v+R+.005,.081,.005,.037,band+.006,paper);
      for(let l=0;l<3;l++)f.box(u,v+R+.008,.029+l*.009,.002,.002,band+.012+l*.008,iron);
    }
  }
}

// Garments grouped by ticket number. The carrier is supported by
// ceiling straps in the cleaners, removable feet in the tailor shop.
function rail(m,t,crystal){
  const f=fixtureFrame(m,t),w=f.width,h=t.h,wrapped=t.more.wrapped,y=h-(wrapped?.147:.061);
  const count=Math.max(2,Math.floor((w-.154)/(wrapped?.169:.193)));
  const pitch=(w-.148)/count;
  if(wrapped){
    f.box(0,0,w,.115,.116,y+.027,iron,steel);
    f.box(0,.057,w,.009,.042,y+.065,nickel,steel);
    for(let i=0,n=Math.ceil(w/1.537);i<=n;i++){
      const x=(i/n-.5)*(w-.14);
      f.rod([x,0,y+.127],[x,0,3.055],.016,nickel,steel);
    }
  }else{
    for(const side of [-1,1]){
      const x=side*(w-.064)/2;
      f.box(x,0,.058,.644,.047,0,iron,steel);
      f.lathe(x,0,[[.041,.026],[.164,.026],[.173,.018],[y,.017],[y+.034,.027]],brass);
    }
    f.box(0,0,w-.057,.448,.037,.171,cedar,oak);
  }
  f.rod([-w*.5,0,y],[w*.5,0,y],.017,wrapped?nickel:brass,steel);
  for(let j=0;j<count;j++){
    const seed=t.more.seed+j,x=(j-(count-1)/2)*pitch;
    const a=(j===0||j===count-1?0:.154)*Math.sin(j*.843+seed);
    const p=(u,v,dh)=>f.point(x+u+a*v,v-a*u,y+dh);
    const hook=[[0,-.026,-.018],[0,-.033,.007],[0,-.012,.035],[0,.016,.035],[0,.03,.003],[0,0,-.061],[0,0,-.107]];
    for(let k=1;k<hook.length;k++)m.rod(p(...hook[k-1]),p(...hook[k]),.0044,nickel,steel,.0044,5);
    const tone=(wrapped&&seed%4!==0?linen:suits)[seed%8],bottom=-(wrapped?1.422:1.065)+.053*(seed%6);
    const profile=[[bottom,.056,.24],[bottom+.094,.057,.253],[-.534,.053,.22],[-.255,.063,.264],[-.172,.059,.226],[-.118,.039,.074]];
    const bands=(points,extra)=>points.map(([dh,x,z],k)=>Array.from({length:10},(_,i)=>{
      const ang=i*Math.PI/5;
      const fold=1+.083*Math.sin(i*32.2+k*.79+j*.96);
      return p((x+.28*extra)*Math.sin(ang)*fold,(z+extra)*Math.cos(ang),dh+.015*Math.sin(i+k));
    }));
    m.skin(bands(profile,0),tone,silk);
    for(const side of [-1,1]){
      m.rod(p(0,0,-.093),p(0,side*.226,-.166),.009,wrapped?nickel:cedar,wrapped?steel:oak);
      m.rod(p(.029,side*.206,-.207),p(-.016,side*.254,bottom+.174),.044,tone,silk,.034,8);
    }
    if(wrapped){
      crystal.skin(bands([[bottom-.094,.063,.262],[bottom+.116,.071,.277],[-.473,.063,.252],
        [-.183,.065,.225],[-.098,.041,.061]],.038),0xeff3f3,6,false);
      for(const s of [-1,1]){
        m.rod(p(.045,s*.266,bottom-.051),p(.039,s*.276,-.292),.0023,0xcfd6d3,steel,.0024,4);
      }
      const tag=seed%2?yellow:0xe38c7d;
      m.quad(p(-.048,.242,-.288),p(.031,.248,-.299),p(.043,.197,-.142),p(-.038,.167,-.124),tag);
      f.box(x,.076,.064,.013,.053,y+.064,tag);
      for(let k=0;k<4;k++)f.box(x+k*.006,.085,.0027,.002,.032,y+.076,iron);
    }
  }
}

function machine(m,t){
  const f=fixtureFrame(m,t),y=t.y;
  f.rounded(0,0,.566,.282,.024,y,.022,iron,5);
  f.rounded(0,0,.528,.262,.013,y+.024,.017,0x73746b,steel);
  f.rounded(.179,-.016,.124,.173,.272,y+.032,.058,t.color,steel);
  f.rounded(.026,-.016,.429,.152,.099,y+.236,.043,t.color,steel);
  f.rounded(-.17,-.016,.106,.153,.166,y+.168,.042,t.color,steel);
  f.rod([.243,0,y+.263],[.266,0,y+.263],.078,iron,steel,.077,18);
  f.rod([.266,0,y+.263],[.281,0,y+.263],.041,nickel,steel,.038,16);
  f.box(.06,.063,.262,.003,.026,y+.284,brass,steel);
  f.rod([-.162,.031,y+.106],[-.162,.031,y+.207],.011,nickel);
  f.rod([-.162,.031,y+.038],[-.162,.031,y+.111],.0021,nickel);
  f.box(-.161,.029,.031,.058,.008,y+.039,nickel,steel);
  f.rod([-.146,-.015,y+.037],[-.146,-.015,y+.183],.009,iron);
  f.rod([.102,-.051,y+.338],[.102,-.051,y+.384],.024,0x9b3526,silk);
  f.rod([.102,-.051,y+.379],[-.17,.054,y+.338],.0012,0x87392e);
  f.rod([-.17,.054,y+.338],[-.162,.03,y+.107],.0012,0x87392e);
  f.lathe(.102,-.051,[[y+.381,.033],[y+.386,.033]],paper);
}

function cutting(m,t,r){
  const f=fixtureFrame(m,t),y=t.h;
  // A loaded sewing kit takes one end of the table. Lay out the
  // pattern and the cutting mat on the other end.
  const end=r.shopScenes?.find(scene=>scene.id==='tailor-table');
  const z=end&&end.b<t.b?-1:1,start=(t.d*.5-.464)*z;
  f.box(.063,start,.753,.764,.005,y,paper);
  const paperPoint=(u,v,h)=>f.point(.063-m.right*u,start+v,y+h);
  m.quad(paperPoint(-.373,.376,.007),paperPoint(.373,.376,.007),
    paperPoint(.373,-.376,.007),paperPoint(-.373,-.376,.007),0xffffff,0,13);
  for(let j=0;j<4;j++){
    const x=-.475+j*.112;
    f.lathe(x,start+.372*z,[[y+.009,.048],[y+.026,.048],[y+.033,.024],[y+.107,.024],[y+.12,.047],[y+.125,.047]],cedar,oak,10);
    f.lathe(x,start+.372*z,[[y+.029,.039],[y+.106,.039]],suits[(j+t.more.seed)%8],silk,12);
  }
  for(let i=0;i<24;i++){
    const p=(k,x,h)=>f.point(x+Math.cos(k*.367)*.063,start+(k/24-.5)*.762*z,y+h);
    m.quad(p(i,.311,.012),p(i,.341,.012),p(i+1,.341,.012),p(i+1,.311,.012),yellow);
    m.rod(p(i,.311,.014),p(i,i%3?.32:.331,.014),.0015,iron,4);
  }
  // Open shears, one brass pivot.
  for(const s of [-1,1]){
    f.rod([s*.043-.096,start-.106,y+.018],[s*-.014-.106,start+.11,y+.018],.013,nickel,steel,.002,8);
    const p=i=>[s*.043-.096+.036*Math.cos(i*Math.PI/7),start-.145+.048*Math.sin(i*Math.PI/7),y+.021];
    for(let i=0;i<14;i++)f.rod(p(i),p(i+1),.0067,iron);
  }
  f.lathe(-.1,start+.059,[[y+.017,.014],[y+.033,.012]],brass);
}

// A scuffed row of moulded plastic seats on a shared steel beam.
function bench(m,t){
  const f=fixtureFrame(m,t),n=Math.max(1,Math.floor(f.width/.517)),w=f.width/n-.041;
  f.box(0,0,f.width-.17,.099,.077,t.h-.126,iron,steel);
  for(const s of [-1,1]){
    const x=(f.width*.5-.143)*s;
    f.box(x,0,.083,.076,t.h-.071,.042,nickel,steel);
    f.box(x,0,.131,f.depth*.857,.04,0,iron,4);
  }
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*f.width/n;
    const profile=[[.237,-.055],[.198,-.013],[-.095,-.022],[-.158,-.014],[-.183,.069],[-.214,.324],[-.231,.381]];
    const rings=profile.map(([v,dy])=>{
      const p=(a,h)=>f.point(x+a*w,v+h*Math.sign(dy)*.23,t.h+dy+h);
      return [p(-.5,.031),p(-.408,.018),p(0,0),p(.408,.018),p(.5,.031),p(.5,-.008),p(0,-.046),p(-.5,-.008)];
    });
    m.skin(rings,t.color,6);
  }
}

export function garmentFixture(m,t,r,crystal,turns){
  switch(t.shape){
    case 'bench':bench(m,t);break;
    case 'sewingMachine':machine(m,t);break;
    case 'dressForm':dressForm(m,t,r);break;
    case 'bolts':bolts(m,t);break;
    case 'garmentRail':rail(m,t,crystal);break;
    case 'serviceDesk':case 'table':case 'foldingTable':table(m,t,r);break;
    case 'fittingRoom':changingRoom(m,t,r.finish.care==='atelier'?'gallery':'loft');break;
    case 'linenShelf':shelf(m,t);break;
    default:return washFixture(m,t,r,crystal,turns);
  }
  return true;
}

// The same machine and hangers at a shop's alteration desk or vintage rail.
export {machine as sewingMachine,rail as garmentRack};
