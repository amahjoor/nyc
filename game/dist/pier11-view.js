import * as THREE from './vendor/three.module.min.js';
import { builder } from './metalwork.js';
import { PIER_11, pierHallParts } from './pier11.js';
import { stationSigns, disposeStation } from './station-signs.js';

const zinc=0x98a8aa,steel=0x445255,white=0xeff1e9,blue=0x008fb5;
const wood=[0xad7141,0x9d653d,0xc79160,0xbe7947],pi=Math.PI;
const names=[['WALL ST  /  PIER 11','A','East River','#00b3d2'],['FERRIES','B','Brooklyn','#fe7b58'],['BOARDING','C','Manhattan','#dca346']];

function signs(m){
  const sheet=stationSigns(2048,1024);
  const way=(main,other)=>sheet.label(866,124,(ctx,w,h)=>{
    ctx.fillStyle='#112c45';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#0bb2cf';ctx.fillRect(0,0,112,h);
    ctx.fillStyle='white';ctx.font='bold 70px sans-serif';ctx.fillText(main.slice(0,1),23,86);
    ctx.font='bold 52px sans-serif';ctx.fillText(main.slice(2),137,82,426);
    ctx.fillStyle='#a8e6ec';ctx.font='bold 33px sans-serif';ctx.textAlign='right';ctx.fillText(other,w-20,75,244);
  });
  const entrance=way('↑ Wall Street','PIER 11');
  const slips=way('→ Ferries','BOARDING');
  const exit=way('↑ South Street','EXIT');
  const ticket=way('$ Tickets','INFORMATION');
  for(const [z,f] of [[5.27,entrance],[35.55,slips]]){
    m.box(0,3.04,z,4.05,.62,.11,steel);
    f(0,3.04,z-.061,3.99,.573,pi);
    exit(0,3.04,z+.061,3.99,.573);
    for(const x of [-1.69,1.69])m.rod([x,3.35,z],[x,3.66,z],.023,steel);
  }
  ticket(-.343,2.54,15,4.3,.624,-pi/2);
  for(let i=0;i<3;i++){
    const [title,slip,route,line]=names[i];
    const board=sheet.label(423,508,(ctx,w,h)=>{
      ctx.fillStyle='#0c253e';ctx.fillRect(0,0,w,h);ctx.fillStyle=line;ctx.fillRect(0,0,w,12);
      ctx.fillStyle='white';ctx.font='bold 34px sans-serif';ctx.fillText(title,24,63,w-45);
      ctx.font='bold 166px sans-serif';ctx.fillText(slip,21,222);
      ctx.font='bold 42px sans-serif';ctx.fillStyle=line;ctx.fillText(route,158,196,247);
      ctx.fillStyle='#88a8b4';ctx.fillRect(24,252,374,2);
      ctx.fillStyle='#c4d3de';ctx.font='24px sans-serif';ctx.fillText('Waiting area   ↑',24,309);
      ctx.fillText('South Street   ↓',24,352);
      ctx.fillStyle=line;ctx.beginPath();ctx.moveTo(25,439);ctx.lineTo(122,439);ctx.lineTo(197,412);ctx.lineTo(385,412);ctx.strokeStyle=line;ctx.lineWidth=9;ctx.stroke();
      for(const x of [36,113,204,283,365]){ctx.beginPath();ctx.arc(x,x<190?439:412,8,0,pi*2);ctx.fillStyle='white';ctx.fill();}
    });
    for(const sign of [-1,1])board(-2.55+sign*.138,1.315,39.6-sign*1.74*(i-1),1.677,1.79,sign*pi/2);
  }
  return sheet.build();
}

