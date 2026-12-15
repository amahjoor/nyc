import {fixtureFrame} from './room-model.js';
import {clubSeat} from './upholstery.js';

const black=0x202225,alloy=0xbabfbe,paper=0xede7d8,steel=0x595d61;
const colors=[0x314444,0xa63833,0x9e7855,0x427587,0x33313a,0xc59d55];

function bottles(f,x,z,y,n,seed){
  for(let i=0;i<n;i++){
    const u=x+(i+.5-n*.5)*.068;
    f.lathe(u,z,[[y,.023],[y+.096,.023],[y+.114,.01]],colors[(i+seed)%colors.length],6,6);
    f.lathe(u,z,[[y+.114,.012],[y+.133,.012],[y+.148,.004]],black,6,6);
    f.label(u,z+.024,.031,.044,y+.027,paper);
  }
}

function trolley(f,x,z,h,body){
  f.box(x,z,.446,.506,.643,h-.691,body,5);
  f.rounded(x,z,.473,.553,.027,h-.051,.025,steel,5);
  f.box(x,z,.455,.525,.025,h-.025,alloy,5);
  for(let i=0;i<4;i++){
    const top=h-.205-i*.147;
    f.box(x,z+.25,.428,.023,.131,top,body,5);
    f.box(x,z+.267,.214,.03,.014,top+.082,alloy,5);
  }
  for(const s of [-1,1])for(const a of [-1,1]){
    const b=z+s*.196,t=x+a*.176;
    f.rod([t,b,.061],[t,b,h-.673],.013,steel);
    f.rod([t-.02,b,.047],[t+.02,b,.047],.046,black,4,.046,9);
  }
  bottles(f,x,z-.141,h,6,3);
  for(let i=0;i<3;i++)f.box(x+.012*i,z+.067,.26,.163,.01,h+i*.011,paper,3);
  f.rod([x-.117,z+.084,h+.039],[x+.044,z+.094,h+.039],.007,black);
}

// Split leather pads pivot around the hip and knee. Coordinates stay
// within the workstation footprint, including the rolling tray and stool.
function workroom(m,t,f,finish){
  const {point,rod,lathe,rounded}=f;
  const s=t.more.hand,x=-s*.257,c=t.color;
  lathe(x,0,[[0,.337],[.046,.327],[.064,.287],[.083,.102]],steel,5,15);
  lathe(x,0,[[.071,.092],[.317,.089],[.339,.065]],black,6);
  lathe(x,0,[[.326,.061],[.571,.061]],alloy,5);
  rounded(x,0,.484,.493,.097,.521,.076,steel,5);
  rounded(x,0,.622,.581,.142,.591,.084,c,12);
  function hinged(width,b1,y1,b2,y2,thick){
    const len=Math.hypot(b2-b1,y2-y1);
    const db=(y2-y1)/len,dy=(b1-b2)/len;
    const at=(u,v,j)=>point(x+u,b1+(b2-b1)*v+j*db,y1+(y2-y1)*v+j*dy);
    const ring=([j,o])=>{
      const w=width/2-o,z1=(.049+o)/len,z2=1-z1;
      return [[-w,z1],[-w+.053,o/len],[w-.053,o/len],[w,z1],[w,z2],[w-.053,1-o/len],[-w+.053,1-o/len],[-w,z2]].map(([u,v])=>at(u,v,j));
    };
    m.skin([[0,.038],[.023,0],[thick-.027,0],[thick,.031]].map(ring),c,12);
    m.skin([ring([.048,-.004]),ring([.054,-.004])],0x30252a,4,false);
  }
  hinged(.609,-.278,.587,-.814,1.173,.148);
  hinged(.389,-.808,1.167,-.981,1.365,.134);
  hinged(.536,.888,.462,.278,.587,.136);
  for(const a of [-1,1]){
    const arm=x+a*.307;
    rod([arm,-.211,.601],[arm,-.124,.861],.023,alloy);
    rod([arm,.181,.568],[arm,.197,.859],.022,alloy);
    rounded(arm,.057,.129,.457,.098,.824,.043,c,12);
    rod([arm,-.278,.638],[arm,-.785,1.181],.017,steel);
  }
  // Casters, height lever and swivel seat at the end of the chair.
  const u=s*.399,z=.74;
  lathe(u,z,[[.413,.184],[.483,.211],[.509,.19]],c,12,12);
  rod([u,z,.109],[u,z,.423],.029,alloy);
  for(let i=0;i<5;i++){
    const a=u+.211*Math.cos(i*Math.PI*.4),b=z+.211*Math.sin(i*Math.PI*.4);
    rod([u,z,.133],[a,b,.063],.019,steel);
    rod([a-.014,b,.034],[a+.014,b,.034],.033,black,4);
  }
  trolley(f,s*.488,-.102,.872,black);
  // Jointed task lamp with a luminous annulus and a hollow centre.
  const p1=[s*.697,-.749,1.024],p2=[s*.56,-.543,1.986],p3=[s*.022,-.435,1.785];
  lathe(p1[0],p1[1],[[0,.112],[.028,.114],[.063,.045]],black,5);
  rod([p1[0],p1[1],.054],p1,.021,alloy);
  for(const a of [-1,1]){
    const end=p=>[p[0]+.022*a,p[1],p[2]];
    rod(end(p1),end(p2),.009,black);rod(end(p2),end(p3),.011,black);
  }
  for(const p of [p1,p2,p3])rod([p[0],p[1]-.02,p[2]],[p[0],p[1]+.02,p[2]],.043,finish.accent);
  const ring=(rad,dh)=>Array.from({length:20},(_,i)=>{
    const x=rad*Math.cos(i*Math.PI*.1),z=rad*Math.sin(i*Math.PI*.1);
    return point(s*(x-.117),-.435+z,1.698+.43*x+dh);
  });
  m.skin([ring(.115,0),ring(.115,.04),ring(.157,.04),ring(.157,0)],black,5,false);
  m.skin([ring(.116,0),ring(.156,0)],0xffecda,7,false);
}

