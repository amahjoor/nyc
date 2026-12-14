import * as THREE from './vendor/three.module.min.js';
import {roomPoint} from './room.js';
import {lightRoomSurface} from './room-finish.js';

const {sin,cos,exp,PI,sqrt}=Math;
const limit=x=>Math.max(0,Math.min(1,x));
const bell=(x,w)=>exp(-x*x/(w*w));

// Local coordinates are millimetres across the blanket, toward its front
// and above its top. Vary the coat and handedness independently of the room.
function curledCat(place,point){
  const positions=[],color=[],uv=[],mask=[],indices=[],breath=[],ears=[],tip=[];
  const mirrored=(place.seed&16)?1:-1;
  const scale=(place.scale??1)*.001;
  const map=([x,v,h],relative)=>point(x*mirrored*scale,v*scale,h*scale,relative);
  function vertex(p,tile,u,v,shade,ear=0,tail=0,faceUV=null){
    const [x,z,h]=p;
    positions.push(...map(p,false));
    breath.push(...map([0,-bell(x-36,88)*Math.max(0,-z)*.015,
      4.5*bell(x-41,94)*limit((h-24)/72)*limit((89-z)/78)],true));
    ears.push(...map([ear*10,ear*6,-Math.abs(ear)*7],true));
    tip.push(...map([tail*3,tail*5,tail*12],true));
    mask.push(...(faceUV||[0,0,0]));
    const light=.33+.67*limit(h/76);
    if(Array.isArray(shade))color.push(...shade.map(c=>c*light));
    else color.push(shade*light,shade*light,shade*light);
    uv.push((tile%2+.01+.98*limit(u))/2,1-(Math.floor(tile/2)+.01+.98*limit(v))/2);
  }
  function patch(rows,cols,sample){
    const start=positions.length/3;
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      sample(i/cols,j/rows,i,j);
      if(i&&j){
        const a=start+(j-1)*(cols+1)+i-1,b=a+cols+1;
        indices.push(a,b,a+1,b,b+1,a+1);
      }
    }
  }
  function oval(x,v,h,w,d,t,tile=2,shade=1){
    patch(w<20?6:9,w<20?8:17,(u,r)=>{
      const a=(r-.5)*PI,y=2*PI*u;
      vertex([x+cos(y)*w*cos(a),v+sin(y)*d*cos(a),h+t*sin(a)],tile,u,1-r,shade);
    });
  }

  // Rounded back, rump and the rise of the shoulder blades.
  patch(27,32,(u,t)=>{
    const a=(u-.5)*PI*2,v=(t-.5)*PI;
    const x=23+183*sin(v);
    const size=Math.pow(Math.max(0,cos(v)),.67);
    const up=cos(a),right=sin(a);
    const z=-39+45*bell(x-159,72)+14*bell(x+120,42);
    const high=86+11*bell(x-104,77);
    const y=high+(up<0?106:high)*size*up;
    vertex([x,z+size*right*103,Math.max(-7,y)],1,t,Math.abs(u-.5)*1.94,
      .986-.34*bell(x+92,85)*limit(right+.41));
  });
  oval(109,58,69,84,57,65,1,.93);
  oval(-98,12,47,61,59,54,2,.775);
  // Front legs disappear into the chest. Clusters of toes rest on one another.
  for(const s of [-1,1]){
    const a=-111+s*27;
    oval(a,61,27,25,53,23,3,.71);
    oval(a,108,22,25,38,20,2,.954);
    for(let j=-1;j<=1;j++)oval(a+14*j,135-Math.abs(j)*6,17,9,16,14);
  }
  // The tail leaves the hip and sweeps around to the front paws.
  patch(36,12,(u,t)=>{
    const a=u*2*PI;
    const b=(1-t)*PI*.79-.659;
    const x=76+131*sin(b),z=24+109*cos(b);
    const radius=(18+3*sin(t*PI))*Math.min(1,sqrt(10*(1-t)));
    const p=[x+sin(b)*radius*cos(a),z+cos(b)*radius*cos(a),17+radius*sin(a)+39*bell(t,.24)];
    vertex(p,3,u,t,.93,0,limit((t-.61)/.39)**2);
  });

  // A cheek-to-cheek section through the skull, padded around the jaw,
  // indented at the eye sockets, with a raised snout and two whisker pads.
  const face=(x,v,h)=>[-104+.986*x+.165*v,64-.165*x+.986*v,93+h-.123*v];
  patch(30,48,(u,t)=>{
    const a=(u*2-1)*PI,q=(t-.5)*PI;
    const h=63*sin(q),z=cos(a),scalp=Math.max(0,cos(q))**.76;
    const x=sin(a)*scalp*(67+5*bell(h+15,16));
    const nose=bell(x,10)*bell(h+10,18)*15;
    const pads=bell(Math.abs(x)-13,14)*bell(h+24,15)*13;
    const eyes=bell(Math.abs(x)-24,14)*bell(h-8,8)*6;
    const depth=(z<0?64:54)*scalp*z+Math.max(z,0)*(nose+pads-eyes+6*bell(h+21,20));
    // Keep the muzzle projection away from the sides and crown.
    const uFace=.5+x/122,vFace=.367-h/112;
    const edge=limit((z-.21)*2.595)*limit((.52-Math.abs(uFace-.5))*9.58);
    const mask=limit((vFace+.013)*11.8)*edge;
    vertex(face(x,depth,h),1,u,.8-.769*t,.831+.237*limit(depth/49),0,0,
      [.005+.49*limit(uFace),.995-.49*limit(vFace),mask]);
  });
  for(const sign of [-1,1]){
    // Fold the rim back from a pink inner bowl to a thicker, furred edge.
    patch(12,24,(u,v)=>{
      const span=(1-v)**.68;
      const arc=u*2*PI;
      const a=cos(arc),b=sin(arc);
      const x=sign*(43+16*v+24*a*span);
      const z=6-13*v+span*(-a*13+(b<0?21*b:6*b+5-12*b*b));
      const h=21+v*64-9*a*span;
      const pink=limit((b-.31)*2.05)*limit((.97-v)*6.45);
      const shade=.764+.245*span;
      const tint=[shade,shade-pink*.384,shade-pink*.257];
      vertex(face(x,z,h),1,.279+u*.594,v*.764,tint,sign<0?v*v:0);
    });
    for(let k=0;k<6;k++){
      // The root is firm but the fine tip trails below the muzzle.
      patch(6,3,(u,t)=>{
        const a=u*2*PI,r=.436*(1-.85*t);
        const x=sign*(23+t*(48+3*k));
        const z=54-t*(13-k*5)+r*sin(a);
        const y=-17-2.1*k+(k-2)*6*t-t*t*8+r*cos(a);
        vertex(face(x,z,y),2,u,t,.975);
      });
    }
  }
  const geo=new THREE.BufferGeometry();
  const attr=a=>new THREE.Float32BufferAttribute(a,3);
  geo.setAttribute('position',attr(positions));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('muzzle',attr(mask));
  geo.setAttribute('color',attr(color));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.morphTargetsRelative=true;
  geo.morphAttributes.position=[attr(breath),attr(ears),attr(tip)];
  return geo;
}

