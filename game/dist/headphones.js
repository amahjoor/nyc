import {BufferGeometry,Color,CylinderGeometry,Float32BufferAttribute,TorusGeometry,Vector3,Matrix4,Quaternion} from './vendor/three.module.min.js';
import {qinv,qmul,qrot} from './body.js';
import {limbFit} from './limb-fit.js';

// The ear pads, shells and band share a draw. The resting span is 16 cm
// between the inner edges of the cushions, with the arch 14 cm above.
export function headphones(){
  const position=[],normal=[],colors=[],index=[];
  function add(g,c){
    const {position:p,normal:n}=g.attributes,tone=new Color(c);
    const start=position.length/3;
    for(let i=0;i<p.count;i++){
      position.push(p.getX(i),p.getY(i),p.getZ(i));
      normal.push(n.getX(i),n.getY(i),n.getZ(i));
      colors.push(tone.r,tone.g,tone.b);
    }
    for(const i of g.index.array)index.push(start+i);
    g.dispose();
  }
  const black=0x211f23,gold=0xd8ab66;
  for(const s of [-1,1]){
    add(new TorusGeometry(.037,.014,8,20).rotateY(Math.PI/2).translate(.091*s,0,0),black);
    for(const [x,r,w,c] of [[.105,.05,.014,0x313138],[.114,.046,.006,gold],[.121,.042,.01,black],[.127,.016,.003,gold]]){
      add(new CylinderGeometry(r,r,w,20).rotateZ(Math.PI/2).translate(x*s,0,0),c);
    }
    add(new CylinderGeometry(.009,.009,.089,8).translate(.103*s,.067,0),black);
  }
  add(new TorusGeometry(.103,.009,7,32,Math.PI).scale(1,1.07,1.74).translate(0,.056,0),black);
  add(new TorusGeometry(.107,.003,5,32,Math.PI).scale(1,1.07,1).translate(0,.056,.013),gold);
  const g=new BufferGeometry();
  for(const [key,array] of [['position',position],['normal',normal],['color',colors]])g.setAttribute(key,new Float32BufferAttribute(array,3));
  g.setIndex(index);
  return [[g,0xffffff]];
}

// Use each head's measured ear lobes and crown so the band follows the
// skull through a nod. The mesh remains rigid, even during a turn.
export function monitorFit(entry,pose,matrix,props){
  if(!entry.ears)return;
  const {rig,crown,ears:[left,right]}=entry;
  const id=rig.index.get('Head'),joint=limbFit(rig,pose).frame(id),bind=rig.bind[id];
  const mid=left.map((x,i)=>(x+right[i])*.5);
  const width=Math.abs(left[0]-right[0])+.012;
  mid[1]+=.026;
  const delta=qmul(joint.q,qinv(bind.q));
  const p=joint.p.add(new Vector3(...qrot(delta,mid.map((a,i)=>a-bind.p[i])))).applyMatrix4(matrix);
  const size=new Vector3(width/.16,(crown[1]-mid[1]+.012)/.166,1).multiplyScalar(new Vector3().setFromMatrixScale(matrix).x);
  const orientation=new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(matrix));
  props.add('monitors',p,0,orientation.multiply(new Quaternion().fromArray(delta)),null,size);
}
