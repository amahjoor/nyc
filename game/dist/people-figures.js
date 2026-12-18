import {trainingFloor} from './training-gear.js';
import {markCode,MARK_SCALE} from './wound-mark.js';
import {packScreenLight} from './handset-light.js';
import {figureDetail} from './figure-detail.js';
import {hairBendGLSL,hairShape,swingHair} from './hair-motion.js';
import {fitInspection,fitParcel,fitExchange} from './gift-motion.js';
import {fitHurry} from './hurry-motion.js';
import {fitDoorPose} from './car-door-pose.js';
import {fitCabinPose} from './cabin-fit.js';
import {fitBook,counterCopy} from './book-motion.js';
import {fitFlorist} from './florist-motion.js';
import {scalpCoverage,cutLocal} from './scalp-shade.js';
import {createExpressions} from './face-motion.js';
import {counterShade,counterHands,tablePhoneShade} from './counter-shade.js';
import {fitCheckout} from './checkout-motion.js';
import {fitPress} from './press-motion.js';
import {monitorFit} from './headphones.js';
import {fitSubwayAct} from './subway-motion.js';
import {danceStep,mixRecords} from './music-motion.js';
import {followEyes} from './eye-contact.js';
import {createReaderAttention} from './reader-attention.js';
import {createMeetups} from './handset-map.js';
import {phoneOnTable} from './table-phone.js';
import {roseCase} from './seated-phone.js';
import {createPhoneChecks,fitStreetPhone,phoneOverDrink} from './street-phone.js';
import {shoePackage} from './shoe-carton.js';
import {fitTraffic} from './signal-gesture.js';
import {carryBox,carryPizzaBox} from './box-motion.js';
import {checkFit} from './fitting-motion.js';
import {fitTrial} from './trial-motion.js';
import {fitWheelWork} from './wheel-motion.js';
import {fitBrowsing} from './browse-motion.js';
import {fitStockPick} from './stock-motion.js';
import {fitPianist} from './piano-motion.js';
import {deskSession} from './cafe-draft.js';
import {fitTyping} from './cafe-typing.js';
import {fitReader} from './reading-motion.js';
import {fitOrderPad} from './order-pad.js';
import {fitManicure} from './manicure-motion.js';
import {walkingCompany} from './walking-pairs.js';
import {createConversation,gesture} from './conversation-motion.js';
import {fitBrace,makeRoom} from './street-balance.js';
import {frozenGrip} from './frozen-servings.js';
import {fitCleanup} from './cleanup-pose.js';
import {crouchAmount,rememberGrip} from './spill-motion.js';
import {fitClearing} from './clearing-motion.js';
import {coffeeVessel,drinkRhythm,fitDrink,tableSip,fitTableSip,fitGlassDelivery,sidewalkCoffee,streetCups} from './drink-motion.js';
// Instanced textured people. Each cast member owns a fitted skeleton, a pose
// sheet and two meshes over the same atlas. Only the outfit and pose vary per instance.
import * as THREE from './vendor/three.module.min.js';
import { uploadInstances } from './street-instances.js';
import { streetShadows, actorBounds } from './street-shadows.js';
import { ATLAS, sheetRows, streetBones, writeSkinRow, posePages } from './human-crowd.js';
import {responseGrip,fitResponseHands} from './response-pose.js';
import { fitPrepHands } from './prep-motion.js';
import { fitBarberHands, fitHaircutCustomer } from './haircut-motion.js';
import {fitWineService} from './wine-motion.js';
import {fitPastry} from './pastry-motion.js';
import {fitDiner,fitDelivery,supportPlate,fitCheck,fitGuestPayment} from './dining-motion.js';
import {idleHabit,fitIdleHabit} from './idle-habits.js';
import {seatedRest} from './seated-rest.js';
import { seatHeight, sheetSeats, seatSupport } from './seating.js';
import { fitBasketballHands } from './basketball-motion.js';
import { fitFallPose } from './fall-pose.js';
import { fitWound, fitDucking } from './wound-pose.js';
import { fitPitchFeet, fitSoccerGrip } from './soccer-pose.js';
import { carryPose,fitPose,walkClip,sitDown } from './body-motion.js';
import { qslerp } from './body.js';
import { streetStance } from './street-stance.js';
import { carriedItems } from './carried-items.js';
import { servingReady, dishRadius } from './serving-models.js';
import { createUmbrellas, rainCover } from './umbrella.js';
import { streetBags } from './street-bags.js';
import { picture, releasePicture, refinePicture, CLOTH_DYE } from './human-mesh.js';
import { lightHuman, roomLightAt } from './human-light.js';
import { createGlances, turnHead } from './pedestrian-glance.js';
import { crowdDetail } from './face-detail.js';
import { faceColumns, faceTargets } from './speech-face.js';

const SKIN = `
attribute vec4 aAnim;
attribute vec4 skinIndex, skinWeight;
uniform sampler2D uNycPoses,uNycFalls;
vec4 nycTexel(ivec2 p, bool live) {
  return live ? texelFetch(uNycFalls,p,0) : texelFetch(uNycPoses,p,0);
}
mat4 nycBone(float bone, float row) {
  bool live=row<0.;
  ivec2 p=ivec2(int(bone)*3,int(live?-row-1.:row));
  vec4 a=nycTexel(p,live), b=nycTexel(p+ivec2(1,0),live), c=nycTexel(p+ivec2(2,0),live);
  return mat4(a.x,b.x,c.x,0., a.y,b.y,c.y,0., a.z,b.z,c.z,0., a.w,b.w,c.w,1.);
}
mat4 nycFrame(float row) {
  mat4 f=nycBone(skinIndex.x,row)*skinWeight.x;
  if(skinWeight.y>0.)f+=nycBone(skinIndex.y,row)*skinWeight.y;
  if(skinWeight.z>0.)f+=nycBone(skinIndex.z,row)*skinWeight.z;
  if(skinWeight.w>0.)f+=nycBone(skinIndex.w,row)*skinWeight.w;
  return f;
}
mat4 nycSkin;
`;
// Keep each source image in one sampler even when a shirt, lining and
// collar share it. Both LODs use the same material and per-instance dyes.
function wardrobeMaps(layers,distant=false) {
  const maps=[], normals=[], dyes=[], bases=[];
  function sampler(list,texture) {
    if (!texture) return -1;
    const i=list.indexOf(texture);
    if(i<0)return list.push(texture)-1;
    releasePicture(texture);
    return i;
  }
  const surfaces=layers.map(layer=>{
    const fixed=new THREE.Color(layer.colour ?? 0xffffff), base=new THREE.Color(layer.dyeBase ?? 0xffffff);
    dyes.push(new THREE.Vector4(fixed.r,fixed.g,fixed.b,{top:1,bottom:2,fixed:3}[layer.tint] || 0));
    bases.push(new THREE.Vector4(layer.dyeBase ? base.r : -1,base.g,base.b,1/Math.max(.02,layer.shade ?? .2)));
    const swatch=layer.dyeBase!=null?base.getHex():layer.tint?
      new THREE.Color().setScalar(layer.shade??.2).getHex():undefined;
    return {map:sampler(maps,picture(layer.map,{maxEdge:512,distant,swatch})),
      normal:sampler(normals,picture(layer.normalMap,{colour:false,maxEdge:320,distant})),roughness:layer.roughness};
  });
  return {maps,normals,dyes,bases,surfaces,fabric:layers.map(p=>p.fabric||0),hatLayer:layers.findIndex(layer=>layer.hat)+1};
}

