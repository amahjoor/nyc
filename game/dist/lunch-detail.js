import {fixtureFrame} from './room-model.js';
import {lunchPrints} from './lunch-finish.js';

const brass=0xb78d53, dark=0x262524, ivory=0xefe6d0, chrome=0xa4a69e, walnut=0x633d29;
const {PI,sin,cos}=Math;

// Vary the counter dressing with the kitchen. Everything here shares
// the indexed furniture batch and is built once, when a room streams in.
function crockery(m,a,b,y,n,r=.088,band=0x25416c){
  const up=y+.077+(n-1)*.023;
  m.lathe(a,b,[[y,.041],[y+.018,.045],[y+.045,.073],[up,r]],ivory,6,12,false);
  for(let j=0;j<n;j++){
    const edge=up-j*.023;
    m.lathe(a,b,[[edge-.017,r*.928],[edge-.006,r],[edge,r],[edge,r-.005]],ivory,6,12,false);
    m.lathe(a,b,[[edge-.01,r-.0001],[edge-.005,r+.0009]],band,6,12,false);
  }
  m.lathe(a,b,[[up,r-.004],[up-.032,r*.78],[up-.053,.046]],0xd6cbb5,6,12,false);
  m.lathe(a,b,[[up-.054,.046],[up-.053,.046]],ivory,6);
}

function basket(m,a,b,y,r,n,closed){
  const high=y+n*.074;
  m.lathe(a,b,[[y,r-.014],[y+.012,r],[high,r],[high,r-.009],[high-.015,r-.009]],0xc38a47,1,16,false);
  for(let j=0;j<n;j++){
    const edge=y+j*.074;
    m.lathe(a,b,[[edge+.008,r+.0008],[edge+.016,r+.0008]],0x8c582a,1,16,false);
    m.lathe(a,b,[[edge+.063,r+.001],[edge+.071,r+.001]],0xe0b578,1,16,false);
    m.box(a,b-r-.002,.018,.007,.046,edge+.019,0x956331,1);
  }
  m.lathe(a,b,[[high-.032,r-.003],[high-.014,r-.004]],0x967142,1,16);
  if(closed){
    for(let k=-5;k<=5;k++){
      const d=Math.sqrt(1-(k/5.7)**2);
      m.box(a+k*r*.166,b,r*.145,r*1.8*d,.009,high-.01,0xd3a15c,1);
    }
    for(const side of [-1,1])m.rod([a+side*.024,b,high],[a+side*.022,b,high+.021],.006,walnut,1);
    m.rod([a-.022,b,high+.021],[a+.022,b,high+.021],.006,walnut,1);
  }else{
    const count=r>.14?6:5;
    for(let i=0;i<count;i++){
      const x=a+cos(i*2*PI/count)*r*.57,z=b+sin(i*2*PI/count)*r*.57;
      m.lathe(x,z,[[high-.014,.031],[high+.003,.039],[high+.024,.031],[high+.033,.017],[high+.031,.005]],0xffe4bb,8,8);
      m.lathe(x,z,[[high+.031,.012],[high+.033,.009]],0xd8a267,8,6);
    }
  }
}

