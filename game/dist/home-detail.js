import { blindLength, galleryWalls, homeGlazing } from './home-light.js';
import { homeRug } from './home-rug.js';
import { furnishHome } from './home-furnishings.js';
import { fixtureFrame, roomModel } from './room-model.js';

const local={x:0,z:0,tx:1,tz:0,nx:0,nz:-1};
const sides=[-1,1];
const brass=0xb5894c, bronze=0x684129, plaster=0xe9dfcd, bevel=0xc4b699, ebony=0x282726;
const plane=(m,a,b,x,z)=>fixtureFrame(m,{a,b,face:[x,z]});

function frame(f,u,v,y,w,h,gauge,depth,color,tile=0){
  for(const s of sides){
    f.box(u+s*(w-gauge)*.5,v,gauge,depth,h,y,color,tile);
    f.box(u,v,w-gauge*2,depth,gauge,y+(s>0?h-gauge:0),color,tile);
  }
}

// Repeat the raised fields at a fixed scale and close them at every
// corner. The last panel is never sliced in half by a doorway.
function wainscot(f,width,cap,paint,rail) {
  f.box(0,.011,width,.025,cap-.019,.014,paint);
  f.box(0,.023,width,.033,.14,.012,rail,1);
  f.box(0,.033,width,.042,.025,.142,paint);
  f.box(0,.024,width,.031,.042,cap-.046,rail,1);
  f.box(0,.035,width,.048,.018,cap-.008,rail,1);
  if(width<.41)return;
  const count=Math.max(1,Math.round(width/.79)),step=width/count;
  for(let i=0;i<count;i++){
    const u=(i+.5-count*.5)*step;
    frame(f,u,.027,.228,step-.107,cap-.351,.026,.023,paint);
    frame(f,u,.028,.255,step-.16,cap-.405,.011,.013,rail);
  }
}

function crown(f,width,h,classic) {
  f.box(0,.021,width,.055,.104,h-.114,classic?plaster:0xebe7de);
  f.box(0,.025,width,.062,.014,h-.134,classic?bevel:0xbabcc0);
  f.box(0,.042,width,.092,.038,h-.047,plaster);
  if(classic){
    f.box(0,.059,width,.126,.029,h-.021,plaster);
    f.box(0,.032,width,.076,.024,h-.083,bevel);
    f.box(0,.028,width,.067,.017,h-.164,plaster);
  }
}

function doorway(m,r,q,classic,wood,trim){
  const {a,b,axis,width}=q,across=axis==='b';
  const top=Math.min(r.ceiling-.145,classic?2.27:2.18);
  const front=plane(m,a,b,across?0:1,across?1:0);
  front.box(0,0,width+.008,.11,r.ceiling-top,top,r.finish[1]);
  front.box(0,0,width,.172,.012,.021,classic?wood:brass,classic?1:5);
  for(const side of sides){
    const f=plane(m,a,b,across?0:side,across?side:0);
    for(const s of sides){
      const u=s*(width/2+.036);
      f.box(u,.075,.093,.046,top,.018,trim);
      f.box(u,.08,.126,.062,.213,.021,wood,1);
      f.box(u-s*.043,.009,.022,.132,top,.018,wood,1);
      f.box(u-s*.014,.097,.014,.022,top,.019,classic?bevel:wood);
      if(classic){
        f.box(u,.091,.13,.052,.139,top-.053,trim);
        f.rod([u,.119,top+.019],[u,.137,top+.019],.047,wood,1,.038,12);
        f.rod([u,.137,top+.019],[u,.144,top+.019],.024,brass,5,.019,12);
      }
    }
    f.box(0,.065,width+.214,.056,.089,top,trim);
    f.box(0,.069,width+.259,.086,.03,top+.091,wood,1);
    f.box(0,.09,width-.013,.024,.018,top+.012,classic?bevel:wood);
    // Light switch on the jamb, within reach on both sides of the door.
    f.box(width/2+.17,.062,.083,.021,.129,1.09,0xe2d7bf);
    f.box(width/2+.17,.077,.029,.012,.059,1.124,0xada897);
    f.box(width/2+.17,.087,.018,.018,.029,1.145,plaster);
  }
}

