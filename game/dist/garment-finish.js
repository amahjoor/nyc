import {CEILING} from './room.js';
import {border,panels,tileField,terrazzo} from './shop-surfaces.js';

export function garmentFloor(ctx,{finish:f,width:w,depth:d},random){
  if(f.tailoring){
    border(ctx,w,d,.166,.052,'#402617');
    border(ctx,w,d,.171,.012,f.accent);
    border(ctx,w,d,.23,.017,f.top);
  }else if(['green','bright','valet'].includes(f.care)){
    terrazzo(ctx,w,d,'#c7c1ae',['#faf4e6','#998874','#897a69',f.feature,'#939e92'],random);
    border(ctx,w,d,.295,.082,f.feature);border(ctx,w,d,.247,.023,f.accent);
  }else{
    const coin=f.care==='coin';
    tileField(ctx,w,d,{base:'#d8d2c3',second:coin?'#7e939b':f.care==='fold'?'#d3b193':'#afb6b4',
      pitch:coin?.249:.336,gap:.009,diagonal:f.care==='fold',grout:'#746d63',random});
    border(ctx,w,d,.137,.067,f.feature);
  }
}

const service={
  coin:'COIN LAUNDRY    •    OPEN 7 DAYS',fold:'SELF SERVICE    /    WASH & FOLD',
  bright:'LARGE LOADS    +    COLD WASH',spin:'DROP OFF    •    PICK UP',
  green:'WET CLEANING    •    SHIRT SERVICE',express:'SAME DAY SERVICE',valet:'CLEANING    •    PRESSING    •    REPAIRS',
  alterations:'ALTERATIONS    •    HEMS    •    REPAIRS',atelier:'F I T T I N G S    /    A T E L I E R',bespoke:'C U S T O M    C L O T H I N G'
};

export function garmentWall(ctx,room,w,side,label){
  const {wall,finish:f}=room,premium=f.tailoring||f.care==='valet';
  ctx.save();
  ctx.fillStyle=wall;ctx.fillRect(0,0,w,CEILING);
  if(premium){
    panels(ctx,w,1.748,CEILING,f.wood,f.accent,.872);
    ctx.fillStyle='rgba(97,47,24,.085)';
    for(let x=0;x<w;x+=.047)ctx.fillRect(x,.01,.021,1.738);
  }else{
    tileField(ctx,w,CEILING,{base:wall,second:wall,grout:'#aea591',pitch:f.wash?.286:.152,
      run:f.wash?.144:.15,gap:.008,stagger:f.wash});
    ctx.fillStyle=f.feature;ctx.fillRect(0,1.976,w,1.124);
    ctx.fillStyle=f.accent;ctx.fillRect(0,1.855,w,.059);
    ctx.fillRect(0,2.105,w,.023);
  }
  const h=side?.499:.712;
  ctx.fillStyle=f.feature;ctx.fillRect(0,0,w,h);
  ctx.fillStyle=f.accent;ctx.fillRect(0,h,w,.052);ctx.fillRect(0,h+.083,w,.014);
  ctx.fillStyle='#312823';ctx.fillRect(0,3.01,w,.09);
  const fall=ctx.createLinearGradient(0,0,0,CEILING);
  fall.addColorStop(0,'rgba(20,18,10,.39)');fall.addColorStop(.193,'rgba(255,235,176,.07)');
  fall.addColorStop(.67,'rgba(19,15,9,.08)');fall.addColorStop(1,'rgba(25,23,21,.52)');
  ctx.fillStyle=fall;ctx.fillRect(0,0,w,CEILING);
  if(!side){
    label(ctx,f.title,w/2,.321,w-.461,.339,premium?'Georgia, serif':'Arial Black, sans-serif',f.ink);
    label(ctx,service[f.care],w/2,.577,w-.75,.117,'Arial, sans-serif',premium?f.accent:f.ink);
  }else if(f.wash && w>.883){
    const n=Math.max(1,Math.floor(w/3.84));
    for(let i=0;i<n;i++){
      const x=w*(i+.5)/n;
      label(ctx,side===f.side?'D R Y E R S':'W A S H E R S',x,.302,w/n-.28,.168,'Arial, sans-serif',f.ink);
    }
  }
  ctx.restore();
}