function seasonings(m,t,room){
  const {a,b,y}=t,s=Math.sign(a)||1;
  const f=room.finish;
  m.rounded(a,b,.169,.288,.015,y,.023,walnut,1);
  const base=y+.015;
  const caddy=a+s*.033;
  m.lathe(caddy,b-.079,[[base,.035],[base+.104,.039],[base+.111,.039],[base+.11,.032]],f.feature,6,9);
  m.lathe(caddy,b-.079,[[base+.085,.039],[base+.091,.04]],brass,5,9,false);
  for(let i=0;i<10;i++){
    const x=caddy+.02*cos(i*2.39),z=b-.079+.019*sin(i*2.39);
    m.rod([x,z,base+.105],[x+.019*cos(i*2.4),z+.023*sin(i*2.4),base+.20+.024*sin(i*5)],.0038,
      i%3===1?0x663022:0xc38d58,1,.003,4);
  }
  const soy=a-s*.032;
  m.lathe(soy,b+.058,[[base,.027],[base+.015,.041],[base+.079,.028],[base+.128,.019]],0x442019,10,9);
  m.lathe(soy,b+.058,[[base+.11,.025],[base+.134,.026],[base+.14,.017]],0xb72e21,6,10);
  m.rod([soy,b+.058,base+.132],[soy-s*.044,b+.058,base+.141],.013,0xb72e21,6,.006);
  m.lathe(a+s*.039,b+.018,[[base,.027],[base+.063,.031],[base+.068,.03]],0x8c3620,10,10);
  m.lathe(a+s*.039,b+.018,[[base+.066,.033],[base+.075,.032],[base+.082,.014]],chrome,5,10);
  m.rod([a+s*.051,b+.022,base+.079],[a+s*.067,b+.101,base+.109],.004,chrome,5);
  m.box(soy,b-.042,.046,.083,.061,base,chrome,5);
  for(let i=-1;i<=1;i++)m.box(soy+.009*i,b-.042,.006,.075,.033+i*.004,base+.061,ivory);
}

function teaService(m,a,b,y){
  m.lathe(a,b,[[y,.045],[y+.02,.067],[y+.061,.074],[y+.09,.06],[y+.099,.041]],ivory,6,12);
  m.lathe(a,b,[[y+.099,.047],[y+.106,.044],[y+.12,.01],[y+.128,.012]],0x427166,6,12);
  m.rod([a,b-.044,y+.047],[a,b-.123,y+.107],.024,ivory,6,.012,8);
  for(const k of [-1,1])m.rod([a,b+.044,y+.06+k*.029],[a,b+.095,y+.061+k*.031],.009,ivory,6);
  m.rod([a,b+.095,y+.03],[a,b+.095,y+.092],.009,ivory,6);
  for(const k of [-1,1]){
    const x=a+.119;
    m.lathe(x,b+k*.063,[[y,.026],[y+.063,.039],[y+.063,.034],[y+.05,.032]],ivory,6,10,false);
    m.lathe(x,b+k*.063,[[y+.045,.037],[y+.051,.038]],0x427166,6,10,false);
    m.lathe(x,b+k*.063,[[y+.048,.034],[y+.052,.034]],0x8f4b20,10,10);
  }
}

function teaBench(m,t,f){
  const {width:w,depth:d,box,point}=fixtureFrame(m,t),{h,color}=t;
  const u=(i,n)=>w*((i+.5)/n-.5);
  box(0,0,w-.09,d-.065,.088,0,dark,5);
  box(0,-.01,w-.012,d-.023,h-.158,.087,walnut,1);
  box(0,.015,w-.024,d-.008,.067,h-.125,color,12);
  box(0,.008,w-.018,d-.017,.014,h-.066,f.accent,6);
  box(0,.008,w-.026,d-.031,.053,h-.053,color,12);
  box(0,-d/2+.041,w,.107,.68,h-.047,color,12);
  const n=Math.round(w*6.6);
  for(let i=0;i<n;i++){
    const x=u(i,n),z=-d/2+.071;
    const rib=(y,depth,span)=>[-1,1].flatMap(sign=>[
      point(x+span*sign,z+depth*sign*.48,y),point(x+span*sign,z-depth*sign*.48,y)]);
    m.skin([rib(h-.012,.112,w/n*.49),rib(h+.507,.063,w/n*.49),rib(h+.572,.028,w/n*.453)],color,12);
  }
  box(0,-d/2+.044,w+.009,.113,.028,h+.62,f.accent,5);
  box(0,-d/2+.044,w-.004,.115,.044,h+.646,walnut,1);
}

