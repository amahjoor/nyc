// Small fittings share the car's existing paint and trim draw. All points
// are in body space, with +Z toward the road ahead.
function quad(emit,a,b,c,d,material,toward) {
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
  const u=d[0]-a[0],v=d[1]-a[1],w=d[2]-a[2];
  const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
  const len=Math.hypot(nx,ny,nz);
  if(len<1e-10)return;
  const reverse=nx*toward[0]+ny*toward[1]+nz*toward[2]<0;
  const f=(reverse?-1:1)/len,normal=[nx*f,ny*f,nz*f];
  for(const p of (reverse?[a,d,c,a,c,b]:[a,b,c,a,c,d]))emit(p,normal,material);
}

// Place the cut on the same ring edges as the moving hood. Independent
// points sampled from a smooth curve can slip under a faceted panel.
export function hoodSeams(emit,d,{stations,rings}){
  for(const side of [-1,1]){
    let old;
    for(let i=0;i<stations.length;i++){
      const station=stations[i];
      if(station<d.faceRun+.038 || station>d.cowl-.04)continue;
      const [x,y,z]=rings[i][11];
      const next=[[side*(x-.0034),y+.0034,z],[side*(x+.0034),y+.0023,z]];
      if(old)quad(emit,old[0],next[0],next[1],old[1],'dark',[0,1,0]);
      old=next;
    }
  }
}

// A shallow folded edge over the tailgate. Carry the shoulder line
// around the glass, with a black underside and a slim high stop lamp.
export function roofLip(emit,d,shell){
  const x=d.rearD-.048,width=shell.roofWidth(x);
  const y=shell.top(x),z=d.L*.5-x;
  const reach=d.lip;
  let last;
  for(let i=-5;i<=5;i++){
    const t=i/5,k=t*t;
    const a=width*t*.96,b=y-.036*k,c=z+.038*k;
    const top=[a,b+.011,c-reach],root=[a,b-.008,c+.02];
    const rim=[a,b-.032,c-reach+.006],low=[a,b-.066,c+.005];
    if(last){
      quad(emit,last.root,root,top,last.top,'paint',[0,1,0]);
      quad(emit,last.top,top,rim,last.rim,'paint',[0,0,-1]);
      quad(emit,last.rim,rim,low,last.low,'gloss',[0,-1,0]);
    }
    if(Math.abs(i)===5)quad(emit,root,top,rim,low,'paint',[i,0,0]);
    last={root,top,rim,low};
  }
  const strip=(a,b,y0,y1,offset)=>[[-a,y0,z-reach-offset],[a,y0,z-reach-offset],
    [b,y1,z-reach-offset],[-b,y1,z-reach-offset]];
  quad(emit,...strip(.246,.272,y-.03,y+.009,.003),'gloss',[0,0,-1]);
  quad(emit,...strip(.223,.237,y-.023,y+.003,.006),'stop',[0,0,-1]);
}

export function doorPull(emit,side,x,y,z,kind) {
  const toward=[side,0,0];
  // A dark oval recess is visible below the grip, with two short returns
  // into the door. Keep the polished upper edge a separate normal.
  const pt=(u,h,d)=>[side*(x+d),y+h,z+u];
  let old;
  for(const [u,r] of [[-.094,.003],[-.074,.031],[.061,.031],[.089,.005]]){
    const next=[pt(u,-r-.011,.012),pt(u,r-.011,.012)];
    if(old)quad(emit,...old,next[1],next[0],'dark',toward);
    old=next;
  }
  old=null;
  for(const [u,h,d] of [[-.095,.011,.008],[-.069,.016,.041],[.053,.014,.042],[.082,.009,.011]]){
    const next=[pt(u,-h,d-.007),pt(u,-h*.51,d),pt(u,h*.45,d),pt(u,h,d-.008)];
    if(old)for(let i=0;i<3;i++)quad(emit,old[i],old[i+1],next[i+1],next[i],i===0?'trim':kind,toward);
    old=next;
  }
  quad(emit,pt(.03,.003,.043),pt(.041,.003,.043),pt(.041,-.004,.043),pt(.03,-.004,.043),'dark',toward);
}

// In housing coordinates, from the inboard lower corner around the rim.
export const mirrorOutline=[[-.099,-.025],[-.073,-.055],[.076,-.053],[.116,-.023],
    [.111,.022],[.079,.051],[-.047,.068],[-.087,.049]];

