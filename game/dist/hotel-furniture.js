import {clearDeskEnd} from './hotel-lobby.js';
import {fixtureFrame} from './room-model.js';
import {vase,lobbyPalm} from './house-plants.js';

const black=0x241c19,paper=0xeaddc9,lit=0xffedc2;
const signs=[-1,1];

function inlay(m,f,u,v,w,d,y,tile){
  const p=(s,q)=>f.point(u+s*w/2,v+q*d/2,y);
  m.quad(p(-1,1),p(1,1),p(1,-1),p(-1,-1),tile===5?0xb4d8de:0xffffff,11,tile);
}

function cushion(m,f,x,v,w,d,base,h,color,lean=0,tilt=0){
  const rings=[[-.5,.71],[-.39,.948],[-.15,1],[.231,.992],[.426,.933],[.5,.61]].map(([y,r])=>{
    const ring=[];
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6,soft=t=>Math.sign(t)*Math.pow(Math.abs(t),.357);
      const dx=soft(Math.cos(a))*w*.5*r,dz=soft(Math.sin(a))*d*.5*r;
      ring.push(f.point(x+dx+tilt*y,v+dz+lean*y,base+h*(.5+y)-tilt*dx/h));
    }
    return ring;
  });
  m.skin(rings,color,3);
}

// A sprung seat on a timber frame. Separate cushion crowns keep the seams
// visible from the street while the centre sits at the actor's hip height.
function sofa(m,f,t,house){
  const {width:w,depth:d}=f,y=t.h,deep=d>.74;
  const edge=w/2-.076,back=-d/2+.101,foot=y-.331;
  for(const s of signs)for(const q of signs){
    f.rod([s*edge,q*(d*.5-.067),.011],[s*(edge-.039),q*(d*.5-.11),foot+.06],.021,house.wood,1,.036);
    f.lathe(s*edge,q*(d*.5-.067),[[0,.023],[.039,.026]],house.metal,5,6);
  }
  f.rounded(0,0,w-.06,d-.047,.088,foot,.044,house.wood);
  f.rounded(0,0,w-.013,d-.007,.165,foot+.054,.08,t.color,3);
  f.rounded(0,back-.02,w-.044,.168,deep?.594:.504,y-.22,.065,t.color,3);
  for(const s of signs){
    if(!deep){
      f.box(s*edge,0,.061,d-.074,.042,y+.168,house.wood,1);
      f.rod([s*edge,.181,y-.101],[s*edge,.181,y+.171],.021,house.metal);
    }else{
      f.rounded(s*edge,.014,.15,d-.027,.401,foot+.113,.071,t.color,3);
      f.rounded(s*edge,.02,.153,d-.058,.041,foot+.482,.068,t.color,3);
    }
  }
  const n=w>2.238?3:w>1.228?2:1,pitch=(w-(deep?.286:.145))/n;
  for(let i=0;i<n;i++){
    const u=pitch*(i-(n-1)/2);
    cushion(m,f,u,.073,pitch-.008,d-.105,y-.158,.169,t.color);
    cushion(m,f,u,back+.082,pitch-.011,.168,y-.081,deep?.544:.447,t.color,-.121);
    if(deep&&house.hotel==='mercantile')for(const s of signs)
      f.rod([u+s*.125,back+.15,y+.254],[u+s*.125,back+.18,y+.254],.018,house.wood,1);
  }
  if(n>1)for(const s of signs)cushion(m,f,s*(w*.5-.324),-.009,.31,.176,y-.004,.343,
    s<0?house.second:0xd9b283,-.079,s*.127);
}

function lamp(f,u,v,up,house){
  f.lathe(u,v,[[up,.105],[up+.016,.105],[up+.032,.068],[up+.051,.019],[up+.42,.013]],house.metal,5);
  if(house.hotel==='gallery'||house.hotel==='warehouse'){
    f.lathe(u,v,[[up+.246,.024],[up+.279,.083],[up+.346,.11],[up+.411,.084],[up+.451,.032]],lit,7,16);
  }else{
    f.lathe(u,v,[[up+.255,.149],[up+.462,.081]],lit,7,16);
    for(const y of [.254,.461])f.lathe(u,v,[[up+y,y<.3?.153:.084],[up+y+.014,y<.3?.151:.083]],house.metal,5,16,false);
  }
}

function books(m,f,x,v,up,hue,tile){
  for(let i=0;i<3;i++){
    const u=x+(.017-.021*i),z=v+i*.009;
    const y=up+i*.037,cover=[0x242829,hue,0x5b3428][i];
    f.box(u,z,.28,.324,.036,y,cover,1);
    f.box(u+.005,z,.281,.328,.028,y+.004,paper);
    f.box(u-.116,z,.007,.325,.037,y,0xcd9a52,5);
    if(i===2)inlay(m,f,u+.003,z,.273,.312,y+.037,tile);
  }
}

