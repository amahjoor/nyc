import {giftMount} from './gift-mount.js';
import { fixtureFrame } from './room-model.js';
import { keepsake } from './city-gifts.js';
import { displayGift } from './keepsake-models.js';

const dark=0x25292a,walnut=0x573c29,ivory=0xe9ddbf,pale=0xf6eedb,steel=0x959797,brass=0xb28a4e;
const paints=[0xe2b451,0xe28439,0xbf4b34,0x812b31,0x7a414a,0x705571,0x373658,0x436485,0x377781,0x264f46,0x889063,0xd0b77e];
const signs=[-1,1];

function ticket(f,item,x,v,y,width=.237){
  f.box(x,v,width+.012,.013,width*.35+.009,y-.005,dark,5);
  const [kind,title]=item.name.split(' · ');
  f.tickets.push({point:f.point,x,v:v+.007,y,width,heading:title?kind.toUpperCase():item.form==='pencils'?'STUDIO  /  COLOUR':'NEW YORK  /  MODEL',
    title:(title||kind)+'  $'+item.price});
}

function drawers(f,up,h,count=3,cols=2){
  const {width:w,depth:d,theme:t}=f;
  const span=(w-.074)/cols;
  f.box(0,-.012,w-.023,d-.04,h,up,walnut,1);
  for(let i=0;i<count;i++)for(let j=0;j<cols;j++){
    const x=(j-(cols-1)/2)*span,rise=h/count,y=up+i*rise;
    f.box(x,d/2-.024,span-.009,.025,rise-.009,y+.004,t.wood,1);
    f.box(x,d/2-.01,.102,.013,.039,y+rise*.5-.016,brass,5);
    f.box(x,d/2-.002,.078,.005,.022,y+rise*.5-.007,ivory);
    f.box(x,d/2+.008,.109,.026,.012,y+rise*.5-.014,brass,5);
  }
}

function lowBase(f,height,files=false){
  const {width:w,depth:d,theme:t}=f;
  f.box(0,0,w-.104,d-.086,.092,0,dark);
  if(files)drawers(f,.092,height-.131,Math.max(1,Math.round((height-.13)/.148)),w>1.22?2:1);
  else {
    f.box(0,0,w-.029,d-.031,height-.116,.092,t.wood,1);
    const count=Math.max(1,Math.round(w/.431)),span=(w-.076)/count;
    for(let i=0;i<count;i++){
      const x=(i+.5-count/2)*span;
      f.box(x,d*.5-.009,span-.011,.018,height-.17,.121,t.feature,1);
      f.box(x,d*.5+.006,.096,.017,.017,height-.114,brass,5);
    }
  }
  f.box(0,0,w,d,.044,height-.044,t.wood,1);
}

function wrapDesk(f){
  const {theme:t,width:w,depth:d}=f;
  const s=t.side;
  lowBase(f,.941,t.gift==='press');
  f.box(0,d*.5-.004,w,.01,.009,.915,brass,5);
  if(f.room.shopScenes?.some(r=>r.id==='book-display'))return;
  // Kraft bags, folded gussets, twisted cord handles and three rolls
  // of ribbon. Keep the reader and the hand-off point on the other end.
  for(let i=0;i<3;i++){
    const x=s*(w/2-.233-.056*i),v=-.236+i*.103;
    const h=.263-i*.042;
    f.box(x,v,.217,.077,h,.941,i===1?t.accent:0xc19560,1);
    f.box(x,v,.204,.063,.004,.941+h,walnut);
    f.box(x,v+.041,.096,.005,.082,.915+h*.5,t.feature);
    f.print(x,v+.045,.922+h*.5,.067,.067,t.edition);
    for(const q of signs){
      const p=(k)=>[x+.047*Math.cos(k),v+q*.033,.941+h+.062*Math.sin(k)];
      for(let k=0;k<8;k++)f.rod(p(k*.3927),p((k+1)*.3927),.0033,ivory);
    }
  }
  for(let i=0;i<3;i++){
    const x=s*(w/2-.098-i*.125);
    f.lathe(x,.234,[[.941,.047],[.946,.047],[.946,.041],[.978,.041],[.98,.048],[.986,.048]],paints[i*4],1,12);
    f.lathe(x,.234,[[.986,.014],[.987,.014]],walnut,1,8);
  }
}

