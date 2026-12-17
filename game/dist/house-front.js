import * as THREE from './vendor/three.module.min.js';
import {roomModel} from './room-model.js';
import {homeGlazing} from './home-light.js';
import {bindCitySurface} from './city-materials.js';

const local={x:0,z:0,tx:1,tz:0,nx:0,nz:-1};
const brass=0xb29760,iron=0x32393b,glass=0x405059,stone=0xb6a696;
const ends=[-1,1];
const sidings=[0xbec6bb,0xc7cbd2,0x99adaf,0xd7c4ac,0xcbb9a1,0x728a88];
const brick=[0x955445,0x8c5145,0x9e6a54,0x784a3d,0x9c6951,0x905a42];
const doors=[0x314c4a,0x333e47,0x65352f,0x343838,0x624632,0x683c35];

export function housePalette(home){
  const {variant,design}=home;
  const clapboard=['victorian','frame','bungalow','detached'].includes(design);
  const carved=design==='brownstone'||design==='townhouse';
  const pitched=clapboard||design==='semidetached' && home.year<1980;
  const wall=carved?0x895e4c:(clapboard?sidings:brick)[(variant>>>4)%6];
  const trim=carved?0xb19078:clapboard?0xe5e0cd:0xd3c6af;
  const color=doors[(variant>>>11)%doors.length];
  return {clapboard,carved,pitched,wall,trim,color};
}

