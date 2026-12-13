import {pizzaTray} from './by-the-slice.js';
import {hangingLamp} from './room-lamps.js';
import {border,panels,terrazzo,tileField} from './shop-surfaces.js';
import {CEILING} from './room.js';
const metal=0xbac2bf,dark=0x323331,shaded=0x757e7d,brass=0xba8751,ivory=0xffebc1,card=0xdbc69c;
const spices=[0xb53719,0xf1d8a0,0x536836];

function boxPile(m,a,b,y,n,tile,spread=.43){
  for(let i=0;i<n;i++){
    const z=b+.007*Math.sin(i*7.84),x=a+.008*Math.cos(i*2.14);
    const base=y+i*.046,wall=spread-.019;
    m.box(x,z,wall,wall,.036,base,card);
    m.box(x,z,spread,spread,.01,base+.036,0xf1dcb9);
    m.box(x,z-wall/2-.001,.053,.004,.01,base+.028,0x795733);
    const ink=[0x932f23,0x1c4c37,0x2d3762,0x422c1f][tile-12];
    for(const side of [-1,1]){
      for(let k=-1;k<=1;k++)m.box(x+side*wall/2,z+wall*k*.28,.002,.076,.016,base+.012,ink);
      m.box(x+side*.117,z-wall/2-.002,.081,.003,.014,base+.013,ink);
    }
    if(i<n-1)continue;
    const corner=(u,v)=>[x+u*m.right*(spread*.5-.002),z+v*(spread*.5-.002),base+.0468];
    m.quad(corner(-1,-1),corner(1,-1),corner(1,1),corner(-1,1),0xffffff,0,tile);
  }
}

function spiceRack(m,x,z,y,n=3){
  const w=.10,d=.013+.068*n;
  m.rounded(x,z,w,d,.012,y,.016,shaded,5);
  for(let i=0;i<n;i++){
    const b=z+.068*(i-(n-1)/2);
    m.lathe(x,b,[[y+.012,.024],[y+.016,.03],[y+.022,.032],[y+.106,.03],[y+.119,.023]],
      spices[i%3],i===1?12:9,9);
    for(const k of [.016,.027,.1])m.lathe(x,b,[[y+k,.031],[y+k+.003,.032]],0x9e8d72,10,9);
    m.lathe(x,b,[[y+.114,.026],[y+.134,.027],[y+.141,.022]],metal,5,10);
    for(let j=-1;j<=1;j++)m.lathe(x+.009*j,b,[[y+.141,.002],[y+.142,.002]],dark,4,5);
  }
  for(const k of [-1,1]){
    m.rod([x+k*.042,z-d*.47,y+.041],[x+k*.042,z+d*.47,y+.041],.003,metal);
    for(const side of [-1,1])m.rod([x+k*.042,z+side*d*.47,y],[x+k*.042,z+side*d*.47,y+.041],.003,metal);
  }
}

