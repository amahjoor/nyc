// Small displays share the shop mesh. Coordinates belong to the top of
// the counter so the same serving can face a line or a front register.
const tau=Math.PI*2,steel=5,grain=10,foil=0xbcc2c1;
const paper=0xf1e6c8,crust=0xc87730,bread=0xe2ac60,bark=0x3d2019;
const greens=[0x7f9f31,0x587929,0x97b537,0x7faa4b];

function wrapper(m,f,u,v,y,ink){
  f.rounded(u,v,.306,.216,.017,y,.018,foil,steel);
  f.box(u,v,.286,.191,.004,y+.016,0x81766a,steel);
  const p=(x,z,h)=>f.point(u+x,v+z,y+h);
  m.quad(p(-.126,-.097,.021),p(.138,-.077,.021),p(.131,.099,.021),p(-.141,.083,.021),paper,3);
  for(const side of [-1,1]){
    m.quad(p(.128*side,-.071,.022),p(.126*side,.079,.022),p(.151*side,.077,.044),p(.142*side,-.094,.037),paper,3);
    if(ink)for(let j=0;j<6;j++){
      const a=j*.022-.071;
      m.quad(p(.13*side,a,.025),p(.13*side,a+.011,.025),p(.143*side,a+.011,.038),p(.143*side,a,.038),ink,3);
    }
  }
}

// Alternating slices expose a cut face and the caramelised outer edge.
function brisket(m,f,u,v,y,seed){
  const p=(x,z,h)=>f.point(u+x,v+z,y+h);
  for(let i=0;i<6;i++){
    const x=-.106+i*.032,z=.007*Math.sin(i*2+seed);
    const ring=(dx,h,r)=>Array.from({length:10},(_,j)=>{
      const a=j*tau/10,w=r*Math.cos(a);
      return p(x+dx+w*.021,z+Math.sin(a)*.071*r,h+w*.028+.0013*Math.sin(j*5+i));
    });
    const h=.033+(i%2)*.005;
    m.skin([ring(0,h,.95),ring(.027,h,1)],bark,grain);
    m.skin([ring(.026,h,.88),ring(.029,h,.84)],i%3?0x9a5743:0x884533,grain);
    m.rod(p(x+.037,z-.044,h+.011),p(x+.037,z+.033,h+.011),.0028,0xd89c77,grain,.0011,5);
  }
  for(let k=-1;k<=1;k++)f.lathe(u+.111,v+.033*k,[[y,.019],[y+.007,.018]],0x779037,grain,8);
}

function bun(f,u,v,y,r){
  f.lathe(u,v,[[y,r*.94],[y+.007,r],[y+.026,r*.89],[y+.038,r*.68],[y+.043,r*.35]],crust,grain,12);
  for(let i=0;i<9;i++){
    const a=i*2.4,x=u+Math.cos(a)*r*.55,z=v+Math.sin(a)*r*.55;
    f.rod([x,z,y+.041],[x+.004,z+.002,y+.041],.0014,paper,0,.0009,4);
  }
}

function burger(m,f,u,v,y,seed){
  const r=.064;
  f.lathe(u,v,[[y,r*.8],[y+.008,r],[y+.022,r]],bread,grain,12);
  for(let i=0;i<2;i++){
    const h=y+.019+i*.023;
    f.lathe(u,v,[[h,r*.9],[h+.005,r*1.06],[h+.016,r*1.05],[h+.021,r*.97]],i?0x4a2415:0x612d1a,grain,11);
    const p=(x,z)=>f.point(u+x,v+z,h+.023);
    for(const side of [-1,1]){
      const x=side*.055;
      m.quad(p(0,-.06),p(x,-.055),p(x,.055),p(0,.06),0xffb519,10);
      m.quad(p(x,-.055),p(x,.055),f.point(u+x*1.21,v+.046,h+.012),f.point(u+x*1.21,v-.046,h+.015),0xe99118,10);
    }
  }
  f.lathe(u,v,[[y+.064,r*.925],[y+.074,r*.937]],0xbd3120,grain,11);
  const leaf=(a,h)=>f.point(u+Math.sin(a)*r*1.14,v+Math.cos(a)*r*1.14,y+h);
  for(let j=0;j<12;j++){
    const a=j*tau/12;
    m.quad(f.point(u,v,y+.075),leaf(a,.077),leaf(a+.22,.072+.013*Math.cos(seed+j)),leaf(a+tau/12,.077),greens[j%4],grain);
  }
  bun(f,u,v,y+.078,r);
}

