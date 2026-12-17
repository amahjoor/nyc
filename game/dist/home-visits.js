// Addresses are street coordinates for route guidance. Admission always
// checks the unit's room ID, including its level, against the current keys.
export function availableHomes(housing,keys,player,active){
  if(!housing || !keys?.homes?.size || !player)return [];
  const places=[];
  for(const id of keys.homes.keys()){
    const home=housing.byId.get(id);
    if(!home)continue;
    const distance=active?.home===home?0:1+Math.hypot(home.x-player.x,home.z-player.z);
    places.push({id:'home-'+id+'-0',name:home.name,kind:'residence',
      x:home.x+home.nx*1.25,z:home.z+home.nz*1.25,distance});
  }
  return places.sort((a,b)=>a.distance-b.distance || a.name.localeCompare(b.name));
}

export function restoreHomeVisit(saved){
  const p=saved.place;
  if(p?.kind!=='residence' || typeof p.id!=='string' || !/^home-[\w-]{1,65}-0$/.test(p.id) ||
     typeof p.name!=='string' || !p.name.trim() || !Number.isFinite(p.x) || !Number.isFinite(p.z))return null;
  // Recheck access at the intercom on reload. A save never grants entry.
  return {kind:'home',place:{id:p.id,kind:'residence',x:p.x,z:p.z,name:p.name.slice(0,100)},
    wait:Number.isFinite(saved.wait)?Math.max(0,Math.min(45,saved.wait)):12};
}
export function homeReminder(plan,now){
  if(!plan || plan.kind!=='home')return '';
  if(plan.admitted)return plan.person.name+' is visiting.';
  if(plan.wait>0)return plan.person.name+' is on the way to '+plan.place.name+'.';
  return now.roomId===plan.place.id?plan.person.name+' is downstairs. Buzz them in.':
    'Go inside '+plan.place.name+' to let '+plan.person.name+' in.';
}
