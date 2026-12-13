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
