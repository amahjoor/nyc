import {fixtureFrame} from './room-model.js';

const gold=0xd7a761,pearl=0xeae5ce,bronze=0x905a39,nickel=0xbdc2bf,ink=0x1c1d21;
const metal=[gold,nickel,0xd59476,gold,0x939996];
const stone=[0x50889d,0xe0f6ff,0x8c3b38,0x12604a,0xe7debc];

// A thin continuous stroke in the frontal plane, cheaper than stacking
// cylinders at every link. Points can pitch towards the viewer as well.
function wire(m,f,points,r,color,tile=5){
  const rings=points.map(([x,z,h],i)=>{
    const [u,,y]=points[Math.max(0,i-1)],[v,,a]=points[Math.min(points.length-1,i+1)];
    const span=Math.hypot(v-u,a-y)||1,dx=r*(y-a)/span,dy=r*(v-u)/span;
    return [f.point(x,z+r,h),f.point(x+dx,z,h+dy),f.point(x,z-r,h),f.point(x-dx,z,h-dy)];
  });
  m.skin(rings,color,tile,false);
}

function jewel(m,f,u,v,y,seed,scale=1){
  const r=.013*scale,tone=metal[seed%5],arc=[];
  for(let k=0;k<=12;k++){
    const a=k*Math.PI/6;
    arc.push([u+Math.cos(a)*r,v,y+r*(1+Math.sin(a))]);
  }
  wire(m,f,arc,r*.12,tone);
  f.lathe(u,v,[[y+r*1.54,.002],[y+r*2.43,.006],[y+r*2.72,.0037]],stone[seed%5],11,7);
}

function chain(m,f,u,v,y,w,h,seed){
  const span=w*.384,links=[];
  for(let i=-10;i<=10;i++) {
    const t=i*.1,z=Math.abs(t)**1.4;
    links.push([u+span*t,v+.018*z,y+h*z]);
  }
  const c=metal[seed%metal.length];
  wire(m,f,links,.0038,c);
  f.rod([u,v,y-.018],[u,v+.004,y-.018],.016,c,5,.014,8);
  f.rod([u,v+.004,y-.018],[u,v+.013,y-.018],.011,stone[seed%5],11,.006,7);
}

export function bust(m,f,u,v,y,scale,color,seed){
  const profile=[[0,.098,.079,0],[.028,.112,.081,0],[.198,.145,.072,-.014],[.255,.156,.067,-.025],
    [.302,.081,.055,-.028],[.324,.067,.051,-.019],[.349,.067,.055,-.016]];
  m.skin(profile.map(([z,a,b,x])=>Array.from({length:14},(_,i)=>{
    const angle=i*Math.PI/7;
    return f.point(u+Math.cos(angle)*a*scale,v+(x+Math.sin(angle)*b)*scale,y+z*scale);
  })),color,3);
  const links=[];
  for(let j=-10;j<=10;j++){
    const t=j*.1,z=t*t;
    links.push([u+.085*t*scale,v+(.085-.101*z)*scale,y+(.103+.196*z)*scale]);
  }
  const c=metal[seed%5];
  wire(m,f,links,.004*scale,c);
  if(seed%4!==1)wire(m,f,links.map(([x,z,h])=>[x,z-.007,h+.025]),.0018,c);
  f.rod([u,v+.076*scale,y+.088*scale],[u,v+.091*scale,y+.088*scale],.019*scale,c,5,.014*scale,10);
  f.rod([u,v+.091*scale,y+.088*scale],[u,v+.097*scale,y+.088*scale],.014*scale,stone[(seed+2)%5],11,.009*scale,7);
}

export function watch(f,u,v,y,seed){
  const strap=[0x26282e,0x89472e,0xacb4b3,0x4e2d25,0x162f49][seed%5],caseColor=metal[(seed+1)%5];
  f.rounded(u,v,.104,.138,.069,y,.029,0x5b5150,3);
  f.box(u,v,.027,.119,.008,y+.067,strap,seed%5===2?5:11);
  f.box(u,v+.063,.027,.013,.06,y+.009,strap,11);
  const h=y+.069;
  f.lathe(u,v,[[h,.029],[h+.015,.029],[h+.017,.025]],caseColor,5,16);
  f.lathe(u,v,[[h+.017,.023],[h+.018,.023]],[ink,pearl,0x0f3852,0x265e56][seed%4],11,14);
  f.rod([u-.014,v,h+.019],[u,v,h+.019],.0016,caseColor);
  f.rod([u+.011,v-.013,h+.019],[u,v,h+.019],.0013,caseColor);
  f.rod([u+.029,v,h+.006],[u+.033,v,h+.006],.005,caseColor);
}

