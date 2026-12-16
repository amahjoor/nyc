// Find a clear sidewalk on the selected street. Keep the view along its
// tangent and leave a short walk in front and camera clearance behind.
// The simulation checks the final choices against the loaded colliders.
export function sidewalkArrivals(streets,target,place){
  const dx=Math.sin(target.angle),dz=Math.cos(target.angle);
  const nearby=p=>Math.hypot(p.x-target.x,p.z-target.z)<44;
  const clutter=[...streets.lamps().filter(nearby),...streets.trees().filter(nearby)];
  const candidates=[];
  for(const run of streets.walks()){
    if(run.stair || run.plaza || run.length<6)continue;
    for(let i=0;i<run.points.length-1;i++){
      const [ax,az]=run.points[i],[bx,bz]=run.points[i+1];
      const [nx,nz]=run.normals[i];
      const length=Math.hypot(bx-ax,bz-az);
      if(length<.5)continue;
      const ux=(bx-ax)/length,uz=(bz-az)/length,along=ux*dx+uz*dz;
      if(Math.abs(along)<.94)continue;
      const clamp=s=>Math.max(0,Math.min(s,length));
      const near=clamp((target.x-ax)*ux+(target.z-az)*uz);
      if(Math.hypot(ax+near*ux-target.x,az+near*uz-target.z)>24)continue;
      const sign=Math.sign(along),tx=ux*sign,tz=uz*sign;
      const stops=new Set([0,2.7,-2.7,5.4,-5.4,8.1,-8.1].map(s=>clamp(near+s)));
      for(const s of stops){
        const cx=ax+ux*s,cz=az+uz*s;
        if(streets.surfaceAt(cx+.48*nx,cz+.48*nz)!=='road')continue;
        for(const inset of [2.18,1.66,1.19]){
          const x=cx-inset*nx,z=cz-inset*nz;
          const lane=(u,v=0)=>streets.surfaceAt(x+tx*u+nx*v,z+tz*u+nz*v)==='sidewalk';
          if(!lane(0) || !lane(0,-.64) || !lane(0,.57) || !lane(-2.2) || !lane(2.2))continue;
          const dist=Math.hypot(x-target.x,z-target.z);
          if(dist>26 || clutter.some(p=>Math.hypot(x-p.x,z-p.z)<1.24))continue;
          const blocked=clutter.some(p=>{
            const a=(p.x-x)*tx+(p.z-z)*tz;
            return a> -5 && a<4 && Math.abs((p.x-x)*nx+(p.z-z)*nz)<.85;
          });
          const score=dist+.6*Math.hypot(x-place.x,z-place.z)+10*(1-Math.abs(along))+
            (blocked?10:0)+(!lane(-4.5)?6:0)+(!lane(4.3)?3:0)+(2.18-inset)*2;
          candidates.push({x,z,angle:Math.atan2(tx,tz),score});
        }
      }
    }
  }
  return candidates.sort((a,b)=>a.score-b.score).slice(0,16);
}

// Friends all get the same best sidewalk from the survey. While the camera is
// high, let the first player keep it. Later arrivals take clear spots beside
// them, then the next row along the pavement. No change if the block is full.
export function meetupSpot(sim, streets, peers, ownId, returning=false) {
  const p=sim.player;
  if(!streets || !peers.length || p.mode!=='walk' || sim.room || sim.seat)return null;
  const nearby=peers.filter(q=>Math.abs(q.y-p.y)<1.6 && Math.hypot(q.x-p.x,q.z-p.z)<9);
  const overlap=nearby.filter(q=>Math.hypot(q.x-p.x,q.z-p.z)<1.1);
  if(!overlap.length)return null;
  // Several arrivals can see one another before any new positions are sent.
  // Count people still at the starting point, reserving a space for each.
  const ahead=overlap.filter(q=>q.onlinePeer<ownId).length;
  if(!returning && !ahead)return null;
  let skip=Math.max(0,ahead-1);
  const dx=Math.sin(p.angle), dz=Math.cos(p.angle);
  for(const along of [0,1,-1,2,-2,3,-3])for(const across of [1,-1,0,2,-2]){
    if(!along&&!across)continue;
    const x=p.x+1.65*(across*dz+along*dx), z=p.z+1.65*(along*dz-across*dx);
    if(nearby.some(q=>Math.hypot(q.x-x,q.z-z)<1.3))continue;
    if(streets.surfaceAt(x,z)!=='sidewalk' || streets.surfaceAt(x+.42*dz,z-.42*dx)!=='sidewalk' ||
       streets.surfaceAt(x-.42*dz,z+.42*dx)!=='sidewalk')continue;
    if(sim.isBlocked(x,z,.55)||sim._nearCar(x,z,.55)||sim.city.waterColumn?.(x,z))continue;
    if(sim.nearbyPeople?.({x,y:p.y,z},1)?.some(q=>!q.gone && Math.hypot(q.x-x,q.z-z)<.9))continue;
    if(skip--<=0)return {x,z};
  }
  return null;
}