function fries(f,u,v,y,ink,seed){
  f.lathe(u,v,[[y,.029],[y+.069,.041],[y+.079,.044]],ink,0,8);
  f.lathe(u,v,[[y+.05,.039],[y+.056,.041]],paper,0,8);
  for(let i=0;i<21;i++){
    const a=i*2.38,r=.031*Math.sqrt(i/21),x=r*Math.cos(a),z=r*Math.sin(a);
    f.rod([u+x*.6,v+z*.61,y+.068],[u+x*1.59,v+z*1.57,y+.112+.021*Math.sin(i*5+seed)],
      .0068,i%2?0xe4a634:0xefa940,grain,.006,4);
  }
}

function fried(m,f,u,v,y,seed){
  for(let i=0;i<6;i++){
    const a=i*1.89,x=u+.073*Math.sin(a),z=v+.041*Math.cos(a);
    const base=y+.019*(i>>1);
    const ring=(dy,r)=>Array.from({length:11},(_,j)=>{
      const t=tau*j/11,l=r*(1+.145*Math.sin(3.23*j+seed+i+dy*86));
      return f.point(x+Math.sin(t)*l,z+Math.cos(t)*l*.77,base+dy+.005*Math.sin(t*4+seed));
    });
    m.skin([ring(.004,.036),ring(.017,.054),ring(.042,.052),ring(.058,.029),ring(.062,.011)],
      [0xad471d,0xe19333,0xc96622][i%3],grain);
    for(let j=0;j<6;j++){
      const t=a+j*2.55,lo=[x+Math.sin(t)*.017,z+Math.cos(t)*.015,base+.047];
      f.rod(lo,[lo[0]+Math.sin(t)*.013,lo[1]+Math.cos(t)*.014,lo[2]+.018],.012,j%3?0xdb7d25:0xeea744,grain,.006,4);
    }
  }
}

function deli(m,f,u,v,y,seed,rye){
  // Crimp paper-thin slices into folds under each half of the roll.
  for(const side of [-1,1]){
    const x=u+side*.063,z=v+.014*side;
    f.rounded(x,z,.111,.098,.021,y,.018,rye?0xa86027:bread,grain);
    const count=rye?9:6;
    for(let k=0;k<count;k++){
      const angle=k*.51+seed,lo=y+.024+k*.0061;
      const edge=(s,j)=>{
        const t=j*.176;
        return f.point(x+s*(.056+.004*Math.sin(j+angle)),z-.052+.119*t,
          lo+.006*Math.cos(t*9.4+k)+s*.004*Math.sin(t*8));
      };
      const color=rye?(k%3?0xb4453b:0xe7907a):(k<3?0xe1b18d:k===4?0xbc3120:greens[k%4]);
      for(let j=0;j<6;j++)m.quad(edge(-1,j),edge(1,j),edge(1,j+1),edge(-1,j+1),color,grain);
    }
    if(rye)f.rounded(x,z,.111,.101,.023,y+.08,.016,0xd29856,grain);
    else{
      const ring=(dx,r)=>Array.from({length:10},(_,j)=>{
        const a=tau*j/10;
        return f.point(x+side*dx,z+.052*r*Math.cos(a),y+.059+.021*r*(1+Math.sin(a)));
      });
      m.skin([ring(-.055,1),ring(.023,1),ring(.05,.76),ring(.064,.35)],bread,grain);
      for(let j=-1;j<=1;j++)f.rod([x+j*.028-.01,z-.026,y+.097],[x+j*.028+.01,z+.025,y+.097],.003,crust,grain,.004,5);
    }
    f.rod([x,z,y+.084],[x,z,y+.146],.0014,paper,1);
    f.rod([x,z,y+.136],[x+.006,z,y+.149],.004,side>0?0xb53122:0x529851,6,.002,4);
  }
}

export function lunchTray(m,f,kind,u,v,y,seed,ink) {
  wrapper(m,f,u,v,y,kind==='bbq'?null:ink);
  const h=y+.022;
  switch(kind){
    case 'bbq':brisket(m,f,u,v,h,seed);break;
    case 'chicken':fried(m,f,u,v,h,seed);break;
    case 'burgers':burger(m,f,u-.046,v,h,seed);fries(f,u+.076,v-.016,h,ink,seed);break;
    default:deli(m,f,u,v,h,seed,kind==='kosher');
  }
}
