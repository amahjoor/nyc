// Build around the shoe *after* fitting it to this wearer. A few collection
// meshes share a narrow raised heel, including designs meant to be flat.
// Keep the painted uppers, articulated toes and original ground plane.
export const FINISHES=['#18171a','#373432','#653d29','#a16e42','#bdb4a1','#e6dece','#f7f3ec','#969492'];
const step=Math.PI/12;
const around=Array.from({length:24},(_,i)=>[Math.cos(i*step),Math.sin(i*step)]);

// A convex supporting polygon at the ankle. Offset its tangent lines to
// round off the front, without forcing a left foot into a right last.
function outline(points,base,thick){
  const planes=around.map(([x,z])=>{
    let d=-Infinity;
    for(const p of points)if(p.y<base+thick)d=Math.max(d,p.x*x+p.z*z);
    return d;
  });
  return around.map(([x,z],i)=>{
    const j=(i+1)%around.length,[u,v]=around[j];
    return {x:(v*planes[i]-z*planes[j])/Math.sin(step),z:(x*planes[j]-u*planes[i])/Math.sin(step),
      nx:(x+u)*.5,nz:(z+v)*.5};
  });
}

// Lowest point as the ankle pivots from heel contact to a bent toe.
// A boot shaft isn't part of the foot, so stop just above the laces.
export function rollingContact(rig,pieces){
  const bind=rig.bind[rig.index.get('foot_l')].p;
  const table=new Float32Array(33);
  const cos=table.map((_,i)=>Math.cos((i-12)*Math.PI/24));
  const sin=table.map((_,i)=>Math.sin((i-12)*Math.PI/24));
  for(const piece of pieces)if(piece.kind==='shoes'||piece.kind==='trim'){
    const p=piece.position;
    for(let k=0;k<p.length;k+=3){
      if(p[k]<0||p[k+1]>bind[1]+.014)continue;
      const y=bind[1]-p[k+1],z=p[k+2]-bind[2];
      for(let i=0;i<table.length;i++)table[i]=Math.max(table[i],y*cos[i]+z*sin[i]);
    }
  }
  return table[12]>0?table:null;
}