// A folded metal roof on open steel bents. The river-facing glazing is
// tilted up over the apron as a second canopy, clear of the boarding line.
export function createPierHall(){
  const root=new THREE.Group(),m=builder(),glass=builder(),light=builder();
  root.name='Wall Street • Pier 11';
  root.position.set(PIER_11.x,PIER_11.deck+.035,PIER_11.z);root.rotation.y=PIER_11.angle;
  for(const o of pierHallParts){
    const {kind,x,z,w,h,d}=o;
    if(kind==='bench'){
      const side=x < -5 ? -1 : 1;
      for(let i=0;i<7;i++)m.box(x-.265+i*.09,.456,z,.079,.059,d,wood[i%4]);
      for(let i=0;i<4;i++)m.box(x+side*(.3+i*.011),.563+i*.094,z,.041,.078,d,wood[(i+2)%4]);
      for(const a of [-1.41,-.45,.45,1.41]){
        m.box(x,.396,z+a,.73,.06,.049,steel);
        m.box(x,.2,z+a,.183,.404,.07,steel);
        m.box(x,.03,z+a,.55,.06,.124,steel);
        m.box(x+side*.35,.644,z+a,.047,.57,.045,zinc);
        m.rod([x-side*.28,.48,z+a],[x-side*.28,.66,z+a],.019,zinc);
        m.rod([x-side*.28,.66,z+a],[x+side*.34,.66,z+a],.019,zinc);
      }
    }else if(kind==='leg'||kind==='post'){
      m.rod([x,0,z],[x,h,z],w*.54,zinc,1,w*.43,10);
      m.rod([x,.015,z],[x,.41,z],w*.72,steel,1,w*.67,10,true);
      m.box(x,.054,z,.354,.108,.354,zinc);
      m.box(x,h-.084,z,.245,.224,.29,steel);
    }else if(kind==='rail'){
      for(const y of [.21,.5,.79,h])m.rod([x,y,z-d/2],[x,y,z+d/2],y===h?.041:.019,zinc);
      const n=Math.ceil(d/1.65);
      for(let i=0;i<=n;i++){
        const u=z-d/2+i*d/n;
        m.rod([x,0,u],[x,h,u],.036,zinc);m.box(x,.041,u,.135,.082,.135,steel);
      }
    }else if(kind==='tickets'){
      m.box(x,h/2,z,w-.08,h,d,steel);
      m.box(x,1.56,z,w,1.22,d-.12,0x214252);
      m.box(x-w/2-.052,.998,z,.27,.084,d-.09,zinc);
      for(let i=0;i<31;i++){
        const at=z-d/2+.164+i*.225;
        m.box(x,.5,at,w,.88,.209,i%2?zinc:0x899b9d);
        if(i%5===0)m.box(x,1.6,at,w+.037,1.134,.042,steel);
      }
      m.box(x,2.162,z,w+.15,.08,d+.083,white);
    }else if(kind==='board'){
      m.box(x,1.323,z,w,1.85,d,steel);
      for(const s of [-1,1])m.box(x,.24,z+s*2.16,.18,.5,.085,zinc);
    }else if(kind==='glass'){
      glass.box(x,h/2,z,.034,h,d,0xa4d5de);
      for(let i=0;i<=18;i++)m.box(x,1.96,z-13.2+i*26.4/18,.051,3.91,.043,steel);
      for(const y of [.11,1.16,1.24,3.1,3.83])m.box(x,y,z,.069,y<1.3?.066:.083,d,zinc);
    }
  }
  for (let i=0;i<=6;i++){
    const z=1.75+i*6.31;
    m.box(-.06,3.715,z,5.884,.161,.154,steel);
    for (const side of [-1,1]){
      const x=-.055+side*2.095;
      m.rod([x,2.795,z],[side*.86,3.72,z],.052,zinc);
      m.rod([x,3.15,z],[side*2.82,3.72,z],.042,zinc);
    }
  }
  m.box(0,3.867,20.926,5.79,.168,39.815,zinc);
  for(let i=-7;i<=7;i++){
    m.box(i*.382,3.974,20.926,.038,.062,39.815,white);
    m.box(i*.382,3.782,20.926,.352,.03,39.815,wood[(i+9)%4]);
  }
  for(const x of [-1.87,1.87]){
    light.box(x,3.592,20.89,.069,.035,39.8,0xfff2ce);
    m.box(x,3.64,20.89,.107,.076,39.8,steel);
  }
  // Long ridge, standing seams and V-shaped braces over the waiting hall.
  const ridge=-4.59;
  for(const s of [-1,1]){
    const edge=ridge+s*6.36;
    m.box(ridge+s*3.18,4.934,54.8,6.48,.16,28.78,zinc,1,0,-s*.171);
    m.box(edge,4.34,54.8,.15,.22,28.81,steel);
    light.box(edge-s*.28,4.16,54.8,.076,.045,28.51,0xfff2d4);
    for(let i=0;i<33;i++){
      const z=40.76+i*.876;
      m.box(ridge+s*3.18,5.039,z,6.47,.052,.031,white,1,0,-s*.171);
    }
    for(let i=0;i<=6;i++){
      const z=41.6+i*4.4;
      m.box(ridge+s*3.18,4.798,z,6.52,.151,.145,white,1,0,-s*.171);
      m.rod([ridge+s*5.57,3.46,z],[ridge+s*3.13,4.86,z],.044,steel);
      m.rod([ridge+s*5.57,4.18,z],[ridge,4.18,z],.039,zinc);
      m.rod([ridge+s*3.13,4.18,z],[ridge+s*3.13,4.865,z],.025,zinc);
      m.rod([ridge,4.18,z],[ridge,5.345,z],.04,steel);
    }
    for(let i=0;i<6;i++){
      const z=43.8+i*4.4;
      light.box(ridge+s*2.1,4.12,z,.235,.054,3.17,0xfff1da);
      m.box(ridge+s*2.1,4.183,z,.29,.085,3.26,steel);
    }
  }
  for(let i=0;i<6;i++){
    const z=43.8+i*4.4;
    glass.box(-11.83,3.981,z,3.25,.029,4.306,0x75afbb,0,0,.122);
    for(const off of [-2.14,0,2.14])m.box(-11.83,3.98,z+off,3.337,.083,.06,steel,0,0,.122);
  }
  m.box(-13.47,3.773,54.8,.09,.132,26.53,zinc);
  for(let i=1;i<=3;i++)m.box(2.645,.009+i*(2.53-PIER_11.deck)/4,42.94-(4-i)*.316,1.464,.02,.05,0xf0b231);
  for(let i=0;i<16;i++)m.box(-8.52,.017,2+i*2.48,.064,.016,1.58,blue);
  root.add(signs(m));
  const metal=new THREE.Mesh(m.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.51,metalness:.22}));
  metal.castShadow=metal.receiveShadow=true;
  root.add(metal,new THREE.Mesh(light.geometry(),new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false})),
    new THREE.Mesh(glass.geometry(),new THREE.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:.29,roughness:.12,depthWrite:false})));
  return root;
}

export function pierTerminal(group){
  let model;
  return {
    update(p,enabled){
      const d=(p.x+405)**2+(p.z-2233)**2;
      if(enabled && d<350**2 && !model){model=createPierHall();group.add(model);}
      if(model)model.visible=enabled && d<390**2;
      if(model && (!enabled||d>790**2)){disposeStation(model);model=null;}
    },
    dispose(){if(model)disposeStation(model);model=null;}
  };
}
