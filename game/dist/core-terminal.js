import {ALLOY,LIMESTONE,STONE} from './core-materials.js';
import {GRAND} from './core-layout.js';
import {clockFace,fanlight} from './core-masonry.js';

const plaster=0xe5ceaa,marble=0xe1d2b9,cap=0xf2e2c9;
const brass=0xc6934d,bronze=0x483932,dark=0x2e2d29;

function information(kit,y){
  const {m,lights,screens,shade}=kit;
  const p=[-3,y,-30];
  shade(p[0],y,p[2],6.5,6.5);
  m.turn([[3,0],[3,.89],[3.11,.947],[3.12,1.13],[2.98,1.16]],brass,ALLOY,48,p);
  m.turn([[3.04,1.06],[3.281,1.08],[3.28,1.153],[2.41,1.166]],0x5a402a,0,48,p);
  m.turn([[2.471,1.17],[2.471,2.589]],0x504939,0,48,p);
  m.turn([[2.49,2.586],[3.157,2.63],[3.23,2.73],[3.236,3.062],[3.115,3.111],[1.611,3.335],[.36,3.59],[.33,3.893]],brass,ALLOY,48,p);
  for(let i=0;i<28;i++){
    const a=i*Math.PI/14;
    const x=p[0]+Math.sin(a)*2.938,z=p[2]+Math.cos(a)*2.938;
    m.rod([x,y+1.16,z],[x,y+2.632,z],.042,brass,ALLOY,.038,7);
    lights.rod([x,y+2.612,z],[x,y+2.637,z],.088,0xffedc9,0,.091,8,true);
  }
  for(let j=0;j<4;j++){
    const a=j*Math.PI/2,u=Math.sin(a),v=Math.cos(a);
    screens.caption('INFORMATION','#f2cc87','#3e3227')(p[0]+u*3.255,y+2.853,p[2]+v*3.255,1.838,.346,a);
    clockFace(kit,p[0]+u*.587,y+4.402,p[2]+v*.587,.582,a);
  }
  m.turn([[.674,4.984],[.612,5.073],[.164,5.186],[.073,5.532],[0,5.664]],brass,ALLOY,30,p);
}

function stoneRail(kit,x0,z0,x1,z1,y0,y1,wall){
  const {m}=kit;
  const n=Math.ceil(Math.hypot(x1-x0,z1-z0)/.403);
  const point=(t,h)=>[x0+(x1-x0)*t,y0+(y1-y0)*t+h,z0+(z1-z0)*t];
  for(const h of [.127,1.065])m.rod(point(0,h),point(1,h),.195,cap,0,.195,8,true);
  for(let i=0;i<=n;i++){
    const p=point(i/n,0);
    if(i%9===0 || i===n)m.box(p[0],p[1]+.588,p[2],.566,1.227,.56,cap,LIMESTONE);
    else m.turn([[.119,.17],[.077,.398],[.133,.534],[.096,.768],[.128,.969]],plaster,0,7,p);
  }
  if(wall)m.loft([[point(0,.074),[x0,-GRAND.rise,z0]],[point(1,.074),[x1,-GRAND.rise,z1]]],marble,LIMESTONE);
}