// A display package just behind the exposed article. The same illustrated
// face wraps several sizes, with a folded lid and a separate paper band.
function carton(f,x,v,y,w,d,h,tile,tint){
  f.box(x,v,w,d,h,y,tint,1);
  f.box(x,v,w+.006,d+.004,Math.min(.019,h*.2),y+h-.014,ivory);
  const span=Math.min(w-.02,h-.04);
  if(span>.022)f.print(x,v+d*.5+.001,y+(h-span)*.5-.005,span,span,tile);
}

function paperStack(f,x,z,y,w,d,count,seed){
  for(let i=0;i<count;i++){
    f.box(x+.004*Math.sin(i+seed),z,w,d,.023,y+i*.024,paints[(seed+i*2)%12],1);
    f.box(x,z+d*.5,w-.016,.008,.015,y+i*.024+.004,pale);
  }
  f.box(x,z,.026,d+.01,.001,y+count*.024,ivory);
  f.box(x,z+d*.5+.005,.025,.005,count*.024,y,ivory);
}

function cupOfBrushes(f,x,z,y,i){
  f.lathe(x,z,[[y,.058],[y+.12,.068],[y+.135,.069],[y+.143,.059]],paints[i%12],6,12);
  f.lathe(x,z,[[y+.14,.051],[y+.144,.055]],dark,1,10);
  for(let j=0;j<8;j++){
    const a=j*2.4+i,h=.255+.06*Math.cos(j*3.718+i);
    const p=r=>[x+Math.cos(a)*.093*r,z+.078*r*Math.sin(a),y+.098+h*r];
    f.rod(p(0),p(.76),.0056,paints[(i+j)%12],1);
    f.rod(p(.76),p(.86),.009,steel,5,.011);
    f.rod(p(.86),p(1),.012,j%3===0?0x954532:walnut,1,.0028);
  }
}

function swatchWall(f,y,seed,h){
  const {width:w,depth:d}=f;
  const colors=Math.max(4,Math.floor((w-.16)/.079));
  for(let i=0;i<colors;i++){
    const x=(i-(colors-1)*.5)*(w-.156)/colors;
    const color=paints[(seed+Math.floor(12*i/colors))%12];
    const top=y+Math.min(h-.043,.153+.019*(i*3%4));
    f.lathe(x,d/2-.088,[[y,.03],[top-.045,.03],[top-.018,.018],[top,.018]],color,6,7);
    f.lathe(x,d/2-.088,[[top,.019],[top+.021,.019]],dark,5,7);
    f.box(x,d/2-.056,.039,.008,.048,y+.024,paperLabel(i));
  }
}
const paperLabel=i=>i%3?pale:ivory;

function poster(f,x,v,y,w,tile){
  f.box(x,v,w,.027,w+.054,y,dark,1);
  f.box(x,v+.016,w-.017,.009,w+.036,y+.009,pale);
  f.print(x,v+.021,y+.044,w-.054,w-.054,tile);
}

// A peg rail and overlapping, tilted editions. The empty strip at each
// bottom edge takes the brass lip, never the illustration.
function cardRow(f,y,seed,h){
  const {width:w,depth:d}=f;
  const n=Math.max(2,Math.floor((w-.122)/.205)),step=(w-.116)/n;
  for(let i=0;i<n;i++){
    const x=(i+.5-n/2)*step;
    const width=Math.min(step-.013,h-.038);
    f.box(x,d*.5-.136,width,.055,width+.023,y,ivory);
    f.print(x,d*.5-.107,y+.016,width-.009,width-.009,(seed+i)%16);
  }
  f.box(0,d*.5-.091,w-.076,.012,.015,y+.014,brass,5);
}

function brassStand(f,x,v,y,width){
  const span=Math.min(.14,width*.43);
  for(const s of signs){
    const offset=x+s*span*.34;
    f.rod([offset,v-.062,y],[offset,v-.018,y+.084],.0042,brass);
    f.rod([offset,v+.014,y],[offset,v-.018,y+.084],.0042,brass);
  }
  f.box(x,v+.011,span,.017,.008,y,brass,5);
}