export function mirrorHousing(emit,side,x,y,z,kind) {
  // A trapezoidal glass aperture, mirror seal and convex painted cap.
  // Cant the glass towards the driver. The lower shell is black plastic.
  const ring=(scale,d)=>mirrorOutline.map(([u,h])=>
      [side*(x+u*scale),y+h*scale,z+d-.24*u*scale]);
  let old=ring(.84,-.054);
  // Fill the inset face with a fan, keeping its normal identical across it.
  const centre=[side*x,y,z-.054],normal=[-.233*side,0,-.972];
  for(let i=0;i<8;i++){
    const a=old[i],b=old[(i+1)%8];
    for(const p of side===1?[centre,b,a]:[centre,a,b])emit(p,normal,'chrome');
  }
  const shell=(scale,d,finish)=>{
    const next=ring(scale,d);
    for(let i=0;i<8;i++){
      const j=(i+1)%8;
      const toward=[old[i][0]+old[j][0]-2*side*x,old[i][1]+old[j][1]-2*y,d];
      quad(emit,old[i],old[j],next[j],next[i],i<3?'trim':finish,toward);
    }
    old=next;
  };
  shell(.96,-.062,'gloss');shell(1,-.046,'trim');
  shell(.95,.02,kind);shell(.72,.056,kind);
  quad(emit,old[0],old[7],old[6],old[1],kind,[0,0,1]);
  quad(emit,old[6],old[5],old[2],old[1],kind,[0,0,1]);
  quad(emit,old[5],old[4],old[3],old[2],kind,[0,0,1]);
  const mark=(u,h,d)=>[side*(x+u),y+h,z+d-.24*u];
  quad(emit,mark(.014,-.009,.058),mark(.077,-.007,.057),
    mark(.077,.005,.057),mark(.014,-.001,.058),'silver',[0,0,1]);
}

// Sample both bow and crown from the same cross sections as the glass.
function glassSurface({rings,stations},[start,end],direction) {
  const run=end-start;
  const read=(row,u)=>{
    const x=row[12][0]*Math.abs(u);
    let k=12;
    while(k<15 && x<row[k+1][0])k++;
    const a=row[k],b=row[k+1],t=(a[0]-x)/Math.max(.0001,a[0]-b[0]);
    return [Math.sign(u)*x,a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])];
  };
  return (u,h,offset)=>{
    const x=start+run*h;
    let i=1;
    while(i<stations.length-1 && x>stations[i])i++;
    const a=read(rings[i-1],u),b=read(rings[i],u);
    const t=(x-stations[i-1])/(stations[i]-stations[i-1]);
    return [a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])+offset,a[2]+t*(b[2]-a[2])+direction*offset];
  };
}

// A rear windscreen can begin well ahead of the rear axle. Follow
// the bonded strip itself so the stop lamp also fits a long fastback.
export function highStop(emit,shell){
  const {glass}=shell,pane=glass.rear;
  const run=pane[1]-pane[0];
  if(run<.002)return;
  const at=glassSurface(shell,pane,-1),band=glass.band(pane)/run;
  function strip(half,start,end,offset,kind){
    let old;
    for(let i=-3;i<=3;i++){
      const u=half*i/3;
      const next=[at(u,start*band,offset),at(u,end*band,offset)];
      if(old)quad(emit,old[0],next[0],next[1],old[1],kind,[0,1,-1]);
      old=next;
    }
  }
  strip(.31,.01,1.33,.004,'gloss');
  strip(.28,.17,1.21,.009,'stop');
}

// The two resting blades sit on different arcs, the arms below them.
export function frontWipers(emit,shell) {
  const pane=shell.glass.screen,run=pane[1]-pane[0];
  // An upright off-roader has very little horizontal run, even though
  // the screen itself is tall enough for a full sweep.
  if(run<.04)return;
  const at=glassSurface(shell,pane,1);
  for(const [lo,hi,lift] of [[-.91,.004,.053],[.055,.94,.028]]){
    const width=.008/Math.max(.4,run);
    let old;
    for(let i=0;i<=6;i++){
      const t=i/6,u=lo+(hi-lo)*t,h=.064+lift*t;
      const next=[at(u,h-width,.006),at(u,h+width,.006),at(u,h,.013)];
      if(old){
        quad(emit,old[0],next[0],next[2],old[2],'dark',[0,1,1]);
        quad(emit,old[2],next[2],next[1],old[1],'trim',[0,1,1]);
      }
      old=next;
    }
    const mid=(lo+hi)*.5,h=.064+lift*.5;
    quad(emit,at(lo+.14,.01,.015),at(mid,h-width,.018),at(mid,h+width,.018),at(lo+.14,.04,.015),'gloss',[0,1,1]);
  }
}

