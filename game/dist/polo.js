import {blendWeights} from './garment-fit.js';

// Both polos share one fitted sewing pattern. Follow three lines of the
// original MakeHuman mesh from each point to the middle of the nape.
// Values are physical points so UV seams don't split the folded cloth.
const rails=[
  [[1024,2110,18,17,23,22,21,35,34,33,32,1,0,24,1014],
   [2076,2104,1008,1007,1013,1012,1011,1028,1027,1026,1025,990,989,1015]],
  [[6,2111,3,19,15,12,2,10,7,11,28,25,37,29,1016],
   [995,2105,992,1009,1005,1002,991,999,996,1001,1020,1017,1030,1021]],
  [[40,2113,39,46,45,44,38,42,41,43,48,47,50,49,1040],
   [1033,2107,1032,1039,1038,1037,1031,1035,1034,1036,1042,1041,1044,1043]]
].map(([a,b])=>a.concat(b.reverse()));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const add=(a,b,t=1)=>a.map((x,i)=>x+t*b[i]);
const lerp=(a,b,t)=>add(a,sub(b,a),t);
const unit=a=>{const len=Math.sqrt(dot(a,a))||1;return a.map(x=>x/len)};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

// The turned hem is a separate island with three courses along its lower
// edge. Some body targets pull individual points several centimetres up
// the back. Ease them around the waist before fitting over trousers.
const course=(lo,hi)=>Array.from({length:hi-lo+1},(_,i)=>lo+i);
const bottom=[...course(924,942),...course(1972,1992)];
const outside=[...course(886,904),...course(1930,1950)];
const fold=[945,946,...course(968,987),1995,1996,...course(2020,2041)];

export function poloPattern(part) {
  return (part.id==='relay-polo'||part.id==='service-polo') && part.points===2189;
}

export function easePoloHem({at},rig) {
  const center=rig.bind[rig.index.get('pelvis')].p;
  function radial(i){
    const x=at[3*i]-center[0],z=at[3*i+2]-center[2],len=Math.hypot(x,z)||1;
    return {x:x/len,z:z/len,y:at[3*i+1]};
  }
  const ring=bottom.map(radial);
  const scale=rig.height/1.76;
  for(const [row,offset] of [[bottom,0],[outside,-.0008],[fold,.006]])for(const i of row){
    const {x,z,y}=radial(i);
    let sum=0,total=0;
    for(const p of ring){
      const w=Math.max(0,x*p.x+z*p.z-.79);
      sum+=p.y*w*w;
      total+=w*w;
    }
    if(total>0)at[3*i+1]=.1*y+.9*(sum/total+offset*scale);
  }
}

function binding(piece,pairs) {
  const joints=[],weights=[];
  blendWeights(piece,pairs,joints,weights);
  return {joints,weights};
}

