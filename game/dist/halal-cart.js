import * as T from './vendor/three.module.min.js';
import {MarketShape,paint} from './market-geometry.js';
import {halalSigns,cartColors} from './halal-signs.js';

const chrome=0xc1c4c1,steel=0x818a8f,trim=0x454b50,rubber=0x1e2023,red=0xc92717;
const tau=2*Math.PI;

function brush(steel){
  const grain=paint(512,512,(c,w,h)=>{
    let seed=211;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    c.fillStyle='#eee';c.fillRect(0,0,w,h);
    // Long hairline scratches run perpendicular to the folds of sheet metal.
    for(let y=0;y<h;y++){
      c.fillStyle='rgba(14,20,32,'+(.036+random()*.083)+')';c.fillRect(0,y,w,1);
      for(let i=0;i<9;i++){
        c.fillStyle=random()>.42?'#34312a0a':'#ffffff44';
        c.fillRect(random()*w,y,10+random()*92,1);
      }
    }
    for(let i=0;i<1560;i++){
      const x=random()*w,y=random()*h;
      c.fillStyle='#3515001c';c.fillRect(x,y,random()*2,random()*2);
    }
    for(let i=0;i<34;i++){
      const x=random()*w,y=random()*h,r=7+random()*41;
      const mark=c.createRadialGradient(x,y,0,x,y,r);
      mark.addColorStop(0,'#37251732');mark.addColorStop(1,'#21150f00');
      c.fillStyle=mark;c.fillRect(x-r,y-r,r*2,r*2);
    }
  });
  if(!grain)return;
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  const {position:p,normal:n}=steel.geometry.attributes;
  const uv=[];
  for(let i=0;i<p.count;i++)uv.push(Math.abs(n.getX(i))>.75?p.getZ(i):p.getX(i),
    Math.abs(n.getY(i))>.75?p.getZ(i):p.getY(i));
  steel.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  steel.material.map=grain;steel.material.roughnessMap=grain;
  steel.material.bumpMap=grain;steel.material.bumpScale=.0011;
}

function wheels(s){
  for(const side of [-1,1])for(const z of [-.56,.56]){
    const x=side*1.095;
    s.box(x,.274,z,.28,.18,.104,trim);
    s.rod([x,.169,z-.061],[x,.169,z+.061],.17,rubber,.17,22);
    for(const face of [-1,1]){
      const f=z+face*.064;
      s.ring(x,.169,f,.122,.014,0x393a38);
      s.rod([x,.169,f],[x,.169,f+.016*face],.095,0xc1c7cb,.089,16);
      s.rod([x,.169,f],[x,.169,f+.032*face],.041,trim);
      s.rod([x,.169,f],[x,.169,f+.039*face],.019,chrome);
    }
    s.box(x,.353,z,.49,.048,.252,steel);
  }
}

function parasol(s,x,z,y,side,colors,r){
  const height=.424;
  s.rod([x,1.87,z],[x,y+height+.054,z],.019,chrome);
  const point=(theta,t,h)=>new T.Vector3(x+r*t*Math.sin(theta),y+h,z+r*t*Math.cos(theta));
  for(let i=0;i<10;i++){
    const a=tau*(i-.5)/10,b=a+tau/10,color=colors[i%2];
    const p=point(0,0,height),l=point(a,.61,.236),m=point(b,.61,.236),u=point(a,1,0),v=point(b,1,0);
    s.triangle(p,l,m,color);
    s.triangle(l,u,v,color);s.triangle(l,v,m,color);
    const lowL=point(a,1,-.13),lowR=point(b,1,-.13);
    s.triangle(u,lowL,lowR,color);s.triangle(u,lowR,v,color);
    s.triangle(lowL,point((a+b)/2,.96,-.176),lowR,color);
    s.rod(p.toArray(),l.toArray(),.006,0xffe5a3,.005,4);
    s.rod(l.toArray(),u.toArray(),.006,0xffe5a3,.005,4);
    s.rod([x,y-.042,z],l.toArray(),.008,steel,.006,4);
  }
  s.oval(x,y+height+.066,z,.039,.031,.039,colors[side]);
}

