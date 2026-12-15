import * as THREE from './vendor/three.module.min.js';
import { patioBreeze, plantCafeBox } from './patio-garden.js';
import { builder } from './metalwork.js';
import { bindCitySurface } from './city-materials.js';

// Metres in a local frame. Chairs face +Z. The same dimensions drive
// seating, walking clearances and the silhouettes in the street.
const metal=1,wood=2,cane=3,marble=4,glass=6,linen=7;
const iron=0x222523,brass=0xae8548,bent=0xb47a40,oak=0x754328;
const {sin,cos,PI}=Math;

export function cafeChair(h){
  const m=builder(),{rod,wire,turn,loft}=m;
  // Splayed rattan legs, ferrules and a circular stretcher.
  for(const s of [-1,1])for(const t of [-1,1]){
    const leg=y=>[s*(.162-.033*y/h),y,t*(.163-.039*y/h)];
    rod(leg(.014),leg(h-.019),.013,bent,wood,.017,7);
    rod(leg(.001),leg(.036),.015,iron,metal,.015,7,true);
    rod(leg(.035),leg(.061),.014,brass,metal,.015,7);
    rod(leg(h-.092),leg(h-.049),.018,oak,wood,.018,7);
  }
  m.add(new THREE.TorusGeometry(.209,.009,5,16).rotateX(PI*.5).translate(0,.194,0),oak,wood);
  turn([[.0002,h-.042],[.177,h-.042],[.198,h-.029],[.199,h-.013],[.188,h-.006]],bent,wood,20);
  turn([[.188,h-.012],[.181,h-.002],[.128,h],[.0002,h]],0xf5deb4,cane,22);
  // One continuous steam-bent hoop around a curved woven backrest.
  const back=(t,y)=>[.176*t,y,-.194+.064*t*t-.095*(y-h)];
  const rail=[[-.131,h-.041,-.124],back(-1,h+.094),back(-1,h+.306)];
  for(let i=0;i<=8;i++){
    const t=-cos(i*PI/8);
    rail.push(back(t,h+.327+.102*sin(i*PI/8)));
  }
  rail.push(back(1,h+.306),back(1,h+.094),[.131,h-.041,-.124]);
  wire(rail,.016,bent,wood,21);
  const panel=[],top=[],bottom=[];
  for(let i=-6;i<=6;i++){
    const t=i/6,y=h+.321+.098*Math.sqrt(1-t*t);
    const a=back(t,h+.138-.015*t*t),b=back(t,y);
    panel.push([a,b]);top.push(b);bottom.push(a);
  }
  loft(panel,0xe3d4af,cane);
  wire(bottom,.012,bent,wood,10);
  wire(top,.009,oak,wood,14);
  for(const s of [-1,1]){
    rod(back(s,h+.115),back(s,h+.164),.019,oak,wood,.019,7);
    for(const y of [.116,.154,.295])rod(back(s,h+y),back(s,h+y+.008),.0195,brass,metal,.0195,7);
  }
  return m.geometry();
}

export const marbleHeight=.763;
// Offset the cups diagonally so the space above the near rim stays
// clear for a phone, even on the smaller side of a two-top.
export const cupPlace={along:.022,across:.081};

