import {guestInk} from './guest-ink.js';
import {markCode} from './wound-mark.js';
import {hairBendGLSL,hairGuide,hairShape,swingHair} from './hair-motion.js';
import {hipClearance} from './player-rest.js';
import {fabricFor} from './fabric-light.js';
import {hairDye,paintedShine} from './hair-tone.js';
import {scalpTint,scalpCoverage} from './scalp-shade.js';
// Somebody made by human.js as something three.js can draw and bend: the
// body and everything worn over it, each a skinned mesh of its own with its
// own picture, all hung from one skeleton.
import { PANELS, panelSkin, hangingPanels } from './drape.js';
import { limbFit } from './limb-fit.js';
import { FINISHES } from './shoe-finish.js';
import * as THREE from './vendor/three.module.min.js';
import { beardColour, fitAccessories } from './human-accessories.js';
import { decodeWardrobe } from './texture-budget.js';
import { lightHuman } from './human-light.js';
import { faceDetail } from './face-detail.js';

const loader = new THREE.TextureLoader(), crowdLoader=new THREE.ImageLoader(), pictures = new Map();
const users=new WeakMap();
// A full-resolution player texture lives separately from the reference-
// counted street version. A distant garment upgrades in place, so every
// material using it sees the same image and shared uniforms stay valid.
function loadStreetPicture(texture,record,edge){
  record.edge=edge;
  const show=(image,flipY)=>{
    if(users.get(texture)!==record || record.edge!==edge){image.close?.();return;}
    const prior=texture.image;
    // A WebGL texture's dimensions are fixed after its first upload.
    if(prior){
      texture.dispose();
      prior.close?.();
    }
    record.swatch=null;
    texture.image=image;
    texture.flipY=flipY;
    texture.needsUpdate=true;
  };
  decodeWardrobe(record.url,edge).then(image=>{
    if(image)show(image,false);
    else if(users.get(texture)===record && (!texture.image || texture.image===record.swatch) && record.edge===edge){
      crowdLoader.load(record.url,source=>show(source,true));
    }
  });
}

export function refinePicture(texture){
  const record=users.get(texture);
  if(record && record.edge<record.limit)loadStreetPicture(texture,record,record.limit);
}

/** A picture from dist/human/tex, loaded once however many people wear it. */
export function picture(name, { colour = true, base = './human/tex/', maxEdge=0, distant=false, guestStyle='', swatch=0x7c7977 } = {}) {
  if (!name) return null;
  const url = new URL(name, new URL(base, import.meta.url)).href;
  const key = maxEdge + (colour ? '/colour/' : '/data/') + guestStyle + url;
  if (!pictures.has(key)) {
    const texture = maxEdge ? new THREE.Texture() : loader.load(url,guestStyle ? map=>{map.image=guestInk(map.image,guestStyle);} : undefined);
    texture.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; texture.anisotropy = 8;
    if(maxEdge) {
      texture.name='Crowd '+name.slice(name.lastIndexOf('/')+1);
      texture.anisotropy=4;
      const record={key,count:0,url,limit:maxEdge};
      // A character can be fitted before the image decoder returns.
      // Start with the garment's dye base and a flat tangent normal so
      // that a pending sampler cannot turn the entire outfit black.
      if(typeof ImageData==='function'){
        const rgb=colour?swatch:0x8080ff;
        texture.image=record.swatch=new ImageData(new Uint8ClampedArray([rgb>>16&255,rgb>>8&255,rgb&255,255]),1,1);
        texture.needsUpdate=true;
      }
      users.set(texture,record);
      loadStreetPicture(texture,record,distant?Math.min(maxEdge,colour?192:112):maxEdge);
    }
    pictures.set(key, texture);
  }
  const texture=pictures.get(key);
  if(maxEdge){
    users.get(texture).count++;
    if(!distant)refinePicture(texture);
  }
  return texture;
}

// Outfit variants share maps. Release the resized copy when the final
// wearer leaves the cast cache, including a decode still in flight.
export function releasePicture(texture){
  const record=users.get(texture);
  if(!record||--record.count>0)return;
  users.delete(texture);
  pictures.delete(record.key);
  texture.dispose();
  texture.image?.close?.();
}

