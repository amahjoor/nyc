import * as T from './vendor/three.module.min.js';
import {MarketShape} from './market-geometry.js';
import {blanketStock,canalStock} from './street-goods.js';

const gold=0xdca859,steel=0xcdc9bb;
const colors=[0x503121,0x202327,0xc1a47f,0xe53c29,0xea9867,0xe6dcd0,0x7b2535,0x185a63,0x211c22,0xb8c566,0x405c7e,0xfcb637];
const bagShell=new T.BoxGeometry(1,1,1,5,5,4);
const pos=bagShell.attributes.position;
for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
  const f=Math.sqrt(1-.57*z*z-.47*y*y);
  pos.setXYZ(i,x*f*(1+.11*y),y*Math.sqrt(1-.34*x*x-.355*z*z),
    z*Math.sqrt(1-.51*x*x-.48*y*y)*(1-.39*y+.062*Math.cos(11*x)));
}
bagShell.computeVertexNormals();

// A slight yaw and a different handle drop on each one break up the row.
function bag(cloth,metal,x,z,w,h,c,angle,i){
  const d=w*.438,y=.045,bright=i%2?gold:steel;
  const point=(a,b,f)=>[x+a*Math.cos(angle)+f*Math.sin(angle),y+b,z+f*Math.cos(angle)-a*Math.sin(angle)];
  const trim=i%3===1?c:0x382823;
  cloth.add(bagShell,...point(0,h/2,0),w,h,d,c,angle);
  metal.rod(point(-w*.42,h,.002),point(w*.412,h,0),.0045,bright);
  for(const side of [-1,1]){
    const f=side*d*.327,drop=i%3?.165:.105;
    cloth.wire([point(-w*.256,h*.823,f),point(-w*.243,h+drop*.66,f),point(0,h+drop,f),
      point(w*.243,h+drop*.66,f),point(w*.256,h*.823,f)],.009,trim,10);
    for(const end of [-1,1]){
      cloth.box(...point(end*w*.256,h*.803,f),.03,.054,.027,trim,angle);
      metal.oval(...point(end*w*.256,h*.89,f+.012),.008,.009,.007,bright,0,0,0,6);
    }
  }
  // Piping turns around the ends of the bag. The rear zip pocket is
  // particularly visible once the player slings it over their shoulder.
  for(const end of [-1,1]){
    const a=end*w*.447;
    cloth.wire([point(a*.935,h*.931,-d*.35),point(a,h*.52,-d*.49),
      point(a*.983,h*.112,-d*.428),point(a,h*.064,0),point(a,h*.09,d*.409),
      point(a,h*.51,d*.48),point(a*.916,h*.93,d*.368)],.0033,trim,12,4);
    metal.box(...point(end*w*.493,h*.727,.006),.006,.022,.021,bright,angle);
  }
  cloth.box(...point(0,h*.679,-d*.49),w*.747,.027,.014,trim,angle);
  metal.rod(point(-w*.34,h*.68,-d*.543),point(w*.34,h*.68,-d*.543),.0027,bright,.0027,4);
  metal.box(...point(w*.279,h*.608,-d*.552),.011,.034,.007,bright,angle,0,.153);
  const plane=d*.54;
  if(i%3===0){
    for(let r=-2;r<=2;r++){
      const k=.15*r;
      for(const sign of [-1,1]){
        cloth.rod(point(w*k,.136*h,plane),point(w*(k+.14*sign),.62*h,plane-.008),.0023,0x9d7e54,.002,4);
      }
    }
    cloth.box(...point(0,h*.743,plane-.012),w*.87,h*.15,.016,trim,angle);
  }else if(i%3===1){
    for(let r=-2;r<=2;r++)for(let j=0;j<3;j++){
      const px=w*(r*.154+.034*(j%2));
      const py=(j*.183+.228)*h;
      cloth.box(...point(px,py,plane-.008),.017,.017,.007,0xc4a97e,angle,0,.785);
    }
  }else{
    cloth.add(bagShell,...point(0,h*.395,d*.465),w*.72,h*.45,.047,c,angle);
    metal.rod(point(-w*.317,h*.527,d*.592),point(w*.317,h*.527,d*.592),.003,bright);
    metal.box(...point(w*.233,h*.487,d*.62),.012,.028,.005,bright,angle);
  }
  metal.box(...point(0,h*.734,plane),.064,.026,.009,bright,angle);
  cloth.box(...point(0,h*.734,plane+.006),.041,.009,.003,trim,angle);
}

