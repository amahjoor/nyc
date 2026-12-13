import * as THREE from './vendor/three.module.min.js';
import { bindReflections } from './street-reflections.js';
import { shared } from './gfx-common.js';

// Normal maps and the lighting pass stay in Three's physical shader. Only
// replace the sky portion of a reflection when a nearby building occludes it.
const view=/* glsl */`
  vec3 toEye=vViewPosition*mat3(viewMatrix);
  vec3 P=cameraPosition-toEye;
  vec3 N=normal*mat3(viewMatrix),V=normalize(toEye);
  float edge=1.-clamp(dot(N,V),0.,1.);
  float glancing=edge*edge*edge*edge;
  vec3 ray=reflect(-V,N);
`;

function localPoint(shader) {
  const varying='varying vec3 vBodyPoint;\n';
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nvBodyPoint=position;');
  shader.fragmentShader=varying+shader.fragmentShader;
}

export function reflectBody(shader) {
  bindReflections(shader);
  localPoint(shader);
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',/* glsl */`
    #include <color_fragment>
    if(gl_FrontFacing) {
      // Panel grime gathers along the lower lip. Keep variation stable on
      // the mesh while the vehicle travels or a door swings open.
      vec2 uv=vec2(vBodyPoint.x+.87*vBodyPoint.z,vBodyPoint.y+.13*vBodyPoint.x);
      float low=1.-smoothstep(.15,.64,vBodyPoint.y);
      float fleck=blockHash(floor(uv*289.));
      float dust=low*(.019+.097*fleck*fleck)*vFinish.z;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.125,.099),dust*(1.-.65*blockWet));
    }`).replace('#include <aomap_fragment>',/* glsl */`
    #include <aomap_fragment>
    if(nycOutside>.5) {
      ${view}
      float height=vBodyPoint.y;
      float roadShade=.42+.58*smoothstep(.09,.97,height);
      reflectedLight.indirectDiffuse*=roadShade;
      if(vFinish.x<.52) {
        float metal=step(.85,vFinish.y);
        float topCoat=max(vFinish.z,metal);
        vec4 walls=blockReflection(P,ray,vFinish.x*.5);
        vec3 ambient=mix(vec3(.047),diffuseColor.rgb,metalnessFactor);
        vec3 spec=mix(ambient,vec3(.96),glancing);
        vec3 radiance=mix(walls.rgb,vec3(dot(walls.rgb,vec3(.26,.63,.11))),.21)*roadShade;
        float visibility=walls.a*topCoat*mix(.81,.94,glancing);
        reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,radiance*spec,visibility);
        #ifdef USE_CLEARCOAT
          vec3 coat=radiance*(.076+.52*glancing);
          clearcoatSpecularIndirect=mix(clearcoatSpecularIndirect,coat,visibility);
        #endif
        // Water beads and the thin film left on waxed panels. Sample in
        // vehicle space so they stay on the hood as the car moves.
        if(blockWet>.01 && vFinish.z>.5 && height>.28 && length(toEye)<9.) {
          vec2 st=vec2(vBodyPoint.x+.713*vBodyPoint.z,vBodyPoint.y+.537*vBodyPoint.z)*171.;
          float seed=blockHash(floor(st));
          vec2 d=fract(st)-.5;
          float bead=(1.-smoothstep(.0,.134,dot(d,d)))*step(.71,seed);
          float wet=blockWet*(1.-smoothstep(3.5,9.,length(toEye)));
          reflectedLight.indirectSpecular+=blockSky*wet*bead*.116;
        }
      }
    }`).replace('#include <opaque_fragment>',/* glsl */`
    if(nycOutside>.5 && vBodyPoint.z>1.36 && abs(vBodyPoint.x)<.8 && (vFinish.x<.13 || vFinish.x>.61)) {
      float blackTrim=1.-smoothstep(.035,.11,dot(diffuseColor.rgb,vec3(.3,.59,.11)));
      float vent=blackTrim*(1.-smoothstep(.6,.88,vFinish.y));
      vec2 grid=vBodyPoint.xy*vec2(40.,52.);
      vec2 aa=fwidth(grid);
      float detail=1.-smoothstep(.28,1.1,max(aa.x,aa.y));
      grid.x+=mod(floor(grid.y),2.)*.5;
      vec2 d=fract(grid)-.5;
      float louver=1.-smoothstep(.26,.48,max(abs(d.x),abs(d.y)*.83+abs(d.x)*.5));
      vec3 weave=mix(vec3(.016,.022,.028)*(.79+d.y),vec3(.002),louver);
      outgoingLight=mix(outgoingLight,outgoingLight*.15+weave*mix(.34,1.,1.-blockNight),vent*detail*.92);
    }
    #include <opaque_fragment>`);
}

