import {stepDepth,stepTop} from './seating.js';
import {fixtureFrame} from './room-model.js';
import {noodleTable,coldCase,sushiPrep} from './noodle-meals.js';
import {hangingLamp} from './room-lamps.js';
import {bottle} from './wine-display.js';

const iron=0x212323,champagne=0xd5b388,ceramic=0xefe9d4,warm=0xffdaa1;
function counter(m,t,room){
  const p=room.finish;
  const f=fixtureFrame(m,{...t,face:t.face.map(v=>-v)}),{width:w,depth:d,box}=f;
  const {accent,seat,top,wood}=p,y=t.h;
  const lips=p.formal?.081:.044;
  box(0,0,w-.131,d-.213,.206,0,iron,4);
  box(0,-.042,w-.075,d-.19,.838,.127,wood,1);
  const n=Math.floor((w-.144)/(p.formal?.307:.112)),pitch=(w-.146)/n;
  const v=d/2-.124;
  for(let i=0;i<n;i++){
    const x=(i+.5-n/2)*pitch;
    const light=p.grill && i%2===1;
    box(x,v,pitch-.012,.066,.734,.163,light?seat:p.tea?0xdcc5a8:wood,1);
    if(p.grill)box(x+pitch*.4,v+.039,.017,.019,.697,.18,accent,5);
  }
  for(const s of [-1,1])box(s*(w*.5-.063),0,.096,d-.091,.825,.148,wood,1);
  box(0,v+.026,w-.093,.078,.024,.172,accent,5);
  box(0,v+.052,w-.203,.021,.029,.876,warm,7);
  box(0,.006,w-.019,d-.04,.066,.899,wood,1);
  f.rounded(0,.013,w+.037,d+lips,.024,.951,.024,accent,5);
  f.rounded(0,.019,w+.043,d+lips+.013,.078,.972,p.formal?.011:.031,top,p.tea||p.grill?2:1);
  if(!p.across){
    f.rod([.06-w/2,v+.131,.194],[w/2-.06,v+.131,.194],.018,p.wood,1,.018,10);
    for(let i=0;i<=3;i++){
      const u=(i/3-.5)*(w-.198);
      f.rod([u,v+.011,.234],[u,v+.144,.196],.013,accent,5);
    }
  }
  // A sushi seat has its own rest and chopsticks facing the chef.
  if(!p.across)for(const {b:z,seatKind} of room.seats){
    if(seatKind!=='stool' || Math.abs(room.register?.b-z)<.454)continue;
    const u=t.b-z;
    if(u>w*.5-.19||u<.19-w*.5)continue;
    box(u,d*.461,.306,.121,.003,y,ceramic,3);
    box(u-.094,d*.463,.019,.053,.012,y+.002,iron,6);
    for(const s of [-1,1])f.rod([u-.126,d*.463+s*.006,y+.016],[u+.114,d*.463+s*.012,y+.006],.0024,wood,1,.0044);
  }
}

function booth(m,t,p){
  const {box,rounded,width:w,depth:d}=fixtureFrame(m,t),h=t.h;
  const c=t.color;
  box(0,0,w-.074,d-.064,.106,.016,iron,4);
  box(0,0,w-.035,d-.029,.302,.086,p.wood,1);
  const z=.062-d*.5;
  box(0,z,w,.111,.783,.298,p.wood,1);
  rounded(0,.045,w-.043,d-.11,.116,h-.116,.042,c,11);
  const n=p.grill?6:3;
  for(let i=0;i<n;i++)rounded((i+.5-n*.5)*(w-.039)/n,z+.077,(w-.046)/n,.087,.549,h-.008,.043,c,p.grill?11:3);
  box(0,z,w+.022,.139,.038,1.044,p.formal?p.accent:p.wood,p.formal?5:1);
}

