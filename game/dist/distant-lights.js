import {AdditiveBlending,BufferGeometry,DynamicDrawUsage,InterleavedBuffer,InterleavedBufferAttribute,
  Points,ShaderMaterial,Vector4} from './vendor/three.module.min.js';

// A view of a borough can include thousands of lamps. The street-level
// shadow and irradiance maps cover a few blocks, so use depth-tested
// points tracing the surveyed roads while the camera is high overhead.
const capacity=48000;
const vertex=/* glsl */`
  attribute float warmth,heading;
  varying vec3 axis;
  uniform vec4 focus;
  uniform float pixels;
  varying vec3 tint;
  varying float spot;
  void main(){
    vec4 view=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*view;
    vec2 d=abs(position.xz-focus.xy);
    float share=mix(smoothstep(149.,195.,max(d.x,d.y)),1.,min(1.,focus.z));
    bool city=heading>4.;
    share*=city?max(0.,focus.z-1.):min(1.,2.-focus.z);
    float metres=pixels*projectionMatrix[1][1]/max(-view.z,1.);
    gl_PointSize=city?clamp(143.*metres,2.,13.):clamp(42.*metres,6.,82.);
    spot=clamp(3.5*metres,1.,4.);
    vec2 along=(mat3(modelViewMatrix)*vec3(sin(heading),0.,cos(heading))).xy;
    float seed=fract(dot(position.xz,vec2(.12773,.3511)));
    axis=vec3(along*vec2(1.,-1.)/max(.01,length(along)),seed);
    float k=abs(warmth);
    vec3 white=mix(vec3(1.,.45,.14),vec3(1.,.83,.64),smoothstep(.16,.77,k));
    if(k>.94)white=vec3(.68,.83,1.);
    float power=(.57+.48*seed)*(city ? .61:1.);
    tint=white*power*focus.w*share*(warmth<0.?1.32:1.);
    if(share<=.001)gl_Position=vec4(2.,2.,2.,1.);
  }
`;
const fragment=/* glsl */`
  varying vec3 tint,axis;
  varying float spot;
  void main(){
    vec2 v=gl_PointCoord*2.-1.;
    float r2=dot(v,v);
    if(r2>=1.)discard;
    vec2 p=vec2(dot(v,axis.xy),dot(v,vec2(-axis.y,axis.x)));
    float pool=max(0.,1.-p.x*p.x-3.9*p.y*p.y);
    float pin=1.-smoothstep(.0003,.033/(spot*spot),r2);
    float streak=exp(-12.*abs(p.y+.073*sin(5.*axis.z)));
    float halo=(.012+.037*streak)*pool+.012*exp(-7.*r2);
    gl_FragColor=vec4(tint*(halo+pin*.35),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function randomSeed(value){
  let n=977;
  for(let i=0;i<value.length;i++)n=Math.imul(n^value.charCodeAt(i),16777619);
  return n>>>0;
}

// Space the lights along the full polyline. Crossing a tile boundary or
// rounding a bend does not restart the spacing or change the lamp colour.
export function lampCell(grid,i,j,height){
  const lamps=[],minX=i*grid.size,minZ=j*grid.size;
  grid.each(i,j,road=>{
    if(road.kind==='tunnel' || road.kind==='service' || !road.points || road.points.length<2)return;
    const seed=randomSeed(String(road.id)),run=road.stations,span=road.length;
    if(!(span>5))return;
    const arterial=road.kind==='bridge'||road.kind==='motorway'||road.kind==='ramp';
    const wide=arterial || / AVE$| BROADWAY$|^BROADWAY$| PARKWAY$/.test(road.name);
    const count=Math.max(1,Math.round(span/(wide?19.2:24.8)));
    const step=span/count,phase=.38+(seed%23)*.01;
    const hue=(seed%887)/1000+.053;
    let b=1;
    for(let k=0;k<count;k++){
      const at=(k+phase)*step;
      while(b<run.length-1 && run[b]<at)b++;
      const from=road.points[b-1],to=road.points[b],len=run[b]-run[b-1];
      if(len<.01)continue;
      const dx=to[0]-from[0],dz=to[1]-from[1],t=(at-run[b-1])/len;
      const x=from[0]+t*dx,z=from[1]+t*dz;
      if(x<minX || x>=minX+grid.size || z<minZ || z>=minZ+grid.size)continue;
      const level=road.fromLevel+(road.toLevel-road.fromLevel)*at/span;
      if(level<11)continue;
      const y=height(x,z)+5.5+Math.max(0,level-13)*1.45;
      const side=((k+seed)%2?1:-1)*(wide?3.6:2.45)/len;
      const colour=hue+.067*Math.sin(k*1.95);
      lamps.push(x-side*dz,y,z+side*dx,wide?-colour:colour,Math.atan2(dx,dz));
    }
  });
  return new Float32Array(lamps);
}

function fade(x,a,b){
  const f=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return f*f*(3-2*f);
}

export function distantLights(scene,height){
  let grid=null,geometry,material,lights,boroughs,data,key='';
  const focus=new Vector4(),cache=new Map();
  function allocate(){
    data=new InterleavedBuffer(new Float32Array(capacity*5),5).setUsage(DynamicDrawUsage);
    geometry=new BufferGeometry();
    geometry.setAttribute('position',new InterleavedBufferAttribute(data,3,0));
    geometry.setAttribute('warmth',new InterleavedBufferAttribute(data,1,3));
    geometry.setAttribute('heading',new InterleavedBufferAttribute(data,1,4));
    material=new ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,transparent:true,depthWrite:false,
      blending:AdditiveBlending,uniforms:{focus:{value:focus},pixels:{value:1}}});
    lights=new Points(geometry,material);
    lights.name='Distant street lights';lights.frustumCulled=false;lights.visible=false;
    geometry.setDrawRange(0,0);
    scene.add(lights);
  }
  // The borough picker starts almost 40 km up. A sparse, fixed sample
  // of real junctions spans that frame without loading every lamp tile.
  function citySample(){
    const roads=grid.roads,stride=Math.max(1,Math.ceil(roads.length/capacity));
    const values=new Float32Array(5*Math.ceil(roads.length/stride));
    let p=0;
    for(let i=0;i<roads.length;i+=stride){
      const road=roads[i];
      if(road.kind==='tunnel' || road.kind==='service' || road.fromLevel<12)continue;
      const [x,z]=road.points[0];
      values[p++]=x;values[p++]=height(x,z)+9;values[p++]=z;
      values[p++]=((i*631)%967)/977;
      values[p++]=5;
    }
    const buffer=new InterleavedBuffer(values,5);
    const g=new BufferGeometry();
    g.setAttribute('position',new InterleavedBufferAttribute(buffer,3,0));
    g.setAttribute('warmth',new InterleavedBufferAttribute(buffer,1,3));
    g.setAttribute('heading',new InterleavedBufferAttribute(buffer,1,4));
    g.setDrawRange(0,p/5);
    const points=new Points(g,material);
    points.name='Distant street lights';points.frustumCulled=false;
    scene.add(points);
    return points;
  }
  function load(x,z,n){
    const id=x+','+z+','+n;
    if(id===key)return;
    key=id;
    let length=0;
    // Use the closest rings first. Even an ultrawide camera cannot
    // overrun the GPU buffer or leave a dark hole at the destination.
    for(let r=0;r<=n;r++)for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){
      if(Math.max(Math.abs(a),Math.abs(b))!==r)continue;
      const i=x+a,j=z+b,k=i+','+j;
      let cell=cache.get(k);
      if(!cell){
        cell=lampCell(grid,i,j,height);
        if(cache.size>580)cache.delete(cache.keys().next().value);
        cache.set(k,cell);
      }
      if(length+cell.length>data.array.length)continue;
      data.array.set(cell,length);length+=cell.length;
    }
    geometry.setDrawRange(0,length/5);
    data.clearUpdateRanges();
    if(length)data.addUpdateRange(0,length);
    data.needsUpdate=true;
  }
  return {
    update(source,camera,lit,altitude,night,pixels){
      if(lights)lights.visible=false;
      if(boroughs)boroughs.visible=false;
      if(!source || !(night>.008) || !(altitude>96))return 1;
      if(grid!==source){
        grid=source;key='';cache.clear();
        if(boroughs){boroughs.removeFromParent();boroughs.geometry.dispose();boroughs=null;}
      }
      if(!lights)allocate();
      const {x,z}=camera.position;
      const radius=altitude*Math.tan(camera.fov*Math.PI/360)*Math.hypot(1,camera.aspect);
      const n=Math.min(10,Math.max(2,Math.ceil((radius+45)/grid.size)));
      const whole=grid.roads?.length?fade(radius,3360,4950):0;
      if(whole>0){
        boroughs??=citySample();
        boroughs.visible=true;
      }
      if(whole<1){
        load(Math.floor(x/grid.size),Math.floor(z/grid.size),n);
        lights.visible=geometry.drawRange.count>0;
      }
      const share=fade(altitude,182,461);
      focus.set(lit.x,lit.z,share+whole,night*fade(altitude,96,171));
      material.uniforms.pixels.value=pixels*.5;
      return lights.visible || boroughs?.visible ? 1-share : 1;
    },
    dispose(){
      cache.clear();
      boroughs?.removeFromParent();boroughs?.geometry.dispose();
      lights?.removeFromParent();geometry?.dispose();material?.dispose();
    }
  };
}
