import {volumes} from './reading-room.js';
import {speakers,tuner} from './music-display.js';
import {tag,glasses} from './trade-cases.js';

const cream=0xe7dabc,black=0x1e2022,silver=0xbac4c8,gold=0xad8b53,walnut=0x5a3225;
const antique=[0xb99d6f,0x283d46,0x822c22,0x3e5740,0xad684a,0xf0e6d0];
const leather=[0x984626,0x7a3920,0x342620,0x563431,0x71352d,0x282427];
const covers=[0x3b485d,0xba6058,0xc79a72,0x263332,0xefe5dd,0x839c83,0x684f79,0x373336];

function lamp(f,x,v,y,seed){
  const {lathe}=f,c=antique[seed%6];
  lathe(x,v,[[y,.096],[y+.014,.096],[y+.026,.086],[y+.051,.052]],gold,5,14);
  lathe(x,v,[[y+.046,.05],[y+.094,.069],[y+.171,.079],[y+.214,.031],[y+.252,.022]],c,11,12);
  lathe(x,v,[[y+.234,.022],[y+.344,.011]],gold,5);
  lathe(x,v,[[y+.291,.143],[y+.299,.153],[y+.491,seed%2?.116:.074],[y+.496,.079]],cream,7,18);
  lathe(x,v,[[y+.287,.154],[y+.299,.153]],c,5,18);
  lathe(x,v,[[y+.491,.016],[y+.506,.023],[y+.524,.01]],gold,5);
}
function clock(f,x,v,y,tone){
  const {box,rod}=f;
  f.rounded(x,v,.312,.165,.028,y,.015,walnut);
  f.rounded(x,v,.274,.146,.212,y+.019,.031,tone,1);
  rod([x,v-.064,y+.193],[x,v+.069,y+.193],.137,tone,1,.137,24);
  for(const [r,z,c] of [[.124,.082,gold],[.118,.087,black],[.109,.091,cream]]){
    rod([x,v+.059,y+.193],[x,v+z,y+.193],r,c,5,r,21);
  }
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6;
    box(x+.093*Math.sin(a),v+.095,.008,.003,.011,y+.188+.093*Math.cos(a),black);
  }
  for(const [dx,dy] of [[.023,.043],[-.063,.041]]){
    rod([x,v+.095,y+.193],[x+dx,v+.095,y+.193+dy],.006,black,5,.002);
  }
}
function porcelain(f,x,v,y,seed){
  const c=antique[seed%6];
  if(seed%2){
    f.lathe(x,v,[[y,.059],[y+.029,.054],[y+.103,.091],[y+.168,.095],[y+.213,.036],[y+.26,.038],[y+.28,.061]],c,11,15);
    for(const [h,r] of [[.046,.068],[.12,.096],[.178,.09],[.271,.061]])f.lathe(x,v,[[y+h,r],[y+h+.01,r]],gold,5,15);
  }else{
    for(let i=0;i<4;i++){
      const up=y+i*.039;
      f.lathe(x,v,[[up,.051],[up+.028,.092],[up+.065,.119],[up+.067,.111],[up+.016,.041]],cream,6,12);
      f.lathe(x,v,[[up+.05,.111],[up+.058,.117]],c,11,12);
    }
  }
}

export function bag(m,f,x,v,y,seed,s=1){
  const c=leather[seed%6];
  const rect=(w,d,h)=>[[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,z])=>f.point(x+u*s,v+z*s,y+h*s));
  m.skin([rect(.134,.052,.006),rect(.164,.073,.027),rect(.166,.081,.072),rect(.139,.049,.215),rect(.137,.042,.23)],c,11);
  f.rounded(x,v+.059*s,.261*s,.057*s,.104*s,y+.113*s,.026*s,c,11);
  for(const a of [-1,1]){
    const face=v+a*.044*s;
    const points=[[-.084,.21],[-.076,.271],[-.049,.299],[0,.306],[.051,.301],[.078,.272],[.083,.211]];
    for(let j=1;j<points.length;j++){
      const at=i=>[x+points[i][0]*s,face,y+points[i][1]*s];
      f.rod(at(j-1),at(j),.009*s,c,11);
    }
    f.box(x+a*.083*s,v+.08*s,.018*s,.024*s,.089*s,y+.161*s,c,11);
    f.box(x+a*.083*s,v+.094*s,.026*s,.008*s,.018*s,y+.218*s,gold,5);
  }
  f.box(x,v+.091*s,.043*s,.008*s,.031*s,y+.115*s,gold,5);
  f.box(x,v+.091*s,.022*s,.011*s,.011*s,y+.122*s,black,5);
}