function mountedSample(f,t){
  const mount=giftMount(f.room,t);
  if(mount.flat)brassStand(f,mount.u,mount.v,mount.rest,mount.options.width);
  const start=f.m.indexMark();
  displayGift(f.m,mount,mount.item,0,0,mount.base,mount.options);
  f.editions.set(t,{start,end:f.m.indexMark()});
}

function showOnShelf(f,item,x,v,y,width,height,grow=1,yaw=0){
  const flat=['frame','folio','journal','card'].includes(item.form);
  if(flat)brassStand(f,x,v,y,width);
  displayGift(f.m,f,item,x,v,y+(flat?.006:0),{width,height,depth:f.depth-.081,
    enlarge:grow,yaw:flat?0:yaw,lean:flat?.135:0});
}

function bay(f,t){
  const {theme:p,width:w,depth:d}=f;
  const base=t.shape==='lowCase'?.346:.664,short=t.h<1.3;
  const seed=t.batch+p.seed%16;
  const type=p.gift,files=type==='press'||type==='paper';
  const ink=type==='studio';
  lowBase(f,base,files&&!short);
  const shelves=short?1:4;
  const step=(t.h-base-.065)/shelves;
  f.box(0,-d*.5+.018,w,.036,t.h-base,base,files?walnut:p.feature,1);
  for(const s of signs)f.box(s*(w*.5-.021),0,.039,d,t.h-base,base,p.wood,1);
  f.box(0,0,w,d,.062,t.h-.062,p.wood,1);
  f.box(0,d*.5,w-.022,.009,.016,t.h-.042,p.accent,5);
  for(let i=0;i<shelves;i++){
    const y=base+i*step;
    if(i)f.box(0,0,w-.052,d-.017,.029,y-.029,p.wood,1);
    // Linear strip under the shelf above.
    f.box(0,d*.5-.063,w-.14,.027,.008,y+step-.037,ivory,7);
    const n=i+seed;
    if(i===(short?0:1)){
      const featured=t.featured;
      if(short)showOnShelf(f,featured,0,.017,y,w*.37,step-.08,1.24,.219);
      else mountedSample(f,t);
      for(const s of signs){
        const x=s*w*.305;
        if(ink && step>.394)cupOfBrushes(f,x,0,y,seed);
        else if(w>1.065 && s>0 && !files){
          // The maker's card beside a sample doubles as its backing label.
          const tile=(p.edition+t.batch)%16;
          showOnShelf(f,keepsake('card',tile),x,.029,y,w*.22,step-.08,1.077);
        }else carton(f,x,0,y,Math.min(.213,w*.188),.178,.199,(n+s+16)%16,pale);
      }
      ticket(f,featured,0,d*.5+.003,y-.067,Math.min(.213,w*.23));
    }else if(ink && (i===2 || i===0))swatchWall(f,y,n,step);
    else if(i===2 && (type==='souvenir'||files))cardRow(f,y,n,step);
    else if(files && (i===0 || i===2 || n%2===0)){
      const piles=Math.max(1,Math.floor((w-.13)/.29));
      for(let j=0;j<piles;j++){
        const x=(j+.5-piles/2)*(w-.112)/piles;
        paperStack(f,x,.023,y,.239,.258,4+(n+j*7)%7,n+j);
      }
    }else{
      const count=Math.max(2,Math.floor((w-.113)/.244));
      const pitch=(w-.122)/count;
      for(let j=0;j<count;j++){
        const x=(j+.5-count/2)*pitch;
        if(j===count-1 && (i+n)%3===1 && w>1.02){
          const tile=(n*3+j)%16;
          const other=keepsake(files?'journal':'folio',tile);
          showOnShelf(f,other,x,.011,y,pitch-.027,step-.061);
        }else{
          const top=.179+.022*((j+n*5)%6);
          carton(f,x,.002,y,Math.min(pitch-.019,.241),.18,top,(n*3+j)%16,
            [ivory,p.accent,paints[(n+j)%12],pale][(n+j*7)%4]);
        }
      }
    }
  }
}

