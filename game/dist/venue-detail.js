import {pianoBench,grandPiano} from './piano-detail.js';
import {fixtureFrame} from './room-model.js';

const brass=0xc29654,dark=0x1d191e,bulb=0xffd888,red=0xb23622;
const sides=[-1,1];

function lightbox(f,x,z,y,w,h,tile,trim){
  f.box(x,z,w+.085,.068,h+.087,y-.044,dark,4);
  f.box(x,z+.037,w+.062,.016,h+.062,y-.031,trim,5);
  f.box(x,z+.052,w+.022,.018,h+.022,y-.011,0xffe1a3,7);
  f.print(x,z+.063,y,w,h,tile);
}

// A continuous pleat across each length of curtain. The scalloped
// bottom and the piping follow the same folds as the fabric.
function velvet(m,f,x,z,base,width,height,color,trim){
  const n=Math.round(width*22);
  const seam=(i,h)=>{
    const u=i/n,q=i*Math.PI*.5;
    return f.point(x+width*(u-.5),z+(.042+.027*h)*Math.sin(q),
      base+h*height+(1-h)*.055*(.5+.5*Math.cos(6.283*u*3)));
  };
  for(let i=0;i<n;i++){
    const panel=(from,to,c,tile)=>m.quad(seam(i,from),seam(i+1,from),seam(i+1,to),seam(i,to),c,tile);
    panel(0,.061,color,3);panel(.061,.082,trim,5);panel(.082,1,color,3);
  }
}

function proscenium(m,f,t,h){
  const {width:w,depth:d,box,rod}=f;
  const live=t.shape==='stage',z=.057-d*.5;
  box(0,z,w,.076,2.953,.056,0x19131a,4);
  const width=live?w-1:h.screen.h*2.066;
  if(live){
    box(0,0,w,d,.246,0,0x3b2018,1);
    box(0,0,w,d,.058,.246,h.wood,1);
    box(0,d/2,w,.026,.022,.205,h.metal,5);
    velvet(m,f,0,z+.108,.296,w-.048,2.605,h.feature,h.accent);
    for(let i=0;i<12;i++){
      const u=w*((i+.5)/12-.5);
      box(u,d/2,.129,.041,.054,.118,dark,5);
      box(u,d/2+.023,.109,.009,.024,.137,bulb,7);
    }
    if(d>.76){
      const x=w*.266;
      f.lathe(x,.037,[[.306,.165],[.344,.136],[.369,.041],[.396,.017],[1.689,.013]],dark,5,14);
      rod([x,.033,1.683],[x-.228,.15,1.754],.017,brass);
      rod([x-.248,.13,1.737],[x-.256,.241,1.778],.026,dark,5,.043,10);
      rod([x-.256,.241,1.778],[x-.259,.273,1.788],.044,0x61636a,4,.037,10);
      // A coiled lead at the foot of the microphone.
      let prev;
      for(let i=0;i<=24;i++){
        const a=i*.398,p=[x+.23*Math.cos(a)-.135,.013+.187*Math.sin(a)+i*.007,.314];
        if(prev)rod(prev,p,.007,dark,4,.007,4);
        prev=p;
      }
    }
  }else{
    const height=h.screen.h;
    box(0,z+.076,width+.112,.053,height+.106,1.719-height/2-.053,dark,4);
    for(const s of sides){
      box(s*(width/2+.042),z+.101,.013,.009,height+.085,1.719-height/2-.044,brass,5);
      box(0,z+.101,width+.093,.009,.012,1.713+s*(height/2+.036),brass,5);
    }
    // A low black apron keeps the image clear above seated heads.
    box(0,.017,w,.323,.433,0,0x292129,4);
    for(let j=0;j<9;j++)box((j-4)*width*.103,.181,.036,.022,.023,.206,bulb,7);
  }
  const span=(w-width)/2-.043;
  for(const s of sides){
    const x=s*(w-span)*.5;
    velvet(m,f,x,live?z+.244:.045,live?.324:.064,span,live?2.585:2.912,h.feature,h.accent);
    const end=s*(w*.5-.042);
    box(end,z+.136,.068,.259,2.827,.134,h.wood,1);
    box(end,z+.274,.024,.027,2.818,.129,brass,5);
  }
  velvet(m,f,0,z+.213,2.839,w,.217,h.feature,h.accent);
}