export function shoeFinish(shoe){
  const {position:p,id}=shoe;
  // Leave the actual raised heels in the evening collection alone.
  if(/armadillo|pumps|platform|kiss-|rocking-horse|prosthetic-leg|ghillie|shoes03|santiag/.test(id))return;
  const sandal=id.includes('sandals');
  const sports=/sneakers|dunks|ramones|geobasket|shoes0[256]|trainers|y-three|bapesta|dunk-low|replica-gat|foamposite/.test(id);
  const low=/flats/.test(id);
  const welt=/welt|timberland|wyatt/.test(id);
  const laced=(sports && !/speed-|foamposite|qasa/.test(id)) || /combat|timberland|triple-lace/.test(id);
  const rubber=low?1:0,edge=sports?5:welt?2:sandal?1:0;
  const position=[],normal=[],skinIndex=[],skinWeight=[],index=[],uv=[];
  for(const side of [-1,1]){
    let base=Infinity;
    const points=[];
    for(let i=0;i<p.length;i+=3)if(p[i]*side>0){
      if(p[i+1]<base)base=p[i+1];
      if(p[i+1]<.22)points.push({x:p[i],y:p[i+1],z:p[i+2],offset:i/3*4});
    }
    if(!points.length)continue;
    const rim=outline(points,base,low?.028:.059);
    const back=Math.min(...rim.map(v=>v.z)),length=Math.max(...rim.map(v=>v.z))-back;
    if(!Number.isFinite(length) || length<.10)continue;
    const scale=length/.287;
    function anchor(x,y,z){
      let cost=Infinity,offset=0;
      for(const q of points){
        const dx=q.x-x,dy=q.y-y,dz=q.z-z;
        const d=dx*dx+dy*dy+dz*dz;
        if(d<cost){cost=d;offset=q.offset}
      }
      return offset;
    }
    function emit(x,y,z,nx,ny,nz,ink,at){
      const n=Math.hypot(nx,ny,nz)||1;
      normal.push(nx/n,ny/n,nz/n);
      uv.push((ink%4+.5)/4,((ink>>2)+.5)/2);
      for(let j=at;j<at+4;j++){
        skinWeight.push(shoe.skinWeight[j]);
        skinIndex.push(shoe.skinIndex[j]);
      }
      return position.push(x,y,z)/3-1;
    }

    const rails=[];
    for(const {x,z,nx,nz} of rim){
      const t=(z-back)/length;
      const at=anchor(x,base+.01,z);
      const toe=Math.max(0,t-.76)/.24;
      const roll=(sports?.009:.004)*toe*toe;
      const pad=low?.011:sandal?.051:sports?.025+.013*(1-t):welt?.013:.022;
      const spread=low?.0016:sports||sandal?.005:.003;
      const v=(w,h,tilt,c)=>emit(x+nx*w*scale,base+(roll+h)*scale,z+nz*w*scale,nx,tilt,nz,c,at);
      // Rubber tread with a bevel catching light, laminate, welt, then
      // turn under the leather. The inner rows also close the two caps.
      rails.push([
        v(0,0,-2,rubber),v(spread,Math.min(.004,pad*.2),-.25,rubber),v(spread,pad*.34,0,rubber),
        v(spread,pad*.34,0,edge),v(spread*.9,pad*.86,.06,edge),
        v(spread*.38,pad,1,edge),v(0,pad+.0008,6,low?1:edge)
      ]);
    }
    for(let i=0;i<rails.length;i++){
      const a=rails[i],b=rails[(i+1)%rails.length];
      for(const k of [0,1,3,4,5]){
        index.push(a[k],a[k+1],b[k],b[k],a[k+1],b[k+1]);
      }
      if(i>0 && i<rails.length-1)index.push(rails[0][0],a[0],b[0],rails[0][6],b[6],a[6]);
    }
    if(!sandal&&!laced)continue;

    // Cross sections through the actual instep. Intersect a vertical ray
    // with just the triangles under each eyelet and lace. Narrow strips can
    // then sit flush on a very different tongue on every pair of trainers.
    const triangles=[];
    for(let k=0;k<shoe.index.length;k+=3){
      const a=shoe.index[k]*3,b=shoe.index[k+1]*3,c=shoe.index[k+2]*3;
      if(p[a]*side>0 && p[a+1]>.01 && p[a+2]>back+.28*length){
        const x=p[a],z=p[a+2],u=p[b]-x,v=p[b+2]-z,r=p[c]-x,s=p[c+2]-z;
        const d=u*s-r*v;
        if(Math.abs(d)>1e-9)triangles.push({x,z,u:u/d,v:v/d,r:r/d,s:s/d,y:p[a+1],dy:p[b+1]-p[a+1],fy:p[c+1]-p[a+1]});
      }
    }
    function top(x,z){
      let height=-Infinity;
      for(const q of triangles){
        const i=(x-q.x)*q.s-(z-q.z)*q.r,j=(z-q.z)*q.u-(x-q.x)*q.v;
        if(i>=0 && j>=0 && i+j<=1)height=Math.max(height,q.y+i*q.dy+j*q.fy);
      }
      return height;
    }
    function across(t){
      let min=Infinity,max=-Infinity;
      const z=back+length*t;
      for(let i=0;i<rim.length;i++){
        const a=rim[i],b=rim[(i+1)%rim.length];
        if((a.z<=z)===(b.z<=z))continue;
        const x=a.x+(b.x-a.x)*(z-a.z)/(b.z-a.z);
        min=Math.min(min,x);max=Math.max(max,x);
      }
      return (min+max)/2;
    }
    function band(t,span,width,slant,lift,ink){
      const center=across(t),steps=sandal?10:5,rail=[];
      for(let i=0;i<=steps;i++){
        const f=i/steps*2-1;
        const x=center+span*scale*f,z=back+(t+slant*f)*length;
        const row=[];
        for(const h of [-1,1]){
          const zz=z+width*scale*h, y=top(x,zz);
          if(!Number.isFinite(y)||y>.172 || y<.016)return;
          row.push([x,y+lift*scale,zz,anchor(x,y,zz)]);
        }
        rail.push(row);
      }
      let last;
      for(let i=0;i<=steps;i++){
        const [x,y]=rail[Math.max(i-1,0)][0],[u,v]=rail[Math.min(i+1,steps)][0];
        const slope=(v-y)/(u-x), gradient=(rail[i][1][1]-rail[i][0][1])/(2*width*scale);
        const row=rail[i].map(([a,b,c,at])=>emit(a,b,c,-slope,1,-gradient,ink,at));
        if(last)index.push(last[0],last[1],row[0],row[0],last[1],row[1]);
        last=row;
      }
    }
    if(sandal){
      for(const t of [.608,.793])band(t,.04,.014,0,.003,1);
      band(.61,.013,.014,0,.005,7);
      band(.61,.009,.010,0,.006,0);
    }else{
      const ink=sports?5:welt?3:1;
      for(let i=0;i<5;i++){
        const t=.513+i*.048,half=.025-i*.00065;
        band(t,half,.0026,.021,.0021,ink);
        band(t,half,.0026,-.021,.0035,ink);
      }
    }
  }
  if(index.length)return {kind:'trim',id,position:Float32Array.from(position),normal:Float32Array.from(normal),
    uv:Float32Array.from(uv),index:Uint16Array.from(index),skinIndex:Uint8Array.from(skinIndex),skinWeight:Float32Array.from(skinWeight)};
}