function pizzaCounter(m,g,t,room){
  const {a,b,d,w,h}=t,f=room.finish;
  const lo=b-d/2,hi=b+d/2,front=a+w/2;
  const lip=f.metal?metal:brass;
  m.rounded(a,b,w-.062,d-.068,.141,0,.041,dark,5);
  m.rounded(a,b,w-.042,d-.041,h-.162,.12,.036,f.metal?shaded:f.feature,f.metal?5:1);
  m.rounded(a,b,w-.026,d-.024,.038,.109,.033,lip,5);
  const count=Math.round(d/(f.metal?.118:.237)),pitch=(d-.045)/count;
  for(let j=0;j<count;j++){
    const z=lo+.022+(j+.5)*pitch;
    if(f.metal){
      m.box(front-.021,z,.029,pitch-.006,.749,.151,metal,5);
      m.box(front-.005,z-.013,.011,.028,.735,.156,0x98a29f,5);
    }else{
      m.box(front-.017,z,.014,pitch-.003,.781,.15,f.feature,6);
      for(let k=1;k<4;k++)m.box(front-.009,z,.003,pitch-.006,.003,.15+k*.194,0x926958);
      if(j%2===0)m.box(front-.007,z,.006,pitch-.007,.184,.74,ivory,6);
    }
  }
  m.rounded(a,b,w,d,.065,h-.065,.033,lip,5);
  m.rounded(a,b,w-.009,d-.009,.052,h-.051,.029,f.metal?0xe3e0d2:0xece6d6,2);
  m.box(front-.024,b,.06,d-.042,.019,h-.115,lip,5);
  m.box(front-.015,b,.02,d-.075,.009,h-.121,ivory,7);

  const pies=room.things.filter(q=>q.shape==='pizza');
  if(!pies.length)return;
  const from=t.guard.b-t.guard.d/2,to=t.guard.b+t.guard.d/2;
  const n=Math.max(1,Math.ceil((to-from)/1.72));
  for(let i=0;i<=n;i++){
    const z=from+(to-from)*i/n;
    const points=[[front-.019,z,h],[front-.018,z,h+.315],[front-.176,z,h+.514],[a-.299,z,h+.514]];
    for(let j=1;j<4;j++)m.rod(points[j-1],points[j],.012,lip,5);
    m.box(front-.02,z,.066,.044,.055,h,shaded,5);
    if(i===0 || i===n)g.quad(points[0],points[1],points[2],[front-.176,z,h],0xd1dfde,13);
  }
  const strip=(x0,y0,x1,y1)=>g.quad([x0,from,h+y0],[x0,to,h+y0],[x1,to,h+y1],[x1,from,h+y1],0xd6e9e5,13);
  strip(front-.018,.315,front-.176,.514);
  strip(front-.176,.514,a-.299,.514);
  const span=to-from,mid=(from+to)/2;
  for(const [x,y] of [[-.02,.009],[-.684,.514]]){
    m.box(front+x,mid,.015,span,.012,h+y,lip,5);
  }
  m.box(a-.226,mid,.031,span-.021,.014,h+.502,shaded,5);
  m.box(a-.226,mid,.012,span-.029,.005,h+.498,0xffe3ac,7);
  for(const pie of pies)m.box(front-.016,pie.b,.013,.167,.068,h+.019,dark,4);
  // Small stacks of paper plates and folded boxes above the sneeze guard.
  if(span>1.63){
    boxPile(m,a-.031,to-.296,h+.524,f.metal?2:4,f.box);
    spiceRack(m,a+.104,from+.233,h+.522);
    for(let i=0;i<7;i++){
      const y=h+.523+i*.005;
      m.lathe(a-.028,from+.58,[[y,.093],[y+.012,.116],[y+.012,.121]],i%2?0xfff9e6:0xe7e2cf,3,14);
    }
  }
  if(hi-to>.51)spiceRack(m,a+.291,hi-.229,h);
}

function orderShelves(m,r,oven){
  const {finish:f}=r,left=-r.width/2;
  let from=Math.max(.31,(r.returns?.find(t=>t.side===-1)?.length||0)+.13);
  const span=oven.b-.813-from;
  if(span<1.32)return;
  const n=Math.floor(span/.526),step=span/n;
  const lip=left+.445,mid=from+span/2;
  const y=2.019;
  m.box(left+.237,mid,.453,span,.056,y,metal,5);
  m.box(lip,mid,.058,span-.016,.077,y-.024,shaded,5);
  m.box(lip-.061,mid,.037,span-.042,.024,y-.018,ivory,7);
  for(let i=0;i<n;i++){
    const b=from+step*(i+.5);
    boxPile(m,left+.234,b,y+.061,3+((i+f.seed)*5%9),f.box,.409);
    if(i%2===0){
      const z=b-step*.41;
      m.rod([left+.018,z,y-.273],[lip-.048,z,y],.014,dark,5);
      m.box(left+.041,z,.041,.044,.31,y-.303,metal,5);
    }
  }
  // A peel and wheel rack alongside the oven.
  const z=from+span-.332;
  for(const sign of [-1,1]){
    const b=z+.138*sign,x=left+.077;
    m.rod([x,b,.631],[x,b,1.752],.018,0xab6a3d,1,.023,9);
    m.rounded(x+.01,b,.023,.24,.323,1.363,.009,metal,5);
    m.box(x+.019,b,.014,.178,.069,1.337,shaded,5);
    m.box(x+.014,b,.021,.054,.127,1.263,dark,4);
  }
  m.box(left+.048,z,.086,.623,.044,1.638,shaded,5);
}

export function sliceDetails(m,r){
  const f=r.finish,metalEdge=f.metal?metal:brass;
  const oven=r.things.find(t=>t.shape==='oven');
  if(oven)orderShelves(m,r,oven);
  const counter=r.things.find(t=>t.sliceCounter);
  if(counter){
    // Crown the glass. Keep one vertical clear over the register.
    const n=Math.max(1,Math.round(counter.d/2.2));
    for(let i=0;i<n;i++){
      const z=counter.b+counter.d*((i+.5)/n-.5);
      hangingLamp(m,counter.a+.099,z,r.light.height,f.lamp,f.feature,metalEdge);
    }
  }
  const tables=r.things.filter(t=>t.shape==='table');
  if(f.metal){
    m.box(r.width/2-.893,r.depth*.5,.056,r.depth,.064,2.98,dark,5);
    for(let b=1.277;b<r.depth-.932;b+=2.114)
      hangingLamp(m,r.width/2-.89,b,2.611,f.lamp,f.feature,metalEdge);
  }else{
    for(const t of tables)hangingLamp(m,t.a,t.b,2.371,f.lamp,f.feature,metalEdge);
  }
  if(r.depth>5.17)for(let b=1.635;b<r.depth-.372;b+=3.064){
    m.lathe(0,b,[[3.016,.119],[3.055,.126]],dark,5,12);
    m.lathe(0,b,[[3.014,.092],[3.018,.106]],ivory,7,12);
  }
  if(r.width>=5.9 && r.depth>=7.74){
    const z=r.depth-.22;
    m.box(0,z,1.722,.386,.074,1.494,f.wood,1);
    for(const x of [-.69,.69])m.rod([x,z+.191,1.189],[x,z-.138,1.494],.014,metal,5);
    for(let j=0;j<4;j++)boxPile(m,(j-1.5)*.396,z,1.568,3+(f.seed+j*2)%6,f.box,.367);
  }
}

