import {stairFlight} from './stair-flight.js';
import {builder} from './metalwork.js';
import {HALF_LENGTH} from './stairwell-openings.js';

export const UP_STEPS=12,RISE=.165,UP_RUN=.32,STREET_SIGN=3.576;
export const WELL_DEPTH=2.1;
export const treadHeight=index=>index>=UP_STEPS?-WELL_DEPTH+.16:-.08-index*RISE;

export function entranceFlight(portal,fromLanding){
  const distance=fromLanding+2*HALF_LENGTH;
  const u=distance/UP_RUN+(portal.open?.5:-.5);
  if(portal.open)return stairFlight(u,UP_RUN,RISE,UP_STEPS,portal.angle);
  const lip=treadHeight(UP_STEPS)-treadHeight(0)+UP_STEPS*RISE;
  return stairFlight(u,UP_RUN,-RISE,UP_STEPS,portal.angle,lip);
}

const iron=0x285044,edge=0x45685b,shadow=0x172925,trim=0x929c97;

// Draw each flight and its inclined shelter as one instance. The roof
// rises with the passenger and leaves a sightline through the header.
export function elevatedEntrance(){
  const depth=UP_RUN,m=builder(),front=-HALF_LENGTH,run=UP_STEPS*depth,rise=UP_STEPS*RISE;
  const mid=front+run/2,end=front+run,slope=-Math.atan2(rise,run),length=Math.hypot(rise,run);
  for(let i=0;i<UP_STEPS;i++){
    const y=(i+1)*RISE,z=front+i*depth;
    m.box(0,y-.107,z+depth/2,1.457,.212,depth,0x8c8c81);
    m.box(0,y-.016,z+.038,1.46,.032,.104,shadow);
    m.box(0,y+.002,z+.009,1.467,.006,.027,0xf7d650);
    for(const off of [.032,.055,.078])m.box(0,y+.002,z+off,1.44,.004,.008,0x636b65);
  }
  m.box(0,rise-.112,(end+HALF_LENGTH)/2,1.47,.214,HALF_LENGTH-end,0x85887c);
  m.box(0,.5*rise-.169,mid,1.52,.079,length+.043,iron,0,slope);
  m.box(0,STREET_SIGN,front+.03,1.702,.514,.145,0x141a1d);
  for(const side of [-1,1]){
    const x=side*.782;
    m.box(x,.5*rise+.045,mid,.112,.383,length,iron,0,slope);
    m.box(x,.5*rise+.218,mid,.124,.059,length,edge,0,slope);
    for(const z of [front+.106,.174,end+.216]){
      m.box(x,.29,z,.222,.641,.238,shadow);
      m.box(x,.654,z,.179,.109,.196,edge);
      const h=3.88+(z-front)*rise/run;
      m.box(x,h/2,z,.11,h,.129,iron);
      for(const y of [.73,h-.106])m.box(x,y,z,.138,.156,.15,edge);
      m.box(x,h-.277,z+.184,.08,.584,.071,edge,0,-.871);
    }
    m.rod([x,1.076,front],[x,rise+1.076,end],.034,trim,1,.034,8,true);
    m.rod([x,rise+1.076,end],[x,rise+1.076,HALF_LENGTH],.034,trim);
    m.rod([x*.904,.854,front],[x*.904,rise+.854,end],.026,trim,1,.026,8,true);
    for(let i=0;i<=24;i++){
      const z=front+depth*i/2,y=rise*i/24;
      m.box(x,y+.648,z,.033,.842,.034,i%6?iron:edge);
      if(i%6===0)m.box(x*.952,y+.855,z,.089,.026,.027,trim);
    }
    m.box(x,rise+.564,end+.221,.045,.969,.045,iron);
    m.box(x,1.003,end+.228,.092,2.088,.385,iron);
    m.box(x,3.754+rise/2,mid,.17,.255,length+.19,iron,0,slope);
    m.box(x,3.889+rise/2,mid,.218,.066,length+.24,edge,0,slope);
    m.box(x,3.609+rise/2,mid,.189,.039,length+.192,shadow,0,slope);
    m.rod([x*.52,3.721,front+.224],[x*.52,3.721+rise-.216,end-.181],.033,0xfff3cd);
  }
  m.box(0,3.826+rise/2,mid,1.643,.094,length+.15,0x4f615d,0,slope);
  for(let i=-5;i<=5;i++)m.box(i*.124,3.788+rise/2,mid,.11,.044,length+.084,0x98785c,0,slope);
  for(const t of [0,.5,1])m.box(0,3.734+t*rise,front+t*run,1.681,.105,.147,edge);
  return m.geometry();
}

// Centre the following view near the belt to fit the trailing toe below
// the player and still clear the sign at the foot of the flight.
export const RAISED_EYE=1.017;
export function raisedFollowDip(back){
  return .213*Math.min(1,Math.max(0,(2.88-back)/.75));
}
export function raisedFollowDistance(progress,pitch){
  const climb=RISE/UP_RUN;
  const cap=(STREET_SIGN-.27-RAISED_EYE-.329)/Math.max(.36,climb+Math.sin(pitch));
  return Math.min(3.86,Math.max(1.08,cap)+Math.max(0,1-progress*.88)*.94);
}
