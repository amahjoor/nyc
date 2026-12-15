import {BufferGeometry,Float32BufferAttribute,Mesh,MeshBasicMaterial,DoubleSide} from './vendor/three.module.min.js';
import {roomPoint} from './room.js';

// A silent short drawn directly on the silver screen. The distant windows,
// harbour and train live at different scales. No movie download, decoder,
// per-frame texture upload or hidden second scene.
const film=/* glsl */`
varying vec2 frameUV;
uniform float reelTime;
uniform float programme;
float inkBox(vec2 p,vec2 extent,float blur) {
  vec2 q=abs(p)-extent;
  return 1.-smoothstep(-blur,blur,max(q.x,q.y));
}
float variation(float k){
  return fract(sin(mod(k,16.)*179.37+137.05)*4412.4);
}
vec3 buildings(vec2 p,vec3 base,vec3 wall,float size,float drift,float blur){
  float u=(p.x+drift)*size;
  float index=floor(u);
  vec2 q=vec2(fract(u)-.5,p.y);
  float seed=variation(index);
  float tower=.07+seed*.24,top=q.y-tower;
  float edge=max((abs(q.x)-.486)/size,top);
  float crown=max((abs(q.x)-.22)/size,top-.04);
  if(seed>.87)crown=min(crown,max((abs(q.x)-.024)/size,top-.153));
  float mask=1.-smoothstep(-blur,blur,min(edge,crown));
  vec2 grid=vec2(u*5.,p.y*52.);
  float light=inkBox(fract(grid)-.5,vec2(.139,.221),blur*25.);
  light*=step(.76,variation(index*5.+floor(grid.x)*3.+floor(grid.y)));
  return mix(base,wall*(.81+seed*.25)+light*vec3(.76,.267,.045),mask);
}
vec3 shortFilm(vec2 uv){
  vec2 p=(uv-.5)*vec2(2.066,1.);
  float blur=max(.00083,fwidth(p.x)*.58+fwidth(p.y)*.29);
  float t=reelTime;
  bool late=programme>=1.5;
  bool harbour=mod(programme,2.)>.5;
  vec3 sky=late?vec3(.014,.027,.103):vec3(.41,.105,.091);
  vec3 nearInk=late?vec3(.004,.005,.018):vec3(.011,.012,.039);
  vec3 gold=late?vec3(.76,.328,.216):vec3(1.03,.54,.092);
  vec2 sunPos=vec2(.431*cos(.067*t+programme),.214+.101*sin(t*.061+programme));
  vec2 world=p;
  world.y+=.182;
  bool water=world.y<0.;
  float ripples=sin(world.y*251.+t*2.3+cos(p.x*21.+t));
  if(water){
    world.y=-world.y*1.415;
    world.x+=.017*ripples+.043*sin(147.*p.y+t*3.2);
  }
  float sun=length(world-sunPos);
  vec3 color=mix(gold,sky,smoothstep(-.23,.61,world.y));
  color+=gold*(.063/(.076+sun*2.5));
  color=mix(color,vec3(1.25,1.023,.633),1.-smoothstep(.142-blur,.142+blur,sun));
  vec2 farP=vec2(world.x,world.y-.028);
  color=buildings(farP,color,mix(sky,gold,.294),14.,t*.011,blur);
  color=buildings(vec2(world.x,world.y*1.41),color,mix(nearInk,sky,.34),8.,t*.026,blur);

  // Suspension cables and two small gothic arches through each pier.
  float x=mod(world.x+.51+.036*t,2.27)-1.135;
  float cable=world.y-.219-.201*x*x;
  float hanging=max(abs(fract(22.*x)-.5)/22.-.0011,max(cable,.183-world.y));
  float line=min(abs(cable)-.003,hanging);
  float columnX=1.135-abs(x);
  float arch=max(abs(columnX-.041)-.027,world.y-.372+abs(columnX-.04)*1.34);
  float pier=max(max(columnX-.092,world.y-.443),-arch);
  line=min(line,min(pier,abs(world.y-.171)-.016));
  color=mix(color,nearInk,1.-smoothstep(-blur,blur,line));
  if(water)color=color*vec3(.6,.76,.85)*(.539+.203*ripples)+vec3(.008,.013,.024);

  if(harbour){
    vec2 boat=p-vec2(mod(t*.168,3.3)-1.65,-.257+.005*sin(t*3.));
    float wake=abs(boat.y+.012+.012*ripples);
    float foam=step(boat.x,-.19)*smoothstep(-1.131,-.304,boat.x)*(1.-smoothstep(.0,.015,wake));
    color+=vec3(.14,.139,.12)*foam;
    float hull=inkBox(boat-vec2(0.,.024),vec2(.239+boat.y*.526,.031),blur);
    float cabin=inkBox(boat-vec2(-.024,.104),vec2(.17,.051),blur);
    float mast=inkBox(boat-vec2(.023,.206),vec2(.003,.061),blur);
    float bridge=inkBox(boat-vec2(.042,.174),vec2(.071,.023),blur);
    color=mix(color,nearInk,max(mast,hull));
    color=mix(color,vec3(.97,.189,.032),max(bridge,cabin));
    float ports=inkBox(vec2(mod(boat.x,.034)-.017,mod(boat.y-.011,.043)-.0215),vec2(.012,.011),blur);
    color=mix(color,vec3(1.,.818,.349),ports*cabin);
  }else{
    // An illuminated local crosses in front of the river.
    vec2 rail=vec2(p.x-t*.44,p.y+.27-.031*p.x);
    float span=mod(rail.x,6.3);
    vec2 car=vec2(mod(span,.746)-.373,rail.y);
    float body=inkBox(car,vec2(.366,.079),blur)*step(span,3.73);
    float light=inkBox(vec2(mod(car.x+.0125,.09325)-.046625,car.y-.025),vec2(.032,.028),blur);
    vec3 paint=mix(vec3(.227,.035,.014),vec3(.424,.059,.018),step(0.,car.y));
    paint=mix(paint,vec3(1.1,.728,.245),light);
    paint+=vec3(.458,.335,.12)*(1.-smoothstep(.001,.006,abs(car.y+.028)));
    color=mix(color,paint,body);
    float track=min(abs(rail.y+.098)-.016,max(abs(rail.y+.143)-.043,abs(mod(p.x+.071*t,.376)-.188)-.016));
    color=mix(color,nearInk,1.-smoothstep(-blur,blur,track));
  }
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy+reelTime,vec2(.06711056,.00583715))));
  return color*(1.034-.164*dot(p,p)+.036*grain)+.013;
}
`;

