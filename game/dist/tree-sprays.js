import * as THREE from './vendor/three.module.min.js';
import { shared } from './gfx-common.js';

const Y = new THREE.Vector3(0,1,0);
export const BRANCH_LIMIT = 88;
export const BRANCH_RANGE = 88;

// A crown is centred on the top of the street-tree trunk. Local horizontal
// units are crown radii, vertical units half the measured or inferred crown.
// The same forked branch network is instanced with each tree's proportions.
export function treeSprays() {
  let seed=179;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const wood=[], leaves=[], normals=[], colors=[], uv=[], indices=[], flexibility=[];
  const offset = (a,rise,angle,length) => new THREE.Vector3(a.x+length*Math.cos(angle),a.y+rise,a.z+length*Math.sin(angle));
  function limb(a,b,radius,tip) {
    const dir=b.clone().sub(a).normalize(), cross=new THREE.Vector3().crossVectors(dir,Y).normalize();
    const other=new THREE.Vector3().crossVectors(dir,cross);
    const at=(origin,r,k)=>origin.clone().addScaledVector(cross,r*Math.cos(k)).addScaledVector(other,r*Math.sin(k));
    for (let i=0; i<5; i++) {
      const k=i*Math.PI*.4, next=(i+1)*Math.PI*.4;
      const p=at(a,radius,k), q=at(a,radius,next), r=at(b,tip,k), s=at(b,tip,next);
      for(const point of [p,q,r,q,s,r]) wood.push(point.x,point.y,point.z);
    }
  }
  function spray(base,angle,reach,rise,width,tile) {
    // Curl the spray into a shallow V. Its root is anchored to a fork, and
    // only the tip receives the high frequency part of the wind.
    const first=leaves.length/3;
    const outer=offset(base,rise,angle,reach), bend=(random()-.48)*.18;
    const shade=.64+random()*.36;
    const growth=outer.clone().sub(base).normalize();
    const across=new THREE.Vector3(-Math.sin(angle),bend*3,Math.cos(angle)).normalize();
    const n=new THREE.Vector3().crossVectors(across,growth).normalize();
    for(let row=0;row<2;row++) for(let column=-1;column<=1;column++) {
      const p=(row ? outer : base).clone().addScaledVector(across,width*column*.5);
      p.addScaledVector(n,column===0 ? 0 : bend);
      const normal=new THREE.Vector3(p.x,p.y+.63,p.z).normalize().addScaledVector(n,.17).normalize();
      const lighting=shade*(.63+.53*row)*(.71+.32*THREE.MathUtils.clamp(p.y+.36,0,1));
      leaves.push(p.x,p.y,p.z);normals.push(normal.x,normal.y,normal.z);
      colors.push(lighting*.88,lighting,lighting*1.05);
      flexibility.push(row,Math.atan2(base.z,base.x)+base.y*3);
      uv.push(((tile%2)+.5+column*.484)*.5,(1-Math.floor(tile/2)+.016+.968*row)*.5);
    }
    indices.push(first,first+1,first+3,first+3,first+1,first+4,
      first+1,first+2,first+4,first+4,first+2,first+5);
  }

  for (let i=0;i<15;i++) {
    const angle=i*2.39996+random()*.38, level=i/14;
    const base=new THREE.Vector3(0,-.84+.81*level,0);
    const reach=.58-.43*Math.pow(level,2)+.11*random();
    const fork=offset(base,.27+.13*random(),angle,reach*.54);
    const tip=offset(fork,.11+random()*.16+.21*level,angle+random()*.56-.28,reach*.46);
    limb(base,fork,.042-level*.012,.021);
    limb(fork,tip,.022,.011);
    for(let k=-1;k<=1;k++) {
      const bearing=angle+k*(.69+.17*random()), root=k===0 ? tip : fork;
      const branch=offset(root,.11*random(),bearing,k===0?.069:.21);
      limb(root,branch,.011,.004);
      const tilt=(level-.45)*.61+random()*.14;
      for(let j=0;j<2;j++) {
        const a=bearing-.48+j*.94;
        spray(branch,a,.31+.17*random(),tilt+.21*j,.48+random()*.25,Math.floor(random()*4));
      }
    }
  }
  const limbs=new THREE.BufferGeometry(), foliage=new THREE.BufferGeometry();
  limbs.setAttribute('position',new THREE.Float32BufferAttribute(wood,3));
  limbs.computeVertexNormals(); limbs.computeBoundingSphere();
  foliage.setAttribute('position',new THREE.Float32BufferAttribute(leaves,3));
  foliage.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  foliage.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  foliage.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  foliage.setAttribute('aFlex',new THREE.Float32BufferAttribute(flexibility,2));
  foliage.setIndex(indices); foliage.computeBoundingSphere();
  return {limbs,foliage};
}

