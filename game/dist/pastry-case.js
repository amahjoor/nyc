// Bakery and coffee displays share the case dimensions with the glass
// panes and walkable floor plan. Units are metres. The local +v axis
// points out of the case toward the customer.
import {miniByName} from './pastry-specials.js';
import { dressCounter } from './pastry-top.js';
import { fixtureFrame } from './room-model.js';

const brass=0xbe9251,walnut=0x62371f,dark=0x271b16,ivory=0xf7e4bd,steel=0x96948c;
const crumb=9, porcelain=6, glaze=8;
const tau=Math.PI*2;
const ring=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*tau/n));

// A crescent curves away from the customer at both ends. Several wraps
// of pastry tuck under the one before them.
function crescent(m,at,mini){
  const s=mini?.79:1;
  for(let i=0;i<7;i++){
    const slice=(q,envelope)=>{
      const a=((i+q)/7-.5)*2.63;
      const r=(.034-.014*a*a)*s*envelope;
      return ring(7,t=>{
        const radius=.064*s+r*1.19*Math.cos(t);
        return at(Math.sin(a)*radius,Math.cos(a)*radius-.044*s,.006+.022*s*Math.cos(a)+r*.82*Math.sin(t));
      });
    };
    m.skin([slice(-.08,.83),slice(.48,1),slice(1.08,.88)],i%2?0xd08932:0xe7a245,crumb,i===0||i===6);
  }
}

function twist(m,at){
  for(let i=0;i<4;i++){
    const strand=[];
    for(let k=0;k<=9;k++){
      const t=(k/9-.5)*2, angle=t*3.8+i*tau/4;
      strand.push(ring(6,s=>at(.086*t,.017*Math.cos(angle)+.023*Math.cos(s),
        .036+.014*Math.sin(angle)+.021*Math.sin(s))));
    }
    m.skin(strand,[0xe39646,0x794223,0xd4a356,0x693629][i],crumb);
  }
}

function loaf(m,at){
  const loop=(u,scale)=>ring(9,t=>at(u,.045*Math.cos(t)*scale,.005+(.044+.044*Math.sin(t))*scale));
  m.skin([-.092,-.08,-.057,0,.057,.08,.092].map((u,i)=>{
    const scale=[.18,.83,.97,1,.97,.83,.18][i];
    return loop(u,scale);
  }),0xa95f29,crumb);
  for(const x of [-.049,-.022,.008,.037]){
    const stripe=t=>at(x+t*.014,.031*t,.093-.012*t*t-Math.abs(x)*.072);
    for(const j of [-1,0])m.rod(stripe(j),stripe(j+1),j?.002:.005,0xedc577,crumb,j?.005:.002,5);
  }
}

function cookie(m,at,blackWhite){
  const base=(r,y)=>ring(16,t=>at(r*Math.sin(t),r*Math.cos(t),y));
  m.skin([base(.057,.001),base(.059,.011),base(.053,.023),base(.014,.026)],0xc3813c,crumb);
  if(blackWhite)for(const side of [-1,1]){
    const half=(r,y)=>Array.from({length:10},(_,k)=>at(side*r*Math.sin(k*Math.PI/9),r*Math.cos(k*Math.PI/9),y));
    m.skin([half(.055,.021),half(.054,.026),half(.017,.03)],side>0?0x412016:ivory,glaze);
  }
  else for(let k=0;k<9;k++){
    const a=k*2.4,r=Math.sqrt(k)*.016,x=r*Math.sin(a),z=r*Math.cos(a);
    m.rod(at(x,z,.021),at(x,z,.029),.006,0x482518,crumb,.004,5);
  }
}

