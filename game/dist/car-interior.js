import {INSIDE_GRIP} from './door-hardware.js';
import * as THREE from './vendor/three.module.min.js';

// All dimensions live in the upholstery frame. +Z faces the windshield.
// The two lens planes are shared by the molded surrounds and live displays.
export const cluster={x:.39,y:.896,z:.442,w:.351,h:.136,tilt:.39};
export const consoleFace={x:0,y:.949,z:.439,w:.239,h:.134,tilt:.275};

// One tile in the upholstery frame keeps the grain attached to the door
// or wheel as it moves. Mipmaps suppress sparkling on traffic down the block.
export function cabinMaterial(){
  const side=128, pores=new Uint8Array(side*side);
  let seed=1962;
  for(let i=0;i<pores.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    pores[i]=seed>>>24;
  }
  const texture=new THREE.DataTexture(pores,side,side,THREE.RedFormat);
  texture.generateMipmaps=true;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.needsUpdate=true;
  const surface=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.76});
  surface.name='Cabin leather and satin trim';
  // The roof lamp only reaches this cabin. Share the shader across all
  // nearby cars and vary a single uniform on the lit upholstery.
  surface.userData.courtesy={value:0};
  surface.onBeforeCompile=function(shader){
    shader.uniforms.cabinGrain={value:texture};
    shader.uniforms.courtesy=this.userData.courtesy;
    const varying='varying vec3 cabinCoord;\n';
    shader.vertexShader=varying+'uniform float courtesy;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 fromLamp=(position-vec3(0.,1.32,.12))*vec3(.9,.88,.84);
      cabinCoord.xy=vec2(position.x+.53*position.y,position.z-.76*position.y)*4.2;
      cabinCoord.z=courtesy/(.48+dot(fromLamp,fromLamp));`);
    shader.fragmentShader=varying+'uniform sampler2D cabinGrain;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float metal=smoothstep(.11,.23,min(diffuseColor.r,diffuseColor.b));
        float grain=(texture2D(cabinGrain,cabinCoord.xy).r-.5)*(1.-metal);
        diffuseColor.rgb*=1.+.25*grain;`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance+=vec3(1.,.672,.405)*cabinCoord.z*(diffuseColor.rgb+.005);`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        metalnessFactor=.59*metal;
        roughnessFactor=mix(.72+.19*grain,.37,metal);`);
  };
  return surface;
}

export function trimFor(model,shape){
  if(/^(tesla-|rivian-|lucid-|polestar-|hyundai-ioniq-[56]|kia-ev[69])/.test(model?.id))return 'electric';
  if(shape==='coupe')return 'sport';
  if(Number(model?.id?.match(/-(\d{4})-[^-]+$/)?.[1]||2020)<2012)return 'heritage';
  return 'modern';
}

const box=new THREE.BoxGeometry(),round=new THREE.CylinderGeometry(1,1,1,16).rotateX(Math.PI/2);
const cap=new THREE.SphereGeometry(1,14,8);
function molds(batch,material){
  const matrix=new THREE.Matrix4(),angles=new THREE.Euler(),scale=new THREE.Vector3();
  return (shape,tint,x,y,z,w,h,d,pitch=0,roll=0,yaw=0)=>{
    matrix.makeRotationFromEuler(angles.set(pitch,yaw,roll)).scale(scale.set(w,h,d)).setPosition(x,y,z);
    batch.add(shape,material,matrix,tint);
  };
}

// A rounded, beveled front face with enough edge to catch skylight.
function fascia(width,height,radius,depth){
  const w=width/2,h=height/2,r=radius;
  const outline=new THREE.Shape().moveTo(-w+r,-h).lineTo(w-r,-h).quadraticCurveTo(w,-h,w,-h+r)
    .lineTo(w,h-r).quadraticCurveTo(w,h,w-r,h).lineTo(-w+r,h).quadraticCurveTo(-w,h,-w,h-r)
    .lineTo(-w,-h+r).quadraticCurveTo(-w,-h,-w+r,-h);
  return new THREE.ExtrudeGeometry(outline,{depth,curveSegments:3,bevelSegments:1,bevelThickness:.002,bevelSize:.002});
}

