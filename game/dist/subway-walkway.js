import * as THREE from './vendor/three.module.min.js';

// Walkway vertices use real path frames. Adjacent sections share the
// same cross section, including the inside of each turn. One draw for
// the flights, nosings, supporting stringers, handrails and pickets.
export function elevatedWalkway(path){
  // A square rail is four quads and a post is four more. Size the
  // streams up front so a long mezzanine does not repeatedly grow large
  // arrays or regenerate a flat normal for each triangle of a face.
  const sections=path.sections||[path.points];
  const ties=path.hangers||[],end=path.sections?.at(-1)[0];
  const pickets=end?Math.round(end.width*2/.144):0;
  let faces=ties.length*48+(end?20+4*(pickets+1):0);
  const bars=(a,b)=>Math.max(1,Math.round(Math.hypot(b.x-a.x,b.z-a.z)/.144));
  for(const points of sections){
    for(let i=1;i<points.length;i++){
      const b=points[i],sides=2-(b.openL?1:0)-(b.openR?1:0);
      faces+=(b.riser?6:2)+sides*((b.riser?24:20)+4*bars(points[i-1],b));
    }
    faces+=8;
  }
  const position=new Float32Array(faces*12),normal=new Int8Array(faces*12);
  const color=new Uint8Array(faces*12),finish=new Uint8Array(faces*4);
  const index=faces*4<65535?new Uint16Array(faces*6):new Uint32Array(faces*6);
  const iron=0x345348,edge=0x527363,shadow=0x213531,trim=0x8b9a93;
  const swatches=new Map();
  let vertex=0,next=0;
  function face(a,b,c,d,tone,stock=8){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
    const u=d[0]-a[0],v=d[1]-a[1],w=d[2]-a[2];
    const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
    const weight=127/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1);
    const rx=Math.round(nx*weight),ry=Math.round(ny*weight),rz=Math.round(nz*weight);
    if(!swatches.has(tone))swatches.set(tone,new THREE.Color(tone).toArray().map(t=>Math.round(255*t)));
    const rgb=swatches.get(tone);
    for(let j=0,k=vertex*3;j<4;j++,k+=3){
      const p=j===0?a:j===1?b:j===2?c:d;
      position[k]=p[0];position[k+1]=p[1];position[k+2]=p[2];
      color[k]=rgb[0];color[k+1]=rgb[1];color[k+2]=rgb[2];
      normal[k]=rx;normal[k+1]=ry;normal[k+2]=rz;
      finish[vertex+j]=stock;
    }
    index[next++]=vertex;index[next++]=vertex+1;index[next++]=vertex+2;
    index[next++]=vertex;index[next++]=vertex+2;index[next++]=vertex+3;
    vertex+=4;
  }
  const at=(p,x,y,d=0)=>[p.x+p.c*x+p.s*d,p.y+y,p.z-p.s*x+p.c*d];
  const point=p=>({...p,c:Math.cos(p.angle),s:Math.sin(p.angle)});
  function between(a,b,t){
    return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t,
      c:a.c+(b.c-a.c)*t,s:a.s+(b.s-a.s)*t,width:a.width+(b.width-a.width)*t};
  }
  function runner(a,b,side,dx,bottom,h,w,tone,stock=8){
    const x=side*a.width+dx,y=side*b.width+dx;
    const q=w/2;
    const A=at(a,x-q,bottom),B=at(a,x+q,bottom),C=at(b,y+q,bottom),D=at(b,y-q,bottom);
    const E=at(a,x-q,bottom+h),F=at(a,x+q,bottom+h),G=at(b,y+q,bottom+h),H=at(b,y-q,bottom+h);
    face(A,D,H,E,tone,stock);face(E,H,G,F,tone,stock);
    face(F,G,C,B,tone,stock);face(B,C,D,A,shadow);
  }
  function post(p,side,major){
    column(p,p.width*side,major?-.25:.16,major?1.142:1.096,major?.032:.012,major?edge:iron);
  }
  function column(p,x,bottom,h,q,tone){
    const ends=[[-q,-q],[q,-q],[q,q],[-q,q]];
    for(let j=0;j<4;j++){
      const [a,b]=ends[j],[c,d]=ends[(j+1)%4];
      face(at(p,x+a,bottom,b),at(p,x+a,h,b),at(p,x+c,h,d),at(p,x+c,bottom,d),tone);
    }
  }
  function cross(p,x){
    return {x:p.x+p.c*x,z:p.z-p.s*x,y:p.y,c:-p.s,s:p.c,width:0};
  }
  function hanger(p){
    const h=p.h,w=p.width+.07;
    const a=cross(p,-w-.136),b=cross(p,w+.136);
    // Pair of channels below the bridge and a bearing plate against the
    // soffit of the railway. Keep the knee braces above the walking line.
    runner(a,b,0,0,-.364,.181,.164,iron);
    runner(a,b,0,0,-.379,.036,.236,edge);
    runner(a,b,0,0,h-.217,.204,.171,iron);
    runner(a,b,0,0,h-.052,.052,.349,shadow);
    for(const side of [-1,1]){
      const x=side*w;
      column(p,x,-.324,h-.041,.059,iron);
      column(p,x,-.271,.144,.076,edge);
      column(p,x,h-.336,h-.066,.083,edge);
      const out=cross(p,x),inside=cross(p,x*.51);
      out.y-=Math.min(.64,h-2.26);
      runner(out,inside,0,0,h-.169,.129,.118,edge);
    }
  }
  function railEnd(p){
    const a=cross(p,-p.width),b=cross(p,p.width);
    runner(a,b,0,0,-.29,.452,.123,iron);
    runner(a,b,0,0,-.323,.053,.157,edge);
    runner(a,b,0,0,.145,.053,.139,edge);
    runner(a,b,0,0,1.067,.061,.069,iron);
    runner(a,b,0,0,1.127,.036,.083,trim,10);
    for(let i=0;i<=pickets;i++)post(between(a,b,i/pickets),0,!i || i===pickets);
  }
  function paving(a,b,tone,y=0){
    face(at(a,-a.width,y),at(b,-b.width,y),at(b,b.width,y),at(a,a.width,y),tone,9);
  }
  function section(points){
    let a=point(points[0]),distance=0,last=-2;
    for(let i=1;i<points.length;i++){
      const b=point(points[i]),d=Math.hypot(b.x-a.x,b.z-a.z);
      if(b.riser){
        const middle=between(a,b,.5),near={...middle,y:a.y},far={...middle,y:b.y};
        paving(a,near,0x87877d);paving(far,b,0x87877d);
        const A=at(near,-near.width,0),B=at(near,near.width,0),C=at(far,far.width,0),D=at(far,-far.width,0);
        if(b.y>a.y)face(A,D,C,B,0x65675f,9);else face(A,B,C,D,0x65675f,9);
        const high=b.y>a.y?far:near,end=b.y>a.y?b:a;
        paving(high,between(high,end,.413),0x313733,.003);
        paving(high,between(high,end,.155),0xe8bc42,.005);
      }else paving(a,b,0x8c8b7d);
      face(at(a,a.width,-.182),at(b,b.width,-.182),at(b,-b.width,-.182),at(a,-a.width,-.182),iron);
      for(const side of [-1,1]){
        if(side>0?b.openR:b.openL)continue;
        runner(a,b,side,0,-.29,.452,.123,iron);
        runner(a,b,side,0,-.323,.053,.157,edge);
        runner(a,b,side,0,.145,.053,.139,edge);
        runner(a,b,side,0,1.067,.061,.069,iron);
        runner(a,b,side,0,1.127,.036,.083,trim,10);
        if(b.riser)runner(a,b,side,-side*.079,.862,.046,.048,0xc9d1cb,10);
      }
      const count=bars(a,b);
      for(let k=0;k<count;k++){
        const f=k/count,p=between(a,b,f),major=distance+f*d-last>1.66;
        for(const side of [-1,1])if(!(side>0?b.openR:b.openL))post(p,side,major);
        if(major)last=distance+f*d;
      }
      distance+=d;a=b;
    }
    for(const side of [-1,1])post(a,side,true);
  }
  for(const points of sections)section(points);
  for(const p of ties)hanger(point(p));
  if(end)railEnd(point(end));
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(position,3));
  g.setAttribute('color',new THREE.BufferAttribute(color,3,true));
  g.setAttribute('finish',new THREE.BufferAttribute(finish,1));
  g.setAttribute('normal',new THREE.BufferAttribute(normal,3,true));
  g.setIndex(new THREE.BufferAttribute(index,1));
  return g;
}

// The street preview and the paid trip are distinct paths. Keep a single
// GPU copy across a curb refresh or the transition onto the staircase.
export function sameWalkway(previous,path){
  if(!previous?.raised)return false;
  if(previous.hangers?.length!==path.hangers?.length)return false;
  if(path.hangers?.some((p,i)=>{
    const q=previous.hangers[i];
    return Math.abs(p.h-q.h)+Math.abs(p.x-q.x)+Math.abs(p.z-q.z)>.006;
  }))return false;
  const before=previous.sections||[previous.points],next=path.sections||[path.points];
  if(before.length!==next.length)return false;
  for(let i=0;i<before.length;i++){
    const a=before[i],b=next[i];
    if(a.length!==b.length)return false;
    for(let j=0;j<a.length;j++){
      const p=a[j],q=b[j];
      if(p.openL!==q.openL || p.openR!==q.openR || p.riser!==q.riser ||
          Math.abs(p.x-q.x)+Math.abs(p.y-q.y)+Math.abs(p.z-q.z)+Math.abs(p.width-q.width)+Math.abs(p.angle-q.angle)>.006)return false;
    }
  }
  return true;
}
