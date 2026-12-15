import {hangingLamp} from './room-lamps.js';
import {fixtureFrame} from './room-model.js';

const dark=0x262b2f,steel=0x868f94,alloy=0xc4c5bd,ink=0x405165;
const paper=0xf6f2e6,tape=0xe4c292,kraft=0xb48c59,lamp=0xffeacf;

function carton(f,x,v,w,d,h,y,stock){
  const color=stock?paper:kraft;
  const z=v+d*.5;
  f.box(x,v,w,d,h,y,color);
  f.box(x,v,.046,d+.004,.003,y+h,stock?ink:tape);
  f.label(x,z+.002,.046,h,y,stock?ink:tape);
  f.label(x,z+.004,w-.004,.017,y+h-.033,stock?0xb74236:kraft);
  f.label(x+w*.18,z+.006,w*.34,h*.521,y+h*.23,paper);
  f.label(x+w*.18,z+.008,w*.216,h*.057,y+h*.54,ink);
  for(let j=0;j<5;j++)f.label(x+w*(.12+j*.014),z+.008,.002+j%2*.001,h*.137,y+h*.299,dark);
}

function balance(f,t){
  f.rounded(0,0,.491,.408,.071,t.y,.034,dark,5);
  f.rounded(0,0,.448,.367,.027,t.y+.073,.032,alloy,5);
  carton(f,0,0,.297,.195,.148,t.y+.102,t.more.seed%2);
  f.box(0,.205,.161,.017,.047,t.y+.016,0x5f9290,6);
  for(let i=0;i<4;i++)f.label(i*.021-.032,.215,.013,.023,t.y+.026,0xdefee4,7);
}

function sortShelves(f,t){
  const {box,width:w,depth:d}=f;
  const n=Math.floor(w/.431);
  box(0,-d/2+.018,w,.036,t.h,0,dark);
  box(0,0,w,d,.855,0,t.color,1);
  for(let i=0;i<=n;i++)box((i/n-.5)*(w-.03),0,.028,d,t.h-.846,.846,t.color,1);
  const step=(w-.03)/n;
  for(let i=0;i<4;i++){
    const y=.869+i*.35;
    box(0,0,w,d,.028,y-.028,t.color,1);
    if(i===3)break;
    for(let j=0;j<n;j++){
      const k=t.more.seed+7*i+3*j,x=(j+.5-n/2)*step;
      if(k%5<2)carton(f,x,0,step*.78,.241,.235,y,k%3===0);
      else if(k%5<4){
        for(let s=0;s<3;s++){
          const color=[0xc6b697,paper,0xab7139][(s+k)%3];
          box(x+.022*(s-1),.008*s,.297,.203,.036,y+.037*s,color);
        }
      }
    }
  }
}

// The small and large doors on the same bank have different pitches.
// Keys, nameplates and bezels stand proud of each metal face.
function mailboxes(f,t,grand){
  const {width:w,depth:d,box,label}=f;
  const rim=grand?0xb08a52:0x929795,door=grand?0x825c32:0x6f7b7f;
  const n=Math.max(2,Math.floor(w/.277)),pitch=(w-.106)/n,v=d*.5;
  box(0,-.019,w,d-.038,t.h,0,t.color,1);
  box(0,v-.022,w-.067,.022,1.724,.222,dark);
  box(0,0,w,d,.164,.022,t.color,1);
  for(const s of [-1,1])box(s*(w*.5-.029),0,.05,d,2,.093,rim,5);
  for(let i=0;i<7;i++){
    const h=i<2?.348:.201,y=i<2?.224+i*.348:.92+(i-2)*.201;
    for(let j=0;j<n;j++){
      const u=(j+.5-n/2)*pitch;
      box(u,v-.009,pitch-.012,.021,h-.012,y,door,5);
      label(u,v+.004,pitch-.019,.009,y+h-.023,rim,5);
      const x=u-pitch*.089;
      label(x,v+.005,.112,.047,y+h*.626,rim,5);
      label(x,v+.006,.089,.027,y+h*.626+.008,paper);
      label(x,v+.007,.026,.008,y+h*.626+.018,ink);
      f.rod([u+.067,v,y+h*.318],[u+.067,v+.019,y+h*.318],.021,rim,5,.02,6);
      label(u+.067,v+.02,.006,.021,y+h*.318-.012,dark);
    }
  }
  box(0,0,w,d,.107,1.965,t.color,1);
  box(0,0,w,d,.043,2.074,rim,5);
  box(0,v,w-.102,.056,.013,1.954,lamp,7);
}

