// Countertop miniatures. The patterns below are in millimetres, with the
// presentation face towards +Z. The shop and inspection view share a mould.
import * as THREE from './vendor/three.module.min.js';
import { roomModel } from './room-model.js';
import { fittingSheets, serviceTexture, sheetOffset } from './service-art.js';

export const citySheet=27;
const black=0x1d2025,glass=0x273b42,steel=0x959698,silver=0xd2cebd,
  brass=0xc38e46,paper=0xf1ead8,red=0xb93524,cream=0xfff2cd,navy=0x1a313e;

function tire(m,x,z,y,side,r){
  const disk=(u,v,R,color,n=12)=>m.rod([x,z+side*u,y],[x,z+side*v,y],R,color,5,R,n);
  disk(-5,2,r,black);
  disk(2,2.6,r*.644,silver);
  disk(2.6,3,r*.48,0x626462);
  disk(3,3.5,r*.3,silver);
}
function taxi(m){
  const gold=0xffad11,yellow=0xffc822;
  const belt=(y,k)=>[[-86+k,-29,y],[-80,-34+k,y],[71,-34+k,y],[86-k,-29,y],[86-k,29,y],[71,34-k,y],[-80,34-k,y],[-86+k,29,y]];
  m.box(0,0,160,57,11,8,black);
  m.skin([belt(12,3),belt(17,0),belt(32,0),belt(36,2)],gold,6);
  m.skin([[[-57,-29,36],[50,-29,36],[50,29,36],[-57,29,36]],
    [[-36,-25,57],[24,-25,57],[24,25,57],[-36,25,57]]],glass,5);
  m.box(-6,0,63,52,2.4,56.3,yellow,6);
  m.box(-5,0,33,10,2,58.7,black);
  m.box(-5,0,29,9,7,60.7,cream,6);
  for(const side of [-1,1]){
    for(const [u,v] of [[-56,-36],[-6,-5],[49,23]])
      m.rod([u,29*side,35],[v,25.4*side,57],1.76,gold,6);
    m.box(0,side*34,151,1.2,2.8,24,black);
    for(let i=0;i<25;i++)m.box(-52+i*4.1,side*34.7,2.1,.36,1.4,24+(i%2)*1.4,cream);
    for(const x of [-37,4])m.box(x,side*34.4,8,1.2,1.6,30,silver,5);
    for(const x of [-61,56])tire(m,x,side*34.2,13,side,13);
    for(const x of [-53,-6,44])m.box(x,side*33.9,.66,.5,16,17,0x97571d);
    m.box(-3,side*34.1,111,.8,1.2,31,silver,5);
    m.box(40,side*35,7,10,4,34,black);
    m.box(86,side*20,2,13,7,24,cream,5);
    m.box(-86,side*23,2,11,9,21,red);
    m.box(86*side,0,5,63,5,15,silver,5);
    m.box(87*side,0,2,14,6,10,0xffb723);
  }
  m.box(86,0,2,25,12,22,black);
  for(let i=-5;i<=5;i++)m.box(87.2,i*2.16,.7,1,11,22,silver,5);
}

function train(m){
  m.box(0,0,225,43,9,5,black);
  m.box(0,0,243,51,46,13,0xadb3b2,5);
  const roof=[];
  for(let i=0;i<=12;i++){
    const a=i*Math.PI/12;
    roof.push([25.6*Math.cos(a),58+8*Math.sin(a)]);
  }
  m.skin([-122,122].map(x=>roof.map(([z,y])=>[x,z,y])),silver,5);
  for(const x of [-81,81]){
    m.box(x,0,46,22,4,64,0x888e8d,5);
    for(let i=-4;i<=4;i++)m.box(x+4*i,0,1.9,20,1,68,0x40494f);
  }
  for(const side of [-1,1]){
    for(const x of [-103,-81,81,103])tire(m,x,side*19,7,side,7);
    for(let i=0;i<4;i++)m.box(0,25.8*side,242,1,1.3,17+i*3,silver,5);
    for(const x of [-95,-32,32,95]){
      m.box(x,26.1*side,25,1,41,14,black);
      for(const k of [-1,1]){
        m.box(x+6*k,26.6*side,11.2,1,39,15,steel,5);
        m.box(x+6*k,27.2*side,8,.64,14,36,glass);
      }
    }
    for(const x of [-63,0,63]){
      m.box(x,26*side,33,1,18,34,black);
      for(const k of [-1,1])m.box(x+7.9*k,26.6*side,14,.5,14,36,glass);
    }
    m.box(0,26*side,240,.8,1.5,55,black);
    m.box(122*side,0,2,49,43,15,0x22262b);
    m.box(123*side,0,1,13,39,17,steel,5);
    for(const z of [-15,0,15])m.box(124*side,z,1,11,15,34,glass);
    for(const z of [-17,17])m.rod([123*side,z,24],[125*side,z,24],2.9,side>0?cream:red);
    m.rod([123*side,0,54],[126*side,0,54],4.1,0xe27827,0,4,12);
    m.box(123*side,0,11,6,5,7,black);
  }
}