// Each floor owns the two runs above it and the shared half-landing.
// The next floor adds the returning hall, with no slab through a flight.
export function stairDetail(r){
  const m=roomModel(local,0);
  const s=r.stairs;
  const {up,down,lane,mid,side,count,start,turn,end,rise,run,low,high}=s;
  const wood=r.finish[2],rail=r.finish[5],wall=r.finish[1],rug=r.finish[4];
  const hall=start-r.depth-.14,half=rise/2,step=half/count,tread=run/count;
  const width=2*lane,span=end-r.depth-.14,center=end-span/2;
  const top=high?r.ceiling:rise;
  // The return landing has a lamp, a painted dado and a chair rail.
  const sconce=(a,b,y)=>{
    m.box(a,b,.13,.06,.25,y-.11,bronze,5);
    m.box(a,b-.04,.255,.115,.24,y-.105,0xffde9f,7);
    for(const edge of [-.112,.124])m.box(a,b-.046,.271,.128,.016,y+edge,brass,5);
  };
  if(high)m.box(mid,center,width+.12,span,.12,top,wall);
  m.box(mid,end+.048,width+.14,.096,top,0,wall);
  for(const edge of [-1,1]){
    const a=mid+edge*(lane+.032);
    m.box(a,center,.064,span,top,0,wall);
    for(const h of [.03,.94])m.box(a-edge*.03,start-hall/2,.05,hall,.075,h,rail,1);
  }
  m.box(mid,start-hall/2,width,hall+.005,.157,-.157,wood,1);
  m.box(mid,start-hall/2,width*.72,hall*.73,.013,.001,rug,4);
  // Small framed prints follow the rake. Variants use a palette from
  // the house and different skylines on each run and each floor.
  function print(a,b,face,y,index){
    const f=plane(m,a,b,face,0),wide=index%2===0;
    const w=wide?.65:.47,h=wide?.49:.59;
    const seed=(r.property.variant>>>((index+3*r.level)%19))&255;
    const paint=[0x3b4750,0x586e78,0x576963,0x635559][seed%4];
    const sky=[0xc79165,0xc8a978,0xb58165,0xb9c3bb][(seed>>>3)%4];
    frame(f,0,.018,y-h/2,w,h,.027,.037,rail,1);
    f.box(0,.01,w-.045,.024,h-.045,y-h/2+.022,plaster);
    f.box(0,.024,w-.124,.007,h-.128,y-h/2+.064,sky);
    const step=(w-.124)/8;
    for(let j=0;j<8;j++){
      const height=(h-.128)*(.16+((seed*23+j*13+j*j*5)%17)/33);
      f.box((j-3.5)*step,.029,step+.001,.006,height,y-h/2+.064,paint);
    }
    f.rod([w*.22,.028,y+h*.18],[w*.22,.034,y+h*.18],.041,0xffdfa2,0,.041,10);
  }
  if(!high){
    for(let j=0;j<3;j++){
      const t=.5+(j-1)*.78/run;
      print(mid+lane*side,start+t*run,-side,half*t+1.61,j);
    }
    // A low ceiling leaves space only for the print at the foot.
    if(rise>=3.3)print(mid-lane*side,start+run*.69,side,rise-half*.69+1.64,3);
  }
  if(low){
    // The volume under the returning flight is a closed cupboard.
    m.box(down,start+.06,lane,.12,rise-.16,0,wall);
    m.box(down,start-.013,lane*.73,.06,2.09,0,rail,1);
    m.box(down,start-.049,lane*.67,.028,2.04,0,wood,1);
    for(const y of [.15,1.08])m.box(down,start-.072,lane*.55,.022,.79,y,wood,1);
    m.rod([down+.36,start-.071,1.04],[down+.36,start-.14,1.04],.036,brass,5);
    m.box(mid,(end+start)*.5,width,end-start,.14,-.145,rail,1);
  }
  if(high){
    // A balustrade closes off the open void at the top.
    for(let i=-6;i<=6;i++)m.box(up+i*lane/13,start,.032,.039,.938,0,bronze,5);
    m.box(up,start,lane,.08,.08,.91,rail,1);
  }else{
    m.box(mid,(turn+end)/2,width,end-turn,.173,half-.173,wood,1);
    m.box(mid,(turn+end)/2,width*.84,(end-turn)*.80,.008,half+.002,rug,4);
    m.box(mid,end-.016,width,.036,.95,half,rail,1);
    m.box(mid,end-.033,width,.072,.051,half+.945,wood,1);
    sconce(mid,end-.047,half+1.72);
    for(const dir of [-1,1]){
      const a=dir>0?up:down;
      const y0=dir>0?0:rise;
      for(let i=0;i<count;i++){
        const b=start+(i+.5)*tread;
        const y=y0+dir*step*(i+.5);
        const front=b-dir*tread/2;
        m.box(a,b,lane,tread+.005,step+.084,y-step-.105,rail,1);
        m.box(a,b-dir*.012,lane,tread+.025,.038,y-.038,wood,1);
        m.box(a,front,lane*.994,.021,step,y-step-.034,plaster);
        if((r.property.variant&8)!==0){
          m.box(a,b,lane*.58,tread+.019,.009,y+.002,rug,4);
          m.box(a,front-dir*.015,lane*.58,.013,step,y-step,rug,4);
        }
        m.box(a,front+dir*.013,lane*.89,.012,.004,y+.012,brass,5);
        const post=mid+side*dir*.043;
        m.box(post,b,.027,.028,.946,y,bronze,5);
        m.box(post,b,.056,.056,.053,y+.018,brass,5);
        if(i%3===0){
          const endA=mid+side*dir*lane;
          m.rod([endA,b,y+.83],[endA-side*dir*.088,b,y+.9],.018,bronze,5);
        }
      }
      for(const x of [mid+dir*side*.043,mid+dir*side*(lane-.088)])
        m.rod([x,start,y0+.927],[x,turn,half+.927],.036,wood,1,.036,10);
      m.box(mid+dir*side*.043,start,.069,.076,.948,y0,rail,1);
    }
    m.box(mid,turn,.151,.132,1.004,half,rail,1);
    m.box(mid,turn,.174,.147,.049,half+1.004,brass,5);
  }
  return m.buildGeometry();
}

