import {Mesh,Raycaster} from './vendor/three.module.min.js';

// There are just eight birds. Test the exact posed triangles, including
// the moving wing tips. A cached flock-wide bounding sphere would be
// wrong once a bird takes off or drops away from its companions.
export function birdContacts(meshes,count,material,gull){
  const ray=new Raycaster(),probe=new Mesh(meshes.body.geometry,material);
  const hits=[],poses=Array.from({length:count},()=>({ready:false,fall:null}));
  function cast(from,direction,reach){
    if(!meshes.body.visible || reach<=0)return null;
    ray.set(from,direction);
    ray.near=0;ray.far=reach;
    let nearest=null;
    for(let i=0;i<count;i++){
      const p=poses[i];
      if(!p.ready || p.fall)continue;
      const dx=p.x-from.x,dy=p.y-from.y,dz=p.z-from.z;
      const along=dx*direction.x+dy*direction.y+dz*direction.z;
      if(along<-.9 || along>ray.far+.9 || dx*dx+dy*dy+dz*dz-along*along>.85)continue;
      for(const mesh of Object.values(meshes)){
        mesh.getMatrixAt(i,probe.matrixWorld);probe.geometry=mesh.geometry;
        hits.length=0;
        probe.raycast(ray,hits);
        for(const hit of hits){
          if(hit.distance>=ray.far)continue;
          ray.far=hit.distance;
          nearest={bird:p,gull,index:i,distance:hit.distance};
        }
      }
    }
    hits.length=0;
    return nearest;
  }
  function track(i,dt,x,y,z,yaw,bank,flight){
    const p=poses[i];
    if(p.fall)return;
    if(p.ready && dt>0){
      const vx=(x-p.x)/dt,vy=(y-p.y)/dt,vz=(z-p.z)/dt;
      const f=Math.min(1,11/Math.max(.001,Math.hypot(vx,vy,vz)));
      p.vx=f*vx;p.vy=f*vy;p.vz=f*vz;
    }
    p.x=x;p.y=y;p.z=z;p.yaw=yaw;p.bank=bank;p.flight=flight;p.ready=true;
  }
  function reset(x,z){
    for(const p of poses){
      if(p.fall && (x-p.x)**2+(z-p.z)**2<68*68)continue;
      p.ready=false;p.fall=null;p.vx=p.vy=p.vz=0;
    }
  }
  return {poses,track,cast,reset};
}

export function strikeBird(hit,direction){
  const p=hit?.bird;
  if(!p?.ready || p.fall)return false;
  const spin=direction.x*Math.cos(p.yaw)-direction.z*Math.sin(p.yaw);
  p.fall={vx:(p.vx||0)*.66+direction.x*1.13,vy:(p.vy||0)*.46+.87+direction.y*.53,
    vz:(p.vz||0)*.66+direction.z*1.13,side:spin<0?-1:1,age:0,gull:hit.gull};
  return true;
}

export function settleBird(p,dt,heightAt,water){
  const f=p.fall;
  for(let left=Math.min(dt,3);left>0;left-=1/90){
    const step=Math.min(1/90,left);
    f.age+=step;
    p.bank+=(f.side*1.41-p.bank)*(1-Math.exp(-6.8*step));
    p.yaw+=step*f.side*(f.rest ? 0:1.35);
    p.flight*=Math.exp(-step*5.3);
    if(f.rest){
      if(f.water)p.y=Math.max(-.8,p.y-step*.12);
      else break;
      continue;
    }
    f.vy-=9.81*step;
    p.x+=f.vx*step;p.z+=f.vz*step;p.y+=f.vy*step;
    const floor=heightAt(p.x,p.z)+(f.gull ? .129:.079);
    if(p.y<=floor && f.vy<0){
      p.y=floor;
      f.water=water?.(p.x,p.z);
      if(f.vy<-2.3 && !f.water){
        f.vy*=-.13;f.vx*=.32;f.vz*=.32;
      }else f.rest=true;
    }
  }
}