function gallery(f,t){
  const {theme:p,width:w,depth:d}=f;
  const warm=t.batch%3===0;
  if(warm)lowBase(f,.596,true);
  const item=t.featured;
  const tile=item.tile;
  const max=Math.min(w-.17,.86);
  const v=-d/2+.044;
  // Split the wall between a large print on wire and a changeable pair.
  if(t.batch%3===1 && w>1.045){
    const width=Math.min(.623,(w-.14)*.47);
    // Pair a work for sale with a study outside the shop's current
    // edition. The next featured work may be only one bay away.
    const other=Array.from({length:16},(_,i)=>i).filter(id=>!p.items.some(item=>item.tile===id));
    for(const s of signs){
      const x=s*w*.236;
      poster(f,x,v,1.316,width,s===1?tile:other[(t.batch+p.seed)%other.length]);
      f.rod([x,v-.014,1.316+width],[x,v-.014,2.365],.0037,steel);
    }
  }else{
    poster(f,0,v,1.588-max*.5,max,tile);
    for(const s of signs)f.rod([s*max*.307,v-.012,1.59+max*.5],[0,v-.015,2.365],.0034,steel);
  }
  f.box(0,v-.023,w,.037,.032,2.352,p.wood,1);
  const rest=.872;
  if(warm)f.box(-w*.239,0,w*.389,d-.04,rest-.596,.596,pale);
  if(!warm){
    f.box(0,0,w,d,.061,rest-.061,p.wood,1);
    for(const s of signs)f.rod([s*w*.31,d*.27,rest-.059],[s*w*.31,-d*.39,rest-.217],.017,dark);
  }
  mountedSample(f,t);
  ticket(f,item,w*.207,d*.5,rest,.241);
}

function typeCase(f,t){
  const {theme:p,width:w,depth:d}=f;
  lowBase(f,.93,true);
  f.box(0,-d*.5+.043,w,.086,1.476,.93,p.wood,1);
  const n=Math.max(3,Math.round((w-.05)/.214));
  const pitch=(w-.05)/n;
  for(let j=0;j<5;j++){
    const y=1.38+j*.206;
    f.box(0,-.059,w,.299,.019,y,walnut,1);
    for(let i=0;i<n;i++){
      const x=(i+.5-n/2)*pitch;
      f.box(x-pitch/2,-.059,.023,.299,.188,y+.019,p.wood,1);
      const height=.036+(.05*(i+3)+j*.019)%.11;
      f.box(x,-.065,pitch-.031,.26,height,y+.019,paints[(i+j)%12],1);
      f.box(x,.07,pitch*.5,.016,.028,y+.031,ivory);
    }
  }
  for(const s of signs)f.box(s*(w/2-.024),-.053,.048,.322,1.47,.93,p.wood,1);
  mountedSample(f,t);
  ticket(f,t.featured,0,d/2,.895);
}

function frontDisplay(f,t){
  const {theme:p,width:w,depth:d}=f;
  const y=.489;
  f.box(0,0,w,d,y,0,p.feature,1);
  for(const s of signs)f.box(0,s*d*.5,w,.022,.018,.398,brass,5);
  f.box(0,0,w+.02,d+.013,.036,y,p.wood,1);
  for(const s of signs){
    const x=s*w*.295;
    f.lathe(x,0,[[y+.036,.117],[y+.112,.117]],ivory,1);
    const item=p.items[(s>0?3:5)];
    showOnShelf(f,item,x,0,y+.112,w*.22,.247,1.05,s*-.435);
  }
  showOnShelf(f,t.featured,0,.018,y+.036,w*.321,.345,1.34,.285);
  ticket(f,t.featured,0,d/2,y-.162);
}