function vessel(f,u,v,y,id,p){
  if(id%3===0){
    f.lathe(u,v,[[y,.044],[y+.029,.041],[y+.061,.053],[y+.111,.048],[y+.13,.026]],p.tea?0xb6c298:ceramic,6,10);
    f.lathe(u,v,[[y+.13,.034],[y+.134,.04],[y+.139,.025],[y+.151,.011]],p.wood,1,10);
  }else{
    const tint=id%2?ceramic:p.seat;
    f.lathe(u,v,[[y,.039],[y+.012,.04],[y+.098,.063],[y+.11,.063],[y+.11,.057],[y+.075,.051]],tint,6,10);
    f.lathe(u,v,[[y+.089,.064],[y+.097,.064]],champagne,5,10,false);
  }
}

function shelf(m,t,p){
  const f=fixtureFrame(m,t),{box,width:w}=f;
  const y=t.y;
  const n=Math.max(2,Math.floor((w-.061)/.151));
  box(0,-.079,w,.049,t.h,y,p.wood,1);
  for(let j=0;j<3;j++){
    const h=y+.459*j;
    box(0,.006,w,.222,.044,h,p.wood,1);
    box(0,.118,w,.018,.011,h+.017,p.accent,5);
    box(0,.059,w-.043,.066,.013,h-.011,warm,7);
    for(let k=0;k<n;k++){
      const u=(k+.5-n*.5)*(w-.078)/n;
      const id=(j*3+t.more.bay+k)%13;
      if(!j || id%7===4){
        vessel(f,u,.017,h+.046,id,p);
        if(j===0&&k%2&&id%3)f.lathe(u,.014,[[h+.135,.046],[h+.216,.064],[h+.266,.073]],ceramic,6,10);
      }else bottle(m,f,u,.019,h+.046,id,false,1,[2,5,0,3][id%4]);
    }
  }
  for(const s of [-1,1])box(s*(w*.5-.019),0,.038,.225,t.h,y,p.wood,1);
  box(0,.004,w,.257,.066,y+t.h-.041,p.wood,1);
  box(0,.089,w-.068,.052,.014,y+t.h-.053,warm,7);
}

function stool(m,t,p){
  const f=fixtureFrame(m,t),{box,rod}=f;
  for(const s of [-1,1]){
    for(const k of [-1,1]){
      rod([.153*s,.153*k,.007],[.137*s,.133*k,t.h-.065],.023,p.wood,1,.026,6);
      rod([.153*s,.153*k,.007],[.151*s,.151*k,.106],.024,p.accent,5,.024,6);
    }
    box(.144*s,0,.029,.308,.047,.224,p.wood,1);
    const front=s===1;
    box(0,front?stepDepth:-.143,front?.39:.286,front?.069:.039,.041,stepTop(t.h)-.041,p.wood,1);
  }
  f.rounded(0,0,.382,.362,.066,t.h-.113,.05,p.wood,1);
  f.rounded(0,0,.397,.364,.063,t.h-.063,.056,t.color,11);
  if(!p.noodles){
    for(const s of [-1,1])rod([.141*s,-.151,t.h-.067],[.139*s,-.183,t.h+.252],.016,p.wood,1);
    f.rounded(0,-.177,.389,.047,.12,t.h+.154,.021,p.wood,1);
  }
}

export function noodleFixture(m,t,room){
  const f=room.finish;
  if(t.counter==='sushi')counter(m,t,room);
  else if(t.sideboard)return true;
  else if(t.shape==='showcase')coldCase(m,t,f);
  else if(t.shape==='sushiStation')sushiPrep(m,t,f);
  else if(t.shape==='bench')booth(m,t,f);
  else if(t.shape==='table')noodleTable(m,t,f);
  else if(t.shape==='stool')stool(m,t,f);
  else if(t.shape==='sakeShelf')shelf(m,t,f);
  else return false;
  return true;
}

