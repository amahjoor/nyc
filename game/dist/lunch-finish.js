// A tiled dado, signwriting and floor inlay stay in the room's shared
// texture. Wood rails and brass mouldings stand proud of these surfaces.
const cream='#f9edd2', dark='#3b2a1e';
function lettering(ctx,text,x,y,w,height,ink,font='Georgia',weight='bold'){
  ctx.save();ctx.scale(.01,.01);
  ctx.fillStyle=ink;ctx.textBaseline='middle';ctx.textAlign='center';
  ctx.font=weight+' '+Math.round(height*100)+'px '+font;
  ctx.fillText(text,x*100,y*100,w*100);
  ctx.restore();
}

// Use system CJK fonts when present and a second English line when the
// browser can only paint missing-glyph rectangles.
function signText(ctx,f,x,y,w,colour){
  const fonts='"Noto Serif CJK TC","PingFang TC","Microsoft JhengHei",serif';
  ctx.save();ctx.font='bold 48px '+fonts;
  const measure=text=>ctx.measureText(text);
  const a=measure(f.sign[0]),b=measure('\u0378');
  const display=a.width!==b.width || a.actualBoundingBoxAscent!==b.actualBoundingBoxAscent;
  ctx.restore();
  lettering(ctx,display?Array.from(f.sign).join('   '):f.headline.toUpperCase(),x,y,w,display?.36:.231,colour,display?fonts:'Georgia');
}

export function lunchFloor(ctx,room){
  const f=room.finish;
  if(!f.family)return;
  const w=room.width,d=room.depth;
  ctx.save();
  if(f.family==='teaRoom'){
    ctx.beginPath();ctx.rect(0,0,w,d);ctx.clip();
    ctx.fillStyle='#afa792';ctx.fillRect(0,0,w,d);
    const pitch=f.variant?.28:.32;
    // Black square insets at the corners of octagonal field tiles.
    for(let i=0;i<w/pitch+1;i++)for(let j=0;j<d/pitch+1;j++){
      const x=pitch*i,y=pitch*j;
      ctx.fillStyle=(i*7+j)%3===0?'#e2d2b9':'#e1dac8';
      ctx.fillRect(x+.006,y+.006,pitch-.012,pitch-.012);
      ctx.beginPath();ctx.moveTo(x-.048,y);ctx.lineTo(x,y-.048);ctx.lineTo(x+.048,y);ctx.lineTo(x,y+.048);
      ctx.fillStyle='#324b40';ctx.fill();
    }
  }
  for(const inset of [.12,.172]){
    ctx.strokeStyle=f.family==='noodle'?'#472b20':f.feature;
    ctx.lineWidth=inset>.16?.015:.056;
    ctx.strokeRect(inset,inset,w-2*inset,d-2*inset);
  }
  ctx.restore();
}

function tiles(ctx,span,top,height,pitch,wide,tones){
  ctx.save();ctx.beginPath();ctx.rect(0,top,span,height);ctx.clip();
  ctx.fillStyle='#99988d';ctx.fillRect(0,top,span,height);
  const w=pitch*wide;
  for(let row=0;row<height/pitch;row++)for(let i=0;i<span/w+1;i++){
    const x=(i-(wide>1?(row%2)*.5:0))*w,y=top+row*pitch;
    ctx.fillStyle=tones[(row*3+i*7+row*i)%tones.length];
    ctx.fillRect(x+.005,y+.005,w-.009,pitch-.009);
    ctx.fillStyle='rgba(255,249,228,.17)';ctx.fillRect(x+.009,y+.013,w-.018,.011);
  }
  ctx.restore();
}

export function lunchWall(ctx,room,span,side){
  const f=room.finish, tea=f.family==='teaRoom', buns=f.family==='buns',wok=f.family==='wok';
  ctx.save();ctx.fillStyle=room.wall;ctx.fillRect(0,0,span,3.1);
  if(!side){
    tiles(ctx,span,0,3.1,tea?.121:.16,tea?1:2,['#e9dec4','#f1e9d2','#e7dac2']);
    ctx.fillStyle=f.feature;
    ctx.fillRect(0,.18,span,.16);ctx.fillRect(0,1.25,span,.041);
    ctx.fillRect(0,1.318,span,.023);ctx.fillRect(0,1.5,span,.047);
  }else{
    const top=tea?1.82:wok?1.8:1.929;
    if(tea || wok){
      tiles(ctx,span,.09,top-.09,tea?.162:.159,tea?1:2,[room.wall,'#eadec3','#eee2c6','#e8ddc2']);
      const lower=tea?['#1e6656','#326b5e','#376f5f','#2b6653']:['#dedad0','#eae2cf','#dcdacb'];
      tiles(ctx,span,top,3.1-top,.123,1,lower);
      ctx.fillStyle=f.feature;
      ctx.fillRect(0,top-.094,span,.052);
      ctx.fillRect(0,.18,span,.084);
      ctx.fillStyle=f.accent;ctx.fillRect(0,.285,span,.03);
    }else{
      ctx.fillStyle=buns?'#642f21':'#5d3c27';ctx.fillRect(0,top,span,3.1-top);
      for(let k=0;k<span;k+=.102){
        ctx.fillStyle='rgba(18,12,9,.49)';ctx.fillRect(k,top,.011,3.1-top);
        ctx.fillStyle='rgba(255,221,163,.22)';ctx.fillRect(k+.014,top,.008,3.1-top);
      }
      ctx.fillStyle=f.feature;ctx.fillRect(0,.11,span,.078);
      ctx.fillRect(0,top-.09,span,.069);
      ctx.fillStyle=f.accent;ctx.fillRect(0,.202,span,.026);
    }
    if(side<0 && span>=1.96){
      const wide=Math.max(1.68,Math.min(3.52,span*.7)),x=(span-wide)*.5,y=.48;
      ctx.fillStyle='rgba(41,22,18,.23)';ctx.fillRect(x+.023,y+.045,wide,1.014);
      ctx.fillStyle=tea?cream:f.feature;ctx.fillRect(x,y,wide,1.014);
      ctx.strokeStyle=tea?f.feature:f.accent;
      ctx.lineWidth=.019;ctx.strokeRect(x+.047,y+.045,wide-.094,.924);
      ctx.lineWidth=.007;ctx.strokeRect(x+.084,y+.079,wide-.168,.855);
      const ink=tea?f.feature:cream;
      signText(ctx,f,span/2,.858,wide-.38,ink);
      lettering(ctx,room.name.toUpperCase(),span/2,1.225,wide-.32,.208,ink,tea?'Arial':'Georgia');
    }
  }
  ctx.fillStyle=tea?f.feature:dark;ctx.fillRect(0,0,span,.119);ctx.fillRect(0,2.978,span,.122);
  ctx.restore();
}

export const menuPhotos=new URL('./assets/menu-photographs.webp',import.meta.url);
export function lunchPrints(room){
  const {width,depth,finish:f}=room;
  const length=room.returns?.find(edge=>edge.side===1)?.length||0;
  const high=f.family==='wok', start=Math.max(1.15,length+.53);
  const end=depth-1.61, span=end-start;
  if(span<0)return [];
  const count=1+Math.min(3,Math.floor(span/1.28)),pitch=Math.min(1.92,span/Math.max(1,count-1));
  const center=(start+end)*.5;
  const tiles=f.cover;
  return Array.from({length:count},(_,j)=>({tile:tiles[(j+1+f.variant)%tiles.length],h:high?.66:.79,
    a:width*.5,b:center+(j-(count-1)*.5)*pitch,side:1,up:high?1.79:1.57,offset:.067}));
}
