import * as THREE from './vendor/three.module.min.js';
import { shared } from './gfx-common.js';

// One metre per cell. R is the distance to the closest wall, G is its
// address in the last 64 rows. Four RG texels describe a surveyed edge.
// Ray hits are solved on the edge itself, so a reflection moves with the
// viewer even while the field stays fixed in the world.
const SIZE=256, ROWS=64, MAX_EDGES=SIZE*ROWS/4;
const uniforms={
  blockWalls:{value:null},
  blockOrigin:{value:new THREE.Vector3()},
  blockSun:shared.uNycSunDir,
  blockSky:shared.uNycAmbientSky,
  blockKey:shared.uNycKeyColor,
  blockNight:shared.uNycNight,
  blockLights:shared.uNycLights,
  blockWet:shared.uNycWet,
};

// Two sweeps propagate a conservative step length and the nearest edge.
// The field is reused across all car and window materials.
function propagate(data) {
  const step=2*SIZE;
  function compare(to,from,extra) {
    if(data[from]+extra<data[to]) {
      data[to]=data[from]+extra;
      data[to+1]=data[from+1];
    }
  }
  for(let z=1;z<SIZE-1;z++)for(let i=z*step+2;i<(z+1)*step-2;i+=2){
    compare(i,i-2,1);compare(i,i-step,1);
    compare(i,i-step-2,1.414);compare(i,i-step+2,1.414);
  }
  for(let z=SIZE-2;z>0;z--)for(let i=(z+1)*step-4;i>z*step;i-=2){
    compare(i,i+2,1);compare(i,i+step,1);
    compare(i,i+step+2,1.414);compare(i,i+step-2,1.414);
  }
}

export class StreetReflections {
  constructor(){
    this.data=new Float32Array(SIZE*(SIZE+ROWS)*2);
    this.texture=new THREE.DataTexture(this.data,SIZE,SIZE+ROWS,THREE.RGFormat,THREE.FloatType);
    this.texture.name='Street reflection walls';
    this.texture.generateMipmaps=false;
    this.x=this.z=Infinity;
    this.count=0;
  }

  update(focus,index,heightAt,enabled=true,now=0) {
    const uniform=uniforms.blockOrigin.value;
    if(!enabled || !index?.count) {uniform.z=0;return false;}
    const moved=Math.max(Math.abs(this.x-focus.x),Math.abs(this.z-focus.z))>24;
    // Streamed tiles can arrive in quick succession during travel. Never
    // throttle a change of block, but coalesce background tile refreshes.
    if(!moved && (index===this.index || now-this.time<.7)) {
      uniform.set(this.x-SIZE/2,this.z-SIZE/2,this.count?1:0);
      uniforms.blockWalls.value=this.texture;
      return false;
    }
    this.index=index;this.time=now;
    this.x=Math.round(focus.x/16)*16;
    this.z=Math.round(focus.z/16)*16;
    const x0=this.x-SIZE/2, z0=this.z-SIZE/2;
    const {data}=this;
    data.fill(SIZE,0,2*SIZE*SIZE);
    let count=0;
    const walls=index.near(this.x,this.z,SIZE/2);
    for(const building of walls) {
      const {polygon,height,featureId}=building;
      if(!(height>2.4) || !polygon?.length)continue;
      const seed=Number(featureId)||Math.floor(polygon[0][0]*19+polygon[0][1]*117);
      let base;
      for(let j=0;j<polygon.length && count<MAX_EDGES;j++) {
        const a=polygon[j], b=polygon[(j+1)%polygon.length];
        const x=a[0]-x0,z=a[1]-z0, dx=b[0]-a[0],dz=b[1]-a[1];
        if(x+Math.max(0,dx)<0 || x+Math.min(0,dx)>=SIZE ||
          z+Math.max(0,dz)<0 || z+Math.min(0,dz)>=SIZE)continue;
        const length=Math.hypot(dx,dz);
        if(!(length>.48))continue;
        base??=heightAt?.(a[0],a[1])||0;
        const start=2*SIZE*SIZE+8*count;
        data[start]=x;data[start+1]=z;
        data[start+2]=dx/length;data[start+3]=dz/length;
        data[start+4]=length;data[start+5]=base;
        data[start+6]=height;data[start+7]=Math.abs(seed*7919%8191)/8191;
        const steps=Math.ceil(length*2);
        for(let k=0;k<=steps;k++) {
          const u=Math.floor(x+dx*k/steps),v=Math.floor(z+dz*k/steps);
          if(u<0 || v<0 || u>=SIZE || v>=SIZE)continue;
          const i=2*(v*SIZE+u);
          data[i]=0;data[i+1]=count;
        }
        count++;
      }
    }
    this.count=count;
    if(count)propagate(data);
    uniform.set(x0,z0,count?1:0);
    uniforms.blockWalls.value=this.texture;
    this.texture.needsUpdate=true;
    return true;
  }

