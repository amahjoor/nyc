// Fit the webbing in the figure worker, in the same space as the clothes.
// The viewer need only pose the resulting contact points. Dimensions are
// relative to a 1.76 m figure, with Y measured from the shoulder.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));

// Intersect each garment at the strap's actual width coordinate. The
// convex arc above the shoulder runs from the shoulder blade to the chest.
// Each hit carries the same blend of joints as the cloth under the webbing.
const angles=[-1.51,-1.04,-.55,-.055,.44,.91,1.29].map(t=>[Math.cos(t),Math.sin(t)]);
function shoulderArc(parts,x,cy,cz,scale){
  const hits=Array(angles.length).fill(null);
  for(const mesh of parts){
    if(mesh.kind!=='skin' && mesh.slot!=='top')continue;
    const {position:p,index}=mesh;
    const segment=[];
    for(let i=0;i<index.length;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2];
      const ax=p[3*a]>x,bx=p[3*b]>x;
      if(ax===bx && bx===(p[3*c]>x))continue;
      if(Math.max(p[a*3+1],p[b*3+1],p[c*3+1])<cy)continue;
      segment.length=0;
      for(let j=0;j<3;j++){
        const u=index[i+j],v=index[i+((j+1)%3)];
        if((p[3*u]>x)===(p[3*v]>x))continue;
        const t=(x-p[3*u])/(p[3*v]-p[3*u]);
        const y=p[3*u+1]*(1-t)+p[3*v+1]*t-cy;
        const z=p[3*u+2]*(1-t)+p[3*v+2]*t-cz;
        segment.push({u,v,t,y,z});
      }
      const [start,end]=segment,dy=end.y-start.y,dz=end.z-start.z;
      for(let k=0;k<angles.length;k++){
        const [uy,uz]=angles[k],det=dy*uz-dz*uy;
        if(Math.abs(det)<1e-8)continue;
        const t=(start.z*uy-start.y*uz)/det;
        if(t<0 || t>1)continue;
        const y=start.y+t*dy,z=start.z+t*dz;
        const reach=uy*y+uz*z;
        if(reach<.046*scale || reach>.218*scale || y>.182*scale || (hits[k] && reach<=hits[k].reach))continue;
        hits[k]={start,end,t,reach,mesh};
      }
    }
  }
  return hits.map((hit,i)=>{
    if(!hit)return null;
    const {start,end,t,reach,mesh}=hit;
    const weights=new Map();
    for(const [edge,w] of [[start,1-t],[end,t]]){
      for(const [v,m] of [[edge.u,1-edge.t],[edge.v,edge.t]]){
        for(let j=v*4;j<v*4+4;j++){
          const bone=mesh.skinIndex[j],weight=mesh.skinWeight[j]*w*m;
          if(weight)weights.set(bone,(weights.get(bone)||0)+weight);
        }
      }
    }
    const joints=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,3);
    const sum=joints.reduce((a,p)=>a+p[1],0);
    const [dy,dz]=angles[i],radius=reach+.009*scale;
    return {point:[x,cy+dy*radius,cz+dz*radius],joints:joints.map(([b,w])=>[b,w/sum])};
  });
}

export function bagFit({pieces,rig}){
  const at=key=>rig.bind[rig.index.get(key)].p;
  const scale=rig.height/1.76,arm=at('upperarm_l'),width=arm[0]/scale;
  const shoulder=clamp(width*.696,.1,.145);
  const top=arm[1],middle=arm[2]/scale;
  const point=(x,y,z)=>[x*scale,top+y*scale,z*scale];
  const chest=rig.index.get('spine_03');
  const back=[];
  // Sample both sides of the actual worn layers, including jacket fronts.
  // Omit elevated hoods, the neck and the inside of the sleeves.
  const cols=13,rows=10,depth=new Float32Array(cols*rows).fill(-1);

  for(const piece of pieces){
    if(piece.kind!=='skin' && piece.slot!=='top')continue;
    const p=piece.position;
    const used=new Uint8Array(p.length/3);
    for(const id of piece.index){
      if(used[id])continue;
      used[id]=1;
      const x=p[3*id]/scale,y=(p[3*id+1]-top)/scale,z=p[3*id+2]/scale;
      const side=Math.abs(x);
      if(y<-.38 || y>.115 || side>width+.01)continue;
      if(side<.1 && y<-.025 && z<middle)back.push(z);
      if(z<middle || y>.042)continue;
      const c=clamp(Math.round(x/.026)+6,0,cols-1),r=clamp(Math.round(-y/.04),0,rows-1);
      depth[r*cols+c]=Math.max(depth[r*cols+c],z);
    }
  }
  back.sort((a,b)=>a-b);
  const rear=clamp(back[Math.floor(back.length*.035)]??-.102,-.207,-.055);
  const arms=[-1,1].map(sign=>shoulderArc(pieces,sign*scale*shoulder,top-.064*scale,arm[2],scale));
  function front(x,y){
    const col=clamp(6+Math.round(x/.026),0,cols-1),row=Math.round(-y/.04);
    let max=middle+.077;
    for(let i=Math.max(0,row-1);i<=Math.min(rows-1,row+1);i++){
      for(let j=Math.max(0,col-1);j<=Math.min(cols-1,col+1);j++){
        const z=depth[i*cols+j]-.005*Math.abs(i-row)-.004*Math.abs(j-col);
        max=Math.max(max,z);
      }
    }
    return clamp(max+.012,.092,.252);
  }
  function harness(sign,across){
    const x=shoulder*sign,exit=across?-sign:sign,side=exit*clamp(width*1.04,.17,.213);
    const route=arms[sign>0?1:0].map((hit,i)=>{
      const [dy,dz]=angles[i];
      return hit?.point || point(x,.143*dy-.064,middle+.14*dz);
    });
    for(let i=1;i<=5;i++){
      const u=i/5;
      const a=across?x+(side*.69-x)*u:x+(side*.76-x)*u*u;
      const y=-.009-u*(across?.272:.218);
      route.push(point(a,y,front(a,y)));
    }
    // Bring the strap around the ribcage, below the moving upper arm.
    const y=across?-.31:-.26;
    route.push(point(side*.93,y,front(side*.85,y)-.037),
      point(side*1.016,y-.018,middle+.036),
      point(side,y-.028,rear+.054));
    return route;
  }
  const joints=arms.map(arc=>arc.map(hit=>hit?.joints));
  return {scale,chest,joints,base:point(0,0,rear),left:point(.3,0,rear),up:point(0,.3,rear),
    harness:[harness(-1,false),harness(1,false)],sling:harness(-1,true)};
}