// The front is built in the same local axes as the rooms behind it.
// Glazing, transom and street entrance share the first floor's bay grid.
export function houseGeometry(building,plan,threshold=.18){
  const m=roomModel(local,0),blinds=roomModel(local,0),shutterEnds=[0];
  const home=plan.property,{width,rise,stories,variant}=home;
  const {clapboard,carved,pitched,wall,trim,color}=housePalette(home);
  const {sill,head,bay,panes}=homeGlazing(plan);
  const span=building.wall,half=span*.5,height=rise*stories;
  const lite=0xffd398,shutter=clapboard?color:iron;
  const band=(x,z,w,d,y,h,c,tile=0)=>m.box(x,-z,w,d,h,y,c,tile);
  const face=(x,w,y,h)=>band(x,.205,w,.205,y,h,wall,clapboard?2:carved?3:1);
  const bar=(a,b,r,c,tile=0)=>m.rod([a[0],-a[1],a[2]],[b[0],-b[1],b[2]],r,c,tile,r,8);
  const light=(x,y,z)=>{
    band(x,z,.116,.13,y-.125,.29,iron);
    band(x,z+.062,.106,.093,y-.083,.18,lite,7);
    for(const cap of [-.104,.095])band(x,z+.062,.149,.128,y+cap,.032,iron);
  };
  let stoop;
  function door(a){
    face(a,bay,2.14,rise-2.14);
    for(const side of ends)face(a+side*(bay+1.14)/4,(bay-1.14)/2,0,2.14);
    band(a,.176,1.12,.115,0,2.14,color);
    for(const side of ends){
      const x=a+side*.245;
      for(const y of [.12,.72]){
        band(x,.23,.425,.047,y,.51,color);
        band(x,.255,.352,.02,y+.038,.423,color);
      }
      band(x,.231,.42,.025,1.34,.663,trim);
      band(x,.245,.375,.028,1.365,.613,glass);
      for(let j=1;j<=2;j++)band(x,.264,.393,.018,1.372+.194*j,.026,trim);
      band(a+side*.586,.289,.108,.17,0,2.2,trim);
      band(a+side*.59,.34,.163,.104,0,.31,stone);
    }
    band(a,.265,.292,.058,1.08,.058,brass);
    bar([a-.447,.285,.918],[a-.447,.285,1.08],.018,brass);
    for(const y of [.918,1.08])bar([a-.447,.235,y],[a-.447,.29,y],.018,brass);
    band(a,.318,1.38,.23,2.15,.187,trim);
    band(a,.387,1.55,.382,2.337,.075,stone);
    const depth=Math.max(.15,threshold);
    const steps=Math.max(1,Math.min(6,Math.round(depth/.163)));
    const step=depth/steps;
    // The sidewalk can slope away from a level house. Share the section
    // with movement so the steps, supports and feet always agree.
    stoop={a,depth,steps,step,run:.272,landing:.795,posts:clapboard && rise>=3.34};
    for(let j=0;j<steps;j++){
      const width=1.56+j*.042,d=stoop.landing-.079+j*stoop.run;
      band(a,.079+d*.5,width,d,-depth-.18,depth+.18-j*step,stone,3);
      band(a,.074+d,width+.034,.109,-j*step-.049,.056,trim);
    }
    if(steps>2){
      for(const sign of ends){
        const x=a+sign*.723;
        for(let j=0;j<steps;j++){
          const z=.715+j*stoop.run;
          bar([x,z,-j*step],[x,z,.89-j*step],.023,iron);
          if(j+1<steps)bar([x,z+.132,-j*step],[x,z+.132,.89-(j+.5)*step],.013,iron);
        }
        bar([x,.424,.895],[x,.709,.895],.036,iron);
        bar([x,.705,.895],[x,.715+(steps-1)*stoop.run,.895-(steps-1)*step],.036,iron);
      }
    }
    band(a,.37,1.05,.445,.012,.022,0x604331);
    light(a+(a>0?-1:1)*.742,1.93,.38);
    // Paired brackets below a standing-seam canopy.
    const awning=clapboard||home.design==='semidetached';
    if(awning){
      for(const side of ends){
        const x=a+side*.686;
        if(stoop.posts){
          band(x,.718,.125,.125,.008,2.502,trim);
          for(const y of [.01,2.294])band(x,.718,.177,.177,y,.183,trim);
          for(const y of [.19,2.244])band(x,.718,.196,.196,y,.062,color);
        }
        bar([x,.30,2.024],[x,.841,2.506],.049,trim);
        band(x,.623,.075,.851,2.463,.078,trim);
      }
      band(a,.695,1.76,1.086,2.537,.11,iron);
      for(let j=-3;j<=3;j++)band(a+j*.24,.69,.023,1.082,2.638,.024,0x626368);
    }
    // The brass knob, mailbox, doorbell and slot are separate fittings.
    const x=a+(a>0?-1:1)*.774;
    band(x,.372,.269,.153,1.08,.31,iron);
    band(x,.399,.32,.211,1.385,.042,color);
    band(x,.457,.168,.018,1.19,.064,brass);
    band(a-.579,.39,.037,.055,1.26,.076,brass);
  }
  function sash(a,level,index){
    const bottom=level*rise,w=bay*.75,h=head-sill,y=bottom+sill;
    face(a,bay,bottom,sill);face(a,bay,bottom+head,rise-head);
    for(const side of ends){
      face(a+side*(w+bay)/4,(bay-w)/2,y,h);
      band(a+side*(w/2+.038),.29,.076,.17,y-.017,h+.093,trim);
      if(clapboard && bay>1.78){
        const x=a+side*(w/2+.155);
        band(x,.331,.136,.09,y,h,shutter);
        for(let j=0;j<7;j++){
          const v=y+.074+j*(h-.19)/6;
          m.quad([x-.064,-.395,v],[x+.064,-.395,v],[x+.064,-.379,v+.036],[x-.064,-.379,v+.036],shutter);
        }
      }
    }
    band(a,.33,w+.27,.29,y-.084,.1,trim);
    band(a,.32,w+.235,.246,y+h,.119,trim);
    if(!clapboard){
      band(a,.347,w+.33,.295,y+h+.091,.064,stone);
      band(a,.355,.174,.254,y+h-.037,.195,trim);
    }
    band(a,.229,.047,.064,y,h,trim);
    band(a,.24,w,.08,y+h*.56,.064,trim);
    // Dark glass only while the full floor is outside the street budget.
    const lit=((variant>>>(index+level))&3)===0;
    blinds.box(a,-.155,w+.032,.046,h+.025,y-.014,lit?0x85735b:glass,lit?8:4);
    if((index+level+variant)%4===0){
      const depth=h*.44;
      blinds.box(a,-.189,w,.014,depth,y+h-depth,0x908a79);
      for(let j=1;j<=5;j++)blinds.box(a,-.199,w,.016,.02,y+h-depth*j/5,0xc2b9a4);
    }
    if(!level && (index+variant)%2===0){
      const len=w*.74;
      band(a,.43,len,.205,y-.252,.189,color);
      band(a,.461,len+.05,.25,y-.093,.052,trim);
      for(let i=0;i<8;i++){
        const x=a+(i-3.5)*len/9,z=.435+.077*Math.sin(i*3+variant);
        const size=.057+.004*((variant>>>(i*2))&15);
        m.lathe(x,-z,[[y-.072,.06],[y+.031,size],[y+.076,.014]],i%3?0x435b37:0x69814b,0,6);
        if(i%2)bar([x,z,y+.06],[x,z+.003,y+.1],.039,(variant&1)?0xb65344:0xf6da99);
      }
    }
  }
  band(0,.204,span,.241,-2.6,2.62,stone,3);
  for(const side of ends){
    const gap=(span-width)/2;
    if(gap>.001)face(side*(half-gap*.5),gap,0,height);
    band(side*(half-.083),.293,.159,.118,0,height,trim);
  }
  for(let level=0;level<stories;level++){
    for(let j=0;j<panes;j++){
      const a=(j+.5)*bay-width*.5;
      if(!level && plan.frontDoor.index===j)door(a);
      else sash(a,level,j);
    }
    shutterEnds.push(blinds.indexMark());
    if(level){
      band(0,.318,span,.138,level*rise-.134,.136,trim);
      if(rise>3.55){
        const y=(level-1)*rise+head+.54;
        band(0,.331,span,.231,y,.113,trim);
        band(0,.362,span,.226,y+.12,.061,shutter);
        const n=Math.floor(span/.48);
        for(let k=0;k<n;k++)band((k-(n-1)/2)*.48,.359,.088,.144,y-.112,.115,trim);
      }
    }
  }
  const pipe=(home.variant&1?-1:1)*(half-.138);
  bar([pipe,.452,-.25],[pipe,.452,height-.096],.05,iron);
  bar([pipe,.452,.13],[pipe,.592,.041],.047,iron);
  for(let j=1;j<height;j+=2.5)band(pipe,.422,.139,.141,j,.038,iron);
  band(0,.268,span+.08,.451,height-.267,.21,trim);
  band(0,.295,span+.15,.504,height-.079,.138,iron);
  if(pitched){
    const peak=height+Math.min(2.22,span*.249),run=Math.min(home.depth*.63,7);
    const roof=(variant&32)?0x434b50:0x65554b;
    for(const side of ends){
      const x=side*(half-.139);
      for(let level=0;level<stories;level++){
        const y=level*rise;
        // Solid quoins close the exposed returns on detached lots.
        m.box(side*(half-.012),1.45,.048,3.42,rise,y,wall,clapboard?2:1);
        m.box(x,-.267,.176,.131,.15,y+.18,trim);
      }
    }
    m.quad([-half,-.306,height],[half,-.306,height],[0,-.306,peak],[0,-.306,peak],trim,2);
    for(const side of ends){
      const edge=side*(half+.17);
      m.quad([edge,-.629,height],[edge,run,height],[0,run,peak],[0,-.629,peak],roof,6);
      bar([edge,.59,height],[0,.59,peak],.106,trim);
      bar([edge,.40,height],[edge,-run,height],.058,iron);
      m.box(side*half,run/2,.05,run,1.75,height-1.75,wall,clapboard?2:1);
    }
    m.quad([-half,run,height],[half,run,height],[0,run,peak],[0,run,peak],wall);
    bar([0,.62,peak],[0,-run,peak],.072,iron);
    const chimney=half*.59;
    m.box(chimney,2,.48,.59,peak-height+.52,height-.23,0x7a483b,1);
    m.box(chimney,2,.589,.697,.13,peak+.29,stone);
    band(0,.331,.573,.07,height+.201,.34,color);
    for(let j=0;j<5;j++)band(0,.388,.6,.059,height+.223+j*.067,.033,trim);
  }else{
    for(let i=0;i<Math.floor(span/.286);i++)
      band(-half+.19+i*.286,.394,.151,.262,height-.39,.18,carved?iron:trim);
    band(0,.37,span+.15,.457,height+.055,.124,trim);
  }
  return {structure:m.buildGeometry(),panes:blinds.buildGeometry(),shutterEnds,stoop};
}

