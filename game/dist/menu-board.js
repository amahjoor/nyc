import {steamTrays} from './lunch-line.js';
import * as THREE from './vendor/three.module.min.js';
import { roomPoint, CEILING } from './room.js';
import { pastryTrays } from './pastry-case.js';
import {roastBoard} from './roast-board.js';
import {drawRoastPrint,roastEdition} from './roast-prints.js';
import { counterMenu } from './counter-menu.js';

export function menuMount(m,{board}) {
  if(!board)return;
  const {a,b,w,h,up}=board;
  const iron=0x241e1b,brass=0xae854b;
  // Face the backroom with timber. Keep the lettering on the aisle side.
  m.box(a,b+.052,w+.109,.076,h+.112,up-.056,iron,1);
  m.box(a,b+.092,w-.011,.012,h-.044,up+.022,0x64422b,1);
  for(const y of [up-.037,up+h+.012]){
    m.box(a,b+.004,w+.079,.04,.025,y,brass,5);
  }
  for(const s of [-1,1]){
    m.box(a+s*(w/2+.023),b+.004,.025,.04,h+.026,up-.013,brass,5);
    const x=a+s*.397*w;
    m.rod([x,b+.053,up+h],[x,b+.053,CEILING],.017,iron,5);
    m.lathe(x,b+.053,[[CEILING-.046,.032],[CEILING-.026,.066],[CEILING,.073]],brass,5,8);
  }
  // A recessed backing immediately behind the canvas closes the inner rim.
  m.box(a,b+.024,w+.061,.038,h+.052,up-.026,iron);
}

const boards={
  pizza:['#8c291f','#f6e8ca'],coffee:['#17362f','#e9b878'],bakery:['#4a251d','#ffd294'],
  bar:['#142d25','#e3b570'],fine:['#281d19','#eccb96'],diner:['#622b28','#f4ead6'],
};
function paint(ctx,room,w,h){
  const {lines}=room.board, custom=boards[room.style];
  const f=room.finish;
  const [stock,accent]=f.bakery?[f.feature,f.ink]:f.noodle?[f.noodles?'#992918':f.tea?'#405339':f.noodle==='grill'?'#1a3631':'#342724',f.ink]:f.night?[f.dance?'#1b1227':f.wood,f.night==='dance'?'#ffa4e1':f.ink]:f.pizza?[f.pizza==='corner'?f.accent:f.feature,'#ffe6ae']:f.diner?[f.diner==='chrome'?'#862821':f.feature,'#fce3bc']:custom||['#16181a','#f2c230'];
  const cream='#f9efdc';
  ctx.fillStyle=stock;ctx.fillRect(0,0,w,h);
  ctx.textBaseline='middle';ctx.fillStyle=accent;
  ctx.font=(f.diner==='chrome'?'italic ':'')+'bold '+Math.round(h*.152)+'px '+(custom?'Georgia,serif':'Arial,sans-serif');
  ctx.textAlign='center';
  ctx.fillText(room.name.slice(0,34).toUpperCase(),w*.5,h*.144,w*.74);
  if(custom){
    ctx.fillRect(w*.03,h*.128,w*.12,2);ctx.fillRect(w*.85,h*.128,w*.12,2);
    ctx.fillRect(w*.03,h*.257,w*.94,1.5);
  }
  const columns=lines.length>4?2:1,rows=Math.ceil(lines.length/columns);
  const rowHeight=h*.66/rows,size=Math.min(h*.13,rowHeight*.73);
  for(const [i,[name,price]] of lines.entries()){
    const col=Math.floor(i/rows),x0=w*(col/columns+.03),x1=w*((col+1)/columns-.03);
    const y=h*.283+(i%rows+.5)*rowHeight;
    ctx.font='600 '+Math.round(size)+'px Arial,sans-serif';
    ctx.textAlign='left';ctx.fillStyle=cream;ctx.fillText(name,x0,y,(x1-x0)*.75);
    ctx.textAlign='right';ctx.fillStyle=accent;ctx.fillText('$'+price.toFixed(2),x1,y,(x1-x0)*.225);
  }
}

