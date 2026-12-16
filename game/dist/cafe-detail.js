import {fixtureFrame} from './room-model.js';

// Smaller pieces stay in the room's furniture draw even in the window.
// The workspace at the near edge of each counter is reserved for hands.
const steel=0xa9afac, brass=0xb3884a, cream=0xffefd4, coal=0x222828, walnut=0x6d412e;
const {PI,sin,cos}=Math;

function tin(m,x,z,y,r,h,body,band){
  m.lathe(x,z,[[y,r*.926],[y+.008,r],[y+h-.018,r],[y+h-.012,r*.934]],body,5,12);
  m.lathe(x,z,[[y+h*.32,r+.0009],[y+h*.607,r+.0009]],band,0,12,false);
  m.lathe(x,z,[[y+h-.018,r+.001],[y+h-.005,r+.001],[y+h,r*.92]],brass,5);
}

function pitcher(m,x,z,y,volume=.12){
  const h=volume;
  m.lathe(x,z,[[y,.043],[y+.008,.047],[y+.72*h,.042],[y+h,.038],[y+h,.035],[y+h-.027,.035]],steel,5);
  for(const u of [.23,.83])m.rod([x,z+.044,y+h*u],[x,z+.072,y+h*u],.004,steel);
  m.rod([x,z+.072,y+h*.23],[x,z+.072,y+h*.83],.004,steel);
}

function kettle(m,x,z,y,glaze){
  m.lathe(x,z,[[y,.059],[y+.034,.091],[y+.077,.098],[y+.131,.069],[y+.14,.058]],glaze,6,14);
  m.lathe(x,z,[[y+.141,.061],[y+.151,.044],[y+.159,.011],[y+.178,.017]],brass,5);
  for(let i=0;i<9;i++){
    const at=t=>[x+.016*sin(t),z-.081*cos(t),y+.106+.141*sin(t)];
    m.rod(at(i*PI/9),at((i+1)*PI/9),.009,i>1&&i<7?walnut:coal,1);
  }
  m.rod([x,z+.068,y+.062],[x,z+.128,y+.114],.031,glaze,6,.021);
  m.rod([x,z+.128,y+.114],[x,z+.15,y+.155],.021,glaze,6,.015);
}

// Stackable diner china. The narrow unglazed foot seats inside the rim
// underneath, and the matching handles all point out of the stack.
function coffeeStack(m,a,b,y,side,glaze,count){
  for(let i=0;i<count;i++){
    const up=y+.078*i;
    m.lathe(a,b,[[up,.032],[up+.007,.032],[up+.014,.043],[up+.082,.047],
      [up+.085,.045],[up+.085,.041],[up+.058,.039]],glaze,6,10);
    m.lathe(a,b,[[up+.065,.0466],[up+.071,.047]],glaze===cream?0x174261:cream,6,10,false);
    const at=(z,h)=>[a,b+side*z,up+h];
    const loop=[at(.041,.066),at(.073,.066),at(.081,.055),at(.079,.035),at(.067,.023),at(.041,.023)];
    for(let j=1;j<loop.length;j++)m.rod(loop[j-1],loop[j],.006,glaze,6,.006,5);
  }
}

// A fluted ceramic dripper stands in its own receiving pot. A narrow
// timber collar sits at the place where fingers reach around the pot.
function dripper(m,a,b,y,glaze){
  const rings=(profile,tint,tile)=>m.lathe(a,b,profile.map(([up,r])=>[y+up,r]),tint,tile,12);
  rings([[0,.052],[.007,.064],[.036,.064],[.109,.037],[.139,.042]],steel,5);
  rings([[.085,.047],[.093,.046],[.111,.043],[.118,.043]],walnut,1);
  rings([[.139,.067],[.147,.067],[.149,.031],[.157,.031],[.247,.085],[.252,.085],[.252,.079],[.194,.047]],glaze,6);
  for(let i=0;i<12;i++){
    const u=i*PI/6;
    m.rod([a+.031*cos(u),b+.031*sin(u),y+.156],
      [a+.082*cos(u),b+.082*sin(u),y+.244],.003,glaze,6,.002,4);
  }
  const eye=[[.041,.175],[.093,.175],[.107,.189],[.106,.221],[.094,.232],[.071,.232]];
  for(let j=1;j<eye.length;j++){
    const at=([z,h])=>[a,b-z,y+h];
    m.rod(at(eye[j-1]),at(eye[j]),.006,glaze,6);
  }
}

