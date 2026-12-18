// Cold wells are part of the worktop. Each pan has a rolled rim and
// a ridged scoop track, with the serving mark at the near edge.
import {fixtureFrame} from './room-model.js';
import {hangingLamp} from './room-lamps.js';
import {bakeryTableSupplies} from './pastry-top.js';
import {pastry} from './pastry-case.js';

const chrome=0xb7b9b0,brass=0xba8d45,ink=0x392b25,cream=0xffe4b5;
const flavor=[0xffe5ba,0x793626,0x96c78e,0xdf9487,0xecbb4d,0xb54854,0xb0a377,0xfcdec7];

function coldWell(m,t){
  const {rounded,width:w,box,point}=fixtureFrame(m,t);
  const {pans}=t.more;
  rounded(0,0,w,.552,.034,t.y,.023,chrome,5);
  box(0,0,w-.029,.508,.021,t.y+.026,ink,5);
  for(const [i,{u:x,span,flavor:kind}] of pans.entries()){
    const c=kind==='vanilla'?flavor[0]:kind==='berry'?flavor[3]:flavor[(i+t.more.seed)&7];
    rounded(x,0,span+.012,.492,.009,t.y+.047,.023,chrome,5);
    rounded(x,0,span,.47,.007,t.y+.051,.018,c,9);
    for(let j=0;j<6;j++){
      const v=(j-2.5)*.069;
      const ridge=(d,h)=>Array.from({length:7},(_,k)=>{
        const u=k/3-1,z=v+(.024*Math.sin(i+k*1.472))+d;
        return point(x+u*span*.48,z,t.y+.057+h*(.92-.66*u*u));
      });
      for(const [a,b] of [[ridge(-.041,0),ridge(0,.03)],[ridge(0,.03),ridge(.033,.002)]]){
        for(let k=1;k<a.length;k++)m.quad(a[k-1],a[k],b[k],b[k-1],c,9);
      }
    }
    if(i%2&&!kind)for(let k=0;k<8;k++)box(x+Math.min(.049,span*.37)*Math.cos(k*4),-.17+k*.049,.016,.011,.01,t.y+.071,k%3?0x452216:cream,9);
  }
}

