// Trade-specific hardware over the feature shelf. Everything shares
// the millwork draw call, including the bent plywood and the net.
const leather=0x77432d, honey=0xc08c51, steel=0x9ba3a5, black=0x242527, chalk=0xf1eee3;
const tau=Math.PI*2, signs=[-1,1];

export function skateDeck(m,f,x,v,y,batch){
  const paint=[0x962813,0xe3ac3c,0x152c34,0x396b77][batch%4];
  function point(u,t,dy=0){
    // Half-round nose and tail, rising kicks, a shallow concave deck.
    const tip=Math.max(0,(Math.abs(t)-.312)/.102);
    const width=.104*Math.sqrt(Math.max(0,1-tip*tip));
    return f.point(x+u*width,v-.068*tip*tip-.013*u*u+dy,y+t);
  }
  const ticks=[-.414,-.41,-.4,-.38,-.35,-.312,-.259,-.169,-.111,-.073,.064,.089,.167,.229,.313,.34,.37,.393,.407,.414];
  for(let i=1;i<ticks.length;i++){
    const l=ticks[i-1],h=ticks[i];
    const color=i===7||i===11?chalk:i===8||i===10?black:paint;
    for(let k=0;k<6;k++){
      const a=k/3-1,b=(k+1)/3-1;
      m.quad(point(a,l),point(b,l),point(b,h),point(a,h),color);
      m.quad(point(a,h,-.012),point(b,h,-.012),point(b,l,-.012),point(a,l,-.012),black);
    }
    for(const s of signs)m.quad(point(s,h),point(s,l),point(s,l,-.012),point(s,h,-.012),honey,1);
  }
  for(const s of signs){
    const up=y+s*.248;
    f.box(x,v+.006,.058,.017,.078,up-.039,steel,5);
    f.rod([x,v+.012,up],[x,v+.05,up],.017,black,5);
    f.rod([x-.119,v+.056,up],[x+.119,v+.056,up],.009,steel,5);
    for(const t of signs){
      f.rod([x+t*.071,v+.056,up],[x+t*.109,v+.056,up],.03,chalk,0,.03,14);
      f.rod([x+t*.108,v+.056,up],[x+t*.111,v+.056,up],.017,paint,0,.017,14);
    }
  }
}

export function hoop(f,x,v,y,width){
  const r=width*.235,up=y-width*.166,orange=0xd44d20;
  f.box(x,v,width,.027,width*.63,y-width*.31,chalk);
  for(const s of signs){
    f.box(x+s*width*.207,v+.016,.012,.006,width*.265,up,black);
    f.box(x,v+.016,width*.43,.006,.012,up+(s+1)*width*.132,black);
  }
  f.box(x,v+.05,.089,.098,.058,up-.051,orange);
  // Alternating knots keep the strands crossed and taper to the outlet.
  function knot(i,k){
    const theta=(i+.5*(k%2))*tau/12;
    const radius=r*(1-k*.066);
    return [x+Math.sin(theta)*radius,v+.084+r+Math.cos(theta)*radius,up-k*r*.354];
  }
  for(let i=0;i<24;i++)f.rod(knot(i/2,0),knot((i+1)/2,0),.009,orange);
  for(let i=0;i<12;i++)for(let k=0;k<5;k++)for(const j of [0,k%2?1:-1])
    f.rod(knot(i,k),knot(i+j,k+1),.0028,chalk,0,.0028,4);
}

export function leatherTools(f,x,y){
  f.rounded(x,.006,.221,.073,.031,y,.026,leather,1);
  for(let i=0;i<9;i++)for(let j=0;j<3;j++)
    f.rod([x+(i-4)*.022,.006+(j-1)*.018,y+.031],[x+(i-4)*.022,.006+(j-1)*.018,y+.061],.007,0x483125,0,.01,5);
  for(const side of signs)f.lathe(x+.119,side*.086,
    [[y,.054],[y+.029,.054],[y+.03,.056],[y+.04,.056]],side>0?black:0x993a2a,5,18);
}

export function footGauge(f,x,v,y){
  f.rounded(x,v,.166,.371,.012,y,.041,steel,5);
  f.box(x,v,.109,.32,.007,y+.011,black);
  f.box(x-.064,v,.012,.364,.01,y+.014,steel,5);
  f.box(x,v-.105,.145,.028,.012,y+.02,0xc8442c);
  for(let i=0;i<28;i++)f.box(x+.035,v+.134-i*.01,i%2?.021:.039,.002,.002,y+.0185,chalk);
  for(const side of signs)f.box(x,v+.155*side,.129,.015,.03,y+.02,steel,5);
}