const leather=0x24252a,graphite=0x343539,ink=0x0b0d11,satin=0x979b9f,chrome=0xd6d8db;

// Coordinates are normalized by door length, sill and half-width. The
// clear opening behind the pull is what the fingers close around.
export function buildDoorLiner(batch,material){
  const part=molds(batch,material);
  const {x,y,z}=INSIDE_GRIP;
  part(box,leather,-.069,.464,-.535,.049,.21,.78);
  part(box,0x24262a,-.085,.333,-.55,.045,.078,.66);
  part(box,ink,-.12,.325,-.554,.024,.038,.61);
  part(box,graphite,-.11,.43,-.48,.065,.042,.55);
  part(box,0x58565a,-.145,.44,-.588,.008,.025,.33);
  part(box,0x6e747b,-.095,.532,-.535,.009,.009,.74);
  part(box,ink,-.095,.506,-.317,.009,.046,.195);
  part(box,satin,-.111,.51,-.32,.024,.013,.15);
  part(box,ink,-.095,y,z,.008,.051,.216);
  for(const end of [-1,1])part(box,0x37383a,-.12,y,z+end*.085,.059,.023,.023);
  part(fascia(.19,.022,.008,.016),0x28292d,x+.008,y,z,1,1,1,0,0,-Math.PI/2);
  part(box,0x96918b,x-.009,y+.007,z,.003,.004,.168);
  // Paired rocker switches with painted tips. The woofer sits below
  // the bank of switches, in front of the storage pocket.
  for(const a of [-.39,-.338]){
    part(box,ink,-.124,.455,a,.026,.009,.036);
    part(box,0xbec1c5,-.124,.46,a-.009,.011,.002,.002);
  }
  part(round,0x6c7074,-.109,.373,-.308,.074,.048,.003,0,0,-Math.PI/2);
  part(round,0x16171a,-.112,.373,-.308,.068,.044,.003,0,0,-Math.PI/2);
  for(let i=-3;i<=3;i++)part(box,0x313337,-.116,.373+i*.01,-.308,.003,.002,.124-.005*i*i);
}

// A fixed steering column under the moving rim. Its ring is centered
// exactly on the two wrist targets used by both the crowd and player.
export function buildWheel(batch,material,trim){
  const part=molds(batch,material),sport=trim==='sport',classic=trim==='heritage';
  const accent=sport?0x96271a:classic?0x68412a:0x767c84;
  part(new THREE.TorusGeometry(.16,.018,10,48),0x191a1d,0,0,0,1,1,1);
  part(new THREE.TorusGeometry(.145,.0022,4,48),sport?0xba4840:0x535357,0,0,-.01,1,1,1);
  if(sport)part(new THREE.TorusGeometry(.16,.0186,10,4,.067),0xc34127,0,0,0,1,1,1,0,Math.PI/2-.033);
  for(const sign of [-1,1]){
    part(cap,leather,.139*sign,.033,0,.019,.04,.016,0,.25*sign);
    part(box,graphite,.099*sign,-.006,.013,.114,.053,.03,0,.1*sign);
    part(box,satin,.101*sign,-.024,-.005,.096,.007,.009,0,.115*sign);
    if(classic)part(box,accent,.1*sign,-.002,-.006,.078,.024,.007,0,.1*sign);
    else{
      part(box,ink,.098*sign,-.002,-.006,.055,.03,.009,0,.1*sign);
      part(round,0x45464a,.105*sign,0,-.013,.012,.012,.006);
      part(round,ink,.105*sign,0,-.017,.007,.007,.003);
      for(const k of [-1,1])part(box,satin,.083*sign,.007*k,-.012,.009,.002,.002);
    }
    part(box,graphite,.037*sign,-.094,.012,.018,.124,.026,0,-.22*sign);
    part(box,accent,.034*sign,-.099,-.003,.009,.114,.006,0,-.22*sign);
  }
  part(fascia(.137,.109,.039,.039),leather,0,-.012,-.026,1,1,1);
  part(round,satin,0,-.006,-.031,.022,.022,.006);
  part(round,ink,0,-.006,-.035,.019,.019,.004);
  for(const i of [-1,0,1])part(box,chrome,.007*i,-.006,-.038,.004,.021-.006*Math.abs(i),.002,0,-.36);
}

