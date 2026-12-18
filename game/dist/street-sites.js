import {shared} from './gfx-common.js';
import {garagePlan} from './parking-plan.js';
import {parkingSite} from './site-physics.js';
import {buildParking} from './parking-model.js';
import {roomLocal} from './room.js';
import {inSite} from './site-fit.js';

// A drive-in garage or a school is too wide for a single shop window.
// The opening, physics and model have one lifetime. A furnished interior
// can only be crossed once all three have been installed.
function publish(sites){
  const zones=shared.uNycSites.value;
  const bounds=shared.uNycSiteBounds.value.set(Infinity,Infinity,-Infinity,-Infinity);
  let n=0;
  for(const {plan:f} of sites){
    const base=f.street-.23,high=f.floor+f.ceiling-.07;
    for(const part of f.parts){
      zones[2*n].set(part.x,base,part.z,part.width/2-.016);
      zones[2*n+1].set(part.nx,part.nz,high-base,part.depth-.04);
      n++;
    }
    bounds.x=Math.min(bounds.x,f.minX-.55);bounds.y=Math.min(bounds.y,f.minZ-.55);
    bounds.z=Math.max(bounds.z,f.maxX+.55);bounds.w=Math.max(bounds.w,f.maxZ+.55);
  }
  shared.uNycSiteCount.value=n;
}

// Only one operator can occupy a floor. Several trade licences may
// describe the same place. Keep the widest reachable hall in that case.
export function sitePlans(fronts,ground){
  const lots=new Map();
  for(const front of fronts){
    if(front.place.kind!=='parking')continue;
    const plan=garagePlan(front,fronts,ground);
    if(!plan)continue;
    const key=front.building.id??front.building;
    const previous=lots.get(key);
    if(!previous || previous.score<plan.score ||
      previous.score===plan.score && plan.id<previous.id)lots.set(key,plan);
  }
  return [...lots.values()];
}

export function createStreetSites(scene,sim,ground){
  const active=new Map();
  let source,plans=[],lastX=Infinity,lastZ=Infinity,revision,visible=false,building=false;
  const hides=(set,show)=>{for(const site of set)site.view.group.visible=show;};
  function update(fronts,p,on,version){
    const changed=source!==fronts || revision!==version;
    if(changed){
      source=fronts;revision=version;
      plans=sitePlans(fronts,ground);
    }
    if(!on){
      if(visible){hides(active.values(),false);publish([]);}
      visible=false;return;
    }
    if(changed || !visible || building || (p.x-lastX)**2+(p.z-lastZ)**2>25){
      lastX=p.x;lastZ=p.z;
      const want=[],kept=new Set();
      function offer(f,distance){
        const key=f.building.id??f.building;
        if(!kept.has(key)){want.push({f,key,distance});kept.add(key);}
      }
      // If a late address or new tile changes the fit, finish the visit
      // in the original room. Removing its floor under the car can fling
      // it through the rest of the building.
      for(const {plan:f} of active.values()){
        const {a,b}=roomLocal(f,sim.player.x,sim.player.z);
        if(inSite(f,a,b,5))offer(f,-1);
      }
      for(const f of plans){
        const key=f.building.id??f.building;
        const dist=Math.hypot(f.x-p.x,f.z-p.z)-(active.has(key)?9:0);
        if(dist<84)offer(f,dist);
      }
      want.sort((a,b)=>a.distance-b.distance);
      let remaining=shared.uNycSites.value.length/2;
      const ready=new Set();
      let edited=false,built=false;
      building=false;
      for(const {f,key} of want){
        if(f.parts.length>remaining)continue;
        const old=active.get(key),o=old?.plan;
        const fresh=!o || f.id!==o.id || Math.hypot(f.x-o.x,f.z-o.z)>.02 ||
          Math.abs(f.floor-o.floor)>.035 || f.width!==o.width || f.depth!==o.depth || f.joint!==o.joint;
        if(fresh){
          if(built){building=true;continue;}
          const site=parkingSite(f);
          site.view=buildParking(site);
          if(o?.id===f.id)Object.assign(site.gate,{open:old.gate.open,broken:old.gate.broken});
          if(old)old.view.dispose();
          active.set(key,site);scene.add(site.view.group);
          built=edited=true;
        }
        ready.add(key);remaining-=f.parts.length;
      }
      for(const [key,s] of active)if(!ready.has(key)){
        s.view.dispose();active.delete(key);edited=true;
      }
      if(edited)sim.sites.set(active.values());
      if(edited||!visible){publish(active.values());hides(active.values(),true);}
      visible=true;
    }
    for(const s of active.values())s.view.update();
  }
  return {update,dispose(){
    for(const s of active.values())s.view.dispose();
    active.clear();sim.sites.set([]);publish([]);
  }};
}
