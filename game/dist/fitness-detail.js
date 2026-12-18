// One plane per floor, on an unglazed section of the side wall. The
// modelled gasket and the actual reflected view share these dimensions.
export function trainingMirror(room){
  const fitness=room.finish?.fitness;
  if(!fitness || room.depth<5.2 || fitness.zone==='boxing')return;
  const side=fitness.zone==='cycling'?1:-1;
  const start=Math.max(fitness.level ? .96 : 2.89,(room.returns?.find(edge=>edge.side===side)?.length||0)+.12);
  const end=Math.min(start+7.38,room.depth-.69);
  if(end-start<1.54)return;
  const count=Math.max(1,Math.round((end-start)/1.34));
  const a=side*(room.width/2-.052),bottom=.374,top=2.444;
  const sections=[];
  for(let i=0;i<count;i++){
    const b=start+i*(end-start)/count+.01,c=b+(end-start)/count-.02;
    sections.push([[a,b,bottom],[a,c,bottom],[a,c,top],[a,b,top]]);
  }
  return {a,start,end,bottom,top,side,sections};
}

export function trainingFinish(m,room){
  const {depth:d,width:w,finish:f}=room,half=w/2;
  const studio=f.floor==='wood',steel=0x464e51,silver=0x969d9c;
  const mirror=trainingMirror(room);
  if(mirror){
    const {a,start,end,top,bottom,side,sections}=mirror;
    m.box(a+side*.017,(start+end)/2,.026,end-start+.045,top-bottom+.058,bottom-.024,steel,5);
    for(const pane of sections){
      m.box(a,pane[0][1]-.01,.019,.013,top-bottom,bottom,steel,5);
    }
    for(const up of [bottom,top]){
      m.box(a,(start+end)/2,.069,end-start+.024,.048,up-.024,studio?0x9c7650:silver,studio?1:5);
    }
    m.box(a-side*.032,(start+end)/2,.043,end-start,.028,top+.024,room.light.strip,7);
  }
  for(const q of [-1,1]){
    const a=q*(half-.04);
    m.box(a,d/2,.065,d-.18,.118,0,0x2d3130);
    for(let b=1.6;b<d-.58;b+=2.98){
      // Recessed light washes in a narrow extruded aluminium rail.
      m.box(a,b,.092,1.586,.099,2.685,steel,5);
      m.box(a-q*.023,b,.065,1.516,.031,2.667,room.light.strip,7);
    }
  }
  if(studio){
    for(let b=.72;b<d-.35;b+=2.54){
      const span=Math.min(3.32,w*.47);
      for(let j=-4;j<=4;j++)m.box(0,b+j*.138,span,.092,.106,2.941,0x956f52,1);
      for(const sign of [-1,1])m.box(0,b+sign*.712,span,.038,.02,2.962,0xffedc8,7);
    }
    return;
  }
  // Ventilation trunk, spiral joints and circular supply diffusers.
  const duct=room.finish.fitness.club==='equinox'?0x576163:0x929b9d;
  m.rod([0,.073,2.89],[0,d-.056,2.89],.176,duct,5,.176,16);
  for(let b=.55;b<d-.23;b+=1.28){
    m.rod([0,b,2.89],[0,b+.032,2.89],.186,steel,5,.186,16);
    m.box(0,b,.07,.08,.186,2.91,steel);
  }
  for(let b=1.17;b<d-.56;b+=3.84){
    m.rod([0,b,2.885],[0,b,2.654],.119,duct,5);
    for(let j=0;j<3;j++)
      m.rod([0,b,2.704-j*.032],[0,b,2.677-j*.032],.226-.04*j,steel,5,.248-.04*j,16);
    for(const s of [-1,1]){
      const a=s*half*.765;
      m.box(a,b,.094,1.06,.073,2.828,steel,5);
      m.box(a,b,.068,1.025,.043,2.81,room.light.strip,7);
      for(const i of [-1,1])m.box(a,b+i*.47,.014,.022,.218,2.882,silver);
    }
  }
}