function supplies(f,t,postal){
  const {width:w,depth:d,box}=f;
  box(0,-d*.45,w,d*.083,t.h,0,ink,5);
  for(const s of [-1,1])box(s*(w*.5-.021),0,.035,d,t.h,0,t.color,1);
  const n=Math.max(2,Math.floor((w-.127)/.372)),step=(w-.121)/n;
  for(let i=0;i<5;i++){
    const y=.129+i*(t.h-.144)*.25;
    box(0,.012,w,d,.033,y-.033,t.color,1);
    box(0,d/2+.011,w,.022,.051,y-.056,postal?ink:alloy,5);
    if(i===4)break;
    for(let j=0;j<n;j++){
      const x=(j+.5-n/2)*step,k=i*11+j*3+t.more.seed;
      if(i===0||postal && k%3===1)carton(f,x,0,step-.022,.351,.185+.044*(k%3),y,(i+j)%3);
      else if(k%3===2){
        for(let a=0;a<3;a++){
          const u=x+.086*(a-1);
          box(u,0,.081,.206,.253,y,kraft);
          f.label(u,.104,.071,.134,y+.081,0xddbe92);
          f.label(u,.105,.063,.028,y+.165,ink);
        }
      }else{
        for(let a=0;a<4;a++){
          const up=y+.064*a;
          box(x,.011*a,.226,.302,.062,up,paper);
          f.label(x,.011*a+.152,.218,.037,up+.012,[ink,0x68a4b4,0xde906b][(a+k)%3]);
          f.label(x-.054,.011*a+.154,.06,.022,up+.019,paper);
        }
      }
      f.label(x,d/2+.024,.103,.033,y-.048,0xf5e8ce);
    }
  }
}

function drop(f,t){
  const {width:w,depth:d,box,rounded}=f;
  rounded(0,0,w-.065,d-.045,.107,.028,.059,dark,5);
  rounded(0,0,w,d,t.h-.099,.094,.071,t.color,6);
  rounded(0,0,w-.012,d-.019,.05,t.h-.107,.063,alloy,5);
  box(0,d*.5+.008,w*.816,.028,.267,.858,dark,4);
  box(0,d*.5+.024,w*.75,.023,.18,.883,steel,5);
  box(0,d*.5+.063,w*.62,.052,.036,1.029,alloy,5);
  f.label(0,d*.5+.006,w*.523,.212,.441,paper);
  f.label(0,d*.5+.009,w*.495,.041,.599,0xb33b32);
  for(let j=0;j<4;j++)f.label(-.03,d*.5+.009,w*.333,.012,.559-j*.024,ink);
}

function kiosk(f,t,finish){
  const {width:w,depth:d,box,label}=f,z=d*.5;
  box(0,0,w-.037,d-.06,.106,0,dark,5);
  f.rounded(0,0,w,d,.881,.086,.047,t.color,6);
  box(0,-.097,w*.936,d-.217,t.h-.948,.948,finish.feature,5);
  box(0,.046,w*.655,.044,.415,1.091,dark,5);
  label(0,.072,w*.591,.354,1.126,0x61929b,7);
  for(const i of [-1,1])for(const j of [0,1])label(i*w*.123,.074,w*.213,.09,1.183+j*.111,j?0x224d79:0x417688,6);
  box(0,.142,w*.886,.235,.048,.958,alloy,5);
  box(w*.22,z,w*.161,.082,.206,.662,dark);
  box(-.126,z,w*.33,.024,.087,.73,dark);
  box(-.126,z+.019,.179,.031,.094,.675,paper);
}

