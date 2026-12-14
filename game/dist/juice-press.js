import {fixtureFrame} from './room-model.js';

const steel=0xb6bfbb,white=0xf5eed7,black=0x242b2b,dark=0x374143;

export function juicePress(m,t,r,glass){
  const f=fixtureFrame(m,t),pane=fixtureFrame(glass,t);
  const {box,lathe,rod,rounded}=f;
  const {u,v,lip}=t.more.chute,y=t.y,a=-.22*f.width,b=-.056;
  // Blender motor, glass jug with graduated marks and locking lid.
  rounded(a,b,.194,.218,.028,y,.016,black,4);
  rounded(a,b,.181,.2,.113,y+.021,.026,r.finish.feature,6);
  lathe(a,b,[[y+.129,.078],[y+.156,.079],[y+.163,.052]],black,4);
  lathe(a,b,[[y+.162,.046],[y+.276,.067],[y+.307,.068]],0xe79729,10,10);
  pane.lathe(a,b,[[y+.157,.052],[y+.31,.076],[y+.389,.079]],0xc8dbd0,6,12,false);
  lathe(a,b,[[y+.385,.084],[y+.416,.079],[y+.418,.044],[y+.424,.037]],black,4);
  for(let i=0;i<7;i++)box(a,b+.059+.0034*i,.026+i%2*.009,.004,.003,y+.205+.024*i,white,6);
  for(const h of [.199,.362])rod([a-.059,b,y+h],[a-.11,b,y+h],.011,dark,4);
  rod([a-.11,b,y+.199],[a-.11,b,y+.362],.013,dark,4);
  for(let i=-1;i<=1;i++){
    const x=a+i*.043;
    rod([x,b+.096,y+.071],[x,b+.108,y+.071],.014,steel,5);
    rod([x,b+.108,y+.071],[x,b+.111,y+.071],.009,i?black:0x75ed4b,i?4:7);
  }
  // Pulper, waste bin, and a rolled steel throat with a real opening.
  rounded(u,-.05,.212,.207,.213,y,.036,dark,4);
  rounded(u,-.061,.206,.197,.188,y+.022,.036,steel,5);
  lathe(u,v,[[y+.156,.055],[y+.184,.088],[y+.217,.094],[y+.267,.095]],black,4);
  lathe(u,v,[[y+.223,.095],[y+.267,.096],[y+.292,.081],[y+.308,.052]],steel,5);
  lathe(u,v,[[y+.291,.038],[y+lip-.022,.039],[y+lip-.017,.046],
    [y+lip,.046],[y+lip,.037],[y+.292,.037]],dark,4,16,false);
  lathe(u,v,[[y+.282,.035],[y+.295,.036]],0x526517,10);
  rod([u-.071,v,y+.227],[u-.115,v,y+.198],.013,steel,5);
  lathe(u-.115,v,[[y,.028],[y+.011,.032],[y+.133,.04],[y+.137,.042]],white,3);
  lathe(u-.115,v,[[y+.034,.035],[y+.089,.04]],r.finish.feature,3);
}
