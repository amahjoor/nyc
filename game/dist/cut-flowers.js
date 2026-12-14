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
  const centre=wide?.165:open?.637:.562;
  const lip=wide?.023:open?.172:.364;
  const position=[0,0,centre],uv=[.5,.5],index=[];
  // Keep a rounded underside on full roses. Daisies and sunflowers have
  // thin petals, even at the lowest detail level.
  const rings=wide&&sides===8?[1]:sides===8?[1,2]:[0,1,2];
  for(const ring of rings)for(let i=0;i<sides;i++){
    const phi=i*2*Math.PI/sides;
    const edge=outline[i*(24/sides)]/152;
    const crest=Math.sin(phi*5.0+tile)+.56*Math.sin(phi*3.0);
    const radius=ring===0?(wide?.429:.63):ring===1?edge:edge*(wide?.388:open?.713:.829);
    const x=Math.cos(phi)*radius,y=Math.sin(phi)*radius;
    const z=ring===0?centre+.072*crest:ring===1?lip+(wide?.083:.153)*crest:
      (wide?-.118:open?-.331:-.534)+.094*crest;
    position.push(x,y,z);
    // Fold the printed periphery down the outside of the calyx.
    const scale=ring===2?.324:.458;
    uv.push(.5+x*scale,.5+y*scale);
  }
  const root=position.length/3;
  position.push(0,0,wide?-.254:open?-.613:-.865);uv.push(.5,.5);
  const bottom=(rings.length-1)*sides;
  for(let i=0;i<sides;i++){
    const a=1+i,b=1+(i+1)%sides;
    index.push(0,a,b,a+bottom,root,b+bottom);
    for(let j=0;j<bottom;j+=sides){
      const u=a+j,v=b+j;
      index.push(u,u+sides,v+sides,u,v+sides,v);
    }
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
  m.indexed(template,template.index,point,i=>[i===template.root*3?0x4c552a:0xffffff,32]);
}

export function stem(m,start,end,w=.004,color=0x436335){
  m.rod(start,end,w,color,0,w*.81,3);
}