function breadWall(m,t,f){
  const {box,width:w,lathe,point,rod,print}=fixtureFrame(m,t);
  const trim=f.fountain?chrome:f.accent;
  box(0,-.166,w,.058,1.98,.026,f.wood,1);
  box(0,-.124,w-.045,.027,1.362,.534,ink);
  box(0,0,w-.038,.368,.492,.048,f.feature,1);
  for(const side of [-1,1]){
    box(side*w*.237,.173,w*.455,.043,.41,.093,f.wood,1);
    rod([side*.049,.207,.294],[side*.05,.207,.386],.007,trim,5,.007,6);
    box(side*(w*.5-.023),0,.042,.372,1.95,.065,f.wood,1);
  }
  const bay=t.more.bay;
  for(let row=0;row<4;row++){
    const y=.577+row*.339;
    box(0,0,w,.372,.039,y-.039,f.wood,1);
    box(0,.183,w,.015,.016,y-.026,trim,5);
    box(0,.112,w-.074,.031,.008,y+.287,0xffdf8a,7);
    if(f.bakery==='cupcakes'){
      // Ready-to-gift boxes on the back bar. Leave a gap between
      // stacks so an employee could lift out one complete box.
      const n=Math.max(1,Math.floor((w-.084)/.284)),pitch=(w-.084)/n;
      for(let j=0;j<n;j++){
        const x=(j+.5-n/2)*pitch;
        const wrap=[0xe59f47,0xd56576,0x68abb0,0x875179][(bay+j+row)%4];
        const width=Math.min(.306,pitch-.021);
        for(let i=0;i<2+((row+j+bay)%2);i++){
          const base=y+.086*i;
          box(x,.025,width,.218,.082,base,i===0?0xffe2da:0xfaf3e1);
          box(x,.025,width+.006,.223,.024,base+.058,wrap);
          box(x,.025,.04,.225,.086,base,0xffefe2);
          box(x,.14,.024,.004,.035,base+.028,wrap);
        }
      }
    }else if(f.ice||row===3&&!f.bagels){
      const cols=Math.max(3,Math.floor((w-.124)/.222)),pitch=(w-.114)/cols;
      for(let i=0;i<cols;i++){
        const x=(i+.5-cols/2)*pitch;
        if(f.ice&&(row+i)%2){
          const n=4+(i+row+bay)%5;
          for(let j=0;j<n;j++){
            const up=y+.027*j;
            lathe(x,.067,[[up,.047],[up+.069,.058]],(row+bay)%2?cream:f.top,6,9);
            lathe(x,.067,[[up+.064,.06],[up+.071,.06]],f.feature,6,9);
          }
        }else{
          const n=((bay+row+i)%3)+1;
          for(let j=0;j<n;j++){
            const deep=pitch*.792;
            box(x,.043,pitch-.016,deep,.085,y+j*.085,i%3?f.top:f.wood);
            box(x,.043,pitch-.014,deep+.006,.023,y+j*.085+.064,f.feature);
            const tile=f.ice?15:12+(bay+i)%3;
            print(x,.049+deep/2,y+j*.085+.003,pitch-.023,.064,tile);
          }
        }
      }
    }else if(!f.rings&&!f.bagels&&row===1 && !['buns','dulce','cookies'].includes(f.bakery)){
      const count=Math.floor((w-.049)/.099);
      for(let j=0;j<count;j++){
        const x=(j+.5-count*.5)*.099,h=.252+.034*Math.sin(2.7*j);
        const ends=[[x,.021,y+.018],[x-.011,-.036,y+h]];
        rod(...ends,.042,j%2?0xc6862d:0x9e5922,9,.034,8);
        for(let i=0;i<3;i++){
          const up=y+.087+.053*i;
          rod([x-.03,.056-i*.012,up],[x+.019,.048-i*.012,up+.022],.004,cream,9,.003,4);
        }
      }
    }else{
      box(0,.015,w-.085,.307,.028,y,chrome,5);
      const count=Math.max(2,Math.floor((w-.109)/.222));
      const type=f.rings?['Sprinkle doughnut','Glazed doughnut','Chocolate frosted doughnut'][row%3]:
        f.bagels?(row%2?'Everything bagel':'Bagel'):f.bakery==='cookies'?'cookie':
        f.bakery==='buns'?['Pineapple bun','Egg tart','Roast pork bun'][row]:
        f.bakery==='dulce'?(row===1?'Chocolate concha':'Concha'):row?'Loaf':'croissant';
      for(let j=0;j<count;j++){
        if(row===0 && bay%2 && j===0)continue;
        const x=(j+.5-count*.5)*(w-.108)/count;
        const layers=f.bagels?3:1;
        for(let k=0;k<layers;k++){
          const scale=f.bagels?1.148:1;
          pastry(m,(u,v,h)=>point(x+scale*u-.009*k,v+.065,y+.03+h*scale+k*.053),type);
        }
      }
    }
  }
  box(0,0,w,.385,.09,1.925,f.wood,1);
  box(0,.191,w,.016,.023,1.973,trim,5);
}

// Arched, brick-lined opening on the wood-fired bagel oven.
function hearth(m,t){
  const {width:w,box,point,rod}=fixtureFrame(m,t);
  box(0,0,w,.713,1.978,0,0x8f4b34,1);
  box(0,.36,w-.048,.043,1.317,.557,0xbe6e43);
  for(let j=0;j<13;j++)box(0,.383,w-.047,.012,.011,.601+j*.1,0x885338);
  const arch=(angle,r,y=.4)=>point(r*Math.cos(angle),y,1.021+r*Math.sin(angle));
  for(let k=0;k<13;k++){
    const a=k*Math.PI/13,b=(k+1)*Math.PI/13;
    m.quad(arch(a,.345),arch(a,.433),arch(b,.433),arch(b,.345),k%3?0xecbe83:0xbb7c48);
    m.quad(arch(a,.004),arch(a,.346),arch(b,.346),arch(b,.004),0x271611);
    rod([.344*Math.cos(a),.403,1.021+.344*Math.sin(a)],[.433*Math.cos(a),.403,1.021+.433*Math.sin(a)],.006,0x68311b,1);
  }
  box(0,.362,w+.028,.189,.049,.976,ink,5);
  box(0,.418,.614,.087,.017,1.023,0xff9041,7);
  for(let j=0;j<7;j++){
    const x=(j-3)*.076;
    rod([x,.429,1.042],[x+.063,.43,1.076],.014,0xb15120,9,.024,6);
  }
  box(0,.391,.676,.049,.293,.409,ink,5);
  for(let j=0;j<10;j++){
    const x=(j-4.5)*.063;
    for(let k=0;k<3;k++)rod([x,.221,.455+k*.063],[x,.437+.018*Math.sin(j),.455+k*.063],.031,0xbd8c53,1,.03,7);
  }
}

