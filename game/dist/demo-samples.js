import {corePhone} from './core-products.js';
import {InstancedBufferAttribute,Vector3,BufferGeometry,Float32BufferAttribute,MeshStandardMaterial} from './vendor/three.module.min.js';
import {cardY,cardHeight,visibleHeight,headers,firstCard} from './handset-map.js';
import {streetScreen} from './handset-screen.js';
import {showroomModel} from './showroom-models.js';
import {fittingStock} from './shop-stock.js';

// Bake transforms and material colours just once, the first time someone
// takes an item down. All the metalwork and trim then take one draw, and
// the single textured face (phone screen or guitar soundboard) another.
export function demoSample(kind){
  const street=kind.startsWith('street-');
  if(street)kind=kind.slice(7);
  const stock=fittingStock(kind.startsWith('guitar')?'music':kind.startsWith('ring-')?'jewelry':'phones');
  const item=corePhone(kind)??stock.find(r=>r.sku===kind||r.model===kind);
  if(!item)return null;
  const source=showroomModel(item);
  const parts=new Map(),point=new Vector3(),axis=new Vector3(),retired=new Set();
  source.updateMatrixWorld(true);
  for(const mesh of source.children){
    const g=mesh.geometry,{position,normal,uv}=g.attributes;
    const shapes=Array.isArray(mesh.material)?g.groups:[{start:0,count:g.index?.count??position.count}];
    for(const {materialIndex,start,count} of shapes){
      const mat=Array.isArray(mesh.material)?mesh.material[materialIndex]:mesh.material;
      const key=mat.map?mat:null;
      if(!parts.has(key))parts.set(key,{xyz:[],n:[],rgb:[],st:[]});
      const {xyz,n,rgb,st}=parts.get(key);
      for(let i=start;i<start+count;i++){
        const j=g.index?g.index.getX(i):i;
        point.fromBufferAttribute(position,j).applyMatrix4(mesh.matrixWorld);
        axis.fromBufferAttribute(normal,j).transformDirection(mesh.matrixWorld);
        xyz.push(point.x,point.y,point.z);
        n.push(axis.x,axis.y,axis.z);
        if(key)st.push(uv.getX(j),uv.getY(j));
        else rgb.push(mat.color.r,mat.color.g,mat.color.b);
      }
      if(!key)retired.add(mat);
    }
    g.dispose();
  }
  for(const mat of retired)mat.dispose();
  return [...parts].map(([mat,{xyz,n,st,rgb}])=>{
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
    geometry.setAttribute('normal',new Float32BufferAttribute(n,3));
    if(mat)geometry.setAttribute('uv',new Float32BufferAttribute(st,2));
    else geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
    const material=mat || new MeshStandardMaterial({vertexColors:true,roughness:.361,metalness:.167});
    if(street && mat?.map && mat.isMeshBasicMaterial){
      streetScreen(mat.map.image,kind==='phone-rose');
      mat.userData.streetScreen=true;
    }
    return {geometry,material};
  });
}

