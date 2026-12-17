import * as THREE from './vendor/three.module.min.js';
import { DOOR, GALLERY, WALL, RAIL, TURN, LOWER, HALF } from './oculus-plan.js';

// Local-space reflections from the skylight, gallery rims and shop windows.
// The gloss breaks around stone joints and softens away from grazing angles.
// This uses no mirror camera, reflection texture or additional lights.
export function marble() {
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.26,metalness:.04});
  mat.onBeforeCompile=shader=>{
    const vary='varying vec3 stoneAt; varying vec3 hallRay;\n';
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      stoneAt=position;
      hallRay=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix)-position;
    `);
    shader.fragmentShader=vary+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 at=stoneAt.xz;
      vec2 slab=at/vec2(1.88,.94);
      vec2 fw=max(vec2(.0003),fwidth(slab));
      vec2 join=.5-abs(fract(slab)-.5);
      vec2 joint=smoothstep(vec2(.0015,.002)-fw*.56,vec2(.0015,.002)+fw*.56,join);
      float vein=texture2D(uNycNoise,at*vec2(.062,.022)+.15*texture2D(uNycNoise,at*.064).rg).g;
      float grain=texture2D(uNycNoise,at*vec2(.27,.56)).r;
      float stone=fract(35.746*sin(dot(floor(slab),vec2(75.44,67.53))));
      float joints=mix(.79+.21*joint.x*joint.y,1.,smoothstep(.02,.1,fw.y));
      diffuseColor.rgb*=joints*(.81+.113*stone+.083*grain+.075*vein);
      diffuseColor.rgb*=1.-.054*exp(-abs(vein-.374)*139.);
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec2 p=stoneAt.xz;
      float ground=1.-step(2.,stoneAt.y);
      float border=mix(19.,13.64,ground);
      float peripheral=smoothstep(border-7.,border+2.,abs(p.y));
      float byEnd=smoothstep(23.,39.,abs(p.x))*ground;
      vec2 edge=vec2(max(0.,max(${LOWER.toFixed(2)}-abs(p.x),abs(p.x)-${TURN.toFixed(2)})),max(0.,abs(p.y)-${HALF.toFixed(2)}));
      float stairShade=1.-.66*ground*exp(-1.25*length(edge));
      float falloff=1.-.69*max(peripheral,byEnd);
      vec3 ray=normalize(hallRay);
      vec2 roof=p-ray.xz*(37.-stoneAt.y)/max(.02,ray.y);
      float lightSlot=exp(-.17*abs(roof.y))*(1.-smoothstep(39.,65.,abs(roof.x)));
      float toWall=(19.+sign(ray.z)*p.y)/max(.01,abs(ray.z));
      float high=ray.y*toWall;
      vec2 seen=vec2(p.x-toWall*ray.x,high);
      float arcade=1.-smoothstep(5.,10.,seen.y);
      float strips=1.-smoothstep(.03,.22,abs(fract(seen.x/4.8)-.5));
      float aperture=arcade*(1.-smoothstep(36.,49.,abs(seen.x)))*(.4+.6*strips);
      float rim=exp(-abs(seen.y-4.)*1.65)*.158;
      vec3 marbleLit=mix(vec3(.55,.672,.83),vec3(.12,.126,.195),uNycNight);
      float skid=texture2D(uNycNoise,p*vec2(.03,.9)).b;
      vec3 gleam=vec3(1.,.76,.47)*(aperture*.185+rim*1.25)+vec3(.39,.53,.7)*lightSlot*(1.-.82*uNycNight);
      totalEmissiveRadiance+=stairShade*(marbleLit*diffuseColor.rgb*(.18+.58*falloff)+gleam*(.61+skid*.5));
    `).replace('#include <opaque_fragment>',`
      // Skylight and rib shadows sweep over the marble with the solar
      // direction. The pale central floor yields to warmer shop lights
      // under each gallery. The vault shields the floor from city IBL.
      vec2 sun=vec2(.9283*uNycSunDir.x+.3718*uNycSunDir.z,
                    -.3718*uNycSunDir.x+.9283*uNycSunDir.z);
      vec2 beam=p+sun*(16./max(.24,uNycSunDir.y));
      float light=ground*(1.-uNycNight)*smoothstep(.1,.56,uNycSunDir.y);
      light*=1.-smoothstep(8.6,16.4,abs(beam.y));
      light*=1.-smoothstep(26.,44.,abs(beam.x));
      float blade=smoothstep(.05,.32,abs(fract(beam.x/1.45)-.5));
      float band=1.-smoothstep(.73,2.4,abs(beam.y));
      float plinth=smoothstep(16.8,19.12,abs(p.y));
      vec3 diffuse=outgoingLight-totalEmissiveRadiance;
      vec3 daylight=vec3(1.,.91,.781)*(.087+.17*blade+.31*band)*light;
      outgoingLight=totalEmissiveRadiance+stairShade*(daylight+diffuse*vec3(.55,.65,.77)*(.59+.41*falloff));
      outgoingLight*=1.-.52*plinth;
      #include <opaque_fragment>
    `);
  };
  mat.customProgramCacheKey=()=>'oculus-stone-v1';
  return mat;
}

export function stonePlanes(m){
  m.box(0,-.08,0,DOOR*2+.5,.16,WALL*2+.28,0xebe7df);
  for(const side of [-1,1]){
    m.box(side*(TURN+DOOR)*.5,GALLERY-.313,0,DOOR-TURN,.626,WALL*2+.22,0xf0ede5);
    m.box(0,GALLERY-.31,side*(WALL+RAIL)*.5,TURN*2,.62,WALL-RAIL,0xe9e7df);
  }
}
