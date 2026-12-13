import {fixtureFrame} from './room-model.js';

const ivory=0xe6ddc8,oak=0x78492c,steel=0xbcbcb3,brass=0xd4aa65,ink=0x1b191a;
const tones=[0x715954,0x283025,0x74512d,0x8e2b21,0x1d2838,0xf0e6c9,0x2a2025,0x8c672c];
const jackets=[0xd7844b,0xeee6cf,0xb34329,0xc79453,0xe59836,0x367870,0x343235,0xbfc4cf];

// Sections in a standing instrument, from the tailblock to the neck joint.
// The bound soundboard is a separate skin over the bent darker sides.
const dreadnought=[
  [.004,.037],[.014,.101],[.036,.142],[.061,.166],[.105,.186],[.157,.185],
  [.202,.159],[.228,.135],[.255,.122],[.278,.125],[.321,.148],[.361,.149],
  [.392,.138],[.418,.112],[.436,.08],[.448,.026]
];

export function instrument(m,t){
  const f=fixtureFrame(m,t),{box,rod,point}=f,base=t.y,seed=t.more.seed;
  const shell=(offset,inset,thickness,c,tile)=>{
    m.skin(dreadnought.map(([h,w])=>{
      const x=w-inset;
      return [point(-x,offset,base+h),point(x,offset,base+h),
        point(x,offset+thickness,base+h),point(-x,offset+thickness,base+h)];
    }),c,tile);
  };
  shell(-.054,0,.093,0x623220,1);
  shell(.038,0,.009,0xe3b979,6);
  shell(.046,.004,.004,t.color,1);
  const detail=(x,y,w,h,c,v=.052)=>box(x,v,w,.005,h,y+base,c,5);
  const circle=(r,v,c)=>rod([0,v,base+.3],[0,v+.002,base+.3],r,c,5,r,22);
  circle(.062,.051,brass);circle(.057,.053,oak);circle(.054,.055,ivory);circle(.052,.057,0x181514);
  box(0,.007,.053,.074,.46,base+.382,0x653929,1);
  box(0,.044,.055,.015,.458,base+.382,ink,1);
  box(0,.019,.074,.039,.13,base+.835,t.color,1);
  box(0,.052,.136,.012,.028,base+.125,0x3b291e,1);
  detail(0,.144,.086,.006,ivory,.059);
  detail(0,.837,.054,.006,ivory);
  for(let i=1;i<=20;i++){
    const y=.835-.691*(1-2**(-i/12));
    detail(0,y,.055,.0014,steel,.053);
    if([3,5,7,9,12,15].includes(i))detail(0,y+.013,.005,.005,ivory,.054);
  }
  for(let j=0;j<6;j++){
    const s=j>2?1:-1,x=(j-2.5)*.00821,y=.865+j%3*.037;
    rod([x,.063,base+.144],[x*.869,.058,base+.839],.00071,steel,5,.00046,3);
    rod([x*.869,.058,base+.839],[s*.032,.047,base+y],.00072,steel,5,.00043,3);
    rod([s*.026,.018,base+y],[s*.054,.018,base+y],.006,steel);
    detail(s*.053,y-.009,.009,.018,steel,.016);
  }
  if(t.more.wall){
    // A short padded yoke hangs on a slotted rail.
    box(0,-.073,.063,.078,.039,base+.811,ink,4);
    for(const s of [-1,1])box(s*.033,.015,.014,.099,.019,base+.82,ink,4);
    if(seed%3===0){
      rod([.03,.034,base+.82],[.08,.066,base+.751],.0014,ivory);
      box(.08,.065,.061,.002,.087,base+.669,ivory);
      detail(.08,.722,.045,.011,0xb4382e,.067);
    }
  }else{
    box(0,-.087,.042,.019,.429,base,ink,5);
    for(const x of [-.105,.105])rod([x,.069,base+.013],[0,-.081,base+.232],.009,ink);
  }
}

