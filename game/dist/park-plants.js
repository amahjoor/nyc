import * as THREE from './vendor/three.module.min.js';
import { bindCitySurface } from './city-materials.js';

// A patch of narrow sedge, with a second group of broader leaves below
// the blades. Each tip curls away from the plant and has its own phase.
// All placements are derived from the integer ground cell, never the camera.
const EDGE=4, ROWS=5, RADIUS=4, WIDTH=2*RADIUS+1;
const PER_CELL=ROWS*ROWS, N=WIDTH*WIDTH*PER_CELL;
const jitter=n=>{
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296;
};
const mod=i=>((i%WIDTH)+WIDTH)%WIDTH;

export function groundTuft(){
  const vertices=[],normals=[],colors=[],uv=[],indices=[],detail=[];
  // Nearby uprights arch across one another. Keep the low strands
  // separate so they can also grow along the edges of open lawns.
  function shoot(tile,a,x,z,rise,reach,width,phase){
    const leafy=tile>=2,c=Math.cos(a),s=Math.sin(a),rows=leafy?2:1;
    const first=vertices.length/3;
    const u=(tile%2)*.5+.25;
    const v=leafy?.007:.515;
    for(let j=0;j<=rows;j++)for(let k=-1;k<=1;k++){
      const t=j/rows;
      const side=width*k*.5*(leafy?.76+.24*t:1);
      const bend=Math.abs(k)*width*(.104+.07*phase);
      const out=reach*t+(leafy?0:bend);
      const y=leafy?rise*Math.sin(t*2.51)-bend*t:rise*t;
      vertices.push(x+out*c-side*s,y-.021*(1.-t),z+out*s+side*c);
      normals.push(c*.34-s*k*.17,1,s*.34+c*k*.17);
      const light=(.42+.78*t)*(.87+.27*phase);
      colors.push(light*.89,light,light*(leafy?1.11:.99));
      uv.push(u+.241*k,v+(leafy?.483:.47)*t);
      detail.push(phase,tile);
      if(k>-1 && j>0){
        const n=first+j*3+1+k;
        indices.push(n-4,n-3,n, n,n-1,n-4);
      }
    }
  }
  shoot(0,.32,-.122,.117,.234,.075,.364,.682);
  shoot(0,1.91,-.132,.081,.19,.067,.277,.219);
  shoot(1,3.26,.21,-.145,.229,.132,.407,.963);
  shoot(1,5.64,.134,-.091,.207,.104,.362,.412);
  shoot(1,2.62,-.174,-.223,.189,.068,.311,.194);
  shoot(2,.65,.056,.035,.116,.284,.212,.593);
  shoot(2,2.46,.08,.021,.164,.241,.176,.283);
  shoot(3,4.75,.055,.048,.093,.245,.258,.932);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('aTuft',new THREE.Float32BufferAttribute(detail,2));
  g.setIndex(indices);
  return g;
}

// Read the same distances as park-ground.js. Feather the edge in metres.
// Grow taller broad leaves in woodland and short blades on lawns. At the outside of the ring the entire tuft folds into the ground.
const foliage=/* glsl */`
  #include <begin_vertex>
  vec3 root=instanceMatrix[3].xyz;
  vec2 d=root.xz-parkFrame.xy;
  vec2 uvGround=vec2(dot(d,parkFrame.zw),dot(d,vec2(-parkFrame.w,parkFrame.z)))/parkSize;
  vec4 edge=(textureLod(parkSurface,uvGround,0.)-.5)*(2.*parkReach);
  vec4 cover=textureLod(parkCanopy,uvGround,0.);
  float space=-max(edge.r,max(edge.b,edge.a));
  float room=smoothstep(.29,.63,space)*smoothstep(.52,.87,cover.a)*(1.-smoothstep(.03,.36,cover.b));
  room*=1.-smoothstep(10.,15.5,distance(cameraPosition,root));
  float lawn=smoothstep(-.21,.34,edge.g);
  float shade=cover.r,wood=cover.g*(1.-lawn);
  vec3 scatter=textureLod(uNycNoise,root.xz*.021,0.).rgb;
  float patchiness=smoothstep(.31,.69,.48*scatter.g+.35*scatter.r+.17*scatter.b);
  float damp=smoothstep(.25,.71,.61*scatter.b+.39*scatter.r);
  vPlant=vec3(uv,lawn);
  float grow=room*mix(.17+patchiness*.92+wood*.77,.23+.11*damp,lawn);
  // Seed heads in clearings, ferns in pockets of shade and creeping
  // broad leaves at damp edges. Leave occasional patches of bare earth.
  if(aTuft.y<.5)grow*=mix(.12,1.,smoothstep(.2,.72,1.-damp+.22*patchiness))*(1.-lawn);
  else if(aTuft.y<1.5)grow*=.66+.63*(1.-patchiness);
  else if(aTuft.y<2.5)grow*=smoothstep(.23,.84,damp+.23*wood)*(1.-lawn);
  else grow*=smoothstep(.22,.62,1.-damp+.22*wood)*(1.-lawn);
  grow*=smoothstep(.05,.22,patchiness+.38*lawn+.07*wood);
  if(any(lessThan(uvGround,vec2(0.))) || any(greaterThan(uvGround,vec2(1.))))grow=0.;
  transformed.y=min(0.,position.y)+max(0.,position.y)*grow;
  transformed.xz*=smoothstep(.016,.19,grow);
  vec2 across=instanceMatrix[0].xz,along=instanceMatrix[2].xz;
  float gust=sin(dot(root.xz,vec2(.85,.38))-uNycTime*2.6+aTuft.x*.79);
  vec2 bend=vec2(.88,.47)*(.11+.045*gust+.081*sin(uNycTime*4.1+aTuft.x*6.3));
  vec3 away=root-parkWalker;
  float stepOver=1.-smoothstep(.16,.63,length(away));
  bend+=stepOver*away.xz/max(.15,length(away.xz))*1.42;
  transformed.xz+=vec2(dot(bend,across),dot(bend,along))*max(0.,transformed.y);
  transformed.y*=1.-stepOver*.64;
  if(grow<.012)transformed=vec3(0.);
  vColor*=mix(vec3(.99,.93,.86),vec3(.87,.91,.94),damp)*(1.-shade*.15);
`;

