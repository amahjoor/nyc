import {BufferGeometry,Color,InstancedBufferAttribute,MeshStandardMaterial,InstancedMesh,Float32BufferAttribute,Uint8BufferAttribute} from './vendor/three.module.min.js';
import {readerPress,printSpread} from './reader-press.js';

// A single draw per part across all the readers. Page segments have their
// origin at a hinge, so the pose can curve the paper as it clears the spine.
export const SECTIONS=6, PAGE=.164, EDGE=PAGE/SECTIONS, STOCK=.028;

function mesh(build){
  const xyz=[],rgb=[],order=[],color=new Color();
  function block(w,h,d,x,y,z,c){
    const at=xyz.length/3;
    color.set(c);
    for(let j=0;j<8;j++){
      xyz.push(x+(j&1?.5:-.5)*w,y+(j&2?.5:-.5)*h,z+(j&4?.5:-.5)*d);
      rgb.push(Math.round(255*color.r),Math.round(255*color.g),Math.round(255*color.b));
    }
    for(const [a,b,c,d] of [[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5],[0,1,5,4],[2,6,7,3]])
      order.push(at+a,at+b,at+c,at+a,at+c,at+d);
  }
  build(block);
  const g=new BufferGeometry();
  g.setIndex(order);
  g.setAttribute('position',new Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new Uint8BufferAttribute(rgb,3,true));
  const cut=g.toNonIndexed();g.dispose();
  cut.computeVertexNormals();
  return cut;
}

function readerPiece(key){
  if(key==='readerBook')return [[mesh(block=>{
    block(.355,.006,.245,0,.004,0,0x75352a);
    for(const s of [-1,1]){
      const x=s*PAGE*.5;
      block(PAGE-.003,STOCK-.007,.226,x,.5*(STOCK+.007),0,0xe4d7bd);
      block(PAGE-.006,.002,.223,x,STOCK,0,0xf2e7ce);
      block(.004,.006,.225,s*.005,STOCK-.002,0,0xada48e);
      block(.001,.002,.221,s*(PAGE-.001),.017,0,0xbaab8e);
    }
    block(.009,.002,.066,.018,.004,-.151,0x3d6973);
  }),0xffffff]];
  if(key==='readerPage')return [[mesh(block=>{
    block(EDGE+.00017,.001,.224,EDGE/2,0,0,0xe5d8b9);
  }),0xffffff]];
}

// Keep the articulated page in a separate instanced draw. The other
// bindings share one draw including both printed faces and the covers.
export function bindReaders(group,batches,capacity){
  const press=readerPress();
  for(const key of ['readerBook','readerPage']){
    const [[geometry]]=readerPiece(key),page=key==='readerPage';
    const material=new MeshStandardMaterial({vertexColors:true,roughness:.79});
    const count=page?capacity*SECTIONS:capacity;
    const frame=new InstancedBufferAttribute(new Float32Array(4*count),4);
    geometry.setAttribute('readerInfo',frame);
    if(press){
      material.customProgramCacheKey=()=>key;
      material.onBeforeCompile=shader=>{
        shader.uniforms.cityPress={value:press};
        const vars='varying vec3 citySheet; varying vec4 cityPageXY;\n';
        const setup=page?`
          float x=(readerInfo.x+position.x/${EDGE})/${SECTIONS}.;
          bool rightSide=normal.y<0.;
          float u=.5+(rightSide?.5:-.5)*x;
          bool paper=abs(normal.y)>.9;
        `:`
          bool rightSide=position.x<0.;
          float x=abs(position.x)/${PAGE};
          float u=.5-position.x/${PAGE*2};
          bool paper=position.y>.0285 && normal.y>.94 && x<.989 && x>.011;
        `;
        shader.vertexShader=vars+'attribute vec4 readerInfo;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          {
            ${setup}
            float spread=mod(readerInfo.y+(${page?'rightSide?0.:1.':'rightSide?1.:0.'}),4.);
            cityPageXY=vec4(position.xz,readerInfo.zw);
            citySheet=vec3(u,1.-(spread+clamp(.5-position.z/.224,.004,.996))*.25,paper?1.:0.);
          }`);
        shader.fragmentShader=vars+'uniform sampler2D cityPress;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          if(citySheet.z>.01){
            float x=abs(citySheet.x-.5)*2.;
            vec2 p=cityPageXY.xy;
            float shade=.871-.324*(1.-smoothstep(.0,.18,x));
            if(${page?'true':'false'}){
              shade-=.4*(1.-smoothstep(.0,.089,length(vec2(.164*(x-.84),p.y+.061))));
            }else{
              // A negative height marks the copy held by its lower edge.
              float rest=1.-smoothstep(.043,.178,abs(cityPageXY.w));
              vec2 support=cityPageXY.w<0.?vec2(.112,-.124):vec2(.136,.007);
              shade-=.358*(1.-smoothstep(.0,.094,length((p-support)*vec2(1.3,.81))));
              shade-=.477*rest*(1.-smoothstep(.0,.112,length(p-vec2(cityPageXY.z,-.069))));
            }
            diffuseColor.rgb=texture2D(cityPress,citySheet.xy).rgb*max(.24,shade);
          }
        `);
      };
    }
    const mesh=new InstancedMesh(geometry,material,count);
    mesh.layers.mask=group.layers.mask;
    mesh.name=key;mesh.count=0;mesh.visible=false;mesh.frustumCulled=false;
    mesh.userData.page=frame;
    batches[key]=[mesh];group.add(mesh);
  }
  return {
    print:(slot,page)=>printSpread(press,slot,page),
    dispose:()=>press?.dispose()
  };
}
