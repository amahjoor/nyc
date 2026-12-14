import {MeshStandardMaterial,DoubleSide} from './vendor/three.module.min.js';
import {serviceTexture,fittingSheets,sheetOffset} from './service-art.js';
import {roomModel} from './room-model.js';
import {botanicalSheet,stem} from './cut-flowers.js';
import {bunch} from './flower-bunch.js';

function sleeve(m,rose){
  const paper=rose?0xc79a72:0x7a9a87;
  // The sheet curls around the stems, ending in a folded diagonal seam.
  const point=(i,r,y)=>{
    const phi=i*Math.PI/12;
    return [r*Math.cos(phi),r*Math.sin(phi),y];
  };
  const edge=(i,h=.0)=>{
    const flap=.027*Math.sin(i*Math.PI/12)+.023*Math.abs(i%12-6)/6;
    return point(i,.117+flap*.34+h,.183+flap);
  };
  for(let i=0;i<24;i++){
    m.quad(point(i,.027,.009),point(i+1,.027,.009),point(i+1,.039,.084),point(i,.039,.084),paper,3);
    m.quad(point(i,.039,.084),point(i+1,.039,.084),edge(i+1),edge(i),paper,3);
    const tissue=k=>point(k,.107+.014*Math.sin(k*1.38),.196+.011*Math.cos(k*1.3)+.011*(k%3));
    m.quad(point(i,.046,.123),point(i+1,.046,.123),tissue(i+1),tissue(i),0xffedd9,3);
    m.rod(edge(i),edge(i+1),.0019,0xf2dbbb,3,.0019,4);
  }
  for(const i of [2,14])m.quad(point(i-.12,.041,.085),point(i+1,.042,.085),edge(i+5,.004),edge(i,.003),paper,3);
}

// Local +Y points up the stems. The origin is the florist's grip, a little
// below the paper sleeve. Keep the tie in the same frame as the bouquet.
export function bouquet(key){
  const tulips=key==='tulips';
  const m=roomModel({x:0,z:0,tx:1,tz:0,nx:0,nz:-1},0,botanicalSheet);
  const n=tulips?9:12;
  for(let i=0;i<n;i++){
    const dx=.019*Math.sin(i*2.4),dz=.019*Math.cos(i*2.4),h=-.149+.017*Math.cos(i*3.337);
    stem(m,[dx,dz,h],[dx*.44,dz*.44,.059],.0045,i%2?0x507832:0x426637);
  }
  bunch(m,0,0,.026,.276,.126,tulips?-1:0,n,1.42,24,false,true);
  sleeve(m,!tulips);
  m.lathe(0,0,[[-.051,.025],[.027,.026]],0x496138,3,12,false);
  m.lathe(0,0,[[.074,.042],[.097,.052]],0x952c26,3,12,false);
  const geometry=m.buildGeometry();
  geometry.computeVertexNormals();
  const sheet=fittingSheets[botanicalSheet-sheetOffset];
  const material=new MeshStandardMaterial({vertexColors:true,roughness:.745,side:DoubleSide,map:serviceTexture(sheet)??null});
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #ifdef USE_MAP
      if(vMapUv.x>=0.)diffuseColor.rgb*=texture2D(map,vMapUv).rgb;
      #endif`);
  };
  return {geometry,material};
}
