import { border, panels, tileField } from './shop-surfaces.js';
import { passDepth } from './kitchens.js';
import { CEILING } from './room.js';

export function supperFloor(ctx,{width:w,depth:d,finish:f,floor},random){
  const mosaic=f.paving==='mosaic',clay=f.paving==='brick',inlay=f.paving==='inlay';
  if(clay){
    tileField(ctx,w,d,{base:floor,second:'#b56c4c',pitch:.338,grout:'#623829',diagonal:true,random});
  }else if(mosaic||inlay){
    tileField(ctx,w,d,{base:floor,pitch:mosaic?.188:.419,grout:mosaic?'#9e8b73':'#e2d9c6',
      inset:{r:mosaic?.038:.076,color:f.feature},diagonal:!mosaic,random});
  }else if(f.paving==='diamond'){
    tileField(ctx,w,d,{base:floor,second:f.feature,diagonal:true,pitch:.328,grout:'#806e5d',random});
  }
  const wood=f.paving==='wood';
  border(ctx,w,d,.259,wood?.039:.137,f.feature);
  border(ctx,w,d,.317,wood?.012:.028,f.accent);
  border(ctx,w,d,.372,wood?.023:.041,f.feature);
  if(mosaic)border(ctx,w,d,.462,.021,f.feature);
  const pass=d-passDepth(d)+.64;
  // Rubber runner behind the pass.
  ctx.fillStyle='#282529';ctx.fillRect(.09,pass,w-.18,d-pass);
  ctx.fillStyle='#3a3637';
  for(let x=.173;x<w-.15;x+=.043)ctx.fillRect(x,pass+.065,.018,d-pass-.069);
}

export function supperWall(ctx,room,span,side){
  const {finish:f,wall}=room;
  const french=room.place.kind==='french', fish=room.place.kind==='seafood';
  if(!side||f.supper==='oyster'||f.supper==='zinc'||f.supper==='fishhouse'){
    tileField(ctx,span,CEILING,{base:side?wall:'#d9d4c9',grout:side?'#978870':'#807869',
      pitch:fish?.253:.281,run:.129,stagger:true});
  }else{
    ctx.fillStyle=wall;ctx.fillRect(0,0,span,CEILING);
    if(french||f.supper==='lounge'||f.supper==='enoteca'){
      ctx.fillStyle='rgba(255,220,168,.142)';
      for(let x=.042;x<span;x+=.123)ctx.fillRect(x,0,.063,2.03);
      ctx.fillStyle='rgba(65,19,15,.142)';
      for(let x=.041;x<span;x+=.123)ctx.fillRect(x,0,.009,2.03);
    }else if(fish||f.supper==='riviera'){
      ctx.fillStyle='rgba(55,30,0,.23)';
      for(let y=.06;y<2.033;y+=.161)ctx.fillRect(0,y,span,.013);
    }
  }
  ctx.fillStyle=f.feature;ctx.fillRect(0,0,span,.16);
  if(!side)return;
  panels(ctx,span,1.994,CEILING,f.feature,f.accent,fish?.395:.71);
  if(f.supper==='zinc'||f.supper==='oyster'||f.supper==='trattoria'){
    ctx.fillStyle=f.accent;ctx.fillRect(0,.232,span,.051);
    ctx.fillRect(0,1.88,span,.027);
  }
}