function radiator(m,r) {
  const mid=.28*r.width,iron=0xbebbad,shadow=0x6e736b;
  const pipe=(p,q,radius,color=iron)=>m.rod(p,q,radius,color,6,radius,8);
  // Two water pipes tie the hollow cast sections together. The return
  // valve and wheel sit on the hall side, clear of the seating.
  for(const y of [.153,.623])pipe([mid-.5,.191,y],[mid+.49,.191,y],.029,shadow);
  for(let i=0;i<12;i++){
    const a=mid+(i-5.5)*.076;
    const foot=i===1||i===10;
    for(const side of sides){
      const b=.193+side*.056;
      m.lathe(a,b,[[foot?.017:.131,foot?.028:.023],[.143,.033],[.185,.033],
        [.227,.027],[.556,.028],[.596,.033],[.653,.031]],iron,6,8);
    }
    for(const y of [.148,.629])pipe([a,.12,y],[a,.269,y],.033);
  }
  pipe([mid+.501,.19,.015],[mid+.501,.19,.215],.022,shadow);
  m.lathe(mid+.501,.19,[[.139,.041],[.192,.041],[.231,.016],[.238,.046],[.256,.044]],brass,5,8);
  pipe([mid-.504,.19,.016],[mid-.504,.19,.165],.021);
  pipe([mid-.51,.19,.157],[mid-.419,.19,.157],.023);
}