// Faceted moka pot, with a narrow waist, steam valve and timber grip.
function mokaPot(m,a,b,y){
  const ring=(h,r,lip=0)=>Array.from({length:8},(_,i)=>{
    const angle=i*PI/4;
    return [a+r*sin(angle),b+r*cos(angle)+(i===0?lip:0),y+h];
  });
  m.skin([ring(0,.064),ring(.016,.071),ring(.095,.048)],steel,5);
  m.lathe(a,b,[[y+.095,.048],[y+.11,.048]],coal,5,10);
  m.skin([ring(.11,.049),ring(.193,.073,.019),ring(.206,.073,.032)],0xd2d3c7,5);
  m.skin([ring(.206,.075,.03),ring(.228,.018)],steel,5);
  m.lathe(a,b,[[y+.228,.012],[y+.241,.018]],coal,5,8);
  m.rod([a+.05,b,y+.069],[a+.062,b,y+.069],.008,brass);
  m.rod([a,b-.064,y+.185],[a,b-.106,y+.197],.014,coal);
  m.rod([a,b-.106,y+.197],[a,b-.122,y+.171],.014,walnut,1);
  m.rod([a,b-.122,y+.171],[a,b-.112,y+.08],.014,walnut,1,.012);
}

// Turned pieces keep their round profile on skewed lots. The paper
// labels follow the wall frame so they line up with the printed fronts.
export function brewWare(m,item,y,feature){
  const {a,b,kind,dark,w,h,side,count}=item;
  m.rigid(b,()=>{
    switch(kind){
      case 'kettle':kettle(m,a,b-.024,y,dark?feature:cream);break;
      case 'moka':mokaPot(m,a,b+.016,y);break;
      case 'dripper':dripper(m,a,b+.011,y,dark?0x397d77:cream);break;
      case 'cups':coffeeStack(m,a,b-side*.02,y,side,side>0?feature:cream,count);break;
      case 'pitcher':pitcher(m,a,b-.014,y,h);break;
      case 'tin':tin(m,a,b,y,w*.5-.001,h,dark?feature:cream,dark?cream:feature);break;
    }
  });
}

function whiskBar(m,t,f){
  const {point,box,width:w}=fixtureFrame(m,t),y=t.y;
  const [a,b]=point(-.203*w,-.09,0);
  box(0,-.094,w-.03,.273,.027,y,walnut,1);
  kettle(m,a,b,y+.027,0x36392f);
  const [x,z]=point(.209*w,-.108,0);
  const up=y+.027;
  m.lathe(x,z,[[up,.058],[up+.016,.064],[up+.056,.046],[up+.067,.033]],f.feature,6);
  // A bamboo chasen resting on a ceramic holder.
  for(let i=0;i<20;i++){
    const angle=PI*i*.1,c=cos(angle),s=sin(angle);
    m.rod([x+c*.046,z+s*.046,up+.03],[x+c*.013,z+s*.013,up+.094],.00161,0xffd284,1,.002,4);
  }
  m.lathe(x,z,[[up+.093,.017],[up+.155,.019]],0xe9ba65,1);
  m.lathe(x,z,[[up+.092,.018],[up+.1,.019]],coal,4);
  if(w>.63){
    const [a,b]=point(.351*w,-.108,0);
    tin(m,a,b,up,.049,.109,0x73853c,0xffd9a7);
  }
}

// The press is open on the operator side. At the sealing step the moving
// die comes down over the drink in this socket (see workPoint).
function sealer(m,t,f){
  const {point,rod,box,width:w}=fixtureFrame(m,t),y=t.y;
  const [x,z]=point(0,.128,y);
  box(0,0,.319,.47,.051,y,coal,4);
  box(0,-.138,.319,.188,.379,y+.051,f.feature,5);
  box(0,-.02,.337,.432,.138,y+.302,cream,6);
  box(0,.034,.29,.275,.019,y+.293,steel,5);
  for(const s of [-1,1]){
    box(.144*s,.071,.022,.123,.266,y+.046,steel,5);
    box(.148*s,-.021,.024,.452,.009,y+.354,brass,5);
    // Film spindle, core and end flanges.
    const v=.101*s-.026;
    const axis=u=>[u,v,y+.522];
    rod(axis(-.111),axis(.111),.086,s>0?f.feature:cream,6,.086,18);
    rod(axis(-.134),axis(.134),.02,coal,4);
    for(const d of [-1,1]){
      rod(axis(.107*d),axis(.114*d),.089,steel,5,.089,18);
      box(.125*d,v,.013,.028,.091,y+.44,brass,5);
    }
  }
  box(0,.202,.268,.012,.094,y+.329,coal,4);
  for(let i=-2;i<=2;i++)box(.032*i,.213,.02,.014,.01,y+.386,i>1?0xf98c53:0x72fdce,7);
  for(let i=-5;i<=5;i++)box(.019*i,-.237,.008,.017,.109,y+.114,coal,4);
  box(0,-.245,.192,.014,.04,y+.38,f.feature,3);
  m.lathe(x,z,[[y+.239,.027],[y+.299,.025]],steel,5);
  m.lathe(x,z,[[y+.049,.074],[y+.058,.064],[y+.061,.047],[y+.057,.04]],steel,5);
  if(w>.61){
    for(const s of [-1,1]){
      const [a,b]=point(s*w*.367,-.128,0);
      tin(m,a,b,y,.064,.158,s>0?0xc18250:0xe2b365,f.feature);
      const [u,v]=point(s*w*.367,.018,0);
      pitcher(m,u,v,y,.179);
    }
  }
}