// The display case uses a compact profile for each kind of pastry. A
// thinner golden egg custard, the pleated steamed buns, and a scored crust
// on a buttered roll are recognizable from the opposite side of the room.
function trayStock(m,a,b,y,index,kind){
  const r=.062+.004*sin(index*1.47);
  const ring=(h,w,n=14,fold=0)=>Array.from({length:n},(_,i)=>{
    const phi=2*PI*i/n, e=w*r*(1+(i%2?1:-1)*fold);
    return [a+e*cos(phi),b+e*sin(phi),y+h];
  });
  m.skin([ring(.0003,.92,9),ring(.0007,.81,9)],0xad7949);
  if(kind==='custard'){
    m.skin([ring(.001,.56,20),ring(.034,.77,20,.058),ring(.041,.734,20,.04),
      ring(.037,.637,20)],0xc47b29,9);
    m.lathe(a,b,[[y+.034,.63*r],[y+.037,.47*r],[y+.038,.12*r]],0xffc03c,8,12);
    return;
  }
  if(kind==='bao'){
    m.skin([ring(.001,.659),ring(.022,.89),ring(.047,.85,14,.026),ring(.064,.7,14,.104),
      ring(.076,.42,14,.32),ring(.078,.18,14,.24),ring(.067,.07)],0xffe9c2,8);
    return;
  }
  // Darker edges where the two halves meet, with the butter showing.
  const pat=kind==='butter';
  m.skin([ring(.001,.698),ring(.013,.925),ring(.029,.966),ring(.033,.867)],0xc5742f,9);
  if(pat)m.box(a,b-.017,.083,.068,.009,y+.032,0xffdf76,8);
  const z=pat?.01:0;
  m.skin([ring(.03+z,.86),ring(.04+z,1),ring(.056+z,.91),ring(.066+z,.72),
    ring(.073+z,.46),ring(.076+z,.26)],pat?0xf7ba4e:0xb8531c,pat?14:8);
  if(!pat){
    for(let i=0;i<6;i++)m.rod([a+.019*sin(i*1.97),b+.016*cos(i*1.58),y+.075],
      [a+.019*sin(i*1.97)+.004,b+.016*cos(i*1.58)+.002,y+.076],.0014,0xfee2a6,8);
  }
}