// Folded cloth hangs on rings. The tie pulls each pleat in towards
// the jamb and a narrow hem keeps the cut edge visible at eye height.
function drapery(m,r,head,sill,side){
  const half=r.width*.5,rod=head+.137;
  const width=Math.min(.517,r.width*.085),variant=r.property.variant>>>7;
  const cloth=[0xb19778,0xe6d7b8,0xb7beb6,0xcdab79][variant%4];
  const point=(x,t)=>{
    const gather=Math.exp(-Math.pow((t-.38)/.155,2));
    const reach=width*(1-.47*gather)*(.82+.15*(1-t)+.064*Math.cos(t*6.28));
    const offset=Math.sin(x*10*Math.PI+.48*t);
    return [side*(half-.138-x*reach),.211+.039*offset-.012*t-.035*gather,
      sill+.043+(rod-sill-.094)*t+.006*offset];
  };
  for(let i=0;i<5;i++){
    const p=point((i+.5)/5,1);
    m.rod([p[0],p[1],p[2]-.019],[p[0],.201,rod+.003],.011,brass);
  }
  for(let j=0;j<10;j++){
    const lo=j===0?0:(j-1)/9*.982+.018,hi=j===0?.018:j/9*.982+.018;
    for(let i=0;i<36;i++){
      const a=point(i/36,lo),b=point((i+1)/36,lo);
      const dark=0x73614c;
      m.quad(a,b,point((i+1)/36,hi),point(i/36,hi),j===0||i===35?dark:cloth,4);
    }
  }
  const at=point(1,.38);
  m.rod([side*(half-.062),.255,at[2]],[at[0]-.018*side,.237,at[2]-.042],.022,brass);
  m.rod([at[0],.237,at[2]-.042],[at[0]-.04*side,.237,at[2]-.22],.009,brass,5,.027,10);
}

function windowFittings(m,r,classic){
  const {wide,sill,head,bay,panes}=homeGlazing(r);
  const half=.5*r.width,trim=r.finish[5],iron=0x323a38;
  if(!wide){
    if(r.property.year<1950 && !r.frontDoor)radiator(m,r);
    const rod=head+.137;
    m.rod([-half+.069,.201,rod],[half-.069,.201,rod],.018,brass,5,.018,12);
    for(const s of sides){
      const a=s*(half-.16);
      m.rod([a,.021,rod],[a,.22,rod],.021,bronze);
      if(r.frontDoor?.index!==(s<0?0:panes-1))drapery(m,r,head,sill,s);
    }
    if(!r.frontDoor)m.box(0,.131,r.width-.21,.15,.023,sill+.058,classic?plaster:trim);
    for(let i=0;i<panes;i++){
      if(i===r.frontDoor?.index)continue;
      const x=-half+(i+.5)*bay,y=sill+(head-sill)*.56;
      m.box(x,.088,bay-.148,.045,.046,y-.017,trim,1);
      for(const s of sides){
        m.box(x+s*(bay/2-.093),.084,.029,.035,head-sill,sill,trim,1);
        const a=x+s*.19;
        m.box(a,.118,.079,.045,.011,y+.015,bronze,5);
        m.rod([a,.138,y+.025],[a+s*.042,.153,y+.047],.014,brass,5,.008,8);
      }
    }
  }else{
    for(let i=0;i<panes;i++){
      const x=-half+(i+.5)*bay;
      const drop=blindLength(r,i);
      m.rod([x-bay*.48,.155,head-.036],[x+bay*.48,.155,head-.036],.047,iron,5,.047,10);
      m.box(x,.147,bay-.063,.016,drop,head-drop,0xd2c5af,4);
      m.box(x,.156,bay-.06,.025,.024,head-drop,iron,5);
      for(const u of [-1,1])m.rod([x+bay*.463+u*.014,.164,head],[x+bay*.463+u*.014,.164,head-.676],.0035,bronze);
      m.rod([x+bay*.463-.016,.164,head-.676],[x+bay*.463+.016,.164,head-.676],.007,brass);
      if(r.property.layout==='loft'){
        m.box(x,.015,bay,.08,.035,head-.51,iron,5);
        m.box(x,.044,.031,.061,head-sill,sill,iron,5);
        m.box(x,.089,.125,.048,.046,1.16,brass,5);
        m.rod([x,.12,1.18],[x+.131,.142,1.228],.014,bronze);
      }
    }
  }
}

