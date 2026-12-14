import {fixtureFrame} from './room-model.js';
import {signLine} from './sign-line.js';

const clay=0x542a1c,wood=0x996135,bamboo=0xe2b976,black=0x211711,cream=0xfff4d9;
const brass=0xdca048,silver=0xb4c0be,tau=Math.PI*2;

// A small loop on a cup, pot or lid. The ends are sunk into the body.
function handle(f,u,v,y,w,h,color){
  let a=[u,v,y-h];
  for(let k=1;k<=8;k++){
    const t=k*Math.PI/8,b=[u+w*Math.sin(t),v,y-h*Math.cos(t)];
    f.rod(a,b,.009,color,6,.009,7);
    a=b;
  }
}

function stand(f,u,v,y,s,rim){
  const radius=.052*s;
  f.lathe(u,v,[[y,radius],[y+.006,radius],[y+.009,radius*.92]],cream,6);
  f.lathe(u,v,[[y+.008,.026*s],[y+.014,.03*s],[y+.046,.038*s],
    [y+.057,.04*s],[y+.058,.035*s],[y+.051,.034*s]],cream,6);
  f.lathe(u,v,[[y+.033,.036*s],[y+.043,.038*s]],rim,6);
  f.lathe(u,v,[[y+.043,.038*s],[y+.047,.039*s]],brass,6);
  f.lathe(u,v,[[y+.049,.034*s],[y+.052,.034*s]],black,10);
}

function coffee(f,y){
  const u=.046,v=-.062;
  // Woven ring under the round base of the jebena.
  f.lathe(u,v,[[y,.102],[y+.016,.113],[y+.034,.094]],bamboo,1,20);
  f.lathe(u,v,[[y+.012,.112],[y+.023,.111]],0x902113,1,20);
  const pot=0x31201c;
  f.lathe(u,v,[[y+.025,.071],[y+.052,.11],[y+.118,.132],[y+.17,.124],
    [y+.219,.09],[y+.257,.043],[y+.332,.028],[y+.379,.041],[y+.398,.039],
    [y+.4,.032],[y+.383,.028]],pot,6,22);
  for(let i=0;i<3;i++){
    const b=y+.129+i*.011;
    f.lathe(u,v,[[b,.133-i*.0016],[b+.003,.132-i*.0016]],0xaa6643,6,22);
  }
  handle(f,u+.065,v,y+.238,.122,.101,pot);
  f.rod([u+.065,v,y+.339],[u+.022,v,y+.341],.011,pot,6);
  f.rod([u-.077,v,y+.161],[u-.218,v,y+.322],.044,pot,6,.017,12);
  f.rod([u-.21,v,y+.312],[u-.227,v,y+.337],.026,pot,6,.021,12);
  for(let k=0;k<4;k++)stand(f,(k-1.5)*.116,.129,y,1,k%2?0x90251a:0x226143);
}

function phin(f,y){
  // Condensed milk, coffee and the individual aluminium filters.
  for(let k=-1;k<=1;k++)for(let j=0;j<2;j++){
    const u=k*.151,v=j*.201-.102,top=y+.128;
    f.lathe(u,v,[[y,.037],[y+.021,.043],[top,.054]],0x491e0f,10,14);
    f.lathe(u,v,[[y+.009,.041],[y+.036,.047]],0xfbe0ae,6,14);
    f.lathe(u,v,[[top-.011,.054],[top,.055],[top+.006,.048]],0xd07835,10,14);
    if(j && k===1)continue;
    f.lathe(u,v,[[top,.071],[top+.005,.069],[top+.011,.051],[top+.082,.052],
      [top+.092,.056],[top+.102,.018],[top+.114,.01]],silver,5,16);
    f.box(u+.061,v,.024,.024,.016,top+.06,black,4);
  }
}

function layered(f,u,v,y,n,metal,r=.104){
  const base=metal?silver:0xd5a763,lip=metal?0xe8e0c0:0xa25f28;
  for(let k=0;k<n;k++){
    const b=y+k*.081;
    f.lathe(u,v,[[b,r*.94],[b+.013,r],[b+.071,r],[b+.08,r*1.04]],base,metal?5:1,18);
    for(const l of [.008,.061])f.lathe(u,v,[[b+l,r],[b+l+.007,r*1.015]],lip,metal?5:1,18);
  }
  const top=y+n*.081;
  f.lathe(u,v,[[top,r*1.04],[top+.023,r*1.04],[top+.035,r*.5]],lip,metal?5:1,18);
  if(metal){
    for(const s of [-1,1])f.box(u+s*r,v,.011,.037,top+.066-y,y,0x484342,5);
    f.box(u,v,2*r+.014,.026,.013,top+.055,silver,5);
    f.box(u,v,.137,.037,.024,top+.058,black,4);
  }else{
    for(let j=-2;j<=2;j++){
      const a=r*j*.285,v0=v-Math.sqrt((r*.88)**2-a*a);
      f.box(u+a,v,.018,2*(v-v0),.008,top+.031,bamboo,1);
    }
    f.lathe(u,v,[[top+.034,.019],[top+.058,.024]],wood,1);
  }
}

