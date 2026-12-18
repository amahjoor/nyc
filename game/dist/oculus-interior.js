import * as THREE from './vendor/three.module.min.js';
import {builder} from './metalwork.js';
import {DOOR,GALLERY,WALL,RAIL,TURN,HALF,UPPER,VESTIBULE,flightPlan,HALL_GATES} from './oculus-plan.js';
import {vaultWidth,vaultThreshold} from './oculus-vault.js';
import {stationSigns} from './station-signs.js';
import {hallContacts} from './subway-contacts.js';
import {marble,stonePlanes} from './oculus-floor.js';
import {buildArcades} from './oculus-arcade.js';
import {SUBWAY_LAYER} from './subway-light.js';

const white=0xe6e8e5,ivory=0xfaf6ee,stone=0xcacac7,chrome=0x939a9b,iron=0x303638;
const amber=0xffdda7;
function structure(){
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.58,metalness:.061,side:THREE.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 hallPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhallPos=position;');
    shader.fragmentShader='varying vec3 hallPos;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float edge=smoothstep(10.,19.,abs(hallPos.z));
      float glow=exp(-abs(hallPos.y-4.63)*2.)*(1.-smoothstep(14.8,16.7,abs(hallPos.z)));
      float high=exp(-abs(hallPos.y-10.24)*1.33);
      float ao=1.-.49*exp(-abs(hallPos.y)*2.);
      vec3 hue=mix(vec3(.32,.34,.37),vec3(.88,.684,.481),edge);
      hue+=vec3(.47,.326,.178)*(glow+high);
      float shadow=smoothstep(.01,.5,abs(hallPos.y-5.27));
      hue*=.63+.37*shadow;
      hue+=vec3(.125,.175,.29)*(1.-edge)*(1.-uNycNight);
      totalEmissiveRadiance+=diffuseColor.rgb*hue*(.83-.28*uNycNight)*ao;
    `);
  };
  return mat;
}
function glassFinish(){
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,metalness:.35,roughness:.109,transparent:true,
    opacity:.19,depthWrite:false});
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float fresnel=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);
      totalEmissiveRadiance+=vec3(.12,.22,.3)*(.55+1.4*fresnel);
      diffuseColor.a+=fresnel*.34;
    `);
  };
  return mat;
}

function railing(m,glass,x,z,u,v,y){
  const dx=u-x,dz=v-z,len=Math.hypot(dx,dz);
  if(len<.01)return;
  glass.box((x+u)/2,y+.57,(z+v)/2,Math.abs(dx)||.027,1.081,Math.abs(dz)||.027,0x84bbc0);
  m.rod([x,y+1.134,z],[u,y+1.134,v],.046,chrome);
  m.rod([x,y+.093,z],[u,y+.093,v],.046,stone);
  const n=Math.ceil(len/2.46);
  for(let i=0;i<=n;i++)m.box(x+dx*i/n,y+.568,z+dz*i/n,.039,1.14,.039,chrome);
}

function flights(m,glass,lights,plan,end,upper){
  const {start,base,count,run,rise}=flightPlan(plan,end,upper);
  const a=start*end,b=(start+run*count)*end,h=base+rise*count;
  const tilt=end*Math.atan2(rise,run),l=Math.hypot(h-base,b-a);
  m.box((a+b)/2,(base+h)/2-.2,0,l,.39,HALF*2+.18,ivory,0,0,tilt);
  for(let i=0;i<count;i++){
    const x=end*(start+run*(i+.5)),y=base+rise*(i+1);
    m.box(x,y-.151,0,run+.003,.302,HALF*2,i%2?0xdcdad6:0xd6d6d5);
    m.box(x-end*(run*.5-.032),y+.002,0,.041,.009,HALF*2-.18,chrome);
    if(i===0 || i===count-1)m.box(x-end*(run*.5-.059),y+.006,0,.016,.012,HALF*2-.18,iron);
    if(i%3===0)for(const side of [-1,1])lights.box(x,y+.069,side*(HALF-.064),.139,.036,.034,amber);
  }
  for(const side of [-1,1]){
    const z=side*HALF;
    m.box((a+b)/2,(base+h)/2-.046,z,l+.04,.67,.16,white,0,0,tilt);
    glass.box((a+b)/2,(base+h)/2+.684,z,l+.21,.967,.032,0x87bcca,0,0,tilt);
    for(const y of [.26,1.19])m.rod([a,base+y,z],[b,h+y,z],.043,chrome);
    for(let i=0;i<=count;i+=4)m.box(a+end*i*run,base+i*rise+.651,z,.042,1.085,.047,chrome);
  }
}

