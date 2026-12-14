import {vase} from './house-plants.js';
import {fixtureFrame} from './room-model.js';
import {coverInk,spineInk,labelInk} from './book-model.js';
import {readingDesk,deskBook} from './reading-room.js';

const brass=0xc5904d,steel=0x343633,black=0x211b17,ivory=0xffefd0,white=0xffffff;
const signs=[-1,1],quad=[0,1,2,0,2,3];
function print(m,a,b,c,d,area,color=white){
  const [l,u,r,v]=area;
  m.indexed({position:[...a,...b,...c,...d],uv:[l,u,r,u,r,v,l,v],print:'full'},quad,(x,z,y)=>[x,z,y],()=>[color,0]);
}

// A cover can face the aisle, recline on an easel or turn all the way
// onto its back. The spine and fore edge remain on their proper sides.
function volume(m,f,u,v,base,id,h,angle,thickness=.032,lean=0){
  const w=h*.634,s=Math.sin(angle),c=Math.cos(angle),t=thickness;
  const p=(x,y,z)=>f.point(u-m.right*(x+y*lean),v-y*s+z*c,base+y*c+z*s);
  const a=p(-w/2,0,t),b=p(w/2,0,t),d=p(-w/2,h,t),e=p(w/2,h,t);
  const l=p(-w/2,0,0),r=p(w/2,0,0),k=p(-w/2,h,0),j=p(w/2,h,0);
  print(m,a,b,e,d,coverInk(id));
  print(m,l,a,d,k,spineInk(id));
  m.quad(b,r,j,e,0xe2c693);
  m.quad(d,e,j,k,0xf8e3c1);
  const x=w/2;
  if(c>.1){
    // A cloth back with a small copy of the jacket, like the turntable.
    m.quad(r,l,k,j,0x5b3a30);
    const p0=(x,y)=>p(x,y,-.0009);
    print(m,p0(x*.47,h*.29),p0(-x*.47,h*.29),p0(-x*.47,h*.76),p0(x*.47,h*.76),coverInk(id));
    m.quad(l,r,b,a,0xb6a390);
  }else{
    // On a pile the visible edge points down the aisle. The board wraps
    // around both sides of the block, with a thin line between signatures.
    let prev=0;
    for(const [next,color] of [[.087,0x593b2b],[.48,0xe6cfaa],[.513,0xbca68b],[.917,0xf0ddb3],[1,0x473227]]){
      m.quad(p(-x,0,t*prev),p(x,0,t*prev),p(x,0,t*next),p(-x,0,t*next),color);
      prev=next;
    }
    m.quad(r,l,k,j,0x65352b);
  }
}

// Keep each title a single printed quad. Book ends share a recessed
// backing, with just the two visible sides and the head of each block.
function subject(section,i){
  if(section===12||section===13)return 12+i%4;
  if(section===4||section===5)return 4+i%4;
  if(section===2||section>=8 && section<=11)return 8+i%4;
  if(section===0||section===1)return i%4;
  return i%16;
}
function shelf(m,f,rand,beg,end,back,base,height,section){
  let x=beg;
  const set=rand()<.57?Math.floor(rand()*5)+3:0;
  const series=Math.floor(rand()*16),accent=rand()>.5;
  const head=.714+rand()*.152;
  const extra=rand()>.66?Math.floor(4+rand()*6):-1;
  for(let i=0;x<end-.018;i++){
    const grouped=i<set;
    const id=grouped?32+subject(section,series+i):subject(section,Math.floor(rand()*16))+16*Math.floor(rand()*3);
    const w=Math.min(.029+rand()*.035,end-x);
    const h=height*(grouped?head:.613+rand()*.336);
    const depth=back+.167+(grouped?.044:rand()*.069);
    const gap=i===extra&&end-x>.139?.064:0;
    const lean=gap?.053:0;
    const a=x+.001,b=x+w-.0007;
    const p=(x,d,y)=>f.point(-m.right*x,d,base+y);
    const l=p(a,depth,0),r=p(b,depth,0),k=p(a+lean,depth,h),j=p(b+lean,depth,h);
    const y=depth-.167;
    print(m,l,r,j,k,spineInk(id),grouped&&accent?0xfbf4e7:0xede1d4);
    m.quad(k,j,p(b+lean,y,h),p(a+lean,y,h),0xd9c29b);
    m.quad(p(a,y,0),l,k,p(a+lean,y,h),0x683a2a);
    m.quad(r,p(b,y,0),p(b+lean,y,h),j,0x463129);
    x+=w+gap;
  }
}

