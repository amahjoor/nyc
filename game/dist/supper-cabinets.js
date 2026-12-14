import {signLine} from './sign-line.js';
import {fixtureFrame} from './room-model.js';
import {catchTray} from './seafood-display.js';

const steel=0xbec3be, dark=0x211a17, gold=0xc6a357, milk=0xfbefd7;

function baseCabinet(f,h,top){
  const {box,rod,width:w,depth:d}=f;
  box(0,0,w-.065,d-.09,.139,0,dark,1);
  box(0,-.009,w-.023,d-.042,top-.141,.124,h.feature,1);
  box(0,d/2-.029,w-.015,.043,.046,.136,h.accent,5);
  const n=Math.round(w/.414),step=(w-.06)/n;
  for(let i=0;i<n;i++){
    const x=(i+.5-n/2)*step,z=d/2-.04;
    box(x,z,step-.029,.023,top-.282,.214,dark,1);
    box(x,z+.011,step-.057,.016,top-.307,.23,h.feature,1);
    rod([x-.07,z+.027,top-.156],[x+.07,z+.027,top-.156],.009,h.accent);
  }
  box(0,0,w,d,.054,top-.054,steel,5);
}

function iceBar(m,t,h){
  const f=fixtureFrame(m,t),{width:w,depth:d,box,rod}=f;
  const top=.902,pitch=(w-.067)/3;
  baseCabinet(f,h,top);
  box(0,0,w-.023,d-.027,.058,top,dark,5);
  const kinds=h.supper==='oyster'?['shells','lobster','shells']:h.supper==='wharf'?
    ['lobster','shells','lobster']:['fish','shells','lobster'];
  for(let i=0;i<3;i++){
    const x=pitch*(i-1);
    catchTray(m,f,x,.024,top+.026,pitch-.009,d-.135,kinds[i],t.more.seed+i*41);
    box(x,-d*.5+.037,.228,.019,.112,top+.089,0x242425);
    box(x,-d*.5+.048,.199,.007,.008,top+.109,milk);
    const label={fish:'BRANZINO',shells:'OYSTERS',lobster:'LOBSTER'}[kinds[i]];
    signLine(m,f,label,x,-d*.5+.052,top+.135,.196,.033,milk);
  }
  for(const s of [-1,1]){
    const x=s*(w*.5-.027);
    rod([x,-.25,top],[x,-.25,1.266],.014,h.accent);
    rod([x,-.25,1.267],[x,-.032,1.267],.012,h.accent);
  }
  box(0,-.096,w,.064,.032,1.248,h.feature,5);
  box(0,-.096,w-.051,.052,.017,1.24,milk,7);
}

function crockery(f,x,z,y,count,trim){
  for(let i=0;i<count;i++){
    const base=y+i*.014;
    f.lathe(x,z,[[base,.071],[base+.007,.093],[base+.013,.106],[base+.015,.105],[base+.012,.059]],milk,6,13);
  }
  f.lathe(x,z,[[y+count*.014-.001,.107],[y+count*.014+.002,.107]],trim,5,13,false);
}

function basket(f,x,z,y){
  const {lathe,rod}=f;
  lathe(x,z,[[y,.085],[y+.039,.108],[y+.152,.122]],0x9b6538,3,15);
  for(let i=0;i<6;i++)lathe(x,z,[[y+.041+i*.021,.11+i*.003],[y+.054+i*.021,.11+i*.003]],0xcf9955,3,14);
  for(let i=0;i<6;i++){
    const angle=i*2.417,dx=Math.cos(angle),dz=Math.sin(angle),height=.473+.048*(i%3);
    const p=(j,a=0)=>[x+dx*(.052+.093*j)+a*dz,z+dz*(.052+.093*j)-a*dx,y+.114+j*height];
    rod(p(0),p(.911),.031,0xc47932,9,.036,8);
    rod(p(.91),p(.981),.036,0xe1a95f,9,.026,8);
    rod(p(.981),p(1),.026,0xf1b970,9,.012,8);
    for(let j=.24;j<.92;j+=.184){
      const slice=(h,a)=>{const q=p(h,a);q[1]+=.029;return q;};
      rod(slice(j-.045,-.015),slice(j+.045,.014),.009,0xf8d498,9,.004,5);
    }
  }
}

function buffet(m,t,h){
  const f=fixtureFrame(m,t),{box,width:w,lathe,rod}=f, service=t.shape==='serviceBuffet';
  const y=.947;
  baseCabinet(f,h,y);
  box(0,-.279,w,.071,t.h-y,y,dark,1);
  for(const s of [-1,1]){
    box(s*(w/2-.026),-.122,.049,.394,t.h-y,y,h.feature,1);
    box(s*(w/2-.026),.079,.016,.012,t.h-y,y,h.accent,5);
  }
  box(0,-.098,w,.471,.077,t.h-.077,h.feature,1);
  box(0,.141,w,.015,.018,t.h-.046,h.accent,5);
  box(0,.019,w-.073,.049,.021,t.h-.093,milk,7);
  for(let j=0;j<2;j++){
    const base=y+.248+(j+1)*.379;
    box(0,-.109,w-.04,.332,.032,base-.032,h.feature,1);
    box(0,.064,w-.06,.016,.012,base-.024,h.accent,5);
    box(0,.022,w-.089,.028,.014,base-.04,milk,7);
    if(service&&j===0){
      for(let i=-2;i<=2;i++)crockery(f,i*.251,-.072,base,6+(i+3)%4,h.accent);
      continue;
    }
    for(let i=-5;i<=5;i++){
      const x=i*.112,z=-.042,index=(i+j*3+t.more.seed)%7;
      const c=[0x263d22,0x5f1023,0x52502e,0x312220,0x243b29,0x405236,0x814c20][index];
      const up=base+.308+(index%3)*.014;
      lathe(x,z,[[base,.036],[base+.014,.042],[base+.185,.042],[base+.212,.037],[base+.241,.018],[up,.014]],c,10,9);
      lathe(x,z,[[base+.041,.043],[base+.145,.043]],index%3?0xefd6aa:0x925349,3,9,false);
      lathe(x,z,[[base+.061,.044],[base+.072,.044]],c,1,9,false);
      lathe(x,z,[[up-.047,.017],[up,.016]],index%2?gold:0x8c1320,5,8);
    }
  }
  if(service){
    basket(f,-.455,.014,y);
    crockery(f,-.052,.156,y,8,h.accent);
    crockery(f,.193,.156,y,6,h.accent);
    for(let i=0;i<8;i++)box(.452,.079,.202,.237,.027,y+i*.028,milk,3);
  }else{
    for(let q=-1;q<=1;q++){
      const x=q*.393;
      for(let s of [-1,1])rod([x-.193,-.022,y+.195-.18*s],[x+.193,-.022,y+.195+.18*s],.016,h.feature,1);
      for(let i=-2;i<=2;i++){
        const base=y+.061+Math.abs(i)*.041;
        for(const z of [base,2*y+.479-base]){
          const a=x+i*.069;
          rod([a,-.219,z],[a,.003,z],.039,0x2a331d,10,.04,8);
          rod([a,0,z],[a,.092,z],.035,0x282716,10,.016,8);
          rod([a,.082,z],[a,.124,z],.017,i%2?0x891931:gold,5);
        }
      }
    }
  }
}

export function supperCabinet(m,t,h){
  if(t.shape==='iceBar')iceBar(m,t,h);
  else if(t.shape==='wineHutch'||t.shape==='serviceBuffet')buffet(m,t,h);
  else return false;
  return true;
}