// Complete the open loft at the rim of the cockpit. Follow the actual sheet
// metal, including the station where a moving door splits from the quarter.
export function cockpitTrim(emit,d,{rings,stations,glass,cuts},onDoor){
  const at=x=>stations.findIndex(s=>Math.abs(s-x)<.0016);
  const foot=at(glass.screen[0]),rail=at(d.header+.028),rear=at(d.rearD);
  const down=[0,-1,0],up=[0,1,0],back=[0,0,-1],forward=[0,0,1];
  const shift=([x,y,z],dx,dy,dz)=>[x+dx,y+dy,z+dz];
  for(const side of [-1,1]){
    const p=(i,j)=>rings[i][side===1?j:rings[i].length-j];
    const inside=[-side,0,0],outside=[side,0,0];
    // Lined A-pillars. Their undersides and the trailing header remain
    // fixed when the door, its polished top edge and the mirror swing.
    for(let i=foot;i<rail;i++){
      const a=p(i,10),b=p(i+1,10),c=p(i+1,12),e=p(i,12);
      const f=shift(a,-side*.025,-.012,-.011),g=shift(b,-side*.025,-.012,-.011);
      quad(emit,a,b,g,f,'gloss',outside);
      quad(emit,f,g,c,e,'trim',back);
    }
    for(let j=10;j<16;j++){
      const a=p(rail,j),b=p(rail,j+1),e=shift(a,0,-.039,-.014),c=shift(b,0,-.039,-.014);
      quad(emit,a,b,c,e,'gloss',back);
      quad(emit,e,c,p(rail-1,j+1),p(rail-1,j),'trim',down);
    }
    const sill=i=>{
      const a=p(i,9),[x,y,z]=a;
      return [a,[x-side*.026,y+.011,z],[x-side*.046,y+.012,z],
        [x-side*.061,y+.009,z],[x-side*.104,y+.004,z],
        [x-side*.12,y-.017,z],[x-side*.102,d.clear+.22,z]];
    };
    for(let i=foot;i<rear;i++){
      const a=sill(i),b=sill(i+1);
      const line=()=>{
        for(const [j,kind] of ['paint','silver','dark','trim','trim','trim'].entries())
          quad(emit,a[j],b[j],b[j+1],a[j+1],kind,j>=4?inside:up);
      };
      const x=(stations[i]+stations[i+1])/2;
      if(x>cuts[0] && x<cuts[1])onDoor(side,line);
      else line();
    }
    // Bulkhead behind the final pair of headrests and the shallow ledge
    // under the wipers. Both end at the cabin floor, even at low detail.
    for(const end of [foot,rear]){
      const near=end===foot;
      for(let j=near?10:9;j<16;j++){
        const a=p(end,j),b=p(end,j+1);
        const floor=([x,,z])=>[x,d.clear+.11,z];
        quad(emit,a,b,floor(b),floor(a),'trim',near?back:forward);
      }
    }
  }

  // The folded top has three fabric folds on a MINI and a low sculpted
  // tonneau on a larger car. A narrow brake lens sits in its trailing lip.
  const canvas=d.openTop==='canvas',tall=canvas?.135:.048;
  const origin=d.L/2-d.rearD,span=Math.min(.365,d.deck*.54),width=d.W*.412;
  function point(t,depth,h){
    const edge=Math.abs(t),round=Math.sqrt(1-edge**8);
    return [width*t,d.deckY-.017*edge*edge+h*round,
      origin-span*(.48+(depth-.48)*(.65+.35*round))-.046*edge*edge];
  }
  const skin=canvas?'canvas':d.openTop==='roadster'?'gloss':'paint';
  const profile=[[0,-.055],[0,.018],[.05,tall*.83],[.12,tall]];
  if(canvas)for(const k of [.28,.52,.76])
    profile.push([k,tall*.83],[k+.02,tall*.72],[k+.038,tall*.98]);
  profile.push([.9,tall*.72],[1,.019],[1,-.05]);
  for(let i=-10;i<10;i++){
    const left=i/10,right=left+.1;
    for(let j=0;j<profile.length-1;j++){
      const a=profile[j],b=profile[j+1];
      const kind=canvas && b[1]<a[1] && b[1]===tall*.72?'dark':
        j===0?'trim':j===1?'silver':skin;
      quad(emit,point(left,...a),point(right,...a),point(right,...b),point(left,...b),
        kind,[left,1,j===0?1:j===profile.length-2?-1:0]);
    }
  }
  for(const s of [-1,1]){
    const x=s*width,z=origin-span*.5-.046;
    quad(emit,[x,d.deckY-.06,z+.16],[x,d.deckY-.06,z-.16],
      [x,d.deckY-.017,z-.16],[x,d.deckY-.017,z+.16],'trim',[s,0,0]);
  }
  const led=(t,z,h)=>point(t,z,h);
  for(let i=-3;i<3;i++){
    const a=.087*i,b=a+.087;
    quad(emit,led(a,1.008,.001),led(b,1.008,.001),led(b,.971,.032),led(a,.971,.032),'stop',back);
  }
}
