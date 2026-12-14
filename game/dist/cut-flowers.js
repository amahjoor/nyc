import {outlines} from './flower-outlines.js';

// A single cup has a raised centre, a rolled rim with the plant's outline
// and a darker throat where the stem joins it. No camera-facing cards.
export const botanicalSheet=22;
const templates=new Map();
function flowerHead(tile,sides){
  const key=tile*32+sides;
  if(templates.has(key))return templates.get(key);
  const outline=outlines[tile];
  const wide=tile>=4&&tile<=6||tile===9,open=tile===3||tile===7||tile===10;
  const centre=wide?.118:open?.376:.447;
  const lip=wide?.025:open?.123:.284;
  const position=[0,0,centre],uv=[.5,.5],index=[];
  for(const ring of [0,1])for(let i=0;i<sides;i++){
    const phi=i*2*Math.PI/sides;
    const edge=outline[i*(24/sides)];
    const radius=ring?edge/152:wide?.429:.615;
    const x=Math.cos(phi)*radius,y=Math.sin(phi)*radius;
    const z=ring?lip+Math.sin(i*1.977+tile)*.074:centre+.031*Math.sin(i*5.117);
    position.push(x,y,z);
    uv.push(.5+x*.46,.5+y*.46);
  }
  const root=position.length/3;
  position.push(0,0,wide?-.254:open?-.56:-.813);uv.push(.5,.5);
  for(let i=0;i<sides;i++){
    const a=1+i,b=1+(i+1)%sides,c=a+sides,d=b+sides;
    index.push(0,a,b,a,c,d,a,d,b,c,root,d);
  }
  const petal={position,uv,index,root,print:tile};
  templates.set(key,petal);
  return petal;
}

// Elevation is measured down from vertical, azimuth points out from the
// centre of the bunch. The undersides are shaded even in direct window light.
export function flower(m,x,z,up,r,tile,az,tilt,sides=12){
  const template=flowerHead(tile,sides);
  const u=Math.cos(az),v=Math.sin(az),c=Math.cos(tilt),s=Math.sin(tilt);
  function point(a,b,h){
    const across=c*a+s*h;
    return [x+r*(across*u-b*v),z+r*(across*v+b*u),up+r*(c*h-s*a)];
  }
  m.indexed(template,template.index,point,i=>[i===template.root*3?0x616148:0xffffff,0]);
}

export function stem(m,start,end,w=.004,color=0x436335){
  m.rod(start,end,w,color,0,w*.81,4);
}