function coldBottle(m,x,z,y,i,s=1){
  const palette=[0xe57523,0xe9b123,0x75912f,0x87233f,0x5f993c];
  const p=[[0,.039],[.02,.043],[.134,.043],[.151,.032],[.159,.021],[.178,.021]];
  m.lathe(x,z,p.map(([h,r])=>[y+h*s,r*s]),palette[i%5],10,10);
  m.lathe(x,z,[[y+.041*s,.044*s],[y+.114*s,.044*s]],cream,0,10,false);
  m.lathe(x,z,[[y+.078*s,.0445*s],[y+.094*s,.0445*s]],palette[(i+3)%5],0,10,false);
  m.lathe(x,z,[[y+.167*s,.023*s],[y+.19*s,.023*s]],i%2?coal:cream,4,10);
}

function pearls(m,x,z,y,index){
  const skin=[0xc87b39,0xcb9277,0xb47f9e,0xe2b688][index%4];
  m.lathe(x,z,[[y,.04],[y+.07,.046],[y+.153,.051]],skin,10);
  for(let i=0;i<10;i++){
    const theta=i*2.399,h=.01+i%3*.012;
    m.rod([x+.042*sin(theta),z+.042*cos(theta),y+h],
      [x+.043*sin(theta),z+.043*cos(theta),y+h+.007],.007,0x281419,10,.006,6);
  }
  m.lathe(x,z,[[y+.149,.052],[y+.154,.054],[y+.159,.052]],cream,4);
  m.rod([x,z,y+.155],[x+.015,z+.01,y+.238],.006,index%2?coal:0xe0565c,4);
}

function cased(m,t,f){
  const {width:w,depth:d,box,point}=fixtureFrame(m,t),{y,h}=t;
  const press=f.cafe==='press';
  box(0,0,w,d,.052,y,coal,5);
  box(0,0,w-.01,d-.01,.018,y+.05,cream,6);
  box(0,0,w,d,.026,y+h-.026,brass,5);
  box(0,d/2-.067,w-.032,.028,.008,y+h-.033,cream,7);
  for(const i of [-1,1])for(const j of [-1,1])
    box(i*(w/2-.01),j*(d/2-.014),.018,.025,h,y,brass,5);
  const count=Math.floor((w-.029)/.123);
  for(let i=0;i<count;i++){
    const u=w*((i+.5)/count-.5);
    // The upper step makes the products readable from the entrance.
    box(u,-.132,w/count-.009,.216,.072,y+.068,walnut,1);
    for(let j=0;j<2;j++){
      const [x,z,up]=point(u,j?-.116:.111,y+.068+j*.072);
      if(press)coldBottle(m,x,z,up,i+j,1.174);
      else pearls(m,x,z,up,i+j);
    }
    if(i%2===0){
      box(u,.231,.07,.012,.033,y+.071,coal,4);
      box(u,.238,.039,.002,.009,y+.082,cream);
    }
  }
}

