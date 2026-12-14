// A rear scene with its own frustum. Traffic and walkers that were culled
// from the forward view still occupy their real positions in the mirrors.
import * as THREE from './vendor/three.module.min.js';
import {shared} from './gfx-common.js';
import {laneLayout} from './lanes.js';
import {bindReflections,createMirrorWalls} from './street-reflections.js';
import {effectiveHeadlights,rearLights} from './vehicle-lights.js';

const carBudget=18, spans=16;
// Only refresh the neighbourhood on changing blocks. Use city coordinates
// for the road paint, so it moves with the street as the vehicle turns.
function paving(surface,roads,car){
  const {userData:data}=surface;
  if(!roads || data.roads===roads && (car.x-data.x)**2+(car.z-data.z)**2<16**2)return;
  data.roads=roads;data.x=car.x;data.z=car.z;
  const closest=[];
  for(const road of roads){
    if(!(road.width>0))continue;
    for(let i=1;i<road.points.length;i++){
      const [x,z]=road.points[i-1],[x1,z1]=road.points[i];
      if(Math.min(x,x1)>car.x+85 || Math.max(x,x1)<car.x-85 ||
         Math.min(z,z1)>car.z+85 || Math.max(z,z1)<car.z-85)continue;
      const dx=x1-x,dz=z1-z,len=Math.hypot(dx,dz);
      if(len<.1)continue;
      const t=Math.max(0,Math.min(1,((car.x-x)*dx+(car.z-z)*dz)/(len*len)));
      const d=(x+dx*t-car.x)**2+(z+dz*t-car.z)**2;
      if(d<85**2)closest.push({road,x,z,dx,dz,len,d});
    }
  }
  closest.sort((a,b)=>a.d-b.d);
  const {pavingCount,roadSpans,roadShape}=surface.material.uniforms;
  pavingCount.value=Math.min(spans,closest.length);
  for(let i=0;i<pavingCount.value;i++){
    const {road,x,z,dx,dz,len}=closest[i],one=!!road.oneway,lanes=laneLayout(road.width,one);
    roadSpans.value.set([x,z,dx/len,dz/len],i*4);
    roadShape.value.set([len,road.width*.5,lanes.width,one?lanes.count:-lanes.count*2],i*4);
  }
}
function street(){
  // Project the nearest street markings onto the current support plane.
  const material=new THREE.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{pavingCount:{value:0},roadSpans:{value:new Float32Array(4*spans)},
      roadShape:{value:new Float32Array(4*spans)},horizon:{value:new THREE.Color()},roadPlane:{value:new THREE.Vector4()},
      pools:shared.uNycLightMap,area:shared.uNycLightRect},
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.)*mat3(viewMatrix);
        gl_Position=vec4(position.xy,.999,1.);
      }`,
    fragmentShader:`
      varying vec3 ray;
      uniform vec3 horizon;
      uniform sampler2D pools;
      uniform vec4 area,roadPlane;
      uniform int pavingCount;
      uniform vec4 roadSpans[${spans}],roadShape[${spans}];
      vec3 ground(vec2 at,float t){
        float best=-1000.,paint=0.,road=0.,yellow=0.;
        for(int i=0;i<${spans};i++){
          if(i>=pavingCount)break;
          vec4 span=roadSpans[i],info=roadShape[i];
          vec2 v=at-span.xy;
          float along=dot(v,span.zw);
          float x=abs(dot(v,vec2(-span.w,span.z)));
          float curb=info.y-length(vec2(x,along-clamp(along,0.,info.x)));
          if(curb<=best)continue;
          best=curb;road=x;
          float offset=info.z*abs(info.w)*.5;
          float lane=abs(mod(x+offset+.5*info.z,info.z)-.5*info.z);
          float dash=step(mod(along,7.),2.75)*step(x,offset-.2);
          yellow=info.w<0. && x<.18?1.:0.;
          float coverage=1.-smoothstep(.039,.075+.003*t,lane);
          paint=coverage*max(yellow,dash);
          if(info.y>=4.5)paint=max(paint,.7*(1.-smoothstep(.03,.10,abs(x-offset))));
          if(along<1. || along>info.x-1.)paint=0.;
        }
        if(pavingCount==0)best=2.;
        float grit=blockHash(floor(at*9.));
        float stone=blockHash(floor(at*.77));
        vec3 colour=vec3(.235,.225,.21)+.07*stone;
        if(best>0.){
          float worn=.087+.019*stone+.016*grit+.009*sin(road*4.);
          colour=mix(vec3(worn),mix(vec3(.47),vec3(.75,.48,.07),yellow),paint);
          colour*=.53+.47*smoothstep(0.,.36,best);
        }else colour*=1.-.2*step(.97,max(fract(at.x*.77),fract(at.y*.77)));
        return colour;
      }
      void main(){
        vec3 R=normalize(ray);
        vec3 sky=mix(horizon,blockSky*1.5,smoothstep(.0,.45,R.y));
        float below=-dot(roadPlane.xyz,R);
        vec3 base=sky;
        if(below>.0001){
          float t=roadPlane.w/below;
          vec3 at=cameraPosition+R*t;
          vec2 uv=(at.xz-area.xy)*area.z;
          vec3 lamps=vec3(0.);
          if(area.w>0. && min(uv.x,uv.y)>0. && max(uv.x,uv.y)<1.)lamps=texture2D(pools,uv).rgb;
          // The light atlas is HDR. Preserve pool colour before the
          // mirror resolves to an 8-bit texture in the daylight pass.
          lamps*=.37/(1.+max(lamps.r,max(lamps.g,lamps.b))*.59);
          vec3 asphalt=ground(at.xz,t)*(.47-.4*blockNight+.26*blockSky+lamps);
          asphalt+=.19*blockWet*(.3*sky+lamps);
          base=mix(asphalt,horizon,smoothstep(27.,105.,t));
        }
        gl_FragColor=vec4(base,1.);
      }`
  });
  bindReflections(material);
  const surface=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
  surface.frustumCulled=false;surface.renderOrder=-100;
  surface.name='Rear street';
  return surface;
}

function paint(){
  return new THREE.ShaderMaterial({
    side:THREE.DoubleSide,vertexColors:true,
    uniforms:{tint:{value:new THREE.Color()},day:shared.uNycAmbientSky,night:shared.uNycNight,
      key:shared.uNycKeyColor,sun:shared.uNycSunDir},
    vertexShader:`
      attribute float aPaintWeight;
      attribute vec3 aFinish;
      uniform vec3 tint,day,key,sun;
      uniform float night;
      varying vec3 finish;
      void main(){
        vec3 N=normalize(mat3(modelMatrix)*normal);
        vec3 facing=normalize(cameraPosition-(modelMatrix*vec4(position,1.)).xyz);
        float rim=pow(1.-abs(dot(N,facing)),3.);
        float lamp=max(dot(N,sun),0.);
        vec3 sky=day*max(0.,N.y*.58+.48);
        vec3 coat=color*mix(vec3(1.),tint,aPaintWeight);
        finish=coat*(.19+sky+lamp*key*.26)+sky*rim*.4;
        if(abs(aFinish.x-.06)<.004)finish=vec3(.012,.021,.026)+sky*.43+rim*.06;
        finish+=vec3(.022,.016,.009)*night;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:'varying vec3 finish; void main(){gl_FragColor=vec4(finish,1.);}'
  });
}

