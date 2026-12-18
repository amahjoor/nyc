import * as T from './vendor/three.module.min.js';
import {MarketShape} from './market-geometry.js';

const fawn=0xd1a675,cream=0xf3d7ae,sable=0x684d3d,mask=0x292127;
const tau=2*Math.PI;
const smooth=T.MathUtils.smoothstep;

// Sculpt wrinkles and sockets into a continuous face. The same distance
// fields soften the transition between the black mask and the fawn coat.
function coat(mesh,face=false){
  const {geometry,material}=mesh;
  // A short nap at the silhouette. Sample the actual surface by area
  // so the denser forehead topology doesn't grow a patch of longer fur.
  const {position:p,normal:n,color:c}=geometry.attributes,id=geometry.index.array;
  const positions=[],colors=[],normals=[];
  let seed=57;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const a=new T.Vector3(),b=a.clone(),d=a.clone(),v=a.clone(),out=a.clone(),point=a.clone();
  for(let j=0;j<id.length;j+=3){
    const i=id[j],k=id[j+1],m=id[j+2];
    a.fromBufferAttribute(p,i);b.fromBufferAttribute(p,k).sub(a);d.fromBufferAttribute(p,m).sub(a);
    const samples=Math.floor(v.crossVectors(b,d).length()*(face?30000:12200)+random());
    for(let s=0;s<samples;s++){
      const r=random(),q=random()*(1-r);
      out.fromBufferAttribute(n,i).lerp(v.fromBufferAttribute(n,k),r).lerp(v.fromBufferAttribute(n,m),q);
      point.copy(a).addScaledVector(b,r).addScaledVector(d,q);
      if(face && point.z>.062 && point.y<.031)continue;
      const length=(.55+random()*.55)*(face?.0025:.0041);
      out.normalize();
      const tone=.53+random()*.63,x=c.getX(i)*tone,y=c.getY(i)*tone,z=c.getZ(i)*tone;
      for(let l=0;l<3;l++){
        v.copy(point).addScaledVector(out,l===2?length:.00022);
        if(l===2){
          v.y-=length*.8;
          v.z-=length*.43;
          v.x+=length*(.71*random()-.33);
        }else{
          const w=l?.00055:-.00055;
          v.x+=w*out.z;v.z-=w*out.x;
        }
        positions.push(v.x,v.y,v.z);
        colors.push(x,y,z);
        normals.push(out.x,out.y,out.z);
      }
    }
  }
  const strands=new T.BufferGeometry();
  for(const [name,values] of Object.entries({position:positions,normal:normals,color:colors}))
    strands.setAttribute(name,new T.Float32BufferAttribute(values,3));
  const nap=new T.Mesh(strands,material);
  nap.name='Pug • guard hairs';
  mesh.add(nap);
}

function face(head){
  const skull=new T.SphereGeometry(1,92,64),p=skull.attributes.position;
  const color=[],hair=new T.Color(),dark=new T.Color(mask),tip=new T.Color(0xf4d5a3);
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.abs(x),front=smooth(z,.03,.58);
    const ridge=(y-.24-.145*Math.sin(5.98*a+.074)+.035*Math.sin(11*x))*21.7;
    const brow=Math.exp(-(((a-.454)/.284)**2+((y-.063)/.235)**2));
    const crease=Math.exp(-(((a-.373)/.204)**2+((y-.31)/.245)**2));
    const wrinkle=Math.pow(.5+.5*Math.cos(ridge),2)*front*smooth(y,.05,.35)*(1-smooth(y,.61,.86));
    const line=(1-smooth(a,.012,.102))*front*smooth(y,.05,.38)*(1-smooth(y,.58,.78));
    const cheeks=front*smooth(-y,-.09,.38)*(1-smooth(-y,.62,.92));
    const wide=1+cheeks*.077+.061*Math.cos(y*4);
    const shapeZ=z*.101+front*(-brow*.017+crease*.011+cheeks*.009)-.006*wrinkle-.004*line;
    p.setXYZ(i,x*.113*wide,y*.106,shapeZ);
    const muzzle=1-smooth(Math.hypot(x*.98,(y+.42)*1.26),.637,.951);
    const shade=Math.min(1,front*(muzzle*.99+brow*1.056+crease*.18+line*.48));
    hair.set(fawn).lerp(tip,.29+.27*y).lerp(dark,shade);
    const texture=.956+.044*Math.sin(31*i)*Math.cos(i*.72);
    hair.multiplyScalar(texture*(1-.58*wrinkle-.17*line)*(1-.18*(1-y)));
    color.push(hair.r,hair.g,hair.b);
  }
  skull.computeVertexNormals();
  skull.setAttribute('color',new T.Float32BufferAttribute(color,3));
  const mesh=new T.Mesh(skull,new T.MeshStandardMaterial({vertexColors:true,roughness:.94}));
  mesh.name='Pug • forehead folds and mask';mesh.castShadow=true;
  head.add(mesh);coat(mesh,true);
}

