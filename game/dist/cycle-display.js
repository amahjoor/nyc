import {fixtureFrame} from './room-model.js';

const rubber=0x202024,black=0x28292c,alloy=0xb9babb,chrome=0xdad7cf,grip=0x593722;
const tau=Math.PI*2;

// A stationary display needs both sides of the wheels to read at shelf
// distance. Lace the spokes to alternate hub flanges. The spokes are thin
// enough for a double-sided strip, the tyre and rim still have depth.
function wheel(m,f,x,y,z,road,edge){
  const {point,rod}=f;
  const radius=road?.342:.337;
  const tyre=road?.016:.023;
  const radial=(angle,r,off)=>point(x+Math.sin(angle)*r,z+off,y+Math.cos(angle)*r);
  const hoop=(profile,color,tile)=>{
    const rings=profile.map(([r,off])=>Array.from({length:28},(_,i)=>radial(tau*i/28,r,off)));
    m.skin(rings,color,tile,false);
  };
  const lip=radius-tyre*1.69;
  hoop([[lip,-tyre],[radius-.007,-tyre*.84],[radius,0],[radius-.007,tyre*.84],[lip,tyre]],rubber,4);
  hoop([[lip,tyre],[lip-.013,tyre*.82],[lip-.019,0],[lip-.013,-tyre*.82],[lip,-tyre]],edge,5);
  rod([x,z-.07,y],[x,z+.07,y],.021,alloy,5);
  for(let i=0;i<18;i++){
    const a=tau*i/18,s=i%2?1:-1;
    m.quad(radial(a-.006,lip-.013,0),radial(a+.006,lip-.013,0),
      radial(a+.122+s*.42,.019,s*.041),radial(a-.122+s*.42,.019,s*.041),0x777979,5);
  }
}