// Wheels, lamps and pedestrians subtend only a few pixels in the glass.
// Keep their transforms in two fixed-size buffers. The larger shapes are
// the same bodies used for traffic on the other side of the windshield.
function makeDetails(scene){
  const material=new THREE.MeshBasicMaterial();
  const cubes=new THREE.InstancedMesh(new THREE.BoxGeometry(),material,640);
  const rounded=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),material,320);
  rounded.name='Mirror tires and pedestrians';cubes.name='Mirror lanterns and trim';
  const items=[cubes,rounded];
  for(const mesh of items){mesh.frustumCulled=false;scene.add(mesh);}
  const tint=new THREE.Color(), part=new THREE.Matrix4(),at=new THREE.Matrix4();
  function add(mesh,x,y,z,w,h,d,colour,intensity=1){
    const i=mesh.count;
    if(i>=mesh.instanceMatrix.count)return;
    part.makeScale(w,h,d).setPosition(x,y,z).premultiply(at);
    mesh.setMatrixAt(i,part);mesh.setColorAt(i,tint.set(colour).multiplyScalar(intensity));mesh.count++;
  }
  function bus(b,level){
    at.makeRotationY(b.angle).setPosition(b.x,b.y||0,b.z);
    add(cubes,0,.73,0,2.54,1.1,11.9,0x285c8e,level);
    add(cubes,0,1.98,0,2.48,1.42,11.84,0x142333,level);
    add(cubes,0,2.88,0,2.56,.42,11.93,0xe6edf1,level);
    for(const side of [-1,1]){
      add(cubes,0,2.62,side*5.95,1.89,.13,.09,0xffaa32,.95);
      add(cubes,side,1,5.98,.39,.18,.06,0xfff6de);
      add(cubes,side,1,-5.98,.27,.23,.06,0xff1913);
      for(const z of [-3.14,3.65])add(rounded,side*1.08,.49,z,.24,.51,.51,0x111318);
      for(let z=-5;z<6;z+=1.48)add(cubes,1.24*side,1.96,z,.04,1.4,.084,0x6687a5,level);
    }
  }
  return {
    clear(){for(const mesh of items)mesh.count=0;},
    vehicle(car,model,transform,level){
      at.copy(transform);
      const {radius:r,x,front,rear}=model.wheels;
      const z1=model.plates?.front?.p?.[2]??front+.93,z2=model.plates?.rear?.p?.[2]??rear-1;
      const h=model.layout?.belt||1;
      add(rounded,0,.012,(z1+z2)*.5,x+.22,.045,(z1-z2)*.53,0x111214,level);
      const light=effectiveHeadlights(car),rearSignal=rearLights(car);
      const beam=car.destroyed||light==='off'?0:light==='auto'?shared.uNycLights.value:1;
      for(const side of [-1,1]){
        for(const z of [front,rear])add(rounded,side*x,r,z,.15,r,r,0x101014,level);
        add(rounded,side*x*.82,h*.72,z1-.125,.225,.072,.154,0xfff8df,.21*level+beam*2);
        add(rounded,side*x*.84,h*.75,z2+.13,.20,.077,.147,0xfe271b,rearSignal&1?1:.21+.36*beam);
        if(rearSignal&2)add(rounded,side*x*.6,h*.75,z2+.056,.084,.046,.11,0xfff6df);
      }
    },
    street(people,buses,camera,sight,level){
      for(const b of buses||[])if(sight(b,6.6))bus(b,level);
      for(const p of people||[]){
        if(!Number.isFinite(p.y)||p.gone||p.driverCar||p.visit?.inside||p.onBus||
          Math.abs(camera.position.x-p.x)>29||Math.abs(camera.position.z-p.z)>29||!sight(p,1.2))continue;
        at.makeRotationY(p.angle||0).setPosition(p.x,p.y,p.z);
        const gait=Math.sin((p.step||0)*6)*.14;
        const coat=typeof p.look?.top==='number'?p.look.top:0x5a5b65;
        add(rounded,0,1.59,0,.121,.148,.14,0x915846,level);
        add(rounded,0,1.17,0,.238,.39,.175,coat,level);
        for(const side of [-1,1])add(cubes,side*.106,.45,gait*side,.16,.9,.18,0x252a34,level);
      }
    },
    finish(){
      for(const mesh of items){
        mesh.visible=mesh.count>0;
        if(!mesh.visible)continue;
        for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
          a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*a.itemSize);a.needsUpdate=true;
        }
      }
    },
    dispose(){
      material.dispose();
      for(const m of items){m.geometry.dispose();m.dispose();}
    }
  };
}