export function pastryLights(m,room){
  const {bar,modern,feature,accent,copper,ice}=room.finish;
  const {span,face:[da,db]}=bar;
  const count=Math.max(2,Math.round(span/1.496));
  const type=ice?'globe':modern?'school':copper?'pleat':'metal';
  for(let i=0;i<count;i++){
    const u=((i+.5)/count-.5)*span;
    if(!bar.sideBar&&room.board&&Math.abs(bar.a+u)<room.board.w*.5+.253)continue;
    const a=bar.a+db*u-da*.817,b=bar.b-da*u-db*.817;
    hangingLamp(m,a,b,2.274+.059*(modern&&i%2),type,feature,accent);
  }
  if(!bar.sideBar&&bar.b>2.67){
    const x=room.width*.5-.902;
    for(const s of [-1,1])for(let b=1.652;b<bar.b-.997;b+=2.65)
      hangingLamp(m,s*x,b,2.356,type,feature,accent);
  }
}

function packageRow(m,frame,x,v,y,width,f,seed){
  const {box,print,point}=frame;
  const n=Math.floor(width/.163),pitch=width/n;
  for(let i=0;i<n;i++){
    const u=x+pitch*(i+.5-n*.5);
    const h=.195+.043*((i+seed)%4)/3;
    const tile=12+(Math.floor(i/3)+seed)%4;
    const paper=i%4?f.top:cream;
    box(u,v,pitch-.012,.099,h,y,paper);
    const front=v+.051;
    print(u,front,y+.024,pitch-.015,.147,tile);
    frame.box(u,v,pitch-.019,.103,.017,y+h-.015,f.feature,6);
    // A folded paper top rather than a rectangular sealed carton.
    for(const s of [-1,1]){
      const edge=v+s*.048;
      const a=pitch/2-.006,b=pitch/2-.014;
      m.quad(point(u-a,edge,y+h),point(u+a,edge,y+h),point(u+b,v,y+h+.027),point(u-b,v,y+h+.027),paper);
    }
  }
}

