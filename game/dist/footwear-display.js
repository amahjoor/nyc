import {fixtureFrame} from './room-model.js';
import {vase,lobbyPalm} from './house-plants.js';
import {fittingStock} from './shop-stock.js';
import {skateDeck,hoop,leatherTools,footGauge} from './shoe-workshop.js';

const dark=0x252429,brass=0xbc935d,steel=0xb3b3b4,paper=0xf8f5e9,strip=0xffedcc,signs=[-1,1];
const tones=[0xae3922,0xe86020,0x282830,0xb99d83,0x463d34,0x344878,0x343537,0x9d9b97,0x81403b];
const quad=[0,1,2,0,2,3];
function carton(m,f,u,v,y,num,palette=tones){
  const c=palette[num%palette.length];
  f.box(u,v,.222,.337,.111,y,c);
  f.box(u,v,.227,.341,.033,y+.108,c);
  const front=(x,z)=>f.point(u+x,v+.17,y+z);
  const label=(a,b,w,h,color)=>m.quad(front(a,b),front(a+w,b),front(a+w,b+h),front(a,b+h),color);
  label(-.095,.02,.099,.071,paper);
  label(-.088,.069,.052,.012,dark);
  label(-.088,.034,.039,.023,0x47484c);
  label(-.026,.03,.019,.038,dark);
  label(.041,.066,.037,.012,0x201f21);
  label(-.109,.098,.218,.009,0x392a21);
}

// The board under each sample carries the footprint in local coordinates.
// The shadow can follow the real angle independently of the shelf material.
function support(m,f,u,v,y,w,d,color,tile,angle){
  const c=Math.cos(angle),s=Math.sin(angle),position=[],uv=[];
  for(const [x,z] of [[-w,-d],[w,-d],[w,d],[-w,d]]){
    position.push(...f.point(u+x/2,v+z/2,y));
    uv.push(-16+(x*c-z*s)*.5,(x*s+z*c)*.5);
  }
  m.indexed({position,uv,print:'full'},quad,(a,b,h)=>[a,b,h],()=>[color,tile]);
}

function tag(tickets,f,x,v,y,w,item){
  if(!item)return;
  const name=item.name.split(' · ').pop().replace(/ sneakers$/i,'');
  tickets.push({x,v,y,point:f.point,width:w,heading:item.archive?item.season:'NEW YORK   /   FOOTWEAR',
    title:name+'   $'+item.price});
}

function arch(m,f,width,top,bottom,depth,tint){
  const r=width/2,h=Math.min(.606,r);
  f.box(0,depth,width,.012,top-bottom-h,bottom,tint,0);
  const at=(a,v)=>f.point(r*Math.cos(a),v,top-h+h*Math.sin(a));
  for(let j=0;j<22;j++){
    const i=j*Math.PI/22,k=(j+1)*Math.PI/22;
    const a=at(i,depth+.006),b=at(k,depth+.006);
    m.quad([a[0],a[1],top-h],[b[0],b[1],top-h],b,a,tint);
    m.quad(a,b,at(k,depth+.069),at(i,depth+.069),0xc1a185,5);
  }
}

