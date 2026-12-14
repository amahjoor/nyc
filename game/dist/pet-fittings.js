import {fixtureFrame} from './room-model.js';

const enamel=0xf2eddd,steel=0xbfc7c9,dark=0x21292a,cap=0x40484d;

export function animalTable(m,t,f){
  const {rounded,box,rod}=fixtureFrame(m,t);
  rounded(0,0,.548,1.376,.064,0,.086,dark,5);
  for(const u of [-.194,.194]){
    rod([u,.543,.065],[u,-.531,.71],.044,steel);
    rod([u*1.283,-.543,.065],[u*1.283,.531,.71],.041,steel);
    rod([u*.943,0,.385],[u*1.612,0,.385],.068,cap);
  }
  rounded(0,0,.612,1.404,.065,.699,.054,cap,5);
  rounded(0,0,.731,1.52,.053,.744,.038,steel,5);
  rounded(0,0,.657,1.464,.012,.797,.034,f.accent,11);
  const post=.418*f.side;
  rod([post,-.499,.154],[post,-.499,1.243],.024,steel);
  rod([post,-.499,.194],[0,-.499,.194],.021,steel);
  box(post,-.499,.041,.356,.178,1.143,dark,5);
  box(post+f.side*.021,-.499,.009,.3,.115,1.168,0x8ec7c5,6);
  for(const v of [-1,1]){
    rod([-.309,v*.714,.814],[.309,v*.714,.814],.016,steel);
  }
}

// Two vented delivery crates with a folded moving blanket across the top.
export function milkCrates(m,t,f){
  const frame=fixtureFrame(m,t),{box,rounded}=frame;
  for(let k=0;k<2;k++){
    const y=.316*k,c=k?0x29494d:0x754536;
    box(0,0,.628,.456,.301,y+.009,0x181d1e,11);
    for(const v of [-1,1]){
      for(let i=0;i<=10;i++){
        const u=(i-5)*.062;
        if(i>3&&i<7)box(u,.237*v,.016,.021,.184,y+.014,c,11);
        else box(u,.237*v,.016,.021,.292,y+.013,c,11);
      }
      for(const h of [.103,.198])box(0,v*.239,.621,.018,.021,h+y,c,11);
      for(let i=0;i<7;i++)box(v*.318,(i-3)*.069,.018,.021,.311,y,c,11);
      for(const h of [.103,.198])box(v*.318,0,.018,.419,.021,h+y,c,11);
    }
    for(const z of [.018,.278]){
      box(0,0,.668,.495,.034,y+z,c,11);
    }
    box(-.114,.254,.197,.008,.081,y+.111,0xd2c9a6,11);
    for(let i=0;i<10;i++)box(-.141+.008*i,.259,.003+.002*(i%3),.002,.044,y+.131,0x342f28);
  }
  rounded(0,0,.675,.493,.051,.631,.043,0xb2a392,11);
  rounded(0,0,.661,.487,.028,.682,.029,0x728082,11);
  for(const side of [-1,1]){
    box(side*.293,0,.016,.467,.002,.71,0xe4d9c1,11);
    box(side*.264,0,.008,.473,.002,.71,0xb9a378,11);
  }
  napShade(m,frame,0,0,.710,0x728082,f.cat);
}

// Lipped upper and lower shells, a raised handle and a grated door.
function carrier(f,x,z,up,color){
  const {rounded,rod,box}=f;
  const h=up+.201;
  rounded(x,z,.339,.508,.034,up,.055,dark,5);
  rounded(x,z,.388,.561,.179,up+.022,.041,color,6);
  rounded(x,z,.411,.592,.026,h,.048,enamel,6);
  rounded(x,z,.379,.538,.165,h+.026,.055,enamel,6);
  rounded(x,z,.326,.487,.022,h+.183,.056,enamel,6);
  for(const s of [-1,1]){
    rod([x+s*.092,z,h+.198],[x+s*.079,z,h+.259],.014,dark);
    for(let i=0;i<7;i++)box(x+s*.191,z+(i-3)*.051,.009,.021,.096,h+.068,cap);
    for(const end of [-1,1])box(x+s*.206,z+end*.132,.018,.057,.084,h-.042,dark);
  }
  rod([x-.079,z,h+.259],[x+.079,z,h+.259],.016,cap);
  rounded(x,z+.289,.308,.031,.314,up+.055,.013,dark,5);
  const v=z+.311;
  for(let i=-4;i<=4;i++)rod([x+i*.032,v,up+.058],[x+i*.032,v,up+.371],.0045,steel);
  for(let i=0;i<7;i++)rod([x-.147,v,up+.075+i*.046],[x+.147,v,up+.075+i*.046],.0048,steel);
  box(x+.134,v+.009,.029,.012,.106,h-.057,color);
}