function plaque(m,f,u,v,y,w,id,edge=brass){
  const h=w/4;
  f.box(u,v,w+.017,.017,h+.017,y-.008,edge,5);
  const p=(a,h)=>f.point(u-a*m.right,v+.0092,h);
  print(m,p(-w/2,y),p(w/2,y),p(w/2,y+h),p(-w/2,y+h),labelInk(id));
}

function rollingLadder(f,u,v,h,w){
  const {box,rod,lathe}=f;
  rod([-w*.5,v+.076,h],[w*.5,v+.076,h],.012,brass);
  const x=y=>v+.462-y*.388/h;
  for(const s of signs){
    const a=u+s*.253;
    rod([a,x(.06),.06],[a,x(h),h],.034,0x864623,1,.021,8);
    rod([a-.02,x(h),h],[a+.02,x(h),h],.036,brass);
    rod([a-.022,x(.043),.043],[a+.022,x(.043),.043],.043,black,4,.043,10);
    lathe(a,x(.09),[[.048,.032],[.139,.034]],brass,5,8);
    rod([a,x(h*.4),h*.4],[a,x(h*.4)+.103,h*.49],.011,brass);
    rod([a,x(h*.4)+.103,h*.49],[a,x(h*.66)+.103,h*.75],.011,brass);
    rod([a,x(h*.66)+.103,h*.75],[a,x(h*.84),h*.84],.011,brass);
  }
  const steps=Math.floor(h/.284);
  for(let j=0;j<steps;j++){
    const y=h*(j+.789)/steps;
    box(u,x(y),.498,.127,.029,y,0xad7041,1);
    box(u,x(y)+.062,.503,.007,.019,y,brass,5);
  }
}

// Alternate face-out editions with runs of spines. The gaps, individual
// books and sections all stay put on subsequent visits.
function bay(m,t,finish){
  const f=fixtureFrame(m,t),{box,point,width:w,depth:d}=f,h=t.h;
  const base=-d/2,depth=Math.min(d,.362),edge=base+depth,mid=base+depth/2;
  const {wood,classic,bookshop,sections,accent}=finish;
  const metal=bookshop==='stacks',gallery=bookshop==='gallery';
  const trim=metal?steel:wood;
  let state=(finish.seed+Math.imul(160037,t.batch))>>>0;
  const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const count=Math.max(2,Math.round((h-.181)/(gallery?.373:.347))),pitch=(h-.178)/count;
  const section=sections[(t.batch+finish.seed)%sections.length];
  box(0,base+.015,w-.04,.029,h-.09,.04,classic?0x332014:0x544133,1);
  box(0,mid,w-.04,depth-.033,.101,0,trim,1);
  for(const s of signs){
    const u=(w*.5-.022)*s;
    box(u,mid,.044,depth,h-.052,.046,trim,1);
    box(u,edge,.048,.018,h-.145,.074,trim,1);
    if(classic){
      box(u,edge+.012,.022,.008,h-.29,.152,0xae6633,1);
      for(const y of [.065,h-.164])box(u,edge,.061,.054,.086,y,wood,1);
    }
  }
  for(let j=0;j<count;j++){
    const y=.089+j*pitch;
    box(0,mid,w-.081,depth,.027,y,wood,1);
    box(0,edge,w-.082,.018,.029,y,trim,1);
    const facing=t.selection?j===Math.min(2,count-1):gallery||j===Math.min(3,count-1)||(j===1&&rand()>.46);
    const height=pitch-.029;
    const from=-w/2+.054,to=w/2-.054;
    if(facing){
      const n=t.selection?4:gallery?Math.max(2,Math.floor((w-.128)/.305)):1+Math.floor(rand()*2);
      const tall=Math.min(height*.91,(to-from)/n*1.314);
      const gap=t.selection||gallery?(to-from)/n:tall*.76;
      const left=t.selection||gallery?from:from+(to-from-n*gap)*(.19+rand()*.63);
      for(let i=0;i<n;i++){
        const offset=t.batch+finish.seed+i+j*3;
        const id=t.selection?t.selection[i]:subject(section,offset)+16*((i+j+t.batch)%2);
        const u=-m.right*(left+(i+.5)*gap);
        volume(m,f,u,edge-.067,y+.027,id,tall,.263,.026);
        box(u,edge-.141,tall*.43,.025,.124,y+.027,0x3d2b21);
      }
      shelf(m,f,rand,from,left,base+.067,y+.027,height,section);
      shelf(m,f,rand,left+n*gap,to,base+.067,y+.027,height,section);
    }else shelf(m,f,rand,from,to,base+.067,y+.027,height,section);
    if(j===Math.min(3,count-1))plaque(m,f,t.ladder?-w*.252:0,edge+.018,y-.027,Math.min(w*.388,.422),section,metal?accent:brass);
  }
  box(0,mid,w,depth+.04,.044,h-.091,trim,1);
  box(0,mid,w+.006,depth+.047,.047,h-.047,trim,1);
  if(classic)box(0,edge+.027,w,.009,.005,h-.055,brass,5);
  if(t.poster){
    const id=(bookshop==='picture'?12:8)+(t.batch+finish.seed)%4;
    box(0,base+.018,.734,.037,1.094,1.757,classic?wood:steel,1);
    box(0,base+.043,.713,.018,1.067,1.77,ivory);
    const p=(x,y)=>point(-m.right*x,base+.055,y);
    print(m,p(-.302,1.829),p(.302,1.829),p(.302,2.781),p(-.302,2.781),coverInk(id));
  }
  if(t.entrance)endcap(m,t,finish,-1);
  if(t.exit)endcap(m,t,finish,1);
  if(t.ladder)rollingLadder(f,.151,edge,h-.094,w);
}