function celestialVault(kit,h){
  const {m,lights}=kit;
  const shell=[],tint=0x43817b;
  const p=(x,a,inset)=>[x,h-9.2+(9.2-inset)*Math.sin(a),-30+(28.81-inset)*Math.cos(a)];
  for(let i=0;i<=58;i++){
    const a=i*Math.PI/58;
    shell.push([p(-31,a,0),p(31,a,0)]);
  }
  m.loft(shell,tint,0);
  for(let x=-30;x<31;x+=10){
    m.loft(shell.map(([a],i)=>[p(x-.18,i*Math.PI/58,.053),p(x+.18,i*Math.PI/58,.053)]),0xad955c,0);
  }
  let seed=609845;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let j=0;j<37;j++){
    let last,x=random()*54-27,a=.344+random()*2.436;
    for(let i=0;i<9;i++){
      x+=(random()-.5)*3.077;a+=(random()-.5)*.153;
      const q=p(x,a,.098);
      lights.box(...q,.096,.096,.096,0xffdf89);
      if(last)m.rod(last,q,.021,0xdfbc72,0,.021,4);
      last=q;
    }
  }
  for(const s of [-1,1])for(const x of [-19.8,0,19.8]){
    const z=-30+s*24.443;
    m.rod([x,h-3.62,z],[x,11.871,z],.055,bronze,ALLOY);
    for(let i=0;i<6;i++){
      const y=9.832+i*.419,r=.704+Math.sin(i*.564)*.742;
      m.turn([[r-.082,0],[r,.026],[r,.12]],brass,ALLOY,24,[x,y,z]);
      for(let j=0;j<14;j++){
        const a=j*Math.PI/7;
        lights.box(x+Math.sin(a)*r,y+.204,z+Math.cos(a)*r,.121,.256,.121,0xfff6d7);
      }
    }
  }
}

// The south portal opens onto the main concourse. The retail floor is on
// the east balcony, sharing its sight lines, staircase and balustrades.
export function terminal(kit,room){
  const {m,lights,mark,screens}=kit,{start,end,count,rise,half}=GRAND;
  const y=-rise,top=room.ceiling;
  m.box(0,y-.196,-30,62,.39,60,0xe1d5c1,STONE);
  for(let i=-2;i<=2;i++)for(const s of [-1,1]){
    m.box(i*9,y+.002,-30,.166,.009,59.96,0xad9683,STONE);
    m.box(0,y+.002,-30+s*12,61.97,.009,.193,0xad9683,STONE);
  }
  m.box(25.5,y/2,-30,11,rise,60,marble,LIMESTONE);
  m.box(25.5,-.138,-30,11.03,.277,60,0xf0e0c9,STONE);
  for(let i=0;i<count;i++){
    const u=(end-start)/count,x=start+(i+.5)*u,dy=rise*(i+1)/count;
    m.box(x,y+dy/2,-30,u,dy,half*2,marble);
    m.box(x-u/2+.028,y+dy,-30,.057,.012,half*2,0x9a8269);
  }
  for(const s of [-1,1]){
    const z=-30+s*half;
    stoneRail(kit,end,z,end,-30+s*30,0,0);
    stoneRail(kit,start,z,end,z,y,0,true);
    const x=19.915,u=-30+s*15.31;
    for(let i=-2;i<=2;i++){
      m.box(x,y+1.841,u+i*4.488,.153,3.666,3.8,bronze);
      lights.box(x-.084,y+1.839,u+i*4.488,.032,3.487,3.647,0xf5d9ab);
      for(let j=-2;j<=2;j++)m.box(x-.134,y+1.839,u+i*4.488+j*.665,.09,3.487,.061,dark);
    }
    screens.caption(s<0?'LEXINGTON AVE':'TRACKS   11 – 17','#463427','#dfcbaa')(x-.19,y+4.277,u,5.191,.979,-Math.PI/2);
    mark(end-.444,.932,-30+s*8.8,1.286,-Math.PI/2);
  }
  information(kit,y);
  for(const s of [-1,1]){
    // The immense gridded clerestory windows are light sources above the
    // balcony. Recessed panels reach the edge of the vaulted ceiling.
    const x=s*31;
    m.box(x+s*.294,(top+y)/2,-30,.581,top-y,60,plaster,LIMESTONE);
    for(const z of [-47.32,-30,-12.68]){
      const r=6.613;
      lights.box(x-s*.077,12.792,z,.156,17.724,2*r,0xb0c9d3);
      for(let j=-10;j<=10;j++)m.box(x-s*.214,12.789,z+j*r/10,.183,17.724,j%5?.083:.223,bronze);
      for(let j=0;j<=11;j++)m.box(x-s*.238,4+j*1.6,z,.185,j%3?.091:.221,r*2,bronze);
      for(const side of [-1,1]){
        const v=z+side*(r+.731);
        m.box(x-s*.314,10.442,v,.781,22.48,1.42,marble,LIMESTONE);
        m.box(x-s*.338,2.142,v,1.105,.786,1.71,cap,LIMESTONE);
      }
    }
    const z=-30+s*30;
    for(let i=-2;i<=2;i++){
      const u=i*12.01;
      fanlight(m,u,10.87,z,5.054,top,plaster,LIMESTONE);
      for(let j=-6;j<=6;j++){
        const a=j*.791,h=10.87+Math.sqrt(5.054**2-a*a)-3;
        m.box(u+a,3+h/2,z-s*.014,.153,h,.177,bronze);
      }
      lights.box(u,9.6,z+s*.3,10.16,13.27,.186,0xb0bbc3);
      m.box(u,2.384,z,10.16,1.334,.5,plaster,LIMESTONE);
      for(const a of [-1,1])m.box(u+5.561*a,7.025,z,1.042,24.75,1.061,marble,LIMESTONE);
      if(i!==0 || s<0){
        m.box(u,y+3.63,z,10.24,7.259,.598,marble,LIMESTONE);
        m.box(u,y+4.366,z-s*.37,8.792,2.56,.22,dark);
        for(let j=0;j<8;j++)for(let col=0;col<6;col++){
          const x=u-3.74+col*1.48;
          lights.box(x,y+3.33+j*.302,z-s*.492,.446+((j+col)%4)*.19,.064,.019,col%3===0?0xffbf5a:0xd8dfca);
        }
      }else{
        for(const a of [-1,1])m.box(a*3.3,y+3.638,z,3.844,7.272,.608,marble,LIMESTONE);
        m.box(0,y+5.29,z,3.473,3.959,.616,marble,LIMESTONE);
        screens.caption('GRAND CENTRAL TERMINAL','#433929','#dfcba9')(0,y+4.181,z+.326,6.476,1.215);
        mark(0,y+2.688,z+.223,.986);
      }
    }
  }
  celestialVault(kit,top);
  fortySecond(kit,y);
}

