import * as THREE from './vendor/three.module.min.js';
import {roomModel} from './room-model.js';
import {bindCitySurface} from './city-materials.js';
import {bindFloorContacts} from './street-contact.js';

const local={x:0,z:0,tx:1,tz:0,nx:0,nz:-1};
export const parts=()=>roomModel(local,0);
export const surfaces={paint:0,paving:1,block:2,brick:3,wood:4,metal:5,lit:7,tube:8};

// Every sign, down to the small stencilled stall labels, is printed
// into one sheet per site. Free the sheet when its shell streams out.
function lettering(m,size){
  const labels=new Map();
  const paper=typeof document==='undefined'?null:document.createElement('canvas');
  if(paper)paper.width=paper.height=size;
  const ctx=paper?.getContext('2d');
  let x=0,y=0,row=0;
  function print(text,aspect,ink,field,bold,large){
    const key=[text,ink,field,bold,large,aspect.toFixed(1)].join('|');
    if(labels.has(key))return labels.get(key);
    const h=large?100:56,w=Math.min(size,Math.ceil(Math.max(64,aspect*h)/8)*8);
    if(x+w>size){x=0;y+=row;row=0;}
    if(y+h>size)return;
    const rect=[(x+2)/size,1-(y+h-2)/size,(x+w-2)/size,1-(y+2)/size];
    if(ctx){
      ctx.fillStyle=field;ctx.fillRect(x,y,w,h);
      ctx.fillStyle=ink;ctx.font=bold+' '+Math.round(h*.74)+'px Arial, sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(text,x+w/2,y+h*.525,w-12);
    }
    labels.set(key,rect);
    x+=w;row=Math.max(row,h);
    return rect;
  }
  const face=(x,z,up,w,h,text,{ink='#ffffff',field='#202932',face=0,bold=800,large=false}={})=>{
    const rect=print(text,w/h,ink,field,bold,large);
    if(!rect)return;
    // Normal points out of the building at angle 0. A turn of PI
    // makes the print legible to people heading out to the street.
    const dx=Math.cos(face)*w/2,dz=-Math.sin(face)*w/2;
    m.art([x+dx,z+dz,up],[x-dx,z-dz,up],[x-dx,z-dz,up+h],[x+dx,z+dz,up+h],rect);
  };
  return {face,texture(){
    if(!labels.size || !ctx)return null;
    const sheet=new THREE.CanvasTexture(paper);
    sheet.colorSpace=THREE.SRGBColorSpace;sheet.anisotropy=4;
    sheet.name='Street lettering';
    return sheet;
  }};
}