function seat(m,f,t,h){
  const {width:w,depth:d,rod,box,rounded,point}=f;
  const seat=t.h,shade=t.color;
  box(0,0,w-.16,d-.248,.142,seat-.191,0x40242a,4);
  rounded(0,.053,w-.129,d-.139,.138,seat-.138,.083,shade,3);
  for(const s of sides){
    const u=s*(w*.5-.057);
    box(u,0,.073,.364,.335,.063,dark,5);
    box(u,0,.087,.453,.059,.009,dark,5);
    box(u,-.077,.078,.324,.216,.395,shade,3);
    rounded(u,0,.107,d-.099,.058,.609,.041,0x2e2430,4);
    f.lathe(u,.185,[[.66,.052],[.676,.053],[.676,.044],[.667,.043]],brass,5,10);
  }
  const back=(start,end,thick,color,tile)=>{
    const ribs=[];
    for(let i=-6;i<=6;i++){
      const q=i/6,x=q*(w*.5-.046);
      const p=(y,front)=>point(x,d*-.399+q*q*.055+(1-y)*.113+front*thick,y-q*q*.054);
      ribs.push([p(start,0),p(start,1),p(end,1),p(end,0)]);
    }
    m.skin(ribs,color,tile);
  };
  back(.314,1.078,.127,shade,3);
  back(.711,.96,.146,shade,3);
  back(1.033,1.042,.129,h.accent,5);
  const u=(w*.5-.057)*Math.sign(t.a);
  if(t.more.aisle){
    box(-u,-.206,.088,.038,.089,.117,brass,5);
    box(-u,-.228,.065,.012,.043,.135,0xffc561,7);
  }
  if(h.venue==='cinema' && (t.more.row+t.more.number+h.show)%4===1){
    f.lathe(u,.185,[[.671,.039],[.84,.059]],red,6,9);
    f.lathe(u,.185,[[.84,.062],[.866,.051]],0xfff8e8,6,9);
    rod([u,.185,.866],[u-.018,.193,.953],.005,red,6);
  }
}

function concessions(f,gl,t,h){
  const {width:w,depth:d,box,rod}=f;
  const y=.91,top=1.769;
  box(0,0,w-.094,d-.064,.108,0,dark,4);
  box(0,0,w,d,y-.108,.108,red,5);
  for(const up of [.153,.831])box(0,0,w+.012,d+.012,.029,up,brass,5);
  f.print(0,d/2+.004,.206,.584,.574,12);
  box(0,0,w,d,.048,y,0x989896,5);
  for(const s of sides){
    gl.box(0,s*(d/2-.048),w-.104,.008,.815,y+.046,0xd4e6e0,13);
    gl.box(s*(w/2-.053),0,.007,d-.101,.815,y+.046,0xd4e6e0,13);
    for(const q of sides)box(s*(w/2-.051),q*(d/2-.051),.039,.039,.828,y+.045,brass,5);
    rod([s*.139,-.095,1.633],[s*.139,-.095,top],.012,dark,5);
  }
  box(0,0,w,d,.082,top,red,5);
  box(0,0,w-.135,d-.136,.018,top-.018,bulb,7);
  f.lathe(0,-.076,[[1.378,.136],[1.445,.185],[1.607,.187]],0xa1947f,5,16);
  f.lathe(0,-.076,[[1.606,.211],[1.636,.188],[1.652,.084]],dark,5,16);
  const n=Math.floor(w/.064)-3;
  box(0,0,w-.158,d-.158,.091,.96,0xeec268,3);
  for(let i=0;i<n;i++)for(let j=-4;j<=4;j++){
    const x=(i+.5-n/2)*.064;
    const rise=.096*(1-Math.abs(x)*2/w)*(1-.17*Math.abs(j));
    const id=(23*i+j*7+67)%13;
    const z=j*.057+.007*Math.cos(id),r=.047+id*.0008;
    f.lathe(x,z,[[1.024,r],[1.054+rise+.035*Math.sin(id),r*.81],[1.071+rise+r*.532,r*.289]],
      [0xffebb2,0xffdc8d,0xf8cc6e,0xfff2c1][id%4],3,4);
  }
  lightbox(f,0,0,1.839,Math.min(w-.087,1.222),.334,9,brass);
}

