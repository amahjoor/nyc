// Panels and fittings for the local bus. Coordinates are in the pre-mirror
// shell frame so positive x is the boarding side.
import * as THREE from './vendor/three.module.min.js';
import { reflectGlass } from './vehicle-finish.js';
import { bindReflections } from './street-reflections.js';
import { ROOF_Y,AC_Y } from './bus-roof.js';
const dark=0x12191e,edge=0x28323b,silver=0x9ca7ab,navy=0x123c72,blue=0x1166a4,yellow=0xffbb25;
const white=0xc9d2d5,grey=0x748491;
const section=[[1,.81],[.97,1],[-.97,1],[-1,.81],[-1,.15],[-.97,0],[.97,0],[1,.15]];

export function finishBus(shell,glass){
  // Set up reflections on painted panels and exterior faces only. The
  // camera inside still looks through the glazing at the mapped street.
  glass.onBeforeCompile=reflectGlass;
  glass.customProgramCacheKey=()=> 'bus glazing';
  const skin=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.34,metalness:.23});
  skin.onBeforeCompile=shader=>{
    bindReflections(shader);
    shader.vertexShader='varying vec3 vBus;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvBus=position;');
    shader.fragmentShader='varying vec3 vBus;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float skirt=1.-smoothstep(.19,.85,vBus.y);
      vec2 sheet=vec2(vBus.z+vBus.x*.91,vBus.y);
      float drip=blockHash(floor(sheet*vec2(33.,4.)));
      float roadDust=skirt*(.029+.046*blockHash(floor(sheet*213.))+.019*drip);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.18,.142),roadDust);
    `).replace('#include <opaque_fragment>',`
      if((abs(vBus.x)>1.264 || abs(vBus.z)>5.952) && diffuseColor.b>diffuseColor.r*1.35){
        vec3 n=normal*mat3(viewMatrix);
        vec3 v=vViewPosition*mat3(viewMatrix);
        vec4 block=blockReflection(cameraPosition-v,reflect(-normalize(v),n),.22);
        float grazing=1.-max(.0,dot(n,normalize(v)));
        outgoingLight+=block.rgb*block.a*(.036+.113*grazing*grazing);
      }
      #include <opaque_fragment>`);
  };
  skin.customProgramCacheKey=()=> 'bus sheet metal';
  for(const mesh of shell.children)if(mesh.isMesh && mesh.material.isMeshStandardMaterial)mesh.material=skin;
  return skin;
}

export function roofEquipment(body){
  // Flashings, gutter and maintenance panels break up the long, light roof.
  body.box([0,ROOF_Y-.08,0],[2.55,.16,11.82],white);
  for(const side of [-1,1]){
    body.box([side*1.256,2.917,0],[.039,.019,11.84],edge);
    body.box([side*1.208,2.937,0],[.054,.015,11.78],silver);
    body.box([side*.921,2.943,-1.2],[.052,.031,5.13],grey);
    for(let i=-5;i<=5;i++)body.box([side*1.031,2.933,i*1.037],[.36,.009,.017],grey);
  }
  for(const z of [-4.734,2.52,4.559]){
    body.box([0,2.938,z],[1.18,.017,.906],grey);
    body.box([0,2.962,z],[1.103,.041,.854],0xe7eceb);
    for(const side of [-1,1])body.box([side*.29,2.985,z-.36],[.096,.021,.039],silver);
  }
  body.loft([[-3.848,.82,2.93,3.02],[-3.698,.88,2.93,3.13],[-3.548,.88,2.93,3.15],
    [1.12,.88,2.93,3.15],[1.25,.875,2.93,3.13],[1.421,.87,2.93,2.98]],section,0xbfcacd);
  for(const x of [-.792,.792]){
    body.box([x,3.15,-1.14],[.118,.011,4.67],0xd2dad9);
    for(let i=0;i<15;i++)body.box([x,3.158,-3.36+i*.313],[.03,.008,.031],grey);
  }
  // The louvres sit flush with the walkable casing. Dark cavities keep
  // fan blades visible even at noon.
  for(const z of [-3.026,.655]){
    body.box([0,3.151,z],[1.378,.008,1.056],edge);
    for(let i=0;i<22;i++){
      body.box([0,AC_Y-.011,z-.481+i*.046],[1.34,.009,.023],silver,[.37,0,0]);
    }
    for(const x of [-.578,0,.578])body.box([x,AC_Y-.004,z],[.013,.008,1.037],grey);
  }
  for(const x of [-.368,.368])for(const z of [-1.965,-1.203,-.441]){
    body.add(new THREE.CylinderGeometry(.337,.337,.012,24),dark,[x,3.151,z]);
    body.add(new THREE.TorusGeometry(.336,.009,4,24),grey,[x,3.158,z],[Math.PI/2,0,0]);
    body.add(new THREE.CylinderGeometry(.061,.061,.01,10),silver,[x,3.159,z]);
    for(let i=0;i<9;i++){
      const a=2*Math.PI*i/9;
      body.box([x+.18*Math.cos(a),3.158,z-.18*Math.sin(a)],[.249,.002,.063],0x52616b,[0,a-.174,0]);
    }
    for(let j=-5;j<=5;j++){
      body.box([x+j*.06,AC_Y,z],[.011,.004,2*Math.sqrt(.331**2-(.06*j)**2)],0x879599);
    }
  }
}