// Frames are flat-linked rims with a bridge, bent temples and a nose
// rest. Use actual space between lenses for the clear pairs.
export function glasses(m,f,u,v,h,seed,sun=false){
  const color=[0x252022,0x8e4a26,0xc4a97c,0x281f17,0x3f464c,0x864034][seed%6];
  const ellipse=seed%4===1,power=ellipse?1:.614;
  const half=ellipse?.028:.031,high=ellipse?.026:seed%3===2?.018:.022;
  for(const side of [-1,1]){
    const lens=[];
    for(let i=0;i<=10;i++){
      const t=i*Math.PI*.2,dx=Math.cos(t),dy=Math.sin(t),s=x=>Math.sign(x)*Math.pow(Math.abs(x),power);
      lens.push([u+side*(half+.006)+s(dx)*half,v+high*.243*s(dy),h+high*s(dy)]);
    }
    if(sun || seed%6===4){
      const inner=lens.slice(0,-1).map(p=>f.point(...p));
      m.skin([inner,inner.map(([x,z,y])=>[x,z,y+.001])],seed%2?0x333833:0x673b2e,11);
    }
    wire(m,f,lens,seed%6===2?.0016:.0033,color,seed%6===2?5:11);
    f.rod([u+side*(half*2+.004),v,h+.012],[u+side*.059,v-.111,h-.018],.0029,color,11,.0017,4);
  }
  f.box(u,v+.002,.018,.005,.004,h+.007,color,11);
}

export function tag(f,u,v,h,w=.083){
  f.box(u,v,w,.044,.007,h,0xefe9d9);
  f.box(u-.006,v,w*.59,.007,.001,h+.007,0x6a6561);
  f.box(u-.012,v+.01,w*.36,.003,.001,h+.007,0x6a6561);
}

function collection(m,frame,fixture,finish){
  const f=frame,{width:w,depth:d}=f,{items,seed,felt}=fixture.more,h=fixture.h-.314;
  const n=Math.max(2,Math.floor((w-.103)/(items==='phones'?.17:items==='glasses'?.214:.268)));
  const spacing=(w-.095)/n;
  const light=finish.dealer==='pearl' || finish.dealer==='rose';
  const velvet=light?0xf3e3cc:0x282828,stand=light?0x504039:pearl;
  const phones=['#375979','#a56647','#513049','#6d8953','#776545'];
  f.rounded(0,0,w-.073,d-.07,.017,h-.017,.019,felt,3);
  for(let i=0;i<n;i++){
    const u=(i+.5-n*.5)*spacing,k=seed+i;
    if(items==='rings'){
      if(finish.fine && Math.abs(u)<.133)continue;
      for(const s of [-1,1]){
        const v=s*d*.187;
        f.rounded(u,v,.112,.119,.048,h,.019,k%3===0?velvet:stand,3);
        f.box(u,v,.083,.016,.004,h+.043,0x342d2a);
        jewel(m,f,u,v,h+.041,k+s,1.423);
      }
    }else if(items==='watches'){
      watch(f,u,.023,h,k);
      if(spacing>.238)watch(f,u-.036,-.138,h,k+3);
    }else if(items==='chains'){
      bust(m,f,u,-.027,h,.737,i%3?velvet:stand,k);
      if(k%2===0)jewel(m,f,u,.115,h,k+2,1.42);
    }else if(items==='glasses'){
      for(let j=0;j<2;j++){
        const v=.07-.192*j,y=h+.067*j;
        f.box(u,v-.035,.176,.154,.017+j*.067,h,velvet,3);
        glasses(m,f,u,v,y+.044,k+j,finish.dealer==='shade');
      }
    }else for(let j=0;j<2;j++){
      const v=.072-.18*j,y=h+.021*j;
      f.rounded(u,v,.082,.16,.012,y,.011,metal[k%5],5);
      f.rounded(u,v,.076,.153,.004,y+.012,.01,k%4?ink:phones[k%5],11);
      if(j===0)f.box(u,v,.063,.114,.001,y+.016,phones[k%5],11);
      else for(let p=0;p<2;p++)f.lathe(u-.023,v-.058+.023*p,[[y+.015,.012],[y+.021,.012]],0x393940,5,8);
    }
    tag(f,u,d*.35,h);
  }
}

