// Two damped bends follow the motion of an actual point on the head.
// Positions are in metres. Directions are horizontal components of a
// unit tangent, local to the actor. No shared gait clock or wind loop.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function hairGuide({pieces,marks,height}){
  const cut=pieces.find(p=>p.kind==='hair' && !p.groom);
  if(!cut)return null;
  const p=cut.position,eye=marks.eye_l,size=height/1.76;
  let drop=0;
  for(let i=1;i<p.length;i+=3)drop=Math.max(drop,eye[1]-p[i]);
  if(drop<.109*size)return null;
  const hang=drop-.038*size,tail=cut.id==='ponytail01';
  const flex=clamp((drop/size-.085)*3.4,.11,1)*(tail?1.6:cut.id.includes('braid')?1.04:.746);
  return {root:[0,eye[1],eye[2]-.171*size],hang,size,flex,tail};
}

function bend(link,x,z,w,damping,step){
  // Backward Euler on a damped spring with a moving rest direction.
  const wt=step*w,k=1/(1+wt*(2*damping+wt));
  link.vx=(link.vx+w*wt*(x-link.x))*k;
  link.vz=(link.vz+w*wt*(z-link.z))*k;
  link.x+=step*link.vx;
  link.z+=step*link.vz;
  if(link.z<0){
    link.z=0;
    link.vz*=-.18;
  }
  const r=link.x*link.x+link.z*link.z;
  if(r>.49){
    const f=.7/Math.sqrt(r);
    link.x*=f;
    link.z*=f;
    const out=Math.max(0,link.vx*link.x+link.vz*link.z)/.49;
    link.vx-=out*link.x;
    link.vz-=out*link.z;
  }
}
const link=()=>({x:0,z:0,vx:0,vz:0});
export function swingHair(prev,guide,at,angle,time,free=true){
  const {x,y,z}=at,dt=time-prev?.time;
  if(!prev || prev.guide!==guide || dt<0 || dt>.326 || !free ||
    Math.hypot(x-prev.x,y-prev.y,z-prev.z)>Math.max(.36,dt*18)){
    return {guide,x,y,z,angle,time,upper:link(),lower:link(),vx:0,vy:0,vz:0,ready:false};
  }
  if(!(dt>.0001))return prev;
  const vx=(x-prev.x)/dt,vy=(y-prev.y)/dt,vz=(z-prev.z)/dt;
  const c=Math.cos(angle),s=Math.sin(angle);
  const ax=prev.ready?(vx-prev.vx)/dt:0,az=prev.ready?(vz-prev.vz)/dt:0;
  const turn=Math.atan2(Math.sin(angle-prev.angle),Math.cos(angle-prev.angle))/dt;
  const across=clamp(c*ax-s*az,-21,21);
  const along=clamp(s*ax+c*az,-23,23);
  const speed=clamp(s*vx+c*vz,0,8.5);
  const rise=clamp(Math.abs(vy)-.1,0,2.1);
  const {upper,lower}=prev;
  const side=guide.flex*(-.018*across+.031*clamp(turn,-3.4,3.4));
  const drag=guide.flex*(.013*along+.00317*speed*speed+.036*rise);
  const rate=clamp(1.1-guide.hang*.53,.78,1.08);
  const n=Math.ceil(dt*120);
  for(let i=0;i<n;i++){
    bend(upper,side,drag,17*rate,.536,dt/n);
    bend(lower,upper.x*1.227+side*.245,upper.z*1.37+drag*.195,12.6*rate,.45,dt/n);
  }
  Object.assign(prev,{x,y,z,angle,time,vx,vy,vz,ready:true});
  return prev;
}

// Integrate the two tangents down the cut. As the ends swing out, they
// also rise by the loss of vertical length. A lock over a shoulder has
// its own, much smaller arc, on the front side of the cloth.
export function hairShape(guide){
  const {root,hang,size}=guide;
  return [root[1]-.038*size,root[2],hang,size];
}
export const hairBendGLSL=`
uniform vec4 uHairShape;
vec3 hairBend(vec3 p,vec4 swing,out vec2 slope){
  float h=clamp(uHairShape.x-p.y,0.,uHairShape.z);
  float rear=1.-smoothstep(.002,.104,(p.z-uHairShape.y)/uHairShape.w);
  float w=smoothstep(.0,.18*uHairShape.z,h);
  vec2 flow=w*vec2(.35+.65*rear,.24-1.24*rear);
  vec2 a=swing.xy*flow,b=swing.zw*flow;
  // Round the change of direction between the two lengths.
  float d=h/uHairShape.z;
  float middle=.424;
  if(uHairShape.z>.536*uHairShape.w){
    // Stagger the second bend across a wide curtain of loose hair.
    float side=p.x/uHairShape.w;
    float wave=sin(32.*side)+.31*sin(97.*side);
    middle+=.088*wave;
    b*=.93+.046*wave;
  }
  float f=clamp((d-middle+.162)/.324,0.,1.);
  float low=max(0.,d-middle-.162)+.162*f*f;
  float end=low*uHairShape.z;
  vec2 offset=a*(h-end)+b*end;
  float lossA=1.-sqrt(max(.5,1.-dot(a,a)));
  float lossB=1.-sqrt(max(.5,1.-dot(b,b)));
  slope=mix(a,b,f);
  return vec3(offset.x,lossA*(h-end)+lossB*end,offset.y);
}
`;
