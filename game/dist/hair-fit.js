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

// Long cuts were tailored against the body. Build two profiles in bind
// space, one through the lining of the hair and one over the dressed back.
// Translate whole sections together so braids keep their cross-section
// and all the copies of a vertex on different UV islands still coincide.
export function drapeHair(pieces,eye,height){
  const hair=pieces.find(p=>p.kind==='hair' && !p.groom);
  if(!hair)return;
  const size=height/1.76,step=.024,rows=34;
  const inner=new Float32Array(rows).fill(Infinity),back=new Float32Array(rows);
  const p=hair.position;
  let end=0;
  for(let i=0;i<p.length;i+=3){
    const h=(eye[1]-p[i+1])/size,z=(eye[2]-p[i+2])/size;
    if(h<.052 || z<.134 || Math.abs(p[i])>.138*size)continue;
    const row=Math.min(rows-1,Math.round(h/step));
    end=Math.max(row,end);
    inner[row]=Math.min(inner[row],z);
    back[row]=Math.max(back[row],z);
  }
  if(end*step<.162)return;
  const outer=new Float32Array(rows);
  for(const part of pieces){
    if(!['skin','garment','uniform','suit'].includes(part.kind))continue;
    const v=part.position;
    for(let i=0;i<v.length;i+=3){
      const h=(eye[1]-v[i+1])/size,z=(eye[2]-v[i+2])/size;
      if(h<.07 || h>.81 || Math.abs(v[i])>.114*size || z<.096)continue;
      const row=Math.min(rows-1,Math.round(h/step));
      outer[row]=Math.max(outer[row],z);
    }
  }
  // Span sparse rows in a low-poly coat and round hard edges at the
  // collar. Bound the slope of the correction rather than the hair itself.
  const offsets=new Float32Array(rows);
  for(let i=0;i<=end;i++){
    if(!Number.isFinite(inner[i]))continue;
    // Strands sweeping around an ear can sit in front of the shoulders.
    const lining=Math.max(inner[i],back[i]-.058);
    let gap=0;
    for(let j=0;j<rows;j++)gap=Math.max(gap,outer[j]-.009*Math.abs(i-j)+.007-lining);
    for(let j=0;j<rows;j++)offsets[j]=Math.max(offsets[j],gap-.0075*Math.abs(i-j));
  }
  // Let the lining gather into the coat, especially across the outer
  // shoulder. Keep a plait round where it falls down the middle.
  const braid=hair.id.includes('braid');
  for(let i=0;i<p.length;i+=3){
    const h=(eye[1]-p[i+1])/size,z=(eye[2]-p[i+2])/size;
    if(h<.042 || z<.093)continue;
    const row=Math.min(rows-1,h/step),k=Math.floor(row);
    const move=offsets[k]+(offsets[Math.min(k+1,rows-1)]-offsets[k])*(row-k);
    const sweep=ease(.048,.225,h)*ease(.093,.147,z);
    const side=ease(.032,.128,Math.abs(p[i])/size);
    const tip=ease(.194,.25,h)*ease(end*step-.144,end*step-.024,h);
    const settle=braid?.746+.172*tip:.68+.191*tip-(.24-.113*tip)*side;
    p[i+2]-=size*sweep*settle*Math.min(.136,Math.max(0,move-.005));
    if(hair.id==='long01'){
      // A shallow U with individual wisps below it. Vary by material
      // position, never by vertex index or by UV chart.
      const x=p[i]/size;
      const edge=ease(.344,.641,h);
      const wave=Math.sin(62*x+12*z)+.414*Math.sin(193*x-91*z);
      p[i+1]+=size*edge*(.064*ease(.018,.155,Math.abs(x+.013))+.012*wave);
      p[i+2]-=size*edge*(.007+.006*wave);
    }
  }
  return hair;
}

export function fitPonytail(cut,marks){
  if(cut.position.length!==4049*3 || cut.index.length!==5352*3)return;
  // Nine broad strips at the end of the mesh lie across the direction
  // of growth. Replace them with fitted strands on the close model.
  cut.index=cut.index.slice(0,4700*3);
  cut.hairline=true;
  const p=cut.position,n=cut.normal,[x,y,z]=marks.eye_l;
  const scale=Math.abs(x)/.03;
  for(let i=2937*3;i<3533*3;i+=3){
    const h=(p[i+1]-y)/scale;
    const crown=ease(.016,.079,h);
    const back=ease(.061,.132,(z-p[i+2])/scale);
    const rise=.00175*scale*crown*back;
    for(let k=0;k<3;k++)p[i+k]+=n[i+k]*rise;
    // Long faces from the tie to the nape bridge a curved scalp.
    // Give them room over the occiput, fading before the ears and neck.
    const nape=ease(-.08,-.033,h)*(1-ease(.021,.065,h));
    const midline=1-ease(.019,.058,Math.abs(p[i])/scale);
    p[i+2]-=.00285*scale*back*midline*nape;
  }
}