function shoeWall(m,t,g,slots,tickets,stock){
  const f=fixtureFrame(m,t),{width:w,depth:d}=f,{h,levels,face}=t;
  const {story,batch,low}=t.more,type=g.footwear;
  const stockroom=type==='stock',craft=type==='bench',skate=type==='skate';
  const classic=g.soft||craft,track=type==='track';
  const vault=type==='vault', backing=g.soft?0xf5edda:craft?0xaa724a:track?0xdbdedb:vault?0x858381:g.second;
  const rim=g.soft?g.second:craft?g.wood:skate?dark:g.feature;
  const wood=classic||skate;
  const ledge=wood?g.wood:vault?0xd3cfca:0xeae7de,metal=wood?brass:steel;
  const back=-d*.5,front=d*.5;
  const base=levels[0]-.057;
  f.box(0,back+.017,w,.034,h,0,rim,wood?1:0);
  if(g.soft && !low){
    arch(m,f,w-.141,h-.091,base,back+.049,backing);
    if(!story)f.box(0,back+.121,w*.67,.023,.02,h-.158,strip,7);
  }else{
    f.box(0,back+.042,w-.054,.018,h-base-.04,base,backing,craft?1:0);
    if((skate||track)&&!story)for(let y=base+.109;y<h-.1;y+=.133)
      f.box(0,back+.053,w-.088,.005,.012,y,track?0xa5ada9:0x5c5851);
  }
  for(const side of signs){
    const x=side*(w/2-.021);
    f.box(x,0,.042,d,h,0,rim,wood?1:0);
    if(!low&&!stockroom)f.box(x,front+.001,.009,.004,h-.111,.059,classic?metal:0x8d8b86,5);
    if(vault||type==='court')f.box(x-side*.029,back+.065,.012,.025,h-base-.071,base,strip,7);
  }
  f.box(0,0,w-.075,d,.045,h-.045,rim,wood?1:0);
  f.box(0,.087,w-.14,.029,.011,h-.059,strip,7);
  f.box(0,0,w-.07,d-.059,.08,0,dark);
  const boxes=stockroom || vault || skate || type==='court';
  if(boxes){
    const n=Math.floor((w-.078)/.242),rows=Math.min(5,Math.floor((base-.096)/.145));
    if(rows>=1){
      for(let k=0;k<n;k++)for(let j=0;j<rows;j++){
        const id=batch*7+k*3+j;
        if((k+j*2+batch)%19===5 && j===rows-1)continue;
        carton(m,f,(k+.5-n*.5)*.242,front-.186+.006*Math.sin(id),.084+j*.142,Math.floor(id*.66));
      }
    }
    f.box(0,-.018,w-.082,d-.036,Math.max(.012,base-.084-rows*.142),.084+rows*.142,g.second);
  }else{
    for(const side of signs){
      const x=side*(w-.09)*.25;
      f.box(x,0,w/2-.053,d-.024,base-.085,.082,craft?g.wood:g.second,wood?1:0);
      f.box(x,front-.004,.132,.018,.014,base-.088,metal,5);
    }
  }
  if(story){
    const s=Math.min(w-.239,1.138);
    const special=type==='skate'||type==='court';
    const panel=special?s*.714:s;
    const at=special?w*.123:0;
    f.box(at,back+.086,panel+.04,.053,panel+.04,1.692-panel*.5,rim,wood?1:0);
    f.print(at,back+.115,1.712-panel*.5,panel,panel,g.ads[face[0]===g.side?1:0]);
    if(skate)skateDeck(m,f,-w*.304,back+.129,1.739,batch);
    if(type==='court')hoop(f,-w*.304,back+.156,1.866,Math.min(.79,w*.381));
    if(craft)leatherTools(f,w*.18,levels[0]);
    if(track)footGauge(f,w*.217,.021,levels[0]);
  }
  for(const up of levels){
    f.box(0,.01,w-.079,d-.02,.054,up-.057,ledge,wood?1:0);
    f.box(0,front+.002,w-.079,.008,.055,up-.057,stockroom?g.accent:rim,wood?1:0);
    if(up>levels[0]||!boxes)f.box(0,front-.059,w-.148,.029,.011,up-.068,strip,7);
    if(!story&&!low&&!craft&&!stockroom)
      f.box(0,back+.062,w-.127,.012,.023,up+.004,strip,7);
  }
  for(const row of t.samples){
    const {id,u,base:up,angle,clearance,step}=row;
    const [a,b]=f.point(u,.027,up);
    support(m,f,u,.027,up,step-.001,d-.078,ledge,wood?1:0,angle);
    slots.push({a,b,up,face,id,angle,clearance});
    tag(tickets,f,u,front+.008,up-.051,.13,stock.get(row.sku));
  }
}

