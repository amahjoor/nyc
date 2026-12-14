import {spiceTable} from './spice-table.js';
import {houseService} from './house-service.js';
import {tileRoom,lemonade} from './mezze-detail.js';
import {roast,base as spitStand} from './rotisserie.js';
import {juicePress} from './juice-press.js';
import {fixtureFrame} from './room-model.js';
import {hangingLamp} from './room-lamps.js';
import {signLine} from './sign-line.js';
import {counterTable,kitchenShelves} from './comedor-detail.js';
import {squeezeBottle} from './lunch-counter.js';
import {grillPass} from './grill-pass.js';

const iron=0x292722,steel=0xaeb7b7,white=0xfff0ce,dark=0x512e1d;
const shopSigns={
  bowlClub:'BOWLS',chopped:'CHOPPED',sprout:'PLANT BAR',
  heros:'HEROES',garden:'FRESH',press:'PANINI',soda:'LUNCH',
  carvers:'PASTRAMI',knish:'KNISH',fountain:'DELI',wings:'WINGS',crispy:'CHICKEN',hotBird:'HOT CHICKEN',
  smash:'BURGERS',malt:'MALTS',driveIn:'BURGERS',smokehouse:'SMOKEHOUSE',ribShack:'SLOW SMOKE',soul:'BBQ'
};

function cashDesk(m,t,r){
  const frame=fixtureFrame(m,t),{width:w,depth:d,rounded,box}=frame;
  const f=r.finish,v=d*.5,h=t.h,chrome=f.setting==='diner'||f.quick==='fountain';
  const trim=chrome?steel:f.accent;
  rounded(0,0,w-.104,d-.088,.182,0,.027,iron,5);
  rounded(0,0,w-.078,d-.079,h-.177,.122,.025,f.feature,chrome?6:1);
  rounded(0,0,w-.025,d-.023,.032,h-.088,.027,trim,5);
  rounded(0,0,w,d,.063,h-.063,.037,f.wood,chrome?2:1);
  const n=Math.round((w-.113)/(f.brick?.153:chrome?.173:.092)),pitch=(w-.113)/n;
  for(let i=0;i<n;i++){
    const u=(i+.5-n/2)*pitch;
    if(chrome){
      box(u,v-.031,pitch-.009,.033,h-.361,.18,f.lower,6);
      for(let j=0;j<3;j++)box(u,v-.013,pitch-.012,.021,.019,.692+j*.041,steel,5);
    }else if(f.brick){
      box(u,v-.029,pitch-.005,.032,h-.307,.154,i%3===2?dark:f.lower,1);
      for(const y of [.199,.781])frame.rod([u,v-.023,y],[u,v-.01,y],.006,steel,5);
    }else box(u,v-.028,.039,.044,h-.284,.151,f.lower,1);
  }
  for(const y of [.137,h-.156])box(0,v-.015,w-.07,.041,.028,y,trim,5);
  if(t.shape==='houseService')return;
  const sign=t.shape==='orderPass'?'PICK UP':f.signboard||shopSigns[f.quick];
  const span=Math.min(w-.137,sign.length*.243+.168);
  rounded(0,v+.008,span,.038,.39,.301,.019,trim,5);
  rounded(0,v+.028,span-.032,.013,.356,.318,.006,f.feature,5);
  signLine(m,frame,sign,0,v+.037,.391,span-.143,.21,white,7);
}

function carryout(m,t,r){
  const f=fixtureFrame(m,t),paper=[0xbc8549,0xc49961],y=t.y+.012;
  f.rounded(0,0,t.face[0]?t.d:t.w,.211,.012,t.y,.018,iron,4);
  for(const side of [-1,1]){
    const u=side*.089,v=side*.017,top=y+.174+.022*side;
    const crease=(dx,dz,h)=>[f.point(u-dx,v-dz,h),f.point(u+dx,v-dz,h),
      f.point(u+dx,v+dz,h),f.point(u-dx,v+dz,h)];
    m.skin([crease(.071,.052,y),crease(.077,.055,y+.078),crease(.074,.048,top-.033),
      crease(.077,.007,top)],paper[(side+1)/2],3);
    f.box(u,v,.156,.021,.019,top-.006,0xaf7742,3);
    for(const k of [-1,1]){
      const q=v+k*.009;
      f.rod([u-.04,q,top],[u-.033,q,top+.047],.0034,dark);
      f.rod([u-.033,q,top+.047],[u+.033,q,top+.047],.0034,dark);
      f.rod([u+.033,q,top+.047],[u+.04,q,top],.0034,dark);
    }
    const a=u+side*.036;
    f.box(u,v+.054,.114,.008,.049,y+.039,r.finish.feature,3);
    signLine(m,f,'NY',u,v+.059,y+.047,.082,.029,white);
    // The duplicate receipt folds forward from the stapled edge.
    const row=(p,h)=>[f.point(a-.029,v+p,h),f.point(a+.029,v+p,h)];
    const rows=[row(.012,top+.008),row(.056,top-.031),row(.064,top-.105)];
    for(let i=1;i<rows.length;i++)m.quad(...rows[i-1],rows[i][1],rows[i][0],0xfff9ec,3);
    for(let j=0;j<6;j++)f.box(a,v+.066-j*.001,.044-j%2*.013,.004,.003,top-.092+j*.009,iron);
  }
}