function fruitBox(m,x,z,y,i){
  const c=[0xf6932c,0x7cab3c,0xf9ce37,0xc93329][i%4];
  m.box(x,z,.345,.242,.012,y,walnut,1);
  for(const s of [-1,1]){
    for(let j=0;j<2;j++)m.box(x,z+s*.119,.345,.011,.034,y+.013+j*.042,0xbf7b41,1);
    m.box(x+s*.166,z,.013,.221,.104,y,0xa97139,1);
  }
  for(let n=0;n<9;n++){
    const a=x+(n%3-1)*.095,b=z+(n<6?n<3?-.05:.05:0),h=y+(n<6?.061:.133);
    const r=.048+.005*cos(17*n+i*.6);
    m.lathe(a,b,[[h-r,.02],[h-r*.57,r*.86],[h,r],[h+r*.66,r*.78],[h+r,.012]],c,8,8);
    if(n>=5)m.rod([a,b,h+r*.96],[a+.023,b+.021,h+r+.014],.011,0x496920,3,.003,4);
  }
}

function stock(m,t,f){
  const vertical=t.face?.[0],w=vertical?t.d:t.w;
  const pitch=f.cafe==='press'?.432:f.cafe==='pearl'?.283:.352;
  const n=Math.max(1,Math.floor(w/pitch));
  for(let i=0;i<n;i++){
    const u=w*((i+.5)/n-.5);
    const x=t.a+(vertical?0:u),z=t.b+(vertical?u:0),y=t.y;
    const j=i+f.variant+(y>1.4?2:0);
    if(f.cafe==='press'){
      if(!vertical)fruitBox(m,x,z,y,j);
      else for(let k=0;k<2;k++)coldBottle(m,x,z+.125*(k-.5),y,j+k);
    }else if(f.cafe==='matcha'){
      if(j%3===0)kettle(m,x,z,y,j%2?0x392f27:cream);
      else tin(m,x,z,y,.072,.148,f.feature,j%2?cream:0xabc36a);
    }else if(f.cafe==='pearl'){
      const bc=[0x956344,0xe29c68,0xb76587,0x682d24,0xf2b543][j%5];
      tin(m,x,z,y,.088,.24,bc,cream);
      if(!vertical)m.box(x,z-.089,.063,.003,.027,y+.084,f.feature,3);
    }else if(f.cafe==='morning'){
      tin(m,x,z,y,.086,.186,j%2?f.feature:0xb33b24,f.accent);
    }else if(j%3===0)pitcher(m,x,z,y,.136);
    else {
      for(let i=0;i<3;i++){
        const h=y+i*.047;
        m.lathe(x,z,[[h,.026],[h+.004,.023],[h+.014,.042],[h+.066,.051],[h+.071,.049],[h+.055,.046]],cream,6);
        m.rod([x,z+.036,h+.012],[x,z+.068,h+.034],.006,cream,6);
        m.rod([x,z+.068,h+.034],[x,z+.048,h+.055],.006,cream,6);
      }
    }
  }
}

function serveBar(m,t,f){
  const {a,b,w,d,h}=t,front=a+w*.5;
  m.box(a,b,w-.086,d-.08,.116,.002,coal,4);
  m.box(a,b,w,d,h-.158,.11,f.feature,f.cafe==='matcha'?1:6);
  m.box(a,b,w+.006,d,.059,h-.059,brass,5);
  m.box(front+.006,b,.012,d,.011,h-.043,cream,7);
  if(f.cafe==='espresso' || f.cafe==='morning'){
    for(const up of [.155,.188,.842,.881])m.box(front+.009,b,.016,d,.015,up,f.accent,5);
    const n=Math.ceil(d/.681);
    for(let i=0;i<n;i++){
      const z=b+d*((i+.5)/n-.5);
      m.box(front+.006,z,.009,d/n-.027,.603,.232,walnut,1);
      m.box(front+.011,z,.016,d/n-.067,.558,.255,f.accent,5);
      m.box(front+.023,z,.011,d/n-.092,.54,.263,f.feature,6);
    }
    for(const side of [-1,1])m.box(a,b+side*(d/2+.008),.569,.019,.681,.16,f.feature,1);
    m.rod([front+.099,b-d/2+.085,.16],[front+.099,b+d/2-.085,.16],.021,brass);
    for(let z=b-d/2+.11;z<b+d/2-.06;z+=.866)
      m.rod([front,z,.16],[front+.099,z,.16],.018,brass);
  }else {
    const pitch=f.cafe==='matcha'?.066:.098;
    for(let z=b-d/2+.057;z<b+d/2-.036;z+=pitch){
      if(f.cafe==='matcha')m.box(front+.017,z,.029,.05,.816,.12,f.worktop,1);
      else m.lathe(front-.013,z,[[.122,.047],[.921,.047]],f.feature,6,8);
    }
    m.box(front,b,.077,d,.04,.917,brass,5);
  }
}