export function createRearScene(){
  const scene=new THREE.Scene(),back=street(),details=makeDetails(scene);
  const shells=[],candidates=[],clip=new THREE.Matrix4(),frustum=new THREE.Frustum(),sphere=new THREE.Sphere();
  const normal=new THREE.Vector3(),slope=new THREE.Euler();
  const inSight=(p,r)=>{
    sphere.center.set(p.x,(p.y||0)+1,p.z);sphere.radius=r;
    return frustum.intersectsSphere(sphere);
  };
  const walls=createMirrorWalls(back.material.uniforms.horizon);
  scene.add(back,walls);
  return {
    scene,
    update(camera,{car,mesh,cars,people,buses,modelFor,fog,roads,wallCount=0},side){
      walls.visible=wallCount>0;
      walls.geometry.instanceCount=wallCount;
      paving(back,roads,car);
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      normal.set(0,1,0).applyEuler(slope.set(car.pitch||0,car.angle,car.roll||0,'YXZ'));
      const {horizon,roadPlane}=back.material.uniforms;
      horizon.value.copy(fog);
      const at=camera.position;
      const height=normal.x*(at.x-car.x)+normal.y*(at.y-(car.y||0))+normal.z*(at.z-car.z);
      roadPlane.value.set(normal.x,normal.y,normal.z,Math.max(.2,height));
      const level=.72-.48*shared.uNycNight.value;
      details.clear();
      candidates.length=0;
      for(const other of cars){
        if(other===car || other.id===car.id)continue;
        const d=(other.x-at.x)**2+(other.z-at.z)**2;
        if(d>57**2||!inSight(other,3.35))continue;
        candidates.push({other,d});
      }
      candidates.sort((a,b)=>a.d-b.d);
      if(side)candidates.unshift({other:car,d:0});
      let used=0;
      for(const {other} of candidates){
        if(used===carBudget)break;
        const model=other===car?mesh.userData.model:modelFor(other);
        if(!model?.body?.attributes.aPaintWeight || !model.wheels)continue;
        if(!shells[used]){
          const node=new THREE.Mesh(model.body,paint());
          node.name='Following car';
          scene.add(node);shells.push(node);
        }
        const shell=shells[used++];
        shell.visible=true;
        shell.geometry=model.body;
        shell.material.uniforms.tint.value.set(other.destroyed?0x232325:other.color??0x959ba4);
        shell.position.set(other.x,(other.y||0)+.025,other.z);
        shell.rotation.set(other.pitch||0,other.angle,other.roll||0,'YXZ');
        shell.updateMatrix();
        details.vehicle(other,model,shell.matrix,level);
      }
      for(let i=used;i<shells.length;i++)shells[i].visible=false;
      details.street(people,buses,camera,inSight,level);
      details.finish();
    },
    dispose(){
      // The vehicle library owns all body geometries.
      for(const m of shells)m.material.dispose();
      walls.geometry.dispose();walls.material.dispose();
      back.geometry.dispose();back.material.dispose();details.dispose();
    }
  };
}