export function sleepPose(phase){
  const breath=(.5-.5*cos(phase*2*PI/3.632))**1.32;
  const twitch=phase%9.153,tail=phase%15.641;
  return [breath,bell(twitch-2.8,.115)+.62*bell(twitch-3.1,.083),
    bell(tail-9.18,.348)+.42*bell(tail-9.812,.25)];
}

let coat,ready;
export function shopCat(room,y,mask){
  const place=room.finish?.cat;
  if(!place)return;
  if(!coat&&typeof Image!=='undefined'){
    ready=new Promise(resolve=>{
      coat=new THREE.TextureLoader().load(new URL('./assets/tabby.webp',import.meta.url).href,()=>resolve(true),undefined,()=>resolve(false));
    });
    coat.colorSpace=THREE.SRGBColorSpace;
    coat.anisotropy=4;
  }
  const [a,b]=roomPoint(room,place.a,place.b);
  const [da,db]=place.face;
  const dx=da*room.tx-db*room.nx,dz=da*room.tz-db*room.nz;
  const geo=curledCat(place,(x,v,h,relative)=>[
    (relative?0:a)+x*dz+dx*v,(relative?0:y+place.up)+h,(relative?0:b)-x*dx+dz*v
  ]);
  const tint=(place.seed>>>9)%6;
  const mat=new THREE.MeshBasicMaterial({vertexColors:true,fog:false,side:THREE.DoubleSide});
  if(coat)mat.map=coat;
  mat.onBeforeCompile=(shader,renderer)=>{
    mask?.(shader,renderer);
    shader.uniforms.catCoat={value:tint};
    shader.vertexShader='attribute vec3 muzzle; varying vec3 catUV;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\ncatUV=muzzle;');
    shader.fragmentShader='uniform float catCoat; varying vec3 catUV;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
        vec3 fur=texture2D(map,vMapUv).rgb;
        vec3 detail=texture2D(map,catUV.xy).rgb;
        fur=mix(fur,detail,catUV.z);
        float l=dot(fur,vec3(.2126,.7152,.0722));
        float ginger=1.-smoothstep(.18,.47,l);
        vec3 tabby=catCoat<2.?mix(vec3(l),fur,.831):
          catCoat<4.?vec3(l*.989,l,l*1.033)*(1.-.36*ginger):
          mix(vec3(l),vec3(l*.559,l*.436,l*.329),ginger);
        float nose=1.-smoothstep(.7,1.,length((catUV.xy-vec2(.25,.706))*vec2(16.,19.)));
        diffuseColor.rgb*=mix(tabby,fur,nose*catUV.z);
      #endif`);
  };
  lightRoomSurface(mat,room,y,true,false,true);
  const mesh=new THREE.Mesh(geo,mat);
  mesh.name='Sleeping shop cat';
  mesh.visible=!ready||!!coat.image;
  if(!mesh.visible)ready.then(ok=>mesh.visible=ok);
  let phase=place.seed%487*.041;
  function step(dt){
    phase+=dt;
    const [breath,twitch,flick]=sleepPose(phase);
    const weights=mesh.morphTargetInfluences;
    weights[0]=breath;weights[1]=twitch;weights[2]=flick;
  }
  step(0);
  return {mesh,step,ready};
}
