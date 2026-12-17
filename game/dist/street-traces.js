import {BufferGeometry,Float32BufferAttribute,InstancedMesh,MeshStandardMaterial,
  Object3D,Vector3,DynamicDrawUsage,DoubleSide} from './vendor/three.module.min.js';

export const TRACE_LIMIT=36;
const up=new Vector3(0,1,0);
function spots(){
  const positions=[],colors=[];
  const vertex=(x,z,k)=>{
    positions.push(x,0,z);
    colors.push(.106*k,.004*k,.003*k);
  };
  function stain(x,z,r,w,n){
    for(let i=0;i<n;i++){
      vertex(x,z,.43);
      for(const j of [i+1,i]){
        const a=j*Math.PI*2/n,edge=1+.12*Math.cos(5*a)+.133*Math.sin(3*a)+.043*Math.sin(13*a);
        vertex(x+r*edge*Math.cos(a),z+w*edge*Math.sin(a),.96);
      }
    }
  }
  stain(0,0,1,.72,44);
  stain(.51,.48,.27,.42,17);
  stain(-.71,.27,.39,.28,14);
  for(let i=0;i<10;i++){
    const a=i*2.41,r=1.11+.073*i,s=.022+.047*Math.cos(4*a)**2;
    stain(r*Math.cos(a),.75*r*Math.sin(a),s,s*.82,7);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

function joint(wound){
  const suffix=wound?.side<0?'_r':'_l';
  switch(wound?.region){
    case 'head':return 'Head';
    case 'thigh':return 'thigh'+suffix;
    case 'shin':case 'knee':return 'calf'+suffix;
    case 'foot':return 'foot'+suffix;
    case 'arm':return 'lowerarm'+suffix;
    case 'hand':return 'hand'+suffix;
    case 'gut':return 'spine_01';
    default:return 'spine_03';
  }
}

// A settled wound leaves a mark at the contact point, independent of
// what happens to the actor later. Allocate only on the first contact.
export function streetTraces(scene,roomLayer,contact){
  const traces=[],sources=new Map(),anchor=new Vector3(),normal=new Vector3(),pose=new Object3D();
  let mesh,next=0,clock=0,world=null;
  function add(actor,sim,floor,now){
    const wound=actor.wound;
    const point=contact(actor,joint(wound),anchor);
    const x=point?anchor.x:actor.x,z=point?anchor.z:actor.z;
    if(!Number.isFinite(x+z+floor) || point && Math.abs(anchor.y-floor)>.69)return;
    const key=actor.sceneId || actor.shotOwner || actor.contactActor || actor;
    const last=sources.get(key);
    if(last){
      last.seen=now;
      if(now-last.at<1.7 || Math.hypot(x-last.x,z-last.z)<.55 || last.count>=4)return;
    }
    const indoors=actor.room || actor.visit?.view || actor.floor!=null && !actor.pedestrian;
    const sample=(a,b)=>sim._sampleSurface?.(a,b,{referenceHeight:floor,mode:'walk'})?.elevation ?? floor;
    const ground=indoors?floor:sample(x,z);
    if(Math.abs(ground-floor)>.21)return;
    const height=(a,b)=>Math.max(-.035,Math.min(.035,ground-sample(a,b)));
    if(indoors)normal.copy(up);
    else normal.set(height(x+.18,z),.18,height(x,z+.18)).normalize();
    const seed=Math.abs(Math.sin(8*x+5*z+now));
    const size=(actor.dead ? .29 : actor.wounds>1 ? .21 : .15)*(.87+.26*seed);
    const trace={x,y:ground+.012,z,at:now,seen:now,normal:normal.clone(),angle:seed*6.28,size,count:(last?.count||0)+1};
    sources.set(key,trace);
    traces.push(trace);
    if(traces.length>TRACE_LIMIT)traces.shift();
  }
  function update(sim,visible,people,extras,officers,down){
    const now=sim.elapsed;
    if(sim!==world || clock>now){
      traces.length=0;sources.clear();next=0;world=sim;
    }
    clock=now;
    if(mesh)mesh.visible=false;
    if(!visible)return;
    if(now>=next){
      next=now+.21;
      for(const group of [people,extras,officers,down])for(const actor of group||[]){
        if(!actor || !(actor.wound || actor.wounds) || actor.gone || actor.vehicleSeat || actor.sitting)continue;
        const fall=actor.reaction;
        if(fall ? !fall.fall || !fall.grounded || fall.angle<1.46 || fall.recover>.05 :
          !(actor.dead || actor.clip==='lying'))continue;
        if(Math.abs(actor.x-sim.player.x)>44 || Math.abs(actor.z-sim.player.z)>44)continue;
        add(actor,sim,actor.room?.floor??actor.visit?.view?.floor??actor.floor??actor.y,now);
      }
      for(const [key,t] of sources)if(now-t.seen>5)sources.delete(key);
    }
    if(!traces.length)return;
    if(!mesh){
      mesh=new InstancedMesh(spots(),new MeshStandardMaterial({vertexColors:true,roughness:.47,side:DoubleSide,
        polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),TRACE_LIMIT);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.name='Street traces';
      mesh.receiveShadow=true;
      mesh.frustumCulled=false;
      mesh.layers.enable(roomLayer);
      scene.add(mesh);
    }
    mesh.count=0;
    for(let i=traces.length-1;i>=0;i--){
      const t=traces[i],age=now-t.at,distance=Math.hypot(t.x-sim.player.x,t.z-sim.player.z);
      if(now-t.seen>52 || distance>115){traces.splice(i,1);continue;}
      if(distance>49)continue;
      const s=t.size*Math.min(1,.24+Math.sqrt(age*.24))*Math.min(1,(52-now+t.seen)/7);
      pose.position.set(t.x,t.y,t.z);
      pose.quaternion.setFromUnitVectors(up,t.normal);
      pose.rotateY(t.angle);pose.scale.set(s,1,s);pose.updateMatrix();
      mesh.setMatrixAt(mesh.count++,pose.matrix);
    }
    mesh.visible=mesh.count>0;
    if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;
  }
  return {update};
}
