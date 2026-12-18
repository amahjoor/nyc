import { underBrim } from './hair-fit.js';

// Five shop cuts grown on the individual head, in the same bind pose
// as the original collection. Keep name, price and geometry together.
// The last is a full head of loose curls: a fringe to the brows, over the
// ears, down to the collar behind.
export const barberCuts=[
  ['Low taper','low-taper',32,'crop'],
  ['Parted wave','parted-wave',38,'swept'],
  ['Twist top','tight-coils',46,'curl'],
  ['Rounded twist-out','round-twist',54,'curl'],
  ['Loose curls','loose-curls',58,'curl']
].map(([name,id,price,finish])=>({name,id,price,kind:'hair',groom:finish,full:id==='loose-curls',
  map:'barber/'+finish+'.webp',clear:true,twoSided:true,shade:.207}));

const {sin,cos,PI,max,min}=Math;
const smooth=(l,r,x)=>{const t=max(0,min(1,(x-l)/(r-l)));return t*t*(3-2*t)};

// Slice a meridian through the head in bind pose. The first intersection
// outwards from inside the skull keeps a tight cut behind the ears.
function scalp(at,skin,marks,head){
  const {eye_l,crown,ear_l,ear_r}=marks;
  const sy=(crown[1]-eye_l[1])/.115, sx=Math.abs(ear_l[0]-ear_r[0])/.158;
  const unit=(sy+sx)*.5, y=eye_l[1]+.006*sy,z=crown[2]+.007*unit;
  const triangle=[], {corners,triangles}=skin;
  for(let i=0;i<triangles.length;i+=3){
    const a=corners[triangles[i]]*3,b=corners[triangles[i+1]]*3,c=corners[triangles[i+2]]*3;
    if(at[a+1]<y-.094*sy || Math.abs(at[a])>.13*sx)continue;
    if(at[a+2]>z+.119*unit && at[a+1]<y+.032*sy)continue;
    triangle.push(a,b,c);
  }
  // The lower hairline is partly attached to the neck. Interpolate
  // the skin weights at the same intersection as the scalp position.
  const weights=new Float32Array(at.length/3);
  for(const v of triangle){
    const j=v/3;
    for(let k=j*4;k<j*4+4;k++)if(skin.baseIndex[k]===head)weights[j]=skin.baseWeight[k]/255;
  }
  function section(theta){
    const dx=sin(theta),dz=cos(theta),segments=[];
    function intersect(a,b,s,t){
      const f=s/(s-t);
      const x=at[a]+f*(at[b]-at[a]),h=at[a+1]+f*(at[b+1]-at[a+1])-y;
      const w=at[a+2]+f*(at[b+2]-at[a+2])-z;
      segments.push(dx*x+dz*w,h,weights[a/3]+f*(weights[b/3]-weights[a/3]));
    }
    for(let i=0;i<triangle.length;i+=3){
      const a=triangle[i],b=triangle[i+1],c=triangle[i+2];
      const u=dz*at[a]-dx*(at[a+2]-z);
      const v=dz*at[b]-dx*(at[b+2]-z);
      const w=dz*at[c]-dx*(at[c+2]-z);
      if((u>0)!==(v>0))intersect(a,b,u,v);
      if((v>0)!==(w>0))intersect(b,c,v,w);
      if((w>0)!==(u>0))intersect(c,a,w,u);
    }
    return phi=>{
      const s=sin(phi),c=cos(phi);
      let distance=Infinity,pull=1;
      for(let i=0;i<segments.length;i+=6){
        const a=segments[i],b=segments[i+1],u=segments[i+3],v=segments[i+4];
        const m=a*c-b*s,n=u*c-v*s;
        if((m>0)===(n>0))continue;
        const t=m/(m-n),d=s*(a+t*(u-a))+c*(b+t*(v-b));
        if(d>.043*unit && d<distance){
          distance=d;pull=segments[i+2]+t*(segments[i+5]-segments[i+2]);
        }
      }
      return {distance,pull};
    }
  }
  return {section,y,z,sy,sx,unit};
}

function hairline(th,style,age,flow){
  const a=Math.abs(th);
  if(style==='loose-curls'){
    // Nothing is cut short: the edge is ragged, low over the forehead, lower over the ears and lowest behind.
    const ragged=.05*sin(th*9*flow+.4)+.035*cos(th*17)+.02*sin(th*29*flow);
    return 1.39+ragged+.8*smooth(.55,1.15,a)+.34*smooth(1.5,2.7,a);
  }
  const fade=style==='low-taper',coils=style==='tight-coils'||style==='round-twist',classic=style==='parted-wave';
  const front=style==='round-twist'?1.226:coils?1.078:fade?1.064:classic?1.042:1.087;
  const templeCut=(classic?.159:fade?.146:0)*smooth(32,72,age);
  const edge=fade?.015*sin(th*14*flow+.69)+.011*cos(th*21)+.007*sin(th*26*flow):0;
  const b=front+edge-(classic?.056:.013)*smooth(.2,.6,a)-templeCut*(.32+.68*smooth(.06,.48,a));
  const temple=b+(1.46-b)*(fade?smooth(.417,.942,a):smooth(.47,.83,a))+.082*smooth(.75,1.02,a);
  const sideburn=fade?.177*smooth(.803,1.036,a)*(1-smooth(1.036,1.472,a)):
    .286*smooth(.824,.998,a)*(1-smooth(1.063,1.412,a));
  return temple+sideburn+.527*smooth(1.687,2.112,a)+.268*smooth(1.98,2.859,a)
    -.045*smooth(2.28,2.4,a)*(1-smooth(2.4,2.54,a));
}

