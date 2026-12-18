import {trainingMirror} from './fitness-detail.js';
import {ROOM_LAYER} from './gfx-common.js';
import {fittingGlass} from './display-stock.js';
import {stationOpening} from './salon-detail.js';
import * as THREE from './vendor/three.module.min.js';
import {roomPoint,roomLocal,CEILING} from './room.js';

// One pass per visible wall covers all the reflecting openings on that
// plane, including a full-length rear mirror in a fitted boutique.
export function buildShopMirrors(room,y,group,clip){
  const mirror=trainingMirror(room);
  if(mirror)return buildRoomMirror(room,y,group,{clip,shop:true,side:-mirror.side,
    name:'Training mirrors',sections:mirror.sections});
  if(room.finish?.footwear){
    const bench=room.things.find(t=>t.tryOn && t.mirror);
    if(!bench)return null;
    const {a,b,half,bottom,top}=bench.mirror;
    return buildRoomMirror(room,y,group,{clip,shop:true,side:bench.face[0],name:'Fitting mirror',
      sections:[[[a,b-half,bottom],[a,b+half,bottom],[a,b+half,top],[a,b-half,top]]]});
  }
  const stations=room.things.filter(t=>t.shape==='stylingStation');
  const rear=fittingGlass(room);
  if(!stations.length && !rear)return null;
  const planeA=rear?.a??(stations[0].a-stations[0].w/2+.133);
  const planeB=rear?.b??0;
  const sections=rear?[rear.outline().map(([a,h])=>[a,planeB,h])]:
    stations.map(t=>stationOpening(t).map(([u,h])=>[planeA,t.b+u,h]));
  return buildRoomMirror(room,y,group,{clip,shop:true,sections,rear:!!rear,
    name:rear?'Fitting mirror':'Styling mirrors'});
}

// A window can expose just a small slice of the far end of a mirrored
// wall. Project each opening separately and clip to the shop frontage.
// A bounding sphere for the whole row would fire on every walk past.
function streetCoverage(room,sections,geometry){
  const p=new THREE.Vector4(),clip=new THREE.Matrix4(),positions=geometry.attributes.position;
  return (eye,mesh,camera)=>{
    if(eye.b<-6.5 || eye.b>room.depth+.25 || Math.abs(eye.a)>room.width*.5+4.5)return 0;
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    let i=0,area=0;
    for(const panel of sections){
      let left=1,right=-1,top=-1,bottom=1;
      for(const [a,b] of panel){
        const j=i++;
        if(eye.b<0){
          const through=eye.a+(a-eye.a)*(-eye.b)/(b-eye.b);
          if(Math.abs(through)>room.width*.5-.055)continue;
        }
        p.set(positions.getX(j),positions.getY(j),positions.getZ(j),1).applyMatrix4(clip);
        if(p.w<=camera.near)continue;
        const x=p.x/p.w,y=p.y/p.w;
        left=Math.max(-1,Math.min(x,left));right=Math.min(1,Math.max(x,right));
        bottom=Math.max(-1,Math.min(y,bottom));top=Math.min(1,Math.max(y,top));
      }
      // Peripheral slivers receive the room's diffuse glass treatment.
      const middle=(left+right)*.5;
      if(right>left && top>bottom)area+=(right-left)*(top-bottom)*.25*(1-middle*middle);
    }
    return area;
  };
}