function ear(head,sign){
  const s=new MarketShape(),ear=new T.Group();
  ear.position.set(sign*.076,.069,-.004);
  // Two plies folded forward over the ear opening.
  const geo=new T.SphereGeometry(1,27,21),p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=(1-y)*.5;
    p.setXYZ(i,sign*(.023+.027*f+.039*x*(1.17-.72*f)),
      .019-.09*f+.014*z-.016*x*x,.009+.014*z+.044*f+.009*Math.cos(4*x));
  }
  if(sign<0){
    const idx=geo.index.array;
    for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+2]]=[idx[i+2],idx[i]];
  }
  geo.computeVertexNormals();
  s.add(geo,0,0,0,1,1,1,0x302322);
  s.wire([[.009*sign,.013,.005],[.045*sign,-.004,.029],[.051*sign,-.044,.048],[.049*sign,-.067,.056]],.0033,sable);
  s.build(ear,'Pug • folded ear',{roughness:.95});
  head.add(ear);
  return ear;
}

function expression(head){
  face(head);
  const muzzle=new MarketShape(),nose=new MarketShape(),eyes=[],ears=[];
  for(const s of [-1,1]){
    ears.push(ear(head,s));
    const eye=new T.Group();
    eye.position.set(.054*s,.006,.078);
    eye.rotation.y=s*.332;
    muzzle.oval(.054*s,.004,.076,.0318,.03,.0205,0x211d1b,s*.332,0,0,22);
    const ball=new MarketShape();
    ball.oval(0,0,.004,.0246,.0246,.021,0x271809,0,0,0,24);
    ball.oval(-s*.003,.001,.017,.018,.019,.01,0x0b0808,0,0,0,20);
    ball.oval(-.006,.01,.025,.0044,.0046,.002,0xfffbee);
    ball.oval(.009,-.003,.026,.002,.002,.0016,0xc5e9f7);
    ball.build(eye,'Pug • eyes',{roughness:.16});
    eyes.push(eye);head.add(eye);eye.scale.setScalar(.9);
    muzzle.wire([[s*.031,.014,.09],[s*.042,.033,.098],[s*.069,.033,.084],[s*.091,.009,.061]],.006,0x453435);
    muzzle.wire([[s*.034,-.007,.092],[s*.051,-.018,.093],[s*.075,-.014,.079]],.004,0x312728);
    muzzle.oval(.028*s,-.041,.103,.042,.033,.027,0x312729,-s*.13,.16,s*.17,24);
    for(let n=0;n<8;n++){
      const x=s*(.022+.012*(n%3)),y=-.032-.009*Math.floor(n/3);
      muzzle.oval(x,y,.129-(n%3)*.0008,.0018,.0013,.0011,0x14110f,0,0,0,6);
    }
    muzzle.wire([[.021*s,-.003,.109],[.044*s,-.012,.102],[.063*s,-.037,.094],[.066*s,-.061,.074]],.008,0x241c1d);
    muzzle.wire([[.062*s,-.075,.077],[.048*s,-.087,.069],[.02*s,-.093,.072]],.003,sable);
  }
  muzzle.oval(0,-.064,.087,.058,.031,.03,0x1c1618,0,0,0,21);
  muzzle.oval(0,-.068,.111,.04,.013,.016,0x090608,0,0,0,18);
  muzzle.oval(0,-.003,.102,.041,.017,.018,0x59423a,0,0,0,21);
  nose.oval(0,-.022,.126,.029,.018,.014,0x141213,0,0,0,22);
  for(const sign of [-1,1])
    nose.oval(.013*sign,-.022,.138,.0073,.0047,.0035,0x040305,0,0,.38*sign,12);
  nose.wire([[0,-.023,.139],[0,-.043,.132],[0,-.056,.124]],.002,0x141213);
  const pink=new MarketShape(),tongue=new T.Group();
  pink.oval(0,-.009,0,.021,.021,.008,0xd16a78,0,-.49,0,18);
  pink.wire([[0,.001,.004],[0,-.009,.009],[0,-.019,.012]],.0009,0x9a4056,7);
  pink.build(tongue,'Pug • panting',{roughness:.38});
  tongue.position.set(0,-.07,.124);head.add(tongue);
  nose.build(head,'Pug • nose',{roughness:.37});
  muzzle.build(head,'Pug • muzzle',{roughness:.82});
  return {eyes,ears,tongue};
}

