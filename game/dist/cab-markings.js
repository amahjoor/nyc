// The cab top and lettering share the painted chassis, door and lamp draws.
// Dimensions in metres. A pair of small panels on the roof receive their
// individual numbers from the same character sheet as the licence plates.
export function cabTop(y,z,emit) {
  // Sweep a rounded, stepped profile around the fitting. Start on the
  // passenger side and run around the nose of the light toward the driver.
  const ring=(w,d,h,r)=>[
    [-w+r,h,d],[w-r,h,d],[w-r*.26,h,d-r*.26],[w,h,d-r],
    [w,h,-d+r],[w-r*.26,h,-d+r*.26],[w-r,h,-d],[-w+r,h,-d],
    [-w+r*.26,h,-d+r*.26],[-w,h,-d+r],[-w,h,d-r],[-w+r*.26,h,d-r*.26],
  ];
  const quad=(a,b,c,d,kind)=>{
    const dx=b[0]-a[0],dz=b[2]-a[2],dy=c[1]-b[1];
    const crossY=dz*(c[0]-b[0])-dx*(c[2]-b[2]);
    const len=Math.hypot(dx*dy,crossY,dz*dy)||1;
    const n=[-dz*dy/len,crossY/len,dx*dy/len];
    for(const p of [a,b,c,a,c,d])emit([p[0],p[1]+y,p[2]+z],n,kind);
  };
  let low=ring(.323,.146,-.028,.036);
  function course(w,d,h,r,kind){
    const high=ring(w,d,h,r);
    for(let i=0;i<12;i++){
      const j=(i+1)%12;
      quad(low[i],low[j],high[j],high[i],kind);
    }
    low=high;
  }
  course(.34,.151,.031,.042,'rubber');
  course(.33,.144,.043,.04,'steel');
  course(.31,.131,.048,.032,'trim');
  course(.296,.131,.161,.032,'trim');
  course(.28,.122,.173,.034,'steel');
  course(.264,.112,.178,.036,'trim');
  for(let i=0;i<12;i++){
    for(const p of [[0,.178,0],low[i],low[(i+1)%12]]){
      emit([p[0],p[1]+y,p[2]+z],[0,1,0],'trim');
    }
  }
  for(const s of [-1,1]){
    const panel=(a,b,bottom,top,depth,kind)=>{
      const p=(x,h)=>[x*s,h,depth*s];
      quad(p(a,bottom),p(b,bottom),p(b,top),p(a,top),kind);
    };
    panel(-.168,.168,.05,.159,.132,'rubber');
    for(const t of [-1,1]){
      const x=t*.214;
      panel(x-.039,x+.039,.062,.15,.133,'cab');
      for(let k=-1;k<=1;k++)panel(x-.031,x+.031,.104+k*.021,.11+k*.021,.134,'steel');
    }
  }
  return {y:y+.105,z,depth:.135};
}

// Letterforms cut from dark vinyl. Map the graphic onto the actual door
// skin, following the width and sweep of the car at every corner.
export function cabDoor(point,emit,side,scale=1){
  function poly(coords,kind='ink'){
    const p=coords.map(([u,h])=>point(u*scale,h*scale,kind==='paint'?.012:.007));
    for(let i=1;i<p.length-1;i++){
      const a=p[0],b=p[i],c=p[i+1];
      const facing=(b[1]-a[1])*(c[2]-a[2])-(c[1]-a[1])*(b[2]-a[2]);
      for(const v of (side*facing>0?[a,b,c]:[a,c,b]))emit(v,[side,0,0],kind);
    }
  }
  const bar=(x,y,w,h,kind)=>poly([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],kind);
  bar(-.307,-.07,.039,.14);
  bar(-.213,-.07,.039,.14);
  poly([[-.269,.07],[-.211,-.005],[-.211,-.07],[-.269,.006]]);
  poly([[-.167,.07],[-.119,.07],[-.074,-.011],[-.119,-.011]]);
  poly([[-.108,-.012],[-.068,.07],[-.023,.07],[-.068,-.012]]);
  bar(-.113,-.07,.043,.066);
  bar(-.016,-.048,.042,.096);
  for(const dir of [-1,1]){
    poly([[-.016,dir*.047],[.007,dir*.07],[.086,dir*.07],[.111,dir*.047],[.069,dir*.033],[.022,dir*.033]]);
    bar(.068,dir>0?.012:-.048,.043,.036);
  }
  const badge=[];
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    badge.push([.225+Math.cos(a)*.103,Math.sin(a)*.103]);
  }
  // A fan around the middle hugs the outward bow of the panel.
  for(let i=0;i<32;i++)poly([[.225,0],badge[i],badge[(i+1)%32]]);
  bar(.161,.021,.128,.036,'paint');
  bar(.204,-.067,.042,.089,'paint');
}