function directory(sheet,head,tail,way='↑'){
  const place=sheet.label(646,126,(ctx,w,h)=>{
    ctx.fillStyle='#12202c';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#fdfeff';ctx.font='bold 74px sans-serif';ctx.fillText(way,19,86);
    ctx.font='bold 43px sans-serif';ctx.fillText(head,108,53,510);
    ctx.font='33px sans-serif';ctx.fillStyle='#98d3e6';ctx.fillText(tail,108,100,506);
  });
  return place;
}

function ends(m,lights,glass,sheet,hall,side,gates){
  const door=side*DOOR,grade=side>0?hall.east:hall.west;
  // Long-distance signs sit over the openings. Inside each throat the
  // tiled walls meet the corresponding foot passage at the same datum.
  let last=-WALL;
  for (const gate of gates.filter(g=>g.side===side).sort((a,b)=>a.z-b.z)){
    const {z}=gate;
    m.box(door,2.37,(last+z-1.26)*.5,.27,4.74,z-1.26-last,white);
    last=z+1.26;
    for(const k of [-1,1])m.box(door-side*.52,1.46,z+1.24*k,1.27,2.92,.162,chrome);
    m.box(door-side*.18,3.83,z,.7,1.75,2.56,white);
    m.box(door+side*2.41,1.53,z,.28,3.46,2.89,iron);
    for(const k of [-1,1])m.box(door+side*1.19,1.516,z+1.25*k,2.63,3.04,.193,stone);
    m.box(door+side*1.16,-.055,z,2.95,.11,2.8,chrome);
    m.box(door+side*1.16,2.96,z,2.99,.19,2.8,iron);
    lights.box(door,2.73,z,1.78,.095,.13,amber);
    const place=directory(sheet,gate.title,gate.lines);
    place(door-side*.575,3.45,z,4.21,.815,-side*Math.PI/2);
  }
  m.box(door,2.37,(last+WALL)/2,.27,4.74,WALL-last,white);
  // The mezzanine wraps the void. The space behind the top stair is
  // outside the public gallery and finished with a luminous end panel.
  for(const k of [-1,1]){
    const wide=WALL-HALF-.05;
    m.box(side*(UPPER+.14),8.16,k*(HALF+wide*.5+.05),.24,5.92,wide,white);
    for(let i=0;i<8;i++){
      const z=k*(4.12+i*1.98);
      m.box(side*(UPPER-.05),7.48,z,.42,4.36,.152,stone);
      lights.box(side*(UPPER-.206),7.56,z+.21,.041,4.43,.04,amber);
    }
    const w=HALF+.18;
    m.box(side*(VESTIBULE+DOOR)*.5,grade-.17,k*HALF*.5,DOOR-VESTIBULE+.32,.341,w,ivory);
    m.box(side*(VESTIBULE+UPPER)*.5,(grade+GALLERY)*.5,k*(HALF+.36),
      VESTIBULE-UPPER+.35,grade-GALLERY,.36,white);
    railing(m,glass,side*TURN,k*HALF,side*TURN,k*RAIL,GALLERY);
    const directions=side<0?['Greenwich St','9/11 Memorial']:['Church St','Fulton Street'];
    const place=directory(sheet,...directions,k*side<0?'→':'←');
    place(side*(UPPER-.34),8.37,side*k*8,4.14,.81,-side*Math.PI/2);
  }
  // Frosted transoms at the indoor face of the street vestibule.
  for(let i=-2;i<=2;i++){
    const z=i*1.28;
    glass.box(door,grade+1.53,z,.04,3.06,1.212,0xb6dce1);
    m.box(door,grade+1.53,z+.637,.1,3.06,.068,chrome);
    m.box(door,grade+.97,z,.1,.072,1.244,chrome);
  }
  m.box(door+side*.43,grade+1.52,0,.036,3.13,6.59,0x758c98);
  const sign=directory(sheet,side<0?'Greenwich Street':'Church Street','Street exit');
  sign(door-side*.23,grade+2.428,0,3.44,.67,-side*Math.PI/2);
}