// Tints apply to the main fabric. A different ink (e.g. orange piping on a
// blue tee) and bright undyed details retain the colour from the photograph.
export const CLOTH_DYE = `
vec3 dyeCloth(vec3 texel, vec3 dye, vec4 base) {
  if (all(lessThan(abs(dye-base.rgb),vec3(.00001)))) return texel;
  float light = dot(texel, vec3(.2126,.7152,.0722));
  float relative = light * base.w;
  if (base.r < 0.) return dye * min(pow(relative,.8),2.6);
  vec3 cloth = dye * min(pow(relative,.8), 3.5);
  vec3 ink = texel / max(dot(texel,vec3(1.)),.008);
  vec3 ground = base.rgb / max(dot(base.rgb,vec3(1.)),.008);
  float accent = smoothstep(.20,.45,length(ink-ground))*smoothstep(.025,.13,max(texel.r,max(texel.g,texel.b)));
  float highlight = smoothstep(2.8,6.,relative)*smoothstep(.32,.74,light);
  return mix(cloth,texel,max(accent,highlight));
}`;

// A picture's own colour set aside, and its light and shade kept: hair of any colour from one head of hair,
// a shirt of any colour from one shirt. `amount` is how much of the picture's own colour is given up.
function tinted(material, mean = .2, amount = 1, scalp = null, local = false) {
  material.userData.tint = { value: new THREE.Vector2(amount, 1 / Math.max(.02, mean)) };
  material.onBeforeCompile = shader => {
    shader.uniforms.tint = material.userData.tint;
    if(scalp)shader.uniforms.scalp={value:hex(scalp)};
    shader.fragmentShader = (scalp?scalpCoverage+'uniform vec3 scalp;\n':'')+'uniform vec2 tint;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #ifdef USE_MAP
        vec4 sampledDiffuseColor = texture2D( map, vMapUv );
        float shade = dot( sampledDiffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) * tint.y;
        // Where the picture is as light as it is on average, the colour asked for; lighter and darker about that.
        ${local?hairDye:'vec3 keyed = diffuse * min( pow( shade, 0.8 ), 2.6 );'}
        diffuseColor.rgb = mix( sampledDiffuseColor.rgb * diffuse, keyed, tint.x );
        ${scalp?scalpTint:'diffuseColor.a *= sampledDiffuseColor.a;'}
      #endif`);
  };
  material.customProgramCacheKey = () => scalp?'taper':local?'painted-hair':'tinted';
  return material;
}

const hex = value => new THREE.Color(typeof value === 'number' ? value : value || '#ffffff');
/**
 * What each piece is made of. `look` carries the colours and pictures a design
 * chooses: { skin: picture name, tone: colour the skin is brought toward and how far,
 * hair, brows: colours, iris: picture name, colours: { 'kind/id': colour } }.
 */
