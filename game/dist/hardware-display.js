import {fixtureFrame} from './room-model.js';
import {rack,displayShelves,packaged} from './stock-display.js';

const steel=0xbfc1be,dark=0x292d2f,card=0xede6d6;
const shades=[0xaf343a,0xe37227,0xeebd33,0x619753,0x2f7979,0x305985,0x684672,0x9a6552,0x605b54];
function tint(n,i){
  return [16,8,0].reduce((tone,k)=>tone*256+Math.round(((n>>k)&255)*(1-i)+249*i),0);
}

// Filled cans keep a visible steel rim above and below the printed wrap.
function tins(f,w,y,i,seed,slot=0){
  const n=Math.floor(w/.277),pitch=w/n,tall=i%2===0;
  const h=tall?.247:.195,r=tall?.121:.098;
  for(let j=0;j<n;j++){
    const c=shades[(seed+2*i+slot+Math.floor(j/2))%9];
    const u=(j+.5-.5*n)*pitch,v=.024;
    if(n>5 && (j*19+seed+i)%21===1)continue;
    f.lathe(u,v,[[y,r],[y+h,r]],steel,5,10);
    f.lathe(u,v,[[y+.014,r+.001],[y+h-.013,r+.001]],c,11,10,false);
    f.wrap(u,v,y+.025,r+.006,h-.05,(i+slot+Math.floor(j/2))%4);
    if(tall){
      f.rod([u-r,v,y+.194],[u-.057,v+r+.009,y+.073],.004,steel);
      f.rod([u+r,v,y+.194],[u+.057,v+r+.009,y+.073],.004,steel);
      f.box(u,v+r+.009,.115,.011,.014,y+.067,dark,4);
    }
    if(!(j%2))f.label(u,f.depth*.5+.012,.107,.033,y-.035,card);
  }
}

function samples(f,t,finish){
  const {width:w,depth:d,box,label}=f;
  const back=-d*.5+.028;
  box(0,back,w,.048,t.h,0,dark,5);
  for(const s of [-1,1])box(s*(w*.5-.02),0,.04,d,t.h,0,finish.feature,5);
  box(0,0,w-.044,d-.03,.124,0,dark,4);
  box(0,0,w,d,.053,.124,t.color,5);
  tins(f,w-.11,.177,0,t.more.seed);
  box(0,0,w,d,.045,.46,t.color,5);
  tins(f,w-.11,.505,1,t.more.seed);
  box(0,.023,w,d+.046,.059,.781,finish.accent,5);
  const n=Math.max(6,Math.round((w-.117)/.127)),pitch=(w-.117)/n;
  // A fan deck laid out by hue, with a white border and a retainer
  // rail. Recess each strip as it rises towards the top light.
  for(let j=0;j<2;j++){
    const y=.889+j*.579,v=.029-j*.086;
    for(let i=0;i<n;i++){
      const u=(i+.5-n*.5)*pitch,c=shades[Math.floor(i*9/n)];
      box(u,v,pitch-.009,.039,.536,y,card);
      for(let k=0;k<5;k++)
        label(u,v+.021,pitch-.025,.092,y+.017+k*.102,tint(c,.069*(5*j+k)));
    }
    box(0,v-.075,w-.048,.228,.031,y-.021,steel,5);
    box(0,v+.028,w-.051,.014,.027,y+.015,dark,5);
  }
  box(0,0,w,d,.082,t.h-.082,finish.feature,5);
  box(0,.111,w-.165,.04,.018,t.h-.095,0xfff9eb,7);
}

function drawers(f,t,finish){
  const {width:w,depth:d,box,label}=f;
  box(0,-.021,w,d-.052,t.h,0,dark,5);
  const n=Math.max(2,Math.floor(w/.283)),pitch=(w-.068)/n,front=d*.5;
  for(let i=0;i<8;i++){
    const up=.099+i*.244;
    for(let j=0;j<n;j++){
      const x=(j+.5-.5*n)*pitch;
      const c=(j+t.more.seed+i)%6===2?finish.second:finish.feature;
      box(x,front-.019,pitch-.011,.048,.23,up,c,5);
      label(x,front+.007,pitch*.649,.071,up+.117,card);
      const stamp=(i*3+Math.floor(j/2))%4;
      f.print(x,front+.008,up+.122,.099,.059,4+stamp);
      box(x,front+.019,.123,.039,.023,up+.062,steel,5);
    }
  }
  box(0,front,w,.048,.061,t.h-.067,finish.accent,5);
}

