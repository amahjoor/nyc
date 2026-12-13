import { border,panels,terrazzo,tileField } from './shop-surfaces.js';
import { CEILING } from './room.js';

export function studioFloor(ctx,{width:w,depth:d,floor,finish:f},random){
  if(f.studio==='rose')terrazzo(ctx,w,d,floor,['#94655d','#f2ece4','#b3a499','#a94a4b'],random);
  if(f.studio==='mineral')tileField(ctx,w,d,{base:floor,pitch:.173,second:'#cfc7b6',inset:{r:.029,color:f.feature},grout:'#9c9385'});
  if(f.studio==='graphite')tileField(ctx,w,d,{base:floor,pitch:1.22,run:.61,grout:'#302e30',random,stagger:true});
  for(const [inset,width] of [[.22,.037],[.292,.012]])border(ctx,w,d,inset,width,f.metal);
  ctx.fillStyle=f.feature;
  ctx.fillRect(w*.5-.71,.04,1.42,1.1);
  ctx.strokeStyle=f.metal;ctx.lineWidth=.017;
  ctx.strokeRect(w*.5-.647,.104,1.294,.967);
}

export function studioWall(ctx,room,w,side){
  const {wall,finish:f}=room;
  const oak=f.studio==='ink'||f.studio==='petal';
  ctx.fillStyle=wall;ctx.fillRect(0,0,w,CEILING);
  if(!side){
    const width=Math.min(3.46,w-.3),r=width*.25;
    const x=.5*w;
    ctx.beginPath();ctx.moveTo(x-width/2,CEILING);
    ctx.lineTo(x-width/2,r+.12);
    ctx.quadraticCurveTo(x-width/2,.13,x-r*.73,.127);
    ctx.lineTo(x+r*.73,.127);
    ctx.quadraticCurveTo(x+width/2,.13,x+width/2,r+.12);
    ctx.lineTo(x+width/2,CEILING);
    ctx.shadowColor='rgba(57,30,19,.65)';ctx.shadowBlur=14;
    ctx.fillStyle=f.feature;ctx.fill();
    ctx.shadowBlur=0;ctx.lineWidth=.025;ctx.strokeStyle=f.metal;ctx.stroke();
    ctx.save();ctx.clip();
    // Pleated reveal with a bright wash above the colour collection.
    for(let i=x-width/2;i<x+width/2;i+=.065){
      ctx.fillStyle='rgba(18,12,8,.29)';ctx.fillRect(i,.127,.018,CEILING);
      ctx.fillStyle='rgba(255,230,180,.14)';ctx.fillRect(i+.021,.127,.013,CEILING);
    }
    ctx.restore();
    const y=f.rearSpa?.435:.608;
    ctx.save();ctx.scale(.01,.01);ctx.textAlign='center';
    ctx.fillStyle=f.ink;
    ctx.font=oak?'italic 30px Georgia, serif':'500 23px Arial, sans-serif';
    ctx.fillText(room.name,x*100,y*100,(width-.92)*100);
    if(!f.rearSpa){
      ctx.font='500 9px Arial, sans-serif';
      ctx.fillText('M A N I C U R E    /    P E D I C U R E',x*100,85,(width-1.19)*100);
    }
    ctx.restore();
  }else if(oak){
    panels(ctx,w,2.076,CEILING,f.feature,f.metal);
  }else{
    ctx.save();ctx.translate(0,2.054);
    tileField(ctx,w,CEILING-2.054,{base:f.feature,second:f.studio==='graphite'?null:f.feature,grout:'#b7ac99',pitch:.095,run:.345,gap:.008});
    ctx.restore();
    ctx.fillStyle=f.metal;ctx.fillRect(0,2.04,w,.025);
  }
  ctx.fillStyle=f.metal;ctx.fillRect(0,.068,w,.025);
  ctx.fillStyle='#433b33';ctx.fillRect(0,CEILING-.096,w,.096);
}