function bowl(f,x,v,y,c){
  f.lathe(x,v,[[y,.116],[y+.006,.118],[y+.07,.092],[y+.077,.091],[y+.077,.084],[y+.037,.072]],c,5,14);
  f.lathe(x,v,[[y+.041,.073],[y+.059,.076]],0x79a6b1,6,14);
}

const cushion=w=>w>1.565?.472-w*.5:null;
export function stationCat({a,b,d,face},seed){
  const x=cushion(d),side=face[0];
  if(x===null)return;
  return {a:a-.018*side,b:b-x*side,up:.694,face,seed};
}

// Bake a soft contact patch into the fabric in the same furniture draw.
export function napShade(m,frame,a,b,y,color,cat){
  const position=[],indices=[],colors=[];
  const across=m.right*((cat.seed&16)?-1:1),n=22;
  const rgb=[color>>16,color>>8&255,color&255];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const u=(i/n-.5)*.567,v=(j/n-.5)*.429;
    const edge=Math.min(i,j,n-i,n-j,2)/2;
    const x=-u*across;
    const spot=(a,b,w,d)=>Math.exp(-(((x-a)/w)**2+((v-b)/d)**2));
    const shadow=.724*spot(.035,-.03,.184,.129)+.571*spot(-.104,.076,.085,.096)
      +.647*spot(.098,.099,.079,.056)+.298*spot(-.11,.123,.069,.031);
    colors.push(rgb.reduce((r,c)=>r*256+Math.round(c*(1-.863*Math.min(.931,shadow)*edge)),0));
    position.push(a+u,b+v,y+.001);
    const k=j*(n+1)+i;
    if(i&&j)indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
  }
  m.indexed({position},indices,frame.point,i=>[colors[i/3],11]);
}

export function animalStation(m,t,finish){
  const f=fixtureFrame(m,t),{width:w,rounded,rod,lathe,box}=f;
  const x=w*.5-.327,full=w>1.565;
  for(const s of [-1,1]){
    box(s*(w*.5-.093),-.016,.096,.576,.556,0,finish.wood,1);
    box(s*(w*.5-.093),-.016,.113,.602,.064,0,cap,5);
  }
  box(0,-.271,w-.145,.086,.586,.028,finish.wood,1);
  rounded(0,-.035,w,.645,.065,.518,.061,finish.wood,1);
  rounded(0,-.022,w-.154,.557,.046,.111,.047,finish.wood,1);
  carrier(f,x,-.04,.583,finish.accent);
  const shelf=full?.454:.233;
  rounded(-.257,.011,shelf+.067,.372,.029,.157,.034,finish.accent,11);
  bowl(f,-.259,0,.185,steel);
  for(let k=0;k<2;k++){
    const a=x-.161+k*.145;
    lathe(a,.046,[[.157,.027],[.171,.048],[.21,.063],[.247,.046],[.261,.026]],k?0x8cad45:0xeb7047,11,10);
    rod([a-.063,.041,.211],[a+.063,.041,.211],.007,enamel);
  }
  if(full){
    const a=cushion(w);
    rounded(a,-.018,.758,.567,.076,.583,.148,finish.second,11);
    rounded(a,.018,.669,.49,.049,.648,.124,0xd5b78f,11);
    napShade(m,f,a,-.018,.697,0xd5b78f,finish.cat);
    rod([a-.246,-.232,.716],[a+.246,-.232,.716],.095,finish.second,11,.095,12);
    for(const s of [-1,1])
      rod([a+s*.294,-.197,.713],[a+s*.311,.179,.713],.089,finish.second,11,.062,12);
  }else{
    for(let k=0;k<3;k++)
      rounded(-.203+.023*k,-.051,.314,.362,.061,.583+k*.061,.056,k===1?finish.accent:enamel,11);
  }
}