function portfolio(f,t){
  const h=t.h;
  f.rounded(0,0,f.width,f.depth,.067,h-.067,.047,t.color,1);
  for(const s of [-1,1])f.box(s*(f.width*.5-.068),0,.061,f.depth-.075,h-.067,0,t.color,1);
  f.box(0,0,.683,.315,.037,h,black,12);
  for(const s of [-1,1]){
    f.box(s*.157,0,.294,.286,.021,h+.037,paper);
    for(let i=0;i<4;i++){
      const x=s*.157+(i%2-.5)*.121,z=i<2?-.069:.069;
      f.lathe(x,z,[[h+.057,.044],[h+.061,.044]],colors[i],0,7);
      f.box(x,z,.023,.063,.003,h+.061,black);
    }
  }
  for(let i=0;i<3;i++)f.box(-.536+.007*i,.016*i,.201,.278,.026,h+.026*i,colors[i]);
}

export function inkFixture(m,t,room){
  const f=fixtureFrame(m,t),{box,width:w,depth:d}=f;
  switch(t.shape){
    case 'inkStation':workroom(m,t,f,room.finish);break;
    case 'inkTrolley':trolley(f,0,0,t.h,t.color);break;
    case 'inkConsult':portfolio(f,t);break;
    case 'bench':clubSeat(m,t);break;
    case 'inkRail':
      box(0,0,w,d,.789,0,t.color,1);
      for(let i=0;i<3;i++){
        const y=1.068+i*.323;
        box(0,0,w,d,.033,y-.033,t.color,1);
        box(0,.092,w-.073,.018,.007,y-.041,0xffebcc,7);
        const n=Math.max(1,Math.floor(w/.964));
        for(let j=0;j<n;j++){
          const x=(j+.5-n*.5)*w/n;
          bottles(f,x-.131,.012,y,6,j*3+i);
          box(x+.196,.011,.179,.156,.148,y,colors[(j+i)%6]);
          box(x+.196,.091,.141,.009,.038,y+.063,paper);
        }
      }
      break;
    case 'flashFrame':
      for(const s of [-1,1]){
        box(s*(w*.5-.019),0,.038,d,t.h,t.y,t.color,1);
        box(0,0,w-.064,d,.038,t.y+(s>0?t.h-.038:0),t.color,1);
        box(s*(w*.5-.04),.014,.007,.023,t.h-.064,t.y+.032,room.finish.accent,5);
      }
      break;
    default:return false;
  }
  return true;
}
