import {Mesh,DynamicDrawUsage} from './vendor/three.module.min.js';
import {roomPoint} from './room.js';
import {roomModel} from './room-model.js';
import {swingGate} from './kitchen-door.js';

const chrome=0xb7b9b6,brass=0xbc9358,edge=0x312c27,porcelain=0xd8ded8;
const timber=room=>room.finish.wood||room.finish.feature||0x633828;

export function kitchenWall(m,t,room){
  const {a,b,w,d,h,y,deep}=t;
  const trim=timber(room);
  m.box(a,b,w,d,h,y,room.wall);
  if(deep){
    m.box(a,b,w+.022,d,.132,0,trim,1);
    m.box(a,b,w+.026,d,.042,1.08,brass,5);
    return;
  }
  const inner=b+d/2,outer=b-d/2;
  m.box(a,inner,w,.015,h-.01,y,porcelain);
  for(let level=y+.194;level<3.09;level+=.194)m.box(a,inner+.008,w,.003,.004,level,0x808f8e);
  if(y===0){
    m.box(a,inner+.012,w,.024,.21,0,chrome,5);
    m.box(a,outer,w,.026,1.056,0,trim,1);
    m.box(a,outer-.016,w,.036,.121,0,edge,4);
    m.box(a,outer-.016,w,.038,.024,1.046,brass,5);
    const n=Math.floor(w/.356);
    for(let i=0;i<n;i++){
      const x=a+w*((i+.5)/n-.5);
      m.box(x,outer-.014,w/n-.023,.016,.86,.156,trim,1);
    }
  }else{
    m.box(a,b,w,d+.03,.046,y,trim,1);
    m.box(a,b,w,d+.033,.009,y+.047,brass,5);
  }
}

function leaf(m,door,sign,wood){
  const {a,b,w}=door,sw=w*.5-.021,mid=a+sign*w*.25;
  const frame=door.bar?brass:chrome,finish=door.bar?0x245451:wood;
  const jamb=a+sign*(w*.5-.014),nose=a+sign*.013;
  const panel=(height,start)=>m.box(mid,b,sw,.049,height,start,finish,1);
  panel(1.258,.044);
  panel(.437,1.694);
  // Build a round, open sight port from the ring out to the panel edges.
  const circle=(theta,r,z)=>[mid+Math.cos(theta)*r,b+z,1.498+Math.sin(theta)*r];
  const outside=(theta,z)=>circle(theta,Math.min(sw*.5/Math.abs(Math.cos(theta)),.196/Math.abs(Math.sin(theta))),z);
  const corner=Math.atan2(.196,sw*.5);
  const angles=[...Array.from({length:25},(_,i)=>i*Math.PI/12),corner,Math.PI-corner,Math.PI+corner,2*Math.PI-corner].sort((a,b)=>a-b);
  for(let i=1;i<angles.length;i++){
    const t=angles[i-1],u=angles[i];
    for(const side of [-1,1]){
      const z=side*.0245;
      m.quad(circle(t,.127,z),outside(t,z),outside(u,z),circle(u,.127,z),finish,1);
      m.rod(circle(t,.135,z),circle(u,.135,z),.012,frame,5);
    }
    m.quad(circle(t,.127,-.025),circle(t,.127,.025),circle(u,.127,.025),circle(u,.127,-.025),edge,5);
  }
  m.box(nose,b,.02,.055,2.087,.044,edge,4);
  m.box(mid,b,sw,.056,.259,.051,frame,5);
  for(const side of [-1,1]){
    const x=nose+sign*.094,z=b+side*.028;
    m.box(x,z,.122,.009,.323,.898,frame,5);
    for(const at of [.924,1.195])m.box(x,z+.006*side,.012,.005,.012,at,edge,5);
    m.box(mid,z,sw,.012,.062,.64,edge,4);
  }
  for(const at of [.23,1.76])m.rod([jamb,b,at],[jamb,b,at+.156],.027,frame,5,.027,9);
}

export function kitchenLeaves(group,room,y,material){
  const gate=room.kitchen.gate;
  const edges=[-1,1].map(sign=>{
    const m=roomModel(room,y);
    m.rigid(gate.b,()=>leaf(m,gate,sign,timber(room)));
    const [x,z]=roomPoint(room,gate.a+sign*gate.w/2,gate.b);
    const geometry=m.buildGeometry();
    geometry.computeVertexNormals();
    const mesh=new Mesh(geometry,material);
    mesh.name='Kitchen swing door';
    group.add(mesh);
    const {position,normal}=geometry.attributes;
    position.setUsage(DynamicDrawUsage);
    normal.setUsage(DynamicDrawUsage);
    geometry.computeBoundingSphere();
    geometry.boundingSphere.radius+=gate.w/2;
    const points=position.array.slice(),normals=normal.array.slice();
    // The window mask and the interior light map both read the original
    // world-space coordinates. Move vertices around the actual hinge
    // only during a swing, leaving both materials and room origin alone.
    function swing(){
      const cos=Math.cos(gate.angle),sin=-sign*m.right*Math.sin(gate.angle);
      for(let i=0;i<points.length;i+=3){
        const dx=points[i]-x,dz=points[i+2]-z;
        position.array[i]=x+dx*cos+dz*sin;
        position.array[i+2]=z+dz*cos-dx*sin;
        normal.array[i]=normals[i]*cos+normals[i+2]*sin;
        normal.array[i+2]=normals[i+2]*cos-normals[i]*sin;
      }
      position.needsUpdate=normal.needsUpdate=true;
    }
    if(gate.angle)swing();
    return {mesh,swing};
  });
  group.userData.kitchenPanels=edges.map(entry=>entry.mesh);
  return (view,dt,player)=>{
    if(swingGate(view,dt,player))for(const edge of edges)edge.swing();
  };
}