function entryDoor(m,r,wood,trim){
  const f=plane(m,0,r.depth,0,-1);
  if(r.property.floor>1){
    for(const s of sides){
      f.box(s*.52,.092,.046,.091,2.12,0,0x525657,6);
      f.box(s*.29,.104,.035,.013,2.06,.012,0x8d9693,6);
    }
    f.box(.738,.035,.151,.041,.326,1,0x464c48,6);
    for(const y of [1.08,1.216]){
      f.rod([.738,.052,y],[.738,.065,y],.042,brass,5,.036,12);
      f.rod([.738,.065,y],[.738,.071,y],.027,0xffebac,7,.022,12);
    }
    return;
  }
  for(const s of sides){
    const u=s*.214;
    frame(f,u,.106,.158,.36,.665,.031,.035,trim,1);
    frame(f,u,.111,1.098,.36,.828,.035,.029,trim,1);
    frame(f,u,.125,1.143,.288,.745,.012,.01,wood,1);
  }
  f.box(0,.115,.294,.05,.084,.911,bronze,5);
  f.box(0,.146,.261,.016,.04,.936,brass,5);
  f.rod([0,.096,1.524],[0,.127,1.524],.018,brass,5,.025,12);
  f.rod([0,.131,1.524],[0,.136,1.524],.013,ebony,6,.015,12);
  f.box(-.397,.132,.089,.02,.232,.929,bronze,5);
  f.rod([-.397,.13,1.047],[-.397,.197,1.047],.028,brass,5,.037,12);
  f.rod([-.4,.195,1.047],[-.262,.195,1.047],.019,brass,5,.022,10);
  for(const y of [.255,1.063,1.858])f.rod([.515,.098,y],[.515,.098,y+.105],.022,brass);
  f.rounded(0,.532,1.11,.617,.018,.017,.029,trim,4);
  f.rounded(0,.532,1.025,.534,.007,.035,.023,0x96704d,4);
  for(let i=-21;i<=21;i++)f.box(i*.023,.532,.007,.457,.004,.042,wood,4);
}

function print(f,u,v,cy,size,id,wood){
  const up=cy-.5*size;
  f.box(u,v+.014,size,.031,size,up,wood,1);
  f.box(u,v+.031,size*.944,.015,size*.944,up+size*.028,0xe9dfc8);
  frame(f,u,v+.037,up,size,size,.032,.023,wood,1);
  frame(f,u,v+.041,up+.03,size-.06,size-.06,.009,.012,brass,5);
  f.print(u,v+.04,cy-.393*size,size*.786,size*.786,id);
}

function hearth(f,trim,stone,h){
  // A projecting mantel and an inset iron grate. Individual tile edges
  // wrap the cheeks so the return is visible from the passage.
  f.box(0,.135,1.653,.281,.047,.017,0x4f4942,3);
  f.box(0,.069,1.44,.12,1.041,.044,stone,3);
  f.box(0,.136,1.04,.024,.804,.063,ebony,5);
  f.box(0,.151,.93,.022,.726,.076,0x161517);
  for(const s of sides){
    f.box(s*.611,.154,.179,.091,.92,.068,stone);
    for(let i=-1;i<=1;i++)f.box(s*.611+i*.042,.206,.019,.019,.742,.157,0xa09685,3);
    for(const y of [.06,.902,.938])f.box(s*.611,.158,.236,.163,.04,y,stone,3);
    f.box(s*.49,.165,.064,.043,.787,.072,0x594d3d,5);
  }
  f.box(0,.141,1.47,.154,.133,.961,stone);
  f.box(0,.157,1.514,.183,.037,1.059,0x807c73,3);
  f.box(0,.131,1.621,.246,.06,1.094,stone,3);
  f.box(0,.171,.978,.033,.038,.822,brass,5);
  for(let i=-9;i<=9;i++)f.rod([i*.046,.215,.094],[i*.046,.218,.372],.007,0x49423a);
  for(const y of [.108,.205,.349])f.rod([-.46,.219,y],[.46,.219,y],.016,0x574739);
  for(let i=-2;i<=2;i++)f.rod([i*.155-.043,.191,.118],[i*.155+.107,.181,.237],.043,0x573c2e,1,.036,7);
  const size=Math.min(1.073,h-1.586);
  print(f,0,.004,1.259+size*.5,size,14,trim);
  for(const s of sides){
    const x=s*.611;
    f.lathe(x,.153,[[1.155,.074],[1.18,.065],[1.215,.033],[1.236,.017],[1.382,.021],[1.407,.049],[1.442,.039]],brass,5);
    f.lathe(x,.153,[[1.435,.028],[1.604,.028]],plaster,4);
    f.lathe(x,.153,[[1.604,.003],[1.617,.003]],bronze,5);
  }
}