function servingCounter(m,crystal,t,f){
  const {box,rod,point,width:w,depth:d}=fixtureFrame(m,t);
  const h=t.h, tea=f.family==='teaRoom', wok=f.family==='wok',buns=f.family==='buns';
  const fascia=d/2-.015;
  box(0,0,w-.064,d-.065,.127,.008,dark,5);
  box(0,-.012,w-.014,d-.064,h-.181,.13,f.feature,tea?6:1);
  const bays=Math.max(2,Math.round(w/.588));
  if(tea || wok){
    for(let k=0;k<5;k++)box(0,fascia,w-.019,.014,.004,.151+.161*k,0x354237,4);
    for(let i=1;i<bays*3;i++)box(w*(i/(bays*3)-.5),fascia,.005,.014,h-.241,.15,0x424139,4);
    for(let j=0;j<2;j++)box(0,fascia+.005,w-.014,.017,.009,.65+.044*j,ivory,6);
  }else{
    for(let i=0;i<bays;i++){
      const x=w*((i+.5)/bays-.5),pitch=w/bays;
      for(let k=-2;k<=2;k++)box(x+k*pitch*.173,fascia,.035,.042,.625,.202,buns?0x50291e:walnut,1);
      for(const sign of [-1,1]){
        box(x+sign*pitch*.486,fascia,pitch*.05,.053,.72,.158,f.feature,1);
        box(x,fascia+.033,pitch*.963,.023,.019,.51+sign*.319,f.accent,5);
      }
    }
  }
  box(0,0,w,d,.041,h-.094,tea?chrome:brass,5);
  box(0,0,w+.014,d+.055,.052,h-.052,tea?0xdbc8a7:wok?ivory:0xb78762,tea||wok?2:1);
  box(0,fascia+.018,w-.052,.012,.012,h-.094,0xffd69c,7);
  rod([-w*.49,fascia+.029,.126],[w*.49,fascia+.029,.126],.014,tea?chrome:brass);
  // Ticket rail, receipt roll, sauces, stacks of clean bowls.
  const x=-w*.32,area=Math.min(.62,w*.28);
  if(w>2.31){
    const [a,b]=point(x,.179,h);
    const left=t.a+w*.374;
    if(tea)teaService(m,left,b,h);
    else crockery(m,left,b,h,4,.081,buns?0xb75332:0x3f5267);
    box(x,.135,.185,.106,.098,h,0x302f2c,4);
    box(x,.136,.123,.036,.023,h+.09,0x686964,5);
    box(x,.137,.085,.008,.069,h+.102,ivory);
    const high=h+.417;
    for(const s of [-1,1])box(x+s*area*.5,-.202,.015,.014,.421,h,chrome,5);
    box(x,-.202,area+.021,.032,.036,high,chrome,5);
    for(let j=-2;j<=2;j++){
      const u=x+area*.19*j,top=high-.126-.011*(j%3);
      box(u,-.202,area*.155,.004,high-top,top,j%2===0?ivory:0xdfcea2);
      for(let i=0;i<4;i++)box(u,-.199,area*(i%2?.089:.118),.003,.004,high-.02-.01*i,0x716254);
    }
    // A glass bakery warmer takes the place of the pickup bags.
    if(tea || buns){
      const center=w*.242,span=Math.min(w*.393,1.23);
      box(center,0,span,.51,.071,h,walnut,1);
      for(const sign of [-1,1])for(const side of [-1,1])box(center+sign*(span/2-.018),side*.228,.025,.03,.66,h,brass,5);
      box(center,0,span,.5,.048,h+.62,f.feature,1);
      for(let i=0;i<2;i++){
        const level=h+.09+i*.27;
        box(center,0,span-.017,.46,.017,level,chrome,5);
        box(center,.206,span-.043,.047,.022,level+.244,0xffcc7c,7);
        box(center,0,span-.046,.418,.003,level+.017,0xf3d49e,0);
        box(center,.226,span-.014,.019,.034,level-.003,brass,5);
        const row=Math.floor((span-.057)/.157);
        for(let j=0;j<row;j++)for(let k=0;k<2;k++){
          if(k && j===1 && !i)continue;
          const [a,b]=point(center+.155*(j-(row-1)*.5)+.008*sin(5*j+i),k?.086:-.086,0);
          const kind=i?(buns?'bao':'butter'):j<row*.44?'custard':'roast';
          trayStock(m,a,b,level+.020,2*j+13*k+i,kind);
        }
      }
      if(crystal){
        const x=span*.5;
        crystal.quad(point(center-x,.25,h+.07),point(center+x,.25,h+.07),
          point(center+x,.25,h+.619),point(center-x,.25,h+.619),ivory,13);
        for(const a of [center-x,center+x])
          crystal.quad(point(a,-.23,h+.07),point(a,.23,h+.07),point(a,.23,h+.619),point(a,-.23,h+.619),ivory,13);
      }
    }
  }
}

function tableTop(m,t,f){
  const tea=f.family==='teaRoom',edge=tea?chrome:brass;
  const {a,b,w,d}=t,h=t.y+t.h;
  m.rounded(a,b,w,d,.051,h-.051,.047,tea?ivory:f.family==='wok'?0xd2c6ab:0x855136,tea?2:1);
  m.rounded(a,b,w+.004,d+.004,.016,h-.039,.047,edge,5);
  if(t.more?.rail){
    for(let x=b-d/2+.106;x<b+d/2;x+=1.06){
      m.rod([a+.236,x,.582],[a-.188,x,.949],.012,brass);
      m.box(a+.229,x,.029,.043,.412,.553,chrome,5);
    }
    crockery(m,a+.127,b+d/2-.142,h,2,.067);
    return;
  }
  m.lathe(a,b,[[.004,.225],[.036,.212],[.071,.096],[.091,.041],[h-.13,.041],[h-.047,.14]],tea?chrome:dark,5,12);
  m.lathe(a,b,[[.057,.153],[.075,.085]],edge,5,12);
  m.lathe(a,b,[[h-.177,.044],[h-.151,.044]],edge,5,12);
}