// Reuse the shirt draw and dye. Take the tipping and button colours from
// the painted cuff stripe and placket of this particular fabric.
export function finishPolo(piece,part,rig) {
  const relay=part.id==='relay-polo';
  const {corners}=part;
  const lookup=new Uint16Array(part.points);
  const remap=new Int16Array(corners.length).fill(-1);
  const keep=[],index=[];
  for(let i=0;i<corners.length;i++){
    const p=corners[i];
    lookup[p]=i;
    // Separate islands for the stand, collar points and two fasteners.
    if(p<64 || (p>=989&&p<=1058) || (p>=2060&&p<=2115))continue;
    remap[i]=keep.length;
    keep.push(i);
  }
  for(let i=0;i<piece.index.length;i+=3){
    const a=piece.index[i];
    if(remap[a]!==-1)index.push(remap[a],remap[piece.index[i+1]],remap[piece.index[i+2]]);
  }
  if(keep.length!==2360)return;
  const point=p=>Array.from(piece.position.subarray(lookup[p]*3,lookup[p]*3+3));
  const s=rig.height/1.76;
  const cloth=[.81,.31],dark=[.554,.545],stripe=relay?[.231,.74]:[.219,.74];
  const position=[],uv=[],normal=[],skinIndex=[],skinWeight=[];
  function put(p,n,colour,bind){
    const i=keep.length+position.length/3;
    position.push(...p);
    normal.push(...n);
    uv.push(...colour);
    skinIndex.push(...bind.joints);
    skinWeight.push(...bind.weights);
    return i;
  }

  // Ease the spline over the shoulders but retain the pointed tips.
  const neck=rig.bind[rig.index.get('neck_01')].p;
  const columns=[];
  for(let j=0;j<=56;j++){
    const k=j>>1,round=k!==2 && k!==26 && k>0 && k<28;
    const spans=j%2?[[k,.5],[k+1,.5]]:round?[[k-1,.125],[k,.75],[k+1,.125]]:[[k,1]];
    function line(row){
      const pulls=spans.map(([i,w])=>[lookup[row[i]],w]);
      const p=spans.reduce((v,[i,w])=>add(v,point(row[i]),w),[0,0,0]);
      return {p,pulls};
    }
    const [base,ridge,hem]=rails.map(line);
    const outward=unit([ridge.p[0],0,ridge.p[2]-neck[2]]);
    const up=[0,1,0];
    const front=Math.max(0,outward[2]);
    const crest=add(add(ridge.p,outward,-.001*s),up,s*(.001+.003*front));
    const tip=add(add(hem.p,outward,s*(.006+.004*front)),up,.004*s);
    const curl=unit(add(outward,up,.42));
    const fold=t=>add(lerp(crest,tip,t),curl,Math.sin(t*Math.PI)*.0039*s);
    const bind=(a,b,t)=>binding(piece,[...a.pulls.map(([i,w])=>[i,w*(1-t)]),...b.pulls.map(([i,w])=>[i,w*t])]);
    const foot=bind(base,ridge,0),top=bind(base,ridge,1),edge=bind(ridge,hem,1);
    const turn=unit(sub(tip,crest));
    const face=unit(sub(curl,turn.map(x=>x*dot(turn,curl))));
    const setback=d=>add(tip,turn,-d*s);
    columns.push([
      [base.p,foot], [lerp(base.p,crest,.64),bind(base,ridge,.64)],
      [add(crest,outward,-.003*s),top], [add(crest,up,.002*s),top],
      [add(crest,outward,.003*s),top], [fold(.34),bind(ridge,hem,.34)],
      [fold(.62),bind(ridge,hem,.62)],
      [add(setback(.008),face,.0014*s),edge], [add(setback(.006),face,.0006*s),edge],
      [add(setback(.004),face,.00098*s),edge], [tip,edge],
      [add(add(tip,turn,.001*s),face,-.0015*s),edge],
      [add(tip,face,-.003*s),edge], [add(setback(.007),face,-.003*s),edge]
    ]);
  }
  const width=columns[0].length;
  const at=(j,k)=>columns[Math.max(0,Math.min(j,columns.length-1))][Math.max(0,Math.min(k,width-1))][0];
  for(let j=0;j<columns.length;j++)for(let k=0;k<width;k++){
    const [p,bind]=columns[j][k];
    const down=add(unit(sub(at(j,k+1),p)),unit(sub(p,at(j,k-1))));
    const along=add(unit(sub(at(j+1,k),p)),unit(sub(p,at(j-1,k))));
    const n=unit(cross(down,along));
    const i=put(p,n,cloth,bind);
    if(!j || !k || (relay && k===9))continue;
    index.push(i-width-1,i-width,i-1,i-1,i-width,i);
  }
  if(relay)for(let j=0;j<columns.length;j++){
    const v=k=>put(at(j,k),normal.slice(3*(j*width+k),3*(j*width+k+1)),stripe,columns[j][k][1]);
    const a=v(8),b=v(9);
    if(j)index.push(a-2,b-2,a,a,b-2,b);
  }

  // Fasteners sit in the local tangent plane of the fitted placket.
  // All rings of a button move as one, even during a deep bend.
  for(const start of [2064,2072]){
    const ids=[start,start+1,start+2,start+3];
    const [a,b,c,d]=ids.map(point);
    const bind=binding(piece,ids.map(i=>[lookup[i],.25]));
    const x=unit(sub(lerp(c,d,.5),lerp(a,b,.5)));
    const z=unit(cross(x,sub(lerp(a,c,.5),lerp(b,d,.5))));
    const y=cross(z,x);
    const center=lerp(lerp(a,b,.5),lerp(c,d,.5),.5);
    const at=(u,v,w)=>add(add(add(center,x,u*s),y,v*s),z,w*s);
    const count=12;
    let prev;
    for(const [r,h,bend] of [[.0062,-.0022,-.21],[.007,.0008,.24],[.0062,.0021,1.13],[.0047,.002,2.16],[.0041,.0012,1.57]]){
      const ring=[];
      for(let i=0;i<count;i++){
        const u=Math.cos(i*2*Math.PI/count),v=Math.sin(i*2*Math.PI/count);
        const n=add(add([0,0,0],x,u),y,v);
        ring.push(put(at(u*r,v*r,h),add(n.map(t=>t*Math.cos(bend)),z,Math.sin(bend)),dark,bind));
      }
      if(prev)for(let i=0;i<count;i++){
        const h=(i+1)%count;
        index.push(prev[i],prev[h],ring[i],ring[i],prev[h],ring[h]);
      }
      prev=ring;
    }
    const mid=put(at(0,0,.0012),z,dark,bind);
    for(let i=0;i<count;i++)index.push(mid,prev[i],prev[(i+1)%count]);
    for(const v of [-.00125,.00125]){
      const i=put(at(-.002,v-.00049,.00153),z,stripe,bind);
      put(at(.002,v-.00049,.00153),z,stripe,bind);
      put(at(.002,v+.00049,.00153),z,stripe,bind);
      put(at(-.002,v+.00049,.00153),z,stripe,bind);
      index.push(i,i+1,i+2,i,i+2,i+3);
    }
  }

  for(const [field,values] of Object.entries({position,normal,uv,skinIndex,skinWeight})){
    const old=piece[field],size=old.length/corners.length;
    const result=new old.constructor(keep.length*size+values.length);
    for(let j=0;j<keep.length;j++)for(let k=0;k<size;k++)result[j*size+k]=old[keep[j]*size+k];
    result.set(values,keep.length*size);
    piece[field]=result;
  }
  piece.index=new Uint16Array(index);
}
