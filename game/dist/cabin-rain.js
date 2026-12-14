import * as THREE from './vendor/three.module.min.js';
import {DISPLAY_ENCODING} from './post.js';
import {PANEL,vehiclePaneBroken} from './vehicle-damage.js';

// Work on the actual panel. Project its triangle corners onto the centre
// slope, then use the inverse map to lay flexible blades on the same glass.
function screenGeometry(source){
  const indices=[],points=[],vertex=new Map();
  for(const i of source.index.array){
    if(!vertex.has(i)){
      vertex.set(i,points.length);
      points.push(new THREE.Vector3().fromBufferAttribute(source.attributes.position,i));
    }
    indices.push(vertex.get(i));
  }
  const middle=points.filter(p=>Math.abs(p.x)<.01).sort((a,b)=>a.y-b.y);
  if(middle.length<2)return null;
  const bottom=middle[0],up=middle.at(-1).clone().sub(bottom),length=up.length();
  if(length<.16)return null;
  up.normalize();
  const normal=new THREE.Vector3(0,-up.z,up.y);
  const v=points.map(p=>THREE.MathUtils.clamp(p.clone().sub(bottom).dot(up)/length,0,1));
  let base=0,top=0;
  for(let i=0;i<points.length;i++){
    if(v[i]<.21)base=Math.max(base,Math.abs(points[i].x));
    if(v[i]>.79)top=Math.max(top,Math.abs(points[i].x));
  }
  if(Math.min(base,top)<.26)return null;
  const chart=points.map((p,i)=>new THREE.Vector3(p.x/(base+(top-base)*v[i]),v[i],0));
  const geometry=new THREE.BufferGeometry().setFromPoints(points);
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(chart.flatMap(p=>[p.x,p.y]),2));
  geometry.setAttribute('windowSide',new THREE.Float32BufferAttribute(new Float32Array(points.length),1));
  geometry.setIndex(indices);
  const goal=new THREE.Vector3(),weights=new THREE.Vector3();
  function at(u,h,raise,out){
    goal.set(u,h,0);
    let best=-Infinity;
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2];
      if(!THREE.Triangle.getBarycoord(goal,chart[a],chart[b],chart[c],weights))continue;
      const quality=Math.min(weights.x,weights.y,weights.z);
      if(quality<=best)continue;
      best=quality;
      // The corner of a swept blade can cross the curved edge of the
      // bonded glass. Keep the contact on the actual triangle instead
      // of extrapolating its slope beyond the last row of vertices.
      if(quality<0){
        weights.set(Math.max(0,weights.x),Math.max(0,weights.y),Math.max(0,weights.z));
        weights.divideScalar(weights.x+weights.y+weights.z);
      }
      out.copy(points[a]).multiplyScalar(weights.x).addScaledVector(points[b],weights.y).addScaledVector(points[c],weights.z);
      if(best>=-1e-6)break;
    }
    return out.addScaledVector(normal,raise);
  }
  return {geometry,at,size:new THREE.Vector2((base+top)*.5,length)};
}

