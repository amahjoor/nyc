import * as THREE from './vendor/three.module.min.js';
import {builder} from './metalwork.js';
import {DOOR,HALF} from './oculus-plan.js';
import {stationSigns} from './station-signs.js';

const ivory=0xf2f1eb,pearl=0xe6e9eb,trim=0xa2adb4,steel=0x758692;
const ribs=72, step=(DOOR-1.1)*2/ribs;
const stack=Array.from({length:ribs+1},(_,i)=>(i-ribs/2)*step);
const levels=16;
const ease=x=>x*x*(3-2*x);
export function vaultWidth(x){
  return 4.26+13.25*(1-Math.min(1,(x/(DOOR-.7))**2))**.84;
}
export const vaultThreshold=(plan,x)=>plan.west+(plan.east-plan.west)*(.5+x/(2*DOOR));

function arch(plan,x,side,t) {
  const u=x/(DOOR-.9), f=Math.sqrt(Math.max(0,1-u*u));
  const rim=vaultThreshold(plan,x), w=vaultWidth(x), slot=.84+.58*f;
  const a=t*Math.PI/2;
  // Elliptical arch in cross section. The ridge dips much faster than
  // the eaves on the approach to either end of the spine.
  const z=slot+(w-slot)*Math.cos(a);
  const y=rim+1.96+(2.3+24.9*f)*Math.sin(a);
  return [x,y,side*z];
}

// Fold a solid blade along a line in a vertical section. Duplicate
// vertices at each arris to keep the lit face and soffit distinct.
function profile(out,centres,colour) {
  const sections=centres.map(([x,y,z,width,depth],i)=>{
    const a=centres[Math.max(0,i-1)],b=centres[Math.min(centres.length-1,i+1)];
    const dz=b[2]-a[2],dy=b[1]-a[1],k=.5*depth/(Math.hypot(dz,dy)||1);
    return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[x+u*width*.5,y+v*dz*k,z-v*dy*k]);
  });
  for(let i=0;i<4;i++)out.loft(sections.map(r=>[r[i],r[(i+1)%4]]),colour,0);
  const end=sections.at(-1);
  out.loft([[end[0],end[1]],[end[3],end[2]]],colour,0);
}

export function shellFinish(glazing=false) {
  const material=new THREE.MeshStandardMaterial({side:THREE.DoubleSide,vertexColors:true,
    roughness:glazing?.19:.53,metalness:glazing?.23:.08});
  material.onBeforeCompile=shader=>{
    const vars='varying vec3 vaultAt; varying float vaultFace;\n';
    shader.vertexShader=vars+'attribute float finish;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvaultAt=position;vaultFace=finish;');
    shader.fragmentShader=vars+shader.fragmentShader.replace('#include <emissivemap_fragment>',glazing?`
      #include <emissivemap_fragment>
      // Daylight at the laminated roof. Electric light washes the ribs
      // after dark and the ridge above them goes blue.
      float sp=vaultFace;
      float sky=1.-.82*uNycNight;
      float tint=clamp((vaultAt.y-11.)*.055,.0,1.);
      float weave=.9+.10*texture2D(uNycNoise,vaultAt.xz*.034).g;
      totalEmissiveRadiance+=mix(vec3(.32,.43,.69),vec3(.61,.939,1.38),tint)*sky*weave*(sp>1.5?2.2:.72);
    `:`
      #include <emissivemap_fragment>
      float heightMix=smoothstep(9.,25.,vaultAt.y);
      float warm=1.-smoothstep(.1,1.,abs(vaultAt.y-12.));
      vec3 fill=mix(vec3(.19,.185,.17),vec3(.075,.094,.13),heightMix)*(.7+.8*uNycLights);
      fill+=vec3(.46,.27,.116)*warm*uNycLights;
      float window=1.-smoothstep(.08,.39,abs(fract(vaultAt.x/1.45139)-.5));
      fill+=vec3(.16,.24,.38)*window*(1.-uNycNight);
      fill+=vec3(.085,.12,.21)*heightMix*(1.-uNycNight);
      totalEmissiveRadiance+=diffuseColor.rgb*(fill+vec3(.036));
    `);
  };
  material.customProgramCacheKey=()=>glazing?'oculus-glazing-v1':'oculus-steel-v1';
  return material;
}