function ferry(m){
  const orange=0xee6b18;
  const profile=(y,x,w)=>[[-x+22,-w,y],[x-22,-w,y],[x,-w*.58,y],[x,w*.58,y],
    [x-22,w,y],[-x+22,w,y],[-x,.58*w,y],[-x,-.58*w,y]];
  m.skin([profile(0,80,18),profile(8,110,26),profile(19,119,29)],navy,6);
  m.skin([profile(18,119,29),profile(21,119,29)],black,6);
  for(let i=0;i<3;i++){
    const w=26-i*2.5,x=119-i*11,y=21+i*16;
    m.skin([profile(y,x,w+2),profile(y+3,x,w+2)],orange,6);
    m.box(0,0,x*2-51,w*2,5,y+3,orange);
    m.box(0,0,x*2-54,w*2-1,7,y+8,glass);
    for(let p=-x+26;p<=x-26;p+=8)m.box(p,0,1.5,w*2+.25,9,y+7,orange);
    for(const s of [-1,1])m.box((x-19)*s,0,1.6,w*1.6,14,y+2,silver);
  }
  m.box(0,0,157,47,3,68,cream);
  for(const s of [-1,1]){
    m.box(s*54,0,28,29,8,71,glass);
    m.box(s*54,0,32,32,2,79,cream);
    m.box(s*14,0,15,15,15,71,orange);
    m.box(s*14,0,15,15,6,86,navy);
    m.rod([s*50,0,80],[s*50,0,102],1,cream);
    m.box(s*50,0,2,24,1.2,92,cream);
    for(let i=-2;i<=2;i++)m.rod([i*34,s*24,58],[i*34,s*26,58],3.8,paper);
  }
}

function tower(m){
  // Timber tank, hoops, access ladder and a diagonally braced angle frame.
  m.box(0,0,83,83,5,0,navy);
  for(const s of [-1,1]){
    for(const q of [-1,1]){
      m.box(s*23,q*23,3.7,3.7,61,5,black,5);
      m.rod([s*23,q*23,8],[s*23,-q*23,62],1.1,black);
      m.rod([s*23,q*23,8],[-s*23,q*23,62],1.1,black);
    }
    m.box(0,s*21,78,6,6,62,black,5);
  }
  m.lathe(0,0,[[68,34],[143,34]],0x92633e,1,24);
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,b=a+Math.PI/12;
    const p=(t,y)=>[34.3*Math.cos(t),34.3*Math.sin(t),y];
    m.quad(p(a,68),p(b,68),p(b,143),p(a,143),[0xbb8051,0x965e35,0xb5773d,0xc88c59,0xa0693e][i%5]);
  }
  for(const y of [70,76,83,92,103,118,134,141])m.lathe(0,0,[[y,35],[y+1.4,35]],black,5,24,false);
  m.lathe(0,0,[[143,38],[145,38],[164,2],[167,2]],0x595e57,5,16);
  m.rod([-13,-10,8],[-13,-10,73],4,0x5c5141);
  for(const u of [-5,5])m.box(38,u,1.6,1.6,133,19,black,5);
  for(let i=0;i<16;i++)m.box(38,0,1.5,11,1.4,22+i*8,steel,5);
}

function spire(m){
  const pewter=0xb5aea0;
  m.box(0,0,89,75,6,0,0x373437);
  m.box(0,0,81,69,3,6,brass,5);
  for(const [w,d,y,h] of [[76,61,9,19],[64,52,28,25],[48,43,53,35],[38,35,88,85],[33,31,173,15],[25,23,188,9]]){
    m.box(0,0,w,d,h,y,pewter,5);
    m.box(0,0,w+2,d+2,1.4,y+h-1.4,silver,5);
    for(const s of [-1,1])for(let i=-3;i<=3;i++){
      m.box(i*w/8,s*d*.5,1.8,1.2,h-3,y+1,0x514c44);
      m.box(s*w*.5,i*d/8,1.2,1.8,h-3,y+1,0x5d5950);
    }
  }
  m.lathe(0,0,[[197,10],[207,8],[208,5.2],[219,4],[222,4],[226,1.8],[247,.5]],pewter,5,12);
  m.lathe(0,0,[[210,5.4],[213,5.4]],brass,5);
}