export function createConcourse(hall,gates=HALL_GATES){
  const root=new THREE.Group(),m=builder(),glass=builder(),lights=builder(),floor=builder();
  const sheet=stationSigns(2048,1536);
  root.name='Oculus • concourse, galleries and street stairs';
  root.position.set(hall.x,hall.y,hall.z);root.rotation.y=hall.angle;
  stonePlanes(floor);
  buildArcades(m,lights,glass,sheet);
  for(const side of [-1,1]){
    flights(m,glass,lights,hall,side,true);
    flights(m,glass,lights,hall,side,false);
    ends(m,lights,glass,sheet,hall,side,gates);
    const x=side*(TURN+.075);
    m.box(x,GALLERY-.356,0,.28,.798,2*RAIL,white);
    m.box(x,GALLERY-.64,0,.41,.144,2*RAIL,ivory);
    for(const k of [-1,1]){
      m.box(side*44,4.59,k*11.08,19.48,.142,13.86,white);
      for(let i=0;i<6;i++)lights.box(side*(34.32+i*3.37),4.46,k*11,.097,.032,14.73,amber);
      m.box(x,2.24,k*HALF,.55,4.48,.23,white);
    }
    // Branching white piers around the skylit central void.
    const z=side*RAIL;
    railing(m,glass,-TURN,z,TURN,z,GALLERY);
    m.box(0,GALLERY-.32,z,2*TURN,.7,.181,white);
    m.box(0,GALLERY-.65,z,2*TURN,.117,.286,ivory);
    lights.box(0,GALLERY-.725,z,2*TURN,.055,.129,amber);
    m.box(0,10.26,side*18.8,76,.32,8.6,white);
    for(let i=-11;i<=11;i++){
      const x=i*2.902,b=side*15.19,head=side*vaultWidth(x),h=vaultThreshold(hall,x)+2.03;
      const anchor=[x,GALLERY+.05,b];
      m.rod(anchor,[x,h,head],.195,white,0,.474,9,true);
      m.rod([x,GALLERY+.36,b],[x,9.715,side*17.52],.162,white,0,.333,9);
      if(i%2===0 && !(side<0 && i===6)){
        m.rod([x,.012,side*16.86],[x,4.43,side*16.86],.213,ivory,0,.357,10,true);
        for(const u of [-1,1])m.rod([x,2.78,side*16.86],[x+u*1.353,4.76,side*16.83],.15,white,0,.266,8);
      }
      lights.box(x,4.557,side*17.41,1.781,.048,.091,amber);
      lights.box(x,10.02,side*18.09,1.977,.036,.085,amber);
    }
  }
  // Separate the stone from the satin finish so its highlights can
  // move with the observer without a second render of the hall.
  const steps=new THREE.Mesh(m.geometry(),structure());
  const paving=new THREE.Mesh(floor.geometry(),marble());
  const balustrades=new THREE.Mesh(glass.geometry(),glassFinish());
  const tubes=new THREE.Mesh(lights.geometry(),new THREE.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  steps.name='Flights, shop fittings and branching columns';paving.name='Polished stone';
  steps.receiveShadow=paving.receiveShadow=true;
  root.add(steps,paving,balustrades,tubes,sheet.build());
  root.userData.contacts=hallContacts(root);
  root.traverse(o=>o.layers.set(SUBWAY_LAYER));
  return root;
}