function torus(m,at,ice,chip){
  const section=(t,scale)=>ring(13,a=>{
    const r=.038+.025*Math.cos(t)*scale;
    return at(r*Math.cos(a),r*Math.sin(a),.025+.022*Math.sin(t)*scale);
  });
  m.skin(Array.from({length:9},(_,k)=>section(tau*k/8,1)),ice?0xd88c34:0xc67a2e,crumb,false);
  if(ice)m.skin([section(.21,1.05),section(1.08,1.16),section(2.16,1.12),section(2.96,1.08)],ice,glaze,false);
  if(chip)for(let i=0;i<13;i++){
    const a=i*2.4,r=.031+(i%3)*.006,x=Math.cos(a)*r,z=Math.sin(a)*r;
    const y=ice?.05:.047;
    m.rod(at(x,z,y),at(x+.007*Math.cos(i),z+.007*Math.sin(i),y),.0025,
      ice?[0xef6578,0xfee5ad,0x5dbea1,0xffc235][i%4]:[0x402211,0xeed596][i%2],crumb,.002,4);
  }
}

function cake(m,at,muffin){
  const circle=(r,h,n=12)=>ring(n,t=>at(r*Math.cos(t),r*Math.sin(t),h));
  if(muffin){
    m.skin([circle(.031,0),circle(.043,.055)],0xb37941,crumb);
    for(let i=0;i<12;i++){
      const t=i*tau/12;
      m.rod(at(.032*Math.cos(t),.032*Math.sin(t),.004),at(.043*Math.cos(t),.043*Math.sin(t),.054),
        .002,0x945021,crumb,.003,4);
    }
    m.skin([circle(.041,.045),circle(.051,.058),circle(.038,.078),circle(.018,.087)],0xcf852a,crumb);
  }else{
    m.skin([circle(.064,0),circle(.065,.017)],0x8c4b22,crumb);
    m.skin([circle(.063,.016),circle(.063,.057),circle(.06,.063)],ivory,crumb);
    m.skin([circle(.06,.06),circle(.057,.066),circle(.041,.068)],0xcd3d27,glaze);
  }
  for(let i=0;i<(muffin?5:8);i++){
    const t=tau*i/5,r=muffin?.027:i>4?.01:.032,h=muffin?.081:.069;
    const x=r*Math.sin(t),z=r*Math.cos(t);
    const berry=(y,d)=>ring(6,a=>at(x+d*Math.cos(a),z+d*Math.sin(a),y));
    m.skin([berry(h-.007,.007),berry(h+.003,.011),berry(h+.012,.005)],muffin?0x392436:i%3?0x9c1318:0x331825,glaze);
  }
}
// Packed doughnuts have a sealed centre. Sandwiches split on the
// horizontal seam, around the actual filling rather than a painted stripe.
function filled(m,at,name){
  const circle=(h,r)=>ring(13,t=>at(Math.cos(t)*r,Math.sin(t)*r,h));
  const boston=/boston/i.test(name);
  m.skin([circle(.003,.036),circle(.017,.056),circle(.032,.057),circle(.044,.043)],0xcf8634,crumb);
  m.skin([circle(.028,.058),circle(.041,.052),circle(.048,.037),circle(.053,.012)],
    boston?0x542a1c:ivory,boston?glaze:crumb);
  m.rod(at(0,.054,.023),at(0,.059,.022),.009,boston?0xe5af63:0x9c172d,glaze,.006,6);
}

function spread(m,at,name){
  const lox=/lox/i.test(name),egg=/egg/i.test(name);
  const circle=(h,r)=>ring(13,t=>at(Math.cos(t)*r,Math.sin(t)*r,h));
  const crust=0xc37e2e;
  m.skin([circle(.005,.047),circle(.013,.066),circle(.027,.068)],crust,crumb);
  m.skin([circle(.026,.064),circle(.039,.067)],egg?0xf8c547:ivory,crumb);
  if(lox||egg){
    for(let j=0;j<3;j++){
      const leaf=(t,k)=>{
        const x=t*.053,z=(j-1)*.036+k*.018;
        return at(x,z,.042+.009*(k+1)*.5+.006*Math.sin(t*5+j));
      };
      for(let i=-3;i<3;i++)m.quad(leaf(i/3,1),leaf(i/3,-1),leaf((i+1)/3,-1),leaf((i+1)/3,1),
        egg?0xa33d17:j===1?0xec895d:0xdf6241,glaze);
    }
  }
  const h=lox||egg?.052:.039;
  m.skin([circle(h,.069),circle(h+.018,.063),circle(h+.031,.042),circle(h+.029,.024),circle(h,.013)],crust,crumb,false);
  if(!lox)return;
  for(let j=0;j<5;j++){
    const x=Math.cos(j*2.4)*.044;
    m.rod(at(x,.055,.042),at(x,.059,.043),.004,0x41532a,crumb,.004,5);
  }
}

