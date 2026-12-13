// Steam trays share the same counter plan, staff side and glazing as
// service. Fill the pans geometrically so the food has a silhouette.
import {fixtureFrame} from './room-model.js';
const steel=0xabb3b6,dark=0x353c3c,tray=0x858e8c,alloy=0xe1e1cd;
// Offset and amplitude of the broad forms in the texture. Coordinates
// run across and down each tile. Fine grain is supplied by the material.
const recipes={
  rice:     [0, .012], beans: [1,.004],
  pollo:    [2, .013, [.281,.338,.263,.054],[.801,.471,.261,.046],[.337,.83,.314,.041]],
  verde:    [3, .024], peas: [4,.016],
  jerk:     [5, .024, [.16,.105,.19,.053],[.584,.288,.254,.049],[.216,.678,.217,.046],[.836,.857,.247,.042]],
  pork:     [6, .026, [.174,.226,.29,.027],[.741,.816,.244,.039]],
  corn:     [7, .018],
  beef:     [8, .014, [.31,.148,.261,.033],[.765,.257,.193,.035],[.233,.719,.225,.039],[.66,.81,.21,.033]],
  plantain: [9, .011, [.183,.266,.221,.019],[.621,.347,.31,.021],[.268,.822,.224,.019],[.893,.758,.247,.021]],
  plain:    [10,.016], palak: [11,.01], paneer:[12,.014],
  chana:    [13,.013], salad:[14,.018], mac:[15,.019]
};
const menus={
  latin:['rice','pork','beans','plantain','verde','pollo','beef','corn'],
  caribbean:['jerk','peas','plantain','beef','rice','verde','pollo','beans','mac'],
  mexican:['pork','corn','verde','pollo','beef','rice','beans'],
  indian:['palak','plain','chana','paneer','rice','salad'],
  african:['rice','beef','plantain','pollo','verde','plain','beans'],
  kosher:['beef','rice','pollo','salad','verde','chana','plain'],
  mediterranean:['salad','rice','pollo','chana','plain','beef']
};
const dishNames={rice:'Yellow rice',beans:'Red beans',pollo:'Roast chicken',verde:'Vegetables',peas:'Rice & peas',
  jerk:'Jerk chicken',pork:'Roast pork',corn:'Sweet corn',beef:'Beef stew',plantain:'Plantains',plain:'Steamed rice',
  palak:'Palak paneer',paneer:'Paneer tikka',chana:'Chana',salad:'Tabbouleh',mac:'Mac & cheese'};
const comida={rice:'Arroz amarillo',pollo:'Pollo asado',verde:'Vegetales',pork:'Pernil',beans:'Habichuelas',
  beef:'Carne guisada',plantain:'Maduros',corn:'Maíz'};

