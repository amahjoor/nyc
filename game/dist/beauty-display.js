import {fixtureFrame} from './room-model.js';
import {displayCase} from './trade-cases.js';
import {station} from './salon-detail.js';

const black=0x262126,brass=0xd6ab70,ivory=0xeee3d1;
const lips=[0x84313b,0xb14854,0xa4564d,0xbe4146,0xd4816f,0x88305b,0xad2535,0xe49c93];
const scents=[0xd59746,0xdba990,0x4e6f69,0xcca377,0xc06f5b,0x938b9d];
const bath=[0xebe1ce,0xabaf93,0xd4ac95,0xa66b49,0xbdb29c];
const pick=(list,k)=>list[k%list.length];

function flacon(f,u,v,y,k){
  const tall=k%2,h=tall?.141:.099,cap=k%3?black:brass,w=tall?.066:.094;
  if(k%3===0)f.lathe(u,v,[[y,.034],[y+.011,.043],[y+h-.016,.043],[y+h,.024]],pick(scents,k),10,9);
  else f.rounded(u,v,w,.065,h,y,.012,pick(scents,k),10);
  f.lathe(u,v,[[y+h,.016],[y+h+.016,.016]],brass,5,7);
  f.lathe(u,v,[[y+h+.016,.026],[y+h+.051,.026]],cap,5,8);
  const z=v+(k%3?.033:.044);
  f.label(u,z,w*.672,.043,y+.035,ivory);
  f.label(u,z+.002,w*.412,.004,y+.061,cap);
  f.label(u,z+.002,w*.26,.002,y+.052,black);
}

function pump(f,u,v,y,k){
  const tall=k%2?.177:.144;
  f.lathe(u,v,[[y,.037],[y+tall-.018,.037],[y+tall,.017]],pick(bath,k),6,8);
  f.lathe(u,v,[[y+tall,.014],[y+tall+.034,.014]],black,6,7);
  f.box(u+.014,v,.051,.013,.009,y+tall+.034,black);
  f.label(u,v+.0375,.044,.062,y+.04,ivory);
  for(let i=0;i<3;i++)f.label(u,v+.039,.032-i*.006,i?.002:.01,y+.08-i*.009,0x5c554e);
}

// Capped stock on the underlit wall. Save the turned neck, atomiser,
// rounded glass and individual brand marks for the testers within reach.
function boxedBottle(f,u,v,y,k,skin){
  const tall=skin?.185:.12;
  const color=pick(skin?bath:scents,k);
  if(skin)f.lathe(u,v,[[y,.037],[y+tall,.037]],color,6,6);
  else f.box(u,v,.082,.074,tall,y,color,10);
  f.box(u,v,.046,.046,.038,y+tall,skin?ivory:black,5);
  f.label(u,v+.038,.051,.057,y+.033,k%2?ivory:brass);
}

function lipstick(f,u,v,y,k){
  f.lathe(u,v,[[y,.014],[y+.059,.014]],black,6,7);
  f.lathe(u,v,[[y+.059,.012],[y+.082,.012]],brass,5,7);
  f.lathe(u,v,[[y+.082,.01],[y+.101,.01],[y+.11,.006]],pick(lips,k),6,7);
}

function palette(f,u,v,y,k){
  f.box(u,v,.219,.16,.025,y,black,6);
  f.box(u,v-.074,.218,.011,.147,y+.021,black,6);
  f.box(u,v-.067,.197,.004,.123,y+.034,0xb9b6b8,5);
  for(let i=0;i<6;i++)f.lathe(u+(i%3-1)*.067,v+(i<3?-.029:.043),
    [[y+.024,.029],[y+.03,.029]],pick(lips,i+k),3,8);
}

function vanity(f,side){
  const x=side*(f.width*.5-.124);
  f.lathe(x,-.006,[[.979,.052],[1.104,.057],[1.111,.048],[1.093,.043]],brass,5,10);
  for(let i=0;i<5;i++){
    const s=i-2,v=(i%2-.5)*.041,p=t=>[x+s*(.016+t*.025),v,1.077+t*(.098+.021*(i%2))];
    f.rod(p(0),p(.93),.008,black,6);
    f.rod(p(.91),p(1.1),.009,brass,5,.015);
    f.rod(p(1.1),p(1.43),.015,0x966044,3,.021);
    f.rod(p(1.43),p(1.55),.021,0xd7af8f,3,.011);
  }
  palette(f,-x*.531,.048,.979,4);
  for(let i=0;i<4;i++)lipstick(f,side*(.016+i*.043),.076,.979,i);
}