function counterSeat(m,t,f){
  // A curved booth back, padded cushion, piping and sewn vertical panels.
  const {box,width:w,depth:d}=fixtureFrame(m,t),{a,b,h,face}=t;
  const upholstery=f.cafe==='morning'?12:3;
  box(0,0,w-.103,d-.061,h-.114,.001,coal,1);
  box(0,0,w-.023,d-.031,.056,h-.154,walnut,1);
  m.rounded(a,b,w,d,.115,h-.115,.064,t.color,upholstery);
  const back=b-face[1]*(d*.5-.052);
  m.rounded(a,back,w,.123,.648,h-.08,.048,t.color,upholstery);
  const n=Math.round(w/.174);
  for(let i=0;i<n;i++)m.rounded(a+w*((i+.5)/n-.5),back+.027*face[1],w/n-.006,.133,.542,
    h+.013,.044,t.color,upholstery);
  box(0,.031-d*.5,w+.017,.101,.037,h+.566,walnut,1);
}

function cafeTable(m,t,f){
  const {a,b,w,d,h,color}=t;
  const marble=f.cafe==='espresso'||f.cafe==='morning';
  const edge=marble?brass:f.cafe==='matcha'?walnut:f.feature;
  m.lathe(a,b,[[.003,.203],[.024,.206],[.046,.134],[.063,.052],[h-.123,.042],[h-.061,.153]],coal,5,12);
  m.lathe(a,b,[[.052,.092],[.097,.052]],edge,5);
  if((f.cafe==='pearl'||f.cafe==='espresso') && w<1.05){
    const r=Math.min(w,d)*.524;
    m.lathe(a,b,[[h-.064,r-.016],[h-.042,r+.005],[h-.012,r]],edge,5,24);
    m.lathe(a,b,[[h-.042,r-.003],[h-.021,r+.002],[h,r-.014]],color,2,24);
  }else {
    m.rounded(a,b,w,d,.061,h-.061,.049,edge,marble?5:1);
    m.rounded(a,b,w+.012,d+.014,.034,h-.034,.054,color,marble?2:1);
  }
  const side=Math.sign(a),x=a+side*(w>1?.449:.251);
  if(f.cafe==='matcha'){
    tin(m,x,b,h,.053,.094,f.feature,cream);
  }else if(f.cafe==='morning'){
    // Short diner sugar pourer and an enamel napkin dispenser.
    m.lathe(x,b+.097,[[h,.048],[h+.111,.041],[h+.128,.041]],cream,10);
    m.lathe(x,b+.097,[[h+.128,.045],[h+.142,.04],[h+.145,.01],[h+.169,.008]],steel,5);
    m.rounded(x,b-.054,.112,.12,.134,h,.016,steel,5);
    for(let i=0;i<4;i++)m.box(x-.055*side,b-.054,.006,.077,.008,h+.034+i*.023,cream);
  }
}

function lamp(m,a,b,f){
  const tea=f.cafe==='matcha',deco=f.cafe==='espresso'||f.cafe==='morning';
  m.lathe(a,b,[[2.67,.007],[3.051,.007],[3.053,.042],[3.069,.042]],coal,5,8);
  if(tea){
    m.lathe(a,b,[[2.463,.103],[2.496,.163],[2.556,.194],[2.721,.194],[2.782,.17],[2.82,.088]],0xffdd9f,7,14);
    for(let i=0;i<7;i++){
      const h=2.536+i*.036,r=.197-.026*Math.max(0,Math.abs(i-3)-2)*.42;
      m.lathe(a,b,[[h,r],[h+.0035,r]],walnut,1,14,false);
    }
    m.lathe(a,b,[[2.451,.108],[2.474,.112]],walnut,1);
  }else if(deco){
    m.lathe(a,b,[[2.538,.05],[2.567,.133],[2.594,.139],[2.649,.127],[2.721,.058]],cream,7,16);
    m.lathe(a,b,[[2.611,.14],[2.638,.147],[2.714,.089],[2.72,.056],[2.76,.036]],f.feature,6,16);
    m.lathe(a,b,[[2.608,.145],[2.621,.145]],brass,5,16);
  }else{
    m.lathe(a,b,[[2.511,.043],[2.534,.099],[2.593,.136],[2.67,.138],[2.74,.087],[2.752,.032]],0xffedc0,7,14);
    m.lathe(a,b,[[2.71,.071],[2.748,.063],[2.77,.024]],brass,5);
  }
}