export function vaultGeometry(plan,detail=true) {
  const m=builder(),roof=builder(),n=detail?levels:8;
  const run=detail?stack:stack.filter((_,i)=>i%2===0);
  for(const side of [-1,1]){
    const sill=[];
    for(const x of run){
      const w=vaultWidth(x),y=vaultThreshold(plan,x);
      const v=Math.abs(x/(DOOR-1.1));
      const line=[];
      for(let j=0;j<=n;j++) {
        const t=j/n,a=arch(plan,x,side,t);
        line.push([...a,(detail?.48:.87)-.14*t,2.26-1.42*t]);
      }
      profile(m,line,pearl);
      // The blades leave the arch at a heavy curved knee and taper to
      // a knife edge above the street. Shorter ribs fan out at each end.
      const span=(1-.49*v**4), wing=[];
      for(let j=0;j<=n;j++){
        const t=j/n, flare=ease(Math.min(1,t*1.9));
        const up=(33.7-13*v**4)*t+(6.4-3.4*v)*t*t;
        const out=span*((side===1?21.2:18.8)*t*t+4.7*t+1.3*flare);
        wing.push([x*(1+.071*t*t),y+.12+up,side*(w-.49+out),
          (detail?.592:.94)*(1-.72*t),.14+2.34*(1-t)**1.36]);
      }
      profile(m,wing,ivory);
      sill.push([[x,y-3,side*(w-.62)],[x,y+2.35,side*(w-.62)],[x,y+2.35,side*(w+.43)],[x,y-3,side*(w+.43)]]);
    }
    m.loft(sill,pearl,0,false,true);
    const skin=run.map(x=>Array.from({length:n+1},(_,i)=>{
      const t=i/n,[a,b,c]=arch(plan,x,side,t);return [a,b+.29*Math.sin(t*Math.PI/2),c+side*.32*Math.cos(t*Math.PI/2)];
    }));
    roof.loft(skin,0x7499ae,1);
    // Swept ridge rails and the steel compression bands.
    for(const t of (detail?[.1,.335,.622,.846,.99]:[.99])){
      m.loft(run.map(x=>{
        const [a,b,z]=arch(plan,x,side,t);
        const r=t>.98?.28:.07;
        return [[a,b-r,z-r],[a,b+r,z-r],[a,b+r,z+r],[a,b-r,z+r]];
      }),t>.98?pearl:trim,0,false,true);
    }
  }
  const skylight=run.map(x=>[-1,1].map(s=>arch(plan,x,s,1)));
  roof.loft(skylight,0xcbdfe9,2);
  for(const [a,b] of skylight)m.rod(a,b,.058,steel,1,.058,5);
  // Transverse end walls, deep entry lips and twin glass doors.
  for(const end of [-1,1]){
    const x=DOOR*end,y=end===1?plan.east:plan.west;
    m.box(x-.41*end,y+3.79,0,1.87,1.07,8.69,ivory);
    m.box(x-.57*end,y+3.12,0,2.23,.17,7.63,trim);
    const behind=run.at(end<0?0:-1);
    roof.loft([[arch(plan,behind,-1,1),arch(plan,behind,1,1)],
      [[x,y+3.44,-.014],[x,y+3.44,.014]]],0x92a7b3,1);
    for(const side of [-1,1]){
      const face=[];
      for(let i=0;i<=n;i++){
        const [a,b,z]=arch(plan,behind,side,i/n);
        face.push([[a,b,z],[x,y+3.44,side*4.16*(1-i/n)]]);
      }
      roof.loft(face,0x97b9ce,1);
      m.box(x-.53*end,y+1.52,side*3.83,1.8,3.39,1.22,pearl);
      if(!detail)continue;
      for(const d of [2.2,3.03]) m.box(x,y+1.54,side*d,.13,3.07,.084,steel);
      roof.box(x,y+1.515,side*2.65,.084,3,.75,0x364249,0);
      m.box(x+.08*end,y+1.1,side*2.65,.06,.08,.87,ivory);
      m.box(x+.165*end,y+2.79,side*2.67,.13,.3,.83,steel);
      m.box(x+.04*end,y+.06,side*2.68,.106,.12,.85,steel);
      m.box(x-1.89*end,y-.083,side*HALF/2,4.6,.151,HALF,ivory);
    }
  }
  const shell=new THREE.Mesh(m.geometry(),shellFinish());
  const glass=new THREE.Mesh(roof.geometry(),shellFinish(true));
  shell.name='Oculus • steel wings and ribs';glass.name='Oculus • glazed vault';
  shell.castShadow=detail;shell.receiveShadow=glass.receiveShadow=detail;
  return [shell,glass];
}

export function entranceBoards(plan) {
  const signs=stationSigns(2048,256);
  const door=signs.label(954,88,(ctx,w,h)=>{
    ctx.fillStyle='#f4f1ec';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#202b35';ctx.font='500 51px sans-serif';ctx.textAlign='center';
    ctx.fillText('W O R L D   T R A D E   C E N T E R',w/2,62,w-64);
  });
  const rail=signs.label(988,94,(ctx,w,h)=>{
    ctx.fillStyle='#0d1e30';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#63d2e7';ctx.font='bold 48px sans-serif';ctx.fillText('PATH',34,64);
    ctx.fillStyle='white';ctx.fillText('Subway',208,64);
    const colors=['#e43333','#e43333','#e43333','#009049','#009049','#205ad1','#205ad1','#205ad1','#a85f38','#f7cc09','#f7cc09','#a85f38'];
    for(const [i,line] of [...'12345ACEJRWZ'].entries()){
      const x=445+45*i;ctx.beginPath();ctx.arc(x,47,21,0,Math.PI*2);
      ctx.fillStyle=colors[i];ctx.fill();ctx.fillStyle='RW'.includes(line)?'black':'white';
      ctx.font='bold 33px sans-serif';ctx.textAlign='center';ctx.fillText(line,x,59);
    }
  });
  for(const end of [-1,1]){
    const y=end>0?plan.east:plan.west;
    door(end*(DOOR+.532),y+3.92,0,6.16,.566,end*Math.PI/2);
    rail(end*(DOOR+.533),y+3.366,0,5.51,.512,end*Math.PI/2);
  }
  return signs.build();
}