// An open workbench with a tape roll, printed labels, forms and either
// a packing job or a fan of colour samples and unbound pages.
function bench(f,t,finish){
  const {box,width:w,depth:d,rod,lathe}=f,h=t.h;
  for(const end of [-1,1]){
    const x=end*(w*.5-.081);
    for(const s of [-1,1])box(x,s*(d*.5-.065),.059,.058,h-.035,.006,steel,5);
    box(x,0,.051,d-.058,.071,.137,steel,5);
  }
  box(0,0,w-.065,d-.113,.045,.19,t.color,1);
  f.rounded(0,0,w,d,.062,h-.062,.037,t.color,1);
  box(0,0,w-.086,d-.078,.007,h,0x565953,4);
  const k=t.more.seed,x=w*.228;
  if(finish.postal||finish.mail==='parcels')carton(f,-x,-.018,Math.min(.41,w*.38),.326,.246,h+.009,false);
  else{
    const dyes=[0x1889ab,0xd34c7a,0xf8c545,dark,paper];
    for(let i=0;i<5;i++)box(-x+.019*i,-.047+.018*i,Math.min(.258,w*.292),.272,.016,h+.008+.016*i,dyes[i]);
    box(-x+.101,.02,.146,.157,.005,h+.088,finish.feature,0);
    for(let i=0;i<2;i++)box(-x+.026+i*.153,-.019,.038,.242,.011,.237,dark);
  }
  for(let i=0;i<3;i++){
    const x0=x+(i-1)*.011,v0=.035-.01*i;
    box(x0,v0,.193,.237,.006,h+.007+.006*i,paper);
  }
  box(x,.116,.14,.019,.001,h+.026,ink);
  for(let j=0;j<4;j++)box(x,.071-j*.029,.129,.002,.001,h+.026,steel);
  rod([x-.021,-.053,h+.033],[x+.069,.099,h+.034],.006,k%2?ink:dark);
  if(w>=1.145){
    lathe(0,.018,[[h+.007,.069],[h+.056,.069],[h+.056,.04],[h+.007,.04]],tape,6,13,false);
    lathe(0,.018,[[h+.01,.039],[h+.055,.039]],paper,0,13,false);
    if(finish.postal)carton(f,.016,0,.39,.218,.147,.236,false);
  }
}

function copier(f,t,finish){
  const {width:w,depth:d,box,label}=f,color=t.color,z=d/2;
  const light=color==='#414546'?alloy:dark;
  for(const s of [-1,1]){
    box(s*w*.353,0,.085,d-.16,.119,.022,dark,4);
    box(s*w*.36,0,.144,d-.06,.337,.671,color,6);
  }
  f.rounded(0,0,w,d,.595,.089,.037,color,6);
  for(let i=0;i<3;i++){
    const y=.113+i*.177;
    box(0,z,w-.13,.03,.164,y,color,6);
    label(0,z+.016,w-.147,.009,y+.155,steel);
    box(0,z+.029,.225,.025,.042,y+.079,light,5);
    label(w*.314,z+.016,.067,.044,y+.062,paper);
  }
  box(0,-d*.36,w-.048,.201,.301,.65,dark,4);
  box(0,0,w*.716,d-.12,.029,.688,steel,5);
  box(.037,.036,.311,.427,.029,.721,paper);
  f.rounded(0,0,w,d,.13,.969,.035,color,6);
  box(0,0,w-.034,d-.059,.022,1.094,dark);
  f.rounded(-.039,-.067,w*.785,d*.634,.083,1.117,.03,color,6);
  box(-.077,-.041,w*.436,d*.433,.016,1.199,dark,4);
  box(-.058,-.031,.235,.301,.019,1.216,paper);
  const x=w*.343;
  box(x,z,.232,.102,.186,.971,dark,6);
  label(x,z+.052,.186,.133,1.003,0x3a7885,7);
  label(x+.052,z+.054,.045,.086,1.03,finish.accent);
  for(const i of [-1,0,1])label(x-.039,z+.054,.073,.011,1.067+i*.032,paper);
}

