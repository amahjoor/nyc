import {fixtureFrame} from './room-model.js';

const brass=0xce9e47,silver=0xc2cbc9,ink=0x202425,stone=0xe2d8bc;

export function lockers(m,t,finish){
  const f=fixtureFrame(m,t),{width:w,depth:d,rod,box}=f;
  const n=Math.max(2,Math.round(w/.347)),dx=(w-.04)/n,h=t.h-.163;
  const double=finish.hall==='primary';
  box(0,-.013,w,d-.008,t.h-.092,.047,ink,5);
  box(0,0,w+.008,d+.013,.051,t.h-.05,finish.accent,5);
  for(let j=0;j<(double?2:1);j++)for(let i=0;i<n;i++){
    const x=(i+.5-n/2)*dx,high=double?h/2-.01:h,y=.094+j*h*.5,v=d/2;
    const accent=double?((i+t.more.index+j*3)%5):0;
    box(x,v-.015,dx-.009,.035,high,y,accent===2?finish.second:accent===4?finish.metal:finish.accent,5);
    box(x,v+.008,.087,.007,.044,y+high-.062,silver,5);
    for(let k=-1;k<=1;k++)box(x+.016*k,v+.013,.005,.004,.019,y+high-.049,ink);
    for(let k=0;k<4;k++)for(const p of [1,high-1.28]){
      const y0=y+(p===1?.09:high-.222)+k*.031;
      box(x,v+.008,dx*.574,.012,.008,y0,ink,5);
      box(x,v+.009,dx*.593,.018,.007,y0+.008,finish.accent,5);
    }
    const u=x+dx*.336,lo=y+high*.486;
    box(u,v+.008,.049,.016,.141,lo-.062,ink,5);
    box(u,v+.022,.016,.031,.082,lo-.052,silver,5);
    rod([u,v+.012,lo+.05],[u,v+.042,lo+.05],.023,silver,5,.021,9);
    rod([u,v+.043,lo+.05],[u,v+.052,lo+.05],.018,ink,4,.017,9);
  }
}

function pane(m,glass,f,x0,x1,z,y,h){
  const [a,b,c,d]=[[x0,y],[x1,y],[x1,y+h],[x0,y+h]].map(([u,v])=>f.point(u,z,v));
  glass.quad(a,b,c,d,0xbfd4d0,13);
  m.rod(a,d,.006,silver);
  m.rod(b,c,.006,silver);
}

export function trophyCase(m,t,finish,glass){
  const f=fixtureFrame(m,t),{depth:d,width:w,box,lathe,rod}=f;
  box(0,0,w,d,.71,0,finish.wood,1);
  box(0,0,w+.01,d+.021,.087,t.h-.087,finish.wood,1);
  box(0,0,w-.171,d-.09,.039,t.h-.112,0xffedc3,7);
  box(0,-d*.47,w,.024,1.458,.703,finish.accent,3);
  for(const s of [-1,1]){
    box(s*(w/2-.028),0,.055,d,1.462,.701,finish.wood,1);
    box(s*w*.247,d*.5,w*.464,.024,.564,.064,finish.wood,1);
    box(s*.045,d*.5+.023,.017,.028,.083,.471,brass,5);
  }
  for(let j=0;j<3;j++){
    const y=.721+j*.467;
    const count=Math.max(2,Math.floor((w-.136)/(j===1?.367:.266)));
    box(0,0,w,d,.024,y-.024,finish.metal,5);
    for(let i=0;i<count;i++){
      const x=(i+.5-count/2)*(w-.112)/count;
      const type=(t.more.seed+i+7*j)%4,tone=[brass,silver,0xb0764a,brass][type];
      const high=type===3?.355:.292,base=y+.048;
      box(x,0,.139,.132,.048,y,ink);
      box(x,.068,.073,.004,.024,y+.012,brass,5);
      if(type===2){
        // Small oak shield on a stepped base.
        box(x,0,.13,.06,.213,base,finish.wood,1);
        rod([x,.036,base+.144],[x,.057,base+.144],.051,brass,5,.051,8);
        continue;
      }
      lathe(x,0,[[base,.054],[base+.023,.051],[base+.071,.015],[base+.123,.013],
        [base+.133,.044],[base+high-.052,.077],[base+high,.089],[base+high,.076],[base+high-.04,.041]],tone,5,10);
      for(const s of [-1,1]){
        const path=[[.056,.157],[.103,high-.062],[.102,high-.021],[.079,high-.018]];
        for(let k=1;k<path.length;k++){
          const p=i=>[x+path[i][0]*s,0,base+path[i][1]];
          rod(p(k-1),p(k),.007,tone);
        }
      }
    }
  }
  pane(m,glass,f,-w/2+.053,w/2-.053,d/2,.721,t.h-.819);
}