export function sleeve(m,f,x,v,h,size,tile,lean=0){
  const project=(u,a,b)=>f.point(x+u*m.right,v+a-lean*b,h+b);
  const half=size/2,ring=y=>[[half,-.01],[-half,-.01],[-half,0],[half,0]].map(([u,z])=>project(u,z,y));
  m.skin([ring(0),ring(size)],jackets[tile],3);
  m.quad(project(half,.001,0),project(-half,.001,0),project(-half,.001,size),project(half,.001,size),0xffffff,0,tile);
}

function bins(m,f,x,h,len,seed,c){
  const {box,depth:d}=f;
  const n=Math.max(1,Math.floor(len/.361)),w=(len-.047)/n;
  box(x,0,len-.007,d,.035,h-.099,c,1);
  box(x,-d/2+.016,len-.012,.03,.293,h-.061,c,1);
  for(let k=0;k<n;k++){
    const u=x+(k+.5-n/2)*w,idx=seed+k;
    box(u-w*.5,0,.022,d,.264,h-.062,c,1);
    const count=6+idx%5;
    for(let j=0;j<count;j++){
      const y=h-.067+(count-j)*.011,tile=(idx*3+j*7)%8;
      const size=Math.min(w-.041,.316);
      sleeve(m,f,u+(j%3-1)*.006,-d*.293+j*d*.603/count,y,size,tile,.085+(j%3)*.039);
    }
    box(u,.016,.144,.023,.061,h+.321,idx%2?0xb44024:0xe2b549);
    box(u,.029,.093,.002,.013,h+.349,ivory);
    if(k===n-1)box(u+w*.5,0,.022,d,.264,h-.062,c,1);
  }
  box(x,d/2-.023,len,.043,.138,h-.062,c,1);
  box(x,d/2-.021,len,.053,.013,h+.071,brass,5);
}

function spines(f,x,v,y,w,h,seed){
  const n=Math.floor(w/.024);
  f.box(x,v-.124,w-.036,.236,h,y,0x282428,3);
  for(let i=0;i<n;i++){
    const k=(i*5+(seed+i*i)%11)%8;
    f.box(x+(i+.5-n/2)*(w-.031)/n,v-.006,.016,.018,h-.003*(i%6),y,tones[k]);
  }
}

export function deck(m,f,x,v,y,seed,turns){
  const c=seed%2?0x433738:0x929390;
  f.rounded(x,v,.455,.357,.068,y,.019,0x212024,4);
  f.rounded(x,v,.459,.355,.045,y+.052,.022,c,5);
  for(const [h,r,k] of [[.097,.158,steel],[.103,.155,ink],[.109,.148,0x343333],[.115,.131,0x202225],[.12,.113,0x2e2e2d],[.123,.052,0xae3533],[.127,.006,steel]]){
    f.lathe(x-.036,v,[[y+h-.002,r],[y+h+.004,r]],k,k===steel?5:11,24);
  }
  for(const [u,z,r] of [[-.195,.146,.016],[.168,-.117,.041],[.141,.033,.011],[.189,.13,.017]])
    f.lathe(x+u,v+z,[[y+.09,r],[y+.119,r],[y+.122,r*.87]],steel,5,10);
  f.rod([x+.168,v-.117,y+.107],[x+.168,v-.117,y+.174],.015,ink);
  f.rod([x+.164,v-.117,y+.174],[x+.116,v+.061,y+.157],.005,steel);
  f.rod([x+.116,v+.061,y+.157],[x+.071,v+.071,y+.141],.005,steel);
  f.box(x+.068,v+.072,.021,.014,.016,y+.125,0xd89941,11);
  f.box(x+.202,v,.006,.149,.006,y+.093,steel,5);
  const start=m.mark();
  f.box(x-.029,v-.026,.061,.009,.002,y+.127,ivory);
  f.box(x-.026,v+.019,.042,.008,.002,y+.127,ink);
  turns.push({period:1.8,pivot:f.point(x-.036,v,0),start,end:m.mark()});
}

