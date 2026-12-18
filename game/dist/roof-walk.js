// The top of a surveyed building can include several terraces below the
// reported height. Reuse the triangles already kept for terrain updates.
// Keep references weak and build a list of faces only on the first visit.
const roofs=new WeakMap();
const normal={x:0,y:1,z:0};
export function registerRoofs({buildings,positions,anchors}){
  if(!buildings?.length)return;
  const features=new Map();
  for(const anchor of anchors)features.set(anchor.featureId,{anchor,positions});
  for(const building of buildings){
    const item=features.get(building.featureId);
    if(item)roofs.set(building,item);
  }
}

function topFaces({anchor,positions:p}){
  const faces=[];
  for(let k=anchor.start*3;k<anchor.end*3;k+=9){
    const x=p[k],z=p[k+2],u=p[k+3]-x,v=p[k+5]-z,r=p[k+6]-x,s=p[k+8]-z;
    const det=u*s-v*r;
    // With world Y up the XZ winding of a roof is negative.
    if(det>=-.00001)continue;
    const dy=p[k+4]-p[k+1],ey=p[k+7]-p[k+1];
    const gx=(dy*s-ey*v)/det,gz=(ey*u-dy*r)/det;
    faces.push({k,x,z,u,v,r,s,det,walk:gx*gx+gz*gz<.36,
      x0:x+Math.min(0,u,r)-.0001,x1:x+Math.max(0,u,r)+.0001,
      z0:z+Math.min(0,v,s)-.0001,z1:z+Math.max(0,v,s)+.0001});
  }
  return faces;
}

// Include steep roof planes as obstacles. Never put feet through an attic
// onto a lower triangle, or treat a gap between two wings as a flat deck.
export function roofAt(building,x,z,solid=false){
  const model=roofs.get(building);
  if(!model)return null;
  const p=model.positions;
  let top=-Infinity,walk=false;
  for(const f of model.faces??=topFaces(model)){
    if(x<f.x0||x>f.x1||z<f.z0||z>f.z1)continue;
    const a=((x-f.x)*f.s-(z-f.z)*f.r)/f.det;
    if(a<-.00001 || a>1.00001)continue;
    const b=((z-f.z)*f.u-(x-f.x)*f.v)/f.det;
    if(b<-.00001 || a+b>1.00001)continue;
    const y=p[f.k+1]*(1-a-b)+p[f.k+4]*a+p[f.k+7]*b;
    if(y>top){top=y;walk=f.walk;}
  }
  return top!==-Infinity && (walk||solid)?top:null;
}

export function roofSurface(index,x,z,feet){
  if(!index?.count || !Number.isFinite(feet))return null;
  let top=null;
  for(const row of index.cell(Math.floor(x/index.size),Math.floor(z/index.size))||[]){
    if(x<row.minX || x>row.maxX || z<row.minZ || z>row.maxZ)continue;
    const model=roofs.get(row.building);
    if(!model || feet<model.anchor.elevation+1.15)continue;
    const y=roofAt(row.building,x,z);
    if(y!==null && y<=feet+.17 && (top===null || y>top))top=y;
  }
  return top===null?null:{elevation:top,normal,kind:'roof'};
}

const ring=Array.from({length:12},(_,i)=>[Math.cos(Math.PI*i/6),Math.sin(Math.PI*i/6)]);
// A circle test against the footprint normally ejects someone anywhere
// inside it. On top, let the feet cross a roof edge, but slide around
// projecting penthouses and neighbouring roof sections above step height.
export function roofContact(building,x,z,radius,feet,wall,previous){
  const ref=roofs.get(building);
  if(!ref || feet<ref.anchor.elevation+1.15)return wall;
  const center=roofAt(building,x,z,true);
  if(center!==null && center>feet+.17){
    // A narrow raised face can fall between two perimeter tests. Never
    // expel a walker already on a lower terrace through the street wall.
    if(previous){
      const dx=previous.x-x,dz=previous.z-z,step=Math.hypot(dx,dz);
      const y=step>.00001?roofAt(building,previous.x,previous.z,true):null;
      if(y!==null && y<=feet+.17)return {nx:dx/step,nz:dz/step,depth:step};
    }
    return wall;
  }
  let any=center!==null,nx=0,nz=0,hits=0;
  for(const [dx,dz] of ring){
    const y=roofAt(building,x+radius*dx,z+radius*dz,true);
    if(y===null)continue;
    any=true;
    if(y>feet+.17){nx-=dx;nz-=dz;hits++;}
  }
  if(!any)return wall;
  if(!hits)return null;
  if(center===null)return wall;
  const length=Math.hypot(nx,nz);
  if(length<.001)return wall;
  nx/=length;nz/=length;
  let lo=0,hi=radius;
  for(let i=0;i<6;i++){
    const mid=(lo+hi)/2,y=roofAt(building,x-nx*mid,z-nz*mid,true);
    if(y!==null && y>feet+.17)hi=mid;
    else lo=mid;
  }
  return {nx,nz,depth:radius-lo};
}