function endcap(m,t,finish,way){
  const f=fixtureFrame(m,{a:0,b:t.b+t.d*.5*way,w:.685,d:.15,face:[0,way]});
  const {box,rod}=f;
  box(0,.016,.682,.024,t.h-.064,.042,finish.feature);
  plaque(m,f,0,.041,t.h-.177,.501,way<0?15:6);
  const count=t.h>1.49?3:2;
  for(let j=0;j<count;j++){
    const y=.174+j*.434;
    box(0,.092,.674,.142,.029,y-.029,finish.wood,1);
    for(const s of signs){
      const id=(finish.seed+3*j+(s<0?7:14)+(way<0?0:4))%32;
      volume(m,f,s*.157,.124,y,id,.362,.179,.046);
      rod([s*.324,.026,y+.045],[s*.324,.177,y+.045],.006,brass);
    }
    rod([-.324,.177,y+.045],[.324,.177,y+.045],.006,brass);
  }
}

function studyArea(m,t,room){
  const {finish:f}=room,side=Math.sign(t.a);
  readingDesk(m,t,f);
  if(f.bookshop==='cafe'){
    const desk=fixtureFrame(m,t),u=-side*.249,v=-.242,h=t.h;
    desk.lathe(u,v,[[h,.066],[h+.01,.079],[h+.014,.078],[h+.007,.043]],ivory,6);
    desk.lathe(u,v,[[h+.007,.029],[h+.018,.037],[h+.068,.048],[h+.076,.046],[h+.076,.041],[h+.052,.04]],ivory,6);
    desk.lathe(u,v,[[h+.058,.041],[h+.063,.041]],0x69351c,6);
    desk.lathe(u,v,[[h+.063,.037],[h+.064,.039]],0xd6a467,6);
    for(let k=0;k<9;k++){
      const p=a=>[u+(.041+.029*Math.sin(a*Math.PI))*side,v,h+.046+.021*Math.cos(a*Math.PI)];
      desk.rod(p(k/9),p((k+1)/9),.0051,ivory,6);
    }
  }else if(f.classic)vase(m,t.a+side*.57,t.b+.252,t.h,.113);
  if(!t.event)return;
  const frame=fixtureFrame(m,{a:side*(room.width/2-.036),b:t.b,w:.15,d:2,face:[-side,0]});
  const {box,point}=frame;
  for(const s of signs){
    box(s*.487,0,.039,.052,1.193,1.435,f.wood,1);
    box(0,0,1.018,.052,.038,2.028+s*.581,f.wood,1);
    const id=f.featured[t.event==='club'?(s>0?1:3):s>0?0:2];
    const offset=s*.779;
    box(offset,0,.413,.047,.624,1.756,f.wood,1);
    box(offset,.024,.386,.011,.598,1.769,ivory);
    const p=(x,y)=>point(offset-m.right*x,.031,2.068+y);
    print(m,p(-.168,-.265),p(.168,-.265),p(.168,.265),p(-.168,.265),coverInk(id));
  }
  frame.rod([0,.023,2.559],[0,.216,2.705],.013,brass);
  frame.rod([-.314,.216,2.692],[.314,.216,2.692],.044,brass,5,.044,10);
  box(0,.207,.577,.054,.007,2.649,ivory,7);
}