const scoops=[0xfce0ae,0xfaaca4,0x72402d,0xb3c989,0xf4bc5d,0x995072];
function sundae(m,at,name){
  const conical=/cone|soft/i.test(name),tall=/sundae/i.test(name);
  const hoop=(h,r)=>ring(10,t=>at(r*Math.cos(t),r*Math.sin(t),h));
  const part=(h,a,r,b,tile,c)=>m.skin([hoop(h,a),hoop(r,b)],c,tile);
  if(conical){
    part(0,.037,.012,.033,5,brass);
    part(.009,.023,.046,.027,5,brass);
    part(.045,.029,.087,.045,14,0xe5a34b);
    part(.078,.043,.085,.046,9,0xc68636);
  }else if(tall){
    part(0,.033,.009,.033,5,steel);
    part(.009,.012,.043,.009,5,steel);
    part(.037,.018,.076,.051,5,steel);
    part(.074,.052,.079,.052,5,ivory);
  }else{
    part(.001,.04,.055,.047,6,0xf7e2ca);
    part(.018,.043,.035,.046,6,0x965552);
    part(.053,.048,.058,.048,6,ivory);
  }
  const base=conical?.089:tall?.081:.059;
  if(/soft/i.test(name)){
    const loops=[];
    for(let j=0;j<=29;j++){
      const q=j/29,t=6.7*Math.PI*q,r=.036*(1-q**1.76);
      loops.push(ring(7,u=>{
        const side=.014*(1-q**6*.98),d=r+Math.cos(u)*side;
        return at(d*Math.cos(t),d*Math.sin(t),base+.057*q+.019*q**4+Math.sin(u)*side);
      }));
    }
    m.skin(loops,ivory,glaze);
  }else{
    const cream=(x,z,h,col)=>m.skin([[0,.03],[.015,.035],[.029,.025],[.039,.01]].map(([y,r])=>
      ring(9,t=>at(x+Math.sin(t)*r,z+Math.cos(t)*r,h+y))),col,crumb);
    if(!conical&&!/italian/i.test(name)){
      cream(-.019,0,base-.009,scoops[2]);
      cream(.019,0,base-.011,scoops[1]);
      cream(0,.006,base+.021,scoops[0]);
    }else cream(0,0,base-.006,/italian/i.test(name)?0xf7ce73:scoops[1]);
    if(tall)m.rod(at(0,0,base+.061),at(.001,0,base+.071),.009,0xb82317,glaze,.008,7);
  }
}

function icedCake(m,at,{cake,icing,top},s=1){
  const disk=(h,r)=>ring(9,a=>at(s*r*Math.cos(a),s*r*Math.sin(a),s*h));
  m.skin([disk(0,.014),disk(.021,.021),disk(.025,.018)],cake,crumb);
  m.skin([disk(.023,.019),disk(.032,.017),disk(.036,.011),disk(.041,.006)],icing,glaze);
  m.skin([disk(.04,.005),disk(.045,.0035)],top,glaze);
}