// The motor turns only the basket. The central stem, sign and ticket are
// fixed so that reading the price doesn't mean chasing a moving target.
function cardWheel(f,t,turns){
  const {m,theme:p}=f;
  f.lathe(0,0,[[.005,.313],[.035,.313],[.045,.293],[.071,.128],[.137,.062],[.148,.041]],dark,5,24);
  f.lathe(0,0,[[.034,.315],[.044,.314]],brass,5,24);
  f.lathe(0,0,[[.143,.027],[1.549,.027]],dark,5);
  f.lathe(0,0,[[1.512,.062],[1.553,.062],[1.581,.037]],brass,5);
  f.box(0,0,.238,.034,.213,1.561,p.feature,1);
  for(const s of signs){
    f.box(0,s*.019,.21,.007,.19,1.574,pale);
    const a=m.right*.088*s;
    const q=(x,y)=>f.point(x,s*.024,y);
    m.quad(q(a,1.58),q(-a,1.58),q(-a,1.756),q(a,1.756),0xffffff,0,t.featured.tile);
  }
  ticket(f,t.featured,0,.033,1.47);
  const start=m.mark();
  const z=.264;
  for(let j=0;j<5;j++){
    const h=.342+j*.233;
    f.lathe(0,0,[[h,.055],[h+.03,.055]],brass,5,8);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const x=Math.sin(a),v=Math.cos(a);
      const pos=(u,d,k)=>[x*d+v*u,v*d-x*u,h+k];
      const pt=(u,d,k)=>f.point(...pos(u,d,k));
      f.rod(pos(0,.028,0),pos(0,z,0),.007,dark);
      f.rod(pos(-.107,z,.041),pos(.107,z,.041),.004,brass);
      if(!j)f.rod(pos(-.106,z,.007),pos(-.106,z,1.122),.006,dark);
      const seed=p.edition+i+j*9;
      const inset=.008+.004*(seed%4);
      const r=m.right*.092;
      // Folded steel pocket with a stack of cards leaning back against it.
      m.quad(pt(-.106,.219,0),pt(.106,.219,0),pt(.106,z,0),pt(-.106,z,0),dark,5);
      m.quad(pt(r,z-.002,0),pt(-r,z-.002,0),pt(-r,z-inset,.204),pt(r,z-inset,.204),pale);
      const point=(k,h)=>pt(k,z-.001-(inset-.002)*h/.204,h);
      m.quad(point(r*.91,.026),point(-r*.91,.026),point(-r*.91,.193),point(r*.91,.193),0xffffff,0,seed%16);
      m.quad(pt(r,z-inset,.204),pt(-r,z-inset,.204),pt(-r,z-inset-.026,.204),pt(r,z-inset-.026,.204),ivory);
      for(const side of signs)m.quad(pt(side*r,z-.002,0),pt(side*r,z-inset,.204),
        pt(side*r,z-inset-.026,.204),pt(side*r,z-.028,0),ivory);
    }
  }
  turns.push({start,end:m.mark(),pivot:[t.a,t.b],period:33});
}

function table(f,y,frame=walnut){
  const {width:w,depth:d,theme:t}=f;
  for(const s of signs){
    for(const a of signs)f.box(s*(w/2-.126),a*(d/2-.098),.064,.064,y-.067,0,frame,1);
    f.box(s*(w/2-.126),0,.071,d-.131,.064,.18,frame,1);
    f.box(0,s*(d/2-.098),w-.19,.07,.111,y-.171,t.wood,1);
  }
  f.box(0,0,w-.224,.044,.049,.193,frame,1);
  f.rounded(0,0,w,d,.075,y-.075,.033,t.wood,1);
}