function condiments(m,t,r){
  if(r.finish.spice)return spiceTable(m,t,r);
  const g=fixtureFrame(m,t),{box,rounded}=g,h=t.y;
  rounded(0,0,.193,.142,.011,h,.016,r.finish.brick?dark:steel,5);
  const y=h+.011,k=r.place.kind;
  const sauce=k==='bbq'?0x7d2912:k==='kosher'?0xca8c16:0xae1c08;
  squeezeBottle(g,-.058,.034,y,sauce,k==='bbq'?iron:white);
  squeezeBottle(g,.006,.034,y,k==='kosher'?0xb6883b:0xda971a,iron);
  box(0,-.036,.151,.053,.069,y,steel,5);
  box(0,-.036,.13,.042,.028,y+.069,white,3);
  for(let i=-2;i<=2;i++)box(0,-.036+i*.008,.123,.004,.017+.004*i,y+.097,0xe9e2cb,3);
  g.lathe(.066,.019,[[y,.024],[y+.073,.023],[y+.079,.016]],0xe1dec4,6,8);
  g.lathe(.066,.019,[[y+.074,.023],[y+.091,.023],[y+.097,.011]],steel,5,8);
}

export function grillFixture(m,t,r,crystal,turns,slots){
  switch(t.shape){
    case 'spitStand':spitStand(m,t);break;
    case 'lemonade':lemonade(m,t,r,crystal);break;
    case 'spit':roast(m,t,r,turns);break;
    case 'houseService':
      if(t.solid)cashDesk(m,{...t,h:1.01},r);
      houseService(m,t,r,crystal);
      break;
    case 'checkoutCounter':cashDesk(m,t,r);break;
    case 'orderPass':
      if(t.solid)cashDesk(m,{...t,h:1.01},r);
      grillPass(m,t,r,crystal,slots);
      break;
    case 'pickupSupplies':carryout(m,t,r);break;
    case 'blenders':if(!t.more?.chute)return false;juicePress(m,t,r,crystal);break;
    case 'tableSupplies':condiments(m,t,r);break;
    case 'table':counterTable(m,t,r,condiments);break;
    default:return false;
  }
  return true;
}

// Industrial dining rooms retain open ductwork and strapped beams.
// The small enamel and chrome shops have a continuous light trough.
export function grillDetails(m,r){
  const {finish:f,depth:d,width:w}=r;
  const exposed=f.brick||f.quick==='smash';
  const checkout=r.things.find(t=>t.shape==='checkoutCounter');
  const side=checkout?.face[0]===1;
  if(side)kitchenShelves(m,r);
  if(f.dishes)tileRoom(m,r);
  const edge=Math.max(1.19,(r.board?.b??d)-.38);
  for(let b=1.5;b<edge;b+=3)for(const s of [-1,1]){
    const a=side&&s<0?checkout.a:s*w*.24;
    hangingLamp(m,a,b,r.light.height,f.lamp,f.feature,f.accent);
  }
  if(exposed){
    const a=side?-.046*w:-.08*w;
    const pipe=(lo,hi,radius,tint)=>m.rod([a,lo,2.848],[a,hi,2.848],radius,tint,5,radius,14);
    pipe(.082,d-.05,.153,0x80847f);
    for(let b=.371;b<d-.177;b+=1.232){
      pipe(b,b+.038,.166,steel);
      for(const s of [-1,1])m.rod([a+s*.153,b,2.843],[a+s*.153,b,3.074],.009,iron);
    }
    for(let b=1.047;b<edge;b+=2.891){
      m.box(0,b,w-.037,.134,.052,3.019,dark,1);
      m.box(0,b,w-.065,.183,.027,2.997,iron,5);
    }
  }
  for(const s of [-1,1]){
    const start=Math.max(.065,r.returns?.find(t=>t.side===s)?.length||0);
    const length=d-.045-start;
    if(length<.05)continue;
    const c=start+length/2,board=f.brick?dark:f.feature;
    for(const [y,h,g] of [[.013,.101,.042],[1.117,.055,.049],[2.902,.146,.107]]){
      m.box(s*(w/2-g/2-.01),c,g,length,h,y,board,exposed?1:6);
    }
    m.box(s*(w/2-.057),c,.028,length,.017,1.145,f.accent,5);
    m.box(s*(w/2-.082),c,.052,length,.016,2.886,exposed?f.accent:white,exposed?5:7);
  }
  // A slender illuminated strip across the top of each printed ad.
  for(const {a,b,h,up,side} of f.prints){
    const u=a-side*.085,height=up+h+.061;
    m.box(u,b,.13,h+.054,.042,height,exposed?iron:f.accent,5);
    m.box(u-side*.03,b,.061,h-.019,.012,height-.012,white,7);
    m.box(a-side*.021,b,.018,h+.05,h+.05,up-.025,exposed?dark:f.feature,1);
  }
}