function plantMaterial(ground,walker){
  const material=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  material.name='Park sedge';
  material.onBeforeCompile=(shader,renderer)=>{
    bindCitySurface(shader,renderer,'sedge','uSedge','uSedgeReady');
    Object.assign(shader.uniforms,ground,{parkWalker:{value:walker}});
    shader.vertexShader=`
      varying vec3 vPlant;
      uniform sampler2D parkSurface;
      uniform sampler2D parkCanopy;
      uniform vec4 parkFrame;
      uniform vec2 parkSize;
      uniform float parkReach;
      uniform vec3 parkWalker;
      attribute vec2 aTuft;
      `+shader.vertexShader.replace('#include <begin_vertex>',foliage);
    shader.fragmentShader=`varying vec3 vPlant; uniform sampler2D uSedge; uniform bool uSedgeReady;\n`+
      shader.fragmentShader.replace('#include <map_fragment>',/* glsl */`
        if(!uSedgeReady)discard;
        vec4 patchColor=texture2D(uSedge,vPlant.xy);
        if(patchColor.a<.35)discard;
        // At the mip transition some transparent texels have black RGB.
        vec3 tinted=patchColor.rgb/max(.52,patchColor.a);
        vec3 lawnGreen=vec3(.134,.207,.054)*(.86+1.6*tinted.g);
        diffuseColor.rgb*=mix(tinted,lawnGreen,vPlant.z*.82);
      `).replace('#include <emissivemap_fragment>',/* glsl */`
      #include <emissivemap_fragment>
      normal*=faceDirection;
      totalEmissiveRadiance+=(diffuseColor.rgb+.024)*(.17*uNycAmbientSky+.15*uNycAmbientGround+.58*uNycBounce);
    `);
  };
  material.customProgramCacheKey=()=> 'nyc-park-sedge';
  return material;
}

const blank=new THREE.Matrix4().makeScale(0,0,0);
const instance=new THREE.Matrix4();

function plantCell(mesh,start,i,j,landscape){
  const seed=(Math.imul(i,97673)^Math.imul(j,173123))|0;
  for(let k=0;k<PER_CELL;k++){
    const h=seed+k*7;
    const x=(i+((k%ROWS)+jitter(h))/ROWS)*EDGE;
    const z=(j+(Math.floor(k/ROWS)+jitter(h+1))/ROWS)*EDGE;
    const sample=landscape.sampleSurface(x,z);
    if(!sample || sample.normal.y<.8 || !Number.isFinite(sample.elevation)){
      mesh.setMatrixAt(start+k,blank);
      continue;
    }
    const {normal:n,elevation:y}=sample;
    const a=jitter(h+2)*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
    const w=.68+.61*jitter(h+3),height=.53+.86*jitter(h+4);
    // Keep stems upright while the base follows the ground plane.
    instance.set(c*w,0,-s*w,x,
      -(n.x*c+n.z*s)*w/n.y,height,(n.x*s-n.z*c)*w/n.y,y-.003,
      s*w,0,c*w,z,
      0,0,0,1);
    mesh.setMatrixAt(start+k,instance);
  }
}

// One sliding ring per active park. Each ground cell owns a fixed range
// of instance data. On foot, crossing a cell edge renews only one strip.
export function createParkPlants(group,ground,landscape){
  const walker=new THREE.Vector3();
  const mesh=new THREE.InstancedMesh(groundTuft(),plantMaterial(ground,walker),N);
  mesh.name='Park grasses and ground cover';
  mesh.frustumCulled=false;
  mesh.matrixAutoUpdate=false;
  mesh.receiveShadow=true;
  mesh.renderOrder=1;
  mesh.visible=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(mesh);
  const cells=new Array(WIDTH*WIDTH);
  let cx,cz;
  return {
    mesh,
    update(eye,person,show){
      mesh.visible=Boolean(show && ground.parkUse.value);
      if(!mesh.visible){
        if(cx!=null){cells.fill(null);cx=cz=undefined;}
        return;
      }
      walker.set(person.x,person.y??eye.y??0,person.z);
      const x=Math.floor(eye.x/EDGE),z=Math.floor(eye.z/EDGE);
      if(x===cx && z===cz)return;
      for(let i=x-RADIUS;i<=x+RADIUS;i++)for(let j=z-RADIUS;j<=z+RADIUS;j++){
        const slot=mod(i)+WIDTH*mod(j),cell=cells[slot];
        if(cell && cell.i===i && cell.j===j)continue;
        cells[slot]={i,j};
        plantCell(mesh,slot*PER_CELL,i,j,landscape);
      }
      mesh.instanceMatrix.needsUpdate=true;
      cx=x;cz=z;
    },
    dispose(){mesh.removeFromParent();mesh.dispose();mesh.geometry.dispose();mesh.material.dispose();},
  };
}
