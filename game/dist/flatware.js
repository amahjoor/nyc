// Utensils are drawn right in front of the camera. Profiles are in mm
// along the grip's Y axis. Z points out of the bowl of a level spoon.
// One indexed surface per prop, including bands, rim and reflections.
import {BufferGeometry,Float32BufferAttribute,Color} from './vendor/three.module.min.js';

const tau=2*Math.PI;
const steel=0xaaaead,rim=0xd9dede,brushed=0x939a9c;
const china=0xe9e2d2,blue=0x234b79;

function surface(){
  const pos=[],rgb=[],faces=[],ink=new Color();
  function loft(rings,sides,section,invert=false){
    let last;
    for(const ring of rings){
      const at=pos.length/3;
      for(let i=0;i<sides;i++){
        const angle=i*tau/sides;
        const [x,y,z,c]=section(ring,Math.cos(angle),Math.sin(angle),angle);
        pos.push(x*.001,y*.001,z*.001);
        ink.setHex(c);rgb.push(ink.r,ink.g,ink.b);
      }
      if(last!=null)for(let i=0;i<sides;i++){
        const j=(i+1)%sides;
        const a=last+i,b=at+i,c=at+j,d=last+j;
        if(invert)faces.push(a,c,b,a,d,c);
        else faces.push(a,b,c,a,c,d);
      }
      last=at;
    }
  }
  const stem=(rings,x=0)=>loft(rings,12,([y,w,h,z,c],u,v)=>[x+w*u,y,z+v*h,c]);
  function finish(roughness,metalness=0){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(pos,3));
    g.setAttribute('color',new Float32BufferAttribute(rgb,3));
    g.setIndex(faces);g.computeVertexNormals();
    g.userData.finish={roughness,metalness};
    return [g,0xffffff];
  }
  return {stem,loft,finish};
}

export function dinnerFork(){
  const m=surface();
  m.stem([[-59,.16,.14,0,brushed],[-58,4,.93,0,steel],[-55,6,1.5,0,rim],
    [-52,6.6,1.7,0,steel],[-48,6.35,1.64,0,steel],[-47,6.46,1.77,0,rim],
    [-46,6.14,1.54,0,brushed],[-44,6,1.6,0,steel],[-23,5.35,1.56,0,rim],
    [11,3.54,1.48,0,steel],[40,2.55,1.39,-2.1,brushed],[53,3.06,1.39,-4.6,steel],
    [62,5.2,1.23,-6.2,rim],[67,9.3,1.19,-6.9,steel],[71,10.29,1.17,-7.3,steel],
    [79,10.84,.97,-7.7,rim],[79.6,10.61,.17,-7.7,brushed]]);
  for(const i of [-1.5,-.5,.5,1.5]){
    m.stem([[76.5,2.35,.91,-7.66,steel],[82,1.9,.94,-7.65,rim],
      [94,1.45,.845,-6.3,steel],[110,1.22,.698,-2.87,rim],
      [120,.79,.48,0,steel],[121,.16,.23,.27,rim]],i*5.35);
  }
  return m.finish(.28,.38);
}

const porcelainSoups=new Set(['miso','wonton-soup','tom-yum','kimchi-jjigae']);
export const ceramicSpoon=food=>porcelainSoups.has(food);

export function soupSpoon(porcelain=false){
  const m=surface();
  if(porcelain)m.stem([[-48,.36,.85,0,blue],[-46,7,2.35,0,blue],[-43,9,2.9,0,china],
    [-39,9.5,3.1,0,china],[-37,9.3,3,0,blue],[-36,9.24,3,0,blue],[-35,9,3,0,china],
    [-7,6.5,2.8,0,china],[53,5.11,2.84,1,china],[71,6.1,3,2,china],
    [85,9.31,3.1,.52,china],[94,10.6,2.6,-2,china],[97,8.2,.3,-4,china]]);
  else m.stem([[-49,.2,.2,0,steel],[-47,5.72,1.32,0,rim],[-42,7.31,1.77,0,steel],
    [-39,7.3,1.61,0,brushed],[-38,7.41,1.88,0,rim],[-36.8,7.11,1.7,0,steel],
    [-8,4.42,1.57,0,steel],[48,2.86,1.4,1,brushed],[74,3.38,1.4,1,steel],
    [85,4.78,1.25,.44,steel],[93,5.66,.87,-1.8,rim],[95,3,.5,-3.2,brushed]]);
  const c=porcelain?china:steel,trim=porcelain?blue:rim,deep=porcelain?1.28:1;
  m.loft([[.01,-10,c],[.36,-9.34,c],[.68,-6.97,c],[.89,-3.84,c],
    [.99,-.81,trim],[1,.43,trim],[.99,1.12,c],[.956,1.22,c],[.94,.83,trim],
    [.912,.06,trim],[.899,-.45,c],[.82,-2.87,c],[.688,-4.86,c],[.39,-6.96,c],[.01,-8.35,c]],
    28,([r,z,col],u,v)=>[r*u*19.5*(1+.145*v),115+28*v*r,z*deep,col],true);
  return porcelain?m.finish(.23):m.finish(.22,.39);
}

export function lacquerSticks(){
  const m=surface(),wood=0xb78042,grain=0xe6b978,wine=0x682619,gold=0xe3bd71;
  m.stem([[-81,.06,.06,0,wine],[-80,3.58,3.58,0,wine],[-79,3.72,3.72,0,gold],
    [-78,3.81,3.81,0,wine],[-54,3.78,3.78,0,wine],[-53.5,3.79,3.79,0,gold],
    [-51.9,3.79,3.79,0,gold],[-51.4,3.75,3.75,0,wine],[-48.2,3.7,3.7,0,wine],
    [-47,3.72,3.72,0,gold],[-46,3.7,3.7,0,wood],[-27,3.47,3.47,0,grain],
    [76,2.69,2.69,0,grain],[111,2.24,2.24,0,wood],[148,1.68,1.68,0,grain],
    [149.4,1.12,1.12,0,wood],[149.7,.09,.09,0,wood]]);
  return m.finish(.34);
}

// The moving broth sits inside the rim and shares its orientation.
export function spoonful(){
  const m=surface();
  m.loft([[.01,-4,0xcac3aa],[.58,-3,0xd8c498],[.76,-2.27,0xe7d9be],
    [.831,-1.52,0xf8e7cb],[.84,-1.17,0xfff4d8],[.79,-1.23,0xf1dfbd],
    [.64,-1.28,0xd6c49c],[.49,-1,0xe3ce95],[.31,-.78,0xe4d8b6],[.01,-.52,0xe6d8b6]],
    25,([r,z,c],u,v,t)=>[19*r*u*(1+.145*v),-1+26.9*v*r,z+.17*r*Math.sin(3*t),c],true);
  return m.finish(.16);
}