function sundries(m,t,f){
  const frame=fixtureFrame(m,t),{box,width:w,depth:d,rod,lathe,print}=frame;
  const island=t.shape==='marketTable';
  const y=t.h;
  const trim=f.modern||f.ice?chrome:f.accent;
  const doors=Math.max(1,Math.floor(w/.744));
  box(0,0,w-.134,d-.112,.126,0,ink);
  box(0,0,w-.096,d-.08,y-.137,.092,f.wood,1);
  for(const side of island?[-1,1]:[1]){
    const v=side*(d/2-.021);
    for(let i=0;i<doors;i++){
      const x=(i+.5-doors*.5)*w/doors;
      box(x,v,w/doors-.073,.049,y-.224,.133,f.feature,1);
      box(x,v+side*.026,w/doors-.103,.013,y-.266,.154,f.wood,1);
      rod([x-.071,v+side*.049,y-.171],[x+.071,v+side*.049,y-.171],.012,trim);
    }
  }
  for(const s of [-1,1])box(s*(w*.5-.039),0,.038,d-.08,y-.152,.117,f.feature,1);
  box(0,0,w,.009+d,.066,y-.073,trim,5);
  box(0,0,w+.024,d+.027,.041,y-.042,f.top,2);
  if(!island){
    box(0,-.209,w,.038,1.12,y,f.wood,1);
    box(0,-.178,w-.058,.041,1.02,y+.043,f.feature);
    for(const h of [.52,1.04])box(0,-.027,w-.018,.406,.037,y+h,trim,5);
    packageRow(m,frame,0,.037,y+.557,w-.15,f,t.more.seed);
    box(0,.035,w-.124,.025,.013,y+1.023,0xffdfa3,7);
    const compact=w<2.12;
    const count=compact?2:3;
    for(let i=0;i<count;i++){
      const x=-w/2+.218+i*.254;
      if(f.ice){
        lathe(x,.071,[[y,.094],[y+.023,.11],[y+.278,.107],[y+.319,.075]],flavor[(i+1)*2],9);
        lathe(x,.071,[[y+.31,.099],[y+.334,.103],[y+.371,.012]],chrome,5);
        box(x,.178,.134,.004,.049,y+.087,cream);
      }else{
        box(x,.036,.2,.286,.039,y,ink,5);
        lathe(x,.015,[[y+.044,.089],[y+.085,.105],[y+.33,.107],[y+.364,.081]],chrome,5);
        lathe(x,.015,[[y+.338,.109],[y+.377,.104],[y+.401,.04]],ink,5);
        lathe(x,.015,[[y+.142,.111],[y+.288,.111]],i%2?f.feature:f.wood,1);
        rod([x,.081,y+.115],[x,.166,y+.117],.013,chrome,5);
        box(x,.154,.052,.047,.021,y+.141,ink);
        print(x,.128,y+.157,.09,.109,f.tiles[i%4]);
      }
    }
    for(let i=0;i<(compact?2:4);i++){
      const x=w*.5-.124-i*.149;
      for(let j=0;j<7-(i%3);j++){
        const h=y+j*.035;
        lathe(x,.068,[[h,.033],[h+.104,.05]],i%2?f.feature:f.top,6,9);
        lathe(x,.068,[[h+.098,.052],[h+.107,.052]],cream,6,9);
      }
    }
    return;
  }
  const center=w*.5-.275;
  if(f.ice||f.modern){
    // Toppings in little pots on a two-step riser and take-home packets.
    box(-.212,0,w-.552,.412,.112,y,f.feature,1);
    packageRow(m,frame,-.221,.116,y+.113,w-.688,f,t.more.seed);
    for(let i=0;i<5;i++){
      const x=(i-2)*.256-.216;
      lathe(x,-.267,[[y,.091],[y+.126,.114],[y+.159,.11]],chrome,5,10);
      lathe(x,-.267,[[y+.154,.106],[y+.177,.093],[y+.195,.041]],flavor[(t.more.seed+i)%7],9,10);
      rod([x,-.268,y+.183],[x+.084,-.369,y+.289],.009,chrome,5);
    }
  }else{
    const tray=(x,z,span,kind)=>{
      box(x,z,span,.374,.023,y,f.wood,1);
      box(x,z,span-.016,.356,.009,y+.024,cream);
      const count=Math.floor(span/.194);
      for(let j=0;j<count;j++)for(let k=0;k<2;k++){
        const a=x+(j+.5-count*.5)*(span-.04)/count;
        pastry(m,(u,v,h)=>frame.point(a+u,z+v+(k-.5)*.155,y+.032+h),kind);
      }
      for(const s of [-1,1]){
        box(x+s*span/2,z,.024,.369,.084,y,f.wood,1);
        box(x,z+s*.181,span,.024,.052,y,f.wood,1);
      }
    };
    for(const i of [-1,1])for(const j of [-1,1]){
      const run=(w-.651)/2;
      const kind=f.bagels?i>0?'Everything bagel':'Bagel':i>0?j>0?'Loaf':'Black and white cookie':j>0?'croissant':'Cannoli';
      tray(i*(run*.5+.022)-.245,j*.204,run,kind);
    }
  }
  box(center,0,.31,.282,.023,y,trim,5);
  rod([center,0,y],[center,0,y+.584],.018,trim,5);
  box(center,0,.386,.033,.384,y+.36,f.wood,1);
  print(center,.021,y+.377,.352,.346,f.tiles[0]);
  for(let i=0;i<6;i++)box(center,-.14,.275,.296,.012,y+.023+i*.013,i%2?cream:f.top);
}

export function bakeryFixture(m,t,room){
  const f=room.finish;
  if(t.shape==='condimentBar'||t.shape==='marketTable')sundries(m,t,f);
  else if(t.shape==='gelatoWell')coldWell(m,t);
  else if(t.shape==='breadrack')breadWall(m,t,f);
  else if(t.shape==='rackOven' && f.bakery==='hearth')hearth(m,t);
  else if(t.cafeSet){
    m.rounded(t.a,t.b,t.w,t.d,.046,t.h-.046,.104,f.top,2);
    m.rounded(t.a,t.b,t.w+.007,t.d+.007,.019,t.h-.057,.104,f.accent,5);
    m.lathe(t.a,t.b,[[0,.239],[.04,.226],[.078,.055],[.656,.039],[.683,.163]],f.fountain?chrome:ink,5);
    m.rigid(t.b+.084,()=>bakeryTableSupplies(m,t,f));
  }else return false;
  return true;
}