function library(m,f,t,house){
  const {width:w,depth:d}=f,y=t.h;
  const tall=t.shape==='guestConsole',study=t.shape==='lobbyLibrary';
  const wood=house.wood;
  for(const s of signs){
    const u=s*(w/2-.127);
    for(const q of signs)f.rod([u,q*(d/2-.083),0],[u,q*(d/2-.083),y-.041],.026,house.metal,5,.032);
    f.box(u,0,.054,d-.091,.039,.055,house.metal,5);
  }
  f.rounded(0,0,w-.082,d-.064,.086,y-.131,.045,wood);
  f.rounded(0,0,w,d,.058,y-.058,.036,wood);
  if(!study)inlay(m,f,0,0,w-.059,d-.048,y+.0015,house.stone);
  books(m,f,w*(study?.379:.235),.026,y+.002,house.accent,house.art[0]);
  if(tall||study)lamp(f,-w*.372,-.031,y+.002,house);
  if(!study){
    const [x,z]=f.point(tall?0:-w*.227,.013,y);
    vase(m,x,z,y+.002,tall?.186:.117,house.metal);
  }
  if(tall){
    f.box(0,0,w-.193,d-.124,.057,.134,wood,1);
    for(const s of signs)books(m,f,s*w*.223,.041,.192,house.second,house.art[s+2]);
  }
}

function travelCase(f,u,y,w,h,d,leather,trim){
  f.rounded(u,0,w,d,h,y,.058,leather,11);
  const front=d/2;
  f.rounded(u,0,w+.008,d+.008,.018,y+h*.728,.054,black,11);
  for(const s of signs){
    const x=u+s*w*.323;
    f.box(x,0,.051,d+.012,h+.009,y-.003,0x543720,1);
    f.box(x,front+.009,.049,.016,.061,y+h*.61,trim,5);
    f.box(x,front+.02,.027,.013,.019,y+h*.67,black,11);
    f.box(u+s*.074,0,.018,.024,.05,y+h,trim,5);
    f.box(u+s*(w*.5-.069),front,.068,.013,.068,y+.012,trim,5);
  }
  f.rod([u-.081,0,y+h+.049],[u+.081,0,y+h+.049],.018,black,11);
  f.rod([u+.078,.015,y+h+.031],[u+.012,front+.024,y+h-.061],.006,paper,3);
  f.box(u+.012,front+.024,.095,.007,.151,y+h-.212,paper);
  for(let i=0;i<12;i++)f.box(u-.019+i*.006,front+.029,i%2?.0017:.0031,.002,.046,y+h-.197,black);
}

function bellCart(f,house){
  const gold=house.metal;
  for(const s of signs)for(const q of signs){
    const u=s*.411,v=q*.233;
    f.rod([u,v-.024,.077],[u,v+.024,.077],.077,black,4,.077,12);
    f.rod([u,v-.026,.077],[u,v+.026,.077],.042,gold,5,.042,12);
    f.box(u,v,.054,.064,.104,.079,0x655044,5);
  }
  f.rounded(0,0,1.141,.703,.071,.167,.086,black,11);
  f.rounded(0,0,1.124,.681,.048,.201,.079,gold,5);
  f.rounded(0,0,1.094,.65,.018,.246,.072,0x782a20,3);
  for(const s of signs){
    for(const q of signs){
      const foot=[s*.487,q*.241,.24],shoulder=[s*.487,q*.241,1.412];
      f.rod(foot,shoulder,.021,gold);
      f.rod(foot,[foot[0],foot[1],.331],.032,gold);
      let prev=shoulder;
      for(let i=1;i<=7;i++){
        const theta=i*Math.PI/14;
        const next=[s*.487*Math.cos(theta),q*.241*Math.cos(theta),1.412+.327*Math.sin(theta)];
        f.rod(prev,next,.022,gold);
        prev=next;
      }
    }
    for(const y of [.347,.988])f.rod([s*.488,-.241,y],[s*.488,.241,y],.021,gold);
    f.rod([s*.481,0,.347],[s*.481,0,.988],.012,gold);
  }
  f.lathe(0,0,[[1.678,.028],[1.756,.029],[1.782,.052],[1.831,.066],[1.874,.045],[1.889,.012]],gold,5);
  travelCase(f,-.159,.266,.569,.321,.449,house.accent,gold);
  travelCase(f,-.159,.592,.471,.288,.356,0x954733,gold);
  travelCase(f,.295,.266,.284,.595,.391,0x86502c,gold);
}