// Keep the side windows in metres. A single drop can then run down the
// full pane, and continues to follow a door as the occupant opens it.
function sideGeometry(source,side){
  const position=[],uv=[],faces=[];
  const a=source.attributes.position;
  for(const i of source.index.array){
    const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
    position.push(x,y,z);
    uv.push(side===2?-x:z,y);faces.push(side);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('windowSide',new THREE.Float32BufferAttribute(faces,1));
  return g;
}

// Coordinates on the chart are -1..1 across the glass and 0..1 up it.
const blades=[[-.032,.862],[.848,.862]];
const rest=.062,throwAngle=1.514;
const bladeShader=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.7,side:THREE.DoubleSide});
function makeBlades(screen){
  const index=[],edges=[],tints=[],colour=new THREE.Color();
  function band(pivot,start,end,width,height,tone,steps){
    colour.set(tone);
    for(let i=0;i<=steps;i++){
      const k=edges.length;
      for(const sign of [-1,1]){
        edges.push({pivot,r:start+(end-start)*i/steps,w:width*sign,h:height});
        tints.push(colour.r,colour.g,colour.b);
      }
      if(i)index.push(k-2,k,k+1,k-2,k+1,k-1);
    }
  }
  for(const [x,r] of blades){
    band(x,.065,r,.012,.007,0x121316,12);
    band(x,.09,r-.027,.005,.009,0x363739,12);
    band(x,.002,.51,.016,.014,0x18191d,7);
    band(x,.393,.538,.022,.018,0x22252b,3);
  }
  const g=new THREE.BufferGeometry();
  const p=new THREE.BufferAttribute(new Float32Array(edges.length*3),3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position',p);g.setIndex(index);
  g.setAttribute('color',new THREE.Float32BufferAttribute(tints,3));
  const mesh=new THREE.Mesh(g,bladeShader),point=new THREE.Vector3();
  mesh.name='Moving windshield wipers';mesh.frustumCulled=false;
  return {mesh,move(phase){
    const angle=rest+throwAngle*(.5-.5*Math.cos(phase*2*Math.PI));
    const c=Math.cos(angle),s=Math.sin(angle);
    for(let i=0;i<edges.length;i++){
      const {pivot,r,w,h}=edges[i];
      screen.at(pivot-c*r+s*w,.038+s*r+c*w,h,point);
      point.toArray(p.array,i*3);
    }
    p.needsUpdate=true;g.computeVertexNormals();
  }};
}

// Resolve only the glass pixels against the already-rendered HDR street.
// Depth rejects the driver, mirror, blades and cabin in front of the pane.
const rainFragment=/*glsl*/`
  uniform sampler2D tScene,tDepth;
  uniform vec2 uPixel,uSize;
  uniform float uSaturation,uContrast,uExposure,phase,seconds,drive,wind;
  varying vec2 glass;
  varying float side;
  ${DISPLAY_ENCODING}
  const float TAU=6.283185307;
  float sinceBlade(vec2 pivot){
    vec2 p=vec2(pivot.x-glass.x,glass.y-.038);
    float r=length(p);
    float a=(atan(p.y,p.x)-${rest})/${throwAngle};
    if(a<0. || a>1. || r<.066 || r>pivot.y)return 2.;
    // The two passages through this angle in a cosine sweep.
    float outwards=acos(clamp(1.-2.*a,-1.,1.))/TAU;
    return min(fract(phase-outwards),fract(phase+outwards));
  }
  vec3 random3(vec2 id){
    vec3 p=fract(id.xyx*vec3(.1031,.11369,.13787));
    p+=dot(p,p.yzx+19.19);
    return fract((p.xxy+p.yzz)*p.zyx);
  }
  vec4 drops(vec2 pos,float scale,float water){
    vec2 at=pos*scale,id=floor(at),local=fract(at)-.5;
    vec3 rnd=random3(id);
    float life=fract(seconds*(.16+.28*rnd.y)+rnd.x);
    float sliding=smoothstep(.62,1.,life);
    vec2 q=local-(rnd.yz-.5)*.63;
    q.y+=sliding*(.21-.34*drive)*(.48+rnd.z);
    q.x+=.024*sliding*sin(3.*rnd.z+seconds*5.);
    q.y*=1.-.42*sliding;
    float intensity=smoothstep(rnd.z-.16,rnd.z+.16,water*.8);
    float radius=(.054+.137*rnd.y*rnd.y)*(.62+.56*life);
    float growth=smoothstep(0.,.1,life)*(1.-smoothstep(.92,1.,life));
    vec2 n=q/max(.015,radius);
    float d=length(n);
    float feather=clamp(fwidth(d)*.63,.10,.67);
    float mask=(1.-smoothstep(1.-feather,1.+feather,d))*intensity*growth;
    return vec4(n*mask,mask,mask*max(0.,1.-d));
  }
  void main(){
    vec2 uv=gl_FragCoord.xy*uPixel;
    if(texture2D(tDepth,uv).x<gl_FragCoord.z-.00004)discard;
    bool front=abs(side)<.5;
    vec2 p=glass;
    float water=.83;
    if(front){
      float since=min(sinceBlade(vec2(${blades[0]})),sinceBlade(vec2(${blades[1]})));
      water=.032+.968*smoothstep(.014,.68-.23*drive,since);
      p*=uSize;
    }
    vec4 large=drops(p,38.,water);
    vec4 fine=drops(p+vec2(.47,.44),93.,water);
    vec4 lens=large+.64*fine;
    if(!front){
      vec2 flow=vec2(side>1.5?0.:wind,seconds*.069);
      lens+=drops(p+flow,17.,.58)*.87;
    }
    if(lens.z<.013)discard;
    vec2 dir=vec2(front?-lens.x:sign(side)*lens.x,lens.y);
    vec2 bend=dir*vec2(.010,.017);
    vec3 inside=texture2D(tScene,clamp(uv-bend,vec2(.001),vec2(.999))).rgb;
    vec3 shade=agx(max(inside,vec3(.0001))*uExposure);
    float glint=pow(max(0.,1.-length(dir-vec2(-.28,.57))),3.);
    float edge=clamp(length(dir),0.,1.);
    shade*=.77+.53*lens.w-.26*dir.y;
    shade+=vec3(.74,.86,1.)*(glint+.093*edge);
    gl_FragColor=vec4(clamp(shade,0.,1.),min(.84,.58*lens.z+.20*glint));
  }`;

function createWipers(detail){
  const pane=detail.pieces.windshield,screen=screenGeometry(pane.geometry);
  if(!screen)return null;
  const blades=makeBlades(screen);
  detail.chassis.add(blades.mesh);
  const uniforms={
    uSize:{value:screen.size},uPixel:{value:new THREE.Vector2()},
    uExposure:{value:1},uContrast:{value:1},uSaturation:{value:1},
    tScene:{value:null},tDepth:{value:null},
    phase:{value:0},seconds:{value:0},drive:{value:0},wind:{value:0}
  };
  const drops=new THREE.ShaderMaterial({
    uniforms,fragmentShader:rainFragment,
    vertexShader:`attribute float windowSide; varying float side; varying vec2 glass;
      void main(){side=windowSide;glass=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    transparent:true,side:THREE.DoubleSide,forceSinglePass:true,
    depthWrite:false,depthTest:false,toneMapped:false
  });
  const scene=new THREE.Scene(),windows=[];
  function attach(name,side){
    const panel=detail.pieces[name];
    if(!panel)return;
    const lens=new THREE.Mesh(side?sideGeometry(panel.geometry,side):screen.geometry,drops);
    lens.name='Rain on '+name;
    lens.matrixAutoUpdate=false;
    scene.add(lens);windows.push({panel,lens});
  }
  attach('windshield',0);
  attach('leftGlass',1);attach('leftQuarterGlass',1);
  attach('rightGlass',-1);attach('rightQuarterGlass',-1);
  attach('rearGlass',2);
  return {
    get phase(){return uniforms.phase.value;},
    update(dt,speed){
      const drive=uniforms.drive.value=Math.min(1,Math.abs(speed||0)/24);
      uniforms.seconds.value+=dt;
      uniforms.wind.value+=.014*(speed||0)*dt;
      uniforms.phase.value=(uniforms.phase.value+dt*(.69+drive*.37))%1;
      blades.move(uniforms.phase.value);
    },
    render(renderer,camera,post){
      const target=post?.targets?.scene;
      if(!target?.depthTexture || !pane.visible)return;
      uniforms.tScene.value=target.texture;uniforms.tDepth.value=target.depthTexture;
      const settings=post.composite.uniforms;
      for(const key of ['uExposure','uContrast','uSaturation','uPixel'])uniforms[key].value=settings[key].value;
      for(const {panel,lens} of windows){
        lens.visible=panel.visible && panel.parent.visible;
        if(lens.visible){lens.matrix.copy(panel.matrixWorld);lens.matrixWorldNeedsUpdate=true;}
      }
      const clear=renderer.autoClear;
      try {
        renderer.autoClear=false;
        renderer.render(scene,camera);
      } finally {
        renderer.autoClear=clear;
      }
    },
    dispose(){
      blades.mesh.removeFromParent();blades.mesh.geometry.dispose();
      for(const {lens} of windows)lens.geometry.dispose();
      drops.dispose();
    }
  };
}

export function updateWipers(detail,car,dt,rain){
  if(!rain || !detail.pieces.wipers || !detail.pieces.windshield || car.destroyed || vehiclePaneBroken(car,PANEL.front)){
    closeWipers(detail);
    return;
  }
  detail.wipers??=createWipers(detail);
  detail.wipers?.update(Math.max(0,dt),car.speed);
}
export function closeWipers(detail){
  detail.wipers?.dispose();
  detail.wipers=null;
}
