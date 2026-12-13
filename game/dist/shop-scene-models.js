import * as THREE from './vendor/three.module.min.js';
import { roomPoint } from './room.js';
import { checkoutAxes } from './checkout-model.js';
import { lightRoomSurface } from './room-finish.js';
import { shareUniforms } from './gfx-common.js';

const sources = new Map();

function borrowModel(id) {
  let entry=sources.get(id);
  if(!entry){
    const controller=new AbortController();
    const ready=import('./vendor/GLTFLoader.min.js').then(async ({GLTFLoader})=>{
      const url=new URL('./assets/shop-scenes/'+id+'.glb',import.meta.url);
      const response=await fetch(url,{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(30000)])});
      if(!response.ok)throw Error(id+' returned HTTP '+response.status);
      const {scene}=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'');
      const mesh=scene.getObjectByProperty('isMesh',true);
      if(!mesh?.material.map)throw Error('Missing textured mesh in '+id);
      scene.updateMatrixWorld(true);
      mesh.geometry.applyMatrix4(mesh.matrixWorld);
      mesh.geometry.computeBoundingBox();
      return mesh;
    });
    entry={ready,controller,users:0};sources.set(id,entry);
  }
  entry.users++;
  return {ready:entry.ready,release(){
    if(--entry.users)return;
    sources.delete(id);
    entry.controller.abort();
    entry.ready.then(mesh=>{
      mesh.geometry.dispose(); const map=mesh.material.map;
      mesh.material.dispose();map.dispose();map.source.data?.close?.();
    },()=>{});
  }};
}

// Original fixtures share the batched room geometry. Hide only the triangle
// ranges whose matching replacement has actually finished loading.
function fixtureVisibility(geometry, ranges, thing, visible) {
  const range=ranges.get(thing);
  if(!range || !range.count)return;
  if(!geometry.index){
    const count=geometry.attributes.position.count;
    const indices=count>65535?new Uint32Array(count):new Uint16Array(count);
    for(let i=0;i<count;i++)indices[i]=i;
    geometry.setIndex(new THREE.BufferAttribute(indices,1).setUsage(THREE.DynamicDrawUsage));
  }
  const index=geometry.index;
  for(let i=range.start;i<range.start+range.count;i++)index.array[i]=visible?i:range.start;
  index.addUpdateRange(range.start,range.count);index.needsUpdate=true;
}

export function buildShopScenes(parent, room, y, geometry, ranges, mask) {
  const placements=room.shopScenes||[], groups=new Map();
  function showFallback(spots,visible){
    for(const p of spots)for(const thing of p.fixtures||[p.fixture])
      fixtureVisibility(geometry,ranges,thing,visible);
  }
  for(const p of placements){
    if(!groups.has(p.id))groups.set(p.id,[]);
    groups.get(p.id).push(p);
  }
  let current=null;
  function deactivate(){
    if(!current)return;
    for(const {mesh,spots} of current.parts){
      mesh.removeFromParent();mesh.dispose();
      showFallback(spots,true);
    }
    for(const material of current.materials)material.dispose();
    for(const model of current.models)model.release();
    current=null;
  }
  function activate(){
    if(current)return current.ready;
    if(!placements.length || typeof window==='undefined')return Promise.resolve();
    const state={parts:[],materials:[],models:[]};
    current=state;
    state.ready=Promise.all([...groups].map(async ([id,spots])=>{
      const model=borrowModel(id);state.models.push(model);
      try {
        const source=await model.ready;
        if(current!==state)return;
        const measured=source.geometry.boundingBox.getSize(new THREE.Vector3());
        const fitted=Boolean(source.geometry.getAttribute('color'));
        const material=new THREE.MeshBasicMaterial({map:source.material.map,fog:false,vertexColors:fitted,
          side:fitted?THREE.DoubleSide:THREE.FrontSide});
        if(mask)material.onBeforeCompile=(shader,renderer)=>{
          mask(shader,renderer);
          shader.vertexShader=shader.vertexShader.replace('vec3 local = position - shopFront.xyz',
            'vec3 local = (instanceMatrix * vec4(position,1.)).xyz - shopFront.xyz');
        };
        if(id==='diner-booth' && room.finish?.upholstery){
          // The source has oxblood vinyl, chrome piping and dark plinths.
          // Select the red leather, retaining its stitched highlights.
          const compile=material.onBeforeCompile, key=material.customProgramCacheKey();
          material.customProgramCacheKey=()=>key+'|upholstery';
          material.onBeforeCompile=function(shader,renderer){
            compile.call(this,shader,renderer);
            shader.uniforms.upholstery={value:new THREE.Color(room.finish.upholstery)};
            shader.fragmentShader='uniform vec3 upholstery;\n'+shader.fragmentShader.replace(
              '#include <map_fragment>',`#include <map_fragment>
              float vinyl=smoothstep(.009,.091,diffuseColor.r-max(diffuseColor.g,diffuseColor.b));
              vec3 dyed=upholstery*diffuseColor.r*2.5+vec3(.43*diffuseColor.b);
              diffuseColor.rgb=mix(diffuseColor.rgb,dyed,vinyl);`);
          };
        }
        lightRoomSurface(material,room,y,true,true,fitted);
        shareUniforms(material);
        state.materials.push(material);
        const mesh=new THREE.InstancedMesh(source.geometry,material,spots.length);
        mesh.name=id;
        const pose=new THREE.Object3D();
        spots.forEach((p,i)=>{
          const [x,z]=roomPoint(room,p.a,p.b);
          const axes=checkoutAxes(room,...p.face);
          const [fx,fz]=roomPoint(room,p.a+axes.va,p.b+axes.vb);
          pose.position.set(x,y+p.y,z);pose.rotation.y=Math.atan2(fx-x,fz-z);
          if(p.size)pose.scale.fromArray(p.size).divide(measured);
          else pose.scale.setScalar(1);
          pose.updateMatrix();
          mesh.setMatrixAt(i,pose.matrix);
        });
        parent.add(mesh);state.parts.push({mesh,spots});
        showFallback(spots,false);
      } catch(error) { if(current===state)console.warn('Could not load '+id,error); }
    }));
    return state.ready;
  }
  return {activate,deactivate};
}