export function lunchFixture(m,t,room,crystal){
  const f=room.finish;
  switch(t.shape){
    case 'checkoutCounter':servingCounter(m,crystal,t,f);break;
    case 'table':tableTop(m,t,f);break;
    case 'tableSupplies':seasonings(m,t,room);break;
    case 'bench':teaBench(m,t,f);break;
    case 'pickupSupplies':{
      const desk=room.things.find(thing=>thing.shape==='checkoutCounter');
      if(desk?.w>2.31 && (f.family==='teaRoom'||f.family==='buns'))break;
      if(f.family==='wok')return false;
      const {a,b,y}=t;
      if(f.family==='noodle'){
        crockery(m,a,b,y,5);
        crockery(m,a+.211,b+.034,y,3,.097);
      }else basket(m,a,b,y,.125,4,true);
      break;
    }
    case 'plates':{
      if(f.family==='teaRoom'||f.family==='buns')break;
      if(f.family==='wok')return false;
      basket(m,t.a,t.b,t.y,.129,2,false);break;
    }
    default:return false;
  }
  return true;
}

function pendant(m,a,b,f){
  const tea=f.family==='teaRoom',buns=f.family==='buns';
  const stem=tea?chrome:brass;
  m.lathe(a,b,[[2.769,.012],[3.008,.012],[3.027,.083],[3.057,.083]],dark,5,8);
  m.lathe(a,b,[[2.712,.071],[2.787,.044]],stem,5,12);
  if(tea){
    m.lathe(a,b,[[2.423,.048],[2.46,.106],[2.54,.151],[2.634,.143],[2.71,.087],[2.73,.046]],0xffdf9f,7,16);
    m.lathe(a,b,[[2.596,.226],[2.61,.241],[2.64,.222],[2.706,.145],[2.74,.041]],f.feature,6,16);
    m.lathe(a,b,[[2.594,.237],[2.61,.242]],brass,5,16);
    m.lathe(a,b,[[2.409,.018],[2.428,.053]],brass,5,10);
    return;
  }
  const color=buns?0xea643a:f.variant?0xffd098:0xee552a;
  const paper=buns?0xaf391b:f.variant?0xdbab60:0xc74020;
  const profile=[[2.304,.063],[2.349,.128],[2.417,.17],[2.499,.186],[2.567,.183],[2.66,.143],[2.727,.076]];
  m.lathe(a,b,profile,color,7,16);
  for(const [y,r] of profile)m.lathe(a,b,[[y-.005,r+.002],[y+.004,r+.002]],paper,6,16,false);
  m.lathe(a,b,[[2.285,.073],[2.31,.077]],brass,5,12);
  if(buns){
    for(let i=0;i<8;i++){
      const z=i*PI/4;
      const at=([y,r])=>[a+r*cos(z),b+r*sin(z),y];
      for(let k=1;k<profile.length;k++)m.rod(at(profile[k-1]),at(profile[k]),.005,0x9a361e,1,.005,4);
    }
    m.lathe(a,b,[[2.128,.028],[2.242,.014],[2.263,.02],[2.278,.01],[2.297,.004]],0xb0281b,3,10);
  }
}