// Three deep arched openings, fluted paired columns, the projecting
// cornice and a clock mark the public 42nd Street entrance.
function fortySecond(kit,y){
  const {m,lights,screens}=kit;
  const front=1.157,r=6.23,head=y+16.42,base=y+7.27,stone=0xdcc8aa;
  function cornice(h,d){
    m.box(0,h-.25,front,62.31,.56,d-.2,stone,LIMESTONE);
    m.box(0,h+.089,front,62.46,.144,d,cap);
    for(let i=-48;i<=48;i++)m.box(i*.63,h-.578,front+d*.36,.224,.262,.415,marble);
  }
  for(const x of [-16.16,0,16.16]){
    fanlight(m,x,head,front,r,y+24.822,stone,LIMESTONE,cap);
    for(let j=-12;j<=12;j++){
      const dx=j*r/12,top=head+Math.sqrt(r*r-dx*dx);
      const h=top-base;
      m.box(x+dx,base+h/2,.878,.533,h,.21,0x465253);
      m.box(x+dx,base+h/2,1.049,j%4?.057:.206,h,.174,0x30312e);
      if(j%4===0){
        m.box(x+dx,base+.544,1.078,.486,1.149,.306,brass,ALLOY);
        m.box(x+dx,top-.651,1.085,.381,1.148,.284,brass,ALLOY);
      }
    }
    for(let j=0;j<14;j++){
      const h=j*1.067;
      const t=h+base-head;
      m.box(x,base+h,1.016,t>0?2*Math.sqrt(r*r-t*t):2*r,j%5?.056:.148,.215,bronze);
    }
    for(const s of [-1,1]){
      m.box(x+s*7.154,y+15.723,.951,1.866,18.2,.421,stone,LIMESTONE);
      m.box(x+s*7.59,y+3.745,.872,1.54,7.4,.821,marble,LIMESTONE);
    }
    if(x){
      for(const j of [-1,0,1]){
        m.box(x+j*4.403,y+2.462,.939,3.688,4.431,.174,bronze);
        for(let k=-1;k<=1;k++){
          m.box(x+j*4.403+k*1.128,y+2.151,1.036,1.012,3.462,.038,0x3d4643);
          m.box(x+j*4.403+k*1.128,y+3.844,1.079,1.002,.041,.06,brass,ALLOY);
        }
        lights.box(x+j*4.403,y+4.377,1.071,3.149,.27,.071,0xffebc1);
      }
    }else{
      for(const s of [-1,1]){
        for(let i=0;i<3;i++){
          const a=s*(2.357+i*1.778);
          m.box(a,y+1.787,1.012,1.726,3.579,.104,bronze);
          m.box(a,y+2.118,1.097,1.535,2.426,.074,0x364140);
          m.box(a,y+1.81,1.161,.039,3.45,.046,brass,ALLOY);
        }
      }
      screens.caption('GRAND CENTRAL TERMINAL','#4d402f','#e0ceb2')(0,y+5.296,1.473,12.642,1.563);
      m.box(0,y+3.526,.928,13.46,.173,1.751,bronze);
      for(let i=-6;i<=6;i++)lights.box(i*.982,y+3.416,1.655,.58,.046,.11,0xffddb5);
    }
    m.box(x,y+5.646,.889,14.711,2.184,1.057,stone,LIMESTONE);
  }
  for(const s of [-1,1]){
    const u=27.575*s;
    m.box(u,y+12.381,.784,6.914,24.768,.77,stone,LIMESTONE);
    for(const row of [0,1,2])for(const col of [-1,1]){
      const x=u+col*1.434,v=y+4.648+row*7.48;
      m.box(x,v,1.212,2.256,4.365,.142,0x353833);
      for(let i=-1;i<=1;i++)m.box(x+.502*i,v,1.351,.091,4.351,.115,bronze);
      for(let i=-2;i<=2;i++)m.box(x,v+i*.701,1.36,2.251,.082,.115,bronze);
      m.box(x,v-2.188,1.307,2.584,.216,.576,marble,LIMESTONE);
    }
    for(const at of [8.085,24.203])for(const offset of [-.777,.777]){
      const x=s*at+offset,origin=[x,base,1.464];
      m.turn([[.782,0],[.782,.383],[.692,.44],[.589,.676],[.55,15.582],[.69,15.837],[.779,16.391]],marble,LIMESTONE,20,origin);
      for(let k=-4;k<=4;k++){
        const a=k*.348;
        m.rod([x+Math.sin(a)*.575,base+.852,1.464+Math.cos(a)*.575],
          [x+Math.sin(a)*.541,base+15.541,1.464+Math.cos(a)*.541],.045,cap,0,.042,5);
      }
      m.box(x,y+23.727,1.402,1.821,.399,1.498,cap);
    }
  }
  cornice(y+7.221,2.231);cornice(y+24.768,2.72);
  m.box(0,y+26.312,.92,62,2.977,.776,plaster,LIMESTONE);
  cornice(y+27.832,1.781);
  for(let i=-41;i<=41;i++)m.box(i*.738,y+28.651,1.312,.285,1.639,.364,marble);
  m.box(0,y+29.537,1.308,62,.272,.613,cap);
  for(const s of [-1,1]){
    for(let i=0;i<8;i++){
      const x=s*(3.196+i*.412),v=y+28.36+(7-i)*.282;
      m.box(x,v,1.901,.594,(8-i)*.701,.97,cap,LIMESTONE,0,-s*.193);
    }
  }
  m.turn([[2.53,.077],[2.694,.355],[2.911,.42],[3.03,.142]],marble,LIMESTONE,56,[0,y+29.15,2.134],[0,0,1]);
  clockFace(kit,0,y+29.15,2.623,2.457);
}