export function fitCafe(m,room){
  const {finish:f,width,depth}=room,half=width*.5;
  const bar=room.things.find(t=>t.counter==='coffee');
  for(const s of [-1,1]){
    const start=Math.max(.084,room.returns?.find(ret=>ret.side===s)?.length||0);
    const span=depth-start-.045;
    if(span<.021)continue;
    const mid=start+span/2;
    m.box(s*(half-.034),mid,.063,span,.123,.004,f.feature,1);
    m.box(s*(half-.053),mid,.104,span,.164,2.91,f.feature,1);
    m.box(s*(half-.053),mid,.092,span,.012,2.884,cream,7);
    const high=f.cafe==='matcha'?.816:1.149;
    m.box(s*(half-.048),mid,.097,span,.026,high,f.accent,5);
    for(let b=1.5;b<depth-.517;b+=3)lamp(m,s*width*.24,b,f);
    if(s>0 || !bar)continue;
    const end=Math.min(depth-.44,bar.b+.5*bar.d);
    const from=Math.max(start+.081,bar.b-.5*bar.d+.095);
    const bays=Math.floor((end-from)/1.31);
    for(let i=0;i<bays;i++){
      const pitch=(end-from)/bays,span=Math.min(1.873,pitch-.194);
      const b=from+(i+.5)*pitch;
      for(const h of [1.764,2.215]){
        const x=-half+.137;
        m.box(x,b,.269,span,.043,h,f.cafe==='matcha'?f.worktop:walnut,1);
        m.box(x+.094,b,.014,span-.108,.014,h-.014,cream,7);
        for(const sign of [-1,1]){
          const z=b+sign*span*.377;
          m.rod([x-.083,z,h-.163],[x+.101,z,h],.012,brass);
        }
        stock(m,{a:x,b,w:.188,d:span-.061,face:[1,0],y:h+.043},f);
      }
    }
  }
  // Frame the open aperture, including the sill under the window.
  const bay=half-.671;
  for(const s of [-1,1]){
    m.box(s*(half-bay*.5),.071,bay,.061,.474,2.482,f.feature,1);
    m.box(s*.662,.07,.049,.063,2.416,.021,f.accent,5);
  }
}


// Irregular branching and paired, folded leaves. The plant grows inside a
// solid low trough, leaving the walking clearance around its roots intact.
function branches(m,a,b,y,h,seed){
  let state=seed;
  const random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
  const radial=({x,z,u},angle,len,rise)=>({x:x+len*cos(angle),z:z+len*sin(angle),u:u+rise});
  const p=t=>[t.x,t.z,t.u];
  function leaf(base,angle,reach,rise,tint){
    const vein=radial(base,angle,reach*.504,rise*.64+.012);
    const edge=radial(base,angle,reach,rise);
    const w=reach*.26;
    const l=p(radial(vein,angle+PI/2,w,-.013)),r=p(radial(vein,angle-PI/2,w,-.012));
    m.quad(p(base),l,p(edge),p(vein),tint,3);
    m.quad(p(base),p(vein),p(edge),r,tint,3);
  }
  const swatches=[0x658042,0x3d612b,0x52652d,0x819337,0x9d9f42,0x5f702e];
  let foot={x:a,z:b,u:y},angle=random()*PI;
  for(let i=0;i<7;i++){
    angle+=.4+random()*2.62;
    const rise=i===0?h*.339:h*.108;
    const joint=radial(foot,angle,h*(.026+random()*.021),rise);
    m.rod(p(foot),p(joint),.024-i*.0029,0x7d5437,1,.021-i*.0029,6);
    for(let j=0;j<3;j++){
      const alpha=angle+j*2*PI/3-i*.301;
      const arm=radial(joint,alpha,h*(.103+.069*random()),h*(.085+.036*random()));
      m.rod(p(joint),p(arm),.008,0x553d26,1,.004,5);
      for(let k=0;k<3;k++){
        const beta=alpha+(k-1)*.893;
        const sprig=radial(arm,beta,h*(.039+random()*.078),h*(.016+.052*random()));
        m.rod(p(arm),p(sprig),.0036,0x66712c,1,.0019,4);
        for(let q=0;q<6;q++){
          const light=Math.floor(1.1*i/6+random()*4.33);
          leaf(sprig,beta+q*1.053,h*(.046+.075*random()),h*(.035-random()*.111),swatches[light]);
        }
      }
    }
    foot=joint;
  }
}