function replicas(f,t,crystal){
  const {width:w,depth:d,theme:p}=f;
  const glass=t.shape==='glassCase',solo=t.shape==='plinth';
  const h=glass?.761:solo?.9:.802;
  if(glass || solo){
    lowBase(f,h);
    f.box(0,0,w-.065,d-.045,.019,h,solo?pale:p.feature);
  }else table(f,h,dark);
  const rise=h+(glass||solo?.019:0);
  const width=w*(solo?.671:.35);
  const y=rise+(glass?.082:solo?.04:.146);
  f.lathe(0,0,[[rise,width*.48],[y-.009,width*.48],[y,width*.466]],ivory,1,24);
  f.lathe(0,0,[[rise+.011,width*.483],[rise+.021,width*.482]],brass,5,24);
  showOnShelf(f,t.featured,0,0,y,width*.884,glass?.372:.573,solo?1.68:1.42,-.149);
  if(!solo)for(const s of signs){
    const x=s*w*.324;
    const prev=(t.batch+(s>0?2:4))%p.items.length;
    const item=p.items[prev];
    f.rounded(x,-.073,w*.247,.322,.038,rise,.021,pale);
    showOnShelf(f,item,x,-.073,rise+.038,w*.221,.344,1.206,-s*.319);
    f.box(x,.184,.22,.112,.021,rise,pale);
    f.box(x,.184,.018,.114,.025,rise,p.feature);
  }
  ticket(f,t.featured,0,d*.5+.004,h-.103,.264);
  if(!glass)return;
  for(const s of signs){
    for(const a of signs)f.box(s*(w/2-.015),a*(d/2-.015),.023,.023,t.h-h,h,brass,5);
    f.box(0,s*(d/2-.015),w-.018,.026,.032,t.h-.032,p.wood,1);
    f.box(s*(w/2-.015),0,.026,d-.024,.032,t.h-.032,p.wood,1);
    f.box(0,s*(d/2-.037),w-.1,.014,.008,t.h-.028,pale,7);
  }
  const g=fixtureFrame(crystal,t);
  g.box(0,0,w-.022,d-.022,t.h-h-.019,h+.008,0xe4f4f4,13);
}

function printBin(f,t){
  const {width:w,depth:d,theme:p}=f;
  table(f,.64);
  f.box(0,-d*.5+.041,w,.047,.297,.64,p.wood,1);
  const cols=Math.max(3,Math.floor((w-.09)/.324)),span=(w-.08)/cols;
  for(let i=0;i<=cols;i++){
    const x=(i-cols*.5)*span;
    f.box(x,0,.023,d,.164,.64,p.wood,1);
    if(i===cols)break;
    for(let j=0;j<6;j++){
      const tile=(p.edition+j+i)%16;
      const item=(i===Math.floor(cols/2)&&j===0)?t.featured:keepsake('folio',tile);
      const v=.298-.096*j;
      f.box(x+span/2,v-.018,span-.061,.052,.046,.64,paints[(i+j)%12]);
      displayGift(f.m,f,item,x+span/2,v,.686,{width:span-.036,height:.39,lean:.154+j*.019,enlarge:1.13});
    }
  }
  f.box(0,d*.5-.022,w,.041,.118,.64,p.feature,1);
  f.box(0,d*.5-.022,w,.043,.016,.758,brass,5);
  ticket(f,t.featured,0,d*.5+.005,.657,.281);
}

function easel(f,t){
  const {width:w,theme:p}=f;
  for(const s of signs){
    f.rod([s*w*.436,.327,.012],[s*.062,-.041,1.695],.033,p.wood,1,.029,4);
    f.rod([s*.024,-.266,.496],[s*w*.312,.212,.496],.009,steel);
    f.rod([s*w*.427,.317,.012],[s*w*.423,.309,.057],.036,dark,5,.036,4);
  }
  f.rod([0,-.371,.011],[0,-.059,1.559],.042,walnut,1,.035,4);
  f.rod([0,.16,.666],[0,-.069,1.796],.051,p.wood,1,.049,4);
  f.box(0,.195,w-.086,.205,.041,.694,p.wood,1);
  f.box(0,.283,w-.083,.023,.028,.735,walnut,1);
  const item=t.featured;
  const scale=displayGift(f.m,f,item,0,.227,.735,{width:w-.124,height:.879,enlarge:1.7,lean:.199});
  const top=.735+(item.form==='frame'?.508:.304)*scale*Math.cos(.199);
  f.box(0,.201-.199*(top-.735),.209,.131,.043,top,p.wood,1);
  f.rod([0,.142,top+.02],[0,.192,top+.02],.016,brass);
  ticket(f,item,0,.292,.633);
}

