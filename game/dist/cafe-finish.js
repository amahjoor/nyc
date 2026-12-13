// Counter finishes and wall type are painted once in the room's atlas.
// Distances in metres, starting at the ceiling of each wall panel.
const pi=Math.PI, ivory='#fff3de';
const circle=(ctx,x,y,r,color)=>{
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,2*pi);ctx.fill();
};
const print=(ctx,text,x,y,w,size,ink,font='Arial')=>{
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=ink;
  ctx.font='bold '+size+'px '+font;ctx.fillText(text,x,y,w);
};

export function cafeFloor(ctx,{finish:f,width,depth}){
  const type=f.cafe;
  ctx.save();
  ctx.beginPath();ctx.rect(0,0,width,depth);ctx.clip();
  if(type==='morning' || type==='espresso'){
    const pitch=type==='morning'?.35:.274;
    ctx.globalAlpha=type==='morning'?.31:.18;
    ctx.fillStyle=f.feature;
    ctx.translate(width/2,0);ctx.rotate(pi/4);
    const start=-Math.ceil(width*.354/pitch),end=.708*depth+.354*width;
    for(let i=start;i*pitch<end;i++)
      for(let j=start;j*pitch<end;j++)
        if((i+j)%2===0)ctx.fillRect(i*pitch,j*pitch,pitch-.008,pitch-.008);
  }else if(type==='pearl' || type==='press'){
    // Small chips of coloured aggregate embedded in terrazzo.
    let seed=f.seed;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    ctx.globalAlpha=.46;
    for(let i=0;i<width*depth*31;i++){
      const x=random()*width,b=random()*depth,s=.009+.024*random();
      ctx.fillStyle=[ivory,f.feature,f.accent][i%3];
      ctx.beginPath();ctx.moveTo(x,b);ctx.lineTo(x+s,b+s*.642);
      ctx.lineTo(x-s*random(),b+s*1.34);ctx.fill();
    }
  }else if(type==='matcha'){
    ctx.globalAlpha=.62;ctx.fillStyle='#473527';
    for(const side of [-1,1]){
      ctx.fillRect(width/2+side*.788,0,.023,depth);
      ctx.fillRect(width/2+side*.848,0,.011,depth);
    }
  }
  ctx.restore();
}

function subway(ctx,span,top,f){
  const pitch=f.cafe==='espresso'?.10:.145;
  ctx.fillStyle='#968973';ctx.fillRect(0,top,span,3.1-top);
  for(let j=0;j*pitch<3.1-top;j++)for(let i=-1;i*2*pitch<span;i++){
    const x=(2*i+j%2)*pitch,y=top+j*pitch;
    ctx.fillStyle=f.feature;ctx.fillRect(x,y,2*pitch-.006,pitch-.006);
    ctx.fillStyle='rgba(255,252,221,.31)';ctx.fillRect(x,y,2*pitch-.008,.007);
    ctx.fillStyle='rgba(32,22,21,.19)';ctx.fillRect(x,y+pitch-.018,2*pitch-.008,.012);
  }
}

function milkBar(ctx,x,y,r,f){
  // Disc and stylised tumbler with diagonal straw and tapioca pearls.
  circle(ctx,x,y,r*1.047,f.accent);circle(ctx,x,y,r,ivory);
  ctx.save();ctx.translate(x,y);ctx.scale(r,r);ctx.rotate(-.156);
  ctx.fillStyle=f.feature;
  ctx.beginPath();ctx.moveTo(-.424,-.354);ctx.lineTo(.424,-.354);
  ctx.lineTo(.341,.62);ctx.lineTo(-.328,.62);ctx.fill();
  ctx.fillRect(-.47,-.462,.94,.072);ctx.rotate(.28);ctx.fillRect(.08,-.848,.088,.493);ctx.rotate(-.28);
  for(const [a,b] of [[-.191,.414],[.178,.428],[.007,.239],[-.153,.051],[.21,.066]])
    circle(ctx,a,b,.08,ivory);
  ctx.restore();
}

function mark(ctx,span,room){
  const {finish:f}=room;
  const x=span*.50,y=1.017,max=Math.min(3.08,span-.27);
  const modern=f.cafe==='pearl'||f.cafe==='press';
  const ink=f.cafe==='espresso'?ivory:f.feature;
  if(modern){
    if(f.cafe==='pearl')milkBar(ctx,x,y-.347,.328,f);
    else {
      // Citrus section, with white pith and segments.
      circle(ctx,x,y-.338,.321,ivory);circle(ctx,x,y-.338,.292,f.accent);
      for(let i=0;i<9;i++){
        ctx.save();ctx.translate(x,y-.338);ctx.rotate(i*2*pi/9);
        ctx.fillStyle=ivory;ctx.fillRect(-.009,0,.018,.297);ctx.restore();
      }
    }
  }else if(f.cafe==='matcha'){
    circle(ctx,x,y-.286,.397,'#91a34a');circle(ctx,x+.063,y-.29,.363,room.wall);
  }else{
    for(const h of [.439,.531,1.569]){
      ctx.fillStyle=f.accent;ctx.fillRect(x-max*.45,h,max*.90,.022);
    }
  }
  const name=room.name.toUpperCase();
  print(ctx,name,x,modern||f.cafe==='matcha'?y+.21:y,max,modern?.313:.349,ink,modern?'Arial':'Georgia');
  print(ctx,f.tagline,x,modern||f.cafe==='matcha'?y+.537:y+.309,max*.916,.117,ink,'Georgia');
}

export function cafeWall(ctx,room,span,side) {
  const f=room.finish;
  ctx.save();
  ctx.beginPath();ctx.rect(0,0,span,3.1);ctx.clip();
  const dark=f.cafe==='espresso', tea=f.cafe==='matcha', fruit=f.cafe==='press';
  ctx.fillStyle=dark?f.feature:room.wall;ctx.fillRect(0,0,span,3.1);
  const top=tea?2.283:1.946;
  if(tea){
    ctx.fillStyle='#bf955f';ctx.fillRect(0,top,span,3.1-top);
    for(let x=0;x<span;x+=.069){
      ctx.fillStyle='#735431';ctx.fillRect(x,top,.013,3.1-top);
      ctx.fillStyle='#ebc692';ctx.fillRect(x+.013,top,.009,3.1-top);
    }
  }else if(f.cafe==='pearl'){
    ctx.fillStyle=f.feature;ctx.fillRect(0,top,span,3.1-top);
    const n=Math.ceil(span/.221),pitch=span/n;
    for(let i=0;i<n;i++)circle(ctx,(i+.5)*pitch,top,pitch*.5,f.feature);
  }else subway(ctx,span,top,f);
  if(dark||fruit||f.cafe==='morning'){
    for(let j=0;j<2;j++){
      ctx.fillStyle=j?f.accent:ivory;ctx.fillRect(0,top+j*.103,span,j?.036:.067);
    }
  }
  ctx.fillStyle=f.feature;ctx.fillRect(0,0,span,.136);ctx.fillRect(0,3.004,span,.096);
  ctx.fillStyle=f.accent;ctx.fillRect(0,.148,span,.016);
  if(side>0 && span>1.42)mark(ctx,span,room);
  if(side<0 && !tea)subway(ctx,span,1.416,f);
  if(!side){
    print(ctx,f.label.toUpperCase(),span/2,.996,Math.min(span-.422,3.433),.165,dark?ivory:f.feature);
  }
  ctx.restore();
}
