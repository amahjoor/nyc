// NYC DEP positions from scripts/build-curbs.mjs, sorted by easting.
// Read the little flat buffer directly. No per-point objects on city load.
import * as THREE from './vendor/three.module.min.js';
import {builder} from './metalwork.js';

export function curbPointsNear(points,x,z,radius) {
  const near=[];
  if(!points)return near;
  let lo=0,hi=points.length>>1;
  while(lo<hi){
    const mid=(lo+hi)>>1;
    if(points[2*mid]<x-radius)lo=mid+1;
    else hi=mid;
  }
  for(let i=lo*2;i<points.length&&points[i]<=x+radius;i+=2){
    const dx=points[i]-x,dz=points[i+1]-z;
    if(dx*dx+dz*dz<=radius*radius)near.push([points[i],points[i+1]]);
  }
  return near;
}

const enamel=0x292a2a, black=0x191a19, edge=0x454642, bright=0xc2c2b9, shade=0x898b87;
const metal=1, tau=2*Math.PI;

function tether(model,start,end,sag) {
  const a=new THREE.Vector3(...start),b=new THREE.Vector3(...end);
  const path=new THREE.QuadraticBezierCurve3(a,a.clone().lerp(b,.5).add(new THREE.Vector3(0,-2*sag,0)),b);
  const links=Math.round(path.getLength()/.026);
  for(let i=0;i<links;i++){
    const k=(i+.5)/links,at=path.getPointAt(k),axis=path.getTangentAt(k);
    const link=new THREE.TorusGeometry(.011,.0036,4,8);
    link.scale(1,1.48,1);
    link.rotateY(i%2?.12:1.52);
    link.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis));
    model.add(link.translate(at.x,at.y,at.z),i%3?0x605f57:0x776554,metal);
  }
}

export function hydrantModel(close) {
  const model=builder(),{rod,turn,wire}=model,n=close?24:10;
  // Cast bell, barrel, shoulder and bonnet. Y=0 lies on the paving.
  turn([[.194,-.036],[.194,.02],[.174,.033],[.171,.089],[.145,.125],[.142,.619],
    [.167,.642],[.167,.68],[.178,.696],[.178,.719],[.14,.731]],enamel,0,n);
  turn([[.177,.716],[.18,.735],[.17,.746],[.162,.798],[.141,.837],[.099,.867],[.057,.878],[0,.879]],bright,metal,n);
  rod([0,.87,0],[0,.902,0],.064,shade,metal,.063,close?16:8,true);
  rod([0,.90,0],[0,.955,0],.039,bright,metal,.036,5,true);
  if(close){
    turn([[.19,.018],[.195,.022],[.187,.028],[.17,.033]],edge);
    turn([[.143,.14],[.152,.146],[.152,.158],[.142,.164]],black);
    turn([[.145,.619],[.151,.614],[.151,.623],[.15,.631]],edge);
    turn([[.168,.677],[.181,.682],[.181,.698],[.176,.704]],black);
    turn([[.179,.705],[.181,.708],[.181,.714],[.179,.716]],edge);
    for(let i=0;i<8;i++) {
      const angle=(i+.5)*tau/8, x=Math.sin(angle),z=Math.cos(angle);
      const rib=[[.166,.741],[.163,.776],[.148,.819],[.116,.854],[.06,.873]];
      wire(rib.map(([r,y])=>[r*x,y,r*z]),.009,bright,metal,6);
      rod([x*.153,.744,z*.153],[x*.153,.767,z*.153],.017,shade,metal,.016,6,true);
      rod([x*.162,.69,z*.162],[x*.162,.654,z*.162],.016,black,metal,.015,6,true);
    }
    // Narrow remnants of a wraparound inspection sticker.
    for(const [a,span,y,c] of [[-.38,.67,.232,0xc49126],[-.31,.31,.245,0xe8d8b1],[2.4,.29,.461,0xf2edd7]]){
      const g=new THREE.CylinderGeometry(.143,.143,.048,6,1,true,a,span);
      model.add(g.translate(0,y,0),c,0);
    }
  }
  for(const side of [0,1,-1]){
    const y=side?.531:.431, r=side?.084:.117,axis=[side,0,side?0:1];
    const p=d=>[side*d,y,side?0:d];
    const cap=side?.206:.225;
    rod(p(.087),p(cap),r,enamel,0,r*.86,close?18:9);
    turn([[r*.91,-.021],[r,.002],[r,.038],[r*.85,.049],[r*.72,.057],[0,.061]],black,0,close?18:9,p(cap),axis);
    rod(p(cap+.053),p(cap+.097),.035,edge,metal,.032,5,true);
    if(close){
      turn([[r*.902,-.03],[r*.986,-.018],[r*.985,-.01],[r*.92,-.007]],edge,metal,18,p(cap),axis);
      for(let i=0;i<6;i++){
        const a=tau*i/6,off=r*Math.sin(a),lift=r*Math.cos(a);
        const q=d=>[side?side*d:off,y+lift,side?off:d];
        rod(q(cap+.006),q(cap+.035),.007,enamel,metal,.008,5,true);
      }
      const loop=new THREE.TorusGeometry(.025,.006,5,12);
      if(side)loop.rotateY(Math.PI*.5);
      model.add(loop.translate(...p(cap+.073)),0x65645c);
    }
  }
  if(close){
    tether(model,[.272,.502,0],[.08,.686,-.146],.289);
    tether(model,[-.276,.51,0],[-.156,.686,-.052],.254);
    tether(model,[.005,.405,.298],[.122,.688,.116],.259);
  }
  return model.geometry();
}