function bend(shader) {
  shader.uniforms.uBranchClock=shared.uNycTime;
  shader.vertexShader=`attribute vec2 aFlex;
    uniform float uBranchClock;
    `+shader.vertexShader.replace('#include <begin_vertex>',/* glsl */`
    #include <begin_vertex>
    float phase = dot(instanceMatrix[3].xz,vec2(.085,.048));
    float gust = sin(phase - uBranchClock*1.28 + position.y*.52);
    float twitch = sin(aFlex.y*1.83 + uBranchClock*3.6 + phase*2.);
    vec2 wind = vec2(.88,.47);
    vec2 localWind = vec2(dot(normalize(instanceMatrix[0].xz),wind),dot(normalize(instanceMatrix[2].xz),wind));
    transformed.xz += localWind * (.038*gust+.016*twitch)*aFlex.x;
    transformed.y += .013 * twitch * aFlex.x;`);
}

export function createStreetBranches(group,barkMaterial,onLoaded) {
  const {limbs,foliage}=treeSprays();
  let ready=false, disposed=false;
  const url=new URL('./assets/materials/canopy.webp',import.meta.url);
  const map=new THREE.TextureLoader().load(url.href,()=>{
    if(!disposed) { ready=true; onLoaded(); }
  },undefined,()=>{ ready=false; });
  map.name='Summer leaves'; map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=2;
  const leaves=new THREE.MeshStandardMaterial({map,vertexColors:true,side:THREE.DoubleSide,alphaTest:.38,roughness:.94});
  leaves.name='Leaf clusters';
  leaves.shadowSide=THREE.DoubleSide;
  leaves.onBeforeCompile=shader=>{
    bend(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',/* glsl */`
      #include <emissivemap_fragment>
      // Normals follow the crown envelope on both faces of a thin spray.
      normal *= faceDirection;
      // At night, little of the light cast down by the lamp head passes
      // through the layers above a leaf. Keep the interior of the tree dark.
      float luma=dot(diffuseColor.rgb,vec3(.24,.7,.06));
      diffuseColor.rgb=mix(diffuseColor.rgb,
        mix(diffuseColor.rgb,vec3(luma),.31)*vec3(.45,.42,.52),uNycNight);
      float backlight = pow(max(0., dot(-normalize(vViewPosition)*mat3(viewMatrix),uNycSunDir)),4.);
      totalEmissiveRadiance += diffuseColor.rgb * uNycKeyColor * (.035*backlight);
    `);
  };
  const depth=new THREE.MeshDepthMaterial({map,alphaTest:.38,depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide});
  depth.onBeforeCompile=bend;
  const wood=new THREE.InstancedMesh(limbs,barkMaterial,BRANCH_LIMIT);
  const sprays=new THREE.InstancedMesh(foliage,leaves,BRANCH_LIMIT);
  wood.name='Street tree branches'; sprays.name='Street leaf clusters';
  sprays.customDepthMaterial=depth;
  const meshes=[wood,sprays];
  for(const mesh of meshes) {
    mesh.count=0; mesh.frustumCulled=false; mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  }
  return {
    get ready(){return ready;},
    meshes,
    set(i,matrix,tint) {
      wood.setMatrixAt(i,matrix);sprays.setMatrixAt(i,matrix);sprays.setColorAt(i,tint);
    },
    finish(count) {
      for (const mesh of meshes) {
        mesh.count=count;mesh.instanceMatrix.needsUpdate=true;
        if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      }
    },
    dispose() {
      disposed=true;
      for(const mesh of meshes){mesh.removeFromParent();mesh.geometry.dispose();mesh.dispose();}
      leaves.dispose();depth.dispose();map.dispose();
    },
  };
}