// Screen motion follows the same finger trajectory as the underlying
// gesture. Each shopper controls only the phone in their own hands.
export function touchScreen(mesh,capacity){
  const g=mesh.geometry,m=mesh.material;
  if(!m.isMeshBasicMaterial || !m.map)return;
  mesh.userData.page=new InstancedBufferAttribute(new Float32Array(4*capacity),4);
  g.setAttribute('swipe',mesh.userData.page);
  const street=m.userData.streetScreen;
  m.customProgramCacheKey=()=>street?'street-phone':'demo-phone';
  m.onBeforeCompile=shader=>{
    // An instance has a single page. Perspective interpolation could
    // round 64 down on just some pixels and reveal a different thread.
    shader.vertexShader='attribute vec4 swipe; flat varying vec4 finger;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nfinger=swipe;');
    if(street){
      shader.uniforms.uScreenHeight={value:m.map.image.height};
      shader.vertexShader='varying vec2 vGlare;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec3 glassNormal=normalMatrix*mat3(instanceMatrix)*normal;
        vec3 ray=isOrthographic?vec3(0.,0.,-1.):normalize(mvPosition.xyz);
        vec3 bounce=reflect(ray,normalize(glassNormal))*mat3(viewMatrix);
        float graze=1.-clamp(abs(dot(ray,normalize(glassNormal))),0.,1.);
        vGlare=vec2(graze*graze*graze,bounce.y);`);
    }
    shader.fragmentShader=(street?'uniform float uScreenHeight; varying vec2 vGlare;\n':'')+'flat varying vec4 finger;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 q=vMapUv;
      ${street?`
        float y=740.*(1.-q.y),dots=0.;
        float card=floor((finger.w-${firstCard}.)*.5);
        if(finger.w>1.5 && card<0.){
          float column=floor(finger.w/32.);
          float count=finger.w-2.-column*32.;
          if(count>19.5){
            float x=q.x*352.;
            if(y>=360. && y<417. && x<245.){
              if(count<24.5){
                // Hide the answer until it arrives. Three small dots
                // pulse in sequence while the other person is writing.
                q.x=252./352.;
                if(count>20.5 && x>=22. && x<73.){
                  float dotIndex=floor((x-22.)/17.);
                  float pulse=.5+.5*cos(2.094395*(count-21.-dotIndex));
                  vec2 d=vec2(x-30.5-17.*dotIndex,y-389.+pulse*3.);
                  dots=(.33+.61*pulse)*(1.-smoothstep(3.,5.,length(d)));
                }
              }else y=max(360.,y-6.*clamp(26.-count,0.,1.));
            }
            // Reopening a conversation leaves the keyboard closed.
            // Keep the idle input at the bottom, above the home bar.
            if(count>26.5 && y>=417.)
              y=y<717.?clamp(y-232.,414.,473.):y+204.;
            if(y>=307. && y<477.)y+=441.;
          }else if(y>=424. && y<463. && q.x*352.>34.+count*14. && q.x*352.<268.){
            q.x=268./352.;
          }
          q.x=(1.+column+q.x)/3.;
        }else{
          float page=card<0.?finger.w:finger.w-${firstCard}.-2.*card;
          y+=204.*(y<92.?0.:(y>644.?1.:page));
          float x=q.x*352.;
          if(card>=0. && x>=44. && x<220. && y>=21. && y<69.){
            x=x-44.+mod(card,6.)*176.;
            y=y-21.+${headers}.+floor(card/6.)*48.;
          }else if(card>=1. && y>=${cardY}. && y<${cardY+visibleHeight}.){
            x+=mod(card-1.,3.)*352.;
            y=944.+floor((card-1.)/3.)*${cardHeight}.+(y-${cardY}.)*${cardHeight}./${visibleHeight}.;
          }
          q.x=x/1056.;
        }
        q.y=1.-y/uScreenHeight;
      `:`
        if(q.y>.063 && q.y<.696)q.y=max(.089,q.y-.325*finger.w);
      `}
      ${street?`
        // Use the glass footprint. A jump to the sent strip would
        // otherwise sample the last mip along a one-pixel seam.
        vec2 scale=vec2(1./3.,740./uScreenHeight);
        vec3 col=textureGrad(map,q,dFdx(vMapUv)*scale,dFdy(vMapUv)*scale).rgb;
        col=mix(col,vec3(.097,.423,.576),dots);
      `:'vec3 col=texture2D(map,q).rgb;'}
      vec2 diff=(vMapUv-finger.xy)*vec2(1.,2.136);
      float down=max(-finger.z,0.);
      ${street?`
        float press=clamp(finger.z,0.,1.);
        if(finger.w>1.5 && card<0. && finger.y<.36){
          // The thumb can obscure the letter. Give only its keycap
          // a cooler, depressed edge, including the wider space bar.
          vec2 cap=vec2(finger.y<.105?.255:.042,.071);
          vec2 dist=abs(diff)-cap+.014;
          float border=length(max(dist,0.))+min(max(dist.x,dist.y),0.)-.014;
          col=mix(col,vec3(.105,.29,.51),press*.53*(1.-smoothstep(-.004,.004,border)));
        }
        float shade=1.-smoothstep(.039,.174,length(diff+vec2(.008,.012)));
        col*=1.-.39*press*shade;
        col=mix(col,vec3(.008,.012,.018),down);
        float sky=smoothstep(.03,.93,vGlare.y);
        vec3 reflection=mix(vec3(.079,.073,.064),vec3(.49,.64,.79),sky);
        diffuseColor.rgb*=mix(col,reflection,.028+.33*vGlare.x);
      `:`
        float contact=length(diff);
        float ring=1.-smoothstep(.003,.016,abs(contact-(.088+.052*finger.z)));
        col+=vec3(.4,.775,1.)*max(0.,finger.z)*(.52*ring+.236*exp(-contact*6.7));
        diffuseColor.rgb*=mix(col,vec3(.008,.012,.018),down);
      `}
    `);
  };
}
