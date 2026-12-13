import {CEILING} from './room.js';
import {tileField,terrazzo,border} from './shop-surfaces.js';

export function merchantFloor(ctx,room,random){
  const {width:w,depth:d,finish:f}=room;
  if(f.merchant==='pop'){
    tileField(ctx,w,d,{base:'#c3bbb0',grout:'#777264',pitch:.305,random,
      second:'#bdb8aa',inset:{r:.064,color:f.accent}});
    border(ctx,w,d,.623,.092,f.accent);
  }else if(f.merchant==='vine'){
    terrazzo(ctx,w,d,room.floor,['#bd905e','#876449','#f3eee2','#8a9676'],random);
  }else if(f.merchant==='reserve'){
    border(ctx,w,d,.626,.035,f.metal);
    border(ctx,w,d,.683,.022,f.metal);
  }
  ctx.fillStyle=f.accent;ctx.fillRect(w*.5-.802,.04,1.604,1.163);
  ctx.strokeStyle='#d4c29c';ctx.lineWidth=.021;ctx.strokeRect(w*.5-.723,.127,1.446,.995);
}

// The lettering is painted on the actual wall above each stocked bay.
// The visible width of a corner wall excludes any wraparound window.
export function merchantWall(ctx,room,span,side){
  const f=room.finish;
  const sideBays=side?room.things.filter(t=>t.shape==='wineBay' && t.face[0]===-side):[];
  const barHeight=side?CEILING-(sideBays[0]?.h||2.23):.787;
  const pop=f.merchant==='pop',loft=f.merchant==='cellar',blue=f.merchant==='cobalt';
  ctx.fillStyle=room.wall;ctx.fillRect(0,0,span,CEILING);
  if(pop){
    ctx.fillStyle=f.accent;ctx.fillRect(0,.16,span,.163);ctx.fillRect(0,.372,span,.045);
  }
  const high=barHeight-(side?.447:.58);
  const tall=side?.438:.562;
  if(!loft){
    ctx.fillStyle=f.accent;ctx.fillRect(0,high,span,tall+.109);
    ctx.fillStyle=f.metal;ctx.fillRect(0,high+.039,span,.012);
    ctx.fillRect(0,high+tall-.053,span,.012);
  }
  if(side){
    const invert=(room.tx*room.nz-room.tz*room.nx)*side>0;
    const left=room.depth-span;
    ctx.save();ctx.scale(.01,.01);ctx.textAlign='center';
    ctx.font=pop||blue?'700 15px Arial, sans-serif':'600 14px Georgia, serif';
    for(const t of sideBays){
      const x=invert?room.depth-t.b:t.b-left;
      if(loft){
        ctx.fillStyle='#211d1a';ctx.fillRect((x-t.d*.48)*100,(high+.047)*100,96*t.d,31);
      }
      ctx.fillStyle=f.ink;
      ctx.fillText(t.cold?'CHILLED':f.signNames[t.stock],x*100,(high+.264)*100,(t.d-.141)*100);
    }
    ctx.restore();
  }else{
    ctx.save();ctx.scale(.01,.01);ctx.textAlign='center';
    if(loft){ctx.fillStyle='#1b1816';ctx.fillRect(33,25,span*100-66,44);}
    ctx.font=blue?'italic 34px Georgia, serif':pop?'800 28px Arial, sans-serif':'500 29px Georgia, serif';
    ctx.fillStyle=f.ink;
    ctx.fillText(room.name,span*50,56,(span-1.03)*100);
    ctx.restore();
  }
}
