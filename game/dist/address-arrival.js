// A geocoded lot can point at the middle of the building. Preserve a
// clear pin, but when it is occupied look for the public side of the
// building. All candidates are validated against the destination stream.
const project=(place,ax,az,bx,bz)=>{
  const dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
  if(length<.18)return null;
  const tx=dx/length,tz=dz/length;
  const u=Math.min(length,Math.max(0,(place.x-ax)*tx+(place.z-az)*tz));
  const x=ax+tx*u,z=az+tz*u;
  return {x,z,tx,tz,u,length,gap:Math.hypot(x-place.x,z-place.z)};
};

export function addressArrival(sim,pin,{streets,door}={}){
  const {x,z}=pin;
  if(sim._isReadyAt && !sim._isReadyAt(x,z,.29))return null;
  const b=sim.loadedBounds||sim.bounds;
  if(x<b.minX || x>b.maxX || z<b.minZ || z>b.maxZ)return null;
  const contact=sim._contact(x,z,.29);
  if(contact && ['water','loading','boundary'].includes(contact.kind))return null;
  const surface=(a,b)=>streets?.surfaceAt(a,b);
  const walkable=(a,b)=>['sidewalk','plaza','path'].includes(surface(a,b));
  const safe=(a,b,r)=>!sim.isBlocked(a,b,r) && !sim.city.waterColumn?.(a,b) &&
    sim._mappedLand(a,b,r) && sim._landscapeContact?.(a,b,r)?.kind!=='water';
  let best=null;
  const consider=(a,b,nx,nz,priority,face=false)=>{
    const gap=Math.hypot(a-x,b-z);
    if(gap>100 || gap+priority>=(best?.score??Infinity))return;
    const kind=surface(a,b);
    if(kind==='road' || kind==='stairs' || kind==='rail' || kind==='cycleway')return;
    let score=priority+gap+(walkable(a,b)?0:8);
    if(score>=(best?.score??Infinity) || !safe(a,b,.50))return;
    const dx=face?-nx:nz,dz=face?-nz:-nx;
    // Don't strand someone behind a wall or against the end of an alley.
    const open=(u,v)=>safe(a+u*.96,b+v*.96,.32);
    if(!(open(dx,dz)||open(-dx,-dz)||open(dz,-dx)||open(-dz,dx)))return;
    if(!safe(a-dx*2.36,b-dz*2.36,.265))score+=3;
    if(!best || score<best.score)best={x:a,z:b,score,angle:Math.atan2(dx,dz)};
  };
  if(door && Math.hypot(door.x-x,door.z-z)<56){
    const {nx,nz}=door;
    for(const shift of [0,.91,-.91,1.82,-1.82,3,-3])for(const inset of [2.27,1.58,3.2]){
      consider(door.x+nx*inset+nz*shift,door.z+nz*inset-nx*shift,nx,nz,
        -48+Math.abs(shift)*1.7+Math.abs(inset-2.27)*2,true);
    }
    if(best)return best;
  }
  const walls=[];
  const building=sim.footprints.at(x,z);
  if(building){
    const poly=building.polygon;
    for(let i=0;i<poly.length;i++){
      const segment=project(pin,...poly[i],...poly[(i+1)%poly.length]);
      if(segment && segment.gap<100)walls.push(segment);
    }
    walls.sort((a,b)=>a.gap-b.gap);
  }
  const walks=[];
  for(const run of streets?.walks?.()||[]){
    if(run.stair)continue;
    for(let i=0;i<run.points.length-1;i++){
      const p=project(pin,...run.points[i],...run.points[i+1]);
      if(!p || p.gap>102 || !run.normals?.[i])continue;
      walks.push({...p,normal:run.normals[i]});
    }
  }
  walks.sort((a,b)=>a.gap-b.gap);
  for(const {x:a,z:b,tx,tz,u,length,normal:[nx,nz]} of walks.slice(0,30)){
    // The curb normal faces the carriageway. Penalize crossings so a
    // slightly longer walk on the address's own block wins.
    const penalty=(x-a)*nx+(z-b)*nz>0?19:0;
    for(const shift of [0,1.35,-1.35,3,-3,5.4,-5.4]){
      if(u+shift<0 || u+shift>length)continue;
      for(const inset of [1.74,1.07,2.53]){
        const px=a+tx*shift-nx*inset,pz=b+tz*shift-nz*inset;
        if(walkable(px,pz))consider(px,pz,nx,nz,penalty);
      }
    }
  }
  for(const {x:a,z:b,tx,tz} of walls.slice(0,26)){
    for(const s of [-1,1])for(const inset of [1.71,2.58,1.09]){
      const nx=tz*s,nz=-tx*s;
      for(const shift of [0,-1.42,1.42,-3,3]){
        const px=a+nx*inset+tx*shift,pz=b+nz*inset+tz*shift;
        const street=walkable(px,pz) || surface(px+nx*2,pz+nz*2)==='road';
        consider(px,pz,nx,nz,street?1:22,true);
      }
    }
  }
  // Small obstacles often need only a single sidestep. Never search
  // arbitrary rings around a large building, which could land in its yard.
  if(!building && (!best || best.score>3)){
    for(const radius of [.92,1.63,2.47,3.6,5.1,6.8,9.4])for(let i=0;i<16;i++){
      const a=i*Math.PI/8,nx=Math.sin(a),nz=Math.cos(a);
      consider(x+nx*radius,z+nz*radius,nx,nz,2,true);
    }
  }
  return best;
}