export function reflectGlass(shader) {
  bindReflections(shader);
  localPoint(shader);
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',/* glsl */`
    if(gl_FrontFacing) {
      ${view}
      vec4 walls=blockReflection(P,ray,.037);
      vec3 filtered=walls.rgb*vec3(.8,.92,.97);
      outgoingLight=mix(outgoingLight,filtered*(.51+.43*glancing)+vec3(.008,.014,.019),walls.a*.92);
      float fresnel=smoothstep(.24,.98,edge);
      diffuseColor.a=clamp(diffuseColor.a+.36*fresnel+.11*walls.a,.25,.89);
      if(blockWet>.0 && length(toEye)<9.) {
        vec2 st=vec2(vBodyPoint.x+.57*vBodyPoint.z,vBodyPoint.y-.28*vBodyPoint.z)*97.;
        vec2 d=fract(st)-.5;
        float seed=blockHash(floor(st));
        float bead=(1.-smoothstep(.01,.14,dot(d,d)))*step(.66,seed);
        outgoingLight+=blockSky*blockWet*bead*(.03+.24*max(.0,-d.y))*(1.-smoothstep(4.,9.,length(toEye)));
      }
    }
    #include <opaque_fragment>`);
}

// Recessed optics, rings and small LED elements share a mesh with the
// original lamps. Retain the signal colours and high/low beam control.
export function finishLamps(shader) {
  localPoint(shader);
  shader.uniforms.lampNight=shared.uNycNight;
  shader.fragmentShader='uniform float lampNight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',/* glsl */`
    if(gl_FrontFacing && abs(vBodyPoint.z)>1.3) {
      vec2 lens=vec2(abs(vBodyPoint.x),vBodyPoint.y);
      vec2 cells=lens*vec2(22.,24.);
      vec2 width=fwidth(cells);
      float detail=1.-smoothstep(.42,1.26,max(width.x,width.y));
      vec2 cell=abs(fract(cells)-.5);
      float dotLED=1.-smoothstep(.17,.47,length(cell));
      float diffuser=.5+.5*sin(lens.x*316.);
      float flank=smoothstep(.32,.91,abs(normal.x));
      float optics=mix(.39,1.68,dotLED)+.12*diffuser;
      outgoingLight*=mix(1.,optics,detail*(.75+.18*flank));
      outgoingLight+=diffuseColor.rgb*detail*diffuser*(.22+.25*lampNight);
    }
    #include <opaque_fragment>`);
}

