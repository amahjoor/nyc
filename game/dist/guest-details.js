// Fitted additions to the four stock haircuts and outfits. Coordinates are
// millimetres relative to the eye line and crown axis in the modelled pose.
// Each guest adds one indexed piece, packed into the crowd's existing atlas.
const {sin,cos,PI,abs,max,min}=Math;
const tau=2*PI;
const ramp=(a,b,x)=>max(0,min(1,(x-a)/(b-a)));
const palettes={
  ringlets:['#15241a','#193722','#225332','#2a6637','#418849','#65a74d','#e2e6ec','#afa798'],
  'blond-shag':['#61412e','#a68259','#c9aa7a','#dec294','#eed5aa','#f8e6c5','#e4e8f2','#ffffff'],
  twists:['#100e12','#1c1719','#292327','#403437','#736967','#b5b1ad','#f1f1ec','#faffff'],
  'side-cap':['#141418','#232329','#271a18','#49312a','#975c32','#c58c4c','#efc878','#dedbd2'],
};

// Shape the two stock long cuts before splitting UV seams and computing normals.
export function fitGuestHair(style,p,marks){
  const z=marks.crown[2],y=marks.eye_l[1];
  if(style==='blond-shag'){
    // Bring the shag up from the chest to the jaw and sweep the tips out.
    for(let i=0;i<p.length;i+=3){
      const drop=y-p[i+1],ends=ramp(.04,.25,drop);
      if(drop>.04)p[i+1]+=(drop-.04)*.57;
      p[i]*=1-.1*ramp(-.08,0,drop)+.09*ends;
      p[i+2]+=.019*ends;
    }
  }else if(style==='side-cap'){
    // Tuck the hair inside the crown, down to the sweatband.
    for(let i=0;i<p.length;i+=3){
      const tuck=ramp(-.005,.015,p[i+1]-y);
      p[i]*=1-.19*tuck;
      p[i+2]=z+(p[i+2]-z)*(1-.09*tuck);
    }
  }
}

