import { border,panels,terrazzo,tileField } from './shop-surfaces.js';
import { CEILING } from './room.js';

export function dinerFloor(ctx,room,random){
  const {width:w,depth:d,finish:f}=room;
  if(f.diner==='chrome'){
    tileField(ctx,w,d,{base:'#d9d4c5',second:'#313234',pitch:.388,diagonal:true,grout:'#888780',random});
    border(ctx,w,d,.218,.12,f.upholstery);
    border(ctx,w,d,.315,.05,'#292724');
  }else if(f.diner==='fountain'||f.diner==='stream'){
    const green=f.diner==='fountain';
    tileField(ctx,w,d,{base:green?'#e4dabf':'#b9b4ac',pitch:green?.24:.425,grout:green?'#8a8a76':'#a69a8e',
      diagonal:!green,inset:{r:green?.039:.094,color:f.feature},random});
    border(ctx,w,d,.322,green?.161:.046,f.feature);
    border(ctx,w,d,.437,.027,f.accent);
  }else if(f.diner==='rail'){
    tileField(ctx,w,d,{base:'#994e36',second:'#99573b',grout:'#372f2c',pitch:.298,random});
  }else if(f.diner==='sunrise'){
    terrazzo(ctx,w,d,room.floor,['#88654f','#ede2c7','#795b54','#c48257'],random);
  }else{
    border(ctx,w,d,.287,.038,f.accent);
    border(ctx,w,d,.348,.017,f.accent);
  }
  ctx.fillStyle='#252528';ctx.fillRect(w/2-.775,.08,1.55,1.062);
  ctx.fillStyle='#4a4942';
  for(let b=.14;b<1.113;b+=.051)ctx.fillRect(w/2-.732,b,1.464,.026);
}

export function dinerWall(ctx,room,span,side){
  const f=room.finish;
  if(!side){
    tileField(ctx,span,CEILING,{base:'#d8d6cd',grout:'#808381',pitch:.324,run:.146,stagger:true});
    ctx.fillStyle=f.feature;ctx.fillRect(0,0,span,.202);
    return;
  }
  if(f.diner==='chrome'||f.diner==='fountain'){
    tileField(ctx,span,CEILING,{base:room.wall,grout:'#b5ab91',pitch:.284,run:.14,stagger:true});
    ctx.fillStyle=f.upholstery;ctx.fillRect(0,.208,span,.12);ctx.fillRect(0,.359,span,.026);
  }else{
    ctx.fillStyle=room.wall;ctx.fillRect(0,0,span,CEILING);
    if(f.diner==='club'||f.diner==='stream'){
      const w=f.diner==='club'?.128:.052;
      ctx.fillStyle='rgba(104,67,29,.141)';
      for(let x=.06;x<span;x+=2*w)ctx.fillRect(x,0,w,2.06);
    }
  }
  panels(ctx,span,1.948,CEILING,f.feature,f.accent);
}

const albums={
  chrome:[1,5,2,0,3,7,4,6],fountain:[2,8,3,5,10,4,11],rail:[11,8,4,13,10,15],
  club:[6,0,7,1,4,5,3],sunrise:[14,10,11,9,12,8],stream:[15,14,13,8,12,9]
};

// One print per occupied bay. Keep the front returns, especially those on
// a slanting corner, clear all the way up to the header.
export function dinerPrints(room){
  const f=room.finish,album=albums[f.diner],prints=[];
  const stations=room.things.filter(t=>t.shape==='table'&&Math.abs(t.a)>.53);
  for(const side of [-1,1]){
    const first=room.returns?.find(edge=>edge.side===side)?.length||0;
    let prev=0;
    for(const t of stations.filter(t=>Math.sign(t.a)===side).sort((a,b)=>a.b-b.b)){
      const height=t.ledge?.578:f.diner==='club'?.706:.818;
      if(t.b<first+.85 || t.b-prev<1.52)continue;
      const tile=album[((f.seed>>>8)+prints.length)%album.length];
      prints.push({a:side*room.width/2,b:t.b,h:height,up:1.976-height*.5,tile,side,offset:.012});
      prev=t.b;
    }
  }
  return prints;
}