function reception(m,f,t,room){
  const house=room.finish,{width:w,depth:d}=f,y=t.h;
  f.rounded(0,0,w-.142,d-.113,.144,.006,.044,black);
  f.rounded(0,0,w-.061,d-.092,.832,.13,.049,house.wood);
  for(const y of [.103,.882,.966])f.rounded(0,0,w-.041,d-.061,.044,y,.044,house.metal,5);
  f.rounded(0,0,w,d,.071,y-.071,.032,house.feature,2);
  inlay(m,f,0,0,w-.029,d-.032,y+.001,house.stone);
  const front=d/2-.039;
  const count=Math.round(w/.71),pitch=(w-.231)/count;
  for(let i=0;i<count;i++){
    const x=(i-(count-1)*.5)*pitch;
    if(house.stone!==5)f.print(x,front,.161,pitch-.008,.688,house.stone);
    if(house.hotel==='deco')for(const s of signs){
      for(let k=1;k<=3;k++)f.rod([x,front+.009,.162],[x+s*pitch*k*.141,front+.009,.431+.131*k],.009,house.metal,5,.015,4);
    }else if(house.hotel==='warehouse'||house.hotel==='mercantile'){
      for(let j=-3;j<=3;j++){
        const u=x+j*pitch*.126;
        f.rod([u,front,.154],[u,front,.861],.019,house.wood,1);
      }
    }
    if(i>0)f.box(x-pitch*.5,front,.024,.037,.752,.149,house.metal,5);
  }
  // The registration kit takes one end of the counter, leaving the opposite
  // end clear for the lamp and the bell within reach of a guest.
  const side=clearDeskEnd(room,t);
  lamp(f,side*(w/2-.226),-.091,y+.002,house);
  const at=side*(w/2-.471);
  f.lathe(at,.259,[[y+.002,.086],[y+.019,.085],[y+.026,.066]],black,11);
  f.lathe(at,.259,[[y+.025,.07],[y+.061,.068],[y+.091,.047],[y+.099,.018],
    [y+.117,.006],[y+.122,.025],[y+.13,.023]],house.metal,5,16);
}

function keys(f,house){
  const {width:w}=f,bottom=1.027,timber=house.wood;
  f.box(0,-.06,w,.045,.791,bottom,black,1);
  const n=Math.ceil(w/.207),pitch=w/n;
  for(let i=0;i<=n;i++)f.box(i*pitch-w/2,0,.015,.171,.799,bottom,timber,1);
  for(let i=0;i<=4;i++)f.box(0,0,w,.18,.024,bottom+i*.195,timber,1);
  for(let i=0;i<4;i++)for(let j=0;j<n;j++){
    const x=(j-(n-1)/2)*pitch,y=bottom+i*.195;
    const seed=(house.seed+i*53+j*7)%11;
    f.box(x,.093,.071,.006,.016,y+.004,house.metal,5);
    if(seed<3){
      f.box(x,.021,.145,.108,.027+seed*.017,y+.022,paper);
    }else if(seed<8){
      f.rod([x,.016,y+.196],[x,.016,y+.085],.004,house.metal,5);
      f.box(x,.017,.039,.014,.056,y+.042,seed%2?house.metal:0xbb7846,5);
    }
  }
}

export function hotelFixture(m,t,room){
  const f=fixtureFrame(m,t),house=room.finish;
  if(t.counter==='checkIn')reception(m,f,t,room);
  else if(t.shape==='bench')sofa(m,f,t,house);
  else if(t.shape==='pigeonholes')keys(f,house);
  else if(t.shape==='bellCart')bellCart(f,house);
  else if(t.shape==='floralTable'){
    const {a,b,h}=t;
    m.lathe(a,b,[[.012,.364],[.034,.361],[.069,.294],[.124,.247],[.438,.112],[.685,.159],[.743,.34],[.782,.373]],house.wood,1,20);
    for(const y of [.068,.714])m.lathe(a,b,[[y,.279],[y+.022,.279]],house.metal,5,20);
    m.lathe(a,b,[[h-.083,.551],[h-.061,.602],[h-.016,.602],[h,.58]],house.wood,1,28);
    m.lathe(a,b,[[h-.041,.606],[h-.023,.606]],house.metal,5,28,false);
    const petals=house.hotel==='deco'?[0xf2ddc5,0xa92112,0xef9b4f]:[0xfce0c5,0xe5ba89,0xf6a9ab];
    vase(m,a,b,h,.384,house.metal,petals);
    books(m,f,-.347,.104,h,house.accent,house.art[3]);
  }
  else if(t.shape==='palm')lobbyPalm(m,t,house);
  else if(t.shape==='endTable'){
    f.lathe(0,0,[[.004,.189],[.063,.179],[.092,.044],[t.h-.052,.04]],house.metal,5);
    f.lathe(0,0,[[t.h-.061,.229],[t.h,.229]],house.wood,1,16);
    lamp(f,0,0,t.h,house);
  }
  else if(['lobbyTable','lobbyLibrary','guestConsole'].includes(t.shape))library(m,f,t,house);
  else return false;
  return true;
}

export {lamp as bedsideLamp,books as hardbacks};