export function sliceFixture(m,t,r,g,servings=[]){
  const f=r.finish;
  if(t.shape==='pizza'){pizzaTray(m,t,servings);return true;}
  if(t.sliceCounter){pizzaCounter(m,g,t,r);return true;}
  if(t.shape==='table'){
    const {a,b,w,d,h}=t;
    if(t.more?.rail){
      const x=a+w/2;
      m.box(x,b,.096,d,.707,.1,f.feature,1);
      m.box(a,b,w,d,.072,h-.072,f.wood,1);
      m.box(a-w/2,b,.021,d,.052,h-.069,metal,5);
      m.rod([a-w/2,b-d/2,.217],[a-w/2,b+d/2,.217],.022,metal,5);
      m.rod([x,b,.226],[a-w/2,b,.217],.018,metal,5);
      spiceRack(m,a+.14,b+.257,h);
      return true;
    }
    spiceRack(m,a+w/2-.103,b+.065,h,w>.758?3:2);
    if(w>.78){
      const x=a+w/2-.122,z=b-.164;
      m.rounded(x,z,.136,.14,.153,h,.02,metal,5);
      m.box(x-.07,z,.006,.083,.101,h+.022,dark,4);
      m.box(x-.077,z,.02,.067,.082,h+.021,0xfffaee,3);
    }
  }
  return false;
}

export function sliceWall(ctx,r,w,side){
  const f=r.finish;
  if(side===0 || side<0 || f.metal || f.pizza==='sicily'){
    tileField(ctx,w,CEILING,{base:side<0?'#e7e3d5':r.wall,grout:'#979485',pitch:f.metal?.147:.264,
      run:f.metal?.147:.136,stagger:!f.metal,gap:.005});
    ctx.fillStyle=f.feature;
    for(const y of [.14,1.916,2.043])ctx.fillRect(0,y,w,.052);
    ctx.fillStyle=f.accent;ctx.fillRect(0,2.101,w,.021);
    if(f.pizza==='sicily'){
      for(let x=0;x<w;x+=.207)ctx.fillRect(x,1.971,.091,.074);
    }
  }else{
    ctx.fillStyle=r.wall;ctx.fillRect(0,0,w,CEILING);
    panels(ctx,w,1.916,CEILING,f.feature,f.accent,.851);
  }
  ctx.fillStyle=f.feature;ctx.fillRect(0,0,w,.141);
  ctx.fillStyle=f.accent;ctx.fillRect(0,.147,w,.027);
  if(side!==1)return;
  ctx.fillStyle=f.metal?f.accent:f.ink;
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold .084px Arial,sans-serif';
  const text=f.pizza==='coal'?'COAL OVEN':f.pizza==='sicily'?'SICILIAN SQUARES':f.pizza==='pan'?'PAN PIZZA':'BY THE SLICE';
  for(let x=.898;x<w;x+=2.087)ctx.fillText(text,x,.072,1.516);
}

export function sliceFloor(ctx,r,random){
  const {width:w,depth:d,finish:f}=r;
  if(f.pizza==='sicily'||f.pizza==='parlor'){
    tileField(ctx,w,d,{base:'#dfdac5',second:f.pizza==='sicily'?'#2d3543':'#55312a',
      pitch:f.pizza==='sicily'?.237:.311,grout:'#71695d',diagonal:true,random});
  }else if(f.metal){
    terrazzo(ctx,w,d,r.floor,['#525249','#e5d8c4','#534c47','#808781'],random);
  }else if(f.pizza==='pan'){
    tileField(ctx,w,d,{base:'#954426',second:'#994b30',grout:'#593e33',pitch:.193,random});
  }
  border(ctx,w,d,.183,.04,f.feature);
  ctx.fillStyle='#363735';ctx.fillRect(w/2-.716,.073,1.432,.944);
  ctx.fillStyle='#5d5d53';
  for(let y=.12;y<.983;y+=.039)ctx.fillRect(w/2-.681,y,1.362,.012);
}
