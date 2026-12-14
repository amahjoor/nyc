import {menuFor} from './menu.js';

export function floristWall(ctx,room,label){
  const {width:w,finish:f}=room;
  const right=room.tx*room.nz-room.tz*room.nx>0?1:-1;
  const a=w*.5+right*f.desk,width=f.span+.174;
  ctx.fillStyle=room.wall;ctx.fillRect(0,0,w,3.1);
  ctx.fillStyle=f.feature;ctx.fillRect(a-width/2,0,width,3.1);
  if(f.florist==='line'){
    ctx.fillStyle=f.accent;ctx.fillRect(0,.179,w,.137);
  }else{
    ctx.lineWidth=.021;ctx.strokeStyle='#ebc091';
    ctx.strokeRect(a-width/2+.062,.295,width-.124,.845);
  }
  const family=f.florist==='line'?'Arial, sans-serif':'Georgia, serif';
  label(ctx,f.title,a,.611,f.span-.123,.318,family,f.ink);
  const prices=menuFor(room.place).filter(t=>t.effect==='gift');
  const text=f.span>2.332&&prices.length?prices.map(p=>p.name+'  $'+p.price).join('   ·   '):f.label.toUpperCase();
  label(ctx,text,a,.945,f.span-.211,.153,'Arial, sans-serif',f.ink);
}

export function floristSide(ctx,room,span){
  const f=room.finish;
  ctx.fillStyle=room.wall;ctx.fillRect(0,0,span,3.1);
  ctx.fillStyle=f.florist==='studio'?f.second:f.feature;ctx.fillRect(0,2.093,span,1.007);
  ctx.fillStyle=f.accent;ctx.fillRect(0,.283,span,.034);
  if(f.florist==='line'||f.florist==='market'){
    const pitch=f.florist==='line'?.318:.173;
    ctx.lineWidth=.009;ctx.strokeStyle='rgba(75,64,51,.26)';
    for(let x=.01;x<span;x+=pitch)for(let y=.34;y<2;y+=pitch/2)ctx.strokeRect(x,y,pitch,pitch*.5);
  }
}

export function floristFloor(ctx,room){
  const {width:w,depth:d,finish:f}=room;
  if(f.florist==='line'&&d>4.451){
    // A narrow channel drains the wet wholesale floor.
    const x=w/2-1;
    ctx.fillStyle='#525855';ctx.fillRect(x,1.213,.129,d-3.73);
    ctx.fillStyle='#adaeab';
    for(let b=1.252;b<d-2.5;b+=.048)ctx.fillRect(x+.007,b,.115,.021);
  }
  if(f.florist==='studio'||f.florist==='market')for(const gap of [.211,.276]){
    ctx.strokeStyle=f.feature;ctx.lineWidth=.029;ctx.strokeRect(gap,gap,w-2*gap,d-2*gap);
  }
  // A few leaves and snippets of stem on the service side of the counter.
  const side=room.tx*room.nz-room.tz*room.nx>0?1:-1;
  const edge=w/2+side*(f.desk-f.side*f.span/2);
  for(let i=0;i<19;i++){
    const a=i*8.398+f.pick,x=edge-.26*Math.cos(a),z=d-1.023+.824*Math.sin(1.492*a);
    ctx.fillStyle=['#49563b','#828248','#b8834e','#536845'][i%4];
    ctx.beginPath();ctx.ellipse(x,z,.014,.039,a,0,2*Math.PI);ctx.fill();
  }
}