function stoop(m){
  const stone=0x995139,sand=0xbc8560;
  m.box(0,0,100,118,4,0,0x44443e);
  m.box(0,-19,93,76,145,4,stone,1);
  for(const y of [29,64,101,138])m.box(0,-19,95,80,2,y,sand,1);
  for(const z of [-59,21])for(const x of [-28,0,28]){
    for(let i=0;i<4;i++){
      const y=7+i*34,door=z===21 && x===-28 && i===1;
      const h=door?27:22;
      m.box(x,z,18,4,h,y,door?navy:glass);
      m.box(x,z,20,6,2,y+h,sand);
      m.box(x,z,20,6,1.6,y-1,sand);
      if(door){
        m.box(x,z+2,1,1.8,h,y,brass,5);
        m.box(x,z+3,2,1.6,4,y+10,brass,5);
      }else{
        m.box(x,z,.9,4.7,h,y,paper);
        m.box(x,z,17,4.7,1,y+10,paper);
      }
    }
  }
  // Alternating cast blocks at the outer corners and a roof hatch.
  for(const sign of [-1,1])for(let j=0;j<14;j++){
    m.box(sign*44,17,j%2?8:6,6,7.5,7+9.85*j,0xa86649);
    m.box(sign*44,-54,6,7,7.5,7+9.85*j,0xa86649);
  }
  m.box(-20,-32,24,28,6,151,0x39463f);
  for(const x of [1,31]){
    m.lathe(x,30,[[4,4.3],[14,6.4],[15,6.7]],0xb96542,6,9);
    m.lathe(x,30,[[13,3.2],[20,7.3],[27,4],[29,1]],0x405e31,1,8);
  }
  m.box(0,-18,99,84,5,145,0x343f39);
  m.box(0,-18,102,89,2,150,0x506053);
  for(let i=-5;i<=5;i++)m.box(i*8.9,22,3,6,5,141,0x45554d);
  for(let i=0;i<8;i++)m.box(-28,38-i*2,23,40-i*4,(i+1)*4.3,4,0xae765b);
  for(const x of [-39,-17]){
    for(let i=0;i<8;i++)m.box(x,55-i*4,1.2,1.2,15,8.3+i*4.3,black,5);
    m.rod([x,57,21],[x,22,58],1.7,black);
  }
  for(let i=0;i<12;i++)m.box(-8+i*4.5,42,.95,.95,17,4,black,5);
  m.box(17,42,53,1.4,1.4,20,black,5);
}

function pencils(m){
  const tin=0x395852;
  m.box(0,0,115,17,10,0,tin,5);
  m.box(0,0,111,19,6,10,silver,5);
  for(let i=0;i<10;i++){
    const color=[0x3e3837,0x754030,0xab3527,0xdb6a25,0xe4ae33,0x839439,0x2b605c,0x2998a5,0x314476,0x693e61][i];
    const h=115+(i*17%5)*3;
    m.lathe(10*i-45,0,[[14,4.7],[h,4.7]],color,1,6);
    m.lathe(10*i-45,0,[[h,4.7],[h+11,1.8]],0xe6b776,1,6);
    m.lathe(10*i-45,0,[[h+11,1.8],[h+15,.24]],color,0,6);
  }
  m.box(0,-8,114,3,136,14,tin,5);
  m.box(0,0,115,19,54,16,tin,5);
  m.box(0,10,58,1,29,29,brass,5);
  for(let i=0;i<3;i++)m.box(0,11,49-8*i,1,i===1?4:1,36+i*7,navy);
}