export function lunchRoom(m,room){
  const {width,depth,finish:f,board}=room;
  const tea=f.family==='teaRoom',buns=f.family==='buns',wok=f.family==='wok';
  const half=width/2,strip=tea?chrome:f.accent;
  const wood=buns?0x4d261a:0x492a20;
  if(!wok){
    for(let b=1.5;b<depth-.245;b+=3){
      for(const side of [-1,1]){
        const x=side*width*.24;
        if(board && Math.abs(x-board.a)<board.w/2+.29 && Math.abs(board.b-b)<.62)continue;
        pendant(m,x,b,f);
      }
      if(!tea){
        m.box(0,b,width-.013,.139,.097,2.946,wood,1);
        m.box(0,b-.064,width-.025,.015,.018,2.952,f.accent,5);
      }
    }
  }
  if(board){
    // Printed side of the suspended board faces the room. A raised
    // marquee and narrow task light dress the service side underneath.
    m.box(board.a,board.b+.035,board.w+.113,.115,.067,board.up-.102,f.feature,1);
    m.box(board.a,board.b+.031,board.w-.029,.078,.016,board.up-.116,0xffe0a3,7);
    m.box(board.a,board.b+.055,board.w+.134,.134,.044,board.up+board.h+.039,f.feature,1);
  }
  for(const side of [-1,1]){
    const start=Math.max(.064,room.returns?.find(edge=>edge.side===side)?.length||0);
    const span=depth-start-.07;
    if(span<.18)continue;
    const middle=start+span/2,x=side*(half-.071);
    for(const [h,tone,tile,tall] of [[.012,dark,1,.094],[tea?1.236:1.136,strip,5,.033],[2.94,tea?f.feature:wood,1,.109]])
      m.box(x,middle,.098,span,tall,h,tone,tile);
    m.box(x,middle,.108,span,.018,2.919,strip,5);
    if(!wok){
      m.box(x,middle,.092,span,.06,2.85,tea?ivory:wood,1);
      m.box(x,middle,.115,span,.018,2.887,0xffce7e,7);
    }
    if(!tea && !wok && side<0 && span>3.8){
      for(const way of [-1,1]){
        const target=middle+way*Math.min(1.956,.375*span);
        for(let i=-1;i<=1;i++)m.box(x,target+.064*i,.067,.027,1.77,1.134,wood,1);
        for(let j=0;j<5;j++)m.box(x,target,.087,.171,.024,1.269+j*.357,wood,1);
      }
    }
  }
  for(const p of lunchPrints(room)){
    const edge=half-.052;
    m.box(edge,p.b,.084,p.h+.091,p.h+.09,p.up-.023,tea?f.feature:wood,1);
    // The photograph is inset in a thin brass frame.
    for(const sign of [-1,1])m.box(edge-.064,p.b+sign*(p.h+.069)/2,.026,.018,p.h+.108,p.up-.035,strip,5);
  }
  // Stainless wall shelves with tea ware or tubs over the packing area.
  const desk=room.things.find(t=>t.shape==='checkoutCounter');
  if(width>5.12 && desk?.face[1] && !room.things.some(t=>t.shape==='packingBench')){
    const center=half-.945,b=depth-.198;
    for(const h of [1.482,1.945]){
      m.box(center,b,1.48,.277,.036,h,tea?chrome:wood,tea?5:1);
      for(const sign of [-1,1])m.rod([center+sign*.541,b+.094,h-.204],[center+sign*.541,b-.074,h],.012,chrome);
      if(buns)basket(m,center+.389,b,h+.036,.118,3,true);
      else crockery(m,center+.389,b,h+.036,4,.092);
      for(let j=0;j<4;j++){
        const x=center-.552+j*.196;
        m.lathe(x,b,[[h+.036,.076],[h+.249,.076]],j%2?f.feature:0xa44b25,5,10);
        m.lathe(x,b,[[h+.235,.079],[h+.271,.079]],brass,5,10);
        m.box(x,b-.074,.067,.006,.114,h+.091,ivory);
      }
    }
  }
}
