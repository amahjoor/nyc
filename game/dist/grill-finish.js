import {border,panels,terrazzo,tileField} from './shop-surfaces.js';
import {CEILING} from './room.js';

// The entrance mat, seams at the storefront and floor shadows belong
// to the room. Work only over the public floor beyond that threshold.
export function grillFloor(ctx,{finish:f,width:w,depth:d},random){
  if(f.paving==='oak')return;
  ctx.save();
  ctx.beginPath();ctx.rect(0,f.entryDepth,w,d-f.entryDepth);ctx.clip();
  if(f.paving==='chips'){
    terrazzo(ctx,w,d,'#d9c7a9',['#927c65','#717264','#fff0d2','#b5a58e',f.lower],random);
    border(ctx,w,d,.221,.071,f.feature);border(ctx,w,d,.283,.012,f.feature);
  }else if(f.paving==='check'){
    const small=f.quick==='knish';
    tileField(ctx,w,d,{base:'#e9ddc1',second:small?'#dfd5c1':f.quick==='crispy'?'#ab5840':'#554946',
      grout:'#867867',pitch:small?.193:.317,diagonal:f.variant!==1,
      inset:small?{r:.046,color:f.feature}:null,gap:.008,random});
    border(ctx,w,d,.152,.105,f.feature);
  }else{
    const dark=f.paving==='slate',garden=f.quick==='garden';
    tileField(ctx,w,d,{base:dark?'#616057':garden?'#c7b9a2':'#9e9382',
      second:dark?'#615954':garden?'#c8b9a1':'#998f80',grout:dark?'#4a443e':'#686661',
      pitch:dark?.373:.637,run:garden?.316:dark?.566:.637,stagger:dark||garden,gap:.009,random});
  }
  ctx.restore();
}

function facingBrick(ctx,span,h,seed){
  ctx.fillStyle='#ae8971';ctx.fillRect(0,0,span,h);
  const paint=['#9c5436','#ae633e','#ab5b36','#823f2a','#9b5238','#ad5934','#935239'];
  for(let row=0;row*.086<h;row++){
    const y=row*.086;
    for(let k=0;k*.231<span+.116;k++){
      const x=k*.231-row%2*.1155;
      const index=(seed+Math.imul(row*23+k*51,0x7f4a7c15))>>>8;
      ctx.fillStyle=paint[index%paint.length];ctx.fillRect(x,y,.221,.079);
      ctx.fillStyle='rgba(57,33,24,.29)';ctx.fillRect(x,y+.068,.221,.011);
      if(index%3===1){
        ctx.fillStyle='rgba(255,224,186,.13)';
        ctx.fillRect(x+.018,y+.007,.076+index%12*.009,.048);
      }
    }
  }
}

export function grillWall(ctx,r,span,side=0){
  const f=r.finish,retro=f.setting==='diner'||f.quick==='fountain',wash=side===0;
  ctx.save();
  if(wash||retro||f.quick==='crispy'){
    const color=wash?'#e0dccb':r.wall;
    tileField(ctx,span,CEILING,{base:color,second:wash?'#ebebde':r.wall,grout:'#a99e86',
      pitch:retro?.158:.26,run:retro?.158:.129,gap:.009,stagger:!retro});
    const y=wash?.228:1.982;
    ctx.fillStyle=f.feature;ctx.fillRect(0,y,span,.104);
    ctx.fillStyle=f.accent;ctx.fillRect(0,y+.121,span,.032);
    if(!wash){
      ctx.fillStyle=f.lower;ctx.fillRect(0,y+.167,span,.109);
      ctx.fillStyle=f.feature;ctx.fillRect(0,.257,span,.077);
    }
  }else{
    if(f.brick)facingBrick(ctx,span,2.07,r.seed+side*673);
    else{
      ctx.fillStyle=r.wall;ctx.fillRect(0,0,span,2.07);
      ctx.fillStyle=f.feature;ctx.fillRect(0,.126,span,.153);
      ctx.fillStyle=f.accent;ctx.fillRect(0,.299,span,.033);
    }
    if(f.fast||f.quick==='hotBird'){
      ctx.save();ctx.translate(0,1.986);
      tileField(ctx,span,1.114,{base:f.lower,grout:f.feature,pitch:.117,run:.313,gap:.007});
      ctx.restore();
    }else panels(ctx,span,1.986,CEILING,f.lower,f.wood,f.brick?.546:.856);
  }
  ctx.fillStyle='#463c33';ctx.fillRect(0,CEILING-.118,span,.118);
  ctx.restore();
}