export function houseMaterial(){
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,
    flatShading:true,roughness:.82});
  mat.name='Residential masonry and clapboard';
  mat.onBeforeCompile=(shader,renderer)=>{
    bindCitySurface(shader,renderer,'brick','houseBrick','hasHouseBrick');
    shader.vertexShader='attribute float surfaceTile; varying float course; varying vec3 siding;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncourse=mod(surfaceTile,32.); siding=position;');
    shader.fragmentShader='uniform sampler2D houseBrick; uniform bool hasHouseBrick; varying float course; varying vec3 siding;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 sheet=vec2(siding.x+siding.z,siding.y);
      if(course>.5 && course<1.5 && hasHouseBrick){
        diffuseColor.rgb*=clamp(1.+(texture2D(houseBrick,sheet/2.11).r-.50)*2.85,.28,1.73);
      }else if(course>.5 && course<3.5){
        float stepHeight=course<1.5?.076:course<2.5?.143:.29;
        vec2 block=sheet/vec2(course<1.5?.217:.715,stepHeight);
        block.x+=.5*mod(floor(block.y),2.);
        vec2 size=max(vec2(.0001),fwidth(block));
        vec2 edge=.5-abs(fract(block)-.5);
        vec2 joint=1.-smoothstep(vec2(.005),size+vec2(.026,.065),edge);
        if(course<1.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.53,.47),max(joint.x,joint.y)*.49);
        else diffuseColor.rgb*=1.-.33*max(course>2.5?joint.x:0.,joint.y)*(1.-smoothstep(.12,.69,size.y));
        diffuseColor.rgb*=1.-.084*(1.-fract(block.y));
      }else if(abs(course-6.)<.2){
        float strip=siding.z*4.;
        diffuseColor.rgb*=.78+.18*fract(strip)+.08*sin(siding.x*21.);
      }`).replace('#include <opaque_fragment>',`
      if(abs(course-7.)<.25)outgoingLight+=diffuseColor.rgb*(.67+3.4*uNycNight);
      if(course>7.9)outgoingLight+=diffuseColor.rgb*uNycNight*1.13;
      #include <opaque_fragment>`);
  };
  return mat;
}
