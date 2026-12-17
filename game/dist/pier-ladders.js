import * as THREE from './vendor/three.module.min.js';

// Fit a straight run of rungs against a face of the surveyed deck.
// Test both normals, since a pier outline can wind in either direction.
export function laddersFor(pier,level,deckAt,land){
  const top=pier.y+.035;
  if(top-level<1 || top-level>5.5)return [];
  const ladders=[],ring=pier.rings[0];
  const faces=ring.map(([x,z],i)=>{
    const [ex,ez]=ring[(i+1)%ring.length];
    return {x,z,ex,ez,span:Math.hypot(ex-x,ez-z)};
  });
  // Give a long landing priority over short returns at its corners.
  faces.sort((a,b)=>b.span-a.span);
  for(const {x,z,ex,ez,span} of faces){
    if(span<3.5)continue;
    const tx=(ex-x)/span,tz=(ez-z)/span;
    const count=Math.ceil(span/26);
    for(let i=0;i<count;i++){
      const d=(i+.5)*span/count;
      const a=x+d*tx,b=z+d*tz;
      if(ladders.some(l=>(a-l.x)**2+(b-l.z)**2<64))continue;
      for(const side of [-1,1]){
        const nx=-side*tz,nz=side*tx;
        const dry=(along,out)=>deckAt(a+tx*along+nx*out,b+tz*along+nz*out);
        if(dry(0,-.82)!==pier || dry(.44,-.5)!==pier || dry(-.44,-.5)!==pier ||
           dry(0,.48) || dry(0,1.7) || dry(-.44,.5) || dry(.44,.5) ||
           land(a+nx*.5,b+nz*.5) || land(a+nx*2,b+nz*2))continue;
        ladders.push({x:a,z:b,nx,nz,top});
        break;
      }
    }
  }
  return ladders;
}

export function createPierLadders(group,level,deckAt,land){
  let mesh=null,last='';
  const rails=new THREE.CylinderGeometry(1,1,1,8);
  const finish=new THREE.MeshStandardMaterial({roughness:.53,metalness:.28});
  const on=pier=>pier.ladders??=laddersFor(pier,level,deckAt,land);
  function nearest(x,z){
    const pier=deckAt(x,z);
    if(!pier)return null;
    let closest=null,best=Infinity;
    for(const item of on(pier)){
      const d=(item.x-x)**2+(item.z-z)**2;
      if(d<best){best=d;closest=item;}
    }
    return closest;
  }
  function update(focus,nearby){
    const x=Math.floor(focus.x/64),z=Math.floor(focus.z/64);
    const id=x+','+z;
    if(last===id)return;
    last=id;
    const sites=[];
    for(const p of nearby(focus)){
      for(const l of on(p))if(Math.hypot(l.x-focus.x,l.z-focus.z)<200)sites.push(l);
    }
    if(!sites.length){if(mesh)mesh.visible=false;return;}
    const amount=sites.length*38;
    if(!mesh || mesh.instanceMatrix.count<amount){
      if(mesh){group.remove(mesh);mesh.dispose();}
      mesh=new THREE.InstancedMesh(rails,finish,amount);
      mesh.name='Pier access ladders';group.add(mesh);
    }
    mesh.visible=true;mesh.count=0;
    const up=new THREE.Vector3(0,1,0),part=new THREE.Object3D(),dir=new THREE.Vector3();
    const paint=new THREE.Color(0xf4a620),iron=new THREE.Color(0x697873);
    for(const l of sites){
      const foot=level-.92;
      const bar=(s,y,f,t,h,g,r=.028,color=paint)=>{
        const mid=(s+t)/2,out=(f+g)/2;
        part.position.set(l.x-l.nz*mid+l.nx*out,(y+h)/2,l.z+l.nx*mid+l.nz*out);
        dir.set(-l.nz*(t-s)+l.nx*(g-f),h-y,l.nx*(t-s)+l.nz*(g-f));
        part.scale.set(r,dir.length(),r);
        part.quaternion.setFromUnitVectors(up,dir.normalize());
        part.updateMatrix();
        mesh.setMatrixAt(mesh.count,part.matrix);mesh.setColorAt(mesh.count++,color);
      };
      for(const side of [-.34,.34]){
        bar(side,foot,.15,side,l.top+.76,.15,.037);
        bar(side,l.top+.76,.15,side,l.top+.86,-.02,.037);
        bar(side,l.top+.86,-.02,side,l.top+.76,-.31,.037);
        bar(side,l.top+.76,-.31,side,l.top,-.37,.037);
        bar(side,l.top-.24,.15,side,l.top-.24,-.08,.033,iron);
      }
      for(let h=l.top-.18;h>foot;h-=.29)bar(-.34,h,.15,.34,h,.15,.023,h>level+.2?paint:iron);
    }
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();
  }
  return {nearest,update,invalidate(){last='';},dispose(){
    if(mesh){group.remove(mesh);mesh.dispose();}rails.dispose();finish.dispose();
  }};
}