function garden(m,t,f,pot){
  const {a,b,w,d,h}=t,large=t.shape==='teaGarden';
  m.rounded(a,b,w-.083,d-.074,h-.098,.012,.043,walnut,1);
  m.rounded(a,b,w,d,.111,h-.111,.058,f.worktop,2);
  for(const s of [-1,1]){
    if(large){
      for(let z=b-d/2+.089;z<b+d/2-.034;z+=.081)
        m.box(a+s*(w/2-.026),z,.037,.056,h-.192,.108,f.worktop,1);
    }else{
      m.box(a,b+s*(d/2-.018),w-.134,.034,h-.224,.106,f.feature,1);
    }
  }
  m.rounded(a,b,w-.116,d-.099,.035,h-.03,.067,0x352317,4);
  if(large){
    branches(m,a,b,h,1.475,f.seed);
    for(let i=0;i<37;i++){
      const x=a+.312*sin(2.33*i),z=b+.677*cos(i*.629);
      const r=.048+.025*cos(i*13.53);
      m.lathe(x,z,[[h,r],[h+.031,r*.863],[h+.05,r*.438]],i%2?0x5f6150:0x686256,2,6);
    }
    for(let i=0;i<6;i++)pot(m,a+.183*sin(i*1.57),b+.502*cos(i*3.16),h,.329+i*.023,i);
  }else for(let j=-2;j<=2;j++)pot(m,a+j*.199,b,h,.337+.112*sin(j*13.952),j+5);
}

function marketCart(m,t,f){
  const {a,b,w,d,h}=t;
  for(const sign of [-1,1])for(const end of [-1,1]){
    const x=a+sign*(w/2-.1),z=b+end*(d/2-.136);
    m.rod([x-.037,z,.086],[x+.037,z,.086],.085,coal,4,.085,12);
    m.rod([x-.044,z,.086],[x+.044,z,.086],.044,steel,5,.044,12);
    m.box(x,z,.054,.086,h-.163,.076,steel,5);
  }
  m.box(a,b,w-.05,d-.059,.64,.155,f.feature,1);
  for(const s of [-1,1]){
    const z=b+s*(d/2-.013);
    for(let i=0;i<4;i++)m.box(a,z,w-.09,.026,.127,.194+i*.141,0xaa7545,1);
    m.box(a,z+s*.013,.51,.016,.229,.413,coal,4);
    m.rod([a,z,.529],[a,z+s*.036,.529],.096,cream,6,.096,20);
    m.rod([a,z,.529],[a,z+s*.042,.529],.083,0xe9a22e,8,.083,18);
    for(let j=0;j<9;j++)m.rod([a,z+s*.044,.529],
      [a+.083*sin(PI*2*j/9),z+s*.044,.529+.083*cos(PI*2*j/9)],.0026,cream,6);
  }
  m.rounded(a,b,w,d,.056,.767,.048,walnut,1);
  const n=Math.floor((d-.06)/.371);
  for(let i=0;i<n;i++)for(let j=-1;j<=1;j+=2){
    const u=.21*j,v=(i-(n-1)/2)*(d-.081)/n;
    fruitBox(m,a+u,b+v,.823,i+(j+1)*1.5);
    m.box(a+u,b+v-.126,.151,.013,.065,.84,cream,0);
    m.box(a+u,b+v-.134,.099,.003,.011,.866,coal,4);
  }
  for(let i=-1;i<=1;i++)m.box(a+i*.434,b,.023,d-.028,.036,.814,f.accent,5);
}


// Customer side of the appliances, normally at eye height when seated.
function equipment(m,t,f){
  const {width:w,depth:d,box,rod}=fixtureFrame(m,t),y=t.y;
  if(t.shape==='toaster'){
    const back=-d/2+.017;
    for(let k=0;k<7;k++)box(0,back,w-.061,.01,.013,y+.067+k*.023,0x515957,5);
    for(const side of [-1,1]){
      box(side*(w/2+.001),-.04,.005,d-.15,t.h-.129,y+.059,f.feature,5);
      for(let i=-2;i<=2;i++)
        box(side*(w/2+.004),-.04+.038*i,.006,.009,t.h-.196,y+.096,coal,4);
    }
    box(0,back,w-.081,.016,.063,y+.262,f.feature,5);
    box(0,back-.009,.145,.003,.012,y+.283,steel,5);
  }
  if(t.shape==='espresso'){
    const u=-w*.13,span=w*.65,back=-d*.45;
    box(u,back+.021,span+.006,.06,.236,y+.146,f.feature,6);
    for(const up of [.138,.164,.357,.408])
      box(u,back-.013,span+.017,.016,.011,y+up,brass,5);
    for(let i=-5;i<=5;i++)
      box(u+.067*span*i,back-.014,.009,.012,.117,y+.204,steel,5);
    rod([u,back-.013,y+.263],[u,back-.026,y+.263],.067,brass,5,.067,16);
    rod([u,back-.026,y+.263],[u,back-.027,y+.263],.053,cream,6,.053,16);
    for(const s of [-1,1])rod([u-.016*s,back-.031,y+.246],[u+.011*s,back-.031,y+.28],.008,f.feature,6);
  }
}

