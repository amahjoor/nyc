import {loft,TAU} from './food-kit.js';
import {iceCrystal} from './food-relief.js';
import {strawAxis} from './drink-profile.js';

// A straw cuts through the layer of ice on a slant. Use the entire
// projected segment through that layer instead of just its waterline.
function clearance(axis,bottom,top){
  if(!axis)return ()=>Infinity;
  const [[x,y,z],[a,b,c]]=axis;
  const at=h=>Math.max(0,Math.min(1,(h-y)/(b-y)));
  const start=at(bottom),end=at(top);
  const sx=x+(a-x)*start,sz=z+(c-z)*start;
  const dx=(a-x)*(end-start),dz=(c-z)*(end-start);
  const length=dx*dx+dz*dz;
  return (u,v)=>{
    const t=length===0?0:Math.max(0,Math.min(1,((u-sx)*dx+(v-sz)*dz)/length));
    return Math.hypot(u-sx-dx*t,v-sz-dz*t)-.34;
  };
}

function chip(k,r,depth){
  // Unequal corners, worn shoulders and a shallow depression at the top.
  const edge=Array.from({length:12},(_,i)=>{
    const a=TAU*i/12+.263;
    const corner=1-.177*Math.cos(2*a)**2;
    const w=r*corner*k.rand(.92,1);
    return [w*Math.cos(a),w*Math.sin(a),.111*Math.sin(a+.3)+k.rand(-.044,.044)];
  });
  const rise=k.rand(.249,.416);
  const ring=(s,h,lean=0)=>edge.map(([x,z,tilt])=>[x*s,h+lean*tilt,z*s]);
  return loft([ring(0,-depth),ring(.8,-depth),ring(.963,-depth*.78),
    ring(1,rise-.192,1),ring(.944,rise-.027,1),ring(.823,rise,.97),
    ring(.48,rise-.033,.6),ring(.27,rise-.05,.35),ring(0,rise-.108)]);
}

// One bounded search per drink model. Coordinates here are centimetres.
// Keep the same random sequence in the hand, on a table and after a sip.
export function ice(k,v,y,count=4,axis=strawAxis(v)){
  // Let the submerged part ride up the taper of a nearly empty coupe.
  // The last few millilitres uncover the bottom of each cube. Leave
  // those cubes on the glass floor until the server takes the glass away.
  const remains=v.chilled && !k.level;
  let depth=Math.max(v.chilled?.74:0,Math.min(1.14,(y-v.floor)*.78));
  if(v.chilled)y=Math.max(y,v.floor+depth);
  const room=Math.min(2.44,v.width(y)*.82);
  for(let j=0;j<5 && v.width(y-depth)<room;j++)depth*=.73;
  const span=Math.min(v.width(y-depth),v.width(y))-.084;
  const free=clearance(axis,y-depth,y+.62);
  const taken=[];
  for(let i=0;i<count;i++){
    let x,z,r=-Infinity;
    const size=k.rand(.95,1.46)*(remains?.81:1);
    for(let j=0;j<8;j++){
      const angle=TAU*(i+k.rand(.32,.68))/count,d=span*k.rand(.437,.698);
      const u=Math.cos(angle)*d,w=Math.sin(angle)*d;
      let available=Math.min(span-d,free(u,w));
      for(const p of taken)available=Math.min(available,Math.hypot(u-p.x,w-p.z)-p.r-.046);
      if(available>r){x=u;z=w;r=available;}
    }
    r=Math.min(size,r);
    if(r<.41)continue;
    taken.push({x,z,r});
    k.add(chip(k,r,depth),{at:[x,y,z],rot:[0,k.rand(TAU),0],whole:true,cast:false,
      remains,opacity:.49,color:0xc9e3eb,relief:iceCrystal,gloss:.96});
  }
}

// A cut paper straw. Fold a narrow lip back down into the tube so a
// close view into the end shows a shadowed bore, even in a pale drink.
export function drinkingStraw(k,v,{color=0xf1ece4,r=.28,lean=.22,stripe=null}={}){
  const [[x,y],[u,h]]=strawAxis(v,lean);
  const length=Math.hypot(u-x,h-y),s=(u-x)/length,c=(h-y)/length;
  const ring=(t,width)=>Array.from({length:10},(_,i)=>{
    const a=TAU*i/10,q=width*Math.cos(a);
    return [x+s*t+c*q,y+c*t-s*q,width*Math.sin(a)];
  });
  const inner=r*.819;
  const shape=loft([ring(0,r),ring(length-.029,r),ring(length,r*.96),
    ring(length,inner),ring(length-.05,inner),ring(length-.63,inner),ring(0,inner)]);
  k.ware(shape,{color,gloss:.39,paint:(ink,P,N,p)=>{
    const radial=Math.hypot((p.x-x)*c-(p.y-y)*s,p.z);
    if(stripe && Math.abs(p.z)>r*.86)ink.set(stripe);
    if(radial<r*.88){
      const gap=length-((p.x-x)*s+(p.y-y)*c);
      ink.multiplyScalar(.092+.73*Math.exp(-gap*7));
    }
  }});
}