function vessel(f,x,y,s,tone,metal){
  const profile=[[0,.094],[.027,.102],[.081,.066],[.251,.143],[.362,.151],[.442,.079],
    [.564,.065],[.577,.09],[.61,.089],[.615,.056],[.48,.049]];
  f.lathe(x,0,profile.map(([h,r])=>[y+h*s,r*s]),tone,6,18);
  for(const h of [.31,.563]){
    const r=(h>.5?.071:.152)*s;
    f.lathe(x,0,[[y+h*s,r],[y+(h+.024)*s,r]],metal,5,18);
  }
  for(const sign of [-1,1]){
    const p=i=>[x+sign*(.072+Math.sin(Math.PI*i/9)*.104+.051*i/9)*s,0,y+(.541-i*.0148)*s];
    for(let i=0;i<9;i++)f.rod(p(i),p(i+1),.014*s,tone,6);
  }
}

function paradeHelmet(f,x,y){
  // An antique fire helmet on a stand above the brass company plaque.
  const red=0x882214;
  f.lathe(x,0,[[y,.131],[y+.024,.137],[y+.031,.02],[y+.164,.017]],brass,5);
  const base=y+.155;
  f.lathe(x,0,[[base,.211],[base+.013,.214],[base+.023,.129],[base+.12,.124],[base+.172,.095],[base+.191,.026]],red,11,16);
  for(let i=0;i<8;i++){
    const a=i*.785398;
    f.rod([x+Math.cos(a)*.131,Math.sin(a)*.131,base+.024],[x+Math.cos(a)*.097,Math.sin(a)*.097,base+.173],.009,red,11);
  }
  f.box(x,.131,.124,.012,.17,base+.021,brass,5);
  f.box(x,.14,.106,.013,.15,base+.029,ink);
  f.rod([x,.142,base+.119],[x,.152,base+.119],.039,brass,5,.039,6);
}