export function skinMaterial(material, poses, falls, colour, wardrobe, brim, mouth, eyes, guide, bag) {
  const {maps,normals,dyes,bases,surfaces}=wardrobe;
  // A complete street outfit can use five independent prints. Keep that
  // layout even for a plain tee so the first coat never compiles mid-walk.
  const layers=surfaces.length ? Math.max(5,surfaces.length) : 0;
  const slots=layers ? Math.max(5,maps.length,normals.length) : 0;
  const programKey=(colour?'street-wear/'+layers+'/'+slots:'street-depth')+'/'+Boolean(mouth);
  // Keep Three's tangent basis for every clothed figure. If an outfit has
  // no relief, its normal slot is never sampled and can reuse a binding.
  if(colour && layers)material.normalMap=normals[0] || maps[0];
  const padded=(values,fill)=>Array.from({length:layers},(_,i)=>values[i]??fill);
  material.customProgramCacheKey=()=>programKey;
  material.defaultAttributeValues={...material.defaultAttributeValues,aSwing:[0,0,0,0]};
  if (mouth) material.defaultAttributeValues={...material.defaultAttributeValues, aSpeech:[0,0,0,0]};
  material.onBeforeCompile = (shader,renderer) => {
    shader.uniforms.uNycFalls = {value:falls};
    shader.uniforms.uNycPoses = {value:poses};
    const sample = 'cloth=vec2(mod(aSurface.x,256.),floor(aSurface.x/256.)); nycSkin=nycFrame(aAnim.x); if(aAnim.z>0.)nycSkin=nycSkin*(1.-aAnim.z)+nycFrame(aAnim.y)*aAnim.z;';
    let vertex = SKIN+'attribute vec2 aSurface; vec2 cloth; attribute vec4 aGroom; flat varying int vLayer;\n';
    shader.uniforms.uHairShape={value:guide?new THREE.Vector4(...hairShape(guide)):new THREE.Vector4(0,0,0,1)};
    shader.uniforms.uPack={value:bag?new THREE.Vector4(bag.base[1],bag.base[2],bag.scale,bag.chest):new THREE.Vector4()};
    vertex+=hairBendGLSL+'attribute vec4 aSwing; uniform vec4 uPack;\n';
    const wave=`vec3 drift=vec3(0.);
      if(uHairShape.z>0. && cloth.x==255.){
        vec2 slope;
        float pack=floor(aSwing.x*.5+.5);
        drift=hairBend(position,vec4(aSwing.x-2.*pack,aSwing.yzw),slope);
        ${colour?'objectNormal.y+=dot(objectNormal.xz,slope);':''}
      }`;
    let lips='';
    if (mouth) {
      shader.uniforms.uMouth={value:mouth};
      vertex+='attribute vec4 aSpeech; uniform highp sampler2D uMouth;\n';
      lips=`if(vLayer<=0 && aSurface.y>0.){
        int row=int(aSurface.y);
        ivec2 p=ivec2((row%${faceColumns})*${faceTargets},row/${faceColumns});
        vec4 endShape=texelFetch(uMouth,p+ivec2(4,0),0);
        if(endShape.w>0.){${colour?`
          vec4 up=texelFetch(uMouth,p,0),down=texelFetch(uMouth,p+ivec2(1,0),0);
          vec4 inner=texelFetch(uMouth,p+ivec2(2,0),0);
          vec4 face=abs(aGroom.w)>1.?faceAct(aGroom.w):vec4(0.,0.,0.,figureBlink());
          float brow=face.z*(1.+.21*sign(position.x)*(expressionSeed()*2.-1.));
          float lift=max(0.,brow),lower=max(0.,-brow);
          float narrow=clamp(lower*.73+max(0.,aSpeech.y)*.44,0.,.61);
          vec3 lid=vec3(up.w,down.w,inner.w);
          transformed+=up.xyz*lift+down.xyz*lower+inner.xyz*(.29*lift);
          transformed+=mix(endShape.xyz*lift*.47+texelFetch(uMouth,p+ivec2(3,0),0).xyz*narrow,lid,face.w);
        `:''}}else if(any(notEqual(aSpeech,vec4(0.)))){
          transformed+=texelFetch(uMouth,p,0).xyz*aSpeech.x
                      +texelFetch(uMouth,p+ivec2(1,0),0).xyz*aSpeech.y
                      +texelFetch(uMouth,p+ivec2(2,0),0).xyz*aSpeech.z
                      +texelFetch(uMouth,p+ivec2(3,0),0).xyz*max(aSpeech.w,0.)
                      +endShape.xyz*max(-aSpeech.w,0.);
        }
      }`;
    }
    const detail=colour && mouth && renderer?.isWebGLRenderer;
    let fragment = 'flat varying int vLayer;\n'+scalpCoverage;
    let assign = 'vLayer=cloth.x==254.?-1:(cloth.x>=250.?0:cloth.x>=248.?-2:int(cloth.x));';
    // Only the inward-facing surface of the oral cavity is visible through the lips.
    let diffuse = `if(vLayer<=0){
      if(vLayer==-1 && !gl_FrontFacing)discard;
      #include <map_fragment>
      if(vLayer==-2){
        vec2 uv=${cutLocal(ATLAS)};
        diffuseColor.a=cutCoverage(uv,(255.*diffuseColor.a-224.)/31.);
      }
      ${colour?'if(vLayer==-1)diffuseColor.rgb*=.22;':''}
    }`;
    if (colour) {
      shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n'+sample+wave+'objectNormal = mat3(nycSkin)*objectNormal;');
      vertex+=`attribute vec4 aTop,aBottom;\n`;
      if(layers){
        vertex += `uniform vec4 uDyes[${layers}], uBases[${layers}];
          flat varying vec4 vDye, vBase;\n`;
        fragment += CLOTH_DYE+`\nflat varying vec4 vDye, vBase;
          uniform vec3 uPanels[${layers}];\n`;
        assign += `if(vLayer>0){
          vec4 treatment=uDyes[vLayer-1];
          vBase=uBases[vLayer-1];
          vDye=vec4(treatment.w==1.?aTop.rgb:(treatment.w==2.?aBottom.rgb:treatment.rgb),treatment.w);
        }`;
        const pad=new THREE.Vector4();
        shader.uniforms.uDyes={value:padded(dyes,pad)};
        shader.uniforms.uBases={value:padded(bases,pad)};
        // Leave room for the atlas, city light map, environment, shadows
        // and face. Close hands share one extra sampler. An unused
        // print binding can still hold a normal map on a 16-unit device.
        const available=(renderer?.capabilities.maxTextures ?? 16)-(detail?9:8)-slots;
        const dedicated=Math.min(slots,available);
        const relief=Math.min(slots,dedicated+slots-maps.length);
        const panels=surfaces.map(({map,normal,roughness})=>
          new THREE.Vector3(map,normal<relief?normal:-1,roughness));
        shader.uniforms.uPanels={value:padded(panels,new THREE.Vector3(-1,-1,1))};
        // Samplers must have constant indices in WebGL. Select the slot
        // with a short branch and bind unused slots to existing textures.
        const lookup=(normal,count)=>{
          const axis=normal?'y':'x', uv=normal?'vNormalMapUv':'vMapUv';
          let code='vec3 texel=vec3(1.);\n';
          for(let i=0;i<count;i++){
            const sharedSlot=normal && i>=dedicated;
            const key=sharedSlot?'uWear'+(slots-1-(i-dedicated)):
              normal?(i===0?'normalMap':'uNormal'+i):'uWear'+i;
            if(!sharedSlot && key!=='normalMap'){
              fragment+='uniform sampler2D '+key+';\n';
              const texture=normal?normals[i]||normals[0]:maps[i]||normals[dedicated+slots-1-i];
              shader.uniforms[key]={value:texture || maps[0]};
            }
            code+=(i?'else ':'')+`if(panel.${axis}==${i}.)texel=texture2D(${key},${uv}).rgb;\n`;
          }
          return code;
        };
        diffuse=`vec3 panel=vec3(-1.,-1.,roughness);
          ${diffuse} else {
            panel=uPanels[vLayer-1];
            ${lookup(false,slots)}
            diffuseColor.rgb *= vDye.w>0.?dyeCloth(texel,vDye.rgb,vBase):texel;
          }`;
        shader.fragmentShader=shader.fragmentShader
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=panel.z;')
          .replace('#include <normal_fragment_maps>',`if(panel.y>=0.){
            ${lookup(true,slots)}
            normal=normalize(tbn*(texel*2.-1.));
          }`);
      }
    } else assign=sample+wave+assign;
    // Wardrobe pieces here are opaque. Cutout hair and brows still use the
    // personal atlas in both the colour and the shadow pass.
    vertex+='uniform vec3 uBrim; uniform vec4 uShape; uniform int uHatLayer;\n';
    shader.uniforms.uHatLayer={value:wardrobe.hatLayer};
    shader.uniforms.uBrim={value:brim?new THREE.Vector3(...brim.origin):new THREE.Vector3()};
    shader.uniforms.uShape={value:brim?new THREE.Vector4(...brim.shape):new THREE.Vector4(0,0,0,0)};
    // Press the hair under the brim while it is on. Release it as the hand lifts the hat.
    const tuck=`if(uShape.z>0. && (cloth.x==255. || (cloth.x>=248. && cloth.x<=250.))){
      float worn=1.-smoothstep(.015,.14,length(aGroom.xyz));
      vec3 rel=position-uBrim;
      float h=rel.y-dot(rel.xz,uShape.xy);
      vec2 offset=rel.xz+uShape.xy*max(0.,h);
      float radius=length(offset/uShape.zw);
      float scale=1./max(1.,radius*(1.+.3*smoothstep(0.,.093,h)));
      transformed.xz+=offset*(scale-1.)*worn*smoothstep(-.053,.011,h);
      transformed.y+=worn*clamp(-h*.77,0.,.018)*smoothstep(-.064,-.038,h);
      transformed.y-=max(h-.051,.036*smoothstep(.01,.084,h))*worn;
    }`;
    // A rear lock rests on the actual moving torso. Deflect only the
    // length behind the collar, preserving the actor's head movement.
    const packDrape=`if(cloth.x==255. && aSwing.x>1. && uPack.z>0.){
      mat4 chest=nycBone(uPack.w,aAnim.x);
      if(aAnim.z>0.)chest=chest*(1.-aAnim.z)+nycBone(uPack.w,aAnim.y)*aAnim.z;
      vec3 local=transpose(mat3(chest))*(transformed-(chest*vec4(0.,uPack.xy,1.)).xyz)/uPack.z;
      float daypack=1.-step(3.,aSwing.x);
      float rear=1.-smoothstep(.054,.143,(position.z-uHairShape.y)/uPack.z);
      float wrap=smoothstep(0.,.232,.103+daypack*.115-local.y)*rear;
      float pocket=smoothstep(.132,.269,-local.y);
      float depth=.158+daypack*(.018+.05*pocket);
      float push=wrap*max(0.,local.z+depth);
      // Lift the ends by the extra distance travelled over the flap.
      transformed+=mat3(chest)*vec3(0.,.40*push,-push)*uPack.z;
    }`;
    const groom='if((cloth.x==255. || (cloth.x>=248. && cloth.x<=250.)) && aGroom.w>0.) transformed=vec3(0.);'+
      'if(vLayer>0 && vLayer==uHatLayer) transformed+=aGroom.xyz;';
    shader.vertexShader=vertex+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n'+assign+tuck+lips+'transformed=(nycSkin*vec4(transformed+drift,1.)).xyz;'+packDrape+groom);
    shader.fragmentShader=fragment+shader.fragmentShader.replace('#include <map_fragment>',diffuse);
    if(detail)crowdDetail(shader,picture('face-detail.webp'),picture('hand-detail.png',{colour:false}));
  };
  return colour?lightHuman(material,'crowd',eyes,false,false,padded(wardrobe.fabric,0),null,guide?.tail):material;
}

function makeBatch(data, compact, material, depth, capacity, guide) {
  const geometry = new THREE.BufferGeometry();
  for (const [key,size] of Object.entries({position:3,normal:3,uv:2,skinIndex:4,skinWeight:4})) {
    const array = key === 'skinIndex' ? data[key].map(i=>compact[i]) : data[key];
    const normalized=key==='normal' && array instanceof Int8Array ||
      key==='uv' && array instanceof Uint16Array || key==='skinWeight' && array instanceof Uint8Array;
    geometry.setAttribute(key,new THREE.BufferAttribute(array,size,normalized));
  }
  geometry.setIndex(new THREE.BufferAttribute(data.index,1));
  // WebGL supplies a missing Y as zero on the two distant levels.
  const speech=data.cloth.length===2*data.position.length/3;
  geometry.setAttribute('aSurface',new THREE.BufferAttribute(data.cloth,speech?2:1));
  // All of a pedestrian's shader inputs change and upload together. Use
  // one contiguous row per person, leaving Three's instance matrix separate.
  const stride=16+(guide?4:0)+(speech?4:0);
  const instances=new THREE.InstancedInterleavedBuffer(new Float32Array(capacity*stride),stride)
    .setUsage(THREE.DynamicDrawUsage);
  const instance = (name,offset) => {
    const attr = new THREE.InterleavedBufferAttribute(instances,4,offset);
    geometry.setAttribute(name,attr); return attr;
  };
  const mesh = new THREE.InstancedMesh(geometry,material,capacity);
  mesh.count=0; mesh.castShadow=true; mesh.receiveShadow=true; mesh.customDepthMaterial=depth;
  // The batch itself never moves, only the people in it: its own matrix need not be worked out again each frame.
  mesh.matrixAutoUpdate=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return {mesh,instances,anim:instance('aAnim',0),top:instance('aTop',4),bottom:instance('aBottom',8),groom:instance('aGroom',12),
    guide,swing:guide?instance('aSwing',16):null,
    speech:speech ? instance('aSpeech',stride-4) : null};
}

