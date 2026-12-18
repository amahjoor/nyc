import * as THREE from './vendor/three.module.min.js';
import {CAR_FLOOR,PLATFORM_ROWS} from './subway-seating.js';
import {GATE_Z,PLATFORM_EDGE,TRACK_FLOOR} from './subway-service.js';

// Ambient contact survives under a roof, where the street sun and its
// cascades cannot reach. Each batch moves in its own support frame.
function contactBatches(){
  const n=48,pixels=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const r=((x+.5)*2/n-1)**2+((y+.5)*2/n-1)**2;
    pixels[(y*n+x)*4+3]=Math.round(255*Math.max(0,1-r)**2.35);
  }
  const map=new THREE.DataTexture(pixels,n,n);
  map.minFilter=map.magFilter=THREE.LinearFilter;map.needsUpdate=true;
  const mat=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,opacity:.53});
  const disk=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const matrix=new THREE.Matrix4(),size=new THREE.Vector3();
  function batch(parent,max){
    const mesh=new THREE.InstancedMesh(disk,mat,max);
    mesh.frustumCulled=false;mesh.name='Subway floor contacts';
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);mesh.count=0;
    parent.add(mesh);return mesh;
  }
  function shade(mesh,x,y,z,angle,w,d){
    if(mesh.count>=mesh.instanceMatrix.count)return;
    matrix.makeRotationY(angle).scale(size.set(w,1,d)).setPosition(x,y+.002,z);
    mesh.setMatrixAt(mesh.count++,matrix);
  }
  return {batch,shade,dispose(){map.dispose();mat.dispose();}};
}

export function hallContacts(parent){
  const {batch,shade}=contactBatches(),mesh=batch(parent,188);
  return (people,q,y,player,figures)=>{
    mesh.count=0;
    for(const a of people){
      if(figures && !figures.ready(a.member))continue;
      shade(mesh,a.localX,a.floor,a.localZ,a.localHeading,1.42,1.26);
      shade(mesh,a.localX,a.floor,a.localZ,a.localHeading,.44,.88);
    }
    if(player.grounded){
      const angle=player.angle-parent.rotation.y;
      shade(mesh,q.x,y,q.z,angle,1.48,1.35);
      shade(mesh,q.x,y,q.z,angle,.54,.94);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}

export function subwayContacts(station,train,gates){
  const {batch,shade,dispose}=contactBatches(),floor=batch(station,88),car=batch(train,128);
  function feet(aboard,x,z,a,seated){
    const hall=gates && z>-13.5 && z<-4.48;
    if(!aboard && (x<PLATFORM_EDGE+.56 || !hall && z<2.1))return;
    const mesh=aboard?car:floor,y=aboard?CAR_FLOOR:hall?gates.position.y:0;
    const s=Math.sin(a),c=Math.cos(a);
    const forward=seated?.4:.038;
    shade(mesh,x+s*forward,y,z+c*forward,a,1.14,seated?1.18:.92);
    for(const side of [-1,1]){
      const toe=seated?forward+.12+.047*side:forward;
      const reach=side*(seated?.141:.094);
      shade(mesh,x+c*reach+s*toe,y,z-s*reach+c*toe,a,.295,.57);
    }
  }

  function place(riders,journey,player,seat){
    car.count=floor.count=0;
    if(station.visible){
      if(gates?.visible)for(const side of [-1,1]){
        const y=gates.position.y;
        shade(floor,.715*side,y,GATE_Z,0,1.28,2.94);
        shade(floor,.715*side,y,GATE_Z,0,.88,2.48);
        shade(floor,1.39*side,y,GATE_Z,0,1.26,.57);
      }
      for(const {x,z} of PLATFORM_ROWS){
        shade(floor,x,0,z,0,1.44,4.13);
        for(const end of [-.794,.794])shade(floor,x,0,z+end,0,1,.56);
      }
      for(let z=4;z<=40;z+=6)shade(floor,2.75,0,z,0,1.21,1.27);
    }
    if(riders)for(const a of riders){
      if(a.act?.ready===false)continue;
      const {localX:x,localZ:z}=a;
      feet(a.aboard,x,z,a.localHeading,a.sitting);
      if(a.act?.score){
        shade(floor,x-.57,0,z,0,1.53,2.02);
        shade(floor,x-1.039,0,z,0,.85,1.34);
        shade(floor,x+.09,0,z+.747,0,1.02,.84);
        for(const sign of [-1,1])shade(floor,x+.528,0,z+sign*.83,0,1.06,.43);
      }
    }
    if(player?.grounded){
      const {x,z,aboard}=journey;
      if(journey.onTrack){
        const reach=journey.impact?Math.min(1,player.reaction.angle):0;
        shade(floor,x,TRACK_FLOOR,z,0,1.14,1+reach*1.68);
        // The sleeper crowns sit just above the ballast.
        shade(floor,x,TRACK_FLOOR+.066,z,0,.77,.57+reach*1.62);
      }else feet(aboard,x,z,player.angle-(aboard?train:station).rotation.y,seat?.weight>.5);
    }
    for(const mesh of [floor,car])if(mesh.count){
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  place();
  return {place,dispose};
}