function mortar(f,y){
  const u=.076,v=-.063;
  // The pestle leans against the inside of the clay rim.
  f.lathe(u,v,[[y,.102],[y+.029,.1],[y+.053,.075],[y+.078,.101],[y+.21,.143],
    [y+.225,.15],[y+.247,.142],[y+.249,.126],[y+.217,.122],[y+.12,.091]],clay,2,18);
  for(const b of [.173,.187,.2]){
    const r=.132+.32*(b-.173);
    f.lathe(u,v,[[y+b,r],[y+b+.005,r+.002]],0xa9562a,2,18);
  }
  f.rod([u+.047,v,y+.124],[u-.2,v+.064,y+.462],.039,wood,1,.027,12);
  f.rod([u-.19,v+.061,y+.449],[u-.218,v+.069,y+.488],.034,0xbf844e,1,.027,12);
  const x=-.144,z=.1;
  f.lathe(x,z,[[y,.055],[y+.027,.086],[y+.075,.095],[y+.084,.089],[y+.046,.079]],0x297475,6,14);
  for(let i=0;i<7;i++){
    const a=x+.054*Math.sin(i*2.4),b=z+.051*Math.cos(i*2.4),up=y+.067+.009*i;
    f.lathe(a,b,[[up-.036,.009],[up-.016,.034],[up+.014,.035],[up+.034,.018]],
      [0x76a71d,0x87bc22,0xb3bb32][i%3],8,9);
  }
  for(let i=0;i<5;i++)f.rod([x+.01,z-.059,y+.08+i*.009],[x+.087,z+.016,y+.135+i*.006],.009,0xc52c0a,8,.002);
}

function urn(m,f,glass,y,tea){
  const u=.075,v=-.052,metal=tea?brass:silver,top=y+.475;
  f.lathe(u,v,[[y,.139],[y+.018,.155],[y+.043,.121],[y+.129,.116],[y+.157,.149],
    [y+.172,.142]],metal,5,20);
  if(tea){
    f.lathe(u,v,[[y+.16,.116],[y+.21,.143],[y+.336,.14],[y+.401,.117],[top,.135]],0xb65921,5,22);
    for(let i=0;i<28;i++){
      const c=Math.cos(i*tau/28),s=Math.sin(i*tau/28);
      f.rod([u+.14*c,v+.14*s,y+.213],[u+.138*c,v+.138*s,y+.337],.006,brass,5);
    }
  }else{
    // A clear air gap above the hibiscus drink and fresh citrus slices.
    f.lathe(u,v,[[y+.167,.126],[top-.071,.132]],0x890e26,10,20);
    glass.lathe(u,v,[[y+.154,.14],[y+.208,.145],[top-.042,.145],[top,.136]],0xead6c8,0,20,false);
    for(let i=0;i<7;i++){
      const a=i*tau/7;
      const p=(r,h)=>[u+r*Math.cos(a),v+r*Math.sin(a),top-.106+h];
      f.rod(p(.112,-.01),p(.129,0),.038,0xfc9631,8,.038,14);
      f.rod(p(.129,0),p(.135,.002),.032,0xffd37b,8,.032,14);
    }
  }
  f.lathe(u,v,[[top-.026,.139],[top-.006,.143],[top+.029,.048],[top+.032,.025],[top+.052,.017]],metal,5,20);
  f.lathe(u,v,[[top+.046,.023],[top+.069,.026]],black,4);
  f.rod([u,v+.111,y+.19],[u,v+.21,y+.19],.016,silver);
  f.rod([u,v+.206,y+.143],[u,v+.206,y+.222],.016,silver);
  f.box(u,v+.202,.053,.023,.024,y+.22,black,4);
  f.box(u,v+.143,.153,.008,.06,y+.265,cream,3);
  signLine(m,f,tea?'CHAI':'BISSAP',u,v+.149,y+.278,.131,.032,0x45251a);
  for(const z of [-.105,.074]){
    const topCup=y+(z<0?.256:.166);
    f.lathe(-.152,z,[[y,.055],[y+.097,.061],[topCup,.071]],cream,3);
    for(let h=y+.118;h<=topCup+.003;h+=.014)
      f.lathe(-.152,z,[[h,.071],[h+.006,.074]],0xc59e78,3);
  }
}

