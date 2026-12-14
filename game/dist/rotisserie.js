import {fixtureFrame} from './room-model.js';

const chrome=0xb8bdb8,steel=0x939993,black=0x24221e;
const tau=Math.PI*2;

export function base(m,t){
  const f=fixtureFrame(m,t),{box,rounded,width:w,depth:d}=f;
  box(0,0,w,d,.05,t.h-.05,chrome,5);
  box(0,0,w-.037,d-.035,.046,.204,steel,5);
  for(const i of [-1,1]){
    for(const j of [-1,1])f.lathe(i*(w/2-.054),j*(d/2-.054),[[0,.025],[.058,.023],[.062,.029],[t.h-.043,.028]],steel,5,7);
    const u=i*w*.205;
    rounded(u,0,.278,.37,.247,.25,.021,0xebddbf,3);
    rounded(u,0,.282,.377,.027,.482,.024,i===1?0x7a2e16:0x304835,6);
    box(u,.186,.131,.009,.061,.337,0xfffbf4,3);
  }
}

// The axis is vertical in world space even on skewed parcels. Only the
// food and the end caps rotate, using the room's partial buffer update.
export function roast(m,t,r,turns){
  const frame=fixtureFrame(m,t),{width:w,depth:d,box,rod,lathe}=frame;
  const y=t.y,h=t.h,x=w*.5-.052,z=-d*.5+.034;
  box(0,0,w-.03,d-.024,.08,y,steel,5);
  box(0,0,w,d,.014,y+.08,chrome,5);
  box(0,0,w-.032,d-.042,.006,y+.094,0x574532,5);
  for(const s of [-1,1]){
    box(s*(x+.033),z+.008,.037,.094,h-.1,y+.082,steel,5);
    box(0,s*(d/2-.018),w-.007,.017,.022,y+.093,chrome,5);
    box(s*(x+.04),0,.013,d-.018,.022,y+.093,chrome,5);
  }
  // Three independent glowing grids behind the stack.
  box(0,z,w-.025,.06,h-.111,y+.103,steel,5);
  const tile=(h-.321)/3;
  for(let j=0;j<3;j++){
    const b=y+.139+j*tile;
    box(0,z+.032,w-.093,.018,tile-.015,b,black,5);
    for(let k=0;k<9;k++){
      const hot=0xff7e2e;
      box(0,z+.043,w-.109,.006,tile*.073,b+.012+k*(tile-.032)/9,k%2===0?hot:0xec3713,7);
    }
    for(let k=-2;k<=2;k++)box(k*(w-.122)/5,z+.048,.006,.007,tile-.021,b+.004,black,5);
  }
  box(0,z+.077,w-.02,.203,.124,y+h-.15,chrome,5);
  box(0,z+.181,w-.033,.016,.088,y+h-.135,black,4);
  for(let k=-1;k<=1;k++){
    const u=k*.118;
    rod([u,z+.181,y+h-.092],[u,z+.217,y+h-.092],.031,steel,5);
    box(u,z+.218,.005,.004,.021,y+h-.092,black,4);
    box(u+.049,z+.191,.014,.006,.015,y+h-.105,0xff8239,7);
  }
  const v=.037,top=y+h-.111;
  box(0,v-.059,.055,.196,.048,top,steel,5);
  lathe(0,v,[[y+.106,.012],[top,.012]],chrome,5,8);
  lathe(0,v,[[top-.032,.043],[top+.03,.053]],black,5,10);
  // A slightly uneven stack of overlapping slices with a more exposed
  // toasted edge on one side. Keep each ring in a true horizontal circle.
  const [a,b]=frame.point(0,v,y),start=m.mark();
  const local=(u,d,h)=>[a+u-d*(r.skew||0),b+d,h];
  const low=y+.208,levels=22,step=(top-low-.133)/levels;
  const seed=r.finish.seed%61;
  const lamb=r.finish.quick==='doner'||r.finish.quick==='aegean';
  const cooked=lamb?[0x6c381f,0x783518,0x934c2b]:[0x9c4d1c,0xc37431,0xb56329];
  const strata=(i,height,bulge)=>{
    const radius=(.081+.068*i/levels)*bulge;
    return Array.from({length:14},(_,j)=>{
      const t=tau*j/14+.031*Math.sin(4.315*i);
      const r=radius*(1+.08*Math.sin(3.21*j+i*3.1)+.048*Math.cos(4.2*t+seed)-
        .173*Math.max(0,Math.cos(t-1.8)));
      return local(r*Math.cos(t),r*Math.sin(t),height+.005*Math.sin(3*t+i*.75));
    });
  };
  for(let i=0;i<levels;i++){
    const at=low+i*step;
    const rim=strata(i,at+step*.256,1.064);
    m.skin([strata(i,at-.005,.943),rim],i%3?0x6b2d11:0x4a210e,10,false);
    m.skin([rim,strata(i,at+step*1.05,.981)],cooked[(i+seed)%3],10);
  }
  for(const [at,radius] of [[low-.013,.094],[top-.127,.133]]){
    const ring=dy=>Array.from({length:16},(_,i)=>local(radius*Math.cos(tau*i/16),radius*Math.sin(tau*i/16),at+dy));
    m.skin([ring(-.007),ring(.007)],steel,5);
  }
  turns.push({start,end:m.mark(),pivot:[a,b],period:9.3+seed%7*.716});
}