function noseZ(x,y){
  const corner=Math.max(0,(Math.abs(x)-.95)/.304);
  return 6.035-.088*(y-1.29)-.022*x*x-.161*corner*corner;
}
function windscreen(parts,x0,x1,y0,y1,tint,offset=0){
  const vertices=[],indices=[];
  for(let i=0;i<=16;i++){
    const x=x0+(x1-x0)*(i/16);
    for(const y of [y0,y1])vertices.push(x,y,noseZ(x,y)+offset);
    const a=i*2;
    if(i>0)indices.push(a-2,a,a-1,a-1,a,a+1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);g.computeVertexNormals();
  parts.add(g,tint,[0,0,0]);
  // The same surface must be visible from the aisle as well.
  const back=new THREE.BufferGeometry();
  back.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  back.setIndex(indices.reverse());back.computeVertexNormals();
  parts.add(back,tint,[0,0,0]);
}

function fairing(body,points,side,x,y,z,yaw,tint,depth,scale=1) {
  const contour=new THREE.Shape(points.map(([u,v])=>new THREE.Vector2(side*scale*u,scale*v)));
  const shape=new THREE.ExtrudeGeometry(contour,{depth,bevelSegments:2,bevelSize:.006,bevelThickness:.003});
  body.add(shape,tint,[side*x,y,z],[0,side*yaw,0]);
}

export function localNose(body,glass) {
  body.loft([[5.66,1.276,.239,1.267],[5.873,1.276,.239,1.27],[5.984,1.181,.258,1.292],
    [6.022,1.068,.279,1.292],[6.045,.67,.297,1.283]],section,navy);
  body.loft([[5.774,1.292,.228,.54],[5.991,1.295,.209,.555],[6.094,1.176,.215,.581],
    [6.121,.768,.236,.573]],section,edge);
  for(const x of [-.882,-.633,-.386,-.136,.136,.386,.633,.882])
    body.box([x,.497,6.12-Math.abs(x)*.031],[.021,.146,.03],dark);
  body.loft([[5.55,1.254,2.56,2.93],[5.747,1.254,2.56,2.95],[5.891,1.167,2.56,2.929],
    [5.934,1.04,2.56,2.905]],section,navy);
  windscreen(glass,-1.25,1.25,1.266,2.571,0x526f7e);
  windscreen(body,-1.254,1.254,2.538,2.595,dark,.01);
  windscreen(body,-1.254,1.254,1.241,1.308,dark,.01);
  windscreen(body,-.014,.014,1.261,2.57,dark,.009);
  const lid=[[-.69,.203],[.69,.203],[.604,-.144],[.548,-.175],[.334,-.206],
    [0,-.217],[-.334,-.206],[-.548,-.175],[-.604,-.144]];
  fairing(body,lid,1,0,1.005,6.046,0,dark,.018);
  fairing(body,lid,1,0,1.005,6.064,0,navy,.011,.943);
  const lamp=[[-.244,-.116],[-.195,-.009],[-.147,.044],[-.086,.083],
    [.199,.163],[.224,.137],[.226,-.038],[.208,-.073],[.182,-.087],[-.188,-.13]];
  body.box([-.927,1.163,6.04],[.34,.17,.03],dark,[0,-.056,0]);
  body.box([-.614,.418,-6.098],[.34,.168,.011],dark);
  for(const side of [-1,1]){
    const s=x=>side*x;
    windscreen(body,s(.982),s(1.248),2.484,2.594,edge,.014);
    windscreen(body,s(1.194),s(1.26),1.25,2.56,dark,.016);
    body.box([s(1.231),2.044,5.771],[.091,1.439,.16],dark,[-.08,0,0]);
    fairing(body,lamp,side,.971,.91,5.992,.169,edge,.057);
    fairing(body,lamp,side,.971,.91,6.048,.169,grey,.018,.924);
    fairing(body,lamp,side,.971,.91,6.067,.169,0x293744,.014,.846);
    body.box([s(.479),.885,6.084],[.047,.016,.012],silver);
    body.box([s(.479),.883,6.092],[.034,.009,.007],dark);
    for(const x of [.889,1.065]){
      const y=.915+(x-.916)*.179,z=6.098-(x-.916)*.18;
      body.add(new THREE.CylinderGeometry(.074,.074,.024,14),silver,[s(x),y,z],[Math.PI/2,0,0]);
      body.add(new THREE.CylinderGeometry(.058,.058,.029,14),0xdceefb,[s(x),y,z+.009],[Math.PI/2,0,0],null,'lamp');
    }
    for(let i=0;i<8;i++){
      body.box([s(.826+i*.042),.828+i*.007,6.115-i*.008],[.03,.02,.01],0xf0f8ff,null,'lamp');
    }
    body.box([s(1.131),.679,6.003],[.151,.055,.036],0xfba338,null,'lamp');
    body.box([s(1.063),2.874,5.944],[.113,.044,.038],yellow,null,'lamp');
    body.rod([s(.592),1.119,6.107],[s(.226),1.687,6.041],.016,dark);
    body.rod([s(.39),1.361,6.077],[s(.113),2.035,5.995],.014,edge);
    body.rod([s(.428),1.172,6.105],[s(.143),1.525,6.036],.008,dark);
    body.box([s(1.294),1.437,5.621],[.063,.097,.083],yellow,null,'lamp');
  }
  body.box([0,2.712,5.944],[2.24,.315,.088],dark);
  for(let x=-.176;x<=.176;x+=.176)body.box([x,2.894,5.957],[.114,.041,.026],yellow,null,'lamp');
}

export function sideDetails(body,side) {
  const outer=(y,z,w,d,t,color,x=1.292,material)=>body.box([side*x,y,z],[t,w,d],color,null,material);
  // Removable hatches, hinges and reflective strips stay out of both
  // thresholds. The passenger-side engine grille is shorter.
  const hatches=side<0?[[-5.27,.89],[-2.33,1.24],[-.56,1.984],[1.25,1.366],[4.65,2.37]]:
    [[-5.27,.89],[-2.815,.55],[-.486,1.16],[1.1,1.57],[5.15,.82]];
  for(const [z,d] of hatches){
    const high=z<-5 ? .987:.95;
    outer(.658,z,high-.315,d,.009,0x0c2545);
    outer(.658,z,high-.338,d-.025,.011,navy,1.298);
    outer(.886,z+.21*d,.052,.133,.014,dark,1.308);
    outer(.898,z+.21*d,.014,.11,.008,silver,1.315);
    outer(.338,z,.044,d,.02,edge,1.287);
    for(const s of [-1,1])outer(.367,z+d*s*.364,.041,.139,.021,grey,1.299);
    if(z<-5)for(let i=0;i<12;i++)outer(.454+i*.041,z,.021,.71,.016,edge,1.308);
  }
  for(const z of [-5.641,-3.085,.532,1.86,5.68]){
    outer(.54,z,.084,.162,.025,dark,1.321);
    outer(.54,z,.039,.132,.025,z<0?0xb63217:0xffbf4d,1.335,'lamp');
  }
  for(let k=0;k<7;k++)outer(.954,-4.907+k*.061,.18,.027,.01,dark,1.292);
  outer(2.711,-4.922,.159,1.664,.023,edge,1.284);
  for(let j=0;j<4;j++)outer(2.654+j*.035,-4.922,.01,1.622,.012,grey,1.3);
  for(const z of [-5.691,5.668])outer(2.806,z,.058,.133,.012,yellow,1.295,'lamp');
  outer(2.565,0,.068,11.642,.02,dark,1.278);
  for(const z of [-5.009,-3.934,-2.89,-.803,.224,1.36,2.387,3.092]){
    // Flexible overhead loops on the aisle side, paired with end stops.
    const x=side*.731;
    body.rod([x,2.327,z],[x,2.196,z],.022,dark);
    body.rod([x,2.196,z],[x,2.085,z-.071],.014,yellow);
    body.rod([x,2.196,z],[x,2.085,z+.071],.014,yellow);
    body.rod([x,2.085,z-.071],[x,2.085,z+.071],.017,yellow);
  }
  for(let i=0;i<11;i++)body.box([side*.976,2.731,-5.03+i*.977],[.375,.051,.922],0x869499);
  body.box([side*.442,2.745,-.21],[.191,.032,10.417],0x657480);
  for(let i=0;i<6;i++)body.box([side*.442,2.721,-4.65+i*1.748],[.112,.027,1.653],0xeef6eb,null,'lamp');
  body.box([side*.731,.371,-.359],[.021,.016,10.26],0x77868c);
  body.box([side*.665,.367,-.458],[.018,.008,10.061],0xd5b056);
  for(let i=0;i<5;i++){
    body.box([side*(.855+i*.052),.373,-.591],[.012,.025,9.882],0x27323b);
  }
}

export function passengerSeat(body,side,z){
  const x=side;
  // Vacuum-formed seat pans and recessed grab handles. Keep the height
  // of the sitting bones shared with bus-riders.
  body.box([x*1.005,.739,z],[.42,.071,.464],0x202934);
  body.box([x*1.153,1.03,z],[.113,.523,.455],0x182f43,[0,0,side*-.107]);
  body.box([x*.975,.782,z],[.419,.072,.454],0x285780,[0,0,side*-.075]);
  body.box([x*.929,.809,z],[.299,.026,.391],0x3e7492,[0,0,side*-.075]);
  body.box([x*.767,.763,z],[.046,.093,.421],0x3e7492,[0,0,side*-.123]);
  body.box([x*1.102,1.035,z],[.057,.407,.376],0x336184,[0,0,side*-.1]);
  for(const s of [-1,1]){
    body.box([x*1.079,1.044,z+s*.207],[.079,.396,.038],0x204767,[0,0,side*-.109]);
    body.rod([x*1.049,1.205,z+s*.142],[x*1.053,1.299,z+s*.148],.019,silver);
  }
  body.rod([x*1.052,1.294,z-.149],[x*1.052,1.294,z+.149],.022,silver);
  body.rod([x*1.177,.478,z],[x*.891,.701,z],.037,grey);
}

export function rearVents(body) {
  for(const side of [-1,1]){
    body.box([side*1.064,.903,-6.011],[.25,.683,.033],edge);
    for(const [i,tint] of [0xce3529,0xf4ad2c,0xe8e5dc,0x7d1818].entries()){
      body.add(new THREE.CylinderGeometry(.071,.071,.032,14),tint,[side*1.064,1.146-i*.151,-6.039],[Math.PI/2,0,0],null,'lamp');
    }
  }
  body.box([0,.981,-6.001],[1.53,.61,.016],dark);
  for(let i=0;i<13;i++)body.box([0,.706+i*.046,-6.023],[1.506,.019,.041],edge,[.21,0,0]);
  body.box([0,.431,-6.04],[2.49,.166,.116],edge);
}