function paper(m,a,b,y,p,style=0){
  const height=style===1?.463:style===2?.29:.369;
  const r=style===1?.132:style===2?.139:.194;
  const shade=style===1&&p.red?0xe95126:style===2?0xffcc83:0xfbe4af;
  const at=(v,x)=>[y+height*v,r*x];
  m.lathe(a,b,[[y+height-.02,.009],[3.035,.009],[3.052,.061],[3.077,.061]],iron,5,8);
  const profile=style===1?[[0,.58],[.039,.74],[.129,.97],[.25,1],[.75,1],[.871,.97],[.961,.74],[1,.58]]:
    [[0,.339],[.063,.617],[.174,.818],[.314,.959],[.5,1],[.69,.959],[.828,.801],[.959,.568],[1,.353]];
  m.lathe(a,b,profile.map(([v,k])=>at(v,k)),shade,7,14);
  for(const [v,k] of profile.slice(1,-1)){
    m.lathe(a,b,[at(v-.007,k+.009),at(v+.007,k+.009)],p.red?0xc4754d:0xd2aa76,3,14,false);
  }
  for(const v of [0,1])m.lathe(a,b,[at(v-.031,.517),at(v+.027,.516)],p.wood,1,12);
  if(style===1){
    for(const v of [.191,.781])m.lathe(a,b,[at(v,1.017),at(v+.03,1.017)],iron,3,14,false);
  }
}

// A lit lattice has actual depth. Over a booth we leave its lower half
// free of rails, with a strong horizontal line above the cushions.
function screen(m,p,side,half,b,w,up,h,i){
  const f=fixtureFrame(m,{a:side*(half-.068),b,face:[-side,0],d:w,w:.144});
  const {box}=f;
  const c=p.formal?0xecbd79:p.tea?0xffdf9d:0xf4c581;
  box(0,-.025,w,.064,h,up,p.wood,1);
  box(0,.012,w-.054,.043,h-.059,up+.03,c,7);
  const n=p.grill?6:4;
  for(let k=0;k<=n;k++){
    const u=w*(k/n-.5);
    box(u,.054,k===0||k===n?.044:.021,.039,h,up,p.wood,1);
  }
  const rows=Math.max(2,Math.round(h/(p.formal?.274:.379)));
  for(let k=0;k<=rows;k++)box(0,.052,w,.036,.022,up+h*k/rows-.011,p.wood,1);
  if(i%2 && p.formal)for(const s of [-1,1]){
    f.rod([-.38*w*s,.076,up+.212],[.38*w*s,.076,up+h-.212],.011,p.wood,1);
  }
}

function wall(m,room,s){
  const {width:w,depth:d,finish:p}=room;
  const edge=room.returns.find(e=>e.side===s)?.length||0;
  const lo=Math.max(.086,edge+.044),hi=d-.104;
  if(hi-lo<.182)return;
  const a=s*(w/2-.027),mid=(lo+hi)*.5;
  for(const [y,h] of [[.011,.153],[.947,.073],[2.914,.151]]){
    m.box(a,mid,.061,hi-lo,h,y,p.wood,1);
  }
  m.box(a,mid,.058,hi-lo,.022,1.027,p.accent,5);
  const art=p.prints.filter(e=>e.side===s);
  if(!art.length)return;
  let i=0;
  for(const print of art){
    const gap=p.formal?.106:.064;
    const z=print.b;
    const length=print.h+2*gap;
    const y=print.up-.037;
    m.box(a,z,.066,length,print.h+.121,y,p.wood,1);
    for(const q of [-1,1])m.box(a-s*.03,z+q*(length*.5-.018),.065,.046,print.h+.143,y-.018,p.accent,5);
    if(p.formal||p.tea||p.korean){
      const start=art[i-1]?.b||lo;
      const end=art[i+1]?.b||hi;
      const pos=(z+start)/2;
      if(i>0 && pos-start-length/2>.321 && end>z)
        screen(m,p,s,w/2,pos,Math.min(.801,z-start-length-.24),1.056,1.663,i);
    }else{
      const at=y+print.h+.359;
      m.rod([a,z,at+.058],[a-s*.219,z,at-.022],.016,p.accent);
      m.rod([a-s*.219,z-.137,at],[a-s*.219,z+.137,at],.048,p.wood,5,.047,9);
      m.box(a-s*.224,z,.061,.227,.022,at-.055,warm,7);
    }
    i++;
  }
}

