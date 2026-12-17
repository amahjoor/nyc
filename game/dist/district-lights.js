// Cables span real facades on selected stretches of Mott, Bayard, Pell
// and Mulberry. Coordinates follow the bundled street centre lines.
import * as THREE from './vendor/three.module.min.js';
import {roomModel} from './room-model.js';

const runs=[
  ['mott',315,743,253,874,8],
  ['mott',253,874,222,945,5],
  ['mott',222,945,228,1000,3],
  ['bayard',184,842,253,874,4],
  ['bayard',253,874,319,905,4],
  ['pell',222,945,292,964,4],
  ['mulberry',245,711,301,593,6],
  ['mulberry',301,593,354,463,7],
  ['mulberry',354,463,393,332,6],
];

// Do not hang a wire across an intersection or an empty lot.
export function streetSpans(footprints,heightAt,focus){
  const out=[];
  if(!footprints?.at || focus.x<36 || focus.x>550 || focus.z<145 || focus.z>1190)return out;
  for(const [name,x0,z0,x1,z1,n] of runs){
    const dx=x1-x0,dz=z1-z0,len=Math.hypot(dx,dz),nx=-dz/len,nz=dx/len;
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,u=x0+dx*t,v=z0+dz*t;
      if((u-focus.x)**2+(v-focus.z)**2>144**2)continue;
      for(const shift of [0,2,-2,4,-4]){
        const x=u+dx*shift/len,z=v+dz*shift/len;
        if(footprints.at(x,z))continue;
        function wall(side){
          for(let d=2;d<=15;d+=.42){
            const a=x+d*side*nx,b=z+d*side*nz;
            const building=footprints.at(a,b);
            if(!building)continue;
            if(d<3.1 || building.height<9)return null;
            const y=heightAt(a,b);
            if(!Number.isFinite(y))return null;
            return [a,b,y+7.79+.13*(i%3)];
          }
          return null;
        }
        const left=wall(-1),right=wall(1);
        if(!left || !right || Math.abs(left[2]-right[2])>2.2)continue;
        out.push({id:name+'-'+x0+'-'+i,name,left,right});
        break;
      }
    }
  }
  return out;
}

const paper=1,lamp=2,iron=0x272729,gold=0xb78036;
function strand(m,{name,left,right,id}){
  const [x,z,y]=left,dx=right[0]-x,dz=right[1]-z,dy=right[2]-y;
  const len=Math.hypot(dx,dz),italy=name==='mulberry',sag=italy?1.19:1.03;
  const point=(t,lift=0)=>[x+dx*t,z+dz*t,y+dy*t+lift-4*t*(1-t)*sag];
  const n=Math.max(5,Math.round(len/(italy ? .63 : 2.05)));
  const palette=[0x288761,0xffedc9,0xc21b13],vary=Number(id.slice(-1));
  for(let i=0;i<n;i++){
    const t0=i/n,t=(i+.5)/n,t1=(i+1)/n;
    const [a,b,h]=point(t);
    m.rod(point(t0),point(t1),.014,iron,0,.014,5);
    if(italy){
      // A staggered strand of tricolour pennants over low incandescent bulbs.
      if((vary+i)%2===0){
        const u=point(t0+.08/n),v=point(t1-.08/n);
        m.quad(u,v,[a+.02,b,h-.406],[a-.02,b,h-.406],palette[i%3]);
      }
      const drop=.563+.123*Math.cos(4*Math.PI*t0);
      m.rod(point(t0,-drop),point(t1,-.563-.123*Math.cos(4*Math.PI*t1)),.011,iron,0,.011,4);
      const [aa,bb,hh]=point(t0,-.563-.123*Math.cos(4*Math.PI*t0));
      m.box(aa,bb,.056,.056,.111,hh-.106,iron);
      m.lathe(aa,bb,[[hh-.21,.011],[hh-.163,.055],[hh-.13,.052],[hh-.083,.021]],0xffcb79,lamp,6);
    }else{
      const drop=.51+.12*((i+vary)%3),mid=h-drop,r=name==='pell' ? .216 : .257;
      m.rod(point(t),[a,b,mid+r],.012,iron,0,.012,4);
      m.lathe(a,b,[[mid+r*.75,.088],[mid+r,.086]],gold,0,8);
      const profile=[];
      for(let k=-6;k<=6;k++){
        const f=k/6;
        profile.push([mid+f*r*.89,r*Math.sqrt(1-.81*f*f)*(k%2 ? .929 : 1)]);
      }
      m.lathe(a,b,profile,0xc62313,paper,10);
      m.lathe(a,b,[[mid-r,.082],[mid-r*.8,.094]],gold,0,8);
      m.lathe(a,b,[[mid-r-.216,.029],[mid-r-.079,.017],[mid-r-.054,.034],[mid-r,.013]],0x922810,0,6);
      m.lathe(a,b,[[mid-r-.062,.034],[mid-r-.018,.025]],gold,0,6);
    }
  }
}

export function streetDecorations(group,heightAt){
  let mesh,signature='';
  const material=new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide,roughness:.74});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float surfaceTile; varying float brightness;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nbrightness=surfaceTile;');
    shader.fragmentShader='varying float brightness;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
        if(brightness>.5)totalEmissiveRadiance+=diffuseColor.rgb*
          (brightness>1.5 ? vec3(1.)*(.82+4.4*uNycLights) : vec3(.65,1.5,.71)*(.59+2.34*uNycLights));`);
  };
  function clear(){
    if(mesh){mesh.geometry.dispose();mesh.removeFromParent();mesh=null;}
  }
  return {
    update(footprints,focus){
      const list=streetSpans(footprints,heightAt,focus);
      const key=list.map(v=>[v.id,...v.left,...v.right].join(',')).join('/');
      if(key===signature)return;
      signature=key;clear();
      if(!list.length)return;
      const model=roomModel({x:0,z:0,tx:1,tz:0,nx:0,nz:-1},0);
      for(const span of list)strand(model,span);
      mesh=new THREE.Mesh(model.buildGeometry(),material);mesh.name='Neighborhood lights';
      mesh.receiveShadow=true;
      group.add(mesh);
    },
    dispose(){clear();material.dispose();},
  };
}