// The cycle workshop shares these hooks and handle profiles. The two
// sides of a coil are a single hollow surface, with a clear centre.
function tools(m,f,t,finish){
  const {width:w,depth:d,box,rod,label,point}=f;
  const h=t.h,v=.018-d*.5,c=finish.feature;
  box(0,v,w,.034,h,0,0x525453,5);
  box(0,0,w,d-.057,.769,0,c,5);
  box(0,0,w,d,.052,.768,t.color,1);
  box(0,0,w,d,.062,h-.062,c,5);
  box(0,d*.23,w-.1,.038,.019,h-.079,0xffe5b1,7);
  for(let i=0;i<9;i++)box(0,v+.021,w-.03,.014,.012,.886+i*.119,dark);
  for(const s of [-1,1]){
    box(s*(w/2-.019),0,.036,d,h,0,steel,5);
    box(s*w*.117,d*.5,.115,.046,.022,.63,steel,5);
  }
  const n=Math.max(2,Math.min(10,Math.floor((w-.093)/.231))),pitch=(w-.093)/n;
  for(let i=0;i<n;i++){
    const x=(i+.5-n*.5)*pitch,y=h-.228;
    const color=i%2?finish.accent:0xc1432a,r=.076+(i%3)*.01;
    rod([x,v+.021,y+r],[x,v+.167,y+r],.009,steel);
    if(i%3===0){
      const reel=[];
      for(let k=0;k<=12;k++){
        const a=k*Math.PI/6;
        const edge=(u,z)=>point(x+u*Math.sin(a),v+z,y+u*Math.cos(a));
        reel.push([edge(r,.064),edge(r,.137),edge(r*.524,.137),edge(r*.524,.064)]);
      }
      m.skin(reel,color,4,false);
      box(x,v+.143,.051,.018,.072,y-r,card);
    }else{
      // Long ferrules and brush heads, or paired rubber grips.
      for(const s of [-1,1]){
        const a=x+s*.038;
        rod([a,v+.091,y+.061],[a,v+.091,y-.111],.025,color,4,.018);
        if(i%3===1){
          box(a,v+.091,.071,.044,.058,y-.164,steel,5);
          box(a,v+.091,.067,.034,.084,y-.248,0xc8ab83,3);
        }else rod([a,v+.091,y-.103],[a,v+.091,y-.281],.009,steel);
      }
    }
    const edge=v+.184;
    box(x,v+.119,pitch-.012,.178,.161,.821,color,5);
    box(x,edge-.051,pitch-.039,.143,.009,.98,dark,4);
    label(x,edge+.025,.128,.056,.881,card);
    label(x,edge+.026,.068,.015,.903,dark);
    // Card-backed packs above each row of bins.
    box(x,v+.073,.163,.053,.293,1.073,card);
    label(x,v+.101,.161,.066,1.298,c);
    rod([x,v+.091,1.187],[x,v+.173,1.187],.073,dark,4,.073,9);
    rod([x,v+.173,1.187],[x,v+.176,1.187],.037,steel,5,.037,8);
  }
}

function supplies(f,w,y,i,seed,slot){
  if(!i)tins(f,w,y,i,seed,slot);
  else packaged(f,w,y,i,seed,slot,4);
}

function endDisplay(m,f,t,finish){
  const {width:w,rod,box,point}=f;
  for(let j=0;j<2;j++){
    const y=.334+j*.481,r=.193;
    const c=(t.more.slot+j)%2?0xcd6330:0x2c514a;
    box(0,.036,w-.095,.054,.028,y+r+.006,steel,5);
    for(let i=0;i<2;i++){
      const rings=[];
      for(let k=0;k<=16;k++){
        const a=Math.PI*k/8;
        const rim=(rad,z)=>point(rad*Math.cos(a),z,y+rad*Math.sin(a));
        const u=r-.034*i;
        rings.push([rim(u,.021),rim(u,.063),rim(u-.031,.073),rim(u-.031,.021)]);
      }
      m.skin(rings,c,4,false);
    }
    rod([r,.063,y],[.161,.063,y-.171],.016,c,4);
    rod([.161,.063,y-.171],[.154,.063,y-.209],.022,0xc59243,5);
    f.print(0,.079,y-.089,.32,.178,5);
    for(const a of [-1,1])box(a*.161,.043,.024,.075,.053,y,card);
  }
  for(let i=-1;i<=1;i++)f.print(i*.174,.006,t.h-.213,.159,.12,5);
}

export function hardwareFixture(m,t,finish){
  const f=fixtureFrame(m,t);
  switch(t.shape){
    case 'pegboard':tools(m,f,t,finish);break;
    case 'partsDrawers':drawers(f,t,finish);break;
    case 'paintChips':samples(f,t,finish);break;
    case 'paintBay':displayShelves(f,t,finish,tins);break;
    case 'paintRack':rack(m,f,t,finish,tins,endDisplay);break;
    case 'hardwareRack':rack(m,f,t,finish,supplies,endDisplay);break;
    default:return false;
  }
  return true;
}
