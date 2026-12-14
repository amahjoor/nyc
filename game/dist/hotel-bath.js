// Local across starts at the outside wall. The fixtures follow the
// same left/right reversal as the passage and collision shapes.
const enamel=0xf9f8ee,steel=0xc2c3b8,joint=0x918d85;

function toiletries(m,a,b,y){
  for(let i=0;i<3;i++){
    const x=a,z=b+i*.074;
    m.lathe(x,z,[[y,.023],[y+.097,.027],[y+.115,.013]],i===1?0xe1d7b9:0x562610,6);
    m.lathe(x,z,[[y+.032,.027],[y+.083,.027]],0xf2e0bf,0,12,false);
    m.lathe(x,z,[[y+.109,.014],[y+.134,.014]],0x2b2522,6);
    m.box(x,z+.014,.021,.052,.009,y+.135,0x272622,6);
  }
}

function washstand(m,r,x,y){
  const {side,finish:f}=r;
  m.box(x(.236),y,.472,.81,.426,.349,f.wood,1);
  for(const q of [-1,1]){
    m.box(x(.478),y+q*.198,.03,.386,.409,.349,f.wood,1);
    m.box(x(.505),y+q*.13,.037,.178,.016,.697,f.metal,5);
  }
  m.box(x(.279),y,.558,.85,.093,.747,enamel,2);
  const u=x(.319);
  m.rounded(u,y,.399,.514,.061,.821,.128,0xdfddce,6);
  m.rounded(u,y,.352,.461,.014,.871,.11,0xbbb6aa,6);
  m.lathe(u,y,[[.88,.027],[.889,.022]],steel,5);
  m.lathe(x(.087),y,[[.838,.031],[1.071,.025]],f.metal,5);
  m.rod([x(.087),y,1.048],[x(.229),y,1.048],.021,f.metal);
  m.lathe(x(.231),y,[[1.013,.017],[1.066,.021]],f.metal,5);
  for(const s of [-1,1]){
    m.lathe(x(.084),y+s*.103,[[.84,.032],[.914,.026]],f.metal,5);
    m.box(x(.081),y+s*.131,.027,.111,.015,.912,f.metal,5);
  }
  toiletries(m,u,y-.393,.841);
  m.box(x(.049),y,.086,.767,1.04,1.124,f.metal,5);
  m.box(x(.088),y,.034,.71,.979,1.152,0xb2bfc0,6);
  for(const s of [-1,1]){
    m.lathe(x(.136),y+s*.364,[[1.235,.02],[2.059,.02]],0xffebc0,7);
    for(const h of [1.221,2.043])m.lathe(x(.136),y+s*.364,[[h,.026],[h+.046,.026]],f.metal,5);
  }
  // A rail with doubled towels beyond the sink.
  const z=y+.485;
  for(const q of [-1,1])m.rod([x(.024),z+q*.132,1.42],[x(.116),z+q*.132,1.42],.014,steel);
  m.rod([x(.116),z-.164,1.42],[x(.116),z+.164,1.42],.013,steel);
  for(const q of [-1,1])m.rounded(x(.117+q*.018),z,.033,.249,.351+q*.064,1.096-q*.064,.012,enamel,3);
  m.box(x(.151),z,.009,.245,.017,1.082,f.accent,3);
}

