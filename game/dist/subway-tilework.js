import * as THREE from './vendor/three.module.min.js';

// The floor, wall and fare hall share a finish in local metres. The
// offsets in the shader are the mounting positions of the tube lights.
const fields=/* glsl */`
varying vec4 vStop;
varying vec3 vStopNormal;
varying vec3 vStopEye;
`;

const glaze=/* glsl */`
{
  vec3 p=vStop.xyz,n=vStopNormal,eye=normalize(vStopEye);
  bool floorFace=n.y>.6;
  bool hall=p.z<0. || vStop.w>.0;
  bool endFace=abs(n.z)>.6;
  vec2 metres=floorFace?p.xz:vec2(endFace?p.x:p.z,p.y);
  vec2 pitch=floorFace?vec2(.36,.48):vec2(.307,.152);
  vec2 cells=metres/pitch;
  cells.x+=floorFace?.38:mod(floor(cells.y),2.)*.5;
  vec2 id=floor(cells),tile=fract(cells);
  vec2 grain=nycHash22(id+vec2(stationPaint.w,19.));
  vec2 edge=min(tile,1.-tile)*pitch;
  vec2 pixel=max(fwidth(metres),vec2(.0002));
  float spread=max(pixel.x,pixel.y);
  float closeUp=1.-smoothstep(.042,.22,spread);
  float seam=floorFace?.00185:.00124;
  vec2 inside=smoothstep(vec2(seam)-pixel*.61,vec2(seam)+pixel*.61,edge);
  float mortar=mix(.026,1.-inside.x*inside.y,closeUp);
  vec2 bevel=(1.-smoothstep(vec2(seam),vec2(seam+.004),edge))*sign(.5-tile);
  float lip=dot(bevel,vec2(.62,.78))*closeUp;
  vec4 soil=texture2D(uNycNoise,metres*.149);
  vec4 grit=texture2D(uNycNoise,metres*.91);
  vec4 fleck=texture2D(uNycNoise,metres*2.36);
  float dirt=(soil.x-.5)*.35+(soil.y-.5)*.25+(grit.g-.5)*.23;
  float paint=grain.x-.5;
  vec3 stone;
  float glare=0.;
  vec3 light=vec3(.97,.966,.91);
  float wear=grit.b*.7+grit.a*.3;
  float rough;
  bool covered=stationShelter>.5 || hall;
  float ao=1.;
  if(floorFace){
    float side=hall?1.81-abs(p.x):min(p.x+3.02,3.44-p.x);
    float border=hall?abs(p.x):p.x;
    // Inlaid cross courses run from the bench bays to the platform edge.
    bool band=hall?abs(id.x)==4.:id.x==-7.||id.x==7.||mod(id.y+3.,19.)==0.;
    stone=mix(vec3(.325,.302,.266),vec3(.167,.177,.164),band?1.:0.);
    stone*=1.+paint*.24+dirt+.137*(wear-.5);
    stone+=vec3(.057,.034,.016)*(grain.y-.5)+.1*(fleck.a-.5);
    stone*=1.-.32*smoothstep(.79,.97,grit.a)*closeUp;
    float polish=1.-smoothstep(.76,2.52,abs(border+.32));
    float spill=1.-smoothstep(.15,.71,side);
    ao=mix(.41,1.,smoothstep(.0,.245,side))*(1.-spill*(.06+.22*grit.r));
    // Roof shade softens toward the tracks and both open ends.
    if(!covered){
      float canopy=min(min(p.z-2.,40.7-p.z),p.x+3.06);
      ao*=1.-.31*smoothstep(-.05,1.8,canopy);
    }
    rough=.58+.11*paint+.21*(wear-.5)-.095*polish;
    float lampX=p.x-eye.x*(3.33/max(eye.y,.06));
    float nearTube=hall?abs(lampX):min(abs(lampX+.45),abs(lampX+2.36));
    float scratch=.82+.33*(grit.g-.5)+.78*(wear-.5);
    glare=(.078*(1.-smoothstep(.06,.85,nearTube))+.029*(1.-smoothstep(.03,1.8,nearTube)))*scratch;
    glare*=.7+.46*polish;
  }else{
    stone=vec3(.791,.774,.717)*(1.+.092*paint+.26*dirt);
    stone+=vec3(.054,.038,.015)*(grain.y-.5);
    p.y-=vStop.w;
    float stain=1.-smoothstep(.14,.7,p.y);
    float stripe=smoothstep(.305,.33,p.y)*(1.-smoothstep(.373,.386,p.y));
    stripe+=smoothstep(2.78,2.79,p.y)*(1.-smoothstep(2.998,3.01,p.y));
    if(stripe>.0){
      vec2 tess=metres/.022;
      float chip=nycHash12(floor(tess));
      float gold=step(.954,chip);
      vec3 inlay=mix(stationPaint.rgb*(.86+chip*.47),vec3(.55,.375,.118),gold*.76);
      float bevelChip=min(abs(fract(tess.x)-.5),abs(fract(tess.y)-.5));
      inlay+=.048*smoothstep(.34,.49,bevelChip)*closeUp;
      stone=mix(stone,inlay,stripe);
    }
    ao=(1.-stain*(.18+.29*soil.r+.18*grit.r))*(1.-.48*smoothstep(3.24,3.96,p.y));
    if(!hall && !endFace){
      float column=abs(mod(p.z-1.,6.)-3.);
      ao*=.76+.24*smoothstep(.11,.76,column);
    }
    rough=.246+.076*grain.x+.1*stain;
    // A glazed face catches the long fixture in a broken line. Each
    // slightly uneven tile has its own highlight and a dark lower bevel.
    float across=hall?1.81:3.93;
    vec3 bounce=reflect(-eye,n);
    float lightY=p.y+bounce.y*across/max(.055,dot(bounce,n));
    float offset=lightY-3.33+.08*paint+.16*(grain.y-.5)+.042*lip+.064*(grit.b-.5);
    float blur=clamp(fwidth(lightY),.00,.28);
    glare=.54*(1.-smoothstep(.026,.127+blur,abs(offset)));
    glare+=.14*(1.-smoothstep(.025,.46+blur,abs(offset)));
    glare*=.65+grain.y*.71;
  }
  float shade=(1.-mortar*(floorFace?.63:.34))*(1.+lip*.13);
  diffuseColor.rgb=max(vec3(.011),stone*shade*ao);
  roughnessFactor=mix(rough,.95,mortar);
  if(covered){
    totalEmissiveRadiance+=light*glare*(1.-mortar)*ao;
    totalEmissiveRadiance+=.038*light*diffuseColor.rgb;
  }
}
`;