// Low, upholstered try-on benches with a recessed shoe rack. On a
// solid wall the first bench gets a live mirror backed by the room pass.
function seat(m,t,g){
  const f=fixtureFrame(m,t),{width:w,depth:d}=f;
  const wood=g.footwear==='bench'||g.soft;
  const finish=wood?brass:steel;
  for(const x of signs){
    const u=x*(w/2-.115);
    for(const z of signs)f.box(u,z*(d/2-.078),.032,.034,t.h-.126,0,finish,5);
    f.box(u,0,.029,d-.13,.037,.073,finish,5);
  }
  for(let k=-2;k<=2;k++)f.box(0,k*.065,w-.166,.042,.018,.11,g.wood,1);
  f.rounded(0,0,w,d,.052,t.h-.158,.038,wood?g.wood:dark,wood?1:0);
  f.rounded(0,0,w-.018,d-.016,.105,t.h-.106,.073,g.soft?g.second:g.feature,3);
  for(const z of signs)f.box(0,z*(d/2-.006),w-.157,.006,.008,t.h-.056,g.accent);
  if(!t.mirror)return;
  const {half,bottom,top}=t.mirror,v=-d*.5-.078;
  f.box(0,v-.037,2*half+.104,.051,top-bottom+.102,bottom-.051,g.feature);
  for(const x of signs){
    f.box(x*(half+.021),v, .043,.061,top-bottom+.072,bottom-.036,finish,5);
    f.box(x*(half+.058),v+.009,.019,.021,top-bottom-.03,bottom+.015,strip,7);
  }
  for(const y of [bottom-.039,top])f.box(0,v,2*half,.055,.039,y,finish,5);
  f.box(0,v,2*half+.161,.165,.032,bottom-.066,wood?g.wood:dark,wood?1:0);
}

function table(m,t,g){
  const f=fixtureFrame(m,t),{width:w,depth:d}=f;
  const wood=['bench','skate','court'].includes(g.footwear),soft=g.soft;
  const top=soft?0xe9dac3:wood?g.wood:g.footwear==='track'?0xabb5b5:0xf3eee5;
  const edge=soft?brass:steel;
  if(g.footwear==='stock'){
    const columns=Math.floor((w-.05)/.236);
    for(const s of signs)f.box(s*(w/2-.017),0,.034,d,t.h-.065,0,g.feature);
    const reverse=fixtureFrame(m,{...t,face:[0,1]});
    for(let i=0;i<5;i++)for(let j=0;j<columns;j++){
      carton(m,f,(j+.5-columns/2)*.236,d*.5-.188,.09+i*.147,2*i+j*3+2);
      carton(m,reverse,(j+.5-columns/2)*.236,d*.5-.188,.09+i*.147,i*6+j);
    }
    f.box(0,0,w,d,.089,0,g.feature);
  }else if(soft){
    f.lathe(0,0,[[0,.313],[.036,.314],[.063,.265],[.087,.091],[t.h-.155,.079],[t.h-.07,.233]],edge,5,28);
  }else if(g.footwear==='vault'){
    f.box(0,0,w-.24,d-.177,t.h-.062,0,dark);
    f.box(0,0,w-.075,d-.03,t.h-.214,.137,0xb7b6b3,2);
    f.box(0,0,w-.128,d-.09,.016,.134,strip,7);
    f.box(0,0,w-.072,d-.028,.026,t.h-.121,g.accent);
  }else{
    for(const s of signs){
      const u=s*(w/2-.105);
      for(const z of signs)f.box(u,z*(d/2-.091),.052,.052,t.h-.06,0,edge,5);
      f.box(u,0,.053,d-.138,.041,.08,g.feature);
    }
    f.box(0,0,w-.16,d-.103,.047,.122,wood?g.wood:g.second,wood?1:0);
    f.box(0,0,w-.14,d-.123,.052,t.h-.103,g.feature);
    for(let k=0;k<Math.floor(w/.51);k++){
      if(g.footwear==='bench')leatherTools(f,(k-.5)*.345,.169);
      else carton(m,f,(k+.5-Math.floor(w/.51)*.5)*.26,.06,.169,k*3+1);
    }
  }
  f.rounded(0,0,w,d,.063,t.h-.063,soft?.231:.036,top,wood?1:soft?2:0);
  if(!soft)f.box(0,0,w-.02,d-.029,.017,t.h-.073,edge,5);
}