function truck(shell,metal,light,style){
  const [paper,accent]=cartColors[style];
  wheels(shell);
  // The cook stands up on the chassis, between the axle boxes.
  metal.box(0,.256,-.02,2.965,.158,1.255,trim);
  metal.box(0,.161,-.16,1.725,.161,.91,rubber);
  for(const x of [-1.248,1.248])metal.box(x,.186,0,.347,.12,.907,steel);
  metal.box(0,.625,0,3.02,.596,1.348,0x9aa0a2);
  for(const z of [-.68,.68]){
    metal.box(0,2.207,z,3.061,.463,.032,chrome);
    for(const y of [.32,.366,.884,1,1.97,2.44])metal.box(0,y,z,3.08,.035,.048,chrome);
    for(const x of [-1.487,-.747,0,.747,1.487])metal.box(x,.627,z,.025,.555,.019,trim);
    for(const side of [-1,1]){
      const x=side*1.49;
      metal.box(x,1.441,z,.072,1.98,.063,chrome);
      for(let k=0;k<8;k++)metal.oval(x,k*.233+.383,z*1.055,.008,.008,.006,trim,0,0,0,6);
    }
  }
  for(const side of [-1,1]){
    metal.box(side*1.491,1.413,0,.089,2.118,1.34,steel);
    metal.box(side*1.493,1.413,.66,.083,2.1,.055,chrome);
    for(let i=0;i<3;i++)metal.box(side*1.536,.402+.042*i,0,.014,.012,1.08,trim);
    for(const z of [-.466,.487])shell.box(side*1.56,.461,z,.022,.071,.162,side>0?red:0xdb7628);
  }
  // Rear access doors with a stainless splashback and a ventilation grille.
  metal.box(0,1.44,-.642,2.947,1.142,.058,0xa8aeaf);
  for(const x of [-1.03,0,1.03]){
    metal.box(x,1.515,-.676,.914,.775,.025,steel);
    for(let i=0;i<9;i++)metal.box(x,1.64+i*.031,-.698,.728,.018,.019,trim,0,-.38);
    metal.box(x-.345,1.37,-.704,.022,.17,.046,chrome);
  }
  // Service hatch, take-out ledge and the propped awning.
  metal.box(0,.954,0,3.051,.09,1.479,chrome);
  metal.box(0,.984,.773,2.788,.048,.322,0xd4d7cf);
  metal.box(0,.893,.737,3.069,.117,.063,steel);
  for(const x of [-1.24,-.32,.43,1.24])metal.rod([x,.715,.679],[x,.958,.903],.012,trim);
  for(const x of [-1.255,1.255]){
    shell.box(x,1.493,.627,.409,1.026,.059,style===2?steel:0x363b3d);
    for(const a of [-1,1])metal.box(x+.208*a,1.474,.639,.027,1.04,.052,chrome);
    metal.rod([x,1.633,.638],[x,1.979,1.112],.012,chrome);
  }
  metal.box(0,2.444,0,3.087,.101,1.421,0xb2b8b6);
  metal.box(0,2.484,-.16,2.546,.064,.802,0x9fa4a3);
  for(let i=-5;i<=5;i++)metal.box(i*.25,2.521,-.16,.024,.018,.82,chrome);
  shell.box(0,2.032,.898,2.985,.06,.61,style===1?paper:trim,0,.13);
  light.box(0,1.993,.76,2.51,.024,.026,0xffefcb);
  light.box(0,1.959,1.183,2.966,.022,.036,style===3?0x9eecf5:0xffecad);
  for(let i=-12;i<=12;i++)light.oval(i*.112,1.94,1.18,.011,.011,.011,i%2?0xffd965:0xfafdf3,0,0,0,5);
  metal.box(0,1.994,.596,3.04,.076,.19,0x333536);
  if(style<2){
    metal.box(-1.114,2.65,.589,.858,1.001,.089,trim);
    const colors=style===0?[red,0xffd00f]:[paper,accent];
    parasol(shell,.671,-.043,2.59,0,colors,1.12);
    if(style===0)parasol(shell,-.922,-.252,2.478,1,colors,.694);
    else {
      shell.box(0,2.51,-.303,2.927,.155,.32,paper);
      for(let i=0;i<8;i++)shell.box(-1.38+i*.39,2.592,-.3,.046,.047,.33,trim);
    }
  }else if(style===3){
    parasol(shell,-.395,-.145,2.595,1,[paper,accent],1.143);
  }else{
    for(let j=-1;j<=1;j++){
      metal.rod([j*.36,2.475,-.427],[j*.36,2.665,-.427],.088,steel);
      metal.rod([j*.36,2.653,-.427],[j*.36,2.703,-.427],.134,chrome,.08);
    }
  }
}

export function squeezeBottle(s,x,y,z,c,cap){
  s.rod([x,y,z],[x,y+.184,z],.036,c,.033);
  s.rod([x,y+.184,z],[x,y+.205,z],.034,c,.021);
  s.rod([x,y+.205,z],[x,y+.219,z],.023,cap);
  s.rod([x,y+.219,z],[x,y+.267,z],.012,cap,.003);
}