function mountedBike(m,f,t){
  const {box,rod,rounded,lathe}=f;
  const {kind,mount,accent}=t.more;
  const city=kind==='city',track=kind==='track',paint=t.color;
  const hung=mount==='wall',stand=mount==='stand';
  const dy=hung?.744:stand?.434:.091;
  const r=city?.337:.342;
  for(const s of [-1,1])wheel(m,f,.52*s,dy+r,0,!city,track?black:alloy);
  const tube=(p,q,r,c=paint,tile=15,n=7)=>rod([p[0],p[1],p[2]+dy],[q[0],q[1],q[2]+dy],r,c,tile,r,n);
  const seat=[-.218,0,.852],head=[.384,0,.873],crank=[-.045,0,.333],fork=[.427,0,.708];
  tube(crank,seat,.022);
  tube(crank,fork,track?.022:.031);
  tube(city?[-.124,0,.57]:seat,head,.019);
  tube(fork,head,.032);
  for(const s of [-1,1]){
    const rear=[-.52,s*.058,r],front=[.52,s*.052,r];
    tube(rear,[-.045,s*.043,.333],.014);
    tube(rear,[-.212,s*.013,.829],.011);
    tube(front,[.427,s*.021,.733],.017,track?alloy:paint);
    tube([-.045,s*.056,.333],[-.045+s*.066,s*.083,.333+s*.145],.013,alloy,5);
    box(-.045+s*.066,s*.113,.071,.089,.019,dy+.325+s*.145,black);
  }
  // Bottom bracket, chainring and the two taut runs of chain.
  tube([-.045,-.071,.333],[-.045,.071,.333],.034,black,5);
  tube([-.045,.057,.333],[-.045,.065,.333],.092,alloy,5,18);
  tube([-.045,.066,.333],[-.045,.067,.333],.075,black,5,18);
  for(const s of [-1,1])tube([-.52,.062,r+s*.031],[-.045,.062,.333+s*.088],.005,black,5,4);
  // Two-tone banding on the head tube and a small bottle on the seat tube.
  tube([.391,0,.846],[.4,0,.811],.0327,accent);
  tube([-.018,0,.421],[-.075,0,.592],.032,0xe8e2cc,6);
  tube([-.075,0,.592],[-.081,0,.618],.021,black);
  tube(seat,[-.25,0,.95],.016,alloy,5);
  rounded(-.263,0,.184,.139,.047,dy+.934,.049,city?grip:black,4);
  rounded(-.161,0,.116,.052,.036,dy+.944,.021,city?grip:black,4);
  // Raised city grips, straight track bars, or a curved drop with hoods.
  const y=city?1.068:.954,stem=[.463,0,y];
  tube(head,[.366,0,y],.019,alloy,5);
  tube([.366,0,y],stem,.017,alloy,5);
  for(const s of [-1,1]){
    const end=[.463,s*(track?.272:.213),y];
    tube(stem,end,.014,alloy,5);
    if(city)tube(end,[.347,s*.249,y+.039],.022,grip,4);
    else if(track)tube(end,[.463,s*.169,y],.02,black,4);
    else{
      let p=end;
      for(const [x,h] of [[.54,y],[.569,y-.043],[.539,y-.105],[.437,y-.123]]){
        const q=[x,s*.213,h];tube(p,q,.017,black,4);p=q;
      }
      tube([.534,s*.213,y-.034],[.554,s*.213,y+.047],.019,black);
    }
    if(city){
      tube([-.52,s*.061,r],[-.598,s*.061,.735],.008,black,5,4);
      tube([-.18,s*.024,.781],[-.359,s*.061,.733],.008,black,5,4);
    }
  }
  if(city){
    box(-.553,0,.387,.156,.022,dy+.723,black,5);
    box(-.613,0,.278,.248,.167,dy+.745,0x997045,1);
    for(const s of [-1,1])box(-.613,s*.125,.28,.01,.023,dy+.872,0xb89865,1);
  }
  if(hung){
    // The brackets extend to the backing wall, even on the deeper rear shelf.
    box(0,-.351,1.828,.111,.145,dy+.62,0x674e34,1);
    box(0,-.276,1.833,.031,.025,dy+.694,alloy,5);
    if(t.face[1])box(0,-.431,1.814,.057,.106,dy+.643,black);
    // Storage drawers and folded tyre boxes under the wall-mounted stock.
    box(0,-.083,1.793,.486,.073,0,black,4);
    box(0,-.083,1.813,.504,.366,.073,0x82634b,1);
    box(0,-.072,1.833,.535,.028,.439,0x45352c,1);
    for(let i=0;i<3;i++){
      const u=(i-1)*.599;
      box(u,.177,.588,.022,.342,.083,0x765239,1);
      box(u,.206,.133,.022,.017,.349,alloy,5);
    }
    for(let i=0;i<5;i++){
      const u=.18+i*.118;
      box(u,-.056,.115,.276,.197,.467,i<2?0xb7874c:black);
      box(u,.084,.109,.005,.054,.575,i<2?black:accent);
      box(u,.086,.053,.006,.022,.53,0xe1dfd8);
    }
    box(-.635,-.035,.346,.256,.076,.467,paint,4);
    box(-.635,-.035,.351,.262,.023,.543,0xe1dfd8);
    for(const x of [-.16,.312]){
      const h=dy+(city?x<0?.482:.787:.852);
      rod([x,-.336,dy+.7],[x,-.036,h],.015,black);
      rod([x,-.036,h],[x,.054,h],.015,black);
      rod([x,.054,h],[x,.054,h+.047],.012,black);
    }
  }else if(stand){
    lathe(-.238,-.187,[[0,.147],[.061,.132],[.086,.057]],black,5);
    rod([-.238,-.187,.072],[-.238,-.187,dy+.915],.035,alloy);
    rod([-.238,-.204,dy+.905],[-.238,.041,dy+.905],.046,accent);
    for(const s of [-1,1])rod([-.238,-.18,.309],[-.238+s*.51,.21,.023],.021,black);
  }else{
    rounded(0,0,1.813,.565,.081,.012,.042,0x645644,1);
    box(0,0,1.776,.54,.012,0,black,4);
    for(const s of [-1,1])box(-.52,s*.041,.413,.021,.044,.09,black,5);
  }
}

export function cycleFixture(m,t){
  if(t.shape==='bike'){
    mountedBike(m,fixtureFrame(m,t),t);
    return true;
  }
  if(t.shape==='wheelRack'){
    const f=fixtureFrame(m,t),{box,width:w,depth:d}=f;
    box(0,0,w-.065,d-.031,.75,.035,t.color,1);
    box(0,0,w,d,.037,.785,0xaa7b52,1);
    for(let x=-w/2+.123;x<w/2-.072;x+=.18){
      box(x,.042,.161,.182,.116,.822,0x443c32);
      box(x,.042,.164,.184,.032,.902,0xdbaf67);
      box(x,.132,.114,.016,.035,.846,0xe5dfc8);
    }
    box(0,-.15,w,.065,1.324,.812,0x876248,1);
    for(const s of [-1,1]){
      box(s*.401,-.079,.122,.18,.102,1.487,t.more.accent,5);
      wheel(m,f,s*.401,1.539,.019,s===1,alloy);
    }
    box(0,-.037,w,.29,.054,2.075,black,5);
    box(0,.082,w-.106,.027,.022,2.054,0xffdeaa,7);
    return true;
  }
  return false;
}
