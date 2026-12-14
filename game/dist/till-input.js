import {screenFrame,operator,keys,accept} from './checkout-panel.js';

const digits=new Map(keys.map(key=>[key.label,key]));
const clamp=t=>Math.max(0,Math.min(1,t));
const ease=t=>{const u=clamp(t);return u*u*(3-2*u);};
const release=.743;

function toKeys(price){
  const text=price.toFixed(2).replace(/\.00$/,'').replace('.','·');
  return Array.from(text,c=>digits.get(c));
}

// Only a presentation of an order. The existing sale remains the sole
// authority for the balance, receipt, products and opening the drawer.
export function tillEntry(room,floor,clerk,price,seconds=0){
  if(!room.register || !Number.isFinite(floor) || !Number.isFinite(clerk.heading) || !Number.isFinite(price)||price<=0||price>=1000000)return null;
  const panel=screenFrame(room,room.register,floor);
  const confirm=seconds===0,buttons=confirm?[accept]:toKeys(price);
  const points=buttons.map(panel.centre);
  const [x,y,z]=points[0];
  const dx=x-clerk.x,dz=z-clerk.z,s=Math.sin(clerk.heading),c=Math.cos(clerk.heading);
  const lateral=dx*c-dz*s,forward=dx*s+dz*c;
  // Operators who have left the till or are facing a different work
  // surface will still take the order. Never stretch an arm across a shop.
  const height=clerk.look?.height||1.76;
  const reach=Math.min(1.012,.959+.532*(height-1.76));
  if(forward<.38 || forward<Math.abs(lateral)*.716 || y-floor<.999 || y-floor>1.497 ||
    points.some(([a,,b])=>Math.hypot(a-clerk.x,b-clerk.z)>reach))return null;
  const lo=panel.point(operator,0,0),hi=panel.point(operator,0,1);
  const run=operator.v1-operator.v0,rise=operator.h1-operator.h0;
  const norm=Math.hypot(run,rise);
  const normal=[(hi[0]-lo[0])*rise/(run*norm),-run/norm,(hi[2]-lo[2])*rise/(run*norm)];
  const left=lateral>.047;
  const variation=(room.finish?.seed||0)%7;
  const first=confirm?.788:.861+.033*variation;
  const gap=confirm?0:Math.min(.292+.008*variation,(seconds-first-.754)/Math.max(1,points.length-1));
  if(!confirm && points.length>1 && gap<.16)return null;
  const last=first+gap*(points.length-1);
  return {points,normal,buttons,first,gap,last,left,confirm,price,age:0,x:clerk.x,z:clerk.z,heading:clerk.heading};
}

// The finger leaves the glass before travelling sideways. The key
// illumination and subtotal change on the downstroke of each tap.
export function tillBeat(entry,age){
  const {points,first,gap,last}=entry,n=points.length-1;
  const t=gap>0?Math.min(n,Math.max(0,(age-first)/gap)):0;
  const i=Math.floor(t),delta=age-first-gap*Math.round(t);
  const amount=ease((age-first+.698)/.634)*(1-ease((age-last-.106)/(release-.106)));
  const look=ease((age-first+.783)/.447)*(1-ease((age-last-.122)/.522));
  const flight=gap>0?Math.min(.128,gap*.49-.028):.128;
  const lift=ease((Math.abs(delta)-.028)/flight);
  const active=delta>=-.028 && delta<=.069;
  return {i,next:Math.min(n,i+1),slide:ease((t-i-.14)/.72),amount,look,lift,
    key:active?entry.buttons[Math.round(t)]:null,
    count:age<first-.028?0:gap>0?Math.min(n+1,1+Math.floor((age-first+.028)/gap)):1};
}

function available(c){
  return !c.carry && !c.sitting && !c.gone && !c.escape && !c.reaction && !c.florist &&
    !c.pressing && !c.wheel && !c.dj && !c.chore && !c.preparation && !c.serviceOwner &&
    !c.returning && !(c.stride>.05) && (!c.clip || c.clip==='idle');
}

// A walk-in has time to see their price entered while they wait. A sale
// that already has a receipt only gets a single acknowledgement. The tap
// runs on the shop clock and doesn't depend on rendering a particular frame.
export function stepTillInput(view,receipt,time){
  const c=view.clerk;
  c.keying=null;
  const visit=view.visitor?.visit;
  const order=visit?.wait>0 && !visit.interrupted && view.route?.staff===c.spot?visit:null;
  if(view.closed || view.handoff || !available(c)){
    view.tillInput=null;
    view.lastSlip=receipt;
    view.keyedOrder=order;
    return null;
  }
  let e=view.tillInput;
  const paid=receipt && receipt!==view.lastSlip && time-receipt.at<.5;
  view.lastSlip=receipt;
  if(paid){
    const done=e && !e.confirm && !order && e.price===receipt.amount;
    e=done?null:tillEntry(view.plan,view.floor,c,receipt.amount);
    if(e)e.start=time;
  }else if(e && !e.confirm && view.keyedOrder!==order)e=null;
  else if(e?.confirm && (!receipt || time-e.start>e.last+release))e=null;
  if(!e && order && order!==view.keyedOrder && order.wait>=2.52){
    e=tillEntry(view.plan,view.floor,c,order.item?.price,order.wait);
    if(e)e.start=order.wait;
  }
  view.keyedOrder=order;
  view.tillInput=e;
  if(!e)return null;
  if(Math.hypot(c.x-e.x,c.z-e.z)>.045 || Math.cos(c.heading-e.heading)<.99){
    view.tillInput=null;
    return null;
  }
  e.age=e.confirm?time-e.start:e.start-order.wait;
  if(e.age<=e.last+release)c.keying=e;
  const {count,key}=tillBeat(e,e.age);
  if(e.confirm)return key?{key}:null;
  if(count!==e.count){
    e.count=count;
    e.text=e.buttons.slice(0,count).map(k=>k.label).join('').replace('·','.')||'0.00';
  }
  return {key,text:e.text};
}