function bun(m,at,name){
  const chocolate=/chocolate/i.test(name),pineapple=/pineapple/i.test(name);
  const coat=pineapple?0xeeb552:chocolate?0x663221:0xf9a29d;
  const arc=(h,r)=>ring(14,a=>at(r*Math.cos(a),r*Math.sin(a),h));
  m.skin([arc(.001,.039),arc(.012,.051),arc(.026,.048)],0xc67d34,crumb);
  // Bands of sugar crust broken by shallow scores on the curved top.
  for(let i=0;i<7;i++){
    const strip=a=>Array.from({length:8},(_,j)=>{
      const f=Math.PI*j/7;
      return at(.049*Math.sin(a)*Math.sin(f),-.048*Math.cos(f),.026+.024*Math.cos(a)*Math.sin(f));
    });
    const a=(i/7-.5)*Math.PI;
    m.skin([strip(a+.028),strip(a+Math.PI/14),strip(a+Math.PI/7-.028)],coat,crumb,false);
  }
  if(pineapple)for(let i=1;i<5;i++){
    const a=i*Math.PI/5,x=.049*Math.sin(a),z=-.048*Math.cos(a);
    m.skin([0,.0016].map(d=>ring(8,t=>at(x*Math.sin(t),z+d,.026+.0244*Math.sin(a)*Math.cos(t)))),0xae6325,crumb,false);
  }
}

export function pastry(m,at,name){
  const mini=miniByName.get(name);
  if(mini)return icedCake(m,at,mini);
  if(/cupcake/i.test(name))return icedCake(m,at,{cake:0xe4a75d,icing:0xed889f,top:0xc9344a},1.71);
  if(/concha|pineapple bun/i.test(name))return bun(m,at,name);
  if(/egg tart/i.test(name)){
    const flutes=(h,r)=>ring(18,a=>at(r*Math.cos(a),r*Math.sin(a),h));
    m.skin([flutes(.001,.024),flutes(.022,.04),flutes(.026,.038),flutes(.023,.032)],0xd29032,crumb,false);
    return m.skin([flutes(.022,.034),flutes(.024,.031)],0xffc73d,glaze);
  }
  if(/roast pork bun/i.test(name)){
    const edge=(h,r)=>ring(12,a=>at(r*Math.cos(a),r*Math.sin(a),h));
    return m.skin([edge(0,.036),edge(.024,.054),edge(.047,.043),edge(.058,.022)],ivory,crumb);
  }
  if(/jelly doughnut|boston cream/i.test(name))return filled(m,at,name);
  if(/bagel/i.test(name)&&/lox|cream cheese|egg/i.test(name))return spread(m,at,name);
  if(/sundae|cone|soft serve|scoops|banana split|italian ice/i.test(name))return sundae(m,at,name);
  if(/ice cream sandwich/i.test(name)){
    const layer=(h,r)=>ring(10,t=>at(r*Math.cos(t),r*Math.sin(t),h));
    for(const y of [.003,.039])m.skin([layer(y,.058),layer(y+.013,.059)],0x682e1b,crumb);
    return m.skin([layer(.014,.056),layer(.041,.057)],ivory,crumb);
  }
  if(/croissant|pastry|rugelach/i.test(name))return crescent(m,at,/rugelach/i.test(name));
  if(/babka|challah/i.test(name))return twist(m,at);
  if(/cookie/i.test(name))return cookie(m,at,/black/i.test(name));
  if(/bagel|bialy/i.test(name))return torus(m,at,null,/everything/i.test(name));
  if(/doughnut|half dozen/i.test(name))return torus(m,at,/chocolate/i.test(name)?0x532916:/sprinkle/i.test(name)?0xea8e91:ivory,/sprinkle/i.test(name));
  if(/cheesecake|muffin/i.test(name))return cake(m,at,/muffin/i.test(name));
  if(/cannoli/i.test(name)){
    m.rod(at(-.061,0,.028),at(.061,0,.028),.028,0xbf7234,crumb,.028,10);
    for(const s of [-1,1]){
      m.rod(at(s*.061,0,.028),at(s*.073,0,.028),.024,ivory,crumb,.015,8);
      for(let j=0;j<5;j++)m.rod(at(s*.071,.012*Math.sin(j*1.3),.03+.013*Math.cos(j*1.3)),
        at(s*.076,.012*Math.sin(j*1.3),.03+.013*Math.cos(j*1.3)),.004,0x412114,crumb,.002,4);
    }
    return;
  }
  loaf(m,at);
}

