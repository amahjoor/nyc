import {CEILING} from './room.js';

const tau=Math.PI*2;

// Original flash drawn on the paper inside each physical frame. Work
// in the same metre coordinates as the wall painter and its return panes.
export function flashWall(ctx,room,span,side){
  const {tattoo,wood,feature,accent}=room.finish;
  const flip=(room.tx*room.nz-room.tz*room.nx)*side>0;
  const dark=tattoo==='blackwork',line=tattoo==='line';
  const tone=dark?'#e4d9bc':'#27212a';
  const red=line?'#d8ac9c':dark?'#857a71':'#a43736',green=line?'#93a096':dark?'#665f5c':'#41645e';
  const gold=line?'#c8ac7c':dark?'#a19686':'#d59c45',paper=dark?'#211f22':line?'#fffaef':'#e4ce9e';
  ctx.fillStyle=room.wall;ctx.fillRect(0,0,span,CEILING);
  ctx.fillStyle=feature;ctx.fillRect(0,CEILING-.825,span,.825);
  ctx.fillStyle=wood;ctx.fillRect(0,CEILING-.867,span,.047);
  ctx.fillStyle=accent;ctx.fillRect(0,CEILING-.839,span,.008);
  function path(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.stroke();}
  function circle(x,y,r,fill){
    ctx.beginPath();ctx.arc(x,y,r,0,tau);path(fill);
  }
  function star(x,y,r,points){
    ctx.beginPath();
    for(let i=0;i<points*2;i++){
      const a=i*Math.PI/points,s=i%2?r*.317:r;
      ctx.lineTo(x+s*Math.sin(a),y-s*Math.cos(a));
    }
    path(gold);
  }
  function blossom(n){
    for(let i=0;i<n;i++){
      ctx.rotate(tau/n);
      ctx.beginPath();ctx.moveTo(0,.01);
      ctx.bezierCurveTo(-.223,-.326,-.072,-.439,.002,-.388);
      ctx.bezierCurveTo(.128,-.453,.169,-.172,0,.01);
      path(i%2?red:gold);
      ctx.beginPath();ctx.moveTo(0,-.103);ctx.lineTo(.008,-.266);ctx.stroke();
    }
    circle(0,0,.137,tone);circle(0,0,.092,gold);
    star(0,0,.066,5);
  }
  function heart(){
    ctx.beginPath();ctx.moveTo(0,.37);
    ctx.bezierCurveTo(-.85,-.216,-.198,-.559,0,-.244);
    ctx.bezierCurveTo(.198,-.559,.85,-.216,0,.37);path(red);
    ctx.rotate(-.157);
    ctx.beginPath();ctx.moveTo(-.389,0);ctx.quadraticCurveTo(0,-.126,.389,0);
    ctx.lineTo(.348,.127);ctx.quadraticCurveTo(0,-.012,-.348,.127);path(paper);
    star(0,.032,.045,4);
    for(const sign of [-1,1])circle(sign*.123,.045,.014,tone);
  }
  function eye(){
    for(let i=0;i<12;i++){
      ctx.save();ctx.rotate(i*tau/12);
      ctx.beginPath();ctx.moveTo(0,-.287);ctx.lineTo(0,-.408);ctx.stroke();ctx.restore();
    }
    ctx.beginPath();ctx.moveTo(-.404,0);ctx.quadraticCurveTo(0,-.405,.404,0);
    ctx.quadraticCurveTo(0,.405,-.404,0);path(paper);
    circle(0,0,.161,green);circle(0,0,.083,tone);circle(.052,-.061,.028,paper);
  }
  function moth(){
    for(const sign of [-1,1]){
      ctx.save();ctx.scale(sign,1);
      ctx.beginPath();ctx.moveTo(.024,.1);
      ctx.bezierCurveTo(.46,.451,.422,.106,.215,-.017);
      ctx.quadraticCurveTo(.433,-.087,.407,-.364);
      ctx.quadraticCurveTo(.138,-.329,0,.008);path(green);
      circle(.22,-.153,.076,gold);circle(.211,-.16,.037,tone);
      circle(.178,.112,.039,red);
      ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(0,-.241,.125,-.32);ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();ctx.ellipse(0,.048,.039,.221,0,0,tau);path(gold);
  }
  for(const t of room.things){
    if(t.shape!=='flashFrame'||t.face[0]!==-side)continue;
    const x=flip?room.depth-t.b:t.b-(room.depth-span),y=CEILING-t.h-t.y;
    ctx.save();
    ctx.fillStyle='#17141555';ctx.fillRect(x-t.d*.5+.025,y+.036,t.d,t.h);
    ctx.fillStyle=paper;ctx.fillRect(x-t.d*.5,y,t.d,t.h);
    ctx.strokeStyle=tone;ctx.lineWidth=.008;
    ctx.strokeRect(x-t.d*.5+.057,y+.059,t.d-.114,t.h-.118);
    ctx.translate(x,y+t.h*.5);ctx.lineWidth=line?.013:.023;
    const scale=Math.min(t.d,t.h)-.147;
    ctx.scale(scale,scale);ctx.lineJoin='round';
    switch(t.more.motif){
      case 0:heart();break;
      case 1:blossom(8);break;
      case 2:eye();break;
      case 3:moth();break;
      case 4:blossom(5);break;
      case 5:circle(0,0,.359,green);star(0,0,.409,8);circle(0,0,.061,red);break;
    }
    ctx.restore();
  }
}
