// Fit a denim apron to the worker's actual shirt in bind space. A cut
// across the shirt yields a set of line segments. Sample the outer surface
// in that plane and interpolate its rig weights so the bib moves with it.
function section(part,axis,at,origin) {
  const {index,position:p}=part, segments=[];
  const u=axis===1?0:1;
  for(let i=0;i<index.length;i+=3) {
    const v=index[i],w=index[i+1],k=index[i+2];
    const a=p[v*3+axis]>at,b=p[w*3+axis]>at,c=p[k*3+axis]>at;
    if(a===b && a===c)continue;
    const cut=(j,h)=>{
      const A=j*3,B=h*3,t=(at-p[A+axis])/(p[B+axis]-p[A+axis]);
      return {j,h,t,x:p[A+u]+(p[B+u]-p[A+u])*t-origin,y:p[A+2]+(p[B+2]-p[A+2])*t};
    };
    const A=a===b?cut(v,k):cut(v,w),B=b===c?cut(v,k):cut(w,k);
    segments.push([A,B]);
  }
  return (angle,allowance)=>{
    const dx=Math.sin(angle),dz=Math.cos(angle);
    let reach=0, weights;
    for(const [a,b] of segments) {
      const left=dx*a.y-dz*a.x, right=dx*b.y-dz*b.x;
      if((left<0)===(right<0))continue;
      const t=left/(left-right);
      const d=dx*(a.x+(b.x-a.x)*t)+dz*(a.y+(b.y-a.y)*t);
      if(d<=reach)continue;
      reach=d;
      weights=[[a.j,(1-a.t)*(1-t)],[a.h,a.t*(1-t)],[b.j,(1-b.t)*t],[b.h,b.t*t]];
    }
    if(!weights)return null;
    const x=origin+dx*(reach+allowance),z=dz*(reach+allowance);
    return {pos:axis===1?[x,at,z]:[at,x,z],weights};
  };
}

function blendWeights(part,weights,indices,values) {
  const bones=new Map();
  for(const [i,w] of weights)for(let k=0;k<4;k++){
    const bone=part.skinIndex[i*4+k],amt=part.skinWeight[i*4+k]*w;
    bones.set(bone,(bones.get(bone)||0)+amt);
  }
  const main=[...bones].sort((a,b)=>b[1]-a[1]).slice(0,4);
  const total=main.reduce((n,b)=>n+b[1],0);
  for(let i=0;i<4;i++){
    indices.push(main[i]?.[0]||0);
    values.push((main[i]?.[1]||0)/total);
  }
}

export function shopApron(body) {
  const shirt=body.pieces.find(p=>p.id==='service-polo');
  if(!shirt)return;
  const pos=[],uv=[],index=[],joints=[],weights=[],normals=[];
  function grid(cols,rows,get) {
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const pt=get(i/cols,j/rows,i,j);
      if(!pt)return false;
      const k=pos.length/3;
      pos.push(...pt.pos);
      uv.push(...pt.uv);
      normals.push(0,0,0);
      blendWeights(shirt,pt.weights,joints,weights);
      if(i*j){
        const a=k-cols-2,b=a+1,c=k-1;
        index.push(a,c,b,c,k,b);
      }
    }
    return true;
  }
  const {rig,height}=body;
  const y=name=>rig.bind[rig.index.get(name)].p[1];
  const top=y('neck_01')-.054*height, belt=y('spine_02'), hip=y('pelvis')+.01;
  const hem=hip-height*.091;
  let sample;
  const bib=grid(18,24,(s,t,i)=>{
    const h=top+(hem-top)*t;
    if(!i)sample=section(shirt,1,Math.max(h,hip),0);
    const reach=Math.min(1,(top-h)/(top-belt));
    const fullness=.76+.79*reach*reach;
    const drape=Math.max(0,(hip-h)/(hip-hem));
    const fold=Math.sin(29*s+t*2)+.37*Math.cos(21*s-t*7);
    const pt=sample((s*2-1)*fullness,.013+drape*.024+(.002+drape*.005)*fold);
    if(!pt)return null;
    pt.pos[1]=h-drape*(.005*fold+.016*Math.sin(Math.PI*s));
    pt.pos[2]+=.023*drape;
    pt.uv=[s,1-t];
    return pt;
  });
  if(!bib)return;
  // Use a thin inset of the same leather as the rivets for both straps.
  for(const side of [-1,1]){
    const root=side===1?14:4;
    const x=pos[3*root], start=pos.length;
    if(!grid(2,16,(s,t,i)=>{
      const rise=Math.min(1,3.7*(1-t));
      const at=x+(side*height*.072-x)*rise+.022*(s-.5);
      const pt=section(shirt,0,at,top)((1-t)*Math.PI+.003,.012);
      if(!pt)return null;
      if(t===1)pt.pos[1]-=.004;
      pt.uv=[.195+.044*s,.951+.047*t];
      return pt;
    }))return;
    // Cross the straps on the back. Use the shoulder seam as the
    // start of the back piece, with one strap above the other.
    const end=Math.atan2(pos[start+3],-pos[start+5]);
    if(!grid(2,14,(s,t,i)=>{
      if(!i)sample=section(shirt,1,top-(top-belt+.02)*t,0);
      const angle=Math.PI-end*(1-t)+side*t*.78;
      const pt=sample(angle+(s-.5)*.188,.012+side*.002);
      if(!pt)return null;
      if(!t){
        const k=start+3*(2-i);
        pt.pos=pos.slice(k,k+3);
      }
      pt.uv=[.195+.044*s,.951+.047*t];
      return pt;
    }))return;
  }
  // Allow a little overlap where the ties meet the cut of the bib.
  if(!grid(24,2,(s,t,i)=>{
    if(!i)sample=section(shirt,1,belt-.032*t,0);
    const pt=sample(1.47+s*(Math.PI*2-2.94),.014);
    if(!pt)return null;
    pt.uv=[s,.522-.045*t];
    return pt;
  }))return;
  for(let i=0;i<index.length;i+=3){
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3;
    const u=pos[b]-pos[a],v=pos[b+1]-pos[a+1],w=pos[b+2]-pos[a+2];
    const x=pos[c]-pos[a],y=pos[c+1]-pos[a+1],z=pos[c+2]-pos[a+2];
    for(const j of [a,b,c]){
      normals[j]+=v*z-w*y;
      normals[j+1]+=w*x-u*z;
      normals[j+2]+=u*y-v*x;
    }
  }
  for(let i=0;i<normals.length;i+=3){
    const n=Math.hypot(normals[i],normals[i+1],normals[i+2]) || 1;
    normals[i]/=n;normals[i+1]/=n;normals[i+2]/=n;
  }
  return {id:'shop-apron',kind:'garment',map:'fashion/shop-apron.webp',fixedColour:true,
    uv:Float32Array.from(uv),index:Uint16Array.from(index),position:Float32Array.from(pos),
    normal:Float32Array.from(normals),skinIndex:Uint8Array.from(joints),skinWeight:Float32Array.from(weights)};
}