function wallHangings(m,r,classic,wood){
  const v=r.property.variant,half=r.width/2,h=r.ceiling;
  const monochrome=[12,13,14,15],color=[2,4,6,7,5,10,0,1];
  const prints=classic && (v&2)===0?monochrome:color;
  const pick=i=>prints[((v>>>11)+i)%prints.length];
  for(const [index,wall] of galleryWalls(r).entries()){
    const f=plane(m,wall.a,wall.b,0,wall.side);
    const cy=Math.min(1.68,h-.756);
    if(wall.hearth){
      f.box(0,.003,wall.w-.017,.01,h-1.05,.918,r.finish[5]);
      hearth(f,wood,0xd4c6ae,h);
      for(const s of sides)if(wall.w>3.21){
        const width=wall.w*.362;
        frame(f,s*wall.w*.285,.017,1.044,width-.153,h-1.35,.024,.023,r.finish[3]);
      }
      continue;
    }
    // The prints are staging. Once the floor is the player's own, its walls are for what they hang there.
    if(r.own)continue;
    const count=wall.w>4.73?3:wall.w>2.94?2:1;
    const size=Math.min(wall.entry?.58:.94,(wall.w*.563)/count-.085,h-1.44);
    for(let i=0;i<count;i++)print(f,(i+.5-count*.5)*(size+.069),.001,cy,size,pick(index+i),wood);
  }
  if(r.own)return;
  if(Math.abs(r.entry.a)>half-1){
    const side=Math.sign(r.entry.a),start=r.rooms[0].back,span=r.depth-start-1.35;
    const count=Math.max(1,Math.floor(span/1.77));
    for(let i=0;i<count;i++){
      const f=plane(m,side*half,start+span*(i+.5)/count,-side,0);
      print(f,0,0,1.616,Math.min(.583,span*.67/count),pick(2+i),wood);
    }
  }
  for(const room of r.rooms){
    if(room.kind!=='dining' && room.kind!=='study')continue;
    const f=plane(m,(room.left+room.right)*.5,room.back-.055,0,-1);
    const size=Math.min(.812,h-1.46,(room.right-room.left)/3);
    for(const s of sides)print(f,s*.58*size,.0,1.62,size,s>0?9:11,wood);
  }
}

function wallLight(m,t,classic){
  const f=plane(m,t.a,t.b+.176,0,-1);
  const metal=classic?brass:0x4b5351;
  f.rod([0,0,t.y-.105],[0,.054,t.y-.105],.089,metal,5,.074,12);
  f.rod([0,.037,t.y-.105],[0,.181,t.y-.166],.019,metal,5,.017,10);
  f.lathe(0,.176,[[t.y-.17,.025],[t.y-.117,.043],[t.y-.098,.061]],metal,5);
  f.lathe(0,.176,[[t.y-.105,.095],[t.y+.079,.063]],0xffeac6,7,14);
  f.lathe(0,.176,[[t.y-.111,.098],[t.y-.1,.099]],metal,5,14);
}

