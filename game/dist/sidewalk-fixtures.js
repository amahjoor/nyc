import * as THREE from './vendor/three.module.min.js';
import { builder } from './metalwork.js';
import { bindReflections } from './street-reflections.js';

export const BENCH_TOP=.495;
const BODY=0, MESH=2, HEAD=3, SCHEDULE=4, LIGHT=5, FOOT=6;
const charcoal=0x242828, steel=0x757e80, alloy=0xaab1b0, black=0x111719;
const evergreen=0x175540, paint=0x247258, dark=0x173e33;

function streetLabels(){
  if(typeof CanvasRenderingContext2D==='undefined')return null;
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=768;
  const ctx=canvas.getContext('2d');
  if(!ctx)return null;
  // Expanded mesh and the two painted plaques on opposite sides.
  ctx.lineWidth=4;ctx.strokeStyle='#2f8063';ctx.beginPath();
  for(let x=-512;x<=1536;x+=32){
    ctx.moveTo(x,0);ctx.lineTo(x+320,512);
    ctx.moveTo(x,0);ctx.lineTo(x-320,512);
  }
  ctx.stroke();
  ctx.textAlign='center';
  for(const x of [256,768]){
    ctx.fillStyle='#155b40';ctx.fillRect(x-113,79,226,146);
    ctx.lineWidth=2;ctx.strokeStyle='#bbe1c3';ctx.strokeRect(x-107,85,214,134);
    ctx.fillStyle='#e1f3dd';ctx.font='bold 30px Arial';
    ctx.fillText('KEEP',x,121);
    ctx.fillText('NEW YORK',x,155);
    ctx.fillText('CLEAN',x,190);
    ctx.font='bold 12px Arial';ctx.fillText('PLEASE DO YOUR PART',x,208);
  }
  // Bus stop header and an illustrated strip map. These are printed into
  // the unused portion of this atlas, off the wire surface.
  ctx.fillStyle='white';ctx.fillRect(0,512,1024,256);
  ctx.fillStyle='#124886';ctx.fillRect(6,525,757,141);
  ctx.fillStyle='white';ctx.beginPath();ctx.arc(81,595,53,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#124886';ctx.fillRect(45,562,72,55);
  ctx.fillRect(50,615,12,12);ctx.fillRect(99,615,12,12);
  ctx.fillStyle='white';ctx.fillRect(52,570,58,27);ctx.fillRect(51,604,11,6);ctx.fillRect(100,604,11,6);
  ctx.textAlign='left';ctx.font='bold 83px Arial';ctx.fillText('Bus Stop',167,622);
  ctx.font='bold 38px Arial';ctx.fillText('NYC',640,609);
  ctx.fillStyle='#132739';ctx.fillRect(782,521,232,43);
  ctx.font='bold 26px Arial';ctx.fillStyle='white';ctx.fillText('NYC Transit',789,553);
  for(let column=0;column<2;column++){
    const x=805+column*115;
    ctx.fillStyle=column?'#159e60':'#206dad';ctx.fillRect(x,575,7,161);
    for(let n=0;n<8;n++){
      const y=585+n*20;
      ctx.fillStyle='#172b3d';ctx.fillRect(x-2,y-5,11,11);
      ctx.fillStyle='white';ctx.fillRect(x,y-3,7,7);
      ctx.fillStyle='#394d5d';ctx.fillRect(x+14,y-3,48+Math.sin(n*29)*12,4);
    }
  }
  ctx.fillStyle='#182735';ctx.fillRect(5,680,344,83);
  ctx.fillStyle='white';ctx.font='bold 18px Arial';
  ctx.fillText('FIVE BOROUGHS',20,710);ctx.font='15px Arial';
  ctx.fillText('NEW YORK CITY',20,738);
  for(const [i,c] of ['#e58a19','#009560','#d94c41'].entries()){
    ctx.strokeStyle=c;ctx.lineWidth=5;
    ctx.beginPath();ctx.moveTo(169+i*23,758);ctx.lineTo(220+i*23,707);
    ctx.lineTo(319,707+i*17);ctx.lineTo(345,685+i*17);ctx.stroke();
    for(const [x,y] of [[200+i*23,727],[306,707+i*15]]){
      ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();
    }
  }
  const map=new THREE.CanvasTexture(canvas);
  map.name='Mesh and stop signs';map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
  return map;
}

export function streetPaint(){
  const map=streetLabels();
  const m=new THREE.MeshStandardMaterial({map,vertexColors:true,side:THREE.DoubleSide,
    alphaTest:.24,roughness:.52,metalness:.27});
  m.name='Street furniture';
  m.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float finish; varying float vFixture;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvFixture=finish;');
    shader.fragmentShader='varying float vFixture;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      if(vFixture>4.5&&vFixture<5.5)totalEmissiveRadiance+=vec3(1.45,1.48,1.34);
      else if(vFixture>2.5)totalEmissiveRadiance+=diffuseColor.rgb*.18;
    `);
  };
  if(map)m.addEventListener('dispose',()=>map.dispose());
  return m;
}

function printed(model){
  const g=model.geometry(),{uv,finish}=g.attributes;
  for(let i=0;i<uv.count;i++){
    const s=finish.getX(i),u=uv.getX(i),v=uv.getY(i);
    if(s===MESH)uv.setXY(i,u,1-(3+505*(1-v))/768);
    else if(s===HEAD)uv.setXY(i,(8+752*u)/1024,1-(526+139*(1-v))/768);
    else if(s===SCHEDULE)uv.setXY(i,(783+229*u)/1024,1-(522+221*(1-v))/768);
    else if(s===FOOT)uv.setXY(i,(9+335*u)/1024,1-(681+80*(1-v))/768);
    else uv.setXY(i,.501,.063);
  }
  return g;
}

export function basketGeometry(){
  const m=builder(),{add,turn,rod}=m;
  turn([[.242,.002],[.255,.019],[.253,.054],[.234,.061]],dark,BODY,18);
  add(new THREE.CylinderGeometry(.295,.248,.80,24,1,true,-Math.PI/2).translate(0,.45,0),0xe9f5ef,MESH);
  turn([[.287,.83],[.304,.835],[.31,.853],[.305,.873],[.291,.88],[.277,.872],[.276,.846]],paint,BODY,24);
  for(const [r,y] of [[.25,.071],[.287,.741],[.297,.812]]){
    turn([[r,y],[r+.006,y+.006],[r+.006,y+.017],[r,y+.019]],evergreen,BODY,20);
  }
  for(let i=0;i<4;i++){
    const a=(i+.5)*Math.PI/2,x=Math.sin(a),z=Math.cos(a);
    rod([.246*x,.051,.246*z],[.298*x,.85,.298*z],.009,evergreen,BODY,.008,5);
  }
  // Charcoal liner inside the lattice. Individual corners catch the light.
  const liner=new THREE.CylinderGeometry(.263,.222,.623,18,3,true);
  const p=liner.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+Math.sin(p.getX(i)*32)*.018);
  add(liner.translate(0,.37,0),0x212425,BODY);
  add(new THREE.CircleGeometry(.261,18).rotateX(-Math.PI/2).translate(0,.68,0),0x131618,BODY);
  const colors=[0x3e3936,0x827765,0x262325,0x746554,0xd9d2bc,0x3c4752,0x6d3524,0x393333];
  for(let i=0;i<8;i++){
    const a=i*2.4,r=.065+(.115*i)/7;
    const g=new THREE.DodecahedronGeometry(.091);
    g.scale(1,.63+.13*Math.sin(i*14),.79).rotateZ(i*.51);
    add(g.translate(r*Math.cos(a),.695+.038*Math.sin(a),r*Math.sin(a)),colors[i]);
  }
  return printed(m);
}

function panel(m,side,center,w,h,color,finish=BODY){
  const g=new THREE.PlaneGeometry(w,h);
  g.rotateY(side*Math.PI/2).translate(...center);
  m.add(g,color,finish);
}

export function shelterModel(capacity) {
  const m=builder(),{box,rod,wire}=m, glass=builder(), paper=builder();
  // Cantilevered roof with a bright lip, recessed downlights, edge beams
  // and laminated panels held clear of the footpath.
  box(0,2.49,0,4.47,.082,1.62,charcoal);
  box(0,2.548,0,4.51,.041,1.64,alloy);
  box(0,2.43,0,4.31,.05,1.52,steel);
  box(0,2.425,-.689,4.4,.085,.063,charcoal);
  box(0,2.401,.176,3.79,.012,.096,0xfffadd,LIGHT);
  for(const x of [-2.1,2.1]){
    for(const z of [-.68,.68]){
      box(x,1.23,z,.078,2.46,.078,steel);
      box(x,.084,z,.102,.168,.102,charcoal);
      box(x,.018,z,.16,.036,.15,alloy);
      box(x,1.276,z+.04,.034,2.228,.006,alloy);
      for(const y of [.286,1.81,2.19])rod([x,y,z+.035],[x,y,z+.048],.015,alloy,BODY,.013,6,true);
    }
  }
  for(const x of [-1.37,0,1.37]){
    panel(glass,0,[x,1.296,-.686],1.347,2.135,0xffffff);
    for(const side of [-1,1])box(x+side*.674,1.296,-.687,.009,2.134,.017,steel);
    for(const y of [.236,2.359])box(x,y,-.685,1.31,.027,.04,alloy);
    for(const y of [1.24,1.298])box(x,y,-.686,1.346,.015,.009,0xdddcd7);
  }
  panel(glass,1,[-2.1,1.296,0],1.283,2.135,0xffffff);
  for(const y of [1.24,1.298])box(-2.1,y,0,.009,.015,1.286,0xdddcd7);
  box(-2.1,2.108,0,.091,.243,1.292,steel);
  for(const side of [-1,1])panel(m,side,[-2.1+side*.047,2.107,0],1.24,.228,0xffffff,HEAD);
  box(1.292,1.462,-.627,.587,.826,.085,steel);
  panel(m,0,[1.292,1.464,-.58],.537,.769,0xffffff,SCHEDULE);

  // Static ad faces. The rear has its own UVs, so text reads correctly
  // from both directions. The LED signs use the same source photography.
  box(2.1,1.336,0,.146,1.972,1.301,charcoal);
  for(const side of [-1,1]){
    const x=2.1+side*.074;
    panel(m,side,[x,2.103,0],1.175,.216,0xffffff,HEAD);
    panel(paper,side,[x,1.391,0],1.175,1.175,0xffffff);
    panel(m,side,[x,.635,0],1.175,.303,0xffffff,FOOT);
    box(2.1,1.336,side*.63,.161,1.97,.05,alloy);
    box(2.1,1.336+side*.958,0,.16,.052,1.29,alloy);
  }
  // The seat surface and armrests straddle the two actual sitting poses.
  for(let i=0;i<8;i++)box(-.6,BENCH_TOP-.016,-.588+i*.048,1.94,.032,.041,i%2?0x999995:0x898d8b);
  for(const x of [-1.45,.25]){
    box(x,.235,-.42,.095,.426,.267,steel);
    box(x,.024,-.42,.157,.048,.354,charcoal);
    box(x,.451,-.42,.132,.031,.398,charcoal);
  }
  for(const x of [-1.535,-.60,.335]){
    wire([[x,.456,-.29],[x,.635,-.29],[x,.664,-.438],[x,.598,-.546],[x,.453,-.558]],.017,alloy,BODY,9);
  }
  const posters=paper.geometry();
  posters.setAttribute('aSign',new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4));
  return {shelter:printed(m),panes:glass.geometry(),posters};
}

export function shelterGlass(){
  const mat=new THREE.MeshStandardMaterial({color:0x729296,roughness:.14,transparent:true,
    opacity:.14,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
  mat.name='Shelter glass';
  mat.onBeforeCompile=shader=>{
    bindReflections(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 glassEye=vViewPosition*mat3(viewMatrix);
      vec3 nv=normalize(glassEye),n=normal*mat3(viewMatrix);
      float rim=pow(clamp(1.-abs(dot(n,nv)),0.,1.),3.);
      vec4 street=blockReflection(cameraPosition-glassEye,reflect(-nv,n),.14);
      outgoingLight=mix(outgoingLight,street.rgb,street.a*.88);
      diffuseColor.a+=street.a*.23+rim*.34;
      #include <opaque_fragment>`);
  };
  return mat;
}