// Project the sidewall in wheel space so the markings spin with the axle.
// The tread uses the actual cylindrical geometry including its main grooves.
export function finishTyres(material,radius) {
  let wall;
  material.onBeforeCompile=shader=>{
    if(!wall) {
      wall=new THREE.TextureLoader().load(new URL('./assets/materials/sidewall.webp',import.meta.url).href);
      wall.colorSpace=THREE.SRGBColorSpace;
      wall.anisotropy=4;
    }
    localPoint(shader);
    shader.uniforms.rubberMap={value:wall};
    shader.uniforms.tyreRadius={value:radius};
    shader.uniforms.tyreWet=shared.uNycWet;
    shader.fragmentShader='uniform sampler2D rubberMap;uniform float tyreRadius,tyreWet;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',/* glsl */`
      #include <color_fragment>
      vec2 wheel=vBodyPoint.zy/tyreRadius;
      float radius=length(wheel);
      float across=abs(vBodyPoint.x);
      vec2 uv=vec2(-sign(vBodyPoint.x),1.)*wheel*.484+.5;
      vec3 wall=texture2D(rubberMap,uv).rgb;
      float mask=smoothstep(.57,.63,radius)*smoothstep(.072,.094,across);
      float row=atan(wheel.y,wheel.x)*10.186;
      float ix=across*20.;
      float slice=abs(fract(row-.47*ix+.5*floor(ix))-.5);
      float groove=1.-smoothstep(.035,.128,slice);
      float fine=1.-smoothstep(.23,1.06,fwidth(row));
      float track=smoothstep(.935,.972,radius);
      vec3 tread=vec3(.023,.024,.025)*(1.-.93*groove*fine);
      diffuseColor.rgb=mix(mix(diffuseColor.rgb,tread,track),wall*.47,mask);
      diffuseColor.rgb*=1.-.24*tyreWet;
      `)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor-=.26*tyreWet;');
  };
}

// Concentric wear and cooling slots belong to the disc behind the spokes,
// leaving the hub clean.
export function finishAlloy(material,radius) {
  material.onBeforeCompile=shader=>{
    localPoint(shader);
    shader.uniforms.tyreRadius={value:radius};
    shader.fragmentShader='uniform float tyreRadius;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',/* glsl */`
        #include <color_fragment>
        float radial=length(vBodyPoint.zy)/tyreRadius;
        float depth=abs(vBodyPoint.x);
        float rotor=1.-smoothstep(.085,.091,depth);
        float angle=atan(vBodyPoint.y,vBodyPoint.z);
        float detail=1.-smoothstep(.015,.075,fwidth(radial));
        float wear=.5+.5*sin(radial*451.);
        vec2 vent=fract(vec2(angle*3.1831+radial*1.5,radial*17.))-.5;
        float hole=(1.-smoothstep(.11,.24,length(vent)))*step(.32,radial);
        diffuseColor.rgb*=mix(1.,.22+detail*(.15*wear-.17*hole),rotor);
        float cap=1.-smoothstep(.067,.074,radial);
        diffuseColor.rgb*=1.-.73*cap;
        float ring=1.-smoothstep(.002,.011,abs(radial-.064));
        diffuseColor.rgb+=vec3(.48)*ring;

        // A stamped recess and lock nut on each fifth of the pressed
        // steel cap. The alloy styles already have modelled fasteners.
        if(depth>.132){
          float sector=mod(angle+0.628319,1.256637)-0.628319;
          vec2 local=radial*vec2(cos(sector),sin(sector))-vec2(.116,0.);
          float dist=length(local);
          float bevel=smoothstep(.026,.044,dist);
          vec2 h=abs(local);
          float hex=max(h.y,dot(h,vec2(.866025,.5)));
          float lug=1.-smoothstep(.014,.021,hex);
          vec3 inset=mix(vec3(.019),diffuseColor.rgb,bevel);
          inset+=vec3(.11)*max(0.,1.-abs(dist-.043)*130.);
          inset+=vec3(.27,.28,.29)*lug*(1.35-21.*hex);
          diffuseColor.rgb=mix(diffuseColor.rgb,inset,detail);
        }
        // Reflected light falls off near the barrel, with a turned
        // highlight on the rolled lip. The pattern spins with each wheel.
        diffuseColor.rgb*=.55+.45*smoothstep(.096,.129,depth)+.17*rotor;
        diffuseColor.rgb+=vec3(.29)*detail*(1.-smoothstep(.002,.013,abs(radial-.606)));
      `);
  };
}