function beam(m,p){
  const {a,b,depth,span,face}=p.bar;
  const x=p.across?span:depth,z=p.across?depth:span;
  const f=fixtureFrame(m,{a,b,w:x,d:z,face:face.map(c=>-c)});
  const {box,rod,width:w}=f;
  const flutter=p.red||p.noodle==='sushi'||p.noodle==='bunsik';
  // A shallow timber hood over the chef's working surface.
  box(0,-.166,w+.11,.766,.134,2.811,p.wood,1);
  box(0,-.198,w-.283,.533,.026,2.786,p.wood,1);
  for(const z of [-.414,.033])box(0,z,w-.319,.035,.012,2.775,warm,7);
  for(let i=.41;i<w-.21;i+=.826){
    const u=i-w/2;
    f.lathe(u,-.19,[[2.762,.071],[2.788,.082]],p.accent,5,12);
    f.lathe(u,-.19,[[2.758,.056],[2.765,.061]],warm,7,12);
  }
  box(0,.22,w+.144,.046,.023,2.853,p.accent,5);
  for(const s of [-1,1])for(const t of [-1,1])rod([s*(w/2-.16),-.146+t*.23,2.918],[s*(w/2-.16),-.146+t*.23,3.088],.019,iron);
  if(!flutter)return;
  const end=p.across?Math.max(0,w*.5-1.892):w-.113;
  if(end<.226)return;
  rod([-w/2,.091,2.723],[w/2,.091,2.723],.017,iron);
  for(const s of [-1,1]){
    rod([s*(w/2-.094),.091,2.723],[s*(w/2-.094),.091,2.837],.014,iron);
    // Across the room, the centre is occupied by the hanging menu.
    if(s>0&&!p.across)break;
    const n=Math.max(1,Math.round(end/.497)),width=end/n;
    for(let i=0;i<n;i++){
      const u=s*(w/2-.045-(i+.5)*width);
      const shade=p.noodles?0xa12523:p.noodle==='bunsik'?0xda8b42:0x233749;
      const h=.559+.016*Math.sin(i*3.4),pitch=width-.033;
      for(let k=0;k<10;k++){
        const edge=(j,y)=>{
          const q=j*.1;
          return f.point(u+(q-.5)*pitch,.106+.023*Math.sin(q*9+i)+(y?.008:.016*Math.cos(i)),
            2.731-(y?0:h+.025*(Math.cos(q*7+i))));
        };
        m.quad(edge(k,0),edge(k+1,0),edge(k+1,1),edge(k,1),shade,3);
      }
      const r=Math.min(.117,pitch*.31);
      f.rod([u,.132,2.46],[u,.136,2.46],r,ceramic,3,r,20);
      f.rod([u,.137,2.46],[u,.138,2.46],r*.81,shade,3,r*.81,20);
      f.rod([u,.139,2.46],[u,.14,2.46],r*.436,ceramic,3,r*.436,12);
    }
  }
}

