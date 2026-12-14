import {cuts,stations} from './catch-profiles.js';

export const counterSheet=23;

// A fish rests on its side. Loft one cross-section per station from nose
// to tail. Keep the dorsal and pelvic fins thin even where they suddenly
// widen the outline. The lower edge sits just inside the ice.
function loft(outline,print){
  const position=[],uv=[],index=[];
  function point(x,y,height){
    position.push((x-159)/294,(y-155)/294,height);
    // roomModel reserves an inset around the edge of a print.
    uv.push((x-5.12)/309.76,1-(y-5.12)/309.76);
    return position.length/3-1;
  }
  const strip=(a,b)=>index.push(a,b,b+1,a,b+1,a+1);
  for(const [i,x] of stations.entries()){
    const t=(x-12)/276,lo=outline[2*i],hi=outline[2*i+1];
    const ray=Math.sin(t*Math.PI)**.65;
    const thickness=(print===3?.093:.123)*ray*(1.11-.611*t)+.005;
    // The eye sits high on the cheek. Turn that portion toward the
    // overhead light instead of wrapping it behind the gill ridge.
    const face=Math.max(0,1-Math.abs(x-38)/40);
    const mid=155+(print===1?4:-2)+3*Math.cos(t*5);
    const spine=Math.min(hi-.5,Math.max(lo+.5,mid+face*(149.5-mid)));
    const spread=ray*(print===3?31:39)+5;
    for(let k=-3;k<=3;k++){
      const y=k===-3?lo:k===3?hi:spine+Math.sign(k)*Math.min(k<0?spine-lo:hi-spine,spread)*[0,.54,.89][Math.abs(k)];
      const z=[1,.842,.447,-.036][Math.abs(k)]*thickness;
      const at=point(x,y,z);
      if(i && k<3)strip(at-7,at);
    }
  }
  // Each lobe ends separately. Connecting across the notch would sample
  // black pixels from the gap between the tips.
  const base=position.length/3-7,end=outline.length-4;
  for(let k=0;k<2;k++){
    const a=base+3*k;
    const tip=point(306,outline[end+2*k],.001);
    point(306,outline[end+2*k+1],.003);
    index.push(a,tip,a+1,a+1,tip,tip+1,a+1,tip+1,a+2,a+2,tip+1,a+3);
  }
  return {position,uv,index,print};
}

const catchModels=cuts.map(loft);

export function freshFish(m,frame,kind,u,v,y,length,angle){
  const model=catchModels[kind];
  const dx=Math.cos(angle)*length,dz=Math.sin(angle)*length;
  const at=(x,b,h)=>frame.point(u+dx*x-dz*b,v+dz*x+dx*b,y+length*h);
  m.indexed(model,model.index,at,()=>[0xffffff,38]);
}