// Preserve street interaction ranges independently of which mesh is drawn.
const DISTANT=60, UNSEEN_BEYOND=20, SHADOW_REACH=10;
// How far off somebody who is out of the picture still has their figure built and kept, in metres.
const READY_WITHIN=45;
const NEAR=22;
const sleepingScreen=[.5,.5,-1,0];
export function createFigures({motion, grow, capacity=320, scene=null, layer=0, layers=[layer], castOnly=false, speechPose, speechPartner, dropCup, tableSound, handsetSound, listenerEye}={}) {
  const cups=streetCups(dropCup);
  const readers=createReaderAttention(listenerEye);
  const expressions=createExpressions(),glances=createGlances(),conversation=createConversation(),phoneCheck=createPhoneChecks();
  const meetup=createMeetups();
  const {rows} = sheetRows(motion), {compact,kept} = streetBones(motion.bones);
  // Live rows fit falls, workers in contact with a fixture and the brief
  // overlap between gaits for pedestrians within a few strides of the camera.
  const stride=kept.length*12, pixels=new Uint16Array(capacity*stride);
  // Most of a busy block uses the sampled sheet. Reserve the full CPU
  // scratch space for an unusually busy frame, but only upload a short
  // prefix until more live rows are actually needed.
  const liveRows=Math.min(32,capacity);
  const falls=new THREE.DataTexture(pixels.subarray(0,liveRows*stride),kept.length*3,liveRows,THREE.RGBAFormat,THREE.HalfFloatType);
  falls.needsUpdate=true;
  // Only the movements in use stay in CPU memory for each skeleton.
  // All outfits on screen sample one small shared texture. Copy just the
  // two neighbouring frames used for interpolation this tick. Negative
  // rows continue to refer to the separately fitted live poses.
  let slots=Math.max(2,Math.min(2*capacity,256)), used=0;
  let sampled=new Uint16Array(slots*stride);
  const poses=new THREE.DataTexture(sampled,kept.length*3,slots,THREE.RGBAFormat,THREE.HalfFloatType);
  poses.name='Pedestrian poses this frame';
  function samplePose(entry,frame){
    if(used===slots){
      slots*=2;
      const next=new Uint16Array(slots*stride);
      next.set(sampled);sampled=next;
      // Keep the shared texture object referenced by all skin materials.
      poses.dispose();
      poses.image={data:sampled,width:kept.length*3,height:slots};
    }
    const part=entry.page(frame),row=frame-part.first;
    sampled.set(part.poses.subarray(row*stride,(row+1)*stride),used*stride);
    return used++;
  }
  let fallCount=0;
  const fallSample=motion.newPose(),transition=motion.newPose(),fitted={q:[],pelvis:[0,0,0]},world=[];
  const previous={q:[],pelvis:[0,0,0]}, gaits=new Set(['idle','walk','jog','sprint']);
  function stridePose(entry,clip,t,sample,out,carry=null,reserved=false,limp=0){
    motion.sample(clip==='walk'?walkClip(entry.walkStyle):clip,t,sample);
    return streetStance(entry.rig,fitPose(motion,entry.rig,sample,out,null,carry),t,clip==='idle'?0:1,!!carry||reserved,1,motion.clip(clip),limp);
  }
  function transitionPose(entry,clip,time,from,fromTime,fade,carry=null,reserved=false,limp=0) {
    // Blend interpolated rotations before skinning. Mixing two nearest
    // matrix samples directly shortens a swinging arm and stutters.
    const pose=stridePose(entry,clip,time,fallSample,fitted,carry,reserved,limp);
    if(!fade || !gaits.has(from))return pose;
    const old=stridePose(entry,from,fromTime,transition,previous,carry,reserved,limp);
    return blendStride(pose,old,fade);
  }
  function blendStride(pose,old,fade){
    const w=fade*fade*(3-2*fade);
    for(let i=0;i<pose.q.length;i++)pose.q[i]=qslerp(pose.q[i],old.q[i],w);
    for(let i=0;i<3;i++)pose.pelvis[i]+=(old.pelvis[i]-pose.pelvis[i])*w;
    return pose;
  }
  const group = new THREE.Group(), types = new Map(), props = carriedItems(capacity,false,true,servingReady);
  const athletes=trainingFloor(group,layers);
  let dailyTime=0,currentRoom=-1;
  group.matrixAutoUpdate=false;
  group.name='People'; group.add(props.group); props.group.traverse(part=>layers.forEach(l=>part.layers.enable(l))); scene?.add(group);
  const queue = new Map();
  const bags=streetBags(capacity);
  bags.group.traverse(part=>layers.forEach(l=>part.layers.enable(l)));
  group.add(bags.group);
  let umbrellas=null,wet=false;
  let loading=0, disposed=false;
  function materials(bitmap,wardrobe,brim,mouth,eyes,guide,bag){
    const pack=bag && {...bag,chest:compact[bag.chest]};
    const map=new THREE.Texture(bitmap);map.flipY=false;map.colorSpace=THREE.SRGBColorSpace;map.needsUpdate=true;
    const options={map,alphaTest:.35,side:THREE.DoubleSide};
    const material=skinMaterial(new THREE.MeshStandardMaterial({...options,roughness:.82}),poses,falls,true,wardrobe,brim,mouth,eyes,guide,pack);
    const depth=skinMaterial(new THREE.MeshDepthMaterial({...options,depthPacking:THREE.RGBADepthPacking}),poses,falls,false,wardrobe,brim,mouth,eyes,guide,pack);
    return {guide,map,material,depth,clothes:[...wardrobe.maps,...wardrobe.normals]};
  }
  function addBatch(data,surfaces,name){
    const to=makeBatch(data,compact,surfaces.material,surfaces.depth,capacity,surfaces.guide);
    to.mesh.name=name;layers.forEach(l=>to.mesh.layers.enable(l));group.add(to.mesh);return to;
  }
  function pump() {
    if (disposed || loading>=3 || !queue.size) return;
    let member, nearest=Infinity;
    for(const [id,job] of queue){
      // Walking round a corner or travelling can leave the worker with
      // dozens of requests for a street that has gone out of view.
      if(job.last<tick-3){
        queue.delete(id);
        types.delete(id);
      }else if(member==null || job.distance<nearest){
        member=id;nearest=job.distance;
      }
    }
    if(member==null)return;
    queue.delete(member); loading++;
    grow.member(member).then(data=>{
      if (disposed) {data.atlas.close();data.preview?.close();return;}
      const small=nearest>NEAR && Boolean(data.preview);
      if(!small)data.preview?.close();
      const wardrobe=wardrobeMaps(data.wardrobe || [],small);
      const width=faceColumns*faceTargets;
      const mouth=data.mouthShapes && new THREE.DataTexture(data.mouthShapes,width,data.mouthShapes.length/(width*4),THREE.RGBAFormat,THREE.HalfFloatType);
      if (mouth) mouth.needsUpdate=true;
      const surfaces=materials(small?data.preview:data.atlas,wardrobe,wardrobe.hatLayer && data.brim,mouth,data.eyes,data.guide,data.bag), batch=mesh=>addBatch(mesh,surfaces,'Person '+member);
      // The mesh for somebody down the block throws no shadow: it would be a smudge, and it is most of the crowd.
      const distant=data.distant?batch(data.distant):null;
      if(distant)distant.mesh.castShadow=false;
      const near=batch(data.near),far=batch(data.far);
      streetShadows(near.mesh,.033);
      streetShadows(far.mesh,.055);
      const rig=data.rig?{...data.rig,index:motion.index,iris:data.eyes}:null;
      const pages=posePages(motion,rows,rig,data.walkStyle,data);
      types.set(member,{near,far,distant,portrait:small?data.atlas:null,height:data.height,walkStyle:data.walkStyle,rig,...pages,
        bag:data.bag,hair:data.hair,crown:data.crown,ears:data.ears,brim:data.brim,face:data.face,hasHat:Boolean(wardrobe.hatLayer),cuts:new Map(),seen:tick,mouth,...surfaces});
    }).catch(error=>{
      if (!disposed) {types.set(member,{retry:performance.now()+15000}); console.warn('Could not load a street figure',member,error);}
    }).finally(()=>{loading--;pump();});
  }
  function ask(member,distance=Infinity,last=Infinity) {
    const entry=types.get(member);
    if (entry?.near) return true;
    if (!types.has(member) || entry?.retry<=performance.now()) {types.set(member,null);queue.set(member,{distance,last});}
    else if (queue.has(member)){
      const job=queue.get(member);
      job.distance=job.last<tick?distance:Math.min(distance,job.distance);
      job.last=Math.max(last,job.last);
    }
    pump(); return false;
  }
  function haircutMesh(entry,member,hair){
    if(!hair || hair===entry.hair)return;
    const existing=entry.cuts.get(hair);
    if(entry.cuts.has(hair) && !(existing?.retry<=performance.now()))return existing?.batch;
    entry.cuts.set(hair,null);
    grow.member(member,'haircut',hair).then(({mesh,atlas,guide})=>{
      if(disposed || types.get(member)!==entry || !mesh.index.length){atlas.close();return;}
      const surfaces=materials(atlas,wardrobeMaps([]),entry.hasHat && entry.brim,null,null,guide,entry.bag);
      entry.cuts.set(hair,{...surfaces,batch:addBatch(mesh,surfaces,'Hair '+hair)});
    }).catch(()=>{entry.cuts.set(hair,{retry:performance.now()+15000});});
  }
  const frame = (row,time) => {
    const n=(time||0)/row.seconds*(row.loop ? row.count : row.count-1);
    return row.loop ? ((n%row.count)+row.count)%row.count : Math.max(0,Math.min(row.count-1,n));
  };
  const rowFor=(clip,carry)=>rows.get((carry==='umbrella'?carry:carryPose(carry))+'/'+clip) ||
    (carry==='fork' && rows.get('cup/'+clip)) || rows.get(clip) || rows.get('idle');
  function frames(clip,time,from,fromTime,fade,carry) {
    const row=rowFor(clip,carry), f=frame(row,time), first=Math.floor(f);
    if (from && fade>0) {
      const old=rowFor(from,carry);
      return [row.first+first,old.first+Math.floor(frame(old,fromTime)),fade];
    }
    return [row.first+first,row.first+(row.loop ? (first+1)%row.count : Math.min(row.count-1,first+1)),f-first];
  }
  const point=new THREE.Vector3(), matrix=new THREE.Matrix4(), colour=new THREE.Color(), size=new THREE.Vector3();
  // The meshes somebody has, finest first: the third, for the far end of the block, is missing from an older figure.
  const levels=entry=>{
    const batches=entry.distant?[entry.near,entry.far,entry.distant]:[entry.near,entry.far];
    for(const cut of entry.cuts.values())if(cut?.batch)batches.push(cut.batch);
    return batches;
  };
  function disposeEntry(entry){
    for(const {mesh} of levels(entry)){mesh.removeFromParent();mesh.geometry.dispose();mesh.dispose();}
    for(const surface of [entry,...entry.cuts.values()])if(surface?.map){
      surface.clothes.forEach(releasePicture);
      surface.material.dispose();surface.depth.dispose();surface.map.dispose();surface.map.image.close();
    }
    entry.portrait?.close();
    entry.mouth?.dispose();
  }
  const detail=figureDetail();
  const frustum=new THREE.Frustum(), projection=new THREE.Matrix4(), inverse=new THREE.Matrix4(), around=new THREE.Sphere();
  const openings=new THREE.Frustum();
  let interior=null,streetOutside=false;
  function behindShopWall(x,y,z){
    const {plan:r,floor}=interior,dx=x-r.x,dz=z-r.z;
    const b=-dx*r.nx-dz*r.nz,a=dx*r.tx+dz*r.tz-(r.skew||0)*b;
    // Keep the entire room, including anyone straddling a wall or
    // crossing the threshold. Bodies overlap neighbouring areas.
    if(b>=-2 && b<=r.depth+2 && Math.abs(a)<=r.width/2+2 &&
      y>=floor-2 && y<=floor+(r.ceiling||3.1)+1)return false;
    return !streetOutside || !openings.intersectsSphere(around.set(point.set(x,y+1,z),SHADOW_REACH));
  }
  let sight=null, hiddenByBlock=null, tick=0, shotRange=0;
  const submitted=new Map();
  let tracked=null;
  const ready=[];
  const KEPT=96;
  const screenLight=new THREE.Vector2();
  const toolFrame=new THREE.Quaternion(),toolNext=new THREE.Quaternion(),toolUp=new THREE.Vector3(0,1,0);
  function palmAt(entry,[a,b,t],matrix) {
    const first=entry.page(a),second=entry.page(b);
    const axis=i=>first.palms[(a-first.first)*3+i]*(1-t)+second.palms[(b-second.first)*3+i]*t;
    return point.set(axis(0),axis(1),axis(2)).applyMatrix4(matrix);
  }
  const bankMatrix=new THREE.Matrix4();
  function transform(entry,x,y,z,heading,height,bank=0) {
    const scale=(height||entry.height)/entry.height;
    matrix.makeRotationY(heading);
    if(bank)matrix.multiply(bankMatrix.makeRotationZ(bank));
    return matrix.scale(size.setScalar(scale)).setPosition(x,y,z);
  }
  function posedJoint(actor,name,out,face=false) {
    const record=submitted.get(actor);
    if(!record || record.tick!==tick-1)return false;
    const {entry,to,at}=record, i=entry.rig?.index.get(name);
    if (i==null) return false;
    skinPoint(to,at,i,face && entry.face || entry.rig.bind[i].p,out);
    out.x+=actor.x-record.x;out.y+=(actor.y||0)-record.y;out.z+=actor.z-record.z;
    return true;
  }
  function skinPoint(to,at,i,[x,y,z],out){
    // Decode the exact two skin matrices and interpolation used by the shader,
    // including dynamically fitted rows for falling characters.
    const coord=(row,axis)=>{
      const data=row<0 ? pixels : sampled;
      const offset=((row<0 ? -1-row : row)*kept.length+compact[i])*12+axis*4;
      const half=THREE.DataUtils.fromHalfFloat;
      return half(data[offset])*x+half(data[offset+1])*y+half(data[offset+2])*z+half(data[offset+3]);
    };
    const a=to.anim.getX(at),b=to.anim.getY(at),t=to.anim.getZ(at);
    const axis=k=>coord(a,k)*(1-t)+coord(b,k)*t;
    to.mesh.getMatrixAt(at,matrix);
    return out.set(axis(0),axis(1),axis(2)).applyMatrix4(matrix);
  }
  const nape=new THREE.Vector3(),swings=new WeakMap();
  function trail(actor,entry,to,at,heading,distance,loose,pack){
    const {guide,swing}=to;
    if(!guide)return;
    // Each bend lies in [-.7,.7]. Offset its first component in steps
    // of two to carry a bag choice without another vertex attribute.
    const code=pack?2*pack:0;
    if(!actor || !entry.rig || !loose || distance>=16){
      swing.setXYZW(at,code,0,0,0);
      if(actor)swings.delete(actor);
      return;
    }
    skinPoint(to,at,entry.rig.index.get('Head'),guide.root,nape);
    const state=swingHair(swings.get(actor),guide,nape,heading,dailyTime);
    swings.set(actor,state);
    const {upper,lower}=state;
    const fade=1-THREE.MathUtils.smoothstep(distance,10,16);
    swing.setXYZW(at,code+upper.x*fade,upper.z*fade,lower.x*fade,lower.z*fade);
  }
  return {
    tableMate:conversation.tableMate,
    get seatedTime(){return dailyTime;},
    carryingCoffee(actor){return cups.ready(actor,tick);},
    group,types,rows,ask,seconds:clip=>rowFor(clip).seconds,
    ready:id=>Boolean(types.get(id)?.near),
    prepare:id=>ask(id,21,tick),
    get anyReady(){for(const entry of types.values()) if(entry?.near)return true; return false;},
    begin(dt=0,player=null,rain=false){
      wet=Boolean(rain);
      dailyTime+=Math.min(.1,dt);
      if(wet && !umbrellas){
        umbrellas=createUmbrellas(capacity);
        layers.forEach(l=>umbrellas.mesh.layers.enable(l));
        group.add(umbrellas.mesh);
      }
      umbrellas?.begin();bags.begin();
      currentRoom=player?roomLightAt(player.x,player.y||0,player.z):-1;
      glances.begin(dt,player,currentRoom);
      readers.begin(player,currentRoom);
      expressions.begin(dt);
      conversation.begin(dt,player,currentRoom);
      submitted.clear();fallCount=used=0;props.begin();ready.length=0;
      for(const [id,entry] of types)if(entry?.near){
        if(!castOnly)ready.push(id);
        for(const to of levels(entry))to.mesh.count=0;
      }
    },
    /**
     * Say where the street is being seen from: `camera` is a three.js camera whose world matrix is up to date, or
     * null. With one, somebody more than UNSEEN_BEYOND metres off who is not in the picture, nor near enough to its
     * edge for their shadow to fall into it, is not drawn. Without one, everybody is.
     */
    look(camera, rangeForShots=0, occluded=null, pixels=0){
      hiddenByBlock=camera?occluded:null;
      shotRange=rangeForShots;
      if(!camera){sight=null;detail.look(null);return;}
      sight=frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,inverse.copy(camera.matrixWorld).invert()));
      detail.look(camera,projection,pixels);
    },
    // Pose only people who can contribute to this interior render. The
    // same off-camera cache still readies their meshes for a quick turn.
    indoorView(view,street){
      interior=view;
      streetOutside=Boolean(view && street);
      if(streetOutside)openings.setFromProjectionMatrix(projection.multiplyMatrices(street.projectionMatrix,street.matrixWorldInverse));
    },
    // A little wider than the drawing margin so a walker resumes full
    // motion before entering the picture, including a nearby shadow.
    outsideView(actor){
      return sight && actor!==tracked &&
        !sight.intersectsSphere(around.set(point.set(actor.x,actor.y+1,actor.z),SHADOW_REACH+3));
    },
    trackContact(actor) { tracked=actor; },
    contactJoint(actor,name,out) { return actor===tracked && posedJoint(actor,name,out); },
    posedJoint,
    facePosition:(actor,out)=>posedJoint(actor,'Head',out,true),
    palm(member,actor) {
      const entry=types.get(member); if(!entry?.near)return null;
      const p=palmAt(entry,frames(actor.clip,actor.time,actor.from,actor.fromTime,actor.fade,null),
        transform(entry,actor.x,0,actor.z,actor.heading,actor.look.height));
      return {x:p.x,y:p.y,z:p.z};
    },
    add(member,x,y,z,heading,height,look,distance,clip,time,from,fromTime,fade,carry=null,reaction=null,actor=null) {
      const outside=interior && (!actor || actor!==tracked && !actor.talkingTo) && distance>shotRange &&
        behindShopWall(x,y,z);
      if(outside || sight && distance>UNSEEN_BEYOND && !sight.intersectsSphere(around.set(point.set(x,y+1,z),SHADOW_REACH))){
        // Out of the picture, but only a turn of the head away: have their figure ready for when the camera comes
        // round, behind whatever is wanted for the picture itself, and do not let it go while they are this close.
        // Without this everybody behind the camera was built only once they were looked at, and stepped out of thin air.
        if(distance<READY_WITHIN && ask(member,distance+READY_WITHIN,tick))types.get(member).seen=tick;
        return true;
      }
      if (!ask(member,distance,tick)) {
        if(castOnly)return false;
        const own=member%1000;
        if(types.get(own)?.near)member=own;
        else if(ready.length)member=ready[member%ready.length];
        else return false;
      }
      if (distance>Math.max(NEAR,shotRange) && actor!==tracked && !actor?.talkingTo &&
          hiddenByBlock?.(x,y+1,z,2.6))return true;
      const entry=types.get(member);
      const level=detail.select(actor,x,y,z,height||entry.height,distance);
      const to=level===0?entry.near:level===2 && entry.distant?entry.distant:entry.far;
      if((!level || distance<=NEAR) && entry.portrait){
        entry.map.dispose();
        entry.map.image.close();
        entry.map.image=entry.portrait;
        entry.map.needsUpdate=true;
        entry.portrait=null;
        entry.clothes.forEach(refinePicture);
      }
      if(to.mesh.count>=capacity)return false;
      const room=roomLightAt(x,y,z);
      if(carry && actor?.purchaseBag?.item===carry && !actor.visit?.slot)carry=actor.purchaseBag.key;
      const responder=actor?.responseRole;
      const response=!!responder && entry.rig && !reaction && distance<26 && responseGrip(actor);
      const cover=wet && !responder?rainCover(actor,look,clip,from,fade,carry,reaction,room):-1;
      const coffee=!responder && room<0 && !actor?.acceptBox && cups.available(actor,tick) && !carry && cover<0 && !reaction && !actor?.wound &&
        sidewalkCoffee(actor,look,clip,from,fade,room);
      if(coffee)carry='cup';
      // Between sips the cup belongs to the table, leaving both hands
      // free for conversation and the seated pose on the normal sheet.
      const mark=actor?.tableGlass && actor.sitting && !actor.escape && !reaction && actor.tableGlass;
      const placed=mark && coffeeVessel(carry);
      // A dine-in order picks a hand from the side of the place setting.
      // The shared walking pose only has a left grip. Keep this order
      // fitted on both meshes, from the barista's pass to the first sip.
      const fitCup=distance<NEAR || actor?.visit?.cupRight!=null || actor?.serviceOwner?.cupRight!=null;
      const desk=placed && actor.laptop;
      const session=desk && deskSession(desk,mark,dailyTime,actor.talkingTo || speechPartner?.(actor));
      const draft=session?.draft,listening=(draft?.listening||0)>.03;
      const drinking=placed && fitCup && sheetSeats[clip] && entry.rig?.lips &&
        fallCount<capacity && tableSip(mark,session?.clock??dailyTime,actor.visit?.task);
      const typing=draft && draft.listening<1 && distance<NEAR && sheetSeats[clip] && entry.rig && !actor.suspendCarry;
      if(desk){
        props.add('cafeLaptop',point.set(desk.x,desk.y,desk.z),desk.heading,null,null,null,draft.screen);
        if(room>=0)counterShade(room,point,.148);
      }
      if(placed){
        const side=placed.saucer || placed.sideDish;
        if(mark.patio){
          if(mark.upcoming && servingReady(mark.upcoming,true))mark.upcoming=null;
          const radius=side?.066:placed.bottle?placed.body:placed.radius*.81;
          mark.contact=drinking?.fromHand || drinking?.toHand?0:Math.fround(side || !drinking?radius:radius*Math.max(0,1-4.1*drinking.lift));
        }
        if(!drinking || side){
          const batch=side?(drinking?'rest-':'set-')+carry:carry;
          props.add(batch,point.set(mark.x,mark.y+placed.height*placed.grip,mark.z),mark.heading);
          if(room>=0)counterShade(room,point.set(mark.x,mark.y+.023,mark.z),placed.saucer?.075:placed.radius*1.31);
        }
        if(!drinking)carry=null;
      }
      if(actor?.cafeQuestion?.swivel && actor.sitting && !reaction)heading+=actor.cafeQuestion.swivel;
      const at=to.mesh.count++, sample=frames(clip,time,from,fromTime,fade,cover>=0?'umbrella':carry);
      transform(entry,x,y,z,heading,height,clip==='cycle'||clip==='cycleStop'?actor?.bank:0);
      if(actor?.frameTilt)matrix.multiply(bankMatrix.makeRotationX(actor.frameTilt));
      to.mesh.setMatrixAt(at,matrix);
      const prep=actor?.preparation && !actor.preparation.task.turning?actor.preparation:actor?.peel;
      const working=prep && (prep.slice || prep.task.time>=0) && !actor.escape && !actor.reaction && !actor.suspendCarry && (clip===prep.task.clip || prep.slice);
      const boarding=!reaction && actor?.boarding?.access && actor.boarding;
      const ride=!reaction && (clip==='drive' || clip==='sit') && actor?.vehicleSeat;
      const soccerGrip=actor?.soccerGrip, hands=actor?.pickupHands;
      const job=actor?.stockSale || actor?.visit?.task || actor?.serviceOwner?.task;
      const cleanup=!reaction && actor?.cleaning && actor.cleaning.stage!=='approach' && !actor.escape && distance<NEAR && actor.cleaning;
      const clearing=!reaction && !actor?.escape && distance<NEAR && actor?.serviceOwner?.batch;
      const notes=job?.notes && job.actor===actor && !reaction && !actor.escape && distance<NEAR;
      const paying=job?.payment && job.actor===actor && actor.sitting && sheetSeats[clip] && !reaction && !actor.escape && distance<NEAR;
      const receipt=job?.receipt && job.actor===actor && !reaction && !actor.escape && distance<NEAR;
      const wine=job?.wine && job.actor===actor && !reaction && !actor.escape && distance<NEAR;
      const delivery=job?.delivery && job.actor===actor && carry && !reaction && !actor.escape && distance<NEAR;
      const eating=job?.meal && job.actor===actor && sheetSeats[clip] && actor.sitting && entry.rig?.lips &&
        (carry==='fork' || job.meal.pastry && carry) && !actor.escape && !reaction && distance<NEAR;
      const exchanging=job?.parcel && !job.turning && !actor.escape && !reaction && distance<NEAR;
      const examine=job?.exhibit && job.actor===actor && !job.turning && !actor.escape && !reaction && distance<NEAR;
      const box=carry==='shoebox' && shoePackage(actor);
      const receiving=actor?.acceptBox;
      const pizza=carry==='pizzaBox'||receiving;
      const carton=(box || pizza) && entry.rig && !reaction && distance<NEAR;
      const parcel=carry?.startsWith('parcel-') && entry.rig && !reaction && distance<NEAR;
      const browsing=!reaction && !carry && distance<NEAR && !actor?.escape && actor?.visit?.browse?.inspection;
      const shelf=job?.shelf && job.actor===actor && clip==='pickUp' && !actor.escape && !reaction && distance<NEAR;
      const fitting=job?.fitting && !reaction && !actor.escape && distance<NEAR &&
        (job.actor===actor && carry==='shoebox' || job.fitting.person===actor && actor.sitting && sheetSeats[clip]);
      const trial=job?.demo && !reaction && !actor.escape && distance<NEAR &&
        (job.actor===actor && carry || job.demo.partner===actor);
      const act=actor?.subway && actor.act;
      const playing=!!(actor?.dj || actor?.dancing || act) && !actor.serviceOwner && !actor.returning &&
        !actor.escape && !reaction && distance<NEAR && clip==='idle';
      const arranging=actor?.florist && !actor.serviceOwner && !actor.returning && !actor.escape && !reaction && distance<NEAR &&
        clip==='idle' && Math.hypot(actor.florist.x-x,actor.florist.z-z)<.725;
      const keying=actor?.keying && !exchanging && !actor.serviceOwner && !actor.returning && !reaction && !carry && !actor.escape && distance<NEAR && clip==='idle';
      const pressing=actor?.pressing && !exchanging && !actor.serviceOwner && !actor.returning && !actor.escape && !reaction && distance<NEAR &&
        clip==='idle' && Math.hypot(actor.pressing.x-x,actor.pressing.z-z)<.81;
      const repair=actor?.wheel && !actor.serviceOwner && !actor.returning && !actor.escape && !reaction && distance<NEAR &&
        clip==='idle' && Math.hypot(actor.wheel.x-x,actor.wheel.z-z)<.82;
      const seatedTask=(actor?.reading || actor?.piano) && actor.sitting && sheetSeats[clip] && !actor.escape && !reaction && distance<NEAR;
      const manicure=actor?.manicure && !actor.manicure.contact.stopped && actor.sitting && sheetSeats[clip] && !actor.escape && !reaction && distance<NEAR;
      const customer=actor?.sitting && sheetSeats[clip] && (actor.visit?.haircut || actor.replicaHaircut);
      const visit=actor?.serviceOwner;
      const cutting=clip==='cutHair' && !actor?.escape && !reaction && (visit?.haircut || actor?.replicaHaircut);
      if(customer)haircutMesh(entry,member,actor.visit?.item.design?.hair || customer.style);
      const cut=haircutMesh(entry,member,look.haircut);
      const order=actor?.visit?.pickup && !actor.visit.interrupted && !actor.escape?actor.visit:null;
      const pickup=order?.wait>0?order:null;
      if(order && order.at<=order.counter && distance<NEAR)counterCopy(props,order);
      const book=entry.rig && !reaction && (pickup||carry?.startsWith('folio-')) && distance<NEAR;
      // Both actors solve the reach during a direct handoff. Only the
      // current owner submits geometry to the prop batch.
      const exchange=job?.glass?.exchange;
      const partner=exchange && job.actor!==actor;
      const frozen=actor && frozenGrip(exchange||carry,!!actor.serviceOwner);
      const vessel=actor && !reaction && fitCup && entry.rig?.lips && (frozen||coffeeVessel(carry));
      const serving=vessel && job?.glass && (job.actor===actor || partner) && !actor.escape;
      const support=sheetSeats[clip] && actor?.sitting && actor.seat && entry.rig && !reaction && (distance<NEAR || vessel) ?
        seatSupport(actor.seat,(height||entry.height)/entry.height,distance<10 && (mark || actor.patioStop || actor.visit?.table)):null;
      // At zero weight the last pivot may still use a chair clip. Keep
      // the standing origin until the hips start to take weight.
      const seatedPlate=carry && actor?.visit?.pastry===carry;
      const seating=support && (seatedPlate || actor.seat.weight<1 && (!carry || vessel));
      const plant=support && distance<10 && !carry && (support.tableScale || Math.abs(support.footHeight-sheetSeats[clip].footHeight)>.006);
      const words=to.speech && actor && speechPose?.(actor);
      const beat=actor?.conversationBeat;
      const company=clip==='walk' && distance<10?walkingCompany(actor):null;
      const turn=actor?.cafeQuestion;
      const answering=turn && (turn.reading || turn.patio && turn.reading==null);
      const social=actor && !responder && !answering && (!desk || listening) && distance<10 && entry.rig && !reaction && !working && !cutting && !browsing &&
        !customer && !trial && !fitting && !exchanging && !examine && !notes && !playing && !arranging && !keying && !pressing && !seatedTask && !manicure && !hands && !soccerGrip && !actor.escape && (clip==='idle' || sheetSeats[clip] || company)?
        conversation.cue(actor,member,room,words || (beat?.answering && !beat.mood && [.24]),beat?.target || speechPartner?.(actor),company):null;
      const limp=!reaction && actor?.limp && entry.rig && distance<36 && !actor.sitting ? actor.limp : 0;
      // A wound somebody is still on their feet with: an arm held in, a hand on the thigh, folded over the belly.
      const hurt=actor?.wound && !actor.dead && !actor.out ? actor.wound : null;
      const clutch=hurt && !reaction && entry.rig && distance<NEAR && !actor.sitting && cover<0 &&
        (hurt.region==='arm' || hurt.region==='hand' || hurt.region==='gut' || hurt.region==='chest' || hurt.region==='thigh') ? hurt : null;
      const hurrying=actor?.haste && !reaction && !actor.trafficDodge && actor.state==='flee' &&
        !carry && cover<0 && entry.rig && distance<NEAR && gaits.has(clip);
      const release=actor && entry.rig && cups.recovering(actor,dailyTime);
      const free=social && !book && cover<0 && (!carry || vessel);
      const passing=entry.rig && !book && !reaction && distance<12 && cover<0 && (!carry || vessel) && actor?.nearPass;
      const traffic=actor?.traffic && entry.rig && distance<NEAR && !reaction && !hurt && !carry && actor.traffic;
      const check=traffic?.device || (!responder && !working && !actor?.stand && entry.rig && !browsing && !book && distance<NEAR && !reaction && !carry && !hurt && cover<0 && fallCount<capacity &&
        phoneCheck(actor,look,clip,dailyTime,room,free || act || actor?.escape || seating || seatedTask || manicure || fitting || paying ||
          customer || words && !answering || from && fade>0 && !gaits.has(from)));
      const escorted=actor?.streetRole?.escort && entry.rig && !reaction && distance<NEAR && gaits.has(clip);
      const onTable=placed && actor.tablePhone && distance<NEAR &&
        phoneOnTable(actor.tablePhone,x,y,z,heading,(height||entry.height)/entry.height);
      if(onTable){
        const spot=actor.tablePhone;
        if(room>=0)tablePhoneShade(room,spot);
        if(!check){
          point.set(spot.x,spot.y+.005,spot.z);
          toolFrame.setFromAxisAngle(toolUp,heading).multiply(onTable.rotation);
          props.add(roseCase(look)?'sample-street-phone-rose':'sample-street-phone-slate',
            point,heading,toolFrame,null,null,sleepingScreen);
        }
      }
      const rest=support && !desk && distance<10 && !seating && !ride && !words && !customer && !fitting &&
        !eating && !paying && !hurt && cover<0 && !hands && !soccerGrip &&
        seatedRest(actor,dailyTime,distance,check,social);
      if(rest)support.rest=rest;
      const idle=!responder && !cleanup && entry.rig && distance<8 && !free && !words && !carry && !hands && !passing && !traffic &&
        cover<0 && !check && !actor?.onPhone && (clip==='idle' || rest && support?.rest) &&
        idleHabit(actor,look,dailyTime,distance,Boolean(rest));
      let deviceGaze=null,replySmile=0,hatOffset=null,sip=0,drink=null,gripPose=null,bite=null,lightXZ=0,lightY=0;
      const training=actor && !reaction && !actor.escape && !actor.gone && !job?.turning && distance<NEAR &&
        (actor.training || job?.training);
      if(training && entry.rig && fallCount<capacity){
        const running=training.machine.shape==='treadmill';
        const pose=stridePose(entry,running?training.drill.id:'idle',time,fallSample,fitted,null,true);
        athletes.pose(training,entry.rig,pose,matrix,tick,dailyTime,job?.time);
        writeSkinRow(entry.rig,pose,kept,world,pixels,fallCount*stride);
        const row=-(++fallCount);
        to.anim.setXYZ(at,row,row,0);
      }else if((response || ride || boarding || reaction?.fall || reaction?.brace || cleanup || clearing || working || trial || fitting || playing || repair || arranging || keying || pressing || browsing || shelf || examine || exchanging || cutting || customer || seatedTask || eating || paying || delivery || notes || receipt || wine || manicure || soccerGrip || hands) && entry.rig && fallCount<capacity){
        const base=motion.sample(reaction?.fall?reaction.clip:reaction?.brace || working && prep.stage!=='carry' || trial || browsing || shelf || examine || exchanging || cutting || delivery && !job.delivery.seated || (wine || receipt) && !job.point?'idle':clip,reaction?.fall?reaction.time:time,fallSample);
        if(cleanup)motion.blend(base,motion.sample('kneel',time,transition),crouchAmount(cleanup),base);
        if(working && prep.stage==='carry' && from && fade>0){
          motion.blend(base,motion.sample(from==='walk'?'walk':'idle',fromTime,transition),fade,base);
        }
        if((soccerGrip || hands || response) && from && fade>0)motion.blend(base,motion.sample(from,fromTime,transition),fade,base);
        const pose=fitPose(motion,entry.rig,base,fitted,customer||seatedTask||eating||paying||manicure||fitting||delivery && job.delivery.seated?support||sheetSeats[clip]:null,
          clearing?'tray':delivery || fitting || trial && job.demo.model==='shoebox'?carry:null);
        if(boarding){
          fitDoorPose(motion,entry.rig,pose,boarding,time);
        }else if(ride){
          const scale=(height||entry.height)/entry.height;
          const drop=fitCabinPose(entry.rig,pose,ride.profile,{
            height:height||entry.height,passenger:clip==='sit',turn:ride.turn,detail:distance<23,crouch:ride.duck||0,slump:ride.slump,surrender:ride.handsUp||0
          });
          // Put the pelvis at the measured cushion, in the suspension's
          // frame. The street clip's root is well ahead of its seated hips.
          pose.pelvis.fill(0);
          point.set(0,drop,0).applyQuaternion(ride.rotation);
          matrix.makeRotationFromQuaternion(ride.rotation).scale(size.setScalar(scale))
            .setPosition(ride.x+point.x,ride.y+point.y,ride.z+point.z);
          to.mesh.setMatrixAt(at,matrix);
        }
        else if(reaction?.fall){
          fitFallPose(entry.rig,pose,reaction,heading);
          // Down and still with it: round the wound, and hauling themselves along between spells of holding it.
          if(hurt && distance<NEAR)fitWound(entry.rig,pose,hurt,{time:dailyTime,reaction,pull:hurt.pull||0,seed:member});
        }
        else if(reaction?.brace){
          const {from,at}=reaction.brace;
          const enter=reaction.age<.124 && gaits.has(from)?stridePose(entry,from,at,transition,previous):null;
          fitBrace(entry.rig,pose,reaction,heading,enter);
        }
        else if(response)fitResponseHands(entry.rig,pose,response,(height||entry.height)/entry.height);
        else if(cleanup)fitCleanup(entry.rig,pose,cleanup,matrix,props);
        else if(clearing){
          fitClearing(entry.rig,pose,clearing,job,matrix,props);
          carry=null;
        }
        else if(working)for(const part of fitPrepHands(entry.rig,pose,prep,matrix)){
          // Kitchen work is authored about a cup's foot. The crowd batch
          // centres these same cups on a diner's grip.
          const drink=coffeeVessel(part.tool);
          if(drink)part.point.add(new THREE.Vector3(0,drink.height*drink.grip,0).applyQuaternion(part.rotation));
          props.add(part.tool,part.point,heading,part.rotation,null,part.size);
        }
        else if(cutting){
          if(!cutting.crown){
            const guest=visit.person;
            cutting.crown=new THREE.Vector3(guest.x,guest.y+seatHeight(visit.seat)+.92*(guest.look.height||1.76)/1.76,guest.z);
          }
          for(const part of fitBarberHands(entry.rig,pose,cutting,matrix))props.add(part.tool,part.point,heading,part.rotation);
        }
        else if(fitting){
          const {position,rotation}=checkFit(entry.rig,pose,job,actor,matrix);
          if(position){
            toolFrame.setFromAxisAngle(toolUp,heading).multiply(rotation);
            props.add(box,position.applyMatrix4(matrix),heading,toolFrame);
            carry=null;
          }
        }
        else if(trial){
          const fittedItem=fitTrial(entry.rig,pose,job,(height||entry.height)/entry.height,actor,matrix);
          if(job.actor===actor){
            toolFrame.setFromAxisAngle(toolUp,heading).multiply(fittedItem.rotation);
            const sample=box || (job.demo.model==='album'?carry:'sample-'+carry);
            props.add(sample,fittedItem.position.applyMatrix4(matrix),heading,toolFrame,null,null,fittedItem.touch);
            carry=null;
          }
        }
        else if(playing && act)fitSubwayAct(entry.rig,pose,act,matrix);
        else if(playing && actor.dj){
          mixRecords(entry.rig,pose,actor.dj,matrix,dailyTime);
          monitorFit(entry,pose,matrix,props);
        }
        else if(playing)danceStep(entry.rig,pose,actor.dancing,dailyTime);
        else if(arranging){
          const bundle=fitFlorist(entry.rig,pose,actor.florist,matrix,dailyTime);
          props.add(actor.florist.kind,bundle.point,heading,bundle.rotation);
          const cutEnds=new THREE.Vector3(0,-.138,0).applyQuaternion(bundle.rotation).add(bundle.point);
          counterShade(room,cutEnds,.071);
        }
        else if(keying)fitCheckout(entry.rig,pose,actor.keying,matrix,time);
        else if(pressing){
          const iron=fitPress(entry.rig,pose,actor.pressing,matrix,dailyTime);
          props.add('prepIron',iron.point,heading,iron.rotation);
          for(const dz of [-.051,.051]){
            const base=new THREE.Vector3(0,-.093,dz).applyQuaternion(iron.rotation).add(iron.point);
            counterShade(room,base,.073);
          }
        }
        else if(repair){
          const tool=fitWheelWork(entry.rig,pose,actor.wheel,matrix,dailyTime);
          props.add('prepPolish',tool.point,heading,tool.rotation);
        }
        else if(exchanging){
          const pass=fitExchange(entry.rig,pose,job,matrix,heading,job.actor!==actor);
          if(pass.visible){
            toolFrame.setFromAxisAngle(toolUp,heading).multiply(pass.rotation);
            const point=pass.position.applyMatrix4(matrix);
            props.add(job.parcel.id,point,heading,toolFrame);
            counterShade(room,point.clone().addScaledVector(toolUp,.028-(job.parcel.height??.365)),.104);
          }
          carry=null;
        }
        else if(examine){
          const sample=job.exhibit;
          const held=fitInspection(entry.rig,pose,sample,matrix,heading);
          if(sample.held){
            const {fit,item}=sample.mount;
            toolFrame.setFromAxisAngle(toolUp,heading).multiply(held.rotation);
            props.add(item.sku,held.position.applyMatrix4(matrix),heading,toolFrame,null,size.setScalar(fit.scale));
            counterShade(room,held.position,Math.min(.141,fit.w*.52));
          }
          carry=null;
        }
        else if(browsing)fitBrowsing(entry.rig,pose,browsing,matrix,time);
        else if(shelf){
          const pick=fitStockPick(entry.rig,pose,job.shelf,matrix,1-job.time/job.shelf.duration,time);
          if(job.shelf.held)props.add(job.shelf.id,pick.point,heading,pick.rotation);
          carry=null;
        }
        else if(notes)fitOrderPad(entry.rig,pose,job,matrix,props);
        else if(paying)fitGuestPayment(entry.rig,pose,job,matrix);
        else if(receipt){
          fitCheck(entry.rig,pose,job,matrix);
          carry=null;
        }
        else if(wine){
          fitWineService(entry.rig,pose,job,matrix,props);
          carry=null;
        }
        else if(delivery){
          const served=fitDelivery(entry.rig,pose,job,matrix,dishRadius(carry));
          rememberGrip(visit?.load || visit?.lifted && visit,served.point,served.heading);
          props.add(carry,served.point,served.heading);
          counterShade(room,served.point,.144);
          carry=null;
        }
        else if(eating && job.meal.pastry){
          bite=fitPastry(entry.rig,pose,job,matrix);
          if(bite.key)props.add(bite.key,bite.point,heading,bite.rotation);
          carry=null;
        }
        else if(eating){
          bite=fitDiner(entry.rig,pose,job,matrix,props);
          carry=null;
        }
        else if(seatedTask && actor.piano)fitPianist(entry.rig,pose,actor.piano,matrix);
        else if(seatedTask)fitReader(entry.rig,pose,actor.reading,matrix,dailyTime,props);
        else if(manicure){
          const brush=fitManicure(entry.rig,pose,actor.manicure,matrix,dailyTime,props,to.mesh.geometry,kept);
          if(brush)props.add('polishBrush',brush.point,heading,brush.rotation);
        }
        else if(customer)hatOffset=fitHaircutCustomer(entry.rig,pose,customer,entry.crown,entry.hasHat,matrix);
        else if(hands){fitPitchFeet(entry.rig,pose);fitBasketballHands(entry.rig,pose,hands,(height||entry.height)/entry.height);}
        else{fitPitchFeet(entry.rig,pose);fitSoccerGrip(entry.rig,pose,matrix,soccerGrip);}
        release?.(pose);
        writeSkinRow(entry.rig,pose,kept,world,pixels,fallCount*stride);
        if(room>=0 && (keying || pressing || working || manicure || playing || trial || delivery || receipt || wine || seatedTask || eating || paying || examine || exchanging)){
          counterHands(room,entry.rig,world,matrix);
        }
        const row=-(++fallCount);
        to.anim.setXYZ(at,row,row,0);
      }else if(hurrying && fallCount<capacity){
        const pose=transitionPose(entry,clip,time,from,fromTime,fade,null,true,limp);
        fitHurry(entry.rig,pose,actor,(height||entry.height)/entry.height);
        // Head down under fire. A hand that is holding a wound stays on it.
        if(actor.fear?.ducking>0 && !clutch)fitDucking(entry.rig,pose,actor.fear.ducking,member);
        if(clutch)fitWound(entry.rig,pose,clutch,{time:dailyTime,seed:member});
        release?.(pose);
        writeSkinRow(entry.rig,pose,kept,world,pixels,fallCount*stride);
        const row=-(++fallCount);
        to.anim.setXYZ(at,row,row,0);
      }else if((escorted || idle || traffic || typing || book || parcel || carton || vessel || free || passing || check || seating || rest || plant || limp || clutch) && fallCount<capacity && (clip==='idle' || clip==='walk' || sheetSeats[clip] || check && actor.streetRole)){
        const seated=Boolean(sheetSeats[clip]),scale=(height||entry.height)/entry.height;
        // Fit both contacts before blending, including when the free arm
        // waves or the other hand is following a cup.
        // A fitted drink chooses the actual carrying hand later. Baking
        // the generic left-hand pose here also raised the empty arm on
        // a right-hand pickup, through walking and sitting down.
        const baseCarry=parcel || carton || vessel?null:carry;
        let pose;
        if(seating){
          const {seat}=actor;
          pose=sitDown(motion,entry.rig,seat,time,fromTime,fallSample,transition,fitted,baseCarry,scale,support);
          // Blend from the same planted idle as the last step. The raw
          // idle clip lacks the personal sway, shoe lift and arm swing.
          if(seat.weight<.21){
            const stance=stridePose(entry,'idle',fromTime||0,transition,previous,baseCarry);
            blendStride(pose,stance,1-seat.weight/.21);
          }
          if(seatedPlate){
            // A baked chair row has no cargo. Follow the fitted palm
            // through the pivot, up to the first frame of delivery.
            const {view,table}=actor.visit;
            const point=supportPlate(entry.rig,pose,matrix,view.floor+table.h+.001,seat.weight);
            props.add(carry,point.applyMatrix4(matrix),heading);
            carry=null;
          }
        }else if(!seated && gaits.has(clip) && (!from || !fade || gaits.has(from))){
          pose=transitionPose(entry,clip,time,from,fromTime,fade,baseCarry,!!check,limp);
        }else{
          const base=motion.sample(clip==='walk'?walkClip(entry.walkStyle):clip,time,fallSample);
          if(from && fade>0)motion.blend(base,motion.sample(from==='walk'?walkClip(entry.walkStyle):from,fromTime,transition),fade,base);
          pose=fitPose(motion,entry.rig,base,fitted,support||sheetSeats[clip],baseCarry);
          if(!seated)streetStance(entry.rig,pose,time,clip==='idle'?0:1,!!baseCarry);
        }
        const rhythm=vessel && drinkRhythm(actor,look,dailyTime,exchange||carry);
        sip=(drinking||rhythm)?.lift||0;
        if(idle)fitIdleHabit(entry.rig,pose,idle,(rest?.amount??1)*(1-(fade||0)));
        if(free)gesture(entry.rig,pose,social,!!vessel,(1-sip)*(1-(fade||0))*(1-(check?.lift||0)));
        if(passing)makeRoom(entry.rig,pose,passing,Boolean(vessel||check));
        if(clutch)fitWound(entry.rig,pose,clutch,{time:dailyTime,seed:member});
        if(traffic)fitTraffic(entry.rig,pose,traffic);
        if(escorted){
          // Keep the wrists behind the back while the legs follow the
          // actual length and phase of each step to the car.
          const arms=fitPose(motion,entry.rig,motion.sample('cuffed',time,transition),previous);
          for(const [name,i] of entry.rig.index){
            if(/^(?:upperarm|lowerarm|hand|thumb|index|middle|ring|pinky)_/.test(name))pose.q[i]=arms.q[i].slice();
          }
        }
        if(check?.seated)readers.notice(actor,check,x,y,z,heading,height||entry.height,room);
        const phone=check && fitStreetPhone(entry.rig,pose,check,scale,
          phoneOverDrink(mark,placed,x,y,z,heading),onTable);
        if(phone && !check.empty){
          deviceGaze=phone.eyes;
          replySmile=phone.smile;
          toolFrame.setFromAxisAngle(toolUp,heading).multiply(phone.rotation);
          const power=(1+Math.min(0,phone.screen[2]))*(check.rose?.45:1);
          packScreenLight(screenLight,phone.position,toolFrame,power);
          lightXZ=screenLight.x;lightY=screenLight.y;
          phone.screen[3]=meetup(actor,check,x,z,phone.screen[3]);
          props.add(check.rose?'sample-street-phone-rose':'sample-street-phone-slate',
            phone.position.applyMatrix4(matrix),heading,toolFrame,null,null,phone.screen);
        }
        if(parcel || carton){
          const held=pizza?carryPizzaBox(entry.rig,pose,scale,receiving,actor):
            carton?carryBox(entry.rig,pose,scale):fitParcel(entry.rig,pose);
          toolFrame.setFromAxisAngle(toolUp,heading).multiply(held.rotation);
          if(carry)props.add(box||carry,held.position.applyMatrix4(matrix),heading,toolFrame);
          carry=null;
        }
        if(book){
          const held=fitBook(entry.rig,pose,scale,entry.near.mesh.geometry.attributes.position.array,pickup,matrix);
          toolFrame.setFromAxisAngle(toolUp,heading).multiply(held.rotation);
          props.add(pickup?.item.sku||carry,held.position.applyMatrix4(matrix),heading,toolFrame);
          carry=null;
        }
        if(coffee)gripPose=pose;
        if(serving)drink=fitGlassDelivery(entry.rig,pose,vessel,job,matrix,rhythm,partner);
        else if(typing)drink=fitTyping(entry.rig,pose,desk,matrix,draft,drinking && {
          mark,sip:()=>fitTableSip(entry.rig,pose,vessel,mark,matrix,rhythm,drinking)
        });
        else if(drinking)drink=fitTableSip(entry.rig,pose,vessel,mark,matrix,rhythm,drinking);
        else if(vessel)drink=fitDrink(entry.rig,pose,vessel,{...rhythm,motion:clip==='walk'?1-(fade||0):0,seated,scale,
          seatWeight:seated?actor.seat?.weight:0,
          shelter:passing?.side>0?passing.amount:0});
        release?.(pose);
        writeSkinRow(entry.rig,pose,kept,world,pixels,fallCount*stride);
        if((room>=0 || mark?.patio || actor?.patioStop) && room===currentRoom){
          if((typing || drinking) && distance<7 && !serving)tableSound?.(actor,placed,drinking,listening?null:draft,dailyTime);
          if(phone && check.mode==='text' && distance<4)handsetSound?.(actor,check,dailyTime);
        }
        if((serving || phone || typing) && room>=0)counterHands(room,entry.rig,world,matrix);
        const row=-(++fallCount);
        to.anim.setXYZ(at,row,row,0);
      }else if((release || distance<14 && fade>0 && gaits.has(from)) && !carry && cover<0 && entry.rig && fallCount<capacity && gaits.has(clip)) {
        const pose=transitionPose(entry,clip,time,from,fromTime,fade);
        release?.(pose);
        writeSkinRow(entry.rig,pose,kept,world,pixels,fallCount*stride);
        const row=-(++fallCount);
        to.anim.setXYZ(at,row,row,0);
      }else{
        const first=samplePose(entry,sample[0]);
        const second=sample[2]>0 && sample[1]!==sample[0] ? samplePose(entry,sample[1]) : first;
        to.anim.setXYZ(at,first,second,sample[2]);
      }
      // A chair instance starts at the cushion. Its legs extend below
      // local zero, so mark this frame for the clothing shader. Lighting
      // uses the integer part, including room -1 on the street.
      const raised=sheetSeats[clip] || ride || clip==='sit' || clip==='sitTalk' || clip==='drive';
      const marks=actor?.wound?markCode(actor.wound):actor?.wounds?1:0;
      to.anim.setW(at,room+(raised?.5:0)+marks/MARK_SCALE);
      let attention=0,gaze=null;
      if(actor && entry.rig && distance<13 && (!typing || listening) && !ride && !trial && !fitting && !bite && !customer && !working && !notes && !cutting && !reaction && !soccerGrip && !hands && (!hurrying || actor.eyesOn)){
        let aim=glances.pose(actor,member,clip,x,y,z,heading,height||entry.height,room,social,rest);
        gaze=deviceGaze||aim;
        attention=gaze?.attention||0;
        const focus=check?.lift||sip||(idle && (idle.style==='hands' || idle.style==='sleeve')?idle.amount:0);
        if(aim && focus>0)aim={yaw:aim.yaw*(1-focus),pitch:aim.pitch*(1-focus)};
        if(aim){
          const a=to.anim.getX(at),b=to.anim.getY(at);
          if(a<0)turnHead(pixels,(-1-a)*stride,entry.rig,compact,aim);
          else {
            turnHead(sampled,a*stride,entry.rig,compact,aim);
            if(b!==a)turnHead(sampled,b*stride,entry.rig,compact,aim);
          }
          if(!focus && entry.rig.iris && actor.talkingTo && !actor.eyesOn && attention>.035){
            const target=readers.listener(actor,x,y,z,heading);
            if(target){
              const base=compact[entry.rig.index.get('Head')]*12;
              const from=a<0?-1-a:a, toRow=b<0?-1-b:b;
              followEyes(gaze,target,(height||entry.height)/entry.height,entry.rig.iris,
                a<0?pixels:sampled,base+from*stride,base+toRow*stride,to.anim.getZ(at));
            }
          }
        }
      }
      let faceCode=1;
      if(to.speech){
        const effort=clip==='sprint'?1:clip==='jog'?.57:0;
        const atWork=working||typing||notes||paying||seatedTask||cutting||bite||manicure;
        const focus=Math.min(1,check?.lift||sip||(atWork ? .54 : 0))*(1-(check?.glance?.eyes||0));
        // Fright and pain show in the face as a blow does.
        const shaken=!!(reaction||actor?.escape||hurt||actor?.fear?.stage==='act'&&actor.fear.level>=.5);
        const expression=actor && expressions.pose(actor,member,gaze,social,words,focus,shaken,effort);
        const smile=(expression?.smile||0)+replySmile;
        faceCode=expression?.code||1;
        if(bite)to.speech.setXYZW(at,.48*bite.open+.064*bite.chew,-.084*bite.open,.054*bite.chew,.068*bite.chew);
        else if(words && social?.line)to.speech.setXYZW(at,words[0],words[1]+smile*.65,words[2],words[3]);
        else if(words)to.speech.setXYZW(at,...words);
        else if(hurt)to.speech.setXYZW(at,.16+.1*Math.sin(dailyTime*2.3+member),-.3,0,.14);
        else if(shaken)to.speech.setXYZW(at,.12,-.21,0,.11);
        else if(sip>0)to.speech.setXYZW(at,.042*sip,-.068*sip,.18*sip,-.04*sip);
        else if(social?.mouth)to.speech.setXYZW(at,.39*social.mouth,smile+.38*attention,.18*social.mouth,.08*social.accent);
        else to.speech.setXYZW(at,.043*attention,smile+.52*attention,0,attention ? -.06*attention : 0);
      }
      const restyled=cut && cut.mesh.count<capacity;
      to.groom.setXYZW(at,hatOffset?.x||0,hatOffset?.y||0,hatOffset?.z||0,restyled?faceCode:-faceCode);
      const loose=!ride && !actor?.sitting && !reaction?.fall;
      const pack=distance<DISTANT && !ride && bags.add(actor,look,entry.bag,to,at,skinPoint,dailyTime,room);
      if(restyled){
        const slot=cut.mesh.count++;
        cut.mesh.setMatrixAt(slot,matrix);
        cut.anim.setXYZW(slot,to.anim.getX(at),to.anim.getY(at),to.anim.getZ(at),to.anim.getW(at));
        cut.groom.setXYZW(slot,hatOffset?.x||0,hatOffset?.y||0,hatOffset?.z||0,0);
        trail(actor,entry,cut,slot,heading,distance,loose,pack);
      }else trail(actor,entry,to,at,heading,distance,loose,pack);
      if (actor && (actor.talkingTo || actor===tracked || distance<Math.max(16,shotRange))) {
        submitted.set(actor,{entry,to,at,tick,x:actor.x,y:actor.y||0,z:actor.z});
      }
      for (const key of ['top','bottom']) {
        colour.setHex(look[key]); to[key].setXYZW(at,colour.r,colour.g,colour.b,key==='top'?lightXZ:lightY);
      }
      if(clip==='giveCash' && carry==='cash')props.add('cash',palmAt(entry,sample,matrix),heading);
      if(clip==='cutHair' && !cutting){
        const grip=palmAt(entry,sample,matrix),row=rows.get(clip),index=frame(row,time);
        const a=Math.floor(index)*5,b=((Math.floor(index)+1)%row.count)*5,t=index%1;
        entry.page(row.first+a/5);
        entry.page(row.first+b/5);
        toolFrame.fromArray(entry.shears,a).slerp(toolNext.fromArray(entry.shears,b),t);
        toolFrame.premultiply(toolNext.setFromAxisAngle(toolUp,heading));
        const spread=entry.shears[a+4]*(1-t)+entry.shears[b+4]*t;
        for(const [part,angle] of [['shearA',-spread],['shearB',spread]]){
          toolNext.setFromAxisAngle(toolUp,angle).premultiply(toolFrame);
          props.add(part,grip,heading,toolNext);
        }
      }else if(clip==='curlWeight')props.add('dumbbell',palmAt(entry,sample,matrix),heading);
      if(drink && !partner){
        toolFrame.setFromAxisAngle(toolUp,heading).multiply(drink.rotation);
        const grip=(frozen?drink.position:drink.gripCentre).applyMatrix4(matrix);
        const setting=actor.serviceOwner?.table && !actor.serviceOwner.pickupSpot && (vessel.saucer || vessel.sideDish || vessel.bottle);
        rememberGrip(visit?.load || visit?.lifted && visit,grip,heading,toolFrame,vessel?.height*vessel?.grip||0);
        props.add(setting?'set-'+carry:carry,grip,heading,toolFrame);
        if(room>=0 && (!drinking || !vessel.saucer))counterShade(room,grip,vessel.radius*1.3);
        if(coffee)cups.follow(actor,tick,dailyTime,grip,toolFrame,entry.rig,gripPose,sip);
        else if(room<0 && actor.run && !actor.sitting && actor.carry===carry)cups.followOrder(actor,tick,sip);
      }
      else if(carry && rowFor(clip,carry).carry){
        const hand=palmAt(entry,sample,matrix);
        rememberGrip(visit?.load || visit?.lifted && visit,hand,heading);
        if(carry.startsWith('folio-')){
          // Distant figures use the baked flat-palm row.
          hand.y+=.019;
          toolFrame.setFromAxisAngle(toolUp,heading).multiply(toolNext.set(-Math.SQRT1_2,0,0,Math.SQRT1_2));
          props.add(carry,hand,heading,toolFrame);
        }else props.add(box||carry,hand,heading);
      }
      if(cover>=0)umbrellas.add(cover,palmAt(entry,sample,matrix),heading,height||entry.height,time);
      return true;
    },
    end(){
      umbrellas?.end();bags.end();athletes.finish(tick);
      // Sent whole: three's way of sending rows first asks the card for three of its settings, and each answer waits
      // for the card to finish everything it has been handed.
      if(fallCount>falls.image.height){
        const height=Math.min(capacity,THREE.MathUtils.ceilPowerOfTwo(fallCount));
        falls.dispose();
        falls.image={data:pixels.subarray(0,height*stride),width:kept.length*3,height};
      }
      if(fallCount)falls.needsUpdate=true;
      if(used)poses.needsUpdate=true;
      // A mesh nobody is drawn from this frame is not handed to the renderer at all: there are three for each of a
      // hundred kinds of people, and each would be set up for every pass only to draw nothing.
      // With dozens of outfits to each of a hundred people, figures are kept only while they are being seen: past KEPT of
      // them, the ones longest out of the picture are let go, and built again if that person in that outfit comes back.
      tick++;
      for(const entry of types.values()) if(entry?.near && levels(entry).some(to=>to.mesh.count>0)) entry.seen=tick;
      const excess=types.size-queue.size-loading-KEPT;
      if(tick%60===0 && excess>0){
        const idle=[...types].filter(([,entry])=>entry?.near && tick-(entry.seen||0)>120).sort((a,b)=>(a[1].seen||0)-(b[1].seen||0));
        for(const [member,entry] of idle.slice(0,excess)){
          disposeEntry(entry);
          types.delete(member);
        }
      }
      for(const entry of types.values()) if(entry?.near) for(const to of levels(entry)) {
        to.mesh.visible=to.mesh.count>0;
        if(to.mesh.visible)actorBounds(to.mesh);
        // Only the people drawn are sent: a batch has room for hundreds and usually holds a handful.
        uploadInstances(to.instances,to.mesh.count);
        uploadInstances(to.mesh.instanceMatrix,to.mesh.count);
      }},
    dispose(){
      athletes.finish();
      disposed=true;poses.dispose();falls.dispose();queue.clear();props.dispose();umbrellas?.dispose();bags.dispose();
      for(const entry of types.values())if(entry?.near)disposeEntry(entry);
      types.clear();group.removeFromParent();
    },
  };
}