  dispose(){
    if(uniforms.blockWalls.value===this.texture) {
      uniforms.blockWalls.value=null;
      uniforms.blockOrigin.value.z=0;
    }
    this.texture.dispose();
  }
}

const reflection=/* glsl */`
uniform highp sampler2D blockWalls;
uniform vec3 blockOrigin,blockSun,blockKey,blockSky;
uniform float blockNight,blockLights,blockWet;

float blockHash(vec2 p) {
  vec3 k=fract(p.xyx*vec3(.1031,.11369,.13787));
  k+=dot(k,k.yzx+19.19);
  return fract((k.x+k.y)*k.z);
}

// Filter details analytically. A faraway row of windows becomes broad
// bands of light on rough paint, while a nearby pane resolves individual bays.
vec3 reflectedWall(float x,float y,float height,float seed,vec2 N,float blur) {
  float tower=smoothstep(39.,72.,height);
  float foot=1.-smoothstep(3.3,4.4,y);
  float windowWidth=mix(2.96+seed*.42,1.78,tower);
  float floorHeight=mix(3.28+seed*.47,3.62,tower);
  vec2 pt=vec2(x/windowWidth,(y-4.)/floorHeight);
  vec2 cell=floor(pt),uv=abs(fract(pt)-.5);
  float opening=mix(.29,.44,max(foot,tower));
  float frame=max(uv.x/opening,uv.y/(.325+.097*tower));
  float a=.047+blur;
  float pane=1.-smoothstep(1.-a,1.+a,frame);
  float cellSeed=blockHash(cell+seed);
  float bar=smoothstep(.004,.032+.3*blur,min(uv.x,uv.y));
  pane*=mix(.43,1.,bar);
  float warm=blockHash(cell.yx+12.32+seed);
  vec3 brick=mix(vec3(.216,.085,.057),vec3(.63,.544,.436),smoothstep(.21,.74,seed));
  vec3 wall=mix(brick,vec3(.19,.235,.27),tower);
  float ridge=1.-smoothstep(.012,.067+blur*.09,abs(uv.y-.45));
  wall*=1.-.33*ridge;
  vec3 fill=blockSky*.33+vec3(.062,.055,.045);
  float sun=max(0.,dot(N,blockSun.xz));
  float up=smoothstep(1.,height+.01,y);
  vec3 light=fill+blockKey*.26*sun*(.26+.74*up);
  vec3 masonry=wall*light;
  vec3 glazing=blockSky*mix(.036,.46,tower)*(.54+.68*cellSeed);
  vec3 lamp=mix(vec3(1.,.49,.186),vec3(.69,.83,1.),smoothstep(.65,.97,warm));
  float lit=smoothstep(.56,.63,cellSeed)*blockLights;
  glazing+=lamp*lit*(.18+.89*warm);
  vec3 colour=mix(masonry,glazing,pane);
  if(foot>.0) {
    float letters=mix(smoothstep(.56,.74,blockHash(floor(vec2(x*2.,y*4.)))),.28,smoothstep(.085,.3,blur));
    float sign=smoothstep(2.85,3.,y)*(1.-smoothstep(3.65,3.93,y));
    vec3 shop=glazing*.34+lamp*(.052+.264*cellSeed)*(.58+.57*blockLights);
    vec3 banner=mix(vec3(.04,.056,.058),lamp*(.28+blockLights),letters);
    vec3 display=mix(shop,banner,sign)*smoothstep(.005,.082+.1*blur,.5-uv.x);
    colour=mix(colour,display,foot);
  }
  return mix(colour,masonry*.64+.056*lamp*blockLights,smoothstep(.25,1.,blur)*.82);
}

vec4 blockReflection(vec3 P,vec3 R,float rough) {
  float horizontal=length(R.xz);
  vec2 start=P.xz-blockOrigin.xy;
  float cameraRange=distance(cameraPosition,P);
  if(blockOrigin.z<.5 || cameraRange>=55. || horizontal<.11 || R.y<-.69)return vec4(0.);
  vec2 dir=R.xz/horizontal;
  float t=.71;
  for(int i=0;i<12;i++){
    vec2 p=start+t*dir;
    if(any(lessThan(p,vec2(1.))) || any(greaterThanEqual(p,vec2(255.))) || t>83.)break;
    vec2 nearest=texelFetch(blockWalls,ivec2(p),0).rg;
    if(nearest.x<2.08) {
      int id=int(nearest.y)*4;
      ivec2 at=ivec2(id%256,256+id/256);
      vec2 A=texelFetch(blockWalls,at,0).rg;
      vec2 axis=texelFetch(blockWalls,at+ivec2(1,0),0).rg;
      vec2 extent=texelFetch(blockWalls,at+ivec2(2,0),0).rg;
      vec2 N=vec2(-axis.y,axis.x);
      float den=dot(dir,N);
      float hit=dot(A-start,N)/(abs(den)>.001?den:.001);
      float x=dot(start+dir*hit-A,axis);
      if(hit>.48 && abs(hit-t)<4.1 && x>-.16 && x<extent.x+.16) {
        vec2 info=texelFetch(blockWalls,at+ivec2(3,0),0).rg;
        float y=P.y-extent.y+hit*R.y/horizontal;
        float blur=.03+rough*.064*hit+.006*cameraRange;
        float weight=(1.-smoothstep(info.x-.19-blur,info.x+.17+blur,y))*smoothstep(-.4,.36,y);
        weight*=1.-smoothstep(30.,55.,cameraRange);
        weight*=1.-smoothstep(55.,83.,hit);
        vec3 colour=reflectedWall(x,y,info.x,info.y,N*(-sign(den)),blur);
        return vec4(colour,weight);
      }
    }
    t+=max(.96,nearest.x*.89-.54);
  }
  return vec4(0.);
}
`;

