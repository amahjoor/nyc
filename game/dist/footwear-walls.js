const strap={
  court:'BASKETBALL   /   NEW YORK',vault:'FOOTWEAR    +    ARCHIVE',
  track:'RUN SPECIALISTS   •   N Y C',skate:'BOARDS   /   SHOES   /   APPAREL',
  garden:'THE FOOTWEAR COLLECTION',salon:'SHOES   •   ACCESSORIES',
  bench:'LEATHER GOODS    •    BOOTS',stock:'SHOES   /   ACCESSORIES'
};
const pair=[-1,1],cream='#fcf1d5';

export function footwearFloor(ctx,room,right){
  const {width:w,depth:d,finish:f}=room,type=f.footwear;
  ctx.save();
  ctx.beginPath();ctx.rect(0,.066,w,d-.076);ctx.clip();
  if(type==='court'){
    const lane=Math.min(2.419,w*.425);
    ctx.strokeStyle='#f8ecd3';ctx.lineWidth=.042;
    ctx.strokeRect(w/2-lane/2,d*.326,lane,d*.701);ctx.fillStyle=ctx.strokeStyle;
    ctx.beginPath();ctx.arc(w/2,d*.326,lane/2,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle=f.feature;ctx.lineWidth=.075;
    ctx.beginPath();ctx.arc(w/2,d-.54,w*.489,Math.PI,Math.PI*2);ctx.stroke();
    for(const s of pair)for(let i=0;i<5;i++)ctx.fillRect(w/2+s*lane/2-.095,d*.401+i*.489,.19,.039);
  }else if(type==='track'){
    ctx.fillStyle='#ac483a';ctx.fillRect(w/2-1.066,0,2.132,d);
    ctx.fillStyle='#efeadd';
    for(let i=-1;i<=1;i++)ctx.fillRect(w/2+i*1.033-.018,0,.036,d);
    for(const s of pair){
      for(let i=.113;i<d;i+=.81)ctx.fillRect(w/2+s*.931-.086,i,.172,.034);
      ctx.save();ctx.translate(w/2+s*.5,.704);ctx.scale(.01,-.01);
      ctx.font='italic 800 49px sans-serif';ctx.textAlign='center';ctx.fillText(s<0?'01':'02',0,0);ctx.restore();
    }
  }else if(f.soft||type==='bench'){
    // A bound rug frames the low island or the fitting bench.
    const desk=room.things.find(t=>t.shape==='shoeTable');
    ctx.translate(w/2+right*(desk?.a||0),desk?.b||d*.468);
    const x=desk?desk.w/2+.519:w*.266,z=Math.min(d*.183,1.012);
    ctx.fillStyle=type==='garden'?'#b2b287':type==='bench'?'#713829':'#be9283';
    ctx.fillRect(-x,-z,x*2,z*2);
    for(const [i,c] of [f.feature,cream,f.feature,'#d4b47e'].entries()){
      const a=.024+.043*i;
      ctx.lineWidth=i%2?.013:.037;ctx.strokeStyle=c;
      ctx.strokeRect(-x+a,-z+a,(x-a)*2,(z-a)*2);
    }
    for(let t=-x+.097;t<x-.07;t+=.059)for(const s of pair){
      ctx.fillStyle=cream;ctx.fillRect(t,z*s-.035,.015,.07);
    }
    for(let u=-x+.246;u<x-.218;u+=.209)for(let v=-z+.231;v<z-.186;v+=.211){
      ctx.save();ctx.translate(u,v);ctx.rotate(Math.PI/4);
      ctx.strokeStyle='#e7c593';ctx.lineWidth=.012;ctx.strokeRect(-.04,-.04,.08,.08);ctx.restore();
    }
  }else{
    const line=type==='skate'?.087:.029;
    ctx.lineWidth=line;ctx.strokeStyle=f.feature;
    ctx.strokeRect(.448,.307,w-.896,d-.625);
    if(type==='stock')for(let x=.41;x<w-.23;x+=.228){
      ctx.fillStyle=f.accent;ctx.fillRect(x,d-2.632,.139,.049);
    }
    if(type==='skate'){
      for(let k=-3;k<=3;k++)for(let j=0;j<3;j++){
        ctx.fillStyle=(k+j)%2?f.feature:cream;
        ctx.fillRect(w*.5+(k-.5)*.184,.375+j*.184,.185,.185);
      }
    }
  }
  ctx.restore();
}

export function footwearWall(ctx,room,w,write,side=0){
  const g=room.finish,type=g.footwear;
  const classic=g.soft||type==='bench',vault=type==='vault',sport=type==='court'||type==='track';
  const gold='#d6b37a';
  ctx.save();
  ctx.beginPath();ctx.rect(0,0,w,3.1);ctx.clip();
  ctx.fillStyle=room.wall;ctx.fillRect(0,0,w,3.1);
  if(classic||vault){
    const pitch=vault?.067:.286;
    for(let u=0;u<w;u+=pitch){
      ctx.fillStyle=vault?'#848484':'rgba(80,46,25,.21)';
      ctx.fillRect(u,0,.016,3.1);
      ctx.fillStyle='rgba(255,244,203,.23)';
      ctx.fillRect(u+.016,0,.018,3.1);
    }
  }
  ctx.fillStyle=g.feature;ctx.fillRect(0,2.937,w,.163);
  ctx.fillStyle=g.accent;ctx.fillRect(0,2.924,w,.014);
  if(side){
    ctx.fillStyle=g.feature;ctx.fillRect(0,.108,w,.318);
    ctx.fillStyle=g.accent;ctx.fillRect(0,.413,w,.045);
    if(w>1.34){
      const right=side===g.side;
      const text=classic?(right?'COLLECTION':'FITTING'):type==='stock'?(right?'WOMEN':'MEN'):
        type==='skate'?(right?'DECKS   +   TRUCKS':'FOOTWEAR'):right?'NEW ARRIVALS':'FOOTWEAR';
      write(ctx,text,w/2,.268,w-.301,.153,classic?'Georgia,serif':'Arial,sans-serif',cream);
    }
  }else{
    if(sport||type==='skate'){
      for(let j=0;j<3;j++){
        ctx.fillStyle=j===1?g.accent:g.feature;
        ctx.beginPath();const x=w*.68+j*.375;
        ctx.moveTo(x,0);ctx.lineTo(x+.278,0);ctx.lineTo(x-1.262,3.1);ctx.lineTo(x-1.54,3.1);ctx.fill();
      }
    }
    const band=Math.min(w-.35,classic?4.231:5.411);
    const l=(w-band)/2;
    ctx.fillStyle=g.feature;ctx.fillRect(l,.443,band,1.197);
    ctx.strokeStyle=classic?gold:g.accent;ctx.lineWidth=.018;ctx.strokeRect(l+.047,.494,band-.094,1.09);
    const font=classic?'Georgia,serif':vault?'Arial Narrow,sans-serif':'Arial,sans-serif';
    write(ctx,g.title,w/2,.921,band-.439,.457,font,classic?cream:'#ffffff');
    write(ctx,strap[type],w/2,1.355,band-.478,.131,'Arial,sans-serif',classic?gold:cream);
  }
  ctx.restore();
}
