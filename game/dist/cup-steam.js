// Hot drinks in a crowd share a single translucent draw. The origin
// follows the actual rim through a pour, a lift and a return to the table.
// Above that, convection stays vertical even as the hand tilts the cup.
import * as T from './vendor/three.module.min.js';
import {shared,createNoiseTexture} from './gfx-common.js';
import {portionBase,portionLevel} from './food-catalog.js';
import {coffeeVessel} from './drink-motion.js';
import {uploadInstances} from './street-instances.js';

const hot=new Set(['cup','mug','drink-coffee','drink-latte','drink-cappuccino','drink-matcha',
  'drink-espresso','drink-hot-chocolate','drink-tea','drink-green-tea','drink-hk-milk-tea','drink-chai']);

export function warmth(key,centred){
  const kind=portionBase(key),level=portionLevel(key);
  if(!level || !hot.has(kind))return;
  const {height,grip,radius}=coffeeVessel(kind);
  return {top:height*(centred?1-grip:1),width:radius*4.6,
    rise:.117+radius*1.27+.012*level,power:.089+.128*level};
}

export function createSteam(group,capacity){
  const material=new T.ShaderMaterial({
    uniforms:{clock:shared.uNycTime,swirl:shared.uNycNoise},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:/* glsl */`
      varying vec2 column;
      varying vec2 vapour;
      void main(){
        vec3 rim=(modelMatrix*instanceMatrix[3]).xyz;
        vec3 side=vec3(viewMatrix[0].x,0.,viewMatrix[2].x);
        vec3 eye=cameraPosition-rim;
        float d=length(eye);
        float strength=smoothstep(.03,.77,length(eye.xz)/max(.002,d))*(1.-smoothstep(3.5,7.,d));
        column=vec2(uv.x-.5,uv.y);
        vapour=vec2(float(gl_InstanceID)*.347,instanceMatrix[2].z*strength);
        rim+=side*column.x*instanceMatrix[0].x;
        rim.y+=column.y*instanceMatrix[1].y;
        gl_Position=projectionMatrix*viewMatrix*vec4(rim,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec2 column;
      varying vec2 vapour;
      uniform sampler2D swirl;
      uniform float clock;
      void main(){
        float x=column.x,h=column.y;
        float s=clock*.127+vapour.x;
        vec2 flow=vec2(s*.13+h*.04,h*.243-s);
        vec2 field=texture2D(swirl,flow+vec2(x*.14,0.)).rg-.5;
        x+=field.x*(.23+.54*h)+field.y*.056;
        vec2 uv=vec2(.18*x+.152*s,s*.03+h*.205-s*.83);
        vec2 fold=texture2D(swirl,uv).rg-.5;
        x+=.287*fold.x+.063*h*fold.y;
        float width=.051+.083*h;
        float density=exp(-x*x/(width*width))*.61;
        float curl=(x+.088*fold.y+.071-.184*fold.x)/(.016+.039*h);
        density+=.88*exp(-curl*curl);
        density*=smoothstep(.0,.114,h)*(1.-smoothstep(.12,1.,h));
        density*=1.-smoothstep(.33,.499,abs(column.x));
        float opacity=clamp(.142+.414*fold.x+.564*fold.y,.003,.276);
        gl_FragColor=vec4(.89,.83,.73,vapour.y*opacity*density);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  shared.uNycNoise.value ||= createNoiseTexture();
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),material,capacity);
  mesh.name='Steam over drinks';
  mesh.layers.mask=group.layers.mask;
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(mesh);
  const rim=new T.Vector3(),pose=new T.Matrix4();
  function begin(){mesh.count=0;mesh.visible=false;}
  begin();
  function add(data,matrix){
    if(mesh.count>=capacity)return;
    const {width,top,rise,power}=data;
    const upright=T.MathUtils.smoothstep(matrix.elements[5],.71,.99);
    if(!upright)return;
    rim.set(0,top-.004,0).applyMatrix4(matrix);
    mesh.setMatrixAt(mesh.count++,pose.makeScale(width,rise,power*upright).setPosition(rim));
    uploadInstances(mesh.instanceMatrix,mesh.count);
    mesh.visible=true;
  }
  function dispose(){
    mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();
    mesh.removeFromParent();
  }
  return {begin,add,dispose};
}