// Fit one reflected frustum around the pieces of glass on a wall. Reuse
// a single allocation at every distance. Only rasterize enough texels to
// cover the projected glass, with a margin for motion between updates.
function mirrorCrop(geometry){
  const clip=new THREE.Matrix4(),crop=new THREE.Matrix4(),p=new THREE.Vector4();
  const positions=geometry.attributes.position;
  return function frame(camera,mesh,canvas,target,bias){
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    let x0=1,y0=1,x1=-1,y1=-1;
    for(let i=0;i<positions.count;i++){
      p.set(positions.getX(i),positions.getY(i),positions.getZ(i),1).applyMatrix4(clip);
      if(p.w<=.01){x0=y0=-1;x1=y1=1;break;}
      const x=p.x/p.w,y=p.y/p.w;
      x0=Math.min(x0,x);x1=Math.max(x1,x);
      y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    x0=Math.max(-1.08,x0-.075);x1=Math.min(1.08,x1+.075);
    y0=Math.max(-1.08,y0-.075);y1=Math.min(1.08,y1+.075);
    if(x0>=x1 || y0>=y1)return false;
    const dx=x1-x0,dy=y1-y0;
    crop.set(2/dx,0,0,-(x0+x1)/dx, 0,2/dy,0,-(y0+y1)/dy, 0,0,1,0, 0,0,0,1);
    camera.projectionMatrix.premultiply(crop);
    const w=Math.min(target.width,Math.ceil((canvas?.width||1024)*dx*.5));
    const h=Math.min(target.height,Math.ceil((canvas?.height||768)*dy*.5));
    target.viewport.set(0,0,w,h);target.scissor.copy(target.viewport);target.scissorTest=true;
    const sx=w*.5/target.width,sy=h*.5/target.height;
    bias.set(sx,0,0,sx, 0,sy,0,sy, 0,0,.5,.5, 0,0,0,1);
    return true;
  };
}

// For a small reflection, intersect the reflected ray with this room's
// actual floor, ceiling and walls. No photographs, cubemap or scene pass.
const glassVaryings=/* glsl */`
  varying vec4 salonUv;
  varying vec3 salonPoint;
  varying vec3 salonPath;
`;
const glassVertex=/* glsl */`
  vec4 salonWorld=modelMatrix*vec4(transformed,1.);
  salonUv=salonProject*salonWorld;
  salonPoint=salonFrame*(transformed-salonOrigin);
  salonPath=salonFrame*reflect(salonWorld.xyz-cameraPosition,salonNormal);
`;
const glassFragment=/* glsl */`
  vec3 silver=vec3(0.);
  if(salonReady<1.){
    vec3 stepDir=step(vec3(0.),salonPath);
    vec3 span=salonBounds*stepDir-vec3(salonBounds.x*.5,0.,0.);
    vec3 reach=(span-salonPoint)*(stepDir*2.-1.)/max(abs(salonPath),vec3(.0001));
    float t=max(.0,min(reach.x,min(reach.y,reach.z)));
    vec3 at=salonPoint+t*salonPath;
    float wall=smoothstep(.95,1.19,at.y);
    float face=smoothstep(.04,.37,at.y)*(1.-smoothstep(2.72,3.12,at.y));
    float spill=1./(1.+.16*at.z*at.z);
    vec3 paint=mix(salonPanel,salonPaint,wall);
    vec3 trim=mix(salonFloor,vec3(.118,.092,.069),wall);
    silver=mix(trim,paint,face)*(.27+.29*face+.42*spill);
    silver+=vec3(.18,.21,.24)*spill+vec3(.024,.022,.014);
  }
  if(salonReady>.0){
    vec3 reflection=texture2DProj(salonReflection,salonUv).rgb;
    silver=mix(silver,reflection*vec3(.91,.95,.93)+vec3(.022,.027,.025),salonReady);
  }
  outgoingLight=silver;
  #include <opaque_fragment>
`;

// Sections share a plane. Side is the direction from the wall into the room.
export function buildRoomMirror(room,y,group,{clip,sections,rear=false,side=1,name,visible,shop=false}){
  const [planeA,planeB]=sections[0][0], points=[], indices=[];
  function polygon(section){
    const start=points.length/3;
    for(const [a,b,h] of section){
      const [x,z]=roomPoint(room,a,b);points.push(x,y+h,z);
    }
    for(let k=2;k<section.length;k++)indices.push(start,start+k-1,start+k);
  }
  for(const section of sections)polygon(section);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geometry.setIndex(indices);
  const material=new THREE.MeshBasicMaterial({color:'#abb6b2',side:THREE.DoubleSide,fog:false});
  const texture={value:null}, project={value:new THREE.Matrix4()}, ready={value:0};
  material.customProgramCacheKey=()=>'salon-mirror-'+Boolean(clip);
  const frame=new THREE.Matrix3().set(room.tx+(room.skew||0)*room.nx,0,room.tz+(room.skew||0)*room.nz,
    0,1,0, -room.nx,0,-room.nz);
  material.onBeforeCompile=shader=>{
    clip?.(shader);
    shader.uniforms.salonReflection=texture;shader.uniforms.salonProject=project;shader.uniforms.salonReady=ready;
    shader.uniforms.salonFrame={value:frame};
    shader.uniforms.salonNormal={value:normal};
    shader.uniforms.salonOrigin={value:new THREE.Vector3(room.x,y,room.z)};
    shader.uniforms.salonBounds={value:new THREE.Vector3(room.width,CEILING,room.depth)};
    shader.uniforms.salonPaint={value:new THREE.Color(room.wall??0xe8dece)};
    shader.uniforms.salonPanel={value:new THREE.Color(room.finish?.feature??0x4b4b46)};
    shader.uniforms.salonFloor={value:new THREE.Color(room.floor??0xaf9d87)};
    shader.vertexShader=glassVaryings+'uniform mat4 salonProject; uniform mat3 salonFrame; uniform vec3 salonNormal, salonOrigin;\n'+
      shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n'+glassVertex);
    shader.fragmentShader=glassVaryings+'uniform sampler2D salonReflection; uniform float salonReady;\n'+
      'uniform vec3 salonBounds, salonPaint, salonPanel, salonFloor;\n'+
      shader.fragmentShader.replace('#include <opaque_fragment>',glassFragment);
  };
  const coverage=shop?streetCoverage(room,sections,geometry):null;
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name=name;
  const virtual=new THREE.PerspectiveCamera(), plane=new THREE.Plane(), c=new THREE.Vector4(), q=new THREE.Vector4();
  virtual.userData.salonReflection=true;
  const eye=new THREE.Vector3(), direction=new THREE.Vector3(), up=new THREE.Vector3(), anchor=new THREE.Vector3();
  const [px,pz]=roomPoint(room,planeA,planeB), skew=room.skew||0;
  const normal=rear?new THREE.Vector3(room.nx,0,room.nz):new THREE.Vector3(room.tx+skew*room.nx,0,room.tz+skew*room.nz).normalize().multiplyScalar(side);
  const bias=new THREE.Matrix4(),crop=mirrorCrop(geometry);
  const diffuse=new THREE.HemisphereLight(0xfff3dd,0xaaa695,2.1);
  diffuse.layers.set(ROOM_LAYER);diffuse.visible=false;group.add(diffuse);
  let target,last=-Infinity;
  mesh.onBeforeRender=(renderer,scene,camera)=>{
    if(!camera.isPerspectiveCamera || camera.userData.salonReflection || !renderer.isWebGLRenderer || renderer.xr.isPresenting)return;
    const street=group.userData.indoors?.value===0;
    eye.setFromMatrixPosition(camera.matrixWorld);
    const local=roomLocal(room,eye.x,eye.z);
    const behind=rear?local.b>=planeB-.03:side*(local.a-planeA)<=.03;
    if(behind || visible&&!visible(local) || Math.abs(eye.y-group.matrixWorld.elements[13]-y-1.6)>1.7){
      ready.value=0;return;
    }
    let interval=32,strength=1;
    if(street){
      const area=coverage?.(local,mesh,camera)??0;
      strength=THREE.MathUtils.smoothstep(area,.011,.022);
      if(!strength){ready.value=0;return;}
      interval=area>.043?62:146;
    }else if(Math.abs(local.a)>room.width/2+.5 || local.b<-.9 || local.b>room.depth+.4){
      ready.value=0;return;
    }
    const now=performance.now();
    if(ready.value && now-last<interval){ready.value=strength;return;}
    target??=new THREE.WebGLRenderTarget(768,512,{depthBuffer:true});
    anchor.set(px,y,pz).applyMatrix4(group.matrixWorld);plane.setFromNormalAndCoplanarPoint(normal,anchor);
    camera.getWorldDirection(direction).reflect(normal);
    up.setFromMatrixColumn(camera.matrixWorld,1).reflect(normal);
    virtual.position.copy(eye).addScaledVector(normal,-2*plane.distanceToPoint(eye));
    virtual.up.copy(up);virtual.lookAt(direction.add(virtual.position));virtual.updateMatrixWorld();
    virtual.layers.set(ROOM_LAYER);virtual.projectionMatrix.copy(camera.projectionMatrix);
    const projection=virtual.projectionMatrix.elements, near=camera.near, far=room.depth+room.width+7;
    projection[10]=-(far+near)/(far-near);projection[14]=-2*far*near/(far-near);
    if(!crop(virtual,mesh,renderer.domElement,target,bias)){ready.value=0;return;}
    project.value.copy(bias).multiply(virtual.projectionMatrix).multiply(virtual.matrixWorldInverse);
    // Clip at the reflecting surface so the wall behind the glass never
    // appears between the reflected eye and the chairs.
    plane.applyMatrix4(virtual.matrixWorldInverse);
    c.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
    q.set(Math.sign(c.x),Math.sign(c.y),1,1).applyMatrix4(virtual.projectionMatrixInverse);
    c.multiplyScalar(2/c.dot(q));
    projection[2]=c.x;projection[6]=c.y;projection[10]=c.z+1;projection[14]=c.w;
    virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();
    const previous=renderer.getRenderTarget(), face=renderer.getActiveCubeFace(), mip=renderer.getActiveMipmapLevel();
    const xr=renderer.xr.enabled, shadows=renderer.shadowMap.autoUpdate, inside=group.userData.indoors;
    const update=scene.matrixWorldAutoUpdate;
    const oldInside=inside?.value, enabled=[];
    group.traverse(o=>{if(o.isMesh && !o.layers.isEnabled(ROOM_LAYER)){o.layers.enable(ROOM_LAYER);enabled.push(o);}});
    try {
      mesh.visible=false;diffuse.visible=true;if(inside)inside.value=2;
      // This subview runs inside a colour draw. World transforms have
      // already been evaluated for every visible object on this frame.
      scene.matrixWorldAutoUpdate=false;
      renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;
      renderer.setRenderTarget(target);renderer.state.buffers.depth.setMask(true);renderer.clear();renderer.render(scene,virtual);
      texture.value=target.texture;ready.value=strength;last=now;
    } finally {
      scene.matrixWorldAutoUpdate=update;
      renderer.setRenderTarget(previous,face,mip);
      renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadows;
      if(inside)inside.value=oldInside;
      for(const o of enabled)o.layers.disable(ROOM_LAYER);
      diffuse.visible=false;mesh.visible=true;
    }
  };
  group.add(mesh);
  return ()=>{target?.dispose();material.dispose();geometry.dispose();diffuse.removeFromParent();};
}

export {buildShopMirrors as buildSalonMirrors};