function counter(m,t,g){
  const f=fixtureFrame(m,{...t,face:[0,-1]}),{width:w,depth:d}=f;
  const craft=g.footwear==='bench',wood=craft||g.footwear==='skate';
  const radius=g.soft?.115:.023;
  f.rounded(0,0,w-.123,d-.101,.144,0,radius,dark,0);
  f.rounded(0,0,w-.032,d-.052,t.h-.179,.125,radius,wood?g.wood:g.feature,wood?1:0);
  for(let a=-w/2-.008+radius;a<w/2-radius;a+=.049)
    f.box(a,d*.5-.023,.012,.017,t.h-.213,.138,wood?g.wood:g.second,wood?1:0);
  f.box(0,d*.5-.046,w-.23,.022,.017,.112,strip,7);
  f.rounded(0,0,w,d,.052,t.h-.056,radius,wood?g.wood:g.soft?paper:steel,wood?1:g.soft?2:5);
  f.rounded(0,0,w-.009,d-.009,.011,t.h-.008,radius,wood?g.wood:g.soft?paper:steel,wood?1:2);
  const u=-g.side*(w*.5-.263);
  if(g.soft){
    const [a,b]=f.point(u,0,t.h);vase(m,a,b,t.h,.084);
  }else if(craft)leatherTools(f,u,t.h);
  else{
    carton(m,f,u,-.049,t.h,1);
    if(g.footwear==='stock'||g.footwear==='vault')carton(m,f,u+.022,-.032,t.h+.141,3);
  }
  // Receipt rolls and a carrier sleeve dispenser beside the terminal.
  for(let k=0;k<3;k++)f.lathe(g.side*.227+k*.083,.197,[[t.h,.032],[t.h+.086,.032]],paper,0,10);
}

function pedestal(m,t,g,slots,tickets,stock){
  if(t.more?.wall)return;
  const face=[0,-1],f=fixtureFrame(m,{...t,face});
  const top=t.y,dh=t.more.rise,angle=t.more.angle;
  f.rounded(0,0,.358,.302,dh-.002,top-dh,.04,g.soft?g.second:dark,0);
  f.rounded(0,0,.362,.307,.011,top-.021,.041,g.soft?brass:g.accent,5);
  support(m,f,0,0,top,.314,.286,paper,0,angle);
  slots.push({a:t.a,b:t.b,up:top,face,id:t.more.profile,angle});
  const item=stock.get(t.more.sku);
  f.box(0,.193,.167,.01,.067,top-dh,dark);
  tag(tickets,f,0,.199,top-dh+.005,.16,item);
}

export function footwearFixture(m,t,room,samples){
  const {slots,tickets,stock}=samples,g=room.finish;
  if(t.shape==='shoewall')shoeWall(m,t,g,slots,tickets,stock);
  else if(t.shape==='sneaker')pedestal(m,t,g,slots,tickets,stock);
  else if(t.shape==='shoeTable')table(m,t,g);
  else if(t.tryOn)seat(m,t,g);
  else if(t.counter==='shoes')counter(m,t,g);
  else return false;
  return true;
}

export function footwearDetails(m,room,tickets){
  const {finish:g,width:w,depth:d}=room,soft=g.soft||g.footwear==='bench';
  const metal=soft?brass:steel,cap=2.832;
  for(const s of signs){
    // Integrated rails are short enough to clear the pendant over the window.
    const a=s*(w*.5-.886),count=Math.max(2,Math.floor(d/1.53));
    m.box(a,d*.5,.044,d-.742,.036,cap,dark);
    for(let i=0;i<count;i++){
      const b=(i+.5)*d/count;
      m.rod([a,b,cap],[a,b,cap-.098],.009,metal);
      m.rod([a,b,cap-.098],[a+s*.099,b,cap-.194],.048,dark,5,.067,12);
      m.rod([a+s*.096,b,cap-.192],[a+s*.104,b,cap-.2],.058,strip,7,.058,12);
    }
    if(!soft){
      const offset=s*Math.min(1.023,w*.231);
      m.box(offset,d/2,.084,d-.975,.053,cap-.051,g.feature);
      m.box(offset,d/2,.068,d-1.01,.009,cap-.055,strip,7);
    }
  }
  if(soft)for(const s of signs){
    const x=s*Math.min(.96,w/5),b=d-1.404;
    m.rod([x,b,cap+.1],[x,b,2.496],.009,brass);
    m.lathe(x,b,[[2.25,.07],[2.269,.133],[2.349,.183],[2.431,.115],[2.503,.031]],g.feature,5,22);
    m.lathe(x,b,[[2.206,.045],[2.225,.077],[2.262,.104]],strip,7,20);
  }
  if(g.footwear==='garden' && w>=6.1 && d>5.4){
    lobbyPalm(m,{a:-g.side*(w*.5-.68),b:d-.478,h:1.538},{...g,metal:brass});
  }
  return {slots:[],tickets,stock:new Map(fittingStock(room.place).map(item=>[item.sku,item]))};
}
