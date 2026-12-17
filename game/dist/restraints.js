import {InstancedMesh,MeshStandardMaterial,TorusGeometry,Matrix4,Quaternion,Vector3} from './vendor/three.module.min.js';

const ring=.045,links=5;
const axis=new Vector3(0,0,1),turn=new Vector3(1,0,0);
const line=new Vector3(),along=new Vector3(),pivot=new Vector3();
const left=new Vector3(),right=new Vector3(),q=new Quaternion(),roll=new Quaternion();
const scale=new Vector3(),matrix=new Matrix4();

// Two wrist bands and a flexible row of interlocking links, in one draw.
// Work in the avatar's frame so the cuffs follow both hands as they turn.
export function updateRestraints(body,on){
  if(!on){
    if(body.restraints)body.restraints.visible=false;
    return;
  }
  const {mesh,rig,bones}=body;
  if(!body.restraints){
    const metal=new MeshStandardMaterial({color:0xbcc4ca,metalness:.41,roughness:.29});
    const cuffs=body.restraints=new InstancedMesh(new TorusGeometry(1,.175,6,16),metal,2+links);
    cuffs.name='Wrist restraints';
    cuffs.layers.mask=mesh.layers.mask;
    cuffs.frustumCulled=false;
    mesh.add(cuffs);
  }
  const cuffs=body.restraints;
  function band(side,p,index){
    mesh.worldToLocal(bones[rig.index.get('hand_'+side)].getWorldPosition(p));
    mesh.worldToLocal(bones[rig.index.get('lowerarm_'+side)].getWorldPosition(along));
    along.sub(p).normalize();
    p.addScaledVector(along,.024);
    q.setFromUnitVectors(axis,along);
    cuffs.setMatrixAt(index,matrix.compose(p,q,scale.set(ring,ring,ring*1.56)));
  }
  band('l',left,0);band('r',right,1);
  line.subVectors(right,left);
  const span=line.length();
  cuffs.visible=span<.335 && span>.07;
  if(!cuffs.visible)return;
  line.normalize();
  q.setFromUnitVectors(turn,line);
  const step=Math.max(.006,(span-2*ring)/links);
  for(let i=0;i<links;i++){
    const t=(i+.5)/links;
    pivot.copy(left).addScaledVector(line,ring+(i+.5)*step);
    pivot.y-=.009*Math.sin(Math.PI*t);
    roll.setFromAxisAngle(turn,i%2?Math.PI*.5:0).premultiply(q);
    cuffs.setMatrixAt(i+2,matrix.compose(pivot,roll,scale.set(step*.66,.009,.011)));
  }
  cuffs.instanceMatrix.needsUpdate=true;
}

export function disposeRestraints(body){
  const cuffs=body.restraints;
  if(!cuffs)return;
  cuffs.removeFromParent();
  cuffs.dispose();
  cuffs.geometry.dispose();
  cuffs.material.dispose();
  body.restraints=null;
}
