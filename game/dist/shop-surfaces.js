// Painted into the room's existing wall and floor atlas in metres. The
// mesh, contact penumbrae and material grain still use the physical plan.
export function tileField(ctx,w,d,{base,second,grout,pitch=.31,run=pitch,diagonal=false,
  stagger=false,inset,random,gap=.009}){
  ctx.save();ctx.beginPath();ctx.rect(0,0,w,d);ctx.clip();
  ctx.fillStyle=grout;ctx.fillRect(0,0,w,d);
  ctx.translate(w*.5,d*.5);
  if(diagonal)ctx.rotate(Math.PI/4);
  const width=diagonal?(w+d)*Math.SQRT1_2:w,depth=diagonal?width:d;
  const cols=Math.ceil(width/(pitch*2))+1,rows=Math.ceil(depth/(run*2));
  for(let j=-rows;j<rows;j++){
    const offset=j%2 && stagger?.5*pitch:0;
    for(let i=-cols;i<cols;i++){
      const x=i*pitch+offset,y=j*run;
      ctx.fillStyle=second&&(i+j)%2?second:base;
      ctx.fillRect(x+gap/2,y+gap/2,pitch-gap,run-gap);
      if(random && random()>.47){
        ctx.fillStyle=random()<.45?'rgba(38,21,16,.074)':'rgba(255,250,221,.104)';
        ctx.fillRect(x+gap/2,y+gap/2,pitch-gap,run-gap);
      }
    }
  }
  if(inset){
    const r=inset.r;
    ctx.fillStyle=inset.color;ctx.beginPath();
    for(let j=-rows;j<=rows;j++)for(let i=-cols;i<=cols;i++){
      const x=i*pitch,y=j*run;
      ctx.moveTo(x-r,y);ctx.lineTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);
    }
    ctx.fill();
  }
  ctx.restore();
}

export function terrazzo(ctx,w,d,base,colors,random){
  ctx.fillStyle=base;ctx.fillRect(0,0,w,d);
  // One path per colour of aggregate.
  for(const color of colors){
    ctx.fillStyle=color;ctx.beginPath();
    for(let i=0;i<w*d*18;i++){
      const x=w*random(),y=d*random(),r=.005+.016*random()**2;
      ctx.moveTo(x-r,y);ctx.lineTo(x,y-r);ctx.lineTo(x+r,y+.34*r);ctx.lineTo(x-.41*r,y+.88*r);
    }
    ctx.fill();
  }
  ctx.fillStyle='#c09869';
  for(let x=w*.5%1.44;x<w;x+=1.44)ctx.fillRect(x,0,.015,d);
  for(let y=1.44;y<d;y+=1.44)ctx.fillRect(0,y,w,.015);
}

export function border(ctx,w,d,x,width,color) {
  ctx.strokeStyle=color;ctx.lineWidth=width;
  ctx.strokeRect(x,x,w-2*x,d-2*x);
}

export function panels(ctx,span,from,to,paint,accent,pitch=.76){
  ctx.fillStyle=paint;ctx.fillRect(0,from,span,to-from);
  const n=Math.max(1,Math.round(span/pitch)),w=span/n;
  for(let i=0;i<n;i++){
    ctx.strokeStyle='rgba(10,12,15,.44)';ctx.lineWidth=.029;
    ctx.strokeRect(i*w+.052,from+.079,w-.104,to-from-.21);
    ctx.strokeStyle='rgba(255,236,188,.23)';ctx.lineWidth=.018;
    ctx.strokeRect(i*w+.062,from+.093,w-.116,to-from-.224);
  }
  ctx.fillStyle=accent;ctx.fillRect(0,from,span,.034);
  ctx.fillStyle='rgba(12,10,9,.55)';ctx.fillRect(0,to-.106,span,.106);
}