function shower(m,glass,r,x){
  const d=r.depth,shade=r.finish.metal;
  m.box(x(.49),d-.491,.967,.981,.055,.024,0xd5dbd3,2);
  m.box(x(.49),d-.969,.965,.042,.08,.061,enamel,6);
  m.box(x(.947),d-.51,.032,.981,.08,.067,enamel,6);
  for(let i=0;i<6;i++)m.box(x(.36+i*.026),d-.18,.015,.086,.004,.079,0x594e45,5);
  glass.box(x(.955),d-.422,.012,.844,2.022,.062,0xe0f4f3,13);
  for(const b of [d-.031,d-.836])m.box(x(.956),b,.03,.032,2.084,.042,shade,5);
  for(const h of [.09,2.11])m.box(x(.956),d-.43,.034,.82,.026,h,shade,5);
  for(const h of [.903,1.174])m.rod([x(.945),d-.761,h],[x(1.004),d-.761,h],.009,shade);
  m.lathe(x(1.004),d-.761,[[.883,.014],[1.19,.014]],shade,5,8);
  m.lathe(x(.455),d-.082,[[1.012,.018],[2.036,.018]],shade,5);
  m.rod([x(.455),d-.03,2.019],[x(.455),d-.42,2.019],.017,shade);
  m.lathe(x(.455),d-.416,[[1.966,.11],[1.996,.11],[2.036,.015]],shade,5,22);
  m.rod([x(.455),d-.023,1.07],[x(.455),d-.112,1.07],.092,shade,5,.064,18);
  m.rod([x(.455),d-.127,1.088],[x(.589),d-.127,1.088],.018,shade);
  m.box(x(.116),d-.58,.205,.331,.037,1.131,steel,5);
  toiletries(m,x(.123),d-.657,1.168);
}

function wc(m,r,x){
  const d=r.depth,u=x(r.bath.w-.55);
  m.rounded(u,d-.309,.296,.487,.36,.023,.11,0xe8e6db,6);
  m.rounded(u,d-.44,.391,.634,.146,.265,.179,enamel,6);
  m.rounded(u,d-.447,.391,.627,.034,.413,.183,0xd2cec1,6);
  m.rounded(u,d-.447,.394,.643,.028,.445,.19,enamel,6);
  m.rounded(u,d-.132,.408,.218,.396,.349,.056,enamel,6);
  m.rounded(u,d-.132,.416,.228,.042,.736,.047,0xf5f4f2,6);
  m.lathe(u,d-.118,[[.776,.028],[.785,.023]],steel,5);
}

export function tiledBath(m,glass,r){
  const {depth:d,side,bath,ceiling,finish:f}=r;
  const x=u=>side*(r.width/2-u);
  const {w,start}=bath;
  const tone=f.hotel==='gallery'?0xa5c1b5:0xe5e1d5;
  m.box(x(w*.5),start,w,.101,ceiling,0,r.wall);
  m.box(bath.wall,d-(bath.d-1.18)*.5,.099,bath.d-1.18,ceiling,0,r.wall);
  m.box(x(w*.5),start+.059,w,.022,ceiling-.1,.013,tone,2);
  m.box(x(.024),d-bath.d*.5,.032,bath.d-.12,ceiling-.087,.031,tone,2);
  m.box(x(w*.5),d-.026,w,.042,ceiling-.099,.012,tone,2);
  m.box(x(w*.5),d-bath.d*.5,w,bath.d-.028,.017,.008,joint);
  const rows=7,cols=7;
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const u=w*(j+.5)/cols;
    m.box(x(u),d-bath.d*(i+.5)/rows,w/cols-.004,bath.d/rows-.004,.01,.022,(i+j)%2?0xdedace:0x343c3e,2);
  }
  // Staggered grout joints run around the shower and into the alcove.
  const tall=ceiling-.14,count=Math.round(tall/.143);
  for(let i=0;i<count;i++){
    const y=.04+i*tall/count;
    m.box(x(w*.5),d-.048,w,.002,.003,y,joint);
    m.box(x(.041),d-bath.d*.5,.002,bath.d-.137,.003,y,joint);
    for(let u=i%2?.166:.331;u<w-.02;u+=.33)m.box(x(u),d-.048,.004,.002,tall/count,y,joint);
  }
  m.box(x(w*.5),start-.063,w,.024,.111,.014,f.wood,1);
  m.box(bath.wall,d-(bath.d-1.18)*.5,.115,bath.d-1.17,.129,.014,f.wood,1);
  washstand(m,r,x,start+.573);
  shower(m,glass,r,x);
  wc(m,r,x);
}
