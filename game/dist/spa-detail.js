import {fixtureFrame} from './room-model.js';
import {hangingLamp} from './room-lamps.js';

const terry=0xece3d3,cedar=0x7a4730,dark=0x302726,stone=0x57504c,amber=0xae6630;
const warm=0xffdc8f;

function roll(f,u,v,y,r,color){
  const {rod}=f;
  rod([u,v-.127,y],[u,v+.124,y],r,color,11,r,12);
  rod([u,v+.124,y],[u,v+.131,y],r*.737,0xaf9f90,11,r*.748,12);
  rod([u,v+.131,y],[u,v+.135,y],r*.596,color,11,r*.579,10);
  rod([u,v+.135,y],[u,v+.136,y],.012,0x756963,11);
}

function oils({lathe,rod},a,v,y){
  for(let i=-1;i<=1;i++){
    const u=a+i*.089,top=i===0?.132:.101;
    lathe(u,v,[[y,.029],[y+top,.03],[y+top+.011,.015]],i===0?amber:dark,6,9);
    lathe(u,v,[[y+.028,.031],[y+.081,.031]],i===1?0xb6996f:terry,3,9,false);
    lathe(u,v,[[y+top+.01,.015],[y+top+.042,.015],[y+top+.042,.005],[y+top+.059,.005]],dark,6,8);
    rod([u-.01,v,y+top+.059],[u+.04,v+.011,y+top+.06],.006,dark);
  }
}

function stones({lathe},a,v,y){
  for(let j=0;j<4;j++){
    const h=y+j*.042,r=.079-.009*j;
    lathe(a+j%2*.016,v,[[h,.041],[h+.014,r],[h+.028,r*.93],[h+.045,.026]],j%2?stone:dark,6,10);
  }
}

function warmer(m,t,finish){
  const f=fixtureFrame(m,t),{box,width:w}=f;
  box(0,-.023,w-.096,.334,.114,0,dark,1);
  box(0,-.141,w-.032,.142,.919,.109,finish.wood,1);
  for(const s of [-1,1]){
    box(s*(w*.5-.038),0,.076,.417,.927,.102,finish.wood,1);
    box(s*(w*.5-.038),0,.082,.42,.064,.063,finish.metal,5);
  }
  for(const h of [.127,.535,1.022])box(0,0,w,.441,.048,h,finish.wood,1);
  box(0,0,.052,.426,.879,.163,finish.wood,1);
  box(0,.176,w-.155,.028,.015,.994,warm,7);
  const count=Math.floor((w*.5-.125)/.184);
  for(const s of [-1,1]){
    const u=s*w*.25;
    for(let i=0;i<count;i++){
      const x=u+(i+.5-count/2)*.174;
      roll(f,x,.069,.673,.086,terry);
      if(i)roll(f,x-.087,.069,.811,.085,i%2?0xbfad92:terry);
    }
    for(let k=0;k<3;k++)f.rounded(u,.031,w/2-.153,.341,.071,.18+k*.075,.027,k===1?finish.second:terry,11);
  }
  oils(f,.111,.021,1.07);
  stones(f,w/2-.267,-.028,1.07);
  lantern(f,-w*.5+.216,-.011,1.07,finish.metal);
}

function lantern({lathe},a,b,y,metal){
  lathe(a,b,[[y,.103],[y+.036,.103],[y+.052,.093]],metal,5);
  lathe(a,b,[[y+.047,.09],[y+.098,.113],[y+.284,.113],[y+.329,.09]],warm,7,15);
  for(const h of [.043,.179,.321])lathe(a,b,[[y+h,.114],[y+h+.012,.114]],metal,5);
  lathe(a,b,[[y+.328,.096],[y+.348,.061],[y+.382,.014]],metal,5);
}

