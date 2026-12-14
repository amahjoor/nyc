import {fixtureFrame} from './room-model.js';
import {provisions} from './counter-food.js';

const steel=0x969f9e,aluminium=0xc1cece,iron=0x202528,ice=0xe5eef1;
const ends=[-1,1];
const goods={
  steaks:['Rib eye','Strip steak','Sirloin'],
  sausages:['House links','Fresh sausage','Sweet sausage'],
  poultry:['Chicken breast','Chicken cutlets','Chicken tenders'],
  sliced:['Salumi','Sliced to order','Cured meats'],
  fillets:['Salmon','Salmon fillets','Center cut'],
  shellfish:['Oysters','Shrimp'],
  whole:['Whole fish','Catch of the day','Market fish'],
  catch:['On the bone','Catch of the day','Whole fish']
};

// Each counter leads with the house speciality. Rotate the pans through
// adjoining cases so even two narrow sections carry the full range.
const lineups={
  village:['steaks','sausages','poultry','sliced'],
  prime:['steaks','poultry','sliced','sausages'],
  salumeria:['sliced','sausages','steaks','poultry'],
  farm:['sausages','steaks','poultry','sliced'],
  shore:['whole','fillets','catch','shellfish'],
  dock:['catch','shellfish','whole','fillets'],
  ice:['shellfish','whole','fillets','catch'],
  fry:['fillets','catch','shellfish','whole']
};
export function caseStock(house,index,bins,i){
  const stock=lineups[house.provision];
  const step=bins===3?3:2;
  const dir=house.seed&256?-1:1;
  return stock[(step*index+dir*i)&3];
}

export function iceTray(m,f,stock,x,w,v,d,y,n){
  const cold=['whole','catch','fillets','shellfish'].includes(stock);
  const porcelain=cold?aluminium:0xfff6dc;
  f.box(x,v,w,d,.026,y-.026,iron,5);
  f.box(x,v,w-.012,d-.011,.018,y-.012,porcelain,cold?5:6);
  for(const side of ends){
    f.box(x,v+side*(d*.5-.009),w,.016,.051,y-.024,steel,5);
    f.box(x+side*(w*.5-.009),v,.016,d,.049,y-.024,aluminium,5);
  }
  provisions(m,f,stock,x,v,w-.039,d-.04,y+.0065,n);
}

function cabinet(f,h,house){
  const {box,width:w,depth:d}=f,front=d/2;
  box(0,0,w-.072,d-.062,.132,0,iron,5);
  box(0,0,w-.002,d-.019,h-.139,.127,house.feature,6);
  for(const up of [.135,h-.044])box(0,front-.008,w,.018,.019,up,steel,5);
  box(0,front,.899*w,.014,h*.426,.202,0x3d4342,5);
  for(let i=0;i<7;i++)box(0,front+.004,w*.895,.027,.011,.217+i*.053*h,steel,5);
  box(0,0,w,d,.054,h-.028,aluminium,5);
}

export function checkoutCounter(f,t,house){
  const {width:w,depth:d}=f;
  cabinet(f,t.h-.047,house);
  f.box(0,d/2+.027,w,.023,.529,.19,house.wood,1);
  for(let j=-3;j<=3;j++)f.box(w*j*.132,d/2+.041,.017,.017,.537,.187,house.feature,5);
  f.box(0,0,w,d,.047,t.h-.047,house.vintage?0xdcbb8d:steel,house.vintage?1:5);
}

function guard(f,glass,h,house){
  const {point,box,width:w,depth:d}=f;
  // Thin wraparound counter glass. A clear sloping shelf is essential
  // when looking down on the stock from the player camera.
  const a=w/2-.011;
  const profile=[[d/2-.016,h],[d/2-.048,1.061],[d/2-.174,1.226],[-d/2+.015,1.226]];
  for(let j=1;j<profile.length;j++){
    const lo=profile[j-1],hi=profile[j];
    glass.quad(point(-a,...lo),point(a,...lo),point(a,...hi),point(-a,...hi),ice,13);
    for(const s of ends)f.rod([s*a,...lo],[s*a,...hi],.012,steel,5);
  }
  for(const s of ends){
    const q=(v,y)=>point(s*a,v,y);
    glass.quad(q(-.407,h),q(...profile[0]),q(...profile[1]),q(-.407,1.061),ice,13);
    glass.quad(q(-.407,1.061),q(...profile[1]),q(...profile[2]),q(...profile[3]),ice,13);
    f.box(s*a,-.407,.022,.022,1.232-h,h,steel,5);
  }
  for(const v of [.253,-.407])box(0,v,w,.028,.031,1.215,steel,5);
  box(0,.253,w-.03,.015,.011,1.202,house.sea?0xd9f7ff:0xffecd7,7);
  box(0,-.126,w-.03,.065,.017,1.205,iron,5);
  box(0,-.126,w-.03,.042,.011,1.193,house.sea?0xd9f7ff:0xffe2bb,7);
}

// Adjacent modules share the counter but hold independently sized pans.
export function refrigeratedCase(m,glass,t,house,tickets){
  const f=fixtureFrame(m,t),{box,point,width:w,depth:d}=f;
  const {index}=t.more,h=.696;
  cabinet(f,h,house);
  guard(f,glass,h,house);
  box(0,0,w-.045,d-.073,.032,h+.022,0x656e6d,5);
  box(0,-.373,w-.031,.081,.171,h+.024,aluminium,5);
  for(let i=0;i<4;i++)box(0,-.33,w-.081,.011,.008,h+.127+i*.013,iron);
  const bins=Math.max(2,Math.floor((w-.063)/.46)),pitch=(w-.062)/bins;
  for(let i=0;i<bins;i++){
    const x=(i+.5-bins*.5)*pitch,n=t.more.seed+i;
    const kind=caseStock(house,index,bins,i);
    iceTray(m,f,kind,x,pitch-.007,.012,.666,h+.078,n);
    const choices=goods[kind],title=choices[n%choices.length];
    const z=.336,y=h+.092;
    box(x,z-.011,.009,.012,.066,y-.036,iron,5);
    box(x,z,.219,.01,.078,y+.015,0xe2dac5);
    tickets.push({title,point,x,v:z+.006,y:y+.016});
  }
  box(0,d/2,w,.014,.043,h+.034,house.second,6);
}