function plotter(m,f,t){
  const {width:w,depth:d,box,rod,point}=f;
  for(const s of [-1,1]){
    const x=s*(w*.5-.119);
    box(x,0,.081,d-.054,.073,.016,dark,5);
    box(x,-.01,.064,.085,.908,.083,steel,5);
    box(x,0,.217,d,.509,.849,t.color,6);
  }
  const run=w-.311;
  box(0,.012,run,d-.079,.377,.905,steel,5);
  box(0,.301,run,.03,.197,1.045,dark);
  rod([-run/2,.246,.872],[run/2,.246,.872],.085,alloy,5,.085,12);
  const width=Math.min(1.201,run-.084);
  // A bowed sheet hangs from the feed rollers. The registration bars
  // run along the bottom edge, just above the unprinted margin.
  const dyes=[0x1195b3,0xbb3d76,0xebbc3e,dark];
  const p=(x,s,offset=0)=>point(x,.337+.041*Math.sin(Math.PI*s)-.188*s*s+offset,.996-s*.693);
  for(let i=0;i<7;i++){
    const s=i/7,e=(i+1)/7;
    m.quad(p(-width/2,s),p(width/2,s),p(width/2,e),p(-width/2,e),paper);
    if(i>0 && i<6)for(let j=0;j<4;j++){
      const x=(j-2)*width*.195;
      m.quad(p(x,s,.003),p(x+.126,s,.003),p(x+.126,e,.003),p(x,e,.003),dyes[j]);
    }
  }
}

export function mailFixture(m,t,room){
  const f=fixtureFrame(m,t),finish=room.finish;
  switch(t.shape){
    case 'parcelScale':balance(f,t);break;
    case 'parcelSort':sortShelves(f,t);break;
    case 'parcelDrop':drop(f,t);break;
    case 'labelKiosk':kiosk(f,t,finish);break;
    case 'poBoxes':mailboxes(f,t,finish.mail==='hall');break;
    case 'mailSupplies':supplies(f,t,finish.postal);break;
    case 'mailDesk':bench(f,t,finish);break;
    case 'copier':copier(f,t,finish);break;
    case 'plotter':plotter(m,f,t);break;
    default:return false;
  }
  return true;
}

// Stone lintels, bronze trim and diffused pendants in the older halls.
// These occupy the same lighting grid as the ceiling fixtures.
export function postalHall(m,room){
  const f=room.finish,w=room.width,d=room.depth;
  for(let b=.222;b<d-.035;b+=3){
    m.box(0,b,w,.144,.126,2.93,0xc1ab8e,2);
    m.box(0,b,w,.16,.022,2.922,0xeee0c1,2);
  }
  for(const side of [-1,1]){
    const a=side*w*.24;
    m.box(a,d*.5,.095,d,.067,2.986,0xc6b292,2);
    for(let b=1.5;b<d-.26;b+=3)hangingLamp(m,a,b,room.light.height,'school',f.feature,f.accent);
    m.box(side*(w/2-.033),d*.5,.064,d,.071,2.974,0x9a7144,5);
    m.box(side*(w/2-.029),d*.5,.057,d,.103,2.87,0xe2d1b1,2);
    m.box(side*(w/2-.089),d*.5,.064,d,.029,2.942,0xc9aa81,2);
    const corner=side*(w/2-.166);
    m.box(corner,d-.082,.303,.153,2.948,0,0xd2be98,2);
    for(let i=-2;i<=2;i++)m.box(corner+i*.056,d-.165,.027,.026,2.182,.48,0xbfac87,2);
    m.box(corner,d-.104,.332,.194,.355,.055,0x6c4a2e,1);
    m.box(corner,d-.116,.332,.215,.045,2.67,f.accent,5);
  }
}
