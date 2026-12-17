import * as THREE from './vendor/three.module.min.js';
import {seeded} from './crowd.js';
import {basketballLayout} from './basketball.js';

// Perimeter, playing surface, paint, accent. Park-specific art direction
// is original. The measured footprints come from the mapped venues.
const coats=[
  ['#243e43','#437c76','#214f52','#f1b664'],
  ['#24434a','#526c78','#9c503c','#ffd394'],
  ['#45524f','#717974','#405954','#e6bd7d'],
  ['#325958','#327b77','#223e60','#e8bf69'],
  ['#3c484c','#52656a','#853e30','#e6a557'],
  ['#283e4a','#2c6080','#17394d','#eba036']
];
export const courtSeed=c=>Math.imul(Math.round(c.x*100),16777619)^Math.round(c.z*100);

function colors(court){
  if(/rucker/i.test(court.park))return ['#1c302d','#377264','#1c433e','#efc868'];
  if(/grand canal/i.test(court.park))return ['#162f43','#397e79','#214c67','#f2b760'];
  return coats[Math.abs(courtSeed(court))%coats.length];
}

export function basketballPaint(court,detail){
  const {length,width}=court,t=basketballLayout(court);
  const {side,end,hoop,lane,free,arc,arcWidth}=t;
  const [border,base,key,accent]=colors(court);
  const canvas=document.createElement('canvas'),density=detail?66:22;
  canvas.width=Math.round(density*length);canvas.height=Math.round(density*width);
  const ctx=canvas.getContext('2d');
  ctx.translate(canvas.width/2,canvas.height/2);
  ctx.scale(canvas.width/length,canvas.height/width);
  ctx.fillStyle=border;ctx.fillRect(-length/2,-width/2,length,width);
  ctx.fillStyle=base;ctx.fillRect(-end,-side,2*end,2*side);
  const line='#f2efdf',paint=detail?.051:.074;
  ctx.strokeStyle=line;ctx.lineWidth=paint;
  const path=(u,v,x,z)=>{
    ctx.beginPath();ctx.moveTo(u,v);ctx.lineTo(x,z);ctx.stroke();
  };
  const circle=(u,v,r,a=0,b=2*Math.PI)=>{
    ctx.beginPath();ctx.arc(u,v,r,a,b);ctx.stroke();
  };
  const half=Math.PI/2;
  for(const sign of t.single?[1]:[1,-1]){
    ctx.save();
    ctx.scale(sign,1);
    // A round arc centered on the hoop with straight lines to each corner.
    const offset=Math.sqrt(Math.max(0,arc*arc-arcWidth*arcWidth)),angle=Math.atan2(arcWidth,offset);
    ctx.beginPath();ctx.moveTo(end,-arcWidth);
    ctx.lineTo(hoop-offset,-arcWidth);
    ctx.arc(hoop,0,arc,Math.PI+angle,Math.PI-angle,true);
    ctx.lineTo(end,arcWidth);
    ctx.fillStyle='#15253112';ctx.fill();ctx.stroke();
    ctx.fillStyle=key;ctx.fillRect(free,-lane,end-free,lane*2);
    ctx.strokeRect(free,-lane,end-free,lane*2);
    circle(free,0,1.8288,half,3*half);
    ctx.setLineDash([.35,.29]);
    circle(free,0,1.8288,-half,half);
    ctx.setLineDash([]);
    circle(hoop,0,1.2192,half,3*half);
    for(const i of [-1,1]){
      path(hoop,1.2192*i,t.board,1.2192*i);
      const inside=lane*i,outside=(lane+.21)*i;
      for(const foot of [7,8,11,14,17])path(end-foot*.3048,inside,end-foot*.3048,outside);
      ctx.fillStyle=line;
      ctx.fillRect(end-8*.3048,inside,.3048,i*.136);
      path(end-.05,(lane+.915)*i,end-.22,(lane+.915)*i);
      if(end>8.8)path(end-8.5344,side*i,end-8.5344,(side-.65)*i);
    }
    ctx.restore();
    if(detail && length*.5-end>.57){
      ctx.save();ctx.translate(sign*(end+(length*.5-end)*.53),0);ctx.rotate(sign*half);
      ctx.fillStyle=accent;ctx.font='900 .315px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      const name=(court.park||'New York City').replace(/\s+(Basketball Courts?|Playground|Recreation Center)$/i,'').toUpperCase();
      for(const v of [-side*.52,side*.52])ctx.fillText(name,v,0,side*.76);
      ctx.restore();
    }
  }
  if(!t.single){
    path(0,-side,0,side);
    const r=Math.min(1.8288,free-1.94,hoop-arc-.11);
    if(r>.35){
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);
      ctx.fillStyle=key;ctx.fill();ctx.stroke();
      ctx.save();ctx.lineWidth=.032;ctx.strokeStyle=accent;circle(0,0,r*.895);
      // A two-tone bridge medallion at midcourt.
      const b=r*.60;
      ctx.translate(0,.11*b);
      ctx.lineWidth=.07*b;path(-b,.08*b,b,.08*b);
      for(const i of [-1,1]){
        path(i*.56*b,-.57*b,i*.56*b,.35*b);
        path(i*.41*b,-.55*b,i*.41*b,.35*b);
        path(i*.55*b,-.51*b,i*.41*b,-.51*b);
        ctx.beginPath();ctx.moveTo(i*b,.02*b);
        ctx.quadraticCurveTo(i*.71*b,-.13*b,i*.5*b,-.52*b);
        ctx.quadraticCurveTo(0,.32*b,-i*.5*b,-.52*b);ctx.stroke();
        ctx.lineWidth=.04*b;
        path(i*.20*b,-.16*b,i*.20*b,.07*b);
        path(i*.72*b,-.20*b,i*.72*b,.07*b);
      }
      path(-.53*b,.38*b,.53*b,.38*b);
      ctx.restore();
    }
  }
  ctx.strokeRect(-end,-side,2*end,2*side);
  // Roller bands, aggregate, light shoe scuffs and repaired asphalt seams.
  if(detail){
    const rand=seeded(courtSeed(court));
    for(let u=-length*.5;u<length*.5;u+=1.1){
      ctx.fillStyle=rand()<.5?'#10172206':'#ffffff05';
      ctx.fillRect(u,-width/2,1.11,width);
    }
    for(let i=0;i<length*width*25;i++){
      ctx.fillStyle=i%3?'#0b161a27':'#e6dcc438';
      ctx.fillRect((rand()-.5)*length,(rand()-.5)*width,.012+rand()*.024,.018+rand()*.01);
    }
    for(let i=0;i<245;i++){
      const u=hoop-rand()*4.6,v=(rand()-.5)*5.4,a=rand()*6.28;
      ctx.lineWidth=.009+rand()*.024;ctx.strokeStyle=i%3?'#02151727':'#efe8d521';
      circle(i%2 || t.single?u:-u,v,.12+rand()*.24,a,a+.22+rand()*.61);
    }
    ctx.lineWidth=.014;ctx.strokeStyle='#172a3080';
    for(let i=0;i<4;i++){
      const u=(rand()-.5)*length,v=(i%2?-1:1)*width/2;
      ctx.beginPath();ctx.moveTo(u,v);
      for(let j=0;j<12;j++)ctx.lineTo(u+rand()*.12+j*.047,v*(1-j*.018));
      ctx.stroke();
    }
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=detail?8:2;
  return new THREE.MeshStandardMaterial({map,roughness:.93,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
}
