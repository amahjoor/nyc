import * as THREE from './vendor/three.module.min.js';

const silver=0xdce4d9;
const ring=(x,y)=>[Math.cos(x),Math.sin(x)*y];

// A one-metre, mouth-anchored fish. The differences in profile, stripe
// pattern, fin shape and eye placement survive even at tackle scale.
export function createHarborFish(species){
  const {id,color}=species;
  const flat=id==='fluke',bottom=id==='toadfish',deep=id==='scup'||id==='tautog';
  const model=new THREE.Group();model.name=species.name;
  const back=new THREE.Color(color),belly=new THREE.Color(flat?0xcaba92:silver);
  const depth=flat ? .033:deep ? .183:bottom ? .114:.125;
  const width=flat ? .216:bottom ? .146:deep ? .089:.077;
  const points=[],edges=[],tints=[];
  const rows=32,sides=40;
  function thickness(t){
    const profile=Math.max(0,Math.sin(Math.PI*t))**(bottom ? .49:.65);
    return .13+.85*profile*(1.26-t*(bottom?1.14:.66));
  }
  for(let i=0;i<=rows;i++){
    const t=i/rows,shape=thickness(t);
    for(let j=0;j<sides;j++){
      const [x,y]=ring(j*Math.PI*2/sides,1);
      const h=depth*y*shape;
      points.push(width*x*shape,h+.015*Math.sin(t*Math.PI),-.83*t);
      const tint=back.clone().lerp(belly,THREE.MathUtils.smoothstep(-y+.38,0,1));
      const stripes=id==='striper' && t>.24 && t<.91 && y>-.58 && y<.64 && j%2===0;
      const bars=(id==='tautog'||id==='perch') && y>-.24 && Math.sin(42*t+2*y)>.67;
      const speckled=flat || bottom || id==='weakfish';
      const spots=speckled && y>0 && Math.sin(26*t+6*x)*Math.cos(18*x-6*t)>.53;
      tint.multiplyScalar(stripes ? .25:bars ? .59:spots ? .41:1+.037*((i+j)%2));
      tints.push(tint.r,tint.g,tint.b);
      if(i){
        const a=(i-1)*sides+j,b=(i-1)*sides+(j+1)%sides;
        edges.push(a,a+sides,b,b,a+sides,b+sides);
      }
    }
  }
  const skin=new THREE.BufferGeometry();
  skin.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  skin.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
  skin.setIndex(edges);skin.computeVertexNormals();
  model.add(new THREE.Mesh(skin,new THREE.MeshStandardMaterial({vertexColors:true,metalness:.23,roughness:.32})));

  const fins=new THREE.MeshStandardMaterial({color:back.clone().multiplyScalar(.83),side:THREE.DoubleSide,roughness:.38});
  const eyeBall=new THREE.SphereGeometry(1,12,8);
  const eyeMaterials=[new THREE.MeshStandardMaterial({color:0xe2c477}),new THREE.MeshStandardMaterial({color:0x101617})];
  for(const d of [-1,1]){
    for(let k=0;k<2;k++){
      const eye=new THREE.Mesh(eyeBall,eyeMaterials[k]);
      const r=k ? .011:.019;
      if(flat)eye.position.set(d*.036,depth*.65+.01*k,-.107-.022*d);
      else eye.position.set(d*(width*thickness(.15)*.93+.009*k),depth*.28,-.124);
      eye.scale.setScalar(r);model.add(eye);
    }
  }
  function fin(parent,vertices){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices.flat(),3));
    const faces=[];
    for(let i=2;i<vertices.length;i++)faces.push(0,i-1,i);
    geometry.setIndex(faces);geometry.computeVertexNormals();
    parent.add(new THREE.Mesh(geometry,fins));
  }
  const pivot=new THREE.Group();model.add(pivot);pivot.position.z=-.77;pivot.name='Tail';
  const lobe=deep ? .136:bottom ? .073:.11;
  fin(pivot,[[0,0,.03],[0,lobe*.33,-.06],[0,lobe,-.23],[0,0,bottom?-.24:-.17],[0,-lobe,-.23],[0,-.04,-.06]]);
  if(flat)pivot.rotation.z=Math.PI/2;
  else{
    fin(model,[[0,depth*.65,-.25],[0,depth+.093,-.31],[0,depth+.015,-.47],[0,depth*.54,-.58]]);
    fin(model,[[0,depth*.48,-.51],[0,depth+.035,-.56],[0,.05,-.72]]);
  }
  for(const d of [-1,1]){
    if(flat)fin(model,[[0,0,-.45],[d*.15,0,-.14],[d*.241,.012,-.32],[d*.2,0,-.55],[d*.037,0,-.8]]);
    else fin(model,[[d*width*.86,.012,-.21],[d*width,-.035,-.26],[d*(width+.067),-.075,-.432]]);
  }
  const mouth=new THREE.Mesh(eyeBall,eyeMaterials[1]);
  mouth.scale.set(.025,.008,.012);mouth.position.z=-.004;
  model.add(mouth);
  return {model,flap(t,strength=1){
    const swing=Math.sin(t*16.5)*.51*strength;
    if(flat)pivot.rotation.x=swing;else pivot.rotation.y=swing;
  }};
}