export function trainingFloor(ctx,r,right,rng){
  const {width:w,depth:d,finish:f}=r,mid=w/2;
  function mark(x,b,ww,dd,ink){ctx.fillStyle=ink;ctx.fillRect(x-ww/2,b-dd/2,ww,dd);}
  // Maple platforms with rubber drop strips.
  for(const rack of r.things.filter(t=>t.shape==='barbellRack')){
    const x=mid+right*rack.a,z=rack.b;
    mark(x,z,rack.w+.144,1.779,'#1b2223');
    for(let i=-4;i<=4;i++){
      const tint=['#a87c52','#b08a63','#ab865f','#b49469'][Math.floor(rng()*4)];
      mark(x+i*.109,z,.106,1.683,tint);
    }
    for(const s of [-1,1]){
      mark(x+s*.529,z,.024,1.68,f.accent);
      for(let i=0;i<55;i++){
        mark(x+s*(.615+rng()*.222),z+(rng()-.5)*1.48,.115*rng(),.015,'rgba(205,208,195,.088)');
      }
    }
  }
  if(f.floor==='wood'||d<7.2 || w<5.8)return;
  const start=Math.ceil(f.entryDepth+.54),run=Math.floor(d-start-1.28);
  if(run<2)return;
  mark(mid,start+run/2,1.403,run+.33,'#202929');
  for(let b=0;b<run;b++){
    mark(mid,start+.5+b,1.34,.998,b%2?'#3a5250':'#3b5855');
    for(let j=0;j<78;j++){
      mark(mid+(rng()-.5)*1.319,start+b+rng(),.009,.028,'rgba(255,250,209,.095)');
    }
  }
  for(const s of [-1,1]){
    mark(mid+s*.664,start+run/2,.039,run+.09,f.ink);
    mark(mid+s*.696,start+run/2,.022,run+.13,f.accent);
  }
  for(let b=0;b<=run;b++){
    for(const s of [-1,1]){
      mark(mid+s*.527,start+b,.24,.043,b%2?f.accent:f.ink);
      if(b)mark(mid+s*.594,start+b-.5,.114,.025,f.ink);
    }
    if(b===0 || b===run)mark(mid,start+b,1.34,.045,f.ink);
    if(b>0 && b<run && b%2===0){
      ctx.save();ctx.translate(mid,start+b);ctx.scale(.01,-.01);
      ctx.fillStyle=f.ink;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='italic 900 24px Arial, sans-serif';
      ctx.fillText(String(b).padStart(2,'0'),0,0);ctx.restore();
    }
  }
}

export function trainingWall(ctx,room,side,span,write){
  const {finish:f}=room,fitness=f.fitness;
  const studio=f.floor==='wood',contrasting=side>0 && !studio;
  const mirror=trainingMirror(room),after=mirror?.side===side;
  const ink=contrasting?f.ink:f.feature;
  ctx.save();
  ctx.beginPath();ctx.rect(0,0,span,3.1);ctx.clip();
  ctx.fillStyle=contrasting?f.feature:room.wall;ctx.fillRect(0,0,span,3.1);
  if(studio){
    for(let i=.02;i<span;i+=.134){
      ctx.fillStyle='rgba(114,73,42,.18)';ctx.fillRect(i,0,.011,3.1);
      ctx.fillStyle='rgba(254,244,232,.31)';ctx.fillRect(i+.012,0,.014,3.1);
    }
  }else{
    for(let n=0;n*.147<span;n++){
      const x=n*.147;
      ctx.fillStyle=n%8?'rgba(19,23,23,.05)':'rgba(23,29,29,.16)';
      ctx.fillRect(x,0,.008,3.1);
    }
    ctx.fillStyle=f.accent;
    if(!after)for(let j=-3;j<=3;j++){
      const x=span*.77+j*.184;
      ctx.beginPath();ctx.moveTo(x,.15);ctx.lineTo(x+.082,.15);
      ctx.lineTo(x-1.08,2.6);ctx.lineTo(x-1.162,2.6);ctx.closePath();ctx.fill();
    }
  }
  ctx.fillStyle=studio?'#805e43':'#21292b';ctx.fillRect(0,2.586,span,.514);
  ctx.fillStyle=f.accent;ctx.fillRect(0,2.583,span,.035);ctx.fillRect(0,2.806,span,.014);
  const width=span;
  if(after){
    const roomRight=room.tx*room.nz-room.tz*room.nx;
    const length=room.depth-mirror.end-.08;
    if(side*roomRight<=0)ctx.translate(span-length,0);
    span=length;
  }
  if(span>1.6){
    const mark=f.zones[side<0?0:1];
    const center=studio || after ? span*.5 : span*.373;
    const font=studio?'Georgia, serif':'"Arial Black", Arial, sans-serif';
    // Write in physical units so the mural meets the rail on short returns.
    write(ctx,mark,center,1.295,span*(after ? .878 : .544),studio ? .544 : .813,font,ink);
    if(span>4)write(ctx,studio?f.title:('0'+(1+fitness.level)+'     /     '+f.line),center,1.939,
      span*.55,.153,'Arial, sans-serif',ink);
    if(!studio && !after && span>8.3){
      write(ctx,fitness.level?'02':'01',span*.877,1.32,span*.19,1.723,'Arial, sans-serif',ink);
      write(ctx,'FLOOR',span*.877,2.174,span*.178,.185,'Arial, sans-serif',ink);
    }
  }
  ctx.restore();
  span=width;
  const wash=ctx.createLinearGradient(0,0,0,3.1);
  wash.addColorStop(0,'rgba(0,0,0,.33)');wash.addColorStop(.21,'rgba(255,248,214,.11)');
  wash.addColorStop(.76,'rgba(9,12,12,.08)');wash.addColorStop(1,'rgba(7,8,8,.42)');
  ctx.fillStyle=wash;ctx.fillRect(0,0,span,3.1);
}