function mug(m,tile){
  const n=32,glaze=[navy,0x1b5757,0xc95639,0x343230][tile>>2];
  m.lathe(0,0,[[0,34],[4,34],[5,38],[12,41],[92,41],[98,39],[98,35],[94,35],[10,35]],paper,6,n);
  m.lathe(0,0,[[0,34.2],[3,34.2]],glaze,6,n,false);
  m.lathe(0,0,[[93,40.9],[97,40],[99,37],[98,35]],glaze,6,n,false);
  for(const side of [0,Math.PI])for(let i=0;i<12;i++){
    const corner=(j,y)=>[41.45*Math.sin(side+.159*(j-6)),41.45*Math.cos(side+.159*(j-6)),y];
    m.quad(corner(i,12),corner(i+1,12),corner(i+1,90),corner(i,90),0xffffff,6,tile,i/12,(i+1)/12);
  }
  const handle=[];
  for(let i=0;i<=24;i++){
    const t=i*Math.PI/24,r=6.2+2.3*Math.cos(t)**16;
    const ring=[];
    for(let j=0;j<12;j++){
      const theta=j*Math.PI/6;
      ring.push([38+(30+r*Math.cos(theta))*Math.sin(t),r*Math.sin(theta),53+(30+r*Math.cos(theta))*Math.cos(t)]);
    }
    handle.push(ring);
  }
  m.skin(handle,glaze,6);
}

function artwork(m,item){
  const {form,tile}=item;
  const wood=[0x25262a,0x865738,0xdfb072,0x274240][tile>>2];
  const framed=form==='frame',card=form==='card',note=form==='journal';
  const width=framed?446:note?152:card?129:279;
  const height=framed?508:note?213:card?146:304;
  const depth=framed?21:note?21:card?1:5;
  const w=width/2,z=depth/2;
  const size=framed?346:note?119:card?119:231;
  const edge=(width-size)*.5;
  const bottom=height-size-edge-(framed?11:note?15:4);
  if(note){
    const linen=[0x9c3524,0x2e544b,0x1b393f,0xc28532][tile>>2];
    m.box(0,0,width-5,depth-3,height-6,3,paper);
    for(const side of [-1,1])m.box(0,side*(z-1),width,2,height,0,linen,1);
    for(let i=0;i<9;i++)m.box(w-2.4,i*2-8,.5,.41,height-7,3,0xb09b73);
    m.lathe(-w+2,0,[[0,10.7],[height,10.7]],linen,1,12);
    m.box(w-9,0,5,depth+2,height,0,black);
    m.box(-3,z,124,1.2,126,bottom-3,paper);
    m.box(-3,z,122,1.5,1.2,bottom-24,brass,5);
  }else m.box(0,0,width,depth,height,0,paper);
  if(framed){
    for(const s of [-1,1]){
      m.box(s*(w-7),0,14,36,height,0,wood,1);
      m.box(s*(w-15),15,3,5,height,0,brass,5);
      m.box(0,0,width-26,36,14,s>0?height-14:0,wood,1);
      m.box(0,15,width-26,5,3,s>0?height-17:14,brass,5);
      m.rod([s*153,-18,height-171],[0,-19,height-80],1.8,steel,5);
      m.box(s*153,-16,9,4,15,height-179,steel,5);
    }
    m.box(0,-z-1,width-27,4,height-27,13,0x775d41);
    m.box(0,z,size+4,.7,size+4,bottom-2,0xbaaa8b);
  }
  const x=note?-3:0,front=z+(card?.18:1),half=size/2;
  m.quad([x-half,front,bottom],[x+half,front,bottom],[x+half,front,bottom+size],[x-half,front,bottom+size],0xffffff,0,tile);
  if(card){
    m.box(0,-z,1,.27,114,15,0xbb9772);
    for(let i=0;i<4;i++)m.box(-32,-z,51,.3,.7,26+13*i,0xbb9772);
    m.box(-44,-z,25,.35,27,111,0xa14937);
    m.box(-44,-z,20,.54,22,113,paper);
    m.quad([-35,-1,115],[-53,-1,115],[-53,-1,133],[-35,-1,133],0xffffff,0,tile);
  }
}

// The handle, not the bottom seam, is the moving origin. The two
// cords converge inside the grip and the side panels fold inwards.
function parcel(m,tile){
  const kraft=0xbc8952,inside=0x775137,cord=0x44301e;
  const fold=(w,z,h,k)=>[[w,z,h],[w,-z,h],[0,-z+k,h],[-w,-z,h],[-w,z,h],[0,z-k,h]];
  m.skin([fold(57,138,-364,0),fold(56,138,-261,6),fold(47,135,-113,23)],kraft,1,false);
  m.box(0,0,94,202,3,-142,inside,1);
  m.box(0,0,63,182,52,-149,paper,1);
  for(const s of [-1,1]){
    for(const v of [-1,1]){
      m.rod([s*48,v*66,-129],[s*8,v*36,-3],3.6,cord);
      m.rod([s*49,v*66,-129],[s*53,v*66,-129],6.8,brass);
    }
    m.rod([s*8,-36,-3],[s*8,36,-3],4.2,cord);
    const p=(z,y)=>[s*(50+Math.max(0,-y-113)*.062),z*s,y];
    m.quad(p(77,-283),p(-77,-283),p(-77,-129),p(77,-129),paper);
    const q=(z,y)=>[s*(51+Math.max(0,-y-113)*.062),z*s,y];
    m.quad(q(68,-275),q(-68,-275),q(-68,-139),q(68,-139),0xffffff,0,tile);
  }
}