// The same layout supplies solid goods and the lettering quads. Each
// placard is drawn from the shop's live menu, including its selling price.
export function pastryTrays(room,t) {
  const [da,db]=t.face,w=da?t.d:t.w,d=da?t.w:t.d;
  const goods=(room.board?.lines||[]).filter(([name])=>
    / mini$|egg tart|concha|pineapple bun|pork bun|roll|loaf|cookie|croissant|cheesecake|cannoli|babka|rugelach|pastry|doughnut|muffin|bagel|bialy|sundae|italian ice|scoops|cone|banana split|ice cream sandwich|soft serve|challah|cupcake|boston cream|half dozen/i.test(name));
  if(!goods.length)goods.push(['Pastry']);
  const favorite={cupcakes:/mini/i,buns:/egg tart|bun/i,dulce:/concha/i,viennoiserie:/croissant|pastry/i,pasticceria:/cannoli|cheesecake/i,bread:/rye|challah/i,cookies:/cookie|cupcake/i,appetizing:/lox/i}[room.finish?.bakery];
  if(favorite)goods.sort((a,b)=>Number(favorite.test(b[0]))-Number(favorite.test(a[0])));
  const n=w<1.45?Math.max(1,Math.floor(w/.309)):Math.round(w/.66), pitch=(w-.044)/n;
  const base=t.y+(t.more?.deck??Math.max(.045,t.h-.34));
  const rows=t.h>.44?2:1;
  const trays=[];
  for(let row=0;row<rows;row++)for(let i=0;i<n;i++){
    const u=(i-(n-1)*.5)*pitch, v=row?-d*.047:0;
    const [name,price]=goods[(i+row*Math.ceil(goods.length*.5))%goods.length];
    trays.push({u,v,width:pitch-.026,depth:d-(row?.11:.068),y:base+.014+row*.187,
      name,price,row,
      card:[t.a+db*u+da*(d/2-.035),t.b-da*u+db*(d/2-.035),base+.015+row*.187]});
  }
  return trays;
}

function pastryCase(m,t,room){
  const {point,box,width:w,depth:d}=fixtureFrame(m,t);
  const base=t.more?.deck??Math.max(.045,t.h-.34);
  const front=d*.5-.012,y=t.y+base,top=t.y+t.h;
  box(0,0,w,d,base,t.y,walnut,1);
  box(0,0,w-.022,d-.021,.015,y,0xf2d9b3,porcelain);
  for(const s of [-1,1]){
    const a=s*(w/2-.012);
    box(a,0,.025,d,.021,top-.023,brass,5);
    for(const v of [front,-front])box(a,v,.024,.025,top-y,y,brass,5);
    for(const up of [y-.018,top-.023])box(0,s*front,w,.021,.02,up,brass,5);
  }
  const bays=Math.ceil(w/1.245);
  for(let i=1;i<bays;i++){
    const u=w*(i/bays-.5);
    box(u,-front,.025,.021,top-y,y,steel,5);
    box(u,front,.016,.02,top-y,y,brass,5);
    box(u,0,.02,d,.014,top-.019,brass,5);
  }
  box(0,-front+.048,w-.086,.033,.012,top-.036,0xffdda2,7);
  if(t.h>.44){
    box(0,-d*.047,w-.042,d-.076,.015,y+.185,steel,5);
    box(0,front-.067,w-.034,.018,.024,y+.183,brass,5);
    box(0,front-.12,w-.08,.03,.011,y+.174,0xffcc93,7);
  }
  for(const [i,tray] of pastryTrays(room,t).entries()){
    const {u,v,width,depth,name}=tray;
    const up=tray.y;
    box(u,v,width,depth,.012,up,dark,5);
    box(u,v,width-.018,depth-.02,.006,up+.012,ivory);
    box(u,front-.035,.176,.01,.079,up-.002,walnut,1);
    box(u,front-.028,.17,.004,.073,up+.001,brass,5);
    // A second row behind the front one. A few of the pastries have sold.
    const mini=miniByName.has(name);
    const count=Math.max(1,Math.floor(width/(mini?.072:name.includes('Loaf')?.191:.146)));
    for(let row=0;row<(depth>=.25?2:1);row++)for(let j=0;j<count;j++){
      if(row===0 && j===0 && i%3===2 && count>1)continue;
      const x=u+(j-(count-1)/2)*(width-.008)/count;
      const z=v+(depth>=.25?(row-.5)*depth*.416:0);
      const rot=.17*Math.sin(.5+i*1.704+j*5.74+row*.8);
      const scale=Math.min(1,width/count/(mini?.061:.184),depth/.24)*(.953+.045*Math.sin(j*3+i*4.1+row));
      const c=Math.cos(rot)*scale,s=Math.sin(rot)*scale;
      const at=(a,b,h)=>point(x+c*a+s*b,z+c*b-s*a,up+.018+scale*h*(1+.061*Math.cos(123*b+26*a+j*3+i)));
      // Soft contact baked into the parchment, under each item.
      const stain=(r,h)=>ring(8,a=>at(r*Math.sin(a),r*.64*Math.cos(a),h));
      m.skin([stain(mini?.025:.07,.0006),stain(mini?.017:.044,.0007)],0xab7f53,0);
      pastry(m,at,name);
    }
  }
}

