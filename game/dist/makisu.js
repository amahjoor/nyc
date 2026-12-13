// Make the three stages of a roll share the same bamboo mat. Each slat
// stays rigid and travels its own arc length along the curl. The outer
// mat relaxes while the nori and rice keep their shape.
import {DynamicDrawUsage,Float32BufferAttribute,Mesh} from './vendor/three.module.min.js';
import {roomModel} from './room-model.js';
import {roomPoint} from './room.js';

const PI=Math.PI;
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t);
const depth=.173,low=-.102,high=low+depth,rad=depth/(PI*2);
const mat=.01,white=0xf5ead3,seaweed=0x263327,salmon=0xee7756;
const local={x:0,z:0,tx:1,tz:0,nx:0,nz:-1};

export function rollingBoard(room,y,spot,style,action,material){
  const m=roomModel(local,0);
  const parts=[],korean=style==='kimbap';
  function mark(type,s,paint){
    const start=m.mark();
    paint();
    parts.push({type,s,start,end:m.mark()});
  }
  for(let i=0;i<28;i++){
    const z=(i-13.5)*.009;
    mark('bamboo',z,()=>{
      m.rod([-.127,z,.004],[.127,z,.004],.00469,i%3?0xc99952:0xb5874c,1,.00469,6);
      for(const x of [-.102,-.044,.044,.102])m.box(x,z,.0026,.009,.0093,0,0xf6d9b1,3);
    });
  }
  const n=32;
  if(action==='slice'){
    for(let i=0;i<6;i++){
      const u=(i-2.5)*.033;
      mark('slice',u,()=>{
        const layer=(r,dx,c,tile)=>m.rod([u-dx,high,mat+rad],[u+dx,high,mat+rad],r,c,tile,r,15);
        layer(rad,.0163,seaweed,3);
        layer(rad-.002,.0165,white,8);
        layer(rad*.51,.0167,salmon,11);
      });
    }
  }else{
    for(let i=0;i<n;i++){
      const z=low+(i+.5)*depth/n;
      mark('sheet',z,()=>m.box(0,z,.194,depth/n+.0008,.002,mat,seaweed,3));
      mark('rice',z,()=>m.box(0,z,.192,depth/n+.00048,.009+.001*(i%3),mat+.002,i%2?white:0xf8efe1,8));
    }
    if(action!=='spread')mark('centre',-.058,()=>{
      m.rod([-.096,-.058,.035],[.096,-.058,.035],.013,korean?0xf6be42:salmon,11,.013,9);
      for(const s of [-1,1])m.rod([-.096,-.058+s*.012,.038],[.096,-.058+s*.012,.038],
        .0055,s===1?0x93ae47:korean?salmon:0xffb29e,8,.0055);
    });
  }
  const g=m.buildGeometry(),attr=g.attributes.position,a=attr.array,base=a.slice();
  attr.setUsage(DynamicDrawUsage);
  const pan=new Mesh(g,material),[fa,fb]=spot.face;
  const [x,z]=roomPoint(room,spot.a,spot.b);
  const across=fa+fb*(room.skew||0);
  const forward=Math.atan2(room.nx*fb-room.tx*across,room.nz*fb-room.tz*across);
  // The long strip is picked up from the well beside the board. The
  // well can be on either hand and the store can be a parallelogram.
  const [startX,startZ]=roomPoint(room,spot.a+fb*.302+fa*.051,spot.b-fa*.302+fb*.051);
  pan.frustumCulled=false;
  const state=pan.userData;
  state.ware='board';state.shape='cookware';pan.name='Cookware in use';
  state.makisu=(progress,heading=forward)=>{
    const roll=action==='roll'?ease((progress-.061)/.653):0;
    const at=low+roll*depth,opening=ease((progress-.704)/.24);
    const placing=action==='place';
    const take=placing?ease((progress-.185)/.565):1;
    const lift=placing?.134*Math.sin(Math.PI*ease((progress-.149)/.658))-.016*(1-take):0;
    const shift=(1-take)*((startX-x)*Math.cos(heading)-(startZ-z)*Math.sin(heading));
    const arrive=(1-take)*((startX-x)*Math.sin(heading)+(startZ-z)*Math.cos(heading)+.058);
    const travel=Math.max(0,at+.058);
    const made=action==='spread'?ease((progress-.048)/.881):1;
    const bend=(rad+.006)/(1-.9999*opening);
    a.set(base);
    for(const {type,s,start,end} of parts){
      if(type==='centre'){
        for(let j=start;j<end;j+=3){
          a[j]+=shift;
          a[j+1]=base[j+1]+lift;
          a[j+2]=base[j+2]+travel+arrive;
        }
        continue;
      }
      if(type==='slice'){
        const away=ease((progress-(s+.098)*4.22)/.134)*.18*s;
        for(let j=start;j<end;j+=3)a[j]=base[j]+away;
        continue;
      }
      const outer=type==='bamboo';
      const radius=outer?bend:rad;
      const angle=Math.max(0,at-s)/radius;
      const c=Math.cos(angle),sn=Math.sin(angle);
      const z0=angle>0?at-sn*radius:s, h0=(outer?.004:mat)+radius*(1-c);
      const grow=type==='rice'?ease(.54+6*(made-(s-low)/depth)):1;
      for(let j=start;j<end;j+=3){
        const output=base[j+1]-(outer?.004:mat);
        const dz=base[j+2]-s;
        a[j+1]=h0+output*c*grow-dz*sn;
        a[j+2]=z0+output*sn*grow+dz*c;
      }
    }
    // The room material expects city coordinates in the vertex stream.
    // Start from the immutable local stock on each frame so moving and
    // returning never accumulates drift in a distant part of the city.
    const cos=Math.cos(heading),sin=Math.sin(heading);
    for(let j=0;j<a.length;j+=3){
      const u=a[j],v=a[j+2];
      a[j]=x+u*cos+v*sin;
      a[j+1]+=y+spot.y;
      a[j+2]=z+v*cos-u*sin;
    }
    attr.needsUpdate=true;
    // The same fold gives both hands a changing contact point.
    const contact=Math.min(2.97,(at+.118)/bend);
    const top=.004+bend*(1-Math.cos(contact)),edge=at-bend*Math.sin(contact);
    const release=action==='roll'?ease((progress-.707)/.225):0;
    // Follow the outer face up, then keep a light hold on the completed
    // roll as the mat uncoils. Pulling with it would lead through the rice.
    return {at:edge+release*(high-edge),top:top+release*(mat+2*rad-top),lift,shift,arrive,made};
  };
  state.makisu(0);
  // Use geometric normals from the moving surface in the shader.
  g.setAttribute('normal',new Float32BufferAttribute(new Float32Array(a.length),3));
  return pan;
}