export function bindReflections(shader) {
  Object.assign(shader.uniforms,uniforms);
  shader.fragmentShader=reflection+shader.fragmentShader;
}

// A small mirror gives us enough pixels to draw the actual edges in
// depth order. Four texture reads per vertex reuse the wall survey, even
// when none of the corresponding buildings is in the forward frustum.
export function createMirrorWalls(horizon){
  const geometry=new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0, 1,0,0, 1,1,0, 0,1,0],3));
  geometry.setIndex([0,1,2,0,2,3]);geometry.instanceCount=0;
  const material=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,uniforms:{horizon},
    vertexShader:`
      uniform highp sampler2D blockWalls;
      uniform vec3 blockOrigin;
      varying vec4 bay;
      varying vec2 facing;
      varying vec3 world;
      void main(){
        int id=gl_InstanceID*4;
        ivec2 at=ivec2(id%${SIZE},${SIZE}+id/${SIZE});
        vec2 origin=texelFetch(blockWalls,at,0).rg;
        vec2 axis=texelFetch(blockWalls,at+ivec2(1,0),0).rg;
        vec2 extent=texelFetch(blockWalls,at+ivec2(2,0),0).rg;
        vec2 info=texelFetch(blockWalls,at+ivec2(3,0),0).rg;
        float x=extent.x*position.x, y=mix(-1.2,info.x,position.y);
        bay=vec4(x,y,info.x,info.y);
        facing=vec2(-axis.y,axis.x);
        vec2 p=blockOrigin.xy+origin+x*axis;
        world=vec3(p.x,y+extent.y,p.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform vec3 horizon;
      varying vec4 bay;
      varying vec2 facing;
      varying vec3 world;
      void main(){
        vec3 toward=cameraPosition-world;
        float d=length(toward);
        vec2 n=dot(toward.xz,facing)<0.?-facing:facing;
        vec3 face=reflectedWall(bay.x,max(bay.y,0.),bay.z,bay.w,n,.02+d*.0018);
        face*=mix(.42,1.,smoothstep(-.3,.23,bay.y));
        gl_FragColor=vec4(mix(face,horizon,smoothstep(18.,118.,d)*.82),1.);
      }`
  });
  bindReflections(material);
  const wall=new THREE.Mesh(geometry,material);
  wall.name='Rear walls';wall.frustumCulled=false;
  return wall;
}

export function reflectShop(material,room) {
  const outward=new THREE.Vector2(room.nx,room.nz);
  material.onBeforeCompile=shader=>{
    bindReflections(shader);
    shader.uniforms.storeOut={value:outward};
    // A pixel on a pane can be narrower than one floating-point step in
    // world space. Differentiating neighbouring world positions made the
    // reflection jump across the opposite block. Carry the rigid plane
    // normal through the door hinge and interpolate a camera-relative ray.
    const varying='varying vec3 vPaneRay; flat varying vec3 vPaneNormal;\n';
    shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>',`
      vPaneRay=(modelMatrix*vec4(transformed,1.)).xyz-cameraPosition;
      vPaneNormal=normalize(mat3(modelMatrix)*normal);
      #include <project_vertex>`);
    shader.fragmentShader=varying+'uniform vec2 storeOut;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',/* glsl */`
      vec3 N=vPaneNormal;
      vec3 V=-normalize(vPaneRay);
      vec3 R=reflect(-V,N);
      float front=smoothstep(-.16,.13,dot(V.xz,storeOut));
      float edge=1.-abs(dot(V,N));
      float fresnel=edge*edge*edge;
      vec4 walls=blockReflection(cameraPosition+vPaneRay,R,.016);
      vec3 sky=blockSky*(.136+.6*smoothstep(-.013,.38,R.y));
      vec3 tint=vec3(.77,.87,.99);
      outgoingLight=mix(sky,walls.rgb,walls.a)*tint+.026*diffuseColor.rgb;
      diffuseColor.a*=mix(.54,1.45+.45*walls.a+3.58*fresnel,front);
      diffuseColor.a*=smoothstep(.19,.88,length(vPaneRay));
      #include <opaque_fragment>`);
  };
}