export function stationTilework(lamps){
  const mat=lamps.apply(new THREE.MeshStandardMaterial({roughness:.48}));
  const stationPaint={value:new THREE.Vector4()},stationShelter={value:1};
  const prepare=mat.onBeforeCompile;
  mat.onBeforeCompile=shader=>{
    prepare(shader);
    Object.assign(shader.uniforms,{stationPaint,stationShelter});
    shader.vertexShader=fields+'attribute float plinth;\n'+shader.vertexShader.replace('#include <project_vertex>',/* glsl */`
      #include <project_vertex>
      vStop=vec4(position,plinth);
      vStopNormal=normal;
      vStopEye=transpose(mat3(modelMatrix))*(cameraPosition-modelMatrix[3].xyz)-position;
    `);
    shader.fragmentShader=fields+'uniform vec4 stationPaint; uniform float stationShelter;\n'+
      shader.fragmentShader.replace('#include <emissivemap_fragment>',glaze);
  };
  mat.customProgramCacheKey=()=> 'station ceramic';
  const faces=[];
  function face(parent,name,x,y,z,w,h,turn,rise=0){
    const geometry=new THREE.PlaneGeometry(w,h);
    if(turn===null)geometry.rotateX(-Math.PI/2);
    else geometry.rotateY(turn);
    geometry.translate(x,y,z);
    // The grout stays level. In the stairwell the border and the scuff
    // line follow the rise of the handrail instead of running into the steps.
    const p=geometry.attributes.position;
    const plinth=new THREE.BufferAttribute(new Float32Array(p.count),1);
    if(rise)for(let i=0;i<p.count;i++){
      const shift=(.5-(p.getZ(i)-z)/w)*rise;
      p.setY(i,p.getY(i)+shift);plinth.setX(i,shift);
    }
    geometry.setAttribute('plinth',plinth);
    const mesh=new THREE.Mesh(geometry,mat);
    mesh.name=name;
    faces.push(mesh);parent.add(mesh);
  }
  function palette(stop,open){
    let seed=0;
    for(const ch of stop||'')seed=(seed*31+ch.charCodeAt(0))>>>0;
    const colors=[0x2a5a6e,0x845037,0x6f3e39,0x66734c,0x28505c,0x836c35];
    const tint=new THREE.Color(stop==='R22'?0x405e72:colors[seed%colors.length]);
    stationPaint.value.set(tint.r,tint.g,tint.b,seed%243);
    stationShelter.value=open?0:1;
  }
  function dispose(){for(const mesh of faces)mesh.geometry.dispose();mat.dispose();}
  return {face,palette,dispose};
}
