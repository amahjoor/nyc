import {trainPose} from './display-motion.js';

const navy=0x2a405a,red=0xb73625,cream=0xffde97,brass=0xd7a447,iron=0x24211f;
const paints=[red,0x527682,0xa85831,0x376254,brass,navy];

export function robot(f,x,v,y,seed){
  const c=paints[seed%6];
  f.box(x,v,.134,.113,.113,y+.086,c,5);
  f.box(x,v,.106,.097,.077,y+.211,cream,6);
  f.box(x,v,.055,.063,.051,y+.186,iron);
  f.label(x,v+.049,.091,.036,y+.234,navy);
  for(const s of [-1,1]){
    f.box(x+s*.038,v,.041,.059,.074,y+.017,iron);
    f.box(x+s*.043,v+.014,.066,.098,.035,y,navy);
    f.box(x+s*.091,v,.037,.058,.099,y+.081,brass,5);
    f.label(x+s*.021,v+.051,.018,.013,y+.246,0xfff1c9,7);
  }
  f.label(x,v+.057,.066,.041,y+.131,cream);
}

export function rocket(f,u,v,h,id){
  f.lathe(u,v,[[h+.036,.043],[h+.096,.066],[h+.263,.047]],cream,6,8);
  f.lathe(u,v,[[h+.264,.051],[h+.369,.006]],paints[id%6],6,8);
  for(const s of [-1,1])f.rod([u+s*.087,v,h+.011],[u+s*.048,v,h+.117],.019,red,5,.024,4);
  f.rod([u,v+.048,h+.189],[u,v+.067,h+.189],.03,navy,5,.023,8);
}

function locomotive(m,f,mark,h,i){
  const {x,z,c,s}=trainPose(mark,mark.offset);
  const point=(u,v,y)=>f.point(x+c*u-s*v,z+s*u+c*v,h+y);
  const box=(u,v,w,d,y,up,color,tile=0)=>{
    const ring=h=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>point(u+a*w*.5,v+b*d*.5,h));
    m.skin([ring(up),ring(up+y)],color,tile);
  };
  const color=[red,0xe1b337,0x3c7b78,red][i];
  box(0,0,.224,.027,.027,.025,iron,5);
  box(0,0,.178,.074,.025,.042,navy);
  for(const a of [-1,1])for(const b of [-1,1]){
    const p=k=>point(a*.055,b*k,.028);
    m.rod(p(.025),p(.045),.023,iron,5,.023,8);
    m.rod(p(.045),p(.047),.012,color,5,.012,8);
  }
  if(i===0){
    box(-.057,0,.078,.096,.098,.066,red,6);
    box(-.057,0,.092,.114,.017,.164,iron);
    box(-.057,0,.057,.098,.034,.111,cream,7);
    m.rod(point(-.026,0,.101),point(.085,0,.101),.039,navy,5,.039,12);
    m.rod(point(.085,0,.101),point(.093,0,.101),.032,brass,5,.032,12);
    m.rod(point(.051,0,.119),point(.051,0,.175),.017,iron,5,.022,8);
    box(.093,0,.015,.027,.027,.105,0xffefbc,7);
  }else{
    box(0,0,.179,.087,.086,.066,color,6);
    for(let j=-1;j<=1;j++)box(j*.051,0,.031,.089,.032,.099,cream,7);
    box(0,0,.19,.098,.012,.152,navy,5);
  }
}

function village(m,f,h,w){
  const count=Math.max(1,Math.floor((w-.543)/.347));
  for(let i=0;i<count;i++){
    const x=(i+.5-count*.5)*.347,z=i%2?-.047:.043;
    const height=.171+i%3*.042;
    const roof=(v)=>[[-.13,0],[.13,0],[0,.139]].map(([u,dh])=>f.point(x+u,z+v,h+height+dh));
    f.box(x,z,.224,.172,height,h,i%2?cream:0xccc89c);
    m.skin([roof(-.105),roof(.105)],i%2?navy:red,4);
    f.box(x+.059,z-.042,.037,.038,.129,h+height,red);
    f.label(x,z+.088,.047,.098,h,paints[i%6]);
    for(const s of [-1,1])f.label(x+.079*s,z+.088,.044,.045,h+.081,0xf8bd62,7);
    if(i<count-1){
      const [a,b]=f.point(x+.176,0,0),y=h+.068;
      m.lathe(a,b,[[h,.016],[y,.016]],0x85472b,1,6);
      for(const q of [0,1])m.lathe(a,b,[[y+q*.072,.09-q*.023],[y+.189+q*.083,.004]],0x395b32,0,8);
    }
  }
}

export function trainSet(m,f,t,turns){
  const {width:w,depth:d}=f,h=t.h+.033;
  f.rounded(0,0,w-.078,d-.063,.033,t.h,.078,0x6b8c52,3);
  const radius=(d-.319)*.5;
  const track={run:w-2*radius-.28,radius};
  village(m,f,h,w);
  const n=76,length=track.run*2+2*Math.PI*radius;
  const path=Array.from({length:n},(_,i)=>trainPose(track,i*length/n));
  const ring=(v,y)=>path.map(({x,z,c,s})=>f.point(x-s*v,z+c*v,h+y));
  m.skin([ring(-.066,.002),ring(.066,.002)],0x6b5840,1,false);
  for(let i=0;i<n;i+=2){
    const tie=(v,j)=>f.point(path[i+j].x-path[i+j].s*v,path[i+j].z+path[i+j].c*v,h+.004);
    m.quad(tie(-.062,0),tie(.062,0),tie(.062,1),tie(-.062,1),0x372e2b,1);
  }
  for(const s of [-1,1])m.skin([ring(.041*s,.003),ring(.041*s,.009),ring(.032*s,.009)],0xb2ac9f,5,false);
  for(let i=0;i<4;i++){
    const mark={...track,a:t.a,b:t.b,face:t.face,offset:track.run*1.88+Math.PI*radius-i*.229,speed:.268,start:m.mark()};
    locomotive(m,f,mark,h+.006,i);
    mark.end=m.mark();turns.push(mark);
  }
}

export function blocks(f,t){
  for(const s of [-1,1]){
    const x=s*f.width*.285;
    for(let j=0;j<3;j++){
      f.box(x,0,.285,.27,.159,t.h+.159*j,paints[j+(s>0?1:0)],1);
      f.label(x,.136,.229,.114,t.h+.022+.159*j,cream);
      f.label(x,.137,.077,.081,t.h+.038+.159*j,paints[j+2]);
    }
    f.lathe(x,0,[[t.h+.477,.19],[t.h+.724,.014]],s<0?red:navy,1,8);
  }
  for(const v of [-.215,.186])robot(f,0,v,t.h,Math.sign(v)+3);
}