// A takeaway stays on the left, a served drink goes on the right.
// Keep the mark anchored to the top as the table moves or streams in.
export function patioCup(seat,left=false){
  const {table}=seat;
  const heading=(seat.originalHeading??seat.heading)+(table.heading??0)-(table.originalHeading??0);
  const {along,across}=cupPlace,side=left?across:-across;
  return {x:table.x-along*sin(heading)+side*cos(heading),y:table.y+marbleHeight,
    z:table.z-along*cos(heading)-side*sin(heading),heading,patio:true,contact:0};
}
// Leave space between the dispenser and the wrist reaching over a cup.
export const sugarPlace=[-.036,-.25],votivePlace=[-.128,-.226];
export function cafeTable(){
  const m=builder(),{turn,rod,box}=m;
  // Cast pedestal and low feet between the knees of opposite diners.
  for(let j=0;j<4;j++){
    const phi=PI*(.5*j+.25),p=(r,y)=>[r*sin(phi),y,r*cos(phi)];
    rod(p(.02,.124),p(.228,.018),.029,iron,metal,.015,6);
    rod(p(.226,.001),p(.226,.031),.026,iron,metal,.019,7,true);
    rod(p(.112,.066),p(.02,.179),.011,iron,metal,.016,5);
  }
  turn([[.035,.034],[.084,.067],[.097,.102],[.063,.147],[.043,.155],[.035,.189],
    [.028,.639],[.046,.67],[.055,.69],[.138,.706],[.166,.724]],iron,metal,12);
  for(const y of [.151,.664])turn([[.046,y],[.048,y+.005],[.044,y+.011]],brass,metal,12);
  turn([[.002,.716],[.303,.716],[.326,.729],[.327,.755],[.321,.76],[.301,.76]],brass,metal,28);
  turn([[.318,.757],[.314,marbleHeight],[.0001,marbleHeight]],0xf4e7ce,marble,30);
  // Settings leave the centre clear for cups carried in the actor's palm.
  for(const side of [-1,1]){
    const x=side*.128;
    box(x,.767,side*.133,.142,.007,.079,0xede8d7,linen,0,.008);
    box(x,.773,side*.138,.122,.007,.061,0xe3e1ce,linen);
    rod([x-.069,.78,side*.139],[x+.035,.78,side*.139],.004,0xc5bbb0,metal,.006,7);
    m.add(new THREE.SphereGeometry(.014,8,4).scale(1.4,.21,.68).translate(x+.051,.78,side*.139),0xc1b7ac,metal);
  }
  const [x,z]=sugarPlace;
  // A pressed-glass sugar dispenser with ribbed cap and pouring spout.
  turn([[.038,.764],[.042,.781],[.04,.856],[.028,.865]],0xb8bcb6,glass,12,[x,0,z]);
  for(let i=0;i<10;i++){
    const a=2*PI*i/10,px=x+sin(a)*.04,pz=z+cos(a)*.04;
    rod([px,.775,pz],[px,.847,pz],.003,0xcdc6af,glass,.002,4);
  }
  turn([[.034,.857],[.037,.87],[.024,.89],[.001,.89]],0xaba9a1,metal,12,[x,0,z]);
  rod([x,.889,z],[x+.009,.921,z],.006,0xbdb8ae,metal,.006,7);
  turn([[.004,.764],[.039,.764],[.043,.809],[.039,.825],[.036,.821],[.036,.8],[0,.8]],
    0x62887a,glass,14,[votivePlace[0],0,votivePlace[1]]);
  return m.geometry();
}

export function cafeBox(){
  const m=builder(),{box,rod}=m;
  box(0,.271,0,1.485,.47,.354,0x40322d,wood);
  box(0,.523,0,1.45,.039,.334,0x664a30,8);
  for(const side of [-1,1]){
    for(const level of [.111,.198,.285,.372,.459]){
      box(0,level,side*.18,1.486,.078,.019,oak,wood);
      box(side*.745,level,0,.019,.078,.366,oak,wood);
    }
    for(const edge of [-1,1]){
      box(side*.729,.271,.169*edge,.036,.541,.046,iron,metal);
      for(const y of [.101,.46])rod([side*.729,y,.189*edge],[side*.729,y,.197*edge],.004,brass,metal,.006,5,true);
    }
    for(const y of [.071,.521]){
      box(0,y,side*.177,1.52,.033,.035,iron,metal);
      box(side*.743,y,0,.033,.033,.387,iron,metal);
    }
  }
  plantCafeBox(m);
  return m.geometry();
}

