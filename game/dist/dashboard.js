import {streetDistance} from './street-distance.js';
import * as THREE from './vendor/three.module.min.js';
import {cluster,consoleFace} from './car-interior.js';
import {advanceEngine} from './engine-motion.js';
import {effectiveHeadlights} from './vehicle-lights.js';
import {MPS_PER_MPH} from './vehicle-performance.js';

// One dynamic atlas powers two pieces of glass. Only the current seat
// view owns a texture. The solid controls remain in the exterior view.
const width=1024,height=256,split=608;
function lenses(){
  const pos=[],uv=[],indices=[];
  for(const [face,x0,x1] of [[cluster,0,split],[consoleFace,split,width]]){
    const {x,y,z,w,h,tilt}=face,start=pos.length/3;
    const t=(x1-x0)*h/w;
    for(const [i,j] of [[1,-1],[-1,-1],[1,1],[-1,1]]){
      const v=new THREE.Vector3(i*w/2,j*h/2,-.011);
      v.applyAxisAngle(new THREE.Vector3(1,0,0),tilt);
      pos.push(x+v.x,y+v.y,z+v.z);
      uv.push((i>0?x0+1:x1-1)/width,.5+j*t/(2*height));
    }
    indices.push(start,start+1,start+2,start+2,start+1,start+3);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices);
  return g;
}
const lensGeometry=lenses();

const white='#edf6ff',dark='#070d12',orange='#ff8546',blue='#75d7ff';
function text(c,value,x,y,size,color=white,limit=390,weight=600){
  c.fillStyle=color;
  c.font=weight+' '+size+'px Arial, sans-serif';
  c.textAlign='center';c.textBaseline='middle';
  c.fillText(value,x,y,limit);
}

function arc(c,r,from,to,color,w){
  c.strokeStyle=color;c.lineWidth=w;
  c.beginPath();c.arc(0,0,r,from,to);c.stroke();
}

function dial(c,x,y,value,max,divisions,tint,label,redline=Infinity){
  const zero=.76*Math.PI,span=1.48*Math.PI,angle=zero+span*Math.min(1,value/max);
  c.save();c.translate(x,y);
  arc(c,97,0,Math.PI*2,'#343c42',6);
  arc(c,92,zero,zero+span,'#808b92',2);
  if(redline<max)arc(c,88,zero+span*redline/max,zero+span,'#ed432c',7);
  for(let i=0;i<=divisions*4;i++){
    const v=i/(divisions*4),a=zero+span*v;
    const major=i%4===0;
    c.save();c.rotate(a);
    c.fillStyle=v*max>=redline?'#ff6154':white;
    c.fillRect(major?76:82,-1.5,major?14:8,3);c.restore();
    if(major)text(c,Math.round(max*v),63*Math.cos(a),63*Math.sin(a),15);
  }
  text(c,label,0,42,15,tint);
  c.rotate(angle);c.fillStyle='#ff6140';c.fillRect(-13,-2,97,4);
  c.fillStyle='#b0bbc5';c.beginPath();c.arc(0,0,8,0,Math.PI*2);c.fill();
  c.restore();
}

// Lower roofs place the driver's eyes farther above the wheel in
// normalized seat space. Set the readout inside the opening in the rim.
function readoutY(driver){
  return THREE.MathUtils.clamp(128+(.64/driver.scale.y-.524)*395,72,183);
}

function gauges(c,detail,car,motor,mph){
  const {gear,rpm,redline,electric,reverse}=motor;
  const {trim}=detail;
  const tint=electric?'#77f5bf':trim==='sport'?'#ff633a':trim==='heritage'?'#fddc95':blue;
  const y=readoutY(detail.driver);
  c.fillStyle=dark;c.fillRect(0,0,split,height);
  if(electric){
    const brake=Math.min(1,Math.max(0,-(car.longitudinalAcceleration||0)*Math.sign(car.speed||0)/7));
    for(const [x,amount,label,color] of [[112,brake,'DECEL',blue],[496,motor.load,'POWER',tint]]){
      for(let i=0;i<14;i++){
        c.fillStyle=i<14*amount?color:'#273035';c.fillRect(x-8-i*4,177-i*10,16+i*8,7);
      }
      text(c,label,x,207,19);
    }
  }else{
    dial(c,111,129,rpm/1000,8,8,tint,'× 1,000',redline/1000);
    dial(c,497,129,mph,trim==='sport'?200:160,8,tint,'MPH');
  }
  text(c,mph,304,y-9,79,white,143);
  text(c,'MPH',278,y+37,20,tint);
  text(c,reverse?'R':electric?'D':'D'+(gear+1),347,y+36,27,reverse?orange:white);
  if(car.braking)text(c,'BRAKE',304,y-66,17,'#ff6954');
  if(effectiveHeadlights(car)==='high')text(c,'HIGH',304,y>120?38:192,17,blue);
}

function nearbyRoads(roads,x,z){
  const result=[];
  for(const road of roads){
    for(let i=1;i<road.points.length;i++){
      const [ax,az]=road.points[i-1],[bx,bz]=road.points[i];
      if(Math.min(ax,bx)>x+355 || Math.max(ax,bx)<x-355 ||
         Math.min(az,bz)>z+355 || Math.max(az,bz)<z-355)continue;
      result.push([ax,az,bx,bz,road.width>=13]);
    }
  }
  return result;
}