export function speakers(f,x,v,y,w,h,d,seed){
  const {box,rod}=f;
  const c=seed%2?0x744226:0x262528;
  const z=v+d*.5;
  box(x,v,w,d,h,y,c,1);
  box(x,z,w-.028,.017,h-.046,y+.023,ink,4);
  for(const [dy,r] of [[.703,h*.107],[.324,Math.min(w*.384,h*.213)]]){
    const h0=y+h*dy;
    const ring=(front,back,r0,r1,color,tile)=>rod([x,z+front,h0],[x,z+back,h0],r0,color,tile,r1,15);
    ring(.013,.023,r,r*.939,seed%4?0x535154:0xae8d57,5);
    ring(.022,.039,r*.905,r*.816,ink,4);
    ring(.038,.046,r*.813,r*.44,seed%4===0?0xe4dfc8:0x434447,3);
    ring(.046,.058,r*.433,r*.235,0x232629,4);
  }
  box(x,z+.011,.056,.009,.019,y+.041,steel,5);
}

export function tuner(f,x,v,y,w,seed){
  const {box,rod}=f,c=seed%2?0x201f20:0xa7a293;
  box(x,v,w,.277,.131,y,ink,4);
  box(x,v+.133,w,.024,.111,y+.009,c,5);
  box(x-.057,v+.148,w*.358,.007,.047,y+.057,0x3c594d,11);
  box(x-.057,v+.154,w*.301,.006,.017,y+.076,0xafdeb7,7);
  for(let k=0;k<6;k++){
    const u=x+(.5*k-1.5)*.053;
    rod([u,v+.137,y+.035],[u,v+.163,y+.035],.0082,steel);
  }
  for(const s of [-1,1])
    rod([x+s*w*.398,v+.143,y+.067],[x+s*w*.398,v+.171,y+.067],s<0?.022:.035,steel,5,.026,10);
}

function amp(f,u,v,y,w,h,d,seed){
  const {box,rod}=f,edge=v+d/2;
  const caseColor=seed%2?0x1d1b19:0x6a4836;
  f.rounded(u,v,w,d,h,y,.043,caseColor,4);
  box(u,edge,w-.072,.014,h-.163,y+.041,0xb8a489,3);
  box(u,edge,w-.056,.025,.083,y+h-.108,brass,5);
  box(u,edge+.009,w*.245,.009,.052,y+h*.531,0x393633);
  box(u,edge+.015,w*.189,.005,.019,y+h*.552,ivory);
  const n=Math.floor(w/.059);
  for(let i=0;i<n;i++){
    const x=u+(i+.5-n/2)*(w-.167)/n;
    rod([x,edge+.01,y+h-.063],[x,edge+.036,y+h-.063],.016,i===0?0xb0391e:ink,4);
    box(x,edge+.036,.004,.003,.013,y+h-.062,ivory);
  }
  box(u,v,.196,.041,.028,y+h,ink,4);
  for(const s of [-1,1])box(u+s*.085,v,.022,.051,.032,y+h,steel,5);
}

