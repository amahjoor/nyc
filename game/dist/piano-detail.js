import {FIRST_KEY,LAST_KEY,pianoKey,BACK,FRONT} from './piano-layout.js';

const lacquer=0x332f33,rim=0x1b171a,gold=0xc38a42,felt=0x942021;
const sides=[-1,1];

export function pianoBench(f){
  for(const x of sides)for(const z of sides){
    f.rod([x*.255,z*.157,.03],[x*.244,z*.155,.391],.023,rim,1,.037,6);
    f.lathe(x*.255,z*.157,[[.004,.037],[.052,.032]],gold,5,8);
  }
  f.rounded(0,0,.593,.398,.071,.311,.032,lacquer,1);
  f.rounded(0,0,.607,.416,.023,.375,.045,rim,4);
  f.rounded(0,0,.603,.412,.062,.396,.051,0x51282a,12);
  for(let i=-1;i<=1;i++)for(const z of sides)
    f.lathe(i*.179,z*.093,[[.455,.01],[.461,.008]],0x39171b,12,6);
}

export function grandPiano(m,f,turns){
  const {box,rod,point}=f,R=m.right;
  const profile=[[.679,.617],[.678,-.549],[.648,-.706],[.587,-.825],[.472,-.889],
    [.323,-.899],[.216,-.857],[.102,-.761],[-.01,-.596],[-.156,-.393],
    [-.298,-.285],[-.51,-.199],[-.625,-.105],[-.677,.039],[-.679,.617]];
  const shell=(base,h,color,tile,angle=0,scale=1)=>{
    // The front flap is folded back, clear of the tilted music rack.
    const edge=y=>profile.map(([x,z])=>point(x*R*scale,Math.min(z,angle?.319:1)*scale,y+(.679-x)*angle));
    m.skin([edge(base),edge(base+h)],color,tile);
  };
  // Three legs with brass ferrules, castors and a suspended pedal lyre.
  for(const [x,z] of [[.611,.606],[-.611,.606],[.359,-.763]]){
    rod([x*R,z,.073],[x*R,z,.587],.039,lacquer,1,.065,8);
    f.lathe(x*R,z,[[.033,.056],[.059,.059],[.076,.041],[.114,.043]],gold,5,9);
    rod([x*R-.026,z,.034],[x*R+.026,z,.034],.034,rim,4,.034,10);
  }
  for(const x of sides){
    rod([x*.103,.523,.067],[x*.103,.503,.618],.02,lacquer,1,.026);
    rod([x*.103,.515,.137],[x*.23,.23,.615],.009,gold);
  }
  f.rounded(0,.547,.311,.145,.074,.052,.019,lacquer,1);
  for(let i=-1;i<=1;i++){
    rod([i*.065,.571,.074],[i*.074,.728,.059],.013,gold,5,.018);
    f.rounded(i*.074,.741,.047,.084,.017,.048,.019,gold,5);
  }
  shell(.559,.291,lacquer,15);
  shell(.849,.007,0xb77b39,5);
  shell(.856,.076,lacquer,15,0,1.003);
  // Wound strings visible under the partly open lid.
  shell(.932,.005,0x996039,1,0,.962);
  for(let i=0;i<35;i++){
    const x=.604-i*.035;
    const z=x>.15?-.687:x>-.034?-.462:x>-.228?-.253:x>-.432?-.146:.019;
    rod([x*R,.531,.94],[x*R,z,.94],.0026,0xedbd68,5,.0023,4);
  }
  for(const x of [.391,.044,-.326])rod([x*R,.516,.941],[x*R+.114*R,x>.1?-.712:x<0?-.163:-.42,.941],.013,gold);
  const slope=.218;
  rod([-.481*R,.113,.937],[-.569*R,-.031,.952+1.248*slope],.013,rim,1);
  shell(.951,.029,lacquer,15,slope,1.014);
  shell(.98,.006,rim,11,slope,1.013);
  const flap=y=>[[.682,.322],[.682,.026],[-.682,.026],[-.682,.322]].map(([x,z])=>point(x*R,z,y+(.679-x)*slope));
  m.skin([flap(.987),flap(1.005)],lacquer,11);
  for(let j=0;j<3;j++){
    box(.674*R,.296-j*.419,.044,.073,.019,.943,gold,5);
  }

  box(0,.722,1.346,.348,.076,.588,rim,15);
  box(0,.792,1.328,.224,.035,.663,lacquer,15);
  box(0,.641,1.344,.039,.215,.688,lacquer,15);
  box(0,.666,1.273,.018,.016,.769,felt,3);
  box(0,.889,1.301,.012,.005,.641,gold,5);
  for(const s of sides)f.rounded(s*.648,.75,.059,.304,.146,.641,.016,lacquer,15);
  // Every lever has a pivot at the fallboard. The back of a natural
  // key is cut away around the neighbouring raised sharps.
  const marks=[];
  for(let key=FIRST_KEY;key<=LAST_KEY;key++){
    marks.push(m.mark());
    const p=pianoKey(key);
    if(p.black){
      box(R*p.x,(p.front+BACK)/2,p.width,p.front-BACK,.052,p.top-.052,rim,15);
    }else{
      const low=pianoKey(key+1),high=pianoKey(key-1);
      const x0=low?.black?low.x+low.width/2+.0006:p.x-p.width/2;
      const x1=high?.black?high.x-high.width/2-.0006:p.x+p.width/2;
      box(R*p.x,(FRONT+.807)/2,p.width,FRONT-.807,.028,p.top-.028,0xf6ebd9,6);
      box(R*(x0+x1)/2,(.807+BACK)/2,x1-x0,.807-BACK,.028,p.top-.028,0xf6ebd9,6);
    }
  }
  marks.push(m.mark());
  turns.push({marks});

  // Two facing pages rest on a tilted music rack.
  const score=(x,y,h,v,w,color,tile=0)=>{
    const p=(u,z)=>point(u,v-z*.31,.885+z);
    m.quad(p(x-w/2,y),p(x+w/2,y),p(x+w/2,y+h),p(x-w/2,y+h),color,tile);
  };
  box(0,.601,.583,.078,.032,.887,lacquer,1);
  score(0,.019,.323,.607,.568,rim,15);
  for(const s of sides){
    score(s*.112,.026,.279,.622,.219,0xf3e7cc,6);
    for(let k=0;k<5;k++){
      const y=.052+.048*k;
      for(let j=0;j<5;j++)score(s*.112,y+.005*j,.0018,.626,.177,0x827461);
      for(let j=0;j<8;j++){
        const x=.02*(j-3.5)+s*.112,a=y+.0032*((j*j+3*j*k+k*5+s*3+16)%7);
        score(x,a,.005,.629,.009,rim);
        score(x+.004,a,.014,.63,.0017,rim);
      }
    }
  }
}