function bookTable(m,t,finish){
  const f=fixtureFrame(m,t),{box,rod,depth:d,width:w}=f,h=t.h;
  const metal=t.wheels||finish.bookshop==='stacks',rim=metal?steel:finish.wood;
  box(0,0,w,d,.067,h-.067,finish.wood,1);
  box(0,0,w-.031,d-.028,.008,h-.077,metal?finish.feature:brass,5);
  for(const s of signs){
    const a=(w/2-.064)*s;
    if(metal)rod([a,-d/2+.05,h+.031],[a,d/2-.05,h+.031],.017,steel);
    for(const k of signs){
      const b=(d/2-.064)*k;
      if(metal){
        rod([a,b,.075],[a,b,h+.031],.021,steel);
        rod([a-.022,b,.054],[a+.022,b,.054],.054,black,4,.054,10);
      }else{
        f.lathe(a,b,[[0,.045],[.036,.054],[.063,.041],[.164,.042],[.217,.061],[.249,.044],[h-.062,.063]],rim,1,8);
        f.lathe(a,b,[[.011,.053],[.035,.056]],brass,5,8);
      }
    }
    box(0,s*(d/2-.062),w-.118,.026,.104,h-.178,rim,1);
  }
  box(0,0,w-.111,d-.111,.038,.168,rim,1);
  for(const s of signs){
    const n=Math.floor((w-.179)/.185);
    for(let j=0;j<n;j++){
      const id=t.selection[j%4]%16+16*((j+(s>0?1:2))%3);
      const u=(j-(n-1)*.5)*.184;
      volume(m,f,u,s*d*.348,.206,id,.241,.071,.044);
    }
  }
  const gap=(w-.117)/4,scale=Math.min(.349,gap*1.203);
  for(const [i,id] of t.selection.entries()){
    const u=-m.right*gap*(i-1.5);
    const count=2+((id+i*3)%5);
    const z=Math.min(d*.411,.348),rear=-d*.097;
    for(let j=0;j<count;j++){
      const offset=.009*Math.cos(i*1.372+1.93*j);
      volume(m,f,u+offset,z+offset,h+.037*j,id,scale,Math.PI/2,.036);
    }
    const lift=.046+(count%3)*.045;
    box(u,rear-.122,scale*.706,.219,lift,h,rim,1);
    box(u,rear-.011,scale*.713,.017,.015,h+lift,brass,5);
    rod([u,rear-.176,h+lift],[u,rear-.09,h+lift+scale*.61],.009,brass);
    volume(m,f,u,rear-.046,h+lift,id,scale,.231,.037);
  }
  plaque(m,f,0,d*.5+.009,h-.105,Math.min(w*.457,.517),t.wheels?15:14);
}

function nook(m,t,finish){
  const f=fixtureFrame(m,t),{width:w,depth:d,box,rounded,point,rod}=f;
  const {wood,accent,feature}=finish;
  const r=Math.min(.725,w*.449),y=t.h-r-.118;
  box(0,-d/2+.047,w,.083,t.h,0,feature);
  box(0,0,w,d,.291,0,wood,1);
  rounded(0,0,w-.096,d-.021,.109,.293,.086,accent,11);
  for(const s of signs){
    box(s*(w/2+r)/2,0,w/2-r,d,y,0,wood,1);
    rounded(s*(r-.151),-.064,.217,.425,.321,.391,.073,s>0?ivory:finish.second,11);
    box(s*(r-.077),-d*.429,.169,.143,y-.144,.116,wood,1);
    rod([s*r,d*.5,.274],[s*r,d*.5,y],.019,accent);
  }
  const n=26;
  // A real barrel vault, with a separate painted bead on its lip.
  for(let j=0;j<n;j++){
    const a=j*Math.PI/n,b=(j+1)*Math.PI/n;
    const p=(angle,z)=>point(r*Math.cos(angle),z,y+r*Math.sin(angle));
    const top=angle=>point(r*Math.cos(angle),d/2,t.h);
    m.quad(p(a,-d/2),p(b,-d/2),p(b,d/2),p(a,d/2),finish.second);
    m.quad(p(a,d/2),p(b,d/2),top(b),top(a),wood,1);
    m.rod(p(a,d/2),p(b,d/2),.019,accent);
  }
  for(const s of signs)box(s*(w/2+r)/2,0,w/2-r,d,t.h-y,y,wood,1);
  box(0,0,w,d,.031,t.h-.018,wood,1);
  deskBook(m,f,.116,.066,.406,ivory,true);
  const h=Math.min(.684,r*1.167);
  const p=(x,z)=>point(-m.right*x,-d/2+.092,z);
  print(m,p(-h*.317,.877),p(h*.317,.877),p(h*.317,.877+h),p(-h*.317,.877+h),coverInk(14));
}