function guidanceLine({guidance:g,street}){
  if(g?.arrived)return 'Arrived';
  if(g?.offRoute)return 'Recalculating';
  const next=g?.nextInstruction;
  if(!next)return street||'New York City';
  const distance=g.distanceToInstruction>6?streetDistance(g.distanceToInstruction):'now';
  const label={left:'Left',right:'Right',uturn:'U-turn',continue:'Ahead',arrive:'Arrive'}[next.kind]||'Ahead';
  return label+'  '+distance+'   '+(next.roadName||'');
}

function navigation(c,view,car,data,heritage){
  const {route,clock,night,street}=data;
  c.save();c.translate(split,0);
  const w=width-split,center=w/2;
  c.beginPath();c.rect(0,0,w,height);c.clip();
  if(heritage){
    c.fillStyle='#061712';c.fillRect(0,0,w,height);
    text(c,clock,center,75,43,'#b2f6ab');
    text(c,street,center,132,33,'#95dc9a',w-38,400);
    if(route)text(c,guidanceLine(data),center,191,25,'#fbeeb8');
    c.restore();return;
  }
  const {x,z,angle}=car;
  if(data.roads!==view.roads || Math.hypot(view.cx-x,view.cz-z)>72){
    view.near=nearbyRoads(data.roads,x,z);
    view.cx=x;view.cz=z;view.roads=data.roads;
  }
  c.fillStyle=night?'#0d1c27':'#293843';c.fillRect(0,0,w,height);
  // Heading up. +X is left in car space and +Z is forward.
  c.save();c.translate(center,156);c.rotate(angle);c.scale(-1,-1);c.translate(-x,-z);
  c.lineCap='round';c.lineJoin='round';
  for(const major of [false,true]){
    c.beginPath();
    for(const [ax,az,bx,bz,main] of view.near)if(major===main){c.moveTo(ax,az);c.lineTo(bx,bz);}
    c.lineWidth=major?12:7;c.strokeStyle=major?'#98acbb':night?'#364955':'#657783';c.stroke();
  }
  if(route?.points?.length){
    const points=route.points;
    c.beginPath();
    c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    c.lineWidth=11;c.strokeStyle='#2ce9ec';c.stroke();
    c.fillStyle=orange;c.beginPath();c.arc(...points.at(-1),11,0,Math.PI*2);c.fill();
  }
  c.restore();
  c.fillStyle=orange;c.strokeStyle=dark;c.lineWidth=4;
  c.beginPath();c.moveTo(center,131);c.lineTo(center+15,169);
  c.lineTo(center,163);c.lineTo(center-15,169);c.closePath();c.fill();c.stroke();
  c.fillStyle=dark;c.fillRect(0,0,w,51);c.fillRect(0,199,w,57);
  text(c,clock,w-74,33,23,white,127);
  text(c,route?street:'NEW YORK',121,33,21,blue,211);
  text(c,guidanceLine(data),center,222,29,white,w-24);
  c.restore();
}

function openPanel(detail){
  const canvas=globalThis.document?.createElement('canvas');
  if(!canvas)return null;
  canvas.width=width;canvas.height=height;
  const c=canvas.getContext('2d');
  if(!c)return null;
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
  const material=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});
  const mesh=new THREE.Mesh(lensGeometry,material);
  mesh.name='Driver instruments';
  detail.steeringWheel.parent.add(mesh);
  return {mesh,c,elapsed:1,near:[]};
}

export function closePanel(detail){
  const panel=detail.panel;
  if(!panel)return;
  panel.mesh.removeFromParent();
  panel.mesh.material.map.dispose();panel.mesh.material.dispose();
  detail.panel=null;
}

export function updatePanel(detail,car,dt,data){
  if(!data || car.destroyed || car.burningSince!=null){
    closePanel(detail);return;
  }
  const view=detail.panel??=openPanel(detail);
  if(!view)return;
  // Fade the backlight on the existing texture as the head crosses the
  // door. The outside camera only needs a snapshot through tinted glass.
  const power=data.power??1;
  view.mesh.material.color.setScalar((data.night?.58:1)*power);
  if(data.outside && view.snapshot===Boolean(data.night))return;
  view.snapshot=data.outside?Boolean(data.night):null;
  const motor=car.controlled && car._motor || (view.traffic=advanceEngine(view.traffic,car,0,dt));
  view.elapsed+=dt;
  if(view.elapsed<1/18 && view.route===data.route && view.roads===data.roads)return;
  view.elapsed=0;
  const mph=Math.round(Math.abs(car.speed||0)/MPS_PER_MPH);
  const key=[mph,motor.gear,motor.reverse,Math.round(motor.rpm/35),car.braking,effectiveHeadlights(car),
    motor.electric && Math.round(motor.load*14),motor.electric && Math.round(car.longitudinalAcceleration||0),
    Math.round(car.x),Math.round(car.z),Math.round(car.angle*100),data.night,data.street,data.clock,
    data.guidance?.nextInstruction?.kind,Math.round(data.guidance?.distanceToInstruction||0)].join('/');
  if(key===view.key && view.route===data.route && view.roads===data.roads)return;
  view.key=key;view.route=data.route;
  const classic=detail.trim==='heritage';
  if(classic)view.roads=data.roads;
  gauges(view.c,detail,car,motor,mph);
  navigation(view.c,view,car,data,classic);
  view.mesh.material.map.needsUpdate=true;
}