function chandelier(m,light,h,classic,loft){
  const {a,b,y,kind}=light;
  if(kind==='floor')return;
  if(kind==='sconce')return wallLight(m,light,classic);
  const metal=classic?brass:0x353c3c;
  const globe=(x,z,up,r)=>{
    const profile=[];
    for(let i=0;i<=6;i++)profile.push([up-r*Math.cos(i*Math.PI/6),Math.max(.007,r*Math.sin(i*Math.PI/6))]);
    m.lathe(x,z,profile,0xffebbc,7,12);
  };
  if(kind!=='pendant'){
    const r=kind==='hall'?.138:.205;
    m.lathe(a,b,[[h-.078,r*.82],[h-.05,r],[h-.023,r*.88],[h-.007,r*.79]],metal,5,16);
    m.lathe(a,b,[[h-.174,r*.36],[y-.03,r*.77],[y-.012,r*.89],[h-.07,r*.88]],0xffebcd,7,16);
    m.lathe(a,b,[[h-.19,r*.23],[h-.166,r*.35]],metal,5,12);
    return;
  }
  if(classic){
    // Turned ceiling medallion, stem and five individual glass globes.
    m.lathe(a,b,[[h-.104,.094],[h-.063,.148],[h-.049,.241],[h-.057,.275],
      [h-.042,.302],[h-.02,.318],[h-.016,.39],[h-.023,.412],[h-.011,.438],[h,.458]],plaster,0,28);
    m.lathe(a,b,[[y-.11,.025],[y-.046,.068],[y+.012,.055],[y+.054,.031],[h-.132,.018],[h-.086,.085]],metal,5,12);
    for(let i=0;i<5;i++){
      const angle=i*Math.PI*.4,x=a+.287*Math.cos(angle),z=b+.287*Math.sin(angle);
      m.rod([a,b,y],[x,z,y-.066],.014,metal);
      m.rod([x,z,y-.066],[x,z,y+.006],.014,metal,5,.042,9);
      globe(x,z,y+.067,.078);
    }
  }else{
    m.rod([a,b,y+.11],[a,b,h],.011,ebony);
    m.lathe(a,b,[[y,.206],[y+.074,.172],[y+.14,.081],[y+.18,.054]],loft?0x304540:0xdbcdb4,5,20,false);
    m.lathe(a,b,[[y-.01,.21],[y+.012,.21]],metal,5,20,false);
    m.lathe(a,b,[[y,.201],[y+.04,.174]],0xffedc7,7,20);
    globe(a,b,y-.009,.066);
  }
}

/**
 * One piece of furniture by itself, as the home would draw it, standing square at the origin of its own frame. The
 * home draws a piece placed off the square this way and then turns it. Nothing when `stock` drew it instead.
 */
export function pieceDetail(r,thing,stock){
  const m=roomModel(local,0);
  furnishHome(m,{...r,things:[thing]},stock);
  const geometry=m.buildGeometry();
  return geometry.attributes.position?.count?geometry:null;
}

export function homeDetail(r,lamps,stock){
  const m=roomModel(local,0);
  const {layout,year}=r.property,half=.5*r.width,h=r.ceiling;
  const classic=['parlor','railroad','garden'].includes(layout)||layout==='gallery' && year<1960;
  const wood=classic?0x613e2c:r.finish[2],trim=classic?r.finish[5]:0xc9c3b8;
  for(const q of r.openings)doorway(m,r,q,classic,wood,trim);
  if(r.stairs){
    const {portal,gap}=r.stairs;
    for(const sign of [-1,1])m.box(portal+sign*(gap+.062)*.5,r.depth-.015,.062,.053,2.17,0,wood,1);
    m.box(portal,r.depth-.015,gap+.128,.058,.083,2.17,wood,1);
  }
  entryDoor(m,r,wood,r.finish[5]);
  for(const side of sides){
    const start=r.returns.find(e=>e.side===side)?.length||0;
    const p=plane(m,side*half,(r.depth+start)*.5,-side,0);
    const span=r.depth-start;
    crown(p,span,h,classic);
    if(classic)wainscot(p,span,.913,trim,wood);
    else p.box(0,.016,span,.044,.13,.016,trim);
  }
  for(const wall of r.walls){
    const across=wall.w>wall.d;
    const width=across?wall.w:wall.d;
    for(const s of sides){
      const f=plane(m,wall.a+(across?0:s*wall.w/2),wall.b+(across?s*wall.d/2:0),across?0:s,across?s:0);
      crown(f,width,h,classic);
      if(classic && (across || Math.sign(r.entry.a-wall.a)===s))wainscot(f,width,.913,trim,wood);
    }
  }
  crown(plane(m,0,r.depth,0,-1),r.width,h,classic);
  windowFittings(m,r,classic);
  wallHangings(m,r,classic,wood);
  for(const lamp of lamps)chandelier(m,lamp,h,classic,layout==='loft');
  homeRug(m,r);
  furnishHome(m,r,stock);
  return m.buildGeometry();
}
