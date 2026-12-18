import {Vector3,Quaternion,Matrix4} from './vendor/three.module.min.js';
import {Parts} from './transport-models.js';
import {steeringGrip,shapeDigit} from './hand-poses.js';

// In the right wrist frame +Y runs along the fingers and +Z runs up
// toward the index knuckle. Centre the prop in the curled hand.
const front=new Vector3(.03,.982,-.184).normalize();
const up=new Vector3(-.042,.185,.982).normalize();
const side=new Vector3().crossVectors(up,front).normalize();
up.crossVectors(front,side);
const mount=new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(side,up,front));
const grips=new WeakMap();

export function sidearmGrip(rig){
  if(!grips.has(rig)){
    const hold=steeringGrip(rig,'r',.2);
    const at=new Vector3().fromArray(hold.offset).addScaledVector(up,.056).addScaledVector(front,.009);
    const contact=points=>points.map(p=>new Vector3(...p).applyQuaternion(mount).add(at).toArray());
    const rotations=hold.rotations.map(([i,q])=>[i,q.slice()]);
    shapeDigit(rig,rotations,'r','index',contact([[-.028,-.023,.028],[-.015,-.022,.045],[.003,-.021,.036]]));
    shapeDigit(rig,rotations,'r','thumb',contact([[.019,-.054,-.039],[.024,-.033,-.02],[.022,-.023,.012]]));
    grips.set(rig,{at,rotations});
  }
  return grips.get(rig);
}

// Shared by the street, dashboard and network avatars. One batch with
// vertex tint so the bevels and the back of the slide read in silhouette.
export function createGun(body){
  const hand=body.bones.find(b=>b.name==='hand_r');
  if(!hand)return null;
  const parts=new Parts(),matte=0x25292d,black=0x131719,graphite=0x454e59,edge=0x67717b;
  const corners=[[1,.19],[1,.78],[.77,1],[-.77,1],[-1,.78],[-1,.19],[-.8,0],[.8,0]];
  parts.loft([[-.036,.015,.012,.041],[-.03,.018,.009,.044],[.151,.018,.009,.044],
    [.178,.015,.012,.041]],corners,graphite);
  parts.box([0,.026,-.036],[.023,.024,.003],matte);
  parts.box([0,.003,.059],[.037,.022,.184],matte);
  parts.box([0,-.054,-.009],[.034,.111,.047],matte,[.19,0,0]);
  parts.box([0,-.107,-.02],[.037,.009,.052],black,[.19,0,0]);
  for(const s of [-1,1]){
    parts.box([s*.017,-.061,-.011],[.003,.071,.036],black,[.19,0,0]);
    parts.box([s*.018,-.002,.007],[.005,.007,.03],edge);
    for(let k=0;k<7;k++)parts.box([s*.018,.027,-.024+.005*k],[.002,.021,.002],matte,[.18,0,0]);
    parts.box([s*.01,.046,-.014],[.008,.011,.016],black);
    parts.box([s*.009,.048,-.022],[.003,.003,.001],0xbac8ae);
  }
  parts.box([0,.046,.152],[.005,.011,.016],matte);
  parts.box([0,.048,.144],[.003,.004,.001],0xe7b275);
  parts.box([0,-.033,.04],[.012,.006,.052],matte);
  parts.box([0,-.02,.064],[.012,.029,.006],matte,[-.12,0,0]);
  parts.box([0,-.016,.033],[.008,.017,.006],edge,[-.28,0,0]);
  parts.rod([0,.025,.177],[0,.025,.184],.011,edge);
  parts.rod([0,.025,.184],[0,.025,.185],.008,black);
  const gun=parts.finish();
  gun.name='Held pistol';
  gun.quaternion.copy(mount);
  gun.position.copy(sidearmGrip(body.rig).at);
  gun.traverse(part=>{
    part.layers.mask=hand.layers.mask;
    if(part.material)part.material=part.material.clone();
  });
  gun.visible=false;
  hand.add(gun);
  return gun;
}
