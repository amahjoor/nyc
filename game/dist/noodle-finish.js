import {border,panels,terrazzo,tileField} from './shop-surfaces.js';
import {CEILING} from './room.js';

export function noodleFloor(ctx,{width:w,depth:d,finish:f},random){
  if(f.tea){
    terrazzo(ctx,w,d,'#cabda4',['#a68657','#766643','#707352','#f2e6d0','#927754'],random);
    border(ctx,w,d,.192,.04,f.accent);
  }else if(f.grill || f.noodle==='hinoki'){
    const slab=f.noodle==='grill';
    tileField(ctx,w,d,{base:slab?'#463f3e':f.korean?'#82716a':'#7c7966',
      second:slab?'#463b37':f.korean?'#907b70':'#847c6b',grout:'#2e2b28',pitch:.483,run:f.formal?.793:.483,
      gap:.012,stagger:!slab,random});
    border(ctx,w,d,.187,.029,f.accent);
  }else if(f.korean){
    tileField(ctx,w,d,{base:'#ceaf8d',second:f.noodle==='bunsik'?'#dfcaaa':'#bc9b7a',
      pitch:f.red?.181:.232,diagonal:f.variant===2,gap:.011,grout:'#7a6555',random});
    border(ctx,w,d,.192,.139,f.feature);
    border(ctx,w,d,.21,.027,f.accent);
  }else if(f.red){
    border(ctx,w,d,.215,.083,'#261f1b');
    border(ctx,w,d,.276,.015,f.accent);
  }
}

export function noodleWall(ctx,{wall,finish:f},width,side){
  ctx.save();
  const h=CEILING;
  ctx.fillStyle=wall;ctx.fillRect(0,0,width,h);
  const hot=!side && !f.short || f.noodle==='bunsik' || (f.noodles&&side<0);
  if(hot){
    const pale=f.tea||!f.formal&&!f.red;
    const tint=pale?'#ede6d6':f.wood;
    tileField(ctx,width,h,{base:tint,second:pale?'#e4dccb':f.wood,pitch:f.red?.207:.131,
      run:f.red?.109:.231,grout:pale?'#afa28c':'#352b29',gap:.009,stagger:f.red});
    ctx.fillStyle=f.noodles?'#97291c':f.accent;
    ctx.fillRect(0,.461,width,.164);ctx.fillRect(0,1.624,width,.055);
  }else if(f.red){
    const board=.223;
    for(let i=0;i*board<width;i++){
      const x=i*board;
      ctx.fillStyle=i%2?'rgba(169,106,52,.19)':'rgba(65,23,17,.18)';
      ctx.fillRect(x,.016,board,2.081);
      ctx.fillStyle='rgba(25,19,11,.6)';
      ctx.fillRect(x,.016,.014,2.081);
      ctx.fillStyle='rgba(241,224,193,.22)';
      ctx.fillRect(x+.015,.016,.011,2.081);
    }
  }
  panels(ctx,width,2.066,CEILING,f.wood,f.accent,f.formal?1.237:f.red?.49:.83);
  const shade=ctx.createLinearGradient(0,0,0,2.132);
  shade.addColorStop(0,'rgba(29,23,13,.42)');
  shade.addColorStop(.36,'rgba(225,178,138,.024)');
  shade.addColorStop(.91,'rgba(17,13,11,.076)');
  shade.addColorStop(1,'rgba(41,28,9,.34)');
  ctx.fillStyle=shade;ctx.fillRect(0,0,width,2.142);
  ctx.fillStyle=f.feature;
  for(const [y,h] of [[.092,.093],[2.098,.046],[2.932,.17]])ctx.fillRect(0,y,width,h);
  ctx.restore();
}