// One material and draw for both the hanging menu and the handwritten
// tags in the case. Repeated products reuse one area of the canvas.
export function buildMenu(room,y,blend){
  const {a,b,w,h,up}=room.board;
  const right=Math.sign(room.tx*room.nz-room.tz*room.nx)||1;
  const canvas=document.createElement('canvas'), scale=boards[room.style]?336:256;
  const height=Math.round(h*scale);
  const cards=[],slots=new Map();
  for(const t of room.things){
    if(t.shape==='hotServery')for(const {name,card} of steamTrays(room,t)){
      if(!slots.has(name))slots.set(name,slots.size);
      cards.push({card,face:t.face,name,slot:slots.get(name)});
    }
    if(room.finish.counterService)continue;
    if(t.shape==='pizza' && room.finish.pizza){
      const name=t.more.order==='Slice'?'Cheese':t.more.order.replace(/ slice$/,'');
      const price=room.board.lines.find(([item])=>item===t.more.order)?.[1];
      if(!slots.has(name))slots.set(name,slots.size);
      cards.push({card:[t.a+.393,t.b,t.y+.018],face:[1,0],name,price,slot:slots.get(name)});
      continue;
    }
    if(t.shape!=='showcase'||t.more?.items!=='pastry')continue;
    for(const {name,price,card} of pastryTrays(room,t)){
      if(price==null)continue;
      if(!slots.has(name))slots.set(name,slots.size);
      cards.push({card,face:t.face,name,price,slot:slots.get(name)});
    }
  }
  const width=Math.round(w*scale);
  const columns=Math.max(1,Math.floor(width/207)),cell=Math.floor(width/columns);
  const club=room.style==='club' && room.finish.console;
  const clubPage=height+Math.ceil(slots.size/columns)*92;
  canvas.height=clubPage+(club?height+6:0);
  // One square beside the price cards holds every copy of the house
  // blend, from the framed wall print to the stock on both shelves.
  const print=blend?.labels.length?Math.min(384,canvas.height):0;
  canvas.width=width+(print?print+4:0);
  const ctx=canvas.getContext('2d');
  const lettering=new THREE.CanvasTexture(canvas);
  lettering.colorSpace=THREE.SRGBColorSpace;lettering.anisotropy=4;
  let release=null,ready;
  if(room.finish.counterService || room.finish.cafe && room.finish.cafe!=='roast')
    ({release,ready}=counterMenu(canvas,ctx,room,lettering,height));
  else if(room.finish.cafe==='roast')
    roastBoard(ctx,width,height,room.board.lines,blend?.edition??roastEdition(room.name));
  else paint(ctx,room,width,height);
  const position=[],uv=[];
  function quad(x,z,H,da,db,dx,dy,u,v,du,dv){
    for(const [s,t] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      const offset=right*(s-.5)*dx;
      const [mx,mz]=roomPoint(room,x+db*offset,z-da*offset);
      position.push(mx,y+H+t*dy,mz);
      uv.push((u+du*s)/canvas.width,1-(v+dv*(1-t))/canvas.height);
    }
  }
  if(club){
    // The drinks card hangs by the taps. The illuminated board over
    // the DJ carries the room name, sharing one texture and draw.
    const f=room.finish,rail=f.rail;
    const menuWidth=Math.min(1.67,room.width*.33);
    quad(rail.a,rail.lo+.066,2.085,0,1,menuWidth,.53,0,0,width,height);
    const top=clubPage+4;
    const ink=f.night==='dance'?'#f1adee':f.dance?'#9ae7ef':'#f9dfa2';
    ctx.fillStyle=f.dance?'#140f25':'#251512';ctx.fillRect(0,top,width,height);
    ctx.lineWidth=height*.009;ctx.strokeStyle=ink;
    ctx.strokeRect(width*.012,top+.043*height,width*.976,height*.914);
    ctx.textBaseline='middle';ctx.textAlign='center';
    ctx.font=(f.dance?'900 ':'italic 700 ')+Math.round(.422*height)+'px '+(f.dance?'sans-serif':'Georgia,serif');
    ctx.fillStyle='#fff5e3';
    ctx.fillText(f.dance?room.name.toUpperCase():room.name,width/2,top+height*.394,width*.895);
    ctx.font='700 '+Math.round(.124*height)+'px sans-serif';
    ctx.fillStyle=ink;
    const venue=room.venue;
    const line=venue?['01','02'][venue.level]+'    /    '+venue.titles[venue.level].toUpperCase()
      :f.dance?'DANCE FLOOR':'LIVE AT THE DECKS';
    ctx.fillText(line,width*.5,top+height*.77,width*.693);
    for(const x of [.165,.835])ctx.fillRect(width*(x-.063),top+.761*height,width*.126,height*.014);
    quad(a,b,up,0,1,w,h,0,top,width,height);
  }else quad(a,b,up,0,1,w,h,0,0,width,height);
  if(print){
    drawRoastPrint(ctx,blend.edition,width+4,0,print);
    for(const p of blend.labels){
      quad(p.a,p.b,p.up,p.side,p.side?0:1,p.w,p.h,width+6,2,print-4,print-4);
    }
  }
  for(const {card:[x,z,H],face:[da,db],name,price,slot} of cards){
    const u=slot%columns*cell,v=height+Math.floor(slot/columns)*92;
    ctx.fillStyle='#fff2cd';ctx.fillRect(u,v,cell,92);
    ctx.fillStyle='#39231c';ctx.textAlign='center';ctx.textBaseline='middle';
    if(room.finish.pizza){
      ctx.strokeStyle=room.finish.feature;ctx.lineWidth=3;ctx.strokeRect(u+9,v+9,cell-18,74);
    }
    ctx.font='bold italic 25px Georgia,serif';ctx.fillText(name,u+cell/2,v+(price==null?47:29),cell-21);
    if(price!=null){
      ctx.font='bold 28px Georgia,serif';ctx.fillText('$'+price.toFixed(2),u+cell/2,v+64,cell-16);
    }
    quad(x,z,H+.007,-da,-db,.16,.06,u+3,v+3,cell-6,86);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map:lettering,side:THREE.DoubleSide,fog:false}));
  mesh.name='Menu board';
  return {mesh,release,ready};
}