function writing(f,t){
  const {width:w,depth:d,theme:p}=f;
  const y=.859;
  const art=t.shape==='workTable';
  if(art)table(f,y);
  else lowBase(f,y,true);
  f.rounded(0,0,w-.121,d-.092,.005,y,.032,art?ivory:p.feature);
  const h=y+.005;
  if(art){
    for(let i=0;i<3;i++)cupOfBrushes(f,(i-1)*.213,-.168,h,i+1);
    for(let i=0;i<6;i++){
      const x=-w*.37+(i%2)*.114,v=(1-Math.floor(i/2))*.141;
      f.lathe(x,v,[[h,.046],[h+.096,.05],[h+.103,.038]],paints[(i*2+t.batch)%12],6);
      f.lathe(x,v,[[h+.102,.039],[h+.122,.04]],pale,6);
    }
    const x=w*.313;
    f.rounded(x,-.033,.247,.337,.033,h,.018,walnut,1);
    f.box(x,-.033,.223,.312,.023,h+.029,pale);
    for(let i=0;i<12;i++)f.lathe(x+(i%3-1)*.066,-.033+(Math.floor(i/3)-1.5)*.072,
      [[h+.052,.027],[h+.059,.025]],paints[i],6,9);
    for(const s of signs)f.rod([x-.123,.17+s*.01,h+.009],[x+.143,.189+s*.01,h+.008],.006,walnut,1);
  }else{
    for(const s of signs){
      const x=s*w*.312;
      paperStack(f,x,.143,h,.27,.236,3+(t.batch+(s>0?3:1))%5,p.seed%12+(s>0?0:3));
      paperStack(f,x,-.153,h,.241,.191,3+t.batch,t.batch+7);
    }
    const first=p.items.find(i=>i.form==='pencils');
    if(first)displayGift(f.m,f,first,.175,-.128,h);
    f.box(-.12,-.135,.179,.197,.049,h,ivory);
    f.box(-.12,-.135,.026,.201,.055,h,p.accent);
  }
  mountedSample(f,t);
  ticket(f,t.featured,0,d*.5+.003,y-.071);
}

function platen(f,t){
  const {width:w,theme:p}=f;
  // Crown, rails and chase between two cast frames. The flywheel sits
  // across the aisle from the angled tympan and the finished proof.
  const iron=0x22382e,blue=0x1e2832,x=-.093;
  const span=Math.min(w*.231,.303);
  f.rounded(0,0,w,.991,.08,0,.043,walnut,1);
  for(const s of signs){
    const a=x+span*s;
    for(const k of signs){
      f.rod([a,.321*k,.095],[a,.139*k,.849],.061,iron,5,.045,8);
      f.rounded(a,.321*k,.184,.171,.041,.08,.023,dark,5);
      f.lathe(a+.056,.321*k,[[.121,.019],[.133,.019]],brass,5,6);
    }
    f.rod([a,-.25,.328],[a,.214,.339],.036,iron);
    f.rod([a,.173,.731],[a,-.258,1.291],.065,iron,5,.044,10);
    f.rod([a,-.247,1.251],[a,-.052,1.54],.029,brass);
    f.rod([a,-.252,1.248],[a,.176,.934],.026,iron);
    f.rod([a,-.19,.762],[a,.244,.957],.052,iron,5,.039,8);
    for(const k of signs)f.rod([a,k*.312,.128],[a,k*.145,.783],.011,brass);
    f.rod([a,.189,.881],[a,.127,1.244],.029,steel);
  }
  f.box(x,-.037,span*2+.137,.457,.122,.729,iron,5);
  f.box(x,.129,span*2+.114,.22,.062,.858,dark,5);
  f.box(x,.332,span*2+.072,.289,.042,.916,p.wood,1);
  f.box(x,.331,.512,.276,.02,.956,pale);
  f.box(x,-.123,span*2-.111,.059,.357,.835,blue,5);
  for(let i=0;i<4;i++){
    const h=1.211+i*.085,v=-.114+.025*i;
    f.rod([x-span-.043,v,h],[x+span+.043,v,h],.018,brass,5,.018,10);
    f.rod([x-span+.048,v,h],[x+span-.048,v,h],.041,i===2?0xa4412a:dark,5,.041,12);
  }
  f.rod([x,-.098,1.416],[x,-.053,1.561],.026,iron);
  f.rod([x,-.118,1.493],[x,-.088,1.543],.234,dark,5,.234,24);
  f.rod([x,-.088,1.543],[x,-.085,1.552],.226,0x812b25,6,.226,24);
  const a=w*.5-.119,h=.727,v=-.011,r=.409;
  f.rod([x-span-.146,v,h],[a+.086,v,h],.039,steel,5,.039,10);
  f.rod([a-.064,v,h],[a+.065,v,h],.074,iron,5,.069,12);
  const count=36;
  const rim=(i,k=0)=>[a+k,v+r*Math.cos(i*Math.PI*2/count),h+r*Math.sin(i*Math.PI*2/count)];
  for(let i=0;i<count;i++){
    f.rod(rim(i),rim(i+1),.039,iron,5,.039,8);
    f.rod(rim(i,.038),rim(i+1,.038),.013,brass);
    if(i%6===0)f.rod([a,v,h],rim(i),.029,iron,5,.018,8);
  }
  showOnShelf(f,t.featured,x,.285,.976,.391,.371,1.09);
  ticket(f,t.featured,x,.483,.849,.28);
}