// Chairs use the instance accent for their weave. On a table the same
// channels give the two cup radii. A negative value mirrors the spot
// for a left-handed carry without using another instance attribute.
export function cafeSurface(){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.74,side:THREE.DoubleSide});
  m.name='Sidewalk café furniture';
  m.onBeforeCompile=(shader,renderer)=>{
    bindCitySurface(shader,renderer,'oak');
    patioBreeze(shader);
    shader.vertexShader=`
      attribute vec3 accent;
      varying vec3 vAccent;
      varying vec4 vCafe;
      `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vCafe=vec4(position,finish); vAccent=accent;
        if(finish==5. || finish==9.)vCafe.xz=uv;`);
    shader.fragmentShader=`
      varying vec4 vCafe; varying vec3 vAccent;
      uniform sampler2D uCitySurface;
      uniform bool uCitySurfaceReady;
      float tableContact(vec2 delta,float radius){
        float d=length(delta)-radius;
        return smoothstep(0.,.027,radius)*(.55*(1.-smoothstep(-.013,.011,d))+
          .31*(1.-smoothstep(-.02,.056,d)));
      }
      `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 q=vCafe.xyz;
      float id=vCafe.w;
      float cafeGloss=0.;
      if(id>1.5 && id<2.5){
        float scan=uCitySurfaceReady?texture2D(uCitySurface,vec2(q.x+q.z,q.y)*vec2(.93,2.2)).r:.5;
        diffuseColor.rgb*=clamp(3.92*scan-.89,.35,1.63);
        cafeGloss=.26;
      }
      if(id>2.5 && id<3.5){
        vec2 cloth=(q.y>.515?q.xy:q.xz)*116.;
        float resolve=1.-smoothstep(.38,1.07,max(fwidth(cloth.x),fwidth(cloth.y)));
        vec2 cell=floor(cloth);
        float band=mod(cell.x+cell.y,2.);
        float reed=cos(6.283*mix(cloth.x,cloth.y,band));
        vec2 plaid=abs(fract((cell+.5)/10.)-.5);
        float check=step(.47,plaid.x+plaid.y);
        float yarn=mix(.53,check*.8+.2*band,resolve);
        diffuseColor.rgb=mix(diffuseColor.rgb,vAccent,yarn)*(1.-.31*reed*resolve);
        cafeGloss=.22;
      }
      if(id>3.5 && id<4.5){
        float v=q.x*48.+sin(q.z*28.+cos(51.*q.x))*.43+2.5*sin(8.*q.z+q.x*13.);
        diffuseColor.rgb*=.92+.083*sin(v*.71)-.14*smoothstep(.87,1.,cos(v));
        vec2 side=-${cupPlace.across}*sign(vAccent.rg);
        float contact=max(tableContact(q.xz+vec2(${cupPlace.along},side.x),abs(vAccent.r)),
                          tableContact(q.xz-vec2(${cupPlace.along},side.y),abs(vAccent.g)));
        contact=max(contact,tableContact(q.xz-vec2(${sugarPlace.join(',')}),.04));
        contact=max(contact,tableContact(q.xz-vec2(${votivePlace.join(',')}),.039));
        vec2 linen=abs(q.xz*(q.x<0.?-1.:1.)-vec2(.128,.133)) - vec2(.067,.035);
        contact=max(contact,.52*(1.-smoothstep(0.,.022,length(max(linen,vec2(0.))))));
        diffuseColor.rgb*=1.-contact*smoothstep(.752,.762,q.y);
        cafeGloss=.49;
      }
      if(id>4.5 && id<5.5){
        float side=abs(2.*q.x-1.);
        float pitch=q.z*11.-side*(.96-.37*q.z);
        float detail=1.-smoothstep(.3,1.1,fwidth(pitch));
        float vein=.36*(1.-smoothstep(.009,.05,side))+.079*smoothstep(.85,1.,cos(6.283*pitch));
        float rib=.94+vein*detail+.13*smoothstep(.76,1.,side);
        diffuseColor.rgb*=rib*(.29+1.06*smoothstep(.535,.812,q.y))*(.73+.51*q.z);
        cafeGloss=.18;
      }
      if(id>8.5 && id<9.5){
        float rim=smoothstep(.09,1.,q.z);
        vec3 color=mix(vAccent,vec3(.98,.76,.57),step(diffuseColor.g,.9)*.82);
        diffuseColor.rgb=color*(.38+.81*rim)+vec3(.08,.011,.004)*rim;
        cafeGloss=.09;
      }
      if(id>5.5 && id<6.5)cafeGloss=.51;
      if(id>7.5 && id<8.5){
        float dirt=uCitySurfaceReady?texture2D(uCitySurface,q.xz*1.71).r:.5;
        diffuseColor.rgb*=clamp(3.7*dirt-.91,.18,1.51)*(.53+.42*abs(q.z)*5.);
      }
      if(id<4.5)diffuseColor.rgb*=.47+.53*smoothstep(0.,.38,q.y);
      `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor-=cafeGloss;`).replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
        if(id>.5 && id<1.5){metalnessFactor=.61;roughnessFactor=.39;}`);
  };
  return m;
}