export function steamTrays(room,t){
  const {width:w,depth:d,point}=fixtureFrame(null,t);
  const top=t.y+(t.more?.countertop?.043:.88);
  const n=Math.max(2,Math.floor(w/.424)),pitch=(w-.074)/n;
  const kind=room.place.kind,menu=menus[kind]||menus.latin;
  const local=kind==='latin'||kind==='mexican';
  return Array.from({length:n},(_,i)=>{
    const u=(i+.5-n/2)*pitch;
    const dishes=[0,1].map(j=>menu[(i+j*3+(room.finish.seed>>>6))%menu.length]);
    const name=local?comida[dishes[1]]||dishNames[dishes[1]]:dishNames[dishes[1]];
    return {u,top,pitch,dishes,name,card:point(u,d*.43+.031,top+.054)};
  });
}
function ladle(f,u,v,h){
  const tilt=Math.sin(u*14)*.056;
  f.lathe(u,v,[[h,.023],[h+.012,.045],[h+.026,.045],[h+.025,.041],[h+.014,.037]],steel,5,10);
  f.rod([u,v,h+.016],[u+tilt,v-.146,h+.144],.006,alloy);
  f.rod([u+tilt*.775,v-.114,h+.116],[u+tilt*1.19,v-.174,h+.169],.012,dark,4);
}
function fill(m,f,u,v,top,w,d,label,seed){
  const [print,bump,...forms]=recipes[label];
  // A pressed lip above the food, with an inset well below it. Pull
  // the centre down on trays where a serving has been scooped out.
  f.rounded(u,v,w,d,.052,top,.022,tray,5);
  f.rounded(u,v,w-.007,d-.008,.01,top+.044,.024,alloy,5);
  f.rounded(u,v,w-.019,d-.022,.008,top+.048,.017,dark,5);
  const position=[],uv=[],index=[];
  const cols=Math.min(23,Math.ceil(w/.024)),rows=10;
  const turn=seed%2,flip=seed%5<3,scooped=seed%4!==1;
  for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
    const s=k/cols,t=j/rows;
    const x=turn?s:1-s,z=flip?t:1-t;
    const mound=Math.min(1,9*Math.min(s,t,1-s,1-t));
    const noise=Math.sin(42.3*s+seed+32.2*t)*Math.cos(66.1*t-34.6*s);
    let height=.008+bump*(.71+.54*noise+.21*Math.sin(36*x+31*z+seed));
    for(const [a,b,rise,peak] of forms){
      const dx=(x-a)/rise,dz=(z-b)/rise;
      height+=peak*Math.max(0,1-dx*dx-dz*dz);
    }
    if(scooped){
      const dx=(s-.735)*4,dz=(t-.476)*2.3;
      height*=1-.947*Math.max(0,1-dx*dx-dz*dz);
    }
    const ix=(s-.5)*(w-.023)*(1-.064*(1-mound)*(t===0 || t===1));
    const iz=(t-.5)*(d-.025);
    position.push(u+ix,v+iz,top+.057+height*mound);
    uv.push(x,1-z);
    if(k && j){
      const i=j*(cols+1)+k;
      index.push(i-cols-2,i-cols-1,i,i-cols-2,i,i-1);
    }
  }
  m.indexed({position,uv,print},index,f.point,()=>[0xfceacd,8]);
}

export function serveHot(m,t,room,dishes){
  const f=fixtureFrame(m,t),{width:w,depth:d,box,rod}=f;
  const {feature,accent,seed}=room.finish;
  const pans=steamTrays(room,t),n=pans.length;
  const {pitch,top}=pans[0],high=t.y+t.h,front=d*.43;
  if(!t.more.countertop){
    box(0,0,w-.074,d-.1,.151,.012,dark,5);
    box(0,0,w-.01,d-.01,top-.147,.132,steel,5);
    for(let i=0;i<n;i++){
      const x=(i+.5-.5*n)*pitch;
      box(x,d/2,pitch-.006,.025,.591,.156,feature,6);
      for(let j=0;j<3;j++)box(x,d/2+.013,pitch-.006,.003,.004,.269+j*.179,dark,4);
      box(x,d/2+.012,pitch-.07,.032,.04,.796,dark,4);
      for(const k of [-1,1])rod([x+k*.048,d/2+.031,.814],[x+k*.048,d/2+.049,.814],.016,k<0?0xf9b74c:tray,5);
    }
    for(const y of [.147,.746])box(0,d/2+.014,w-.03,.025,.023,y,accent,5);
  }
  box(0,0,w,d,.036,top-.036,alloy,5);
  for(let i=0;i<n;i++){
    const {u,dishes:row}=pans[i];
    for(let j=0;j<2;j++){
      const dish=row[j];
      fill(dishes,f,u,(j-.5)*.42*d,top,pitch-.013,d*.398,dish,seed%107+i*2+j);
    }
    if(i%2===0)ladle(f,u-.051,-d*.233,top+.079);
    box(u,front+.019,.176,.018,.074,top+.054,dark,5);
    box(u,front+.019,.019,.019,.056,top,steel,5);
  }
  const posts=Math.ceil(w/1.363);
  for(let i=0;i<=posts;i++){
    const x=(w-.033)*(i/posts-.5);
    box(x,front,.021,.028,high-top,top,tray,5);
    box(x,.156*d,.024,d*.586,.029,high-.033,steel,5);
    rod([x,front,high-.172],[x,d*.154,high-.033],.007,steel);
  }
  box(0,front,w,.029,.028,high-.029,tray,5);
  box(0,d*.259,w-.019,.061,.022,high-.023,dark,5);
  box(0,d*.25,w-.037,.042,.007,high-.031,0xffe0a1,7);
  box(0,-d*.12,w,.019,.022,high-.023,steel,5);
}