const fitters={
  giftBay:bay,lowCase:bay,galleryBay:gallery,typeCase,giftWindow:frontDisplay,
  plinth:replicas,glassCase:replicas,modelTable:replicas,writingTable:writing,
  workTable:writing,platenPress:platen,printBin,easel,
};

export function giftFixture(m,t,room,crystal,turns,tickets,editions){
  const carousel=t.shape==='cardWheel';
  const fit=t.counter==='gifts'?wrapDesk:fitters[t.shape];
  if(!fit && !carousel)return false;
  const frame=Object.assign(fixtureFrame(m,t),{m,room,theme:room.finish,tickets,editions});
  if(carousel)cardWheel(frame,t,turns);
  else fit(frame,t,crystal);
  return true;
}

export function giftDetails(m,room){
  const {finish:p,width:w,depth:d}=room;
  const warm=p.gift==='paper'||p.gift==='press';
  // Wire track and spots in the art rooms, library pendants in the print
  // shops. In either layout the closest fixture is clear of the fanlight.
  const count=Math.min(6,Math.max(2,Math.round((d-1.7)/(warm?2.519:1.812))));
  for(const s of signs){
    const x=s*Math.min(w*.249,w/2-1.12);
    m.box(x,d*.5,.062,d-1.193,.054,2.978,dark,5);
    for(let i=0;i<count;i++){
      const b=.811+(i+.5)*(d-1.622)/count;
      if(warm){
        m.lathe(x,b,[[2.666,.014],[3.007,.014]],dark,5);
        m.lathe(x,b,[[2.53,.218],[2.559,.216],[2.667,.07],[2.712,.048]],p.feature,5,18);
        m.lathe(x,b,[[2.509,.222],[2.531,.222]],brass,5,18);
        m.lathe(x,b,[[2.496,.041],[2.509,.202]],ivory,7,18);
      }else{
        m.box(x,b,.073,.104,.113,2.884,dark,5);
        const dir=s*(i%3===1?-1:1);
        const head=k=>[x+dir*.142*k,b,2.891-.215*k];
        m.rod(head(0),head(.944),.077,dark,5,.073,12);
        m.rod(head(.944),head(1),.078,brass,5,.078,12);
        m.rod(head(1),head(1.012),.066,pale,7,.066,12);
      }
    }
    // A changing salon hang either side of the shop name. Very narrow
    // rooms keep this area free for the register and its attendant.
    const sign=warm?3.339:4.23;
    const gap=(w-sign)*.5;
    if(gap<.784)continue;
    const width=Math.min(gap-.241,.725);
    const back=fixtureFrame(m,{a:s*(w-gap)*.5,b:d-.063,w:gap,d:.1});
    for(let i=0;i<2;i++){
      const y=1.053+i*(width+.169);
      poster(back,0,0,y,width,(p.edition+5+i*7+s*5)%16);
    }
  }
}
