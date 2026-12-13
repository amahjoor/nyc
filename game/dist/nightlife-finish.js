import {tileField,border,panels} from './shop-surfaces.js';
import {CEILING} from './room.js';

export function nightFloor(ctx,{width:w,depth:d,finish:f},random){
  if(f.tall){
    // Broken white and charcoal mosaic bounded by two courses of trim.
    const pitch=f.night==='league'?.286:.159;
    tileField(ctx,w,d,{base:'#bca98a',second:f.variant?'#cebea4':'#b2a183',
      grout:'#786c56',pitch,inset:{r:pitch*.223,color:'#343532'},random,gap:.009});
    border(ctx,w,d,.228,.141,'#3d3830');
    border(ctx,w,d,.252,.016,'#e7d6b3');
    border(ctx,w,d,.351,.039,'#784931');
  }else if(f.dance){
    const loft=f.night==='loft';
    tileField(ctx,w,d,{base:loft?'#5c4134':'#34313c',second:loft?'#654336':'#252333',
      grout:loft?'#342126':'#191720',pitch:loft?.184:.487,run:loft?.943:.487,stagger:loft,gap:.013,random});
    border(ctx,w,d,.32,.031,loft?'#cb793f':'#8d5b89');
  }else{
    border(ctx,w,d,.304,.078,'#352421');
    border(ctx,w,d,.331,.013,f.accent);
    if(f.night==='cellar')border(ctx,w,d,.396,.012,'#ebcd8d');
  }
}

// Wall elevations are painted upright, with the dado and cap matching
// the upholstery, low wall lights and timber rails in the geometry.
export function nightWall(ctx,room,span,side=0){
  const f=room.finish, high=f.night==='social'||f.night==='cabaret';
  const curtain=high&&!side;
  ctx.save();
  ctx.fillStyle=room.wall;ctx.fillRect(0,0,span,CEILING);
  if(f.night==='loft'||f.night==='cellar'||f.night==='corner'){
    tileField(ctx,span,CEILING,{base:room.wall,second:f.night==='cellar'?'#ceab89':room.wall,
      grout:f.night==='cellar'?'#968064':'#442d2a',pitch:.271,run:.099,gap:.009,stagger:true});
  }else if(f.vinyl||curtain||f.dance){
    const pitch=curtain?.157:f.vinyl?.061:.117;
    for(let u=0;u<=span;u+=pitch){
      const g=ctx.createLinearGradient(u,0,u+pitch,0);
      g.addColorStop(0,'rgba(2,0,4,.68)');
      g.addColorStop(.219,'rgba(23,7,0,.23)');
      g.addColorStop(.661,'rgba(255,221,174,.13)');
      g.addColorStop(.739,'rgba(255,225,211,.18)');
      g.addColorStop(.98,'rgba(10,3,0,.34)');
      ctx.fillStyle=g;ctx.fillRect(u,0,pitch,CEILING);
    }
  }else{
    for(let x=.13;x<span;x+=.26){
      for(let j=0;j<9;j++){
        const a=x+(j%2)*.13,b=.224+j*.216;
        ctx.strokeStyle='rgba(244,201,123,.197)';ctx.lineWidth=.011;
        ctx.beginPath();ctx.moveTo(a-.091,b);ctx.lineTo(a,b-.12);
        ctx.lineTo(a+.091,b);ctx.lineTo(a,b+.12);ctx.closePath();ctx.stroke();
        ctx.fillStyle='rgba(40,18,11,.26)';
        ctx.fillRect(a-.018,b-.016,.036,.042);
      }
    }
  }
  const fade=ctx.createLinearGradient(0,0,0,2.06);
  fade.addColorStop(0,'rgba(16,8,15,.61)');
  fade.addColorStop(.28,'rgba(209,148,94,.025)');
  fade.addColorStop(.91,'rgba(47,19,22,.14)');
  fade.addColorStop(1,'rgba(22,10,13,.55)');
  ctx.fillStyle=fade;ctx.fillRect(0,0,span,2.06);
  if(!curtain)panels(ctx,span,2.017,CEILING,f.wood,f.accent,f.tall?.524:.778);
  for(const [y,h,c] of [[.113,.088,f.wood],[.211,.021,f.accent],[2.967,.133,'#281e1c']]){
    ctx.fillStyle=c;ctx.fillRect(0,y,span,h);
  }
  ctx.restore();
}