const moulds={parcel,taxi,train,ferry,spire,tower,stoop,pencils,mug};
const pieces=new Map();
function casting(item){
  if(pieces.has(item.sku))return pieces.get(item.sku);
  const m=roomModel({x:0,z:0,tx:1,tz:0,nx:0,nz:-1},0,citySheet);
  if(moulds[item.form])moulds[item.form](m,item.tile);
  else artwork(m,item);
  const geometry=m.buildGeometry().scale(.001,.001,.001);
  geometry.computeBoundingBox();
  const {position,color,surfaceTile,uv}=geometry.attributes;
  const tone=new THREE.Color(),shades=[],palette=new Map();
  for(let i=0;i<color.count;i++){
    const hex=tone.fromBufferAttribute(color,i).getHex(),tile=surfaceTile.getX(i);
    const key=hex+tile*16777216;
    if(!palette.has(key))palette.set(key,[hex,tile]);
    shades.push(palette.get(key));
  }
  const piece={
    geometry,size:geometry.boundingBox.getSize(new THREE.Vector3()),
    points:{position:position.array,uv:uv.array,print:'full'},shades,
  };
  pieces.set(item.sku,piece);
  return piece;
}

// The same resting height and scale have to survive the move between
// a board on a shelf and a prop in somebody's hands.
export function fitGift(item,{width=1,height=1,depth=1,lean=0,enlarge=1}={}){
  const {size}=casting(item);
  const scale=Math.min(enlarge,width/size.x,height/size.y,depth/size.z);
  return {scale,lift:scale*Math.abs(Math.sin(lean))*size.z*.5,
    w:scale*size.x,h:scale*size.y,d:scale*size.z};
}

// Merge kept objects into the same furniture draw. Turn about the bottom
// centre so a replica always rests on the glass, even on a skewed lot.
export function displayGift(m,frame,item,x,z,y,options={}){
  const {geometry,points,shades}=casting(item);
  const {yaw=0,lean=0}=options;
  const {scale,lift}=fitGift(item,options);
  const c=Math.cos(yaw),s=Math.sin(yaw),l=Math.cos(lean),r=Math.sin(lean);
  m.indexed(points,geometry.index.array,(u,h,v)=>{
    const face=v*l-h*r;
    return frame.point(x-m.right*scale*(u*c+face*s),z+scale*(face*c-u*s),y+lift+scale*(h*l+v*r));
  },i=>shades[i/3]);
  return scale;
}

export function brassStand(f,x,v,y,width){
  const span=Math.min(.14,width*.43),metal=0xb28a4e;
  for(const s of [-1,1]){
    const offset=x+s*span*.34;
    f.rod([offset,v-.062,y],[offset,v-.018,y+.084],.0042,metal);
    f.rod([offset,v+.014,y],[offset,v-.018,y+.084],.0042,metal);
  }
  f.box(x,v+.011,span,.017,.008,y,metal,5);
}

export function keepsakeMesh(item,geometry=casting(item).geometry.clone()){
  geometry.computeVertexNormals();
  const print=['card','journal','mug','frame','folio','parcel'].includes(item.form);
  const map=print?serviceTexture(fittingSheets[citySheet-sheetOffset]):null;
  const painted=['taxi','ferry','train','spire','mug'].includes(item.form);
  const surface=new THREE.MeshStandardMaterial({
    vertexColors:true,flatShading:true,side:THREE.DoubleSide,
    roughness:painted?.34:.67,metalness:item.form==='spire'?.53:.06,map:map||null,
  });
  if(map){
    surface.userData.sharedMap=true;
    // Only the paper and glazed ink have UV coordinates. Keep the
    // brass, boards and pale mat in their own vertex colours.
    surface.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        'if(vMapUv.x >= 0.) diffuseColor *= texture2D(map, vMapUv);');
    };
  }
  const model=new THREE.Mesh(geometry,surface);
  model.name=item.name;
  return model;
}