function merchandise(product,cloth,metal,x,z,yaw){
  const w=product.shape==='crossbody'?.293:.344,h=product.shape==='crossbody'?.207:.289;
  bag(cloth,metal,x,z,w,h,product.color,yaw,product.pattern);
  return {w,h};
}

function shades(base,frames,x,z,c){
  for(const side of [-1,1]){
    const a=x+side*.036;
    frames.oval(a,.071,z,.035,.012,.027,c,0,.64,0,8);
    base.oval(a,.073,z+.003,.03,.011,.022,0x14141b,0,.64,0,9);
    frames.rod([x+side*.069,.083,z],[x+side*.055,.047,z-.121],.003,c,.003,5);
  }
  frames.rod([x-.011,.081,z],[x+.011,.081,z],.003,c);
}

function watches(base,metal,x,z){
  base.box(x,.04,z,.728,.024,.481,0x453426);
  base.box(x,.053,z,.705,.006,.455,0x141b20);
  for(let i=0;i<7;i++)for(const j of [-1,1]){
    const a=x-.296+i*.098,b=z+j*.116,v=[steel,gold,0x29282a,0x874127][(i+j+1)%4];
    metal.box(a,.064,b,.027,.015,.174,v);
    metal.rod([a,.068,b],[a,.081,b],.027,v);
    base.rod([a,.081,b],[a,.084,b],.022,i%2===0?0x151a34:0xf0eeee);
    metal.rod([a,.086,b],[a+.012,.086,b-.009],.0018,redHand(i),.0018,4);
  }
}
const redHand=i=>i%3?gold:0x962721;

export function canalBlanket(style){
  const group=new T.Group(),cloth=new MarketShape(),metal=new MarketShape();
  // A folded moving blanket, a striped edge, phone cases, watch trays and wallets.
  const mat=[0x253a64,0x362326,0x222122,0x374451][style];
  cloth.box(.225,.013,0,2.806,.019,1.209,mat);
  for(const edge of [-1,1]){
    for(const b of [.544,.586])cloth.box(.225,.024,b*edge,2.803,.004,.009,0xacac96);
    cloth.rod([-1.168,.024,edge*.6],[1.628,.027,edge*.602],.012,mat,.009,6);
    cloth.rod([.222+edge*1.406,.023,-.59],[.221+edge*1.409,.021,.6],.014,mat,.01,6);
  }
  const palette=blanketStock(style).filter(item=>item.design.bag);
  for(let i=0;i<7;i++){
    const product=palette[i],x=-.968+i*.393,z=-.351+.037*Math.cos(i*2+style),angle=Math.sin(i*4.47+style)*.146;
    if(product)merchandise(product,cloth,metal,x,z,angle);
    else bag(cloth,metal,x,z,i%3?.372:.344,.289+i%2*.033,colors[(2*i+3*style)%colors.length],angle,i+style);
  }
  for(let row=0;row<3;row++)for(let i=0;i<9;i++){
    const x=-1.076+i*.122,z=.008+.188*row,col=colors[(row*3+i*5+style*2)%colors.length];
    cloth.box(x,.042,z,.106,.03,.167,col,.026*Math.cos(i*row));
    if(style%2===0){
      cloth.box(x-.022,.06,z-.054,.045,.006,.043,0x242125);
      metal.rod([x-.029,.061,z-.052],[x-.029,.066,z-.052],.011,steel,.011,6);
    }else{
      cloth.box(x,.058,z-.029,.104,.012,.09,col);
      metal.box(x,.065,z-.009,.031,.003,.014,gold);
    }
  }
  if(style!==2)watches(cloth,metal,.42,.253);
  const cols=style===2?8:4;
  for(let row=0;row<3;row++)for(let i=0;i<cols;i++)shades(cloth,metal,1.469-i*.184,.071+row*.172,[steel,gold,0x8a5546,0x151418][(i+row)%4]);
  // One striped zipper bag of back stock, tucked by the seller's feet.
  const base=-1.4;
  cloth.add(bagShell,base,.235,-.385,.482,.411,.357,0x224b83,-.11);
  for(let i=0;i<6;i++)cloth.box(base-.156+i*.063,.208,-.203+i*.005,.018,.305,.012,0xbdd4da,-.11);
  cloth.wire([[base-.16,.39,-.385],[base,.549,-.385],[base+.16,.39,-.385]],.013,0x213b62,10);
  cloth.build(group,'Canal Street wares');
  metal.build(group,'Trim, bezels and frames',{roughness:.31,metalness:.51});
  return group;
}