function sharedDesk(m,t,f,pot){
  const {a,b,w,d,h}=t;
  m.rounded(a,b,w,d,.062,h-.062,.016,f.worktop,f.cafe==='roast'?1:2);
  m.box(a,b+.02,.111,d-.07,.128,h-.192,walnut,1);
  for(const sign of [-1,1])m.rod([a+sign*.338,b-.381,.002],[a+sign*.291,b-.357,h-.04],.022,coal,5,.028,8);
  if(t.more.index%2===0){
    pot(m,a,b+d*.389,h,.32,t.more.index+2);
  }else {
    m.box(a,b+d*.355,.106,.16,.032,h,coal,4);
    for(const side of [-1,1]){
      m.box(a,b+d*.355+side*.034,.067,.044,.005,h+.032,brass,5);
      m.box(a,b+d*.355+side*.034,.025,.009,.006,h+.034,coal,4);
    }
  }
}

// The two shelves on the back bar sit in front of dark wall panels.
// Give the oak lip a brass edge and run a warm strip below its overhang.
function beanShelf(m,{a,b,w,d,h,y}){
  const front=b-d*.5,wall=b+d*.5-.009;
  m.rounded(a,b,w,d,h,y,.014,0xb27b4b,1);
  m.box(a,front,w-.01,.016,.039,y+.003,walnut,1);
  m.box(a,front-.009,w-.018,.006,.009,y+.026,brass,5);
  m.box(a,front+.019,w-.028,.035,.011,y-.008,coal,5);
  m.box(a,front+.014,w-.059,.023,.007,y-.014,cream,7);
  for(const s of [-1,1]){
    const x=a+s*(w*.5-.072);
    m.box(x,wall,.042,.031,.195,y-.195,coal,5);
    m.box(x,b+.024,.031,d-.052,.021,y-.021,coal,5);
    m.rod([x,wall-.016,y-.176],[x,front+.079,y-.02],.014,brass);
    m.rod([x,wall-.016,y-.176],[x,wall-.025,y-.176],.018,brass);
  }
}

export function cafeFixture(m,t,room,pot){
  const f=room.finish;
  if(t.more?.shared){sharedDesk(m,t,f,pot);return true;}
  if(t.shape==='teaGarden'||t.shape==='planterDivider'){garden(m,t,f,pot);return true;}
  if(t.shape==='marketCart'){marketCart(m,t,f);return true;}
  if(t.shape==='toaster'||t.shape==='espresso')equipment(m,t,f);
  if(t.shape==='barShelf'){
    const {a,b,w,d,y,h}=t;
    m.rounded(a,b,w,d,h,y,.047,f.worktop,1);
    for(let z=b-d/2+.17;z<b+d/2;z+=.794){
      m.rod([a+.189,z,y-.34],[a-.188,z,y],.011,brass);
      m.box(a+.199,z,.026,.052,.346,y-.346,coal,5);
    }
    return true;
  }
  if(f.cafe==='roast'){
    if(t.counter!=='display')return false;
    beanShelf(m,t);
    return true;
  }
  if(t.counter==='coffee')serveBar(m,t,f);
  else if(t.counter==='worktop')
    m.rounded(t.a,t.b,t.w,t.d,t.h,t.y,.032,f.worktop,f.cafe==='matcha'?1:2);
  else if(t.shape==='drinkStock')stock(m,t,f);
  else if(t.shape==='teaSealer')sealer(m,t,f);
  else if(t.shape==='teaWhisk')whiskBar(m,t,f);
  else if(t.shape==='showcase' && ['pearl','press'].includes(f.cafe))cased(m,t,f);
  else if(t.shape==='bench')counterSeat(m,t,f);
  else if(t.shape==='table')cafeTable(m,t,f);
  else return false;
  return true;
}