export function projection(room,y,mask){
  const {screen,show}=room.finish;
  const points=[],uv=[];
  const right=room.tx*room.nz-room.tz*room.nx>0?1:-1;
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
    const [x,z]=roomPoint(room,right*(u-.5)*screen.h*2.066,screen.b);
    points.push(x,y+1.719+(v-.5)*screen.h,z);
    uv.push(u,v);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setIndex([0,1,2,0,2,3]);
  const material=new MeshBasicMaterial({fog:false,side:DoubleSide});
  let elapsed=3.175+(room.finish.seed%290)/29;
  const clock={value:elapsed};
  material.customProgramCacheKey=()=>mask?'film-street':'film';
  material.onBeforeCompile=shader=>{
    mask?.(shader);
    shader.uniforms.reelTime=clock;
    shader.uniforms.programme={value:show};
    shader.vertexShader='varying vec2 frameUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nframeUV=uv;');
    shader.fragmentShader=film+shader.fragmentShader.replace('#include <map_fragment>','diffuseColor.rgb=shortFilm(frameUV);');
  };
  const mesh=new Mesh(geometry,material);
  mesh.name='Matinee';
  return {mesh,step(dt){
    if(!(dt>0))return;
    elapsed+=dt;
    clock.value=Math.floor(elapsed*24)/24;
  }};
}