// Longitudes run from nape to nape. Section height is measured along
// the arc, so a fresh taper follows the temples around both ears. Limit
// the lattice to about two thousand faces before adding the loose locks.
export function sculptCut(part,at,skin,marks,rig,brim,normalsOf,age=30){
  const head=rig.index.get('Head'),neck=rig.index.get('neck_01');
  const {section,y,z,unit,sy}=scalp(at,skin,marks,head);
  const top=section(0)(.00001);
  const crop=part.groom==='crop',curl=part.groom==='curl',round=part.id==='round-twist',full=Boolean(part.full);
  const count=56,rows=18,row=rows+1,n=(count+1)*row;
  const position=new Float32Array(n*3),uv=new Float32Array(n*2),corners=new Uint16Array(n);
  const skinIndex=new Uint8Array(n*4),skinWeight=new Float32Array(n*4);
  const flowSign=(Math.floor(marks.eye_l[0]*10000)%2)?1:-1;
  const faces=[];
  for(let i=0;i<=count;i++){
    const theta=PI*(i/(count*.5)-1),angle=Math.abs(theta),limit=hairline(theta,part.id,age,flowSign);
    const dx=sin(theta),dz=cos(theta),line=section(theta);
    const front=1-smooth(.21,1.14,angle);
    for(let j=0;j<=rows;j++){
      const k=i*row+j,t=j/rows,phi=t*limit;
      let {distance:d,pull}=j?line(phi):top;
      if(!Number.isFinite(d))d=.112*sy;
      const h=cos(phi),r=sin(phi),side=r*dx,forward=r*dz;
      const crown=smooth(.02,.725,h);
      const base=.0015+.00085*sin(29*side+16*forward)*cos(22*forward);
      const rise=smooth(0,full?.15:curl?.291:.185,1-t);
      let lift,drag=0;
      if(full){
        // Thick all the way round and fullest beside the ears. The fringe stays close to the forehead.
        const low=1-smooth(.15,.75,h);
        const clumps=.011*sin(11*side+5*h)*cos(13*forward+4*side)+.008*sin(8*side+12*forward-9*h)
          +.005*cos(19*side-7*forward+15*h)+.006*sin(31*side+17*h)*cos(29*forward-13*side);
        // Every longitude meets at the crown: the clumps flatten out there so that it does not come to a point.
        lift=(.047+.013*(1-front)*low-.026*front*low+clumps*smooth(0,.3,r))*rise;
        if(part.compact)lift*=.57;
      }else if(curl){
        const knots=.0056*sin(24*side+9*h)*cos(32*forward+11*side)
          +.004*sin(18*side+27*forward-20*h)+.0047*cos(33*side-11*forward+24*h);
        const comb=round?smooth(-.18,.51,h):smooth(.28,.76,h);
        const volume=round?.032+.023*comb:.002+.030*comb;
        lift=(volume+knots*(round?.88:comb))*rise;
        drag=-.005*crown;
      }else if(crop){
        // Keep the taper short above the ear. Small neighbouring
        // locks follow a sweep from the crown towards one temple.
        const along=side*flowSign-.24*forward+.041*sin(6*forward+2*h);
        const fringe=smooth(.09,.76,forward)*smooth(.12,.63,h);
        const split=1-smooth(.012,.189,Math.abs(along-.173));
        const tufts=.00076*sin(27*along+4*h+sin(13*forward))
          +.00049*cos(13*side-21*forward+9*h)+.00038*sin(14*h+22*side);
        const top=.0098+.0044*fringe-.0031*split*fringe+tufts;
        lift=(.00067+top*crown)*rise;
        drag=-flowSign*.0026*crown*rise*(.22+.78*fringe);
      }else{
        // A crown part and a bank of ridges combed across the forehead.
        const flow=flowSign*side+.09*sin(3*forward)-.365;
        const channel=1-smooth(.01,.12,Math.abs(flow));
        const peak=(.008+.032*front*r+.018*max(0,-flowSign*side))*crown;
        const wave=.003*sin(28*flow+8*forward+3*sin(4*h));
        lift=rise*(.003+peak+(wave-.012*channel)*crown);
        // An inward translation near the temple can put the wave
        // under the skin, especially on a high forehead.
        drag=-.015*flowSign*crown*(1-channel)*rise*(1-smooth(.08,.614,side*flowSign));
      }
      d+=unit*(base+max(0,lift));
      position[3*k]=side*d+unit*drag;
      position[3*k+1]=y+h*d;
      position[3*k+2]=z+forward*d;
      const comb=crop?flowSign*.043*(1-angle*angle/(PI*PI))*smooth(.08,.96,h):0;
      uv[2*k]=i/count+comb;
      // The picture thins towards a tapered hairline. Loose curls are as thick at the ends as on top.
      uv[2*k+1]=full?1-.62*t:1-t;
      const bind=Math.min(1,Math.max(0,pull));
      skinIndex[4*k]=head;skinWeight[4*k]=bind;
      skinIndex[4*k+1]=neck;skinWeight[4*k+1]=1-bind;
      corners[k]=j?(i%count)*row+j:0;
      if(i&&j){
        const a=k-row-1,b=k-1,c=k-row;
        if(j>1)faces.push(a,c,b);
        faces.push(b,c,k);
      }
    }
  }
  if(brim)underBrim(position,brim);
  const index=Uint16Array.from(faces);
  const normal=normalsOf(position,corners,index,n);
  return {...part,grid:{columns:count,rows,flow:flowSign},position,index,normal,uv,skinIndex,skinWeight};
}