// An open cast grate with a charcoal recess underneath. The top of the
// frame clears lane paint (12 mm) and shallow drape errors. The foot
// continues into the road to keep a closed rim from a low camera.
export function catchBasinModel() {
  const model=builder(), {box,rod}=model;
  box(0,-.011,0,.958,.038,.59,0x201f1c,2);
  const rim=0x625b53;
  for(const side of [-1,1]) {
    box(0,.007,side*.27,.946,.016,.044,rim,2);
    box(side*.44,.006,0,.058,.018,.5,rim,2);
    for(const end of [-1,1]){
      box(side*.439,.016,end*.193,.034,.002,.034,0x252421,2);
      rod([side*.439,.016,end*.193],[side*.439,.019,end*.193],.012,0x79716a,2,.012,6,true);
    }
  }
  for(let i=-6;i<=6;i++) {
    const x=i*.062;
    box(x,.009,0,.025,.015,.51,i%3?0x686259:rim,2);
    box(x-.01,.016,0,.006,.002,.497,0x95897c,2);
  }
  for(const z of [-.17,0,.17])box(0,.009,z,.83,.012,z===0?.034:.019,0x504a43,2);
  return model.geometry().translate(0,.021,0);
}

export function castIron() {
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.32});
  mat.name='Chipped enamel and galvanized metal';
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vCast; varying float vGalv; attribute float finish;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      vCast=position; vGalv=finish;`);
    shader.fragmentShader=`
      varying vec3 vCast;
      varying float vGalv;
      float grit(vec3 p){
        vec3 q=fract(p*.1031);
        q+=dot(q,q.yxz+33.33);
        return fract((q.x+q.y)*q.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 p=vCast*185.;
      float fine=1.-smoothstep(.49,1.72,length(fwidth(p)));
      float grain=grit(floor(p)), fleck=grit(floor(p*.41));
      float wear=fine*smoothstep(.77,.96,.62*fleck+.38*grain);
      diffuseColor.rgb*=1.+.27*fine*(grain-.5);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.122,.082,.048),wear*(1.-.61*min(1.,vGalv)));
      diffuseColor.rgb*=.46+.54*max(smoothstep(0.,.155,vCast.y),step(1.5,vGalv));
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor+=.35*wear-.12*(1.-clamp(vGalv,0.,1.))+.11*fine*(grain-.5);`);
  };
  return mat;
}