export function guestDetails(style,marks,rig,normalsOf){
  const palette=Object.hasOwn(palettes,style) && palettes[style];
  if(!palette)return;
  const position=[],uv=[],faces=[],skinIndex=[],skinWeight=[],corners=[];
  const y=marks.eye_l[1],z=marks.crown[2],head=rig.index.get('Head'),chest=rig.index.get('spine_03');
  // Join rings of a surface, welding the two normals along the seam.
  function patch(cols,rows,sample,closed=true,bone=head){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const k=position.length/3,[a,b,c,colour,mix=0]=sample(i/cols,j/rows);
      position.push(a*.001,y+b*.001,z+c*.001);
      uv.push((colour%4+.5)/4,((colour>>2)+.5)/2);
      skinIndex.push(bone,chest,0,0); skinWeight.push(1-mix,mix,0,0);
      corners.push(closed&&i===cols?k-cols:k);
      if(i&&j){
        const p=k-cols-2;
        faces.push(p,p+1,k,p,k,k-1);
      }
    }
  }
  function bead(x,h,d,r,ink,bone=head){
    patch(8,5,(u,t)=>{
      const a=tau*u,b=PI*(t-.5);
      return [x+r*cos(b)*sin(a),h+r*sin(b),d+r*cos(b)*cos(a),ink];
    },true,bone);
  }
  // Hanging strands run from root to tip. A varying phase rolls the ridges
  // around the core instead of laying a flat braid over the face.
  function strand(steps,sides,point,bone=head){
    patch(sides,steps,(u,t)=>{
      const [x,h,d,r,ink,mix,twist=0]=point(t);
      const a=tau*u+twist;
      return [x+r*cos(a),h,d+r*sin(a),ink,mix];
    },true,bone);
  }
  if(style==='blond-shag' || style==='ringlets'){
    for(const ear of [marks.ear_l,marks.ear_r]){
      const x=ear[0]*1000,h=(ear[1]-y)*1000,d=(ear[2]-z)*1000;
      bead(x,h+2,d+3,3.6,6);
      if(style==='blond-shag' && x<0)bead(x,h-3,d+3,2.5,7);
    }
  }
  if(style==='blond-shag'){
    // A narrow off-centre part. Locks of different widths cross one eye
    // and flip out at the jaw, leaving the other eye visible.
    for(let i=0;i<41;i++){
      const side=i<25?-1:1,phase=i*2.4,spread=side<0?i/25:(i-25)/16;
      const end=side*(side<0?12+54*spread:47+22*spread);
      const length=197+16*sin(phase)+24*spread;
      strand(18,4,t=>{
        const fall=sin(min(1,t*2)*PI/2);
        const x=12+(end-12)*fall+10*sin(6*t+phase*.14)*sin(PI*t)+6*cos(phase)+side*11*t**7;
        const d=52+(78-23*spread**2)*sin(min(1,t*2.18)*PI/2)-14*t**4+cos(phase)*4;
        return [x,110-t*length,d,(1.47+1.07*sin(phase))*(1-.94*t**4),t<.06?2:3+i%3];
      });
    }
    bead(12,(marks.lips[1]-y)*1000-10,(marks.lips[2]-z)*1000-2,1.85,6);
  }
  if(style==='ringlets'){
    // Irregular overlapping corkscrews soften the barber cut at the brow.
    for(let i=0;i<61;i++){
      const a=(i-30)*.046,phase=i*2.4,side=abs(sin(a)),length=43+17*sin(phase)+14*cos(3*phase)+61*side**3;
      strand(22,5,t=>{
        const spin=phase+t*(11+5*side+6*sin(phase)),r=4+2*cos(phase);
        return [(100+6*t)*sin(a)+r*sin(spin),66+12*sin(3*phase)-length*t,
          (118+11*t+6*sin(phase))*cos(a)+r*cos(spin),2.45*(1-.96*t**5),1+i%3];
      });
    }
  }
  if(style==='twists'){
    // One twist drops across the bridge, the rest fan out at the temples.
    // [root angle, end x, drop below eyes, end depth, girth]
    const twists=[[.27,9,107,141,6.3],[-.78,-73,175,91,6], [.86,70,145,83,5.6],
      [-1,-92,193,70,7],[1.12,88,169,68,6.2],[-1.31,-101,145,47,6.4],
      [1.47,100,127,28,6.3],[-1.7,-92,165,16,7],[1.83,92,151,0,6.7]];
    for(let i=0;i<10;i++){
      const a=2+i*(tau-4)/9;
      twists.push([a,96*sin(a),142+22*sin(7*a),103*cos(a)-12,7]);
    }
    twists.forEach(([a,end,drop,depth,r],i)=>{
      const x=63*sin(a),d=62*cos(a),phase=i*3.7;
      strand(38,7,t=>{
        const fall=ramp(0,.28,t),wave=phase+17*t;
        const arc=sin(PI*t);
        return [x+(end-x)*t+sin(a)*(16*arc+9*fall)+2*sin(wave),
          94-(94+drop)*t+11*sin(PI*t*2)*(1-t),
          d+(depth-d)*fall+cos(a)*6*arc+1.7*cos(wave),
          r*(.89+.12*cos(phase+77*t))*(1-.21*t**3-.72*t**44),i%4===0?2:1,0,20*t];
      });
    });
    for(const side of [-1,1]){
      strand(36,5,t=>[side*(1-t)*(60+23*sin(t*PI)-15*(1-ramp(0,.12,t))), -124-275*t,
        14+93*min(1,t*1.27)+6*sin(PI*t)-63*(1-ramp(0,.13,t)),1.35, t<.82?4:5],chest);
    }
    bead(0,-398,107,4,6,chest);
    bead(0,-410,106,3,6,chest);
    strand(8,6,t=>[0,-400-t*38,107-8*t,1.2+1.6*sin(PI*t),5],chest);
  }
  if(style==='side-cap'){
    patch(60,14,(u,t)=>{
      const a=tau*u,cap=PI*.5*ramp(.24,1,t);
      const r=cos(cap)**.79*(1-.013*cos(6*a));
      return [102*r*sin(a),12+42*min(1,t/.24)+90*sin(cap)+(13*cos(a)-5*sin(a))*r,
        9+120*r*cos(a),t<.08?0:1];
    });
    bead(0,144,9,5,0);
    patch(60,1,(u,t)=>{
      const a=tau*u;
      return [(73+t*29)*sin(a),12+13*cos(a)-5*sin(a),9+(92+t*28)*cos(a),0];
    });
    for(let i=0;i<6;i++){
      const a=(i+.5)*tau/6;
      bead(93*sin(a),93+12*cos(a),9+109*cos(a),3,0);
    }
    // Dense curved lower edge under the textured cheek and moustache layer.
    patch(56,8,(u,t)=>{
      const a=(u-.5)*PI*1.1,side=abs(sin(a)),chin=1-side**2;
      const fringe=1.3*cos(71*a)+sin(89*a);
      return [(83-10*(1-t))*sin(a),-144+49*t+(40+6*t)*side**3+fringe,
        14+(103-22*(1-t)**3)*cos(a)+chin*1.3*sin(37*a),t<.3?0:2];
    },false);
    // The bill turns to the wearer's left. Close the outer edge so it
    // reads as a thin solid brim even from the side.
    function bill(u,t,under){
      const a=2*u-1,angle=1.12;
      const x=79*a,d=55+t*(113-30*a*a);
      return [x*cos(angle)+d*sin(angle),21-9*a-4*a*a-4*t-4*under,
        d*cos(angle)-x*sin(angle)+9,under?0:1];
    }
    patch(28,3,(u,t)=>bill(1-u,t,0),false);
    patch(28,3,(u,t)=>bill(u,t,1),false);
    patch(28,1,(u,t)=>bill(u,1,1-t),false);
    patch(8,1,(u,t)=>bill(0,u,t),false);
    patch(8,1,(u,t)=>bill(1,1-u,t),false);
    for(const side of [-1,1]){
      // Long waved sections sweep over the shirt. Blend the ends into
      // the chest binding so the colour break stays over the shoulders.
      for(let i=0;i<22;i++){
        const phase=i*2.4+side,spread=(i%7-3)*12;
        const length=278+45*sin(phase)+22*cos(i*7)+side*6;
        strand(25,5,t=>{
          const wave=phase+14*t,tip=ramp(.55,.95,t);
          const x=86+31*sin(t*2.1)+spread*t+10*sin(wave)+13*tip*cos(phase);
          const d=35+14*sin(phase)+t*129+9*sin(PI*t)+7*cos(wave);
          const shade=tip+.22*cos(phase)+(side>0?.15:-.11);
          return [side*x,22-length*t,d,(6+3*cos(i))*(1-.96*t**4),
            shade<.28?2:shade<.5?3:shade<.74?4:shade<1?5:6,ramp(.21,.76,t)];
        });
      }
    }
  }
  const at=Float32Array.from(position),index=Uint16Array.from(faces);
  return {kind:'trim',id:style,palette,position:at,index,normal:normalsOf(at,corners,index,corners.length),
    uv:Float32Array.from(uv),skinIndex:Uint8Array.from(skinIndex),skinWeight:Float32Array.from(skinWeight)};
}