export function recordDisplay(m,f,t,finish,turns){
  const {box,width:w,depth:d}=f,h=t.h,{seed,type}=t.more;
  const c=finish.wood;
  if(type==='guitars'){
    box(0,-d*.386,w,.069,h-.084,.038,c,1);
    for(let i=0;i<11;i++)box(0,-d*.282,w,.029,.012,.781+i*.131,ink,5);
    box(0,0,w,d,.094,h-.107,finish.feature,1);
    box(0,.08,w-.068,.027,.013,h-.123,0xffe7ad,7);
    const n=Math.max(1,Math.floor(w/.562));
    for(let i=0;i<n;i++)amp(f,(i+.5-n/2)*w/n,0,.042,w/n-.026,.516+i%2*.171,d-.074,seed+i);
    return;
  }
  if(type==='mixing' && h>1.5 || type==='tape'){
    const count=4;
    box(0,-d*.417,w,.049,h,.011,ink,4);
    for(const s of [-1,1])box(s*(w/2-.023),0,.045,d,h,.015,c,1);
    for(let i=0;i<=count;i++){
      const y=.046+(h-.093)*i/count;
      box(0,0,w-.026,d,.043,y,c,1);
      if(i===count)break;
      if(i===0 || type==='tape' && i===2)spines(f,0,d*.484,y+.044,w-.091,.306,seed+i);
      else if(i===2)for(let j=-1;j<=1;j++)tuner(f,j*(w-.106)*.33,0,y+.043,(w-.152)/3,j+seed);
      else if(type==='tape'){
        const n=Math.floor((w-.083)/.338);
        for(let j=0;j<n;j++)sleeve(m,f,(j+.5-n/2)*.336,.045,y+.045,.315,(j+seed+i*3)%8,.216);
      }else{
        for(let j=0;j<4;j++)speakers(f,(j-1.5)*(w-.121)*.25,0,y+.042,(w-.172)/4,.317,d-.104,seed+i);
      }
    }
    return;
  }
  if(type==='crates'){
    const n=3;
    box(0,0,w-.103,d-.136,.102,.031,ink,4);
    box(0,0,w,d,h-.087,.087,c,1);
    box(0,-d/2+.018,w,.034,.261,h,c,1);
    box(0,d/2-.018,w,.034,.110,h,c,1);
    for(let i=0;i<=n;i++)box((i-1.5)*.343,0,.021,d,.157,h,c,1);
    for(let i=0;i<n;i++){
      const u=(i-1)*.343;
      box(u,d/2,.147,.015,.063,h+.016,ivory);
      box(u,d/2+.01,.089,.008,.012,h+.049,ink);
      for(let j=0;j<5;j++)sleeve(m,f,u,.165-j*.062,h+(j+1)*.013,.312,(seed+i*3+j)%8,.098);
    }
    return;
  }
  const lid=type==='vinyl'?h-.131:h;
  box(0,0,w-.079,d-.075,.079,.011,ink,4);
  box(0,-d/2+.038,w-.013,.057,lid-.093,.089,c,1);
  for(const s of [-1,1])box(s*(w*.5-.022),0,.037,d,lid-.065,.065,c,1);
  box(0,0,w,d,.042,lid-.042,c,1);
  if(type==='amp' || type==='mixing'){
    const wide=w>.92;
    for(const s of [-1,1]){
      if(wide)speakers(f,s*(w/2-.191),0,.082,.301,lid-.146,d-.072,seed);
      const width=Math.min((w-.083)/2,.736);
      if(type==='amp')amp(f,s*width*.53,0,lid,width,.443,.336,seed+s);
      else{
        const n=Math.min(4,Math.floor(w/.452));
        for(let i=0;i<3;i++)tuner(f,s*width*.53,.021,lid+i*.143,width-.037,seed+n);
      }
    }
    for(let i=0;i<3;i++)tuner(f,0,.063,.165+i*.15,Math.min(.478,wide?w-.716:w-.075),seed+i);
  }else if(type==='stand'){
    for(const k of [-1,1])box(k*w*.232,d/2-.038,w*.441,.04,.269,.121,finish.feature,1);
  }else{
    const n=Math.max(1,Math.floor((w-.064)/.47));
    for(let i=0;i<n;i++){
      const a=(i+.5-n/2)*(w-.073)/n;
      if(i>0)box(a-(w-.073)/n*.5,0,.017,d-.014,lid-.118,.09,c,1);
      spines(f,a,d/2-.024,.094,(w-.104)/n,Math.min(.326,lid-.128),seed+i);
    }
    if(type==='vinyl')bins(m,f,0,h,w,seed,c);
    else{
      deck(m,f,0,0,h,seed,turns);
      if(w>1.019)for(const s of [-1,1])speakers(f,s*(w/2-.15),-.026,h,.223,.378,.286,seed);
    }
  }
}