function counter(m,t,finish){
  const f=fixtureFrame(m,t),{width:w,depth:d,box}=f,h=t.h;
  const {feature,wood,accent}=finish;
  box(0,0,w-.178,d-.088,.074,0,black);
  box(0,0,w-.093,d-.079,h-.137,.071,feature);
  box(0,0,w,d,.068,h-.068,wood,1);
  box(0,0,w-.019,d-.017,.012,h-.073,brass,5);
  const n=Math.max(2,Math.round(w/.617));
  for(let j=0;j<n;j++){
    const x=(j+.5-n*.5)*(w-.114)/n,gap=(w-.114)/n;
    box(x,d*.5-.034,gap-.036,.026,h-.167,.082,wood,1);
    box(x,d*.5-.022,gap-.091,.017,h-.249,.126,feature);
    box(x,d*.5-.016,gap-.107,.015,h-.261,.132,accent);
  }
}
export function bookFixture(m,t,room){
  if(t.counter==='books')counter(m,t,room.finish);
  else if(t.shape==='readingDesk')studyArea(m,t,room);
  else if(t.shape==='bookTable')bookTable(m,t,room.finish);
  else if(t.shape==='bookBay')bay(m,t,room.finish);
  else if(t.shape==='storyNook')nook(m,t,room.finish);
  else return false;
  return true;
}

export function bookshopDetails(m,room){
  const {width:w,depth:d,finish:f}=room;
  const track=f.bookshop==='gallery'||f.bookshop==='stacks';
  for(const s of signs){
    const edge=s*(w/2-.043);
    for(const h of [.041,2.933])m.box(edge,d/2,.058,d-.11,.081,h,f.wood,1);
    const x=s*w*.24;
    if(track){
      m.box(x,d/2,.068,d-.15,.054,2.991,steel,5);
      for(let b=.983;b<d-.462;b+=1.888){
        m.rod([x,b,3.02],[x,b,2.811],.018,steel);
        const p=[x+s*.202,b,2.664];
        m.rod([x,b,2.849],p,.068,steel,5,.093,12);
        m.rod(p,[x+s*.209,b,2.658],.081,ivory,7,.081,12);
      }
    }else for(let b=1.5;b<d-.21;b+=3){
      const globe=f.bookshop==='picture'||f.bookshop==='cafe';
      m.lathe(x,b,[[2.673,.021],[2.74,.012],[3.01,.012],[3.036,.074],[3.067,.074]],brass,5);
      if(globe){
        m.lathe(x,b,[[2.41,.046],[2.427,.089],[2.481,.142],[2.562,.168],[2.621,.154],[2.704,.079]],ivory,7,16);
        m.lathe(x,b,[[2.699,.089],[2.728,.089],[2.751,.023]],f.feature,5);
      }else{
        m.lathe(x,b,[[2.553,.212],[2.563,.209],[2.681,.083],[2.706,.047]],f.second,5,16);
        m.lathe(x,b,[[2.547,.215],[2.564,.213]],brass,5,16);
        m.lathe(x,b,[[2.529,.106],[2.538,.17],[2.55,.19]],ivory,7,16);
      }
    }
  }
  // The paneled wall between the two back cases carries the sign.
  for(const y of [1.797,2.774])m.box(0,d-.074,f.header+.103,.056,.033,y,f.wood,1);
}