export function materialFor(piece, look = {}) {
  const kind = piece.kind;
  if(kind==='trim')return new THREE.MeshStandardMaterial({vertexColors:true,roughness:.57});
  if (kind === 'skin') {
    const material = new THREE.MeshStandardMaterial({ map: picture(look.skin,{guestStyle:look.guestStyle}), roughness: .52, metalness: 0 });
    // The picture is multiplied toward the tone asked for: [r, g, b] in linear light.
    if (look.tone) material.color.setRGB(look.tone[0], look.tone[1], look.tone[2]);
    return look.skin ? faceDetail(material,picture('face-detail.webp'),look.skin==='young_lightskinned_male_diffuse2.webp',
      picture('hand-detail.png',{colour:false})) : material;
  }
  if (kind === 'eyes') return new THREE.MeshStandardMaterial({ map: picture(look.iris || 'brown_eye.webp'), roughness: .12, metalness: 0, envMapIntensity: 1.4 });
  if (kind === 'teeth') return new THREE.MeshStandardMaterial({ map: picture(piece.map), roughness: .35 });
  if (kind === 'hair') return tinted(new THREE.MeshStandardMaterial({ map: picture(piece.map), color: hex(look.hair || '#2a211c'), roughness: .86, envMapIntensity:.32, alphaTest: .32, alphaToCoverage:true, side: THREE.DoubleSide }), piece.shade,1,piece.groom && look.scalp,paintedShine(piece.id));
  if (kind === 'brows' || kind === 'lashes') {
    const material = tinted(new THREE.MeshStandardMaterial({ map: picture(piece.map), color: hex(kind === 'brows' ? look.brows || look.hair || '#2a211c' : '#120d0b'), roughness: .8, transparent: true, alphaTest: .04, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), piece.shade);
    material.polygonOffset = true; material.polygonOffsetFactor = -2; material.polygonOffsetUnits = -2;
    return material;
  }
  // Cloth and leather.
  const colour = look.colours?.[kind + '/' + piece.id];
  // A garment may say how it takes the light: waxed cotton and leather are smoother than wool, a reflective cloth is nearly metal.
  const finish = piece.finish || {};
  const material = new THREE.MeshStandardMaterial({ map: picture(piece.map), normalMap: picture(piece.normalMap, { colour: false }), roughness: finish.roughness ?? (kind === 'shoes' ? .5 : .85), metalness: finish.metalness ?? 0, side: piece.twoSided ? THREE.DoubleSide : THREE.FrontSide, alphaTest: piece.clear ? .5 : 0 });
  if (finish.sheen) { material.envMapIntensity = finish.sheen; }
  // Net and gauze let the skin show through as far as their picture says.
  if (piece.sheer) { material.transparent = true; material.alphaTest = .02; }
  if (colour) {
    material.color.copy(hex(colour));
    if (piece.dyeBase && !piece.fixedColour) {
      const base=hex(piece.dyeBase);
      material.onBeforeCompile=shader=>{
        shader.uniforms.uDyeBase={value:new THREE.Vector4(base.r,base.g,base.b,1/Math.max(.02,piece.shade))};
        shader.fragmentShader=CLOTH_DYE+'\nuniform vec4 uDyeBase;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
          vec4 fabric = texture2D(map,vMapUv);
          diffuseColor.rgb = dyeCloth(fabric.rgb,diffuseColor.rgb,uDyeBase);
          diffuseColor.a *= fabric.a;`);
      };
    } else tinted(material, piece.shade);
  }
  return material;
}

function swingingHair(mesh,guide,angles){
  const {map,alphaTest,side}=mesh.material;
  mesh.customDepthMaterial=new THREE.MeshDepthMaterial({map,alphaTest,side,depthPacking:THREE.RGBADepthPacking});
  for(const surface of [mesh.material,mesh.customDepthMaterial]){
    const compile=surface.onBeforeCompile,key=surface.customProgramCacheKey();
    surface.customProgramCacheKey=()=>key+'|swing';
    surface.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      shader.uniforms.uHairShape={value:new THREE.Vector4(...hairShape(guide))};
      shader.uniforms.uSwing={value:angles};
      shader.vertexShader=hairBendGLSL+'uniform vec4 uSwing;\n'+
        shader.vertexShader.replace('void main() {',`void main() {
          vec2 slope;
          vec3 drift=hairBend(position,uSwing,slope);`)
        .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal.y+=dot(objectNormal.xz,slope);')
        .replace('#include <skinning_vertex>','transformed+=drift;\n#include <skinning_vertex>');
    };
  }
}

// The uniform recipe is known before its wearer reaches the camera.
// Resolve exactly the same shared maps as the full rig without constructing
// a second skeleton or uploading the geometry twice.
export function outfitMaps(built){
  const textures=new Set();
  for(const piece of built.pieces){
    const material=materialFor(piece,built.look);
    if(material.map)textures.add(material.map);
    if(material.normalMap)textures.add(material.normalMap);
    material.dispose();
  }
  return textures;
}

/**
 * Returns { mesh, bones, rig, pose(local), dispose }: a group standing at the
 * origin facing +Z. `pose` takes what body-motion.js gives: each bone's turn
 * in its parent's space, and where the pelvis is.
 */
export function createHumanMesh(built, look = {}) {
  const rig = built.rig, group = new THREE.Group(); group.name = 'Person';
  rig.hipClearance=hipClearance(built);
  const bones = rig.bones.map(bone => { const made = new THREE.Bone(); made.name = bone.name; made.position.fromArray(bone.t); made.quaternion.fromArray(bone.q); return made; });
  rig.bones.forEach((bone, i) => { if (bone.parent >= 0) bones[bone.parent].add(bones[i]); });
  group.add(bones[0]);
  // The skin hangs from the pose the body was modelled in, not from the skeleton's own rest.
  const one = new THREE.Vector3(1, 1, 1), inverses = rig.bind.map(bind => new THREE.Matrix4().compose(new THREE.Vector3(...bind.p), new THREE.Quaternion(...bind.q), one).invert());
  const waist=rig.bind[rig.index.get('pelvis')].p;
  const panels=Array.from({length:rig.drape?PANELS:0},()=>{
    const pivot=new THREE.Bone();
    group.add(pivot);
    return pivot;
  });
  function hang(frames){
    panels.forEach((bone,i)=>{
      bone.position.fromArray(frames?frames[i].p:waist);
      if(frames)bone.quaternion.fromArray(frames[i].q);
      else bone.quaternion.identity();
    });
  }
  hang();
  const panelInverses=panels.map(()=>new THREE.Matrix4().makeTranslation(...waist).invert());
  const skeleton = new THREE.Skeleton(bones.concat(panels), inverses.concat(panelInverses)), meshes = [];
  const guide=hairGuide(built),hairMotion=new THREE.Vector4(0,0,0,0);
  const anchor=guide && new THREE.Vector3(...guide.root).applyMatrix4(inverses[rig.index.get('Head')]);
  const nape=new THREE.Vector3();
  let hairTime=0,swing=null;
  const face={value:0},marks={value:0},mouths=[];
  const accessories = fitAccessories(built,look,bones,inverses);
  for (const piece of built.pieces) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(piece.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(piece.normal, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(piece.uv, 2));
    if(piece.kind==='trim'){
      const colours=new Float32Array(piece.position.length);
      const inks=(piece.palette || FINISHES).map(ink=>new THREE.Color(ink));
      for(let i=0;i<piece.uv.length;i+=2){
        const j=Math.floor(piece.uv[i]*4)+4*Math.floor(piece.uv[i+1]*2);
        inks[j].toArray(colours,i/2*3);
      }
      geometry.setAttribute('color',new THREE.BufferAttribute(colours,3));
    }
    const fitted=panelSkin(rig,piece);
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(fitted.skinIndex, 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(fitted.skinWeight, 4));
    if(piece.binding)geometry.setAttribute('aBinding',new THREE.BufferAttribute(piece.binding,1,true));
    if(piece.occlusion)geometry.setAttribute('aOcclusion',new THREE.BufferAttribute(piece.occlusion,1,true));
    if(piece.meal){
      geometry.morphTargetsRelative=true;
      geometry.morphAttributes.position=piece.meal.map(a=>new THREE.BufferAttribute(a,3));
    }
    if(piece.lid)geometry.setAttribute('aLid',new THREE.BufferAttribute(piece.lid,3));
    geometry.setIndex(new THREE.BufferAttribute(piece.index, 1));
    // Some cuffs share a single row of UVs. At those vertices the baked
    // tangent is zero, so normalizing it in the vertex shader poisons the
    // bloom pass. Three's fragment tangent frame handles collapsed UVs.
    if(piece.normalMap && geometry.computeTangents) {
      geometry.computeTangents();
      const t=geometry.getAttribute('tangent').array;
      for(const i of piece.index) {
        const j=4*i;
        if(!(t[j]*t[j]+t[j+1]*t[j+1]+t[j+2]*t[j+2]>.5)) {
          geometry.deleteAttribute('tangent');
          break;
        }
      }
    }
    const mesh = new THREE.SkinnedMesh(geometry, lightHuman(materialFor(piece,look),piece.groom==='curl'?'curl':piece.kind,built.marks.iris||built.marks.eye_l,Boolean(piece.lid),Boolean(piece.occlusion),fabricFor(piece),face,guide?.tail,marks));
    if(piece.meal)mouths.push(mesh.morphTargetInfluences);
    if(guide && piece.kind==='hair')swingingHair(mesh,guide,hairMotion);
    mesh.name = piece.kind + '/' + piece.id; mesh.frustumCulled = false; const fine = piece.kind === 'lashes' || piece.kind === 'brows' || piece.kind === 'eyes' || piece.kind === 'teeth';
    // What sits in the face is too small for the shadow map: it would only be speckled by it.
    mesh.castShadow = !fine; mesh.receiveShadow = !fine;
    // Brows and lashes lie on the skin: they are drawn after it.
    mesh.renderOrder = piece.kind === 'brows' || piece.kind === 'lashes' ? 2 : piece.kind === 'hair' ? 1 : 0;
    group.add(mesh); mesh.bind(skeleton, new THREE.Matrix4()); meshes.push(mesh);
  }
  const fade={value:new THREE.Vector4(0,0,0,0)};
  for(const {material} of [...meshes,...accessories]){
    const compile=material.onBeforeCompile,key=material.customProgramCacheKey();
    material.customProgramCacheKey=()=>key+'|chase-fade';
    material.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      shader.uniforms.figureFade=fade;
      shader.fragmentShader='uniform vec4 figureFade;\n'+shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
          // The chase camera can reach the player in a confined space.
          // Other views and the shadow pass keep a complete silhouette.
          if (figureFade.w>0. && distance(cameraPosition,figureFade.xyz)<.001) {
            float pixel=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
            if(pixel<figureFade.w)discard;
          }`);
    };
  }
  const head = rig.index.get('Head'), neck = rig.index.get('neck_01');
  const eyes = new THREE.Vector3(...built.marks.eye_l)
    .lerp(new THREE.Vector3(...built.marks.eye_r), .5).applyMatrix4(inverses[head]);
  // In the bind pose the face looks along +Z and a camera looks along -Z.
  const eyeRotation = new THREE.Quaternion().fromArray(rig.bind[head].q).invert().multiply(new THREE.Quaternion(0, 1, 0, 0));
  let eyeCamera = null, eyeReady = false;

  // The renderer also uses these meshes for shadows and mirrors. Restrict the
  // index range only during the eye camera's draw, then restore the full mesh.
  function restrictEyeDraw(mesh, count) {
    const geometry = mesh.geometry;
    mesh.onBeforeRender = (renderer, scene, camera) => {
      if (camera === eyeCamera) geometry.setDrawRange(0, count);
    };
    mesh.onAfterRender = () => geometry.setDrawRange(0, Infinity);
  }

  function setFirstPerson(camera) {
    eyeCamera = camera;
    if (!camera || eyeReady) return;
    for (const [i, mesh] of meshes.entries()) {
      if (/^(hair|eyes|teeth|brows|lashes)$/.test(built.pieces[i].kind)) {
        restrictEyeDraw(mesh, 0);
        continue;
      }
      const geometry = mesh.geometry, {skinIndex, skinWeight} = geometry.attributes;
      const above = new Uint8Array(skinIndex.count);
      for (let v = 0; v < above.length; v++) {
        let weight = 0;
        for (let k = 0; k < 4; k++) {
          const joint = skinIndex.getComponent(v, k);
          if (joint === head || joint === neck) weight += skinWeight.getComponent(v, k);
        }
        above[v] = weight > .5;
      }
      const indices = geometry.index.array;
      const isHead = j => above[indices[j]] || above[indices[j+1]] || above[indices[j+2]];
      let count = 0;
      for (let j = 0; j < indices.length; j += 3) if (!isHead(j)) count += 3;
      if (count === indices.length) continue;
      if (count) {
        // Place body triangles first, preserving the order within each group.
        const sorted = new indices.constructor(indices.length);
        let bodyIndex = 0, headIndex = count;
        for (let j = 0; j < indices.length; j += 3) {
          const hidden = isHead(j), target = hidden ? headIndex : bodyIndex;
          if (hidden) headIndex += 3;
          else bodyIndex += 3;
          sorted[target] = indices[j]; sorted[target+1] = indices[j+1]; sorted[target+2] = indices[j+2];
        }
        geometry.index.array = sorted;
        geometry.index.needsUpdate = true;
      }
      restrictEyeDraw(mesh, count);
    }
    for (const mesh of accessories) if (mesh.parent === bones[head]) restrictEyeDraw(mesh, 0);
    eyeReady = true;
  }
  const pelvis = rig.index.get('pelvis');
  return {
    mesh: group, meshes, bones, rig, setFirstPerson, hairMotion,
    setWound(wound){marks.value=markCode(wound);},
    setExpression(code){face.value=code;},
    setMouth(open=0,chew=0,sip=0){
      for(const weights of mouths){weights[0]=open;weights[1]=chew;weights[2]=sip;}
    },
    clearChaseView(camera,reach) {
      const eye=camera.position;
      fade.value.set(eye.x,eye.y,eye.z,1-THREE.MathUtils.smoothstep(reach,.54,1.024));
    },
    eyePosition(target) { return bones[head].localToWorld(target.copy(eyes)); },
    dyeHair(colour,brows) {
      for(const mesh of meshes){
        if(mesh.name.startsWith('hair/'))mesh.material.color.set(colour);
        if(mesh.name.startsWith('brows/'))mesh.material.color.set(brows || colour);
      }
      const beard=accessories.find(mesh=>mesh.name==='Facial hair');
      if(beard)beard.material.color.copy(beardColour(colour));
      const locks=accessories.find(mesh=>mesh.name==='Swept hair');
      if(locks)locks.material.color.set(colour);
    },
    eyeOrientation(target) { return bones[head].getWorldQuaternion(target).multiply(eyeRotation); },
    pose(local,dt=0,loose=true) {
      for (let i = 0; i < bones.length; i++) { const q = local.q[i]; bones[i].quaternion.set(q[0], q[1], q[2], q[3]); }
      if (local.pelvis) bones[pelvis].position.fromArray(local.pelvis);
      if(guide && dt>0){
        hairTime+=dt;
        bones[head].localToWorld(nape.copy(anchor));
        swing=swingHair(swing,guide,nape,group.rotation.y,hairTime,loose);
        const {upper,lower}=swing;
        hairMotion.set(upper.x,upper.z,lower.x,lower.z);
      }
      if(panels.length){
        const fit=limbFit(rig,local);
        hang(hangingPanels(rig,i=>{
          const {p,q}=fit.frame(i);
          return {p:p.toArray(),q};
        }));
      }
    },
    /** Stand as modelled: every bone where the skin was hung from. */
    modelled() {
      hang();
      const q = bind => new THREE.Quaternion(...bind.q), p = bind => new THREE.Vector3(...bind.p);
      rig.bind.forEach((bind, i) => {
        const parent = rig.bones[i].parent;
        if (parent < 0) { bones[i].quaternion.copy(q(bind)); bones[i].position.copy(p(bind)); return; }
        const inverse = q(rig.bind[parent]).invert();
        bones[i].quaternion.copy(inverse.clone().multiply(q(bind))); bones[i].position.copy(p(bind).sub(p(rig.bind[parent])).applyQuaternion(inverse));
      });
    },
    /** Stand as the movements' skeleton stands before anything moves it: arms straight out. */
    rest() { hang(); rig.bones.forEach((bone, i) => { bones[i].quaternion.fromArray(bone.q); bones[i].position.fromArray(bone.t); }); },
    dispose() { for (const mesh of [...meshes,...accessories]) { mesh.geometry.dispose(); mesh.material.dispose(); mesh.customDepthMaterial?.dispose(); } skeleton.dispose(); },
  };
}