function bakeryBase(m,t,room,crystal) {
  const casework=room.things.find(p=>p.shape==='showcase' && p.more?.items==='pastry');
  if(!casework)return false;
  const {wood,top,accent,feature,modern,fountain,ice}=room.finish;
  const {box,rounded,width:w,depth:d,rod}=fixtureFrame(m,{...t,face:casework.face});
  const lip=d*.5,up=casework.y,h=t.h;
  const trim=fountain||ice?steel:accent;
  box(0,0,w-.086,d-.047,.122,0,dark);
  box(0,0,w,d,up-.103,.103,wood,1);
  const bays=Math.max(1,Math.round(w/(modern?.169:fountain?.292:.762)));
  const run=w/bays;
  for(let i=0;i<bays;i++){
    const u=(i+.5)*run-w*.5;
    if(modern){
      rounded(u,lip,run-.012,.061,up-.142,.122,.03,feature,6);
    }else if(fountain){
      box(u,lip,run-.005,.032,up-.155,.137,top,6);
      box(u,lip+.016,.108,.006,.069,.257,feature,6);
    }else{
      box(u,lip,run-.052,.02,up-.19,.147,0x3e2520,1);
      box(u,lip+.01,run-.086,.014,up-.226,.164,feature,1);
      box(u,lip+.021,run-.139,.007,.009,.186,trim,5);
    }
  }
  for(const y of [.124,up-.038])box(0,lip,w,.038,.027,y,trim,5);
  if(fountain){
    rod([-w/2+.07,lip+.166,.222],[w/2-.07,lip+.166,.222],.026,steel,5);
    for(let i=0;i<=3;i++)rod([(i/3-.5)*(w-.228),lip,.172],[(i/3-.5)*(w-.228),lip+.166,.222],.021,steel);
  }
  // The solid spine ends at the inner pane of glass.
  const [da,db]=casework.face;
  const rear=(casework.a-t.a)*da+(casework.b-t.b)*db-(da?casework.w:casework.d)*.5;
  box(0,(rear-lip)/2,w-.016,lip+rear,h-up-.028,up,wood,1);
  box(0,0,w+.012,d+.014,.038,h-.101,wood,1);
  box(0,0,w+.021,d+.024,.013,h-.065,trim,5);
  rounded(0,0,w+.064,d+.073,.053,h-.053,.036,top,2);
  for(const s of [-1,1])box(s*(w/2-.02),0,.04,d,h-up-.09,up,wood,1);
  dressCounter(m,crystal,room,t,(at,name)=>pastry(m,at,name));
  return true;
}

export function pastryDisplay(m,room,t,crystal){
  if(t.counter==='pastry')return bakeryBase(m,t,room,crystal);
  if(t.shape!=='showcase'||t.more?.items!=='pastry')return false;
  pastryCase(m,t,room);
  return true;
}