function pot(f,u,v,y,r,metal){
  const top=y+1.17*r;
  const color=metal?0xb56229:clay;
  f.lathe(u,v,[[y,r*.57],[y+.16*r,r*.83],[y+.57*r,r],[y+.91*r,r*.94],
    [top-.01,r*.76],[top,r*.85]],color,metal?5:6,18);
  f.lathe(u,v,[[top,r*.88],[top+r*.17,r*.66],[top+r*.28,r*.21]],metal?brass:0x894626,metal?5:6,18);
  f.lathe(u,v,[[top+.21*r,.015],[top+.45*r,.024]],black,1);
  for(const s of [-1,1])handle(f,u+s*.88*r,v,top-.38*r,s*.21*r,.026,metal?brass:clay);
}

function bowls(f,y,soup,paper){
  const u=.086,v=-.051,ink=soup?0x7d190e:0x113653;
  // Nested bowls have a shared flared foot. Only the top bowl has an
  // exposed inside. A narrow lip near each rim catches the pendant.
  const count=paper?7:5;
  for(let i=0;i<count;i++){
    const z=y+i*(paper?.022:.048),last=i===count-1;
    const rim=[[z,.073],[z+.016,.078],[z+.062,.108],[z+.09,.12]];
    if(last)rim.push([z+.089,.114],[z+.063,.101],[z+.024,.072]);
    f.lathe(u,v,rim,paper?0xc49566:cream,paper?3:6,16);
    f.lathe(u,v,[[z+.078,.117],[z+.088,.122]],ink,paper?3:6,16);
  }
  f.lathe(-.138,-.076,[[y,.047],[y+.169,.059],[y+.177,.052]],ink,6,14);
  for(let i=0;i<13;i++){
    const c=Math.cos(i*2.4),s=Math.sin(i*2.4);
    f.rod([-.138+.013*c,-.076+.014*s,y+.01],[-.138+.081*c,-.076+.073*s,y+.287+.009*(i%4)],.003,bamboo,1,.006,5);
  }
  // The soy cruet and covered ginger crock are separate from the place settings.
  for(const k of [-1,1]){
    const x=-.081+k*.083;
    const soy=k<0;
    if(soy){
      f.lathe(x,.114,[[y,.046],[y+.017,.056],[y+.056,.054],[y+.149,.026]],0x28120c,10,16);
      f.lathe(x,.114,[[y+.131,.026],[y+.149,.034],[y+.189,.026]],0xb8230e,6,14);
      f.rod([x-.023,.114,y+.163],[x-.051,.114,y+.173],.011,0xb8230e,6,.009,8);
    }else{
      f.lathe(x,.114,[[y,.062],[y+.021,.078],[y+.09,.073],[y+.131,.026]],ink,6,14);
      f.lathe(x,.114,[[y+.081,.075],[y+.089,.076]],brass,5,14);
      f.lathe(x,.114,[[y+.125,.012],[y+.146,.018]],black,6,10);
    }
  }
}

export function houseService(m,t,r,crystal){
  const f=fixtureFrame(m,t),h=t.y||1.01,y=h+.023;
  f.rounded(0,0,.496,.443,.014,h,.027,black,5);
  f.rounded(0,0,.477,.427,.009,h+.014,.025,r.finish.wood,1);
  switch(r.finish.spice){
    case 'shoyu':
    case 'broth':bowls(f,y,r.finish.spice==='broth',r.finish.quick==='poke');break;
    case 'coffee':coffee(f,y);break;
    case 'phin':phin(f,y);break;
    case 'tiffin':
    case 'steam':{
      const steel=r.finish.spice==='tiffin';
      layered(f,.1,-.045,y,steel?4:5,steel,.123);
      layered(f,-.127,.088,y,steel?2:3,steel,.092);
      break;
    }
    case 'mortar':mortar(f,y);break;
    case 'chai':
    case 'bissap':urn(m,f,fixtureFrame(crystal,t),y,r.finish.spice==='chai');break;
    case 'rice':
      layered(f,.085,-.029,y,2,false,.142);
      pot(f,-.13,.085,y,.088,false);
      break;
    case 'pots':
      pot(f,.07,-.048,y,.145,false);
      pot(f,-.139,.089,y,.082,true);
      break;
  }
}