function vintageRail(m,f,t){
  const {width:w,box,rod,point}=f,h=t.h;
  for(const s of [-1,1]){
    const x=s*(w/2-.051);
    rod([x,0,.072],[x,0,h],.021,gold);
    box(x,0,.072,.517,.057,.063,black,5);
    for(const v of [-.193,.193])rod([x-.017,v,.05],[x+.015,v,.05],.05,black,4);
  }
  rod([-w/2,0,h],[w/2,0,h],.017,gold);
  const n=Math.min(14,Math.floor((w-.162)/.117));
  for(let i=0;i<n;i++){
    const u=(w-.195)*(i+.5-n/2)/n,k=t.more.seed+i;
    const base=.338+.113*(k%5),c=[...antique,...leather][k%12];
    const hook=[u,0,h-.123];
    rod([u,0,h+.012],hook,.007,silver);
    const p=(x,v,y)=>point(u+x+.285*v,v,y);
    const section=(height,w,d,amount=0)=>Array.from({length:16},(_,i)=>{
      const a=i*Math.PI/8;
      return p(w*Math.cos(a)+amount*Math.sin(5*a),d*Math.sin(a),height);
    });
    for(const s of [-1,1]){
      rod(hook,[u+.061*s,.214*s,h-.194],.013,walnut,1);
      const sleeve=(h0,x,length)=>section(h0,.061,.059).map(([a,b,y])=>{
        const [a0,b0]=point(0,0,0),[a1,b1]=point(x+s*length*.285,s*length,0);
        return [a+a1-a0,b+b1-b0,y];
      });
      m.skin([sleeve(Math.max(.722,base)+.043,-.041,.215),sleeve(1.204,-.012,.222),sleeve(h-.236,0,.182)],c,3);
    }
    m.skin([section(base,.051,.201,.017),section(1.133,.053,.183,.008),
      section(h-.238,.073,.218),section(h-.182,.064,.199),section(h-.123,.057,.075)],c,3);
    m.skin([section(h-.152,.062,.074),section(h-.089,.062,.065)],leather[k%6],11,false);
    if(k%4===0)box(u+.062,.201,.029,.006,.087,h-.31,cream);
  }
}

export function curios(m,f,t,finish){
  const {box,width:w,depth:d}=f,{seed,type}=t.more,h=t.h;
  if(type==='rail'){vintageRail(m,f,t);return;}
  const tall=type==='curios'||type==='bags',bags=type==='bags';
  const tone=finish.wood,c=finish.accent;
  box(0,0,w-.143,d-.094,.083,.015,black,4);
  if(tall){
    box(0,-d/2+.022,w,.037,h-.044,.04,tone,1);
    for(const s of [-1,1])box(s*(w/2-.023),0,.042,d,h-.04,.037,tone,1);
    box(0,0,w-.064,d-.023,.34,.084,tone,1);
    const n=Math.max(1,Math.floor((w-.131)/(bags?.405:.361)));
    for(let j=0;j<=4;j++){
      const y=.426+j*(h-.461)/4;
      box(0,0,w-.066,d,.034,y,tone,1);
      box(0,d*.476,w-.116,.018,.013,y+.013,c,5);
      if(j===4)break;
      if(j===0&&!bags){volumes(m,f,seed,y+.034,w-.108,-.034,.319);continue;}
      for(let i=0;i<n;i++){
        const u=(i+.5-n/2)*(w-.124)/n,k=i+seed+j*3;
        if(bags || k%6===0)bag(m,f,u,.028,y+.034,k);
        else if(k%5===0)clock(f,u,.045,y+.034,leather[k%6]);
        else porcelain(f,u,.034,y+.034,k);
      }
    }
  }else{
    box(0,0,w-.044,d-.039,h-.134,.084,tone,1);
    f.rounded(0,0,w,d,.05,h-.049,.031,tone,1);
    for(const s of [-1,1]){
      box(s*w*.233,d*.483,w*.397,.031,h-.252,.162,finish.feature,1);
      box(s*w*.23,d*.536,.123,.029,.019,h-.154,c,5);
    }
    if(type==='lamps'){
      const n=Math.max(1,Math.floor(w/.391));
      for(let i=0;i<n;i++)lamp(f,(i+.5-n/2)*(w-.072)/n,0,h,i+seed*3);
    }else if(type!=='bust'){
      const side=w*.247;
      if(finish.sound || finish.cool){
        tuner(f,0,.009,h,.481,seed);
        if(w>1.022)for(const s of [-1,1])speakers(f,s*(w*.5-.151),0,h,.216,.315,.239,seed);
      }else if(finish.fine)clock(f,0,.025,h,walnut);
      else{
        bag(m,f,-side,.021,h,seed);
        porcelain(f,side,.013,h,seed+1);
      }
    }
  }
}

