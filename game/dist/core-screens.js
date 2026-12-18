import {traceCoreMark} from './core-mark.js';
import {corePhones} from './core-products.js';

function text(c,line,x,y,size,ink='#18191c',weight=600){
  c.font=weight+' '+size+'px Arial, sans-serif';c.fillStyle=ink;
  c.textAlign='center';c.fillText(line,x,y);
}

// Artwork for the demo devices and video wall, all on the same atlas.
function ribbons(c,w,h,i){
  const hues=[163,13,208,262,32,228],hue=hues[i%6];
  const wash=c.createLinearGradient(0,0,w,h);
  wash.addColorStop(0,'hsl('+hue+' 95% 84%)');
  wash.addColorStop(.58,'hsl('+hue+' 80% 44%)');
  wash.addColorStop(1,'hsl('+(hue+45)+' 75% 17%)');
  c.fillStyle=wash;c.fillRect(0,0,w,h);
  c.save();c.scale(w/500,h/300);
  for(let j=0;j<6;j++){
    const ribbon=c.createLinearGradient(0,0,440,310);
    const tone=hue-j*13;
    ribbon.addColorStop(0,'hsl('+tone+' 94% 24%)');
    ribbon.addColorStop(.32,'hsl('+tone+' 85% 53%)');
    ribbon.addColorStop(.56,'hsl('+(tone+11)+' 94% 89%)');
    ribbon.addColorStop(.79,'hsl('+(tone+20)+' 90% 48%)');
    ribbon.addColorStop(1,'hsl('+tone+' 78% 20%)');
    c.fillStyle=ribbon;
    c.beginPath();c.moveTo(-20,100+j*40);
    c.bezierCurveTo(190,361-j*8,295,-80+j*51,540,10+j*49);
    c.lineTo(540,330);c.lineTo(-20,330);c.fill();
  }
  c.restore();
}
export function drawDemoScreen(c,item){
  const w=116,h=237;
  ribbons(c,w,h,corePhones.findIndex(phone=>phone.sku===item.sku));
  c.fillStyle='#111';c.beginPath();c.roundRect(w/2-16,5,32,7,6);c.fill();
  text(c,'Core',w/2,h*.46,32,'#fff');
  text(c,item.edition,w/2,h*.554,18,'#fff');
  c.fillStyle='white';c.fillRect(38,h-9,40,3);
}

function hero(c,w,h,i,dark){
  const item=corePhones[i],ink=dark?'#fcf9f4':'#16151b';
  c.fillStyle=dark?'#16151b':'#f5f6f7';c.fillRect(0,0,w,h);
  text(c,'Core '+item.edition,w*.5,h*.153,h*.118,ink);
  text(c,['Small by design.','A lighter touch.','Make it yours.'][Math.floor(i/2)],w*.5,h*.226,h*.052,ink,400);
  c.save();c.translate(w*.5,h*.91);c.scale(h/560,h/560);
  for(let j=0;j<4;j++){
    c.save();c.rotate((j-1.5)*.255);c.translate((j-1.5)*128,-313);
    const color=corePhones[(i+6-j)%6].color;
    const p=c.createLinearGradient(-116,0,126,260);
    p.addColorStop(0,'#fefefe');p.addColorStop(.31,color);p.addColorStop(1,'#252832');
    c.shadowColor='#1116';c.shadowBlur=h*.03;c.lineWidth=5;c.strokeStyle=color;
    c.fillStyle=p;c.beginPath();c.roundRect(-117,-2,234,476,36);c.fill();c.stroke();
    c.shadowBlur=0;
    for(let k=0;k<item.lenses;k++){
      const x=k<2?-78:-18,y=k===0?42:k===1?102:72;
      c.fillStyle='#171721';c.strokeStyle='#b3b0a9';c.beginPath();c.arc(x,y,26,0,Math.PI*2);c.fill();c.stroke();
      c.fillStyle='#27253d';c.beginPath();c.arc(x,y,14,0,Math.PI*2);c.fill();
      c.fillStyle='#a9a7f3';c.beginPath();c.arc(x+6,y-8,4,0,Math.PI*2);c.fill();
    }
    c.scale(.41,.41);c.translate(-100,407);c.fillStyle='#f8f8ff88';c.beginPath();traceCoreMark(c);c.fill();
    c.restore();
  }
  c.restore();
}

export function coreScreens(room,labels){
  const seed=room.finish.seed>>>0;
  const board=labels.label(1274,606,(c,w,h)=>{
    ribbons(c,w,h,seed%6);
    c.shadowColor='#160b1059';c.shadowBlur=18;
    text(c,'Today at Core',w/2,h*.47,101,'white');
    text(c,room.place.core.branch,w/2,h*.60,46,'white',400);
  });
  const campaign=labels.label(735,606,(c,w,h)=>hero(c,w,h,4,room.core.design==='bank'));
  const feature=labels.label(785,475,(c,w,h)=>hero(c,w,h,2,false));
  const other=labels.label(785,475,(c,w,h)=>hero(c,w,h,0,true));
  const laptop=labels.label(392,245,(c,w,h)=>ribbons(c,w,h,seed%2?2:4));
  const tablet=labels.label(255,186,(c,w,h)=>ribbons(c,w,h,3));
  const phones=corePhones.map(item=>labels.label(116,237,c=>drawDemoScreen(c,item)));
  const cards=corePhones.map(item=>labels.label(160,109,(c,w,h)=>{
    c.fillStyle='#fcfbfa';c.fillRect(0,0,w,h);
    text(c,item.edition,w*.5,29,23);
    text(c,item.finish,w*.5,55,19,'#555',400);
    text(c,'$'+item.price,w*.5,92,26);
  }));
  const captions={};
  function caption(line,ink='#27282d',bg='#f3f1ee'){
    const key=line+ink+bg;
    return captions[key]??=labels.label(443,84,(c,w,h)=>{
      c.fillStyle=bg;c.fillRect(0,0,w,h);text(c,line,w/2,58,Math.min(44,680/line.length),ink);
    });
  }
  return {board,campaign,feature,other,laptop,tablet,phones,cards,caption};
}

// Store stamp positions with a worker-built mesh. Text rasterisation stays
// on the renderer so lettering uses exactly the same fonts on all devices.
export function screenPlacements(stamps){
  const stamp=(key,index)=>(...pose)=>stamps.push({key,index,pose});
  return {
    board:stamp('board'),campaign:stamp('campaign'),feature:stamp('feature'),other:stamp('other'),
    laptop:stamp('laptop'),tablet:stamp('tablet'),
    phones:corePhones.map((_,i)=>stamp('phones',i)),cards:corePhones.map((_,i)=>stamp('cards',i)),
    caption:(...args)=>stamp('caption',args)
  };
}
export function paintScreens(room,labels,stamps){
  const art=coreScreens(room,labels);
  for(const {key,index,pose} of stamps){
    const place=key==='caption'?art.caption(...index):index==null?art[key]:art[key][index];
    place(...pose);
  }
  return labels.build();
}