// Sweep the padded brow over the instruments. A rolled front lip
// returns underneath the shade, with the sides buried in the crash rail.
function visor(sections) {
  const vertices=[],indices=[],columns=24;
  for(let j=0;j<sections.length;j++){
    const [z,rise,width=0]=sections[j];
    for(let i=0;i<=columns;i++){
      const angle=(i/columns-.5)*Math.PI;
      const t=Math.sin(angle), arch=Math.pow(Math.max(0,1-t**4),.39);
      const x=cluster.x+(.208+width)*t;
      const y=.903+(.099+rise)*arch;
      vertices.push(x,y,z+t*t*.026);
      if(j && i){
        const d=vertices.length/3-1,c=d-1,b=d-columns-1,a=b-1;
        indices.push(a,c,b,b,c,d);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
const brow=visor([
  [.49,-.018,-.009],[.415,-.018,-.009],[.407,-.015,-.007],
  [.403,-.009,-.005],[.404,-.004,-.003],[.41,0],
  [.484,.005,.004],[.55,.002,.009],[.604,-.013,.014],[.675,-.064,.018]
]);
const piping=visor([[.417,.0003],[.418,.0014,.0007],[.42,.0014,.0007],[.421,.0003]]);

export function buildDashboard(batch,material,trim){
  const part=molds(batch,material),classic=trim==='heritage',sport=trim==='sport';
  const strip=classic?0x754b31:trim==='electric'?0xaf8b65:sport?0x4e5155:0x646a72;
  const stitch=sport?0xad3826:0x6b6968;
  const pad=(x,y,z,w,h,d,color)=>part(cap,color,x,y,z,w,h,d);
  const layer=(face,color,extra,offset,depth,radius)=>{
    const {x,y,z,w,h,tilt}=face;
    part(fascia(w+extra,h+extra,radius,depth),color,x,y-offset*Math.sin(tilt),z+offset*Math.cos(tilt),1,1,1,tilt);
  };
  // Padded crash rail, glove box, fascia and satin reveal.
  part(box,leather,0,.812,.616,1.52,.275,.147);
  part(fascia(1.46,.188,.06,.145),graphite,0,.842,.474,1,1,1,.16);
  for(const [x,w] of [[-.272,.902],[.656,.134]]){
    part(box,strip,x,.853,.468,w,.041,.056,.16);
    part(box,satin,x,.829,.444,w,.005,.032,.16);
  }
  part(box,ink,-.404,.73,.455,.477,.139,.064,.12);
  part(fascia(.465,.131,.016,.052),leather,-.404,.729,.423,1,1,1,.12);
  part(box,ink,-.409,.777,.421,.103,.024,.017);
  part(box,satin,-.409,.779,.412,.092,.009,.01);
  pad(0,.922,.584,.758,.047,.137,0x25262a);
  part(box,stitch,-.375,.937,.475,.427,.002,.011);
  // Steering column, switches and two indicator stalks.
  part(round,0x181a1d,.39,.778,.411,.032,.032,.26,.58);
  for(const s of [-1,1]){
    part(round,ink,.39+s*.098,.814,.372,.009,.009,.168,0,0,Math.PI/2);
    part(round,leather,.39+s*.172,.814,.372,.014,.014,.068,0,0,Math.PI/2);
    for(const j of [1,2])part(round,0x8d9195,.39+s*(.168+.012*j),.814,.372,.0146,.0146,.002,0,0,Math.PI/2);
  }
  // Recesses sit behind the glass so even an unlit parked dash has depth.
  layer(cluster,0x1c1e21,.049,-.002,.117,.048);
  layer(cluster,classic?satin:0x555b61,.014,-.005,.016,.015);
  layer(cluster,ink,.007,-.006,.009,.012);
  part(brow,leather,0,0,0,1,1,1);
  part(piping,stitch,0,0,0,1,1,1);
  layer(consoleFace,0x222428,.033,-.002,.112,.017);
  layer(consoleFace,classic?strip:satin,.022,-.004,.026,.013);
  layer(consoleFace,0x101217,.015,-.006,.017,.01);
  // Vent slots are open between individual blades.
  for(const [x,y,w] of [[.67,.875,.109],[-.67,.875,.109],[-.341,.882,.30],[0,.793,.25]]){
    part(fascia(w+.011,.068,.016,.042),classic?satin:0x575b60,x,y,.416,1,1,1);
    part(fascia(w,.057,.012,.01),ink,x,y,.41,1,1,1);
    for(let i=-2;i<=2;i++)part(box,0x393c41,x,y+i*.011,.404,w-.004-i*i*.002,.003,.015,.26);
    part(box,ink,x,y,.391,.029,.008,.017);
    part(box,satin,x,y,.385,.025,.004,.007);
  }
  // Climate controls, console, selector, storage and seats.
  part(fascia(.288,.29,.022,.153),leather,0,.67,.366,1,1,1,.325);
  for(const s of [-1,1]){
    part(round,satin,.098*s,.712,.368,.031,.031,.029,.35);
    part(round,ink,.098*s,.715,.358,.027,.027,.027,.35);
    part(box,0xc6dbe4,.098*s,.736,.351,.003,.009,.004,.35);
    part(box,0x606065,.038*s,.71,.373,.059,.017,.018,.35);
    pad(s*.17,.523,-.017,.052,.096,.236,graphite);
    pad(s*.607,.523,-.017,.052,.096,.236,graphite);
    pad(s*.171,.724,-.131,.049,.221,.079,leather);
    pad(s*.61,.724,-.131,.049,.221,.079,leather);
  }
  part(box,0x922426,0,.744,.381,.031,.018,.012,.35);
  part(box,leather,0,.444,.056,.272,.237,.574);
  part(box,strip,0,.571,.135,.238,.017,.37);
  part(box,ink,.039,.581,.19,.091,.019,.154);
  part(box,satin,.039,.59,.19,.022,.005,.124);
  part(round,graphite,.039,.637,.191,.019,.019,.099,1.49);
  pad(.039,.691,.185,.033,.028,.045,leather);
  for(const z of [.092,.2]){
    part(round,satin,-.062,.584,z,.046,.046,.01,Math.PI/2);
    part(round,ink,-.062,.59,z,.041,.041,.005,Math.PI/2);
  }
  pad(0,.562,-.127,.124,.065,.164,leather);
}

// The last stretch of the dashboard reaches the measured bottom of the
// windshield. An affine shear keeps one shared mesh for every body style.
export function buildCowl(batch,material){
  const part=molds(batch,material);
  part(box,0x24262a,0,-.086,.5,1.436,.172,1);
  for(const s of [-1,1]){
    part(box,0x13151a,s*.314,.002,.732,.414,.007,.159);
    for(let f=0;f<5;f++)part(box,0x36383c,s*.314,.005,.668+f*.03,.414,.004,.014);
    part(box,0x13151a,s*.636,.002,.371,.065,.006,.27);
    for(let f=0;f<4;f++)part(box,0x393a40,s*.636,.004,.274+f*.063,.063,.006,.027);
  }
}

export function fitCowl(cover,detail){
  const {sy,sz,z,y}=detail.driver.userData.cabin;
  const glass=detail.pieces.windshield?.geometry;
  const index=glass?.index?.array,points=glass?.attributes.position;
  let bottom=Infinity,front=-Infinity;
  // Every panel uses the body's full position buffer with its own
  // subset of indices, so the overall bounding box cannot be used.
  if(index)for(const i of index){
    bottom=Math.min(bottom,points.getY(i));
    front=Math.max(front,points.getZ(i));
  }
  const rise=Number.isFinite(bottom)?(bottom-y)/sy+.56-.986:0;
  // Stop before the swept-back corners, where a flat cross section
  // would poke through the side of the hood.
  const depth=Math.max(.025,(front-z)/sz-.625);
  cover.matrixAutoUpdate=false;
  cover.matrix.set(1,0,0,0, 0,1,rise,.952, 0,0,depth,.534, 0,0,0,1);
  cover.matrixWorldNeedsUpdate=true;
  cover.name='Windshield demister';
}

// With the roof stowed the upholstery is part of the silhouette. The seat
// backs follow the driver's recline. Keep both rows in the same batch as
// the floor and dash, including at street distance.
export function buildOpenSeats(batch,material,style,distant){
  const part=molds(batch,material),pair=style==='roadster';
  const hides=style==='canvas'?0xa16e48:pair?0x973f33:0x713b2b;
  const piping=style==='canvas'?0xcfaa76:0xb5714f;
  const back=fascia(.506,.527,.105,.105),head=fascia(.268,.189,.064,.114);
  const cushion=fascia(.507,.485,.078,.122),panel=fascia(.341,.399,.052,.052);
  const pad=new THREE.SphereGeometry(1,10,6);
  const hoop=pair && new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
    [[-.177,.82],[-.168,1.11],[-.104,1.21],[0,1.238],[.104,1.21],[.168,1.11],[.177,.82]]
      .map(([x,y])=>new THREE.Vector3(x,y,-.335))),16,.023,7,false);
  if(!pair){
    part(box,leather,0,.428,-.74,1.49,.204,.536);
    part(box,graphite,0,.692,-.98,1.45,.456,.155,-.11);
    part(box,ink,0,.848,-.974,.135,.205,.164);
    part(box,leather,0,.495,-.695,.178,.205,.487);
  }
  for(const side of [-1,1]){
    const x=side*.39;
    part(cushion,hides,x,.422,.039,1,1,1,-1.55);
    part(back,leather,x,.765,-.25,1,1,1,-.173);
    part(panel,hides,x,.753,-.158,1,1,1,-.173);
    for(const j of [-1,1]){
      part(pad,hides,x+j*.212,.724,-.113,.05,.242,.083,-.14);
      part(pad,leather,x+j*.217,.536,.014,.046,.059,.237);
      part(box,satin,x+.075*j,1.015,-.231,.013,.134,.013);
      if(!distant){
        part(box,piping,x+.154*j,.758,-.101,.004,.344,.004,-.173);
        part(box,piping,x+.161*j,.546,.069,.004,.003,.328);
      }
    }
    if(!distant){
      part(box,ink,x-side*.273,.531,-.074,.035,.071,.042,-.16);
      part(box,0xc54137,x-side*.273,.567,-.08,.031,.008,.031,-.16);
      for(let i=-1;i<=1;i++){
        part(box,0x47271f,x,.706+i*.067,-.093-i*.0115,.294,.005,.006,-.173);
        part(box,0x482a27,x,.544+i*.001,.082+i*.078,.297,.004,.005);
      }
    }
    part(head,hides,x,1.119,-.284,1,1,1,-.064);
    if(pair){
      part(hoop,satin,x,0,0,1,1,1);
      part(box,graphite,x,.84,-.336,.411,.241,.078);
    }else{
      part(cushion,hides,x,.41,-.683,1.12,.86,1,-Math.PI/2);
      part(panel,hides,x,.702,-.922,1.39,1,1,-.13);
      part(head,hides,x,.962,-1,.95,.83,.9,-.076);
    }
  }
}
