// Fit the cut in the same bind pose as the clothing. Lift the fringe
// before normals and UV seams are split. Dimensions follow eye spacing.
const ease=(a,b,x)=>{
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
};

export function fitFringe(at,id,eye,crown){
  const swept=id==='bob01'||id==='bob02';
  if(!swept && id!=='short03' && !id.includes('bangs'))return;
  const scale=Math.max(.7,Math.abs(eye[0])/.03);
  for(let i=0;i<at.length;i+=3){
    const x=at[i],dy=(at[i+1]-eye[1])/scale,z=at[i+2]-crown[2];
    const front=ease(-.026,.008,(at[i+2]-eye[2])/scale);
    if(!front || dy>=.076)continue;
    if(swept){
      // Sweep a diagonal bob around the temple without flattening the
      // ends against the cheek. The roots stay fixed above the forehead.
      const angle=Math.atan2(x,z),radius=Math.hypot(x,z);
      const turn=(id==='bob02'?.69:.89)*Math.min(1,Math.max(0,(angle+1.27)/1.52))*
        (1-ease(.235,.82,angle))*(1-ease(-.008,.076,dy))*front;
      at[i]=radius*Math.sin(angle-turn);
      at[i+2]=crown[2]+radius*Math.cos(angle-turn);
      at[i+1]+=.012*scale*turn;
    }else{
      const middle=1-ease(.041,.062,Math.abs(x)/scale);
      const lift=id==='short03'?.023:.015;
      at[i+1]+=lift*scale*front*middle*ease(-.067,-.016,dy)*(1-ease(-.003,.055,dy));
    }
  }
}

// Find the plane through the brim, including its roll across the temples.
// The open crown is smaller than the brim. These two felt hats have the
// same proportions but different seats on each head.
export function brimFit(p){
  let left=0,right=0,front=0,back=0;
  for(let i=3;i<p.length;i+=3){
    if(p[i]<p[left])left=i;
    if(p[i]>p[right])right=i;
    if(p[i+2]>p[front+2])front=i;
    if(p[i+2]<p[back+2])back=i;
  }
  const width=p[right]-p[left],depth=p[front+2]-p[back+2];
  if(width<.04||depth<.04)return;
  const x=(p[left]+p[right])*.5,z=(p[front+2]+p[back+2])*.5;
  const a=(p[right+1]-p[left+1])/width,b=(p[front+1]-p[back+1])/depth;
  const y=(p[left+1]+p[right+1])*.5+b*(z-(p[left+2]+p[right+2])*.5);
  return {origin:[x,y,z],shape:[a,b,width*.344,depth*.337]};
}

// Static version for the player's fitted mesh. The crowd shader also
// interpolates between this shape and the loose cut during a haircut.
export function underBrim(p,{origin:[x,y,z],shape:[a,b,rx,rz]}){
  for(let i=0;i<p.length;i+=3){
    const dx=p[i]-x,dz=p[i+2]-z;
    const h=p[i+1]-y-dx*a-dz*b;
    if(h<=-.064)continue;
    const u=dx+a*Math.max(0,h),v=dz+b*Math.max(0,h);
    const radius=Math.hypot(u/rx,v/rz);
    const s=1/Math.max(1,radius*(1+.3*ease(0,.093,h)));
    const press=ease(-.053,.011,h);
    p[i]+=u*(s-1)*press;
    p[i+2]+=v*(s-1)*press;
    // Let a little volume gather underneath the brim instead of pulling
    // the roots through the scalp.
    p[i+1]+=Math.min(.018,Math.max(0,-h*.77))*ease(-.064,-.038,h)
      -Math.max(h-.051,.036*ease(.01,.084,h));
  }
}