// A mixture of products with visible volume and packages behind. The
// monochrome family of each bay follows the stock of this address.
function displayBay(f,t,finish){
  const {box,width:w,depth:d}=f,{bay,seed}=t.more;
  const skin=finish.beauty==='skin',colour=finish.beauty==='colour';
  const pack=skin?bath:colour?lips:scents;
  box(0,-d/2+.024,w,.048,t.h,0,finish.feature,1);
  box(0,0,w-.062,d-.051,.096,.012,black,1);
  box(0,0,w-.014,d,.511,.108,t.color,1);
  for(const s of [-1,1]){
    box(s*(w/2-.021),0,.037,d,1.526,.59,finish.wood,1);
    box(s*(w*.5-.021),d*.5,.015,.011,1.497,.61,finish.accent,5);
    box(s*w*.236,d*.5,.132,.02,.015,.512,brass,5);
  }
  for(let i=0;i<5;i++){
    const up=.635+i*.362;
    box(0,0,w,d,.032,up-.032,skin?t.color:ivory,skin?1:2);
    box(0,d*.5,w-.012,.012,.012,up-.031,finish.accent,5);
    box(0,d*.5-.064,w-.095,.018,.007,up-.038,0xffefdc,7);
    if(i===4)break;
    const n=Math.min(13,Math.floor((w-.116)/.124)),pitch=(w-.113)/n;
    for(let j=0;j<n;j++){
      const k=seed+bay+i*5+Math.floor(j/4);
      const x=(j+.5-n/2)*pitch,h=.142+(k%5)*.028;
      box(x,-.074,pitch*.926,.109,h,up,k%4?pick(pack,k):ivory,0);
      f.label(x,-.018,pitch*.58,.042,up+h-.073,k%4?ivory:pick(pack,k));
      if(j%3===0 && i%2===bay%2){
        if(skin)pump(f,x,.079,up,k);
        else if(colour)lipstick(f,x,.079,up,k);
        else flacon(f,x,.079,up,k);
      }
    }
  }
}

function testers(m,f,t,finish){
  const reverse=fixtureFrame(m,{...t,face:t.face.map(v=>-v)});
  const {width:w,depth:d,box,rounded}=f;
  const {line,seed}=t.more;
  const h=t.h;
  rounded(0,0,w-.109,d-.093,.086,.006,.076,finish.feature,5);
  rounded(0,0,w-.053,d-.061,h-.143,.083,.135,t.color,1);
  rounded(0,0,w-.041,d-.04,.017,h-.069,.11,finish.accent,5);
  rounded(0,0,w,d,.056,h-.056,.112,ivory,2);
  const n=Math.max(1,Math.floor((w-.132)/.429)),step=(w-.16)/n;
  for(let i=0;i<n;i++){
    const x=(i+.5-n/2)*step,k=seed+i;
    for(const s of [-1,1]){
      const wide=step-.016;
      box(x,.142*s,wide,.213,.022,h,finish.accent,5);
      box(x,.142*s,wide-.012,.208,.009,h+.022,finish.feature,3);
      const view=s===1?f:reverse;
      if(line==='colour' && (i%2===0)===(s>0))palette(view,s*x,.141,h+.031,k);
      else{
        const stock=line==='skin'?pump:line==='colour'?lipstick:flacon;
        const count=Math.floor((wide-.029)/(stock===lipstick?.072:.137));
        for(let j=0;j<count;j++)stock(view,s*x+(j+.5-count/2)*(wide-.03)/count,.143,h+.031,k+j);
      }
    }
  }
}

function fragranceCase(m,f,t,finish){
  const h=t.h-.314;
  f.box(0,0,f.width-.072,f.depth-.066,.018,h-.018,t.more.felt,3);
  const n=Math.floor((f.width-.1)/.166);
  for(let i=0;i<n;i++){
    const x=(i+.5-n*.5)*(f.width-.117)/n;
    f.box(x,-.104,.148,.17,.188,h,finish.feature,1);
    f.label(x,-.018,.117,.101,h+.045,finish.ink);
    flacon(f,x,.076,h,t.more.seed+i);
  }
}

export function beautyFixture(m,t,room,glass){
  const f=fixtureFrame(m,t);
  switch(t.shape){
    case 'stylingStation':station(m,t,vanity);break;
    case 'testerBar':testers(m,f,t,room.finish);break;
    case 'beautyShelf':displayBay(f,t,room.finish);break;
    case 'showcase':displayCase(m,t,room.finish,glass,fragranceCase);break;
    case 'scentRail':
      for(let i=0;i<2;i++){
        const up=t.y+i*.32;
        f.box(0,0,f.width,f.depth,.035,up,t.color,1);
        f.box(0,.06,f.width-.06,.03,.008,up-.008,0xffe6bd,7);
        const n=Math.floor(f.width/.178);
        for(let j=0;j<n;j++){
          const x=(j+.5-n/2)*f.width/n;
          boxedBottle(f,x,0,up+.035,j+i,room.finish.beauty==='skin');
        }
      }
      break;
    default:return false;
  }
  return true;
}