function sitting(body){
  const fur=new MarketShape(),gold=new MarketShape();
  fur.oval(0,.17,-.016,.137,.19,.174,fawn,0,.31,0,26);
  fur.oval(0,.254,.052,.119,.147,.119,cream,0,.15,0,23);
  fur.oval(0,.329,.082,.111,.066,.111,0xc7986b,0,-.25,0,23);
  fur.oval(0,.309,.082,.104,.068,.116,0xeec492,0,-.32,0,23);
  for(const side of [-1,1]){
    fur.oval(.105*side,.101,-.044,.079,.101,.124,0xbc9063,0,-.39,0,18);
    fur.oval(.127*side,.043,.015,.044,.038,.098,fawn,0,0,0,18);
    fur.oval(.082*side,.196,.091,.05,.097,.056,0xdeae7b,0,.24,side*.19,18);
    fur.rod([.07*side,.043,.136],[.085*side,.186,.091],.029,cream,.043,18);
    fur.oval(.07*side,.036,.153,.038,.037,.054,0xeec99d,0,0,0,18);
    for(let t=-1;t<2;t++){
      fur.oval(.07*side+t*.022,.022,.186,.015,.019,.03,cream,0,0,0,12);
      fur.oval(.07*side+t*.022,.012,.214,.004,.005,.009,mask);
    }
  }
  const tail=[];
  for(let i=0;i<15;i++){
    const t=i/14,r=.063-.04*t,angle=8*t;
    tail.push([-.098-r*Math.cos(angle),.129+r*Math.sin(angle),-.159-t*.044]);
  }
  fur.wire(tail,.021,cream,28,9);fur.oval(...tail.at(-1),.023,.021,.021,sable);
  coat(fur.build(body,'Pug • fawn coat and paws',{roughness:.89}));
  for(let i=0;i<34;i++){
    const a=i/34*tau;
    gold.ring(.113*Math.sin(a),.299-.036*Math.cos(a),.082+.125*Math.cos(a),.011,.0039,0xe9a73a,a,
      i%2?1.34:0,.05,10);
  }
  gold.rod([0,.236,.204],[0,.236,.215],.031,0xd18c21,.031,24);
  gold.ring(0,.236,.215,.029,.0028,0xffdc63);
  gold.oval(0,.232,.216,.011,.009,.002,0x673507);
  for(const x of [-1,0,1])gold.oval(x*.011,.245+(.004*(1-Math.abs(x))),.216,.004,.005,.002,0x673507);
  gold.build(body,'Pug • chain and paw medallion',{metalness:.64,roughness:.31});
}

export function makePug(){
  const root=new T.Group(),body=new T.Group(),head=new T.Group();
  head.name='Pug • head';
  root.add(body);body.add(head);
  sitting(body);
  const {eyes,ears,tongue}=expression(head);
  head.position.set(0,.409,.107);
  const tip=new T.Vector3(0,.094,.021);
  function animate(time,bearing=0,attention=0,stroke=0){
    const wag=Math.sin(time*8.7),lean=Math.sin(time*.871),peek=Math.sin(time*.451);
    body.scale.y=1+Math.sin(time*3.38)*.009+stroke*.022;
    head.rotation.set(-.085-attention*.246-.032*wag+stroke*.109,
      bearing*attention+(.167*lean+.099*peek)*(1-attention),
      .042*lean+.248*Math.pow(Math.max(0,peek),6)+stroke*(.075*wag-.099),'YXZ');
    const blink=(t,d)=>1-smooth(Math.abs(t%d-d/2),.019,.103);
    const lid=Math.max(blink(time,3.94),blink(time+1,7.89),stroke*(.632+.145*wag));
    for(const eye of eyes)eye.scale.y=.9-lid*.8;
    for(const [i,ear] of ears.entries())ear.rotation.z=(i?1:-1)*(.033*lean+.08*wag*stroke);
    tongue.scale.y=.81+.143*wag+.24*attention;
    tongue.rotation.x=.118*Math.cos(7.86*time);
  }
  animate(0);
  return {root,animate,crown(out){return head.localToWorld(out.copy(tip));}};
}