// The seller's sample and the paid item share the pattern, proportions,
// zipper and hardware. Rig only the straps to the wearer's dimensions.
export function wearCanalBag(sku,built,at,attach){
  const item=canalStock.find(piece=>piece.design.bag===sku);
  if(!item)return;
  const hip=at('pelvis'),shoulder=at('spine_03'),left=at('upperarm_l'),right=at('upperarm_r');
  const s=built.rig.height/1.76,half=left.distanceTo(right)/2;
  let back=shoulder.z,front=shoulder.z;
  for(const part of built.pieces){
    if(part.kind!=='skin' && part.kind!=='garment')continue;
    const v=part.position;
    for(let i=0;i<v.length;i+=3){
      if(Math.abs(v[i]-shoulder.x)>half*.77 || Math.abs(v[i+1]-shoulder.y)>.158*s)continue;
      back=Math.min(back,v[i+2]);front=Math.max(front,v[i+2]);
    }
  }
  const pack=item.shape==='nylon backpack',cross=item.shape==='crossbody';
  const side=cross?-1:1;
  const cloth=new MarketShape(),trim=new MarketShape();
  const {h}=merchandise(item,cloth,trim,0,0,0);
  const body=cloth.geometry(),zip=trim.geometry(),straps=new MarketShape();
  const centre=pack?shoulder.clone():hip.clone();
  centre.x+=pack?0:side*(half+.064*s);
  centre.y+=pack?-.059*s:cross?.142*s:.067*s;
  centre.z=pack?back-.078*s:hip.z-.106*s;
  const angle=pack?Math.PI:side*2.1;
  const strap=item.pattern%3===1?item.color:0x382823;
  const saddle=point=>point.toArray();
  for(const dir of pack?[-1,1]:[1]){
    const start=centre.clone(),end=centre.clone();
    if(pack){
      start.x+=dir*.092;start.y+=h*.4;end.x+=dir*.138;end.y-=h*.375;
    }else{
      start.z-=.122;end.z+=.122;start.y+=h*.36;end.y+=h*.36;
      start.x-=side*.045;end.x+=side*.033;
    }
    const top=left.clone().lerp(right,dir===1?.126:.874);
    top.y+=.065*s;
    const rear=top.clone(),bib=top.clone();
    rear.z=back-.011;rear.y-=.123*s;
    bib.z=front+.017;bib.y-=.134*s;
    const anchor=centre.clone();
    anchor.x=pack?shoulder.x+dir*(half+.015):end.x;
    anchor.y=pack?shoulder.y-.173:end.y+.069;
    anchor.z=front-.034*s;
    straps.wire([start,rear,top,bib,anchor,end].map(saddle),pack?.014*s:.009*s,strap,20,6);
  }
  for(const g of [body,zip]){
    g.translate(0,-.045-.5*h,0);
    g.rotateY(angle);
    g.translate(centre.x,centre.y,centre.z);
  }
  attach('spine_03','Canal bag',body,{vertexColors:true,roughness:.62});
  attach('spine_03','Canal hardware',zip,{vertexColors:true,metalness:.57,roughness:.29});
  attach('spine_03','Canal shoulder strap',straps.geometry(),{vertexColors:true,roughness:.8});
}
