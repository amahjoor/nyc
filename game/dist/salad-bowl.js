// Draw a cut salad in six centimetres of depth. Keep the shaped leaves,
// sliced tomatoes, onion, and the rolled lip in a single furniture batch.
const greens=[0x3e7727,0x94a828,0x638622,0x338338,0x5b8d30,0x467325];
const ivory=0xf9e7c4, plum=0x7c245e, tau=2*Math.PI;
function saladCup(f,u,v,y,stock){
  const body=stock==='blue'?0x4282a8:stock==='ceramic'?ivory:0xbe9860;
  // Rolled rim, inset foot, and a hollow at the edge of the bowl.
  f.lathe(u,v,[[y,.069],[y+.005,.071],[y+.008,.08],[y+.056,.101],
    [y+.061,.104],[y+.064,.103],[y+.064,.098],[y+.051,.094]],body,stock==='kraft'?3:6,20,false);
  f.lathe(u,v,[[y+.008,.077],[y+.052,.095],[y+.069,.059],[y+.071,.031]],0x467226,10,14);
}

export function saladBowl(m,f,u,v,y,seed,stock='kraft'){
  saladCup(f,u,v,y,stock);
  const phi=(seed%97)*.336;
  const point=(a,rad,h,side=0)=>f.point(u+rad*Math.cos(a)-side*Math.sin(a),v+rad*Math.sin(a)+side*Math.cos(a),h+y);
  for(let j=0;j<32;j++){
    const a=phi+j*2.4,r=Math.sqrt((j+.5)/32)*.087;
    const h=.081-.235*r+.016*Math.sin(a*4+phi)**2;
    // Fold each pair of leaf blades upward about an offset vein.
    const c=greens[(seed+j)%greens.length];
    const stem=point(a,r-.022,h-.017),tip=point(a,r+.019,h+.011,.006);
    for(const s of [-1,1]){
      const left=point(a,r-.014,h+.003,s*.013);
      const mid=point(a,r-.001,h+.014,s*.021);
      const right=point(a,r+.016,h+.005,s*.018);
      m.quad(stem,left,mid,tip,c,10);
      m.quad(stem,point(a,r,h),right,tip,c,10);
    }
  }
  for(let i=0;i<10;i++){
    const theta=phi+tau*i/10,r=.064+.012*Math.sin(i*2+phi);
    const x=u+r*Math.cos(theta),z=v+r*Math.sin(theta),h=y+.081+.006*Math.cos(i*4);
    if(i%2){
      // Cherry tomato halves with a cut face and two seeds.
      f.lathe(x,z,[[h-.014,.005],[h-.005,.016],[h,.017],[h+.004,.015]],0xbf2613,6,7);
      f.lathe(x,z,[[h+.004,.014],[h+.005,.012]],0xf25b31,10,7);
      for(const k of [-1,1])f.box(x+k*.006,z-.002,.003,.005,.002,h+.005,0xffce70,10);
    }else{
      f.lathe(x,z,[[h-.005,.019],[h+.003,.018]],0x3c7828,6,8);
      f.lathe(x,z,[[h+.003,.016],[h+.004,.015]],0xc5d784,10,8);
    }
  }
  // Short arcs of red onion interspersed with chickpeas or feta.
  for(let j=0;j<5;j++){
    const start=phi+1.256*j;
    for(let k=0;k<4;k++){
      const angle=start+k*.211,h=.097+.003*Math.sin(k*2.1+j);
      const p=(a,r)=>point(a,r,h);
      m.quad(p(angle,.038),p(angle,.041),p(angle+.212,.041),p(angle+.212,.038),k%2?plum:0xe0a4c4,10);
    }
    const x=u+.023*Math.cos(start),z=v+.023*Math.sin(start);
    if(stock==='ceramic')f.box(x,z,.019,.017,.017,y+.086,ivory,10);
    else f.lathe(x,z,[[y+.089,.006],[y+.096,.009],[y+.102,.006]],0xe0aa58,10,5);
  }
}

export function pressedJuice(f,u,v,y,seed){
  const paint=[0x77942e,0xdf8117,0xa3332a,0x52742a];
  for(let i=-1;i<=1;i++){
    const x=u+i*.086,h=y+.182,drink=paint[(seed+i+1)%4];
    f.lathe(x,v,[[y,.029],[y+.007,.034],[h-.061,.034],[h-.049,.029],[h-.024,.015],[h,.016]],drink,6,10);
    f.lathe(x,v,[[y+.037,.035],[h-.084,.035]],0xf6f0d0,3,10);
    f.lathe(x,v,[[h-.013,.02],[h+.005,.019]],0x432f23,4,10);
    f.box(x,v+.035,.021,.002,.018,y+.061,drink,3);
  }
}
