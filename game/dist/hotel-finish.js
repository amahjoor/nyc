// The painted portions are laid out at 72 px per metre in the same
// coordinates as the doors, key rack and lamps.
function trim(ctx,x,y,w,h,color,thickness){
  ctx.strokeStyle=color;ctx.lineWidth=thickness;ctx.strokeRect(x,y,w,h);
}

export function hotelShadow(shadow,x,{shape,face,w,d,b}){
  if(shape==='palm'||shape==='floralTable'||shape==='endTable'){
    const base=shape==='palm'?.174:shape==='endTable'?.187:.358;
    shadow(x,b,0,0,base*2.67,.57);
    shadow(x,b,0,0,base*1.472,.91);
  }else if(shape==='bellCart'){
    shadow(x,b,.551,.928,.393,.41);
    for(const s of [-1,1])for(const q of [-1,1])shadow(x+s*.233,b+q*.411,.051,.094,.107,.69);
  }else if(['lobbyLibrary','lobbyTable','guestConsole'].includes(shape)){
    shadow(x,b,w*.811,d*.82,.446,.29);
    const [da,db]=face;
    for(const s of [-1,1])for(const q of [-1,1])
      shadow(x+s*(w/2-(da?.083:.127)),b+q*(d/2-(db?.083:.127)),.046,.05,.117,.84);
  }else return false;
  return true;
}

export function hotelFloor(ctx,{width:w,depth:d,finish:f}){
  const loft=f.hotel==='warehouse',entry=f.entryDepth||.12;
  if(loft)return;
  if(f.hotel==='deco'){
    // Insert smaller contrasting corner stones in the checker grid.
    ctx.fillStyle=f.feature;
    for(let x=.58;x<w-.02;x+=.58)for(let b=entry+.58;b<d;b+=.58){
      ctx.beginPath();
      ctx.moveTo(x,b-.089);ctx.lineTo(x+.092,b);ctx.lineTo(x,b+.089);ctx.lineTo(x-.092,b);ctx.fill();
    }
  }
  for(const [margin,color,line] of [[.21,f.feature,.105],[.323,f.metal,.027],[.414,f.feature,.022]]){
    trim(ctx,margin,entry+margin,w-margin*2,d-entry-margin*2,color,line);
  }
}

export function hotelWall(ctx,room,label){
  const {width:w,finish:f}=room;
  const design=f.hotel;
  const right=room.tx*room.nz-room.tz*room.nx>0?1:-1;
  const x=w/2+right*f.desk,banner=f.span+.235;
  ctx.fillStyle=design==='warehouse'?'#b79579':room.wall;ctx.fillRect(0,0,w,3.1);
  ctx.fillStyle=f.feature;ctx.fillRect(x-banner/2,0,banner,3.1);
  trim(ctx,x-banner/2+.07,.243,banner-.14,2.838,f.metal,.024);
  trim(ctx,x-banner/2+.119,.309,banner-.238,2.774,f.metal,.011);
  const font=design==='deco'||design==='mercantile'?'Georgia, serif':'Arial, sans-serif';
  label(ctx,f.title,x,.723,banner-.457,.325,font,f.ink);
  const spaced=design==='deco'||design==='gallery';
  label(ctx,spaced?'N E W   Y O R K':'Front Desk',x,1.053,banner-.881,.145,font,f.ink);
  const wash=ctx.createLinearGradient(0,.09,0,3.1);
  wash.addColorStop(0,'rgba(255,210,137,.44)');wash.addColorStop(.42,'rgba(244,220,202,.03)');
  wash.addColorStop(1,'rgba(39,22,11,.39)');
  ctx.fillStyle=wash;ctx.fillRect(0,0,w,3.1);
}

export function hotelSide(ctx,{wall,finish:f},span){
  const loft=f.hotel==='warehouse';
  ctx.fillStyle=loft?'#e4ceb6':wall;ctx.fillRect(0,0,span,3.1);
  ctx.fillStyle=f.wood;ctx.fillRect(0,1.979,span,1.127);
  const count=Math.max(1,Math.round(span/(loft?.54:1.036))),pitch=span/count;
  for(let i=0;i<count;i++){
    const x=i*pitch;
    trim(ctx,x+.046,2.09,pitch-.092,.851,'rgba(20,9,3,.47)',.033);
    trim(ctx,x+.083,2.125,pitch-.166,.782,'rgba(253,200,142,.29)',.019);
    if(!loft&&f.hotel!=='gallery'){
      trim(ctx,x+.043,.369,pitch-.086,1.555,'rgba(55,37,24,.27)',.017);
      trim(ctx,x+.071,.401,pitch-.142,1.491,'rgba(255,240,204,.53)',.013);
    }
  }
  ctx.fillStyle=f.metal;ctx.fillRect(0,2.049,span,.024);
}