function mobile(f,x,v,y,color,seed){
  const {box,rod}=f;
  // A contrasting rim, screen, stereo earpiece, app tiles and camera.
  box(x,v,.077,.009,.156,y,color,5);
  box(x,v+.005,.073,.002,.153,y+.002,black,11);
  box(x,v+.007,.069,.002,.146,y+.004,seed%2?0x24587e:0x593572,11);
  for(let k=0;k<4;k++){
    box(x,v+.009,.063,.002,.018,y+.060+.019*k,[0x2b6985,0x36878a,0x529da5,0x96ccc7][k],11);
    for(let j=0;j<2;j++)box(x+.016*(k-1.5),v+.009,.012,.002,.012,y+.012+.018*j,covers[(j*3+k+seed)%8],6);
  }
  box(x,v+.008,.019,.002,.004,y+.143,black);
  for(const a of [-1,1])rod([x-.021,v-.005,y+.125+a*.011],[x-.021,v-.011,y+.125+a*.011],.01,black,11,.009,8);
}
export function demoPhone(f,x,v,y,color,seed){
  const {rod,box}=f;
  f.rounded(x,v,.111,.119,.021,y,.012,silver,5);
  box(x,v-.022,.036,.034,.069,y+.021,black,5);
  mobile(f,x,v,y+.024,color,seed);
  tag(f,x,v+.129,y);
  const cable=[[x,v-.016,y+.089],[x+.022,v-.059,y+.094],[x+.052,v-.096,y+.039],
    [x+.073,v-.123,y+.015],[x+.063,v-.172,y+.006],[x+.013,v-.181,y+.005]];
  for(let i=1;i<cable.length;i++)rod(cable[i-1],cable[i],.0028,cream,4,.0028,5);
  f.lathe(x+.013,v-.181,[[y,.019],[y+.007,.019]],black,4,8);
}

function headphone(f,x,v,y,seed){
  const {rod,box}=f,c=seed%2?0x593d2e:0xd0c2a1;
  f.lathe(x,v,[[y,.081],[y+.009,.081]],black,5,10);
  rod([x,v,y],[x,v,y+.283],.008,silver);
  box(x,v,.067,.058,.017,y+.262,black,4);
  let prev;
  for(let i=0;i<=10;i++){
    const a=i*.1*Math.PI,q=[x+.106*Math.cos(a),v,y+.16+.125*Math.sin(a)];
    if(prev)rod(prev,q,.013,c,11);
    prev=q;
  }
  for(const s of [-1,1]){
    rod([x+.106*s,v,y+.16],[x+.119*s,v,y+.118],.011,silver);
    rod([x+s*.071,v,y+.098],[x+s*.107,v,y+.098],.061,black,11,.061,12);
    rod([x+s*.105,v,y+.098],[x+s*.131,v,y+.098],.062,c,5,.045,12);
  }
}

function accessories(f,t,finish){
  const {width:w,depth:d,box}=f,c=finish.feature,seed=t.more.seed;
  box(0,-d*.371,w,d*.228,t.h-.013,.011,cream,6);
  const n=Math.max(4,Math.floor((w-.098)/.177));
  for(let j=0;j<5;j++){
    const y=.823+j*.25;
    box(0,-.033,w-.101,.036,.024,y+.206,c,5);
    for(let i=0;i<n;i++){
      const k=seed*7+i+j*3,u=(i+.5-n*.5)*(w-.081)/n;
      box(u,0,.116,.031,.206,y,cream,6);
      box(u,.021,.082,.032,.15,y+.015,covers[k%8],11);
      box(u-.023,.038,.026,.003,.029,y+.132,black,4);
      box(u,.02,.084,.016,.013,y+.169,c);
    }
  }
  box(0,0,w,d,.681,.089,finish.wood,1);
  box(0,d*.424,w-.036,.052,.051,.676,finish.accent,5);
  box(0,.038,w,.217,.023,t.h-.026,0xf9f7eb,7);
}

export function electronics(m,f,t,finish){
  const {box,width:w,depth:d}=f,{seed,type}=t.more,h=t.h,edge=finish.accent;
  if(type==='tech'){accessories(f,t,finish);return;}
  if(type==='kiosk'){
    const width=Math.min(.837,w-.125);
    f.rounded(0,0,width,d,h,.012,.029,finish.feature,5);
    box(0,d/2,width*.816,.03,.412,1.182,cream);
    f.print(0,d/2+.019,1.203,width*.729,.364,10);
    box(0,d/2,.361,.074,.171,.874,black,5);
    box(0,d/2+.04,.272,.008,.024,.946,edge,7);
    box(0,d/2,width*.98,.04,.194,1.576,edge,5);
    return;
  }
  const wood=type==='demo'&&finish.cool?0xd0af89:finish.wood;
  f.rounded(0,0,w-.206,d-.163,.067,.02,.034,black,4);
  f.rounded(0,0,w-.156,d-.103,h-.168,.078,.039,finish.feature,5);
  box(0,0,w-.138,d-.099,.014,h-.104,edge,5);
  f.rounded(0,0,w,d,.079,h-.081,.025,wood,1);
  if(type==='demo')return;
  if(type==='screen'){
    tuner(f,0,.031,h,.421,seed);
    for(const s of [-1,1])speakers(f,s*(w/2-.153),0,h,.218,.244,d-.178,seed);
  }else if(type==='phones'){
    headphone(f,0,.017,h,seed);
    const n=w<1.455?1:2;
    for(const s of [-1,1])for(let i=0;i<n;i++)demoPhone(f,(.321+i*.258)*s,.007,h,covers[(seed+i)%8],seed+i);
  }else if(type==='salon'){
    box(.043,0,.367,.245,.031,h,0x473b38,11);
    for(const s of [-1,1]){
      if(finish.fine)tag(f,s*.111,.01,h+.033);
      else glasses(m,f,s*.073,.072,h+.067,seed);
    }
  }
}
