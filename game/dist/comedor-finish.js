import {border,panels,terrazzo,tileField} from './shop-surfaces.js';
import {CEILING} from './room.js';

export function comedorFloor(ctx,{finish:f,width:w,depth:d},random){
  if(f.comedor==='habana'){
    terrazzo(ctx,w,d,'#c8ac88',['#9c9078','#8e5135','#f0ddbb','#f2e0ba','#926f50'],random);
    border(ctx,w,d,.251,.116,f.feature);
    border(ctx,w,d,.352,.017,f.feature);
    for(let x=.66;x<w;x+=.681)for(let b=.66;b<d;b+=.681){
      ctx.fillStyle=f.feature;
      ctx.beginPath();ctx.arc(x,b,.046,0,Math.PI*2);ctx.fill();
    }
  }else if(f.fast){
    const older=f.comedor==='fritura';
    tileField(ctx,w,d,{base:older?'#e0d1a6':'#eeddbc',second:older?'#ac5936':'#d8c3a0',
      grout:'#6c6759',pitch:older?.337:.281,diagonal:f.variant===1,random,
      inset:older?null:{color:f.feature,r:.059}});
    border(ctx,w,d,.214,.058,older?'#f6dcb3':f.feature);
  }else{
    const island=f.comedor==='veranda';
    tileField(ctx,w,d,{base:island?'#c8b891':'#ae6440',second:island?'#b19a67':'#a95e3b',
      grout:'#644739',pitch:f.variant?.267:.324,random,diagonal:f.comedor==='milpa',gap:.012,
      stagger:f.comedor==='grill',inset:f.comedor==='milpa'?{r:.051,color:'#d5b579'}:null});
    border(ctx,w,d,.143,.08,island?f.feature:'#65372a');
    border(ctx,w,d,.191,.009,'#e3c296');
  }
}

export function comedorWall(ctx,room,span,side=0){
  const f=room.finish,diner=f.setting==='diner',tile=f.comedor==='milpa';
  ctx.save();
  if(!side){
    tileField(ctx,span,CEILING,{base:'#e8e0cd',second:'#e5dcc5',grout:'#ad9f89',pitch:.294,run:.147,gap:.008,stagger:true});
    ctx.fillStyle=f.feature;ctx.fillRect(0,.138,span,.23);ctx.fillRect(0,1.154,span,.09);
    ctx.fillStyle=f.accent;ctx.fillRect(0,.374,span,.028);ctx.fillRect(0,1.253,span,.028);
  }else{
    if(diner||f.fast){
      tileField(ctx,span,CEILING,{base:room.wall,second:diner?'#e5dcba':room.wall,
        grout:diner?'#a89981':'#d6bc91',pitch:diner?.198:f.variant?.156:.263,run:diner?.198:.141,gap:.008});
    }else{
      ctx.fillStyle=room.wall;ctx.fillRect(0,0,span,CEILING);
      // Pigmented plaster above a washboard or a run of glazed tile.
      const tint=ctx.createLinearGradient(0,.109,0,1.98);
      tint.addColorStop(0,'rgba(49,19,14,.19)');
      tint.addColorStop(.19,'rgba(255,214,176,.03)');
      tint.addColorStop(.88,'rgba(124,61,19,.04)');
      tint.addColorStop(1,'rgba(62,28,4,.17)');
      ctx.fillStyle=tint;ctx.fillRect(0,0,span,2.021);
    }
    if(f.fast||diner||tile){
      ctx.save();ctx.translate(0,1.934);
      tileField(ctx,span,1.176,{base:f.lower,second:tile?'#305998':f.lower,
        grout:diner?'#62867a':'#827353',pitch:tile?.144:.178,run:tile?.144:.234,gap:.011});
      ctx.restore();
      ctx.fillStyle=f.feature;ctx.fillRect(0,1.92,span,.21);
    }else panels(ctx,span,1.926,CEILING,f.lower,f.accent,f.comedor==='grill'?.466:.859);
    ctx.fillStyle=f.feature;ctx.fillRect(0,.13,span,.103);ctx.fillRect(0,2.927,span,.163);
    ctx.fillStyle=f.accent;ctx.fillRect(0,.252,span,.026);
  }
  ctx.restore();
}
