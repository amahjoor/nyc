// Bakery and coffee displays share the case dimensions with the glass
// panes and walkable floor plan. Units are metres. The local +v axis
// points out of the case toward the customer.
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

function cake(m,at,muffin,scoop){
  const circle=(r,h,n=12)=>ring(n,t=>at(r*Math.cos(t),r*Math.sin(t),h));
  if(muffin||scoop){
    m.skin([circle(.031,0),circle(.043,.055)],scoop?0xf2e2c2:0xb37941,crumb);
    for(let i=0;i<12;i++){
      const t=i*tau/12;
      m.rod(at(.032*Math.cos(t),.032*Math.sin(t),.004),at(.043*Math.cos(t),.043*Math.sin(t),.054),
        .002,scoop?0xad2e29:0x945021,crumb,.003,4);
    }
    m.skin([circle(.041,.045),circle(.051,.058),circle(.038,.078),circle(.018,.087)],scoop||0xcf852a,crumb);
  }else{
    m.skin([circle(.064,0),circle(.065,.017)],0x8c4b22,crumb);
    m.skin([circle(.063,.016),circle(.063,.057),circle(.06,.063)],ivory,crumb);
    m.skin([circle(.06,.06),circle(.057,.066),circle(.041,.068)],0xcd3d27,glaze);
  }
  if(!scoop)for(let i=0;i<(muffin?5:8);i++){
    const t=tau*i/5,r=muffin?.027:i>4?.01:.032,h=muffin?.081:.069;
    const x=r*Math.sin(t),z=r*Math.cos(t);
    const berry=(y,d)=>ring(6,a=>at(x+d*Math.cos(a),z+d*Math.sin(a),y));
    m.skin([berry(h-.007,.007),berry(h+.003,.011),berry(h+.012,.005)],muffin?0x392436:i%3?0x9c1318:0x331825,glaze);
  }
}
function pastry(m,at,name){
  if(/croissant|pastry|rugelach/i.test(name))return crescent(m,at,/rugelach/i.test(name));
  if(/babka/i.test(name))return twist(m,at);
  if(/cookie/i.test(name))return cookie(m,at,/black/i.test(name));
  if(/bagel|bialy/i.test(name))return torus(m,at,null,/everything/i.test(name));
  if(/doughnut/i.test(name))return torus(m,at,/chocolate/i.test(name)?0x532916:/sprinkle/i.test(name)?0xea8e91:ivory,/sprinkle/i.test(name));
  if(/cheesecake|muffin/i.test(name))return cake(m,at,/muffin/i.test(name));
  if(/sundae|ice|scoops/i.test(name))return cake(m,at,false,/sundae/i.test(name)?0xf3cc94:/ice/i.test(name)?0xe48b83:0xc2d7a4);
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
    /roll|loaf|cookie|croissant|cheesecake|cannoli|babka|rugelach|pastry|doughnut|muffin|bagel|bialy|sundae|italian ice|scoops/i.test(name));
  if(!goods.length)goods.push(['Pastry']);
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
    const count=Math.max(1,Math.floor(width/(name.includes('Loaf')?.191:.146)));
    for(let row=0;row<(depth>=.25?2:1);row++)for(let j=0;j<count;j++){
      if(row===0 && j===0 && i%3===2 && count>1)continue;
      const x=u+(j-(count-1)/2)*(width-.008)/count;
      const z=v+(depth>=.25?(row-.5)*depth*.416:0);
      const rot=.17*Math.sin(.5+i*1.704+j*5.74+row*.8);
      const scale=Math.min(1,width/count/.184,depth/.24)*(.953+.045*Math.sin(j*3+i*4.1+row));
      const c=Math.cos(rot)*scale,s=Math.sin(rot)*scale;
      const at=(a,b,h)=>point(x+c*a+s*b,z+c*b-s*a,up+.018+scale*h*(1+.061*Math.cos(123*b+26*a+j*3+i)));
      // Soft contact baked into the parchment, under each item.
      const stain=(r,h)=>ring(8,a=>at(r*Math.sin(a),r*.64*Math.cos(a),h));
      m.skin([stain(.07,.0006),stain(.044,.0007)],0xab7f53,0);
      pastry(m,at,name);
    }
  }
}

function bakeryBase(m,t,room) {
  const {a,b,w,d,h}=t;
  const casework=room.things.find(p=>p.shape==='showcase' && p.more?.items==='pastry');
  if(!casework)return false;
  const lip=b-d/2, up=casework.y;
  m.box(a,b,w-.086,d-.047,.124,0,dark);
  m.box(a,b,w,d,up-.103,.103,walnut,1);
  const bays=Math.max(1,Math.round(w/.762));
  for(let i=0;i<bays;i++){
    const x=a+w*((i+.5)/bays-.5);
    m.box(x,lip-.002,w/bays-.056,.018,up-.188,.147,0x3e2520,1);
    m.box(x,lip-.012,w/bays-.089,.01,up-.228,.164,0x86452f,1);
  }
  for(const at of [.124,up-.043])m.box(a,lip-.013,w,.028,.026,at,brass,5);
  // Only the back of the worktop is solid behind the case. A full-width
  // opaque front would cover the trays and the lower half of the pane.
  const rear=b+d*.5, start=casework.b+casework.d*.5;
  if(rear>start)m.box(a,(rear+start)/2,w-.016,rear-start,h-up-.028,up,0x604633,1);
  m.box(a,b,w+.012,d+.014,.038,h-.101,walnut,1);
  m.box(a,b,w+.02,d+.02,.012,h-.065,brass,5);
  m.rounded(a,b,w+.065,d+.067,.053,h-.053,.036,0xf5e8cb,2);
  for(const side of [-1,1])m.box(a+side*(w/2-.02),b,.04,d,h-up-.09,up,walnut,1);
  return true;
}

export function pastryDisplay(m,room,t){
  if(t.counter==='pastry')return bakeryBase(m,t,room);
  if(t.shape!=='showcase'||t.more?.items!=='pastry')return false;
  pastryCase(m,t,room);
  return true;
}