// Reuse the city's packed material maps. The ceiling strips illuminate
// local surfaces without adding a point light per parking space or desk.
function siteFinish(sheet,lighting){
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,flatShading:true,roughness:.81});
  if(sheet)mat.defines.SITE_PRINT=1;
  mat.customProgramCacheKey=()=> (sheet?'site-print-v1':'site-metal-v1')+(lighting?'-'+lighting.key:'');
  mat.onBeforeCompile=(s,r)=>{
    if(sheet)s.uniforms.sitePrint={value:sheet};
    bindCitySurface(s,r,'concrete','siteGrain','hasSiteGrain');
    bindCitySurface(s,r,'brick','siteMasonry','hasSiteMasonry');
    bindFloorContacts(s);
    const vars='varying float tileNo; varying vec3 sitePoint; varying vec2 lettering;\n';
    s.vertexShader=vars+'attribute float surfaceTile;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nsitePoint=position;\n#ifdef USE_INSTANCING\nsitePoint=(instanceMatrix*vec4(position,1.)).xyz;\n#endif\ntileNo=mod(surfaceTile,32.); lettering=uv;');
    s.fragmentShader=vars+`
      uniform bool hasSiteGrain,hasSiteMasonry;
      uniform sampler2D siteGrain,siteMasonry;
      #ifdef SITE_PRINT
        uniform sampler2D sitePrint;
      #endif
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=sitePoint;
      float indoors=smoothstep(-.3,2.,p.z);
      float grit=.5;
      if(tileNo>.5 && tileNo<4.5){
        vec2 q=tileNo<1.5?p.xz:vec2(p.x+p.z,p.y);
        if(tileNo>2.5 && tileNo<3.5 && hasSiteMasonry)grit=texture2D(siteMasonry,q/2.1).r;
        else if(hasSiteGrain)grit=texture2D(siteGrain,q/3.8).r;
        diffuseColor.rgb*=clamp(1.+(grit-.5)*1.98,.24,1.6);
        if(tileNo>1.5 && tileNo<2.5){
          vec2 wall=q/vec2(.4064,.2032);
          wall.x+=floor(wall.y)*.5;
          vec2 gap=abs(fract(wall+.5)-.5);
          vec2 grout=smoothstep(vec2(.0),fwidth(wall)+vec2(.012,.021),gap);
          diffuseColor.rgb*=.79+.21*min(grout.x,grout.y);
        }
        if(tileNo>3.5)diffuseColor.rgb*=.94+.055*sin(91.*p.y+23.*grit+5.*p.x);
      }
      #ifdef SITE_PRINT
        if(lettering.x>=0.)diffuseColor.rgb=texture2D(sitePrint,lettering).rgb;
      #endif
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      if(tileNo>4.5 && tileNo<5.5)roughnessFactor=.31;
      else if(tileNo>8.5)roughnessFactor=.4;
      else if(tileNo>.5 && tileNo<1.5)roughnessFactor=.36+.28*grit;
    `).replace('#include <opaque_fragment>',`
      ${lighting?.shade??`
      float lightBay=.5+.5*cos((p.z-2.72)*1.256637);
      float spill=.21+.14*lightBay;
      outgoingLight=mix(outgoingLight,outgoingLight*.60+diffuseColor.rgb*spill*vec3(.98,1.,.97),indoors);
      if(tileNo>6.5)outgoingLight+=diffuseColor.rgb*(tileNo>7.5?2.2:1.12);
      `}
      if(lettering.x>=0.)outgoingLight+=.41*diffuseColor.rgb;
      if(((tileNo>.5 && tileNo<1.5) || tileNo>8.5) && uNycContactRect.z>0.){
        vec3 at=cameraPosition-vViewPosition*mat3(viewMatrix);
        vec2 uv=(at.xz-uNycContactRect.xy)*uNycContactRect.z;
        if(all(lessThan(abs(uv-.5),vec2(.5)))){
          vec2 occ=texture2D(uNycContact,uv).rg;
          float delta=at.y-uNycContactRect.w-(occ.g/max(.05,occ.r)-.5)*24.;
          outgoingLight*=1.-occ.r*(1.-smoothstep(.36,1.1,abs(delta)));
        }
      }
      #include <opaque_fragment>
    `);
    lighting?.bind(s);
  };
  return mat;
}

export function siteKit(f,lighting=null){
  const m=parts(),group=new THREE.Group();
  group.name=f.place.name;group.position.set(f.x,f.floor,f.z);
  group.rotation.y=Math.atan2(-f.tz,f.tx);
  if(f.skew){
    group.updateMatrix();
    const e=group.matrix.elements;
    e[8]+=e[0]*f.skew;e[10]+=e[2]*f.skew;
    group.matrixAutoUpdate=false;
  }
  const art=lettering(m,f.kind==='school'||f.levels>1?2048:f.record?1536:1024);
  const owned=new Set();
  if(lighting)owned.add(lighting);
  let plain;
  function add(model,parent=group,sheet=null){
    const g=model.buildGeometry();
    if(!g)return;
    const mat=sheet?siteFinish(sheet,lighting):plain??=siteFinish(null,lighting);
    const mesh=new THREE.Mesh(g,mat);
    mesh.receiveShadow=true;
    parent.add(mesh);
    owned.add(g);owned.add(mat);if(sheet)owned.add(sheet);
    return mesh;
  }
  function instances(model,transforms,name){
    if(!transforms.length)return;
    const geometry=model.buildGeometry();
    if(!geometry)return;
    const mat=plain??=siteFinish(null,lighting);
    const mesh=new THREE.InstancedMesh(geometry,mat,transforms.length);
    mesh.name=name;mesh.receiveShadow=true;
    const pivot=new THREE.Object3D();
    for(const [index,{a,b,y,face}] of transforms.entries()){
      pivot.position.set(a,y,b);pivot.rotation.y=face;
      pivot.updateMatrix();mesh.setMatrixAt(index,pivot.matrix);
    }
    mesh.computeBoundingSphere();
    group.add(mesh);
    owned.add(mesh);owned.add(mat);owned.add(geometry);
    return mesh;
  }
  function dispose(){
    group.removeFromParent();
    for(const item of owned)item.dispose?.();
    owned.clear();
  }
  function finish(){
    const mesh=add(m,group,art.texture());
    mesh.name=f.kind+' · '+f.place.name;
    return {group,dispose};
  }
  return {m,group,sign:art.face,add,instances,finish,dispose,own:resource=>owned.add(resource)};
}
