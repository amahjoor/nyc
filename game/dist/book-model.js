import { BufferGeometry, Float32BufferAttribute, MeshStandardMaterial, Color, DoubleSide } from './vendor/three.module.min.js';
import { serviceTexture, fittingSheets, sheetOffset, librarySheet } from './service-art.js';
import {jackets,spines} from './classics.js';

export const jacketSheet=24;
export const board={w:.081,h:.126,t:.0175};
const area=(x,y,w,h)=>[x/2048,1-(y+h)/2048,(x+w)/2048,1-y/2048];
export const coverInk=id=>area(256*(id%8)+4,320*Math.floor(id/8)+4,198,312);
export const spineInk=id=>area(256*(id%8)+209,320*Math.floor(id/8)+4,42,312);
export const labelInk=id=>area(256*(id%8)+2,1920+64*Math.floor(id/8)+2,252,60);

// Small enough to carry away from the till. Dimensions are half extents.
// A single mesh wraps the type around the spine, with the pages set back
// behind the boards and a separate little bookplate on the reverse.
export function hardback(id){
  const {w,h,t}=board,edge=.0022;
  const positions=[],uv=[],colors=[],index=[];
  const classic=id>=48,sheet=classic?librarySheet:jacketSheet;
  const cover=classic?jackets[id-48]:coverInk(id);
  const [u0,v0,u1,v1]=classic?spines[id-48]:spineInk(id);
  const cloth=[u0+.31*(u1-u0),v0+.10*(v1-v0),u0+.33*(u1-u0),v0+.103*(v1-v0)];
  // Sample the clear margin of a cream spine label for the page edges.
  const paper=classic?[8/2048,1-651/1024,11/2048,1-647/1024]:area(12,10,7,6),tone=new Color();
  function face(a,b,c,d,ink,color=0xffffff){
    const [l,y,r,z]=ink,i=positions.length/3;
    tone.set(color);
    for(const p of [a,b,c,d]){positions.push(...p);colors.push(tone.r,tone.g,tone.b);}
    uv.push(l,y,r,y,r,z,l,z);
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  const arc=s=>[-w-.005*Math.sin(s*Math.PI),t*(s*2-1)];
  for(let i=0;i<10;i++){
    const [x,a]=arc(i/10),[y,b]=arc((i+1)/10);
    face([x,-h,a],[y,-h,b],[y,h,b],[x,h,a],[u0+(u1-u0)*i/10,v0,u0+(u1-u0)*(i+1)/10,v1]);
    for(const f of [-h,h])face([-w+.001,f,a],[x,f,a],[y,f,b],[-w+.001,f,b],cloth);
  }
  face([-w,-h,t],[w,-h,t],[w,h,t],[-w,h,t],cover);
  face([w,-h,-t],[-w,-h,-t],[-w,h,-t],[w,h,-t],cloth);
  // A small reproduction, foil rule and the house's inventory barcode.
  function back(x,y,width,height,ink,color){
    const l=x+width/2,r=x-width/2,b=y-height/2,u=y+height/2,z=-t-.00025;
    face([l,b,z],[r,b,z],[r,u,z],[l,u,z],ink,color);
  }
  back(0,.021,.079,.124,cover);
  for(const y of [-.064,.103])back(0,y,.093,.0008,paper,0xc49d50);
  back(-.04,-.101,.055,.023,paper);
  for(let i=0;i<19;i++){
    const x=-.063+i*.0025,size=.00045*(1+(id*31+i*17+i*i)%4),y=-.101;
    const z=-t-.00043;
    face([x+size,y-.008,z],[x,y-.008,z],[x,y+.008,z],[x+size,y+.008,z],paper,0x151514);
  }
  for(const side of [-1,1]){
    const a=side*t,b=side*(t-edge);
    face([w,-h,a],[w,-h,b],[w,h,b],[w,h,a],cloth);
    face([w,-h,b],[-w,-h,b],[-w,h,b],[w,h,b],cloth,0xb7a585);
    for(const y of [-h,h])face([-w,y,a],[w,y,a],[w,y,b],[-w,y,b],cloth);
  }
  const x=w-.003,y=h-.003;
  for(let i=0;i<18;i++){
    const a=(t-edge)*(i/9-1),b=(t-edge)*((i+1)/9-1),c=i%5?0xf1dfcb:0xd3b998;
    face([x,-y,b],[x,-y,a],[x,y,a],[x,y,b],paper,c);
    for(const q of [-y,y])face([-w,q,a],[x,q,a],[x,q,b],[-w,q,b],paper,c);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const material=new MeshStandardMaterial({map:serviceTexture(fittingSheets[sheet-sheetOffset])||null,
    roughness:.58,side:DoubleSide,vertexColors:true});
  material.userData.sharedMap=true;
  return {geometry,material};
}