function programme(f,t,h){
  const {width:w,box}=f;
  box(0,0,w-.12,.46,.117,.004,dark,4);
  box(0,-.246,w,.056,1.331,.076,h.wood,1);
  for(const s of sides)box(s*(w/2-.029),0,.051,.527,1.379,.024,h.wood,1);
  const count=Math.max(2,Math.floor((w-.093)/.245)),pitch=(w-.093)/count;
  for(let j=0;j<3;j++){
    const y=.174+j*.389,z=.14-j*.125;
    box(0,z-.039,w-.07,.226,.039,y,h.wood,1);
    for(let i=0;i<count;i++){
      const x=(i+.5-count*.5)*pitch;
      box(x,z,.212,.092,.342,y+.039,0xe9cea1,3);
      f.print(x,z+.047,y+.044,.21,.339,4+(i+j+h.show)%4);
    }
    box(0,z+.076,w,.016,.025,y+.089,brass,5);
  }
}

function ticketBooth(f,gl,t,h){
  const {width:w,box,rod}=f;
  const v=.285;
  for(const s of sides){
    const x=s*(w/2-.079);
    rod([x,v,t.h],[x,v,2.487],.024,h.metal);
    box(x,v,.083,.095,.098,t.h,h.metal,5);
    if(w>=1.708)gl.box(s*(w*.5-.246),v,.305,.011,1.117,1.078,0xeedccb,13);
    for(let j=0;j<4;j++){
      const u=s*(w*.5-.049);
      rod([u,v+.034,2.159+j*.115],[u,v+.091,2.159+j*.115],.028,bulb,7,.024,7);
    }
  }
  box(0,v,w,.157,.486,2.086,h.feature,1);
  lightbox(f,0,v+.084,2.148,Math.min(w-.26,1.559),.357,8,h.metal);
}

export function venueFixture(m,t,h,crystal,turns){
  const f=fixtureFrame(m,t);
  switch(t.shape){
    case 'serviceDesk':
      // Leave the till and the counter itself in their normal draws.
      ticketBooth(f,fixtureFrame(crystal,t),t,h);
      return false;
    case 'pianoBench':m.rigid(t.b,()=>pianoBench(f));break;
    case 'grandPiano':m.rigid(t.b,()=>grandPiano(m,f,turns));break;
    case 'programmes':programme(f,t,h);break;
    case 'popcorn':concessions(f,fixtureFrame(crystal,t),t,h);break;
    case 'stage':case 'screenWall':proscenium(m,f,t,h);break;
    case 'bench':seat(m,f,t,h);break;
    default:return false;
  }
  return true;
}

export function venueDetails(m,r){
  const h=r.finish;
  for(const {side,b,tile} of h.frames){
    const f=fixtureFrame(m,{a:side*(r.width/2-.043),b,face:[-side,0],w:.117,d:.793});
    lightbox(f,0,0,1.036,.75,1.251,tile,h.accent);
    f.box(0,.029,.93,.224,.054,2.421,brass,5);
    f.box(0,.117,.786,.038,.013,2.403,bulb,7);
  }
}