function treatmentBed(m,t,finish){
  const f=fixtureFrame(m,t),{rod,rounded,box,point}=f;
  rounded(0,0,.537,1.563,.042,.119,.023,cedar,1);
  for(const s of [-1,1]){
    for(const end of [-1,1]){
      const a=.242*s,z=.683*end;
      rod([a,z,.018],[a*1.085,z,.596],.042,finish.wood,1,.057,8);
      rod([a,z,0],[a,z,.039],.046,dark);
    }
    box(s*.264,0,.061,1.552,.111,.474,finish.wood,1);
    for(let i=0;i<3;i++)rounded(0,s*.391,.424,.526,.076,.16+i*.076,.032,i%2?finish.second:terry,11);
  }
  rounded(0,.036,.797,1.827,.092,.556,.068,finish.wood);
  rounded(0,.036,.807,1.839,.098,.648,.088,terry,11);
  for(const s of [-1,1]){
    rod([s*.103,-.807,.607],[s*.111,-1.043,.618],.016,finish.metal);
    rod([s*.111,-1.043,.61],[s*.116,-1.012,.703],.024,finish.metal);
  }
  for(let i=0;i<13;i++){
    const p=k=>[Math.sin(.43*(k-6.5))*.131,Math.cos(.43*(k-6.5))*.123-.938,.707];
    rod(p(i),p(i+1),.058,terry,11,.058,12);
  }
  // A crosswise throw falls at each end. The folds return under its hem.
  const run=[[-.421,.411],[-.43,.587],[-.418,.742],[-.376,.761],[.376,.761],[.418,.742],[.43,.587],[.421,.419]];
  for(let i=0;i<run.length-1;i++){
    const [x,h]=run[i],[u,y]=run[i+1];
    for(let j=0;j<8;j++){
      const start=.137+j*.086,fold=k=>.006*Math.sin(k*2.607);
      m.quad(point(x,start,h+fold(j)),point(x,start+.086,h+fold(j+1)),
        point(u,start+.086,y+fold(j+1)),point(u,start,y+fold(j)),j===6?finish.second:finish.accent,11);
    }
  }
  roll(f,-.122,.456,.845,.086,terry);
  roll(f,.051,.456,.845,.086,terry);
  roll(f,-.036,.456,.987,.083,0xcaa777);
}

function backbar(m,t,finish){
  const f=fixtureFrame(m,t),{box,width:w}=f;
  box(0,.029,w,.406,.886,.02,finish.wood,1);
  box(0,.046,w,.436,.057,.875,stone,2);
  for(let x=-w/2+.034;x<w/2-.03;x+=.067)box(x,.247,.035,.036,.79,.073,cedar,1);
  for(const side of [-1,1]){
    lantern(f,side*(w/2-.215),.078,.932,finish.metal);
    if(w>1.67)stones(f,side*.418,.049,.932);
  }
  oils(f,0,.155,.932);
  box(0,.022,w*.763,.319,.049,1.57,finish.wood,1);
  box(0,.147,w*.743,.033,.011,1.554,warm,7);
  const n=Math.floor(w*.734/.223);
  for(let i=0;i<n;i++)roll(f,(i+.5-n/2)*.223,.061,1.724,.104,i%4===0?finish.second:terry);
}

export function spaLighting(m,room){
  const {width:w,depth:d,finish:f}=room;
  for(const side of [-1,1]){
    m.box(side*(w/2-.184),d/2,.175,d-.174,.096,2.91,f.wood,1);
    m.box(side*(w/2-.112),d/2,.054,d-.212,.021,3.006,warm,7);
  }
  m.box(0,.259,w-.51,.141,.091,2.923,f.wood,1);
  for(let z=1.973;z<d-2.62;z+=2.77)hangingLamp(m,f.side*w*.24,z,2.364,'drum',f.wood,f.metal);
}

export function spaFixture(m,t,f){
  if(t.shape==='workCabinet')backbar(m,t,f);
  else if(t.shape==='massageBed')treatmentBed(m,t,f);
  else if(t.shape==='linenRack')warmer(m,t,f);
  else if(t.shape==='privacyScreen'){
    const {box,width:w}=fixtureFrame(m,t);
    box(0,0,w,.056,2.765,0,0xedd7b0,11);
    for(let j=0;j<=4;j++)box(0,0,w,.103,.027,j*.676,f.wood,1);
    const n=Math.ceil(w/.36);
    for(let i=0;i<=n;i++)box((i/n-.5)*(w-.043),0,.04,.097,2.765,0,f.wood,1);
  }else return false;
  return true;
}