export function displayCase(m,t,finish,crystal,stock=collection){
  const f=fixtureFrame(m,t),gl=fixtureFrame(crystal,t);
  const {width:w,depth:d}=f,{style}=t.more,c=style==='steel'?nickel:finish.accent;
  const foot=t.h-.361,body=style==='stone'?0xe4d4bc:t.color;
  const lines=style==='fluted';
  f.box(0,0,w-.13,d-.116,.109,.022,finish.feature,5);
  f.rounded(0,0,w-.048,d-.052,foot-.088,.099,.035,body,style==='stone'?2:1);
  if(lines){
    const n=Math.floor(w/.052);
    for(let j=0;j<n;j++){
      const u=(j+.5-n/2)*(w-.136)/n;
      f.box(u,d/2-.018,.024,.025,foot-.205,.154,t.color,1);
    }
  }else{
    const n=Math.ceil(w/.716);
    for(let i=0;i<n;i++){
      const x=(i+.5-n/2)*(w-.094)/n;
      f.box(x,d/2-.026,(w-.13)/n,.022,foot-.175,.135,body,style==='stone'?2:1);
      f.box(x,d/2-.011,.183,.011,.019,foot-.092,c,5);
    }
  }
  f.rounded(0,0,w,d,.038,foot,.021,c,5);
  for(const s of [-1,1]){
    for(const a of [-1,1])f.box(s*(w/2-.017),a*(d/2-.017),.021,.021,.332,foot+.021,c,5);
    f.box(0,s*(d/2-.015),w-.014,.026,.014,t.h-.025,c,5);
    f.box(0,s*(d/2-.024),w-.07,.018,.008,t.h-.034,0xfff5da,7);
    f.box(s*(w/2-.015),0,.027,d-.015,.018,t.h-.024,c,5);
    gl.box(s*(w/2-.013),0,.006,d-.052,.315,foot+.03,0xf4f6f8,13);
    gl.box(0,s*(d/2-.013),w-.046,.006,.315,foot+.03,0xe3efee,13);
  }
  gl.box(0,0,w-.009,d-.009,.009,t.h-.009,0xe6eef0,13);
  stock(m,f,t,finish);
}

export function opticalRack(m,f,seed,finish){
  const {width:w,depth:d}=f,slots=Math.max(3,Math.floor((w-.075)/.272));
  f.box(0,-d/2+.037,w,.065,2.147,.038,finish.wood,1);
  f.box(0,-.056,w-.116,.035,1.375,.717,0xf1eada,6);
  f.box(0,0,w,d,.61,.056,finish.feature,1);
  for(const side of [-1,1]){
    f.box(side*(w/2-.026),0,.048,d,2.143,.047,finish.wood,1);
    f.box(side*(w/2-.058),0,.013,d*.68,1.244,.781,0xfff8e5,7);
    f.box(side*w*.23,d*.5,.126,.023,.018,.562,finish.accent,5);
  }
  f.box(0,0,w,d,.056,2.138,finish.wood,1);
  for(let k=0;k<6;k++){
    const h=.734+k*.233;
    f.box(0,.052,w-.083,.197,.018,h,0xd4c7b6,6);
    f.box(0,.091,w-.126,.051,.007,h-.008,0xfff0ce,7);
    for(let i=0;i<slots;i++){
      const a=(i+.5-slots/2)*(w-.121)/slots;
      glasses(m,f,a,.105,h+.053,seed+i*11+k*5,finish.dealer==='shade');
    }
  }
}

export function collectionWall(m,f,t,finish){
  const {width:w,depth:d}=f,metal=finish.accent;
  const watchCase=t.more.type==='watch',n=Math.max(2,Math.floor(w/(watchCase?.289:.41)));
  f.box(0,-d*.41,w,.043,t.h-.021,.02,finish.wood,1);
  f.box(0,-d*.341,w-.136,.027,t.h-.916,.826,finish.felt,3);
  f.box(0,0,w-.009,d,.637,.091,finish.wood,1);
  for(const i of [-1,1]){
    f.box(i*(w/2-.057),0,.097,d,t.h-.026,.02,finish.wood,1);
    f.box(i*(w/2-.073),d*.502,.014,.012,t.h-.19,.107,metal,5);
    f.box(i*w*.23,d*.503,.162,.015,.019,.65,metal,5);
  }
  for(let k=0;k<4;k++){
    const y=.731+k*(t.h-.811)/3;
    f.box(0,0,w-.018,d,.064,y,finish.wood,1);
    f.box(0,d*.387,w-.223,.031,.008,y-.005,0xffecc4,7);
    if(k===3)break;
    for(let j=0;j<n;j++){
      const a=(j+.5-n/2)*(w-.196)/n,seed=t.more.seed+k*4+j,h=y+.064;
      if(watchCase){
        f.rounded(a,0,.176,.172,.074,h,.032,finish.felt,3);
        watch(f,a,.023,h+.074,seed);
      }else if(k===2 && seed%2){
        f.box(a,-.023,.239,.023,.294,h,finish.feature,3);
        chain(m,f,a,-.001,h+.064,.231,.193,seed);
      }else bust(m,f,a,.009,h,.894,seed%2?pearl:finish.feature,seed);
    }
  }
}
