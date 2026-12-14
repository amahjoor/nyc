// A display bay is measured from the centre of its crushed-ice bed. Draw
// through the fixture frame so the display follows the shop wall exactly.
const shell=0x988772, pearl=0xf5edd9, ochre=0xc68d5c;
const tau=Math.PI*2;

function turn(frame,x,z,y,angle){
  const c=Math.cos(angle),s=Math.sin(angle);
  return (a,b,h)=>frame.point(x+c*a-s*b,z+s*a+c*b,y+h);
}

function oyster(m,f,x,z,y,angle,i){
  const p=turn(f,x,z,y,angle);
  const rim=(k,h)=>Array.from({length:15},(_,j)=>{
    const a=j*tau/15, wave=(1+.076*Math.cos(9*a+i)+.09*Math.sin(6*a))*k;
    return p(Math.sin(a)*.048*wave*(1+.285*Math.cos(a)),Math.cos(a)*.065*wave,h+.0017*Math.sin(j*3.6+i));
  });
  m.skin([rim(.46,0),rim(.94,.023),rim(1,.028)],i%3?shell:0x696a58,6);
  m.skin([rim(.994,.029),rim(.873,.032),rim(.661,.017)],pearl,6,false);
  m.skin([rim(.691,.018),rim(.642,.027),rim(.43,.035)],i%2?0xbca588:0xc6b498,10);
  m.rod(p(-.01,.006,.032),p(.01,.022,.028),.008,ochre,9,.006);
}

function fish(m,f,x,z,y,angle,i){
  const p=turn(f,x,z,y,angle),blue=i%2?0x496579:0x3b635a;
  const ring=(u,r)=>Array.from({length:10},(_,j)=>{
    const a=j*tau/10;
    return p(u,Math.cos(a)*r,.032+Math.sin(a)*r*.574);
  });
  const profile=[[-.16,.006],[-.119,.032],[-.08,.056],[-.023,.062],[.048,.045],[.123,.013],[.146,.018]];
  m.skin(profile.map(([u,r])=>ring(u,r)),0x9bb3ad,10);
  for(let j=0;j<profile.length-1;j++){
    const part=(k,radial)=>p(profile[k][0],-profile[k][1]*Math.cos(radial),.033+profile[k][1]*Math.sin(radial)*.577);
    for(let n=0;n<3;n++){
      const a=n*.36;
      m.quad(part(j,a),part(j+1,a),part(j+1,a+.36),part(j,a+.36),blue,10);
    }
  }
  // Tail, gill cover and soft rays on the upper fin.
  for(const s of [-1,1]){
    m.quad(p(.119,0,.035),p(.132,.018*s,.037),p(.19,.054*s,.031),p(.162,0,.029),blue,9);
    for(let j=0;j<3;j++)m.rod(p(.077+j*.008,0,.038),p(.091+j*.016,.004*s,.047),.002,0x809c98,9);
  }
  m.rod(p(-.098,-.025,.05),p(-.083,.025,.055),.003,0x9d6256,9);
  m.rod(p(-.121,-.011,.049),p(-.12,-.011,.052),.009,ochre,10);
  m.rod(p(-.121,-.011,.052),p(-.12,-.011,.054),.006,0x211c23,10);
}

function lobster(m,f,x,z,y,angle){
  const p=turn(f,x,z,y,angle),red=0xbf3a21,salmon=0xef642b,edge=0x8a281a;
  const shell=(u,r,c)=>m.rod(p(u,0,.043),p(u+.031,0,.042),r,c,9,r*.87,9);
  m.rod(p(-.093,0,.038),p(.035,0,.043),.033,red,9,.047,9);
  for(let i=0;i<5;i++)shell(.024+i*.024,.046-i*.0048,i%2?red:salmon);
  for(let j=-1;j<=1;j++)m.rod(p(.137,0,.039),p(.174,j*.036,.019),.013,red,9,.021);
  for(const s of [-1,1]){
    const a=(u,v,h)=>p(u,s*v,h);
    for(let j=0;j<4;j++){
      const u=-.02+j*.021, joint=a(u+.018,.076,.048);
      m.rod(a(u,.021,.044),joint,.006,edge,9,.005);
      m.rod(joint,a(u+.04,.101,.003),.005,salmon,9,.001);
    }
    m.rod(a(-.061,.02,.034),a(-.074,.093,.038),.015,edge,9,.012);
    m.rod(a(-.074,.093,.038),a(-.128,.103,.041),.014,salmon,9,.026);
    m.rod(a(-.128,.103,.041),a(-.176,.086,.045),.028,red,9,.007,9);
    m.rod(a(-.128,.114,.042),a(-.182,.111,.037),.014,salmon,9,.005);
    m.rod(a(-.074,.018,.054),a(-.102,.024,.056),.004,edge,9,.008);
    m.rod(a(-.102,.024,.056),a(-.103,.025,.058),.008,0x21171a,10);
    m.rod(a(-.088,.014,.046),a(-.203,.064,.062),.0027,edge,9,.0007);
  }
}

function citrus(m,f,x,z,y,i){
  const p=turn(f,x,z,y,i*1.421);
  m.rod(p(0,0,0),p(0,0,.039),.024,0xecbb1f,9,.039,9);
  m.rod(p(0,0,.039),p(0,0,.04),.034,0xffed8e,9,.034,9);
  for(let j=0;j<5;j++)m.rod(p(0,0,.041),p(.033*Math.cos(j*tau/5),.033*Math.sin(j*tau/5),.041),.0015,pearl,9);
  for(let j=0;j<3;j++){
    const a=1.944*j;
    m.rod(p(.026,.005,.009),p(.027+.038*Math.sin(a),.046*Math.cos(a),.029),.005,0x476632,9,.013);
  }
}

export function catchTray(m,f,u,v,base,w,d,kind,seed){
  f.rounded(u,v,w,d,.065,base,.032,0xbcc6c7,5);
  f.rounded(u,v,w-.011,d-.011,.021,base+.057,.026,0xd8e2e8,5);
  f.box(u,v,w-.029,d-.026,.036,base+.043,0xbbced1,6);
  const y=base+.078;
  let r=seed|0;
  const random=()=>((r=Math.imul(1664525,r)+1013904223|0)>>>0)/4294967296;
  for(let i=0;i<w*d*202;i++){
    const x=u+(w-.074)*(random()-.5),z=v+(d-.065)*(random()-.5);
    f.rod([x,z,y-.014],[x+.017,z+.009,y+.011*random()],.021,i%4?0xe3edf0:0xb7caca,10,.015,4);
  }
  if(kind==='shells'){
    const n=Math.floor(w/.131);
    for(let i=0;i<n;i++)for(let j=-1;j<=1;j++){
      oyster(m,f,u+(i-(n-1)/2)*.131,v+.148*j,y,random()*.8+j*.24,i+j);
    }
  }else if(kind==='lobster'){
    for(const s of [-1,1])lobster(m,f,u+.026*s,v+.134*s,y,.18+s*Math.PI*.5+Math.PI*.5);
  }else{
    for(let i=-1;i<=1;i++)fish(m,f,u+i*.16,v,y,Math.PI*.5+.118*(i+1),i);
  }
  for(const s of [-1,1])citrus(m,f,u+s*(w*.5-.062),v+.005*(random()-.5),y+.019,s);
}