// Keep the galvanized hood and filters working above the hot line. Its
// jacket, raised seams and grease channel stop at the edge of the duct.
function hotLine(m,t,p){
  const f=fixtureFrame(m,t),{box,width:w,depth:d}=f;
  const from=t.y,z=d/2,y=from+t.h;
  const copper=p.formal||p.red;
  const metal=p.red?0xb56848:p.formal?p.wood:0x838987;
  const rib=copper?p.accent:0x45484a;
  const vent=Math.min(w*.34,.5);
  box(0,-d*.14,vent,.36,3.082-y-.18,y+.18,0x565a5c,5);
  for(const h of [y+.24,2.959])box(0,-d*.14,vent+.026,.389,.025,h,0xbcb4a7,5);
  box(0,z+.006,w+.004,.021,.404,from+.078,metal,p.formal?1:5);
  box(0,z+.03,w+.027,.047,.033,from+.073,rib,5);
  box(0,z+.03,w+.062,.057,.029,from+.468,rib,5);
  box(0,z-.015,w-.041,.041,.011,from-.003,0xffd79f,7);
  const panels=Math.max(2,Math.round(w/.49));
  for(let i=0;i<=panels;i++){
    const u=(w-.061)*(i/panels-.5);
    box(u,z+.023,.021,.013,.373,from+.098,rib,5);
    for(const h of [.128,.437])f.rod([u,z+.029,from+h],[u,z+.036,from+h],.007,champagne,5,.008);
  }
  // Stack of lacquered soup bowls and sake cups on the shelf under
  // the flue. The pans and chopping boards below remain accessible.
  const shelf=from-.482,back=-d*.5;
  box(0,back+.093,w-.018,.214,.037,shelf,p.wood,1);
  box(0,back+.201,w-.018,.013,.024,shelf+.022,rib,5);
  box(0,back+.151,w-.093,.052,.014,shelf-.012,warm,7);
  const count=Math.max(2,Math.floor(w/.21));
  for(let i=0;i<count;i++){
    const u=(i+.5-count*.5)*(w-.064)/count,turn=(i+p.variant)%4;
    if(turn===2){
      vessel(f,u,back+.098,shelf+.04,i,p);
      continue;
    }
    for(let j=0;j<turn+2;j++){
      const bottom=shelf+.041+.028*j;
      f.lathe(u,back+.11,[[bottom,.042],[bottom+.021,.059],[bottom+.061,.079],[bottom+.067,.084],
        [bottom+.067,.078],[bottom+.046,.068]],turn===1?p.seat:turn===3?0x8d3827:ceramic,6,11);
      f.lathe(u,back+.11,[[bottom+.056,.078],[bottom+.062,.082]],p.accent,5,11,false);
    }
  }
}

export function noodleDetails(m,room){
  const p=room.finish,w=room.width,d=room.depth;
  beam(m,p);
  for(const t of room.things)if(t.shape==='exhaustHood')hotLine(m,t,p);
  for(const s of [-1,1])wall(m,room,s);
  const grates=room.things.filter(t=>t.plateOffset!=null);
  for(const s of [-1,1]){
    const a=s*w*.24;
    m.box(a,d*.5,.108,d,.102,2.979,p.wood,1);
    for(let b=1.5;b<d-.171;b+=3){
      const close=grates.some(t=>Math.hypot(t.a-a,t.b-b)<.613);
      if(close)continue;
      if(p.red)paper(m,a,b,2.363,p,1);
      else if(p.grill)hangingLamp(m,a,b,2.56,'drum',p.seat,p.accent);
      else if(p.tea||p.noodle==='hinoki')paper(m,a,b,2.517,p);
      else hangingLamp(m,a,b,2.466,p.korean?'school':'bell',p.seat,p.accent);
    }
  }
  if(p.formal){
    for(let b=.389;b<d-.076;b+=.499)m.box(0,b,w,.033,.074,3.004,p.wood,1);
    for(let u=.547;u<w-.027;u+=.541)m.box(u-w*.5,d*.5,.049,d,.086,2.998,p.wood,1);
  }else if(p.red){
    for(let b=.72;b<d;b+=1.326)m.box(0,b,w,.136,.108,2.981,iron,1);
  }
  if(!p.across){
    const end=d-2.741;
    for(let z=1.33;z<end;z+=p.formal?2.144:1.522){
      if(p.red)paper(m,0,z,2.328,p,2);
    }
    const corner=w*.5-.708;
    if(room.things.some(t=>t.sideboard)){
      m.box(corner,d-.183,1.141,.341,.928,0,p.wood,1);
      m.box(corner,d-.241,1.172,.402,.052,.927,p.top,1);
      if(p.formal)screen(m,p,-1,w*.5,d-1.255,.683,1.116,1.527,1);
      for(let i=0;i<7;i++){
        const u=corner+.129*(i-3);
        const h=.091+.023*((i+1)%4);
        m.lathe(u,d-.247,[[.979,.036],[1.009,.049],[.981+h,.055],[.988+h,.047]],ceramic,6,10);
        m.lathe(u,d-.247,[[.99+h,.047],[.998+h,.052]],p.seat,6,10);
      }
    }
  }
}