function service(s,m,lit,meat,style){
  // The meat spit, heat elements and drip catcher, with a second plate
  // that the cook can reach from behind the hatch.
  const spit=.807;
  m.box(spit,1.411,.157,.473,.838,.074,steel);
  for(let i=0;i<7;i++)lit.box(spit,1.142+.093*i,.211,.308,.037,.039,i%2?0xd64b20:0xff8432);
  for(const x of [.571,1.039])m.box(x,1.393,.272,.019,.8,.225,chrome);
  m.rod([spit,.99,.438],[spit,1.896,.438],.016,chrome);
  m.rod([spit,1,.438],[spit,1.037,.438],.184,steel,.207,20);
  m.box(spit,1.868,.319,.081,.06,.337,trim);
  for(let j=0;j<38;j++){
    const r=.076+j*.00255+Math.cos(j*7.2)*.007;
    const x=.005*Math.sin(j)+.006*Math.sin(j*.3),z=.009*Math.cos(j*.78);
    meat.rod([x,1.09+j*.016,z],[x*.92,1.109+j*.016,z*.95],
      r,[0x9b542a,0x8b4421,0xbf7341,0x65351c][j%4],r+.003,14);
  }
  meat.oval(0,1.728,-.007,.14,.059,.137,0xcba66a);
  meat.oval(.032,1.761,-.007,.083,.06,.082,0xb73516);
  // Condiments, little stacks of takeaway pans and refrigerated drinks.
  for(let j=0;j<3;j++)squeezeBottle(s,.248+j*.105,1.008,.752,[0xf0e7c7,0xc33012,0x648624][j],[red,red,0xfdf2cd][j]);
  for(let i=0;i<10;i++)m.rod([-.907,1.01+i*.008,.668],[-.907,1.032+i*.008,.668],.087,chrome,.102,16);
  for(let i=0;i<6;i++){
    const x=-.843+i*.149;
    s.rod([x,1.704,-.535],[x,1.88,-.535],.047,[red,0x20793c,0x0c4991,0xbb2d20][i%4]);
    for(let j=0;j<3;j++)s.rod([x,1.76+j*.013,-.535],[x,1.764+j*.013,-.535],.0478,0xffefd6);
    m.rod([x,1.873,-.535],[x,1.884,-.535],.046,chrome);
  }
  m.box(-.46,1.673,-.53,1.01,.055,.202,chrome);
  for(let i=0;i<5;i++){
    const x=-.959+i*.097;
    s.rod([x,1.006,.072],[x,1.215,.072],.043,0xaddce6,.039);
    s.rod([x,1.06,.072],[x,1.121,.072],.043,0x296ca5);
    s.rod([x,1.215,.072],[x,1.254,.072],.026,0xe4e2dd,.021);
  }
  s.box(-.524,1.03,.399,.803,.056,.399,0x272725);
  m.box(-.524,1.082,.209,.809,.086,.013,steel);
  for(const x of [-.924,-.127])m.box(x,1.077,.402,.012,.077,.397,chrome);
  for(let i=0;i<67;i++){
    const x=-.882+(i%12)*.061+Math.sin(i*13)*.012;
    const z=.249+Math.floor(i/12)*.057+Math.cos(i*4)*.019;
    const col=x>-.52?[0xc57328,0xeb9833,0xad461b]:[0x68341b,0xa1592a,0x452413];
    s.oval(x,1.074+.016*Math.cos(i*3.1),z,.029,.021,.027,col[(i+style)%3],i*.219,0,.19,5);
  }
  for(let i=0;i<3;i++){
    const x=.018+i*.179;
    m.box(x,1.025,.482,.173,.092,.298,chrome);
    s.box(x,1.072,.482,.151,.009,.275,[0xe5ad38,0x7eaa37,0xae2c1e][i]);
    for(let k=0;k<9;k++)s.oval(x+Math.cos(k*12.2)*.039,1.08,.384+k*.022,.024,.009,.021,[0xffd063,0xafd44f,0xe45d31][i],k*1.76,0,.2,5);
  }
  // Tongs and a stack of folded paper napkins by the till.
  for(const side of [-1,1]){
    m.rod([-.69,1.03,.8],[-.36,1.025,.8+side*.042],.009,chrome,.014);
    m.oval(-.354,1.025,.8+side*.042,.041,.013,.022,chrome,0,0,0,7);
  }
  for(let i=0;i<5;i++)s.box(-1.182,1.012+i*.01,.816,.19,.01,.127,0xf7ece1,i*.03);
  m.wire([[.83,1.019,.82],[.617,.976,.792],[.837,.792,.716],[1.131,.62,.72],[1.389,.641,.699]],.006,rubber);
  m.box(.902,1.066,.828,.139,.107,.103,0x232427,0,-.233);
  lit.box(.902,1.085,.888,.104,.051,.008,0x46b4b6,0,-.233);
}
export function halalCart(style){
  const group=new T.Group(),shell=new MarketShape(),metal=new MarketShape(),light=new MarketShape();
  truck(shell,metal,light,style);
  const meat=new MarketShape();
  service(shell,metal,light,meat,style);
  const rotisserie=meat.build(group,'Rotisserie');
  rotisserie.position.set(.807,0,.438);
  shell.build(group,'Paint, food and canvas',{side:T.DoubleSide});
  brush(metal.build(group,'Folded stainless steel',{metalness:.52,roughness:.42}));
  const lamps=light.build(group,'Grill elements and lamps');
  // Warm the element, keeping the awning lights white and the card reader blue.
  lamps.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance *= diffuseColor.rgb;');
  };
  lamps.material.emissive.setHex(0xfff6da);
  lamps.material.emissiveIntensity=2.3;
  lamps.castShadow=false;
  return group;
}
export function dressCart(group,place){
  halalSigns(group,place);
}