export function galleryPiece(m,f,x,y,seed,color){
  if(seed%4===0){
    // Masses of polished basalt balanced on a narrow base.
    let base=y;
    for(const [u,scale,height,tilt,c] of [[0,.273,.261,-.2,ink],[.059,.194,.25,.49,color],[-.029,.286,.212,-.14,ink],[.083,.11,.113,0,color]]){
      const ring=t=>Array.from({length:17},(_,i)=>{
        const a=i*Math.PI*2/17,k=Math.sin(t*Math.PI)*scale;
        return f.point(x+u+Math.cos(a)*k,.644*k*Math.sin(a),base+t*height+tilt*k*Math.cos(a));
      });
      m.skin([.12,.237,.489,.69,.844,.926].map(ring),c,11);
      base+=height*.777;
    }
    return;
  }
  if(seed%4===1){
    // A folded sheet, doubled over at the seam.
    const line=[[.182,0],[-.228,0],[.086,.36],[-.279,.666],[.02,.91],[.262,.71],[.138,.482]];
    const at=(i,v)=>f.point(x+line[i][0]+v*.35,v,y+line[i][1]);
    for(let j=1;j<line.length;j++){
      m.quad(at(j-1,-.123),at(j,-.123),at(j,.123),at(j-1,.123),color,5);
      for(const s of [-1,1])m.rod(at(j-1,s*.123),at(j,s*.123),.011,color,5);
    }
    return;
  }
  if(seed%4===2){
    // A small counterpoised mobile, with two levels of blades.
    f.lathe(x,0,[[y,.127],[y+.039,.117],[y+.042,.016],[y+.944,.012]],ink,5);
    for(let i=0;i<3;i++){
      const phi=.12+i*.873,up=y+.43+i*.231;
      for(const sign of [-1,1]){
        const a=x+sign*.282*Math.cos(phi),v=sign*.178*Math.sin(phi),h=up+sign*.071;
        f.rod([x,0,up],[a,v,h],.008,ink,5);
        f.rod([a,v,h],[a,v,h-.076],.004,ink,5);
        const c=sign<0?brass:color;
        f.rod([a,v-.013,h-.124],[a,v+.013,h-.124],sign<0?.077:.113,c,5,sign<0?.077:.113,11);
      }
    }
    return;
  }
  f.lathe(x,0,[[y,.211],[y+.047,.207]],ink,5);
  const phase=seed%9;
  const p=i=>{
    const t=i*Math.PI/24;
    return [x+.297*Math.sin(2*t+phase*.263),.141*Math.sin(3*t),y+.494+.432*Math.cos(t)];
  };
  const size=i=>.053+.017*Math.sin(Math.PI/8*i);
  for(let i=0;i<48;i++)f.rod(p(i),p(i+1),size(i),color,5,size(i+1),10);
}

export function exhibition(m,t,room,glass){
  const f=fixtureFrame(m,t),{box,width:w,depth:d,rod,lathe}=f;
  const modern=room.finish.hall==='modern',engine=room.place.kind==='firehouse';
  const k=t.more.index+room.finish.shift,tone=[brass,0x314e52,0xa53522,0x515663][k%4];
  const h=modern?.745:engine?.811:.881;
  const hx=Math.min(w*.5-.069,modern?.527:.61);
  const surface=modern?stone:room.finish.wood;
  box(0,0,hx*2-.082,d-.185,.101,0,ink);
  box(0,0,hx*2,d-.11,h-.119,.071,surface,modern?2:1);
  box(0,0,2*hx+.017,d-.109,.054,h-.054,surface,modern?2:1);
  box(0,d/2-.041,.28,.03,.16,h-.281,brass,5);
  for(let j=0;j<4;j++)box(0,d/2-.021,j===0?.143:.219,.009,j===0?.014:.006,h-.178-j*.022,ink);
  if(modern){
    galleryPiece(m,f,0,h,k,tone);
    for(const s of [-1,1]){
      const u=s*(w/2-.093);
      lathe(u,d*.386,[[0,.085],[.029,.084],[.067,.021],[.642,.018],[.659,.03],[.691,.022]],brass,5,8);
      const p=i=>[u*i/8,d*.386,.628-.164*(1-(i/8)**2)];
      for(let i=0;i<8;i++)rod(p(i),p(i+1),.014,room.finish.second,3);
    }
  }else{
    const height=engine?.699:.973;
    if(engine){
      paradeHelmet(f,-.211,h);
      lathe(.249,0,[[h,.123],[h+.032,.114],[h+.041,.086],[h+.24,.037],[h+.354,.037],
        [h+.412,.074],[h+.436,.062],[h+.482,.03]],brass,5,14);
    }else for(let j=-1;j<=1;j++)vessel(f,j*.356,h,j===0?1.29:.779,j===0?tone:0xb27246,room.finish.metal);
    for(const s of [-1,1])pane(m,glass,f,-hx,hx,s*(d/2-.064),h,height);
    box(0,0,hx*2+.01,d-.095,.023,h+height,room.finish.metal,5);
    box(0,0,hx*2-.116,d*.577,.011,h+height-.011,0xffecc6,7);
  }
}
