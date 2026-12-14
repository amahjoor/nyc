// Type, ruled borders and panelling are painted on the plaster. The art
// inside the shop has its own mount, wooden moulding and hanging hardware.
export function keepsakeWall(g,room,span,label,side=0){
  const f=room.finish,type=f.gift;
  const classic=type==='paper' || type==='press', gallery=type==='gallery';
  const cream=gallery?f.feature:'#fff0cf';
  g.fillStyle=room.wall;g.fillRect(0,0,span,3.1);
  if(!gallery){
    g.fillStyle=classic?f.wood:f.feature;g.fillRect(0,2.17,span,.93);
    const pitch=span/Math.ceil(span/.489);
    for(let x=0;x<span-.03;x+=pitch){
      g.strokeStyle='rgba(17,11,4,.38)';g.lineWidth=.019;
      g.strokeRect(x+.038,2.26,pitch-.076,.643);
      g.strokeStyle='rgba(255,231,173,.3)';g.lineWidth=.008;
      g.strokeRect(x+.056,2.278,pitch-.112,.607);
    }
    g.fillStyle=f.feature;g.fillRect(0,0,span,classic?.21:.098);
    g.fillRect(0,2.116,span,.083);
    g.fillStyle=f.accent;g.fillRect(0,2.144,span,.015);
    if(type==='souvenir'){
      for(let x=0;x<span;x+=.19){
        g.fillStyle=(((x/.19)+.1)|0)%2?f.feature:f.wood;
        g.fillRect(x,.12,.19,.083);
      }
    }
  }
  if(side)return;
  const x=span*.5,w=Math.min(span-1.13,classic?3.339:4.23);
  if(!gallery){
    g.fillStyle=f.feature;g.fillRect(x-w*.5,.35,w,.97);
    g.strokeStyle=cream;g.lineWidth=.009;g.strokeRect(x-w*.5+.031,.381,w-.062,.908);
    if(classic){
      g.strokeRect(x-w*.5+.053,.403,w-.106,.864);
      for(const s of [-1,1])for(const y of [.434,1.237]){
        g.beginPath();g.arc(x+s*(w*.5-.093),y,.012,0,Math.PI*2);g.fillStyle=cream;g.fill();
      }
    }
  }
  const font=classic?'Georgia,serif':'Arial,sans-serif';
  label(g,type==='press'?'THE   PRINT   ROOM':type==='studio'?'A R T   M A T E R I A L S':'N E W   Y O R K',x,.517,w-.3,.084,font,cream);
  label(g,f.title,x,.806,w-.296,.338,font,cream);
  label(g,f.line,x,1.104,w-.25,.116,'Arial,sans-serif',cream);
}

export function keepsakeFloor(g,room){
  const f=room.finish,w=room.width,d=room.depth;
  if(f.gift==='souvenir' || f.gift==='museum'){
    const size=f.gift==='museum'?.798:.467;
    for(let y=.01;y<d;y+=size)for(let x=.01;x<w;x+=size){
      g.fillStyle=(Math.round(x/size)+Math.round(y/size))%2?'rgba(32,24,18,.11)':'rgba(240,235,215,.13)';
      g.fillRect(x,y,size-.01,size-.01);
    }
    for(const edge of [.194,.246]){
      g.strokeStyle=f.wood;g.lineWidth=.021;
      g.strokeRect(edge,edge,w-2*edge,d-2*edge);
    }
  }
  if(f.gift==='gallery')return;
  const size=Math.min(w*.423,2.071);
  g.fillStyle=f.feature;g.fillRect(w/2-size/2,.129,size,.774);
  for(let y=.16;y<.89;y+=.027){
    g.fillStyle='rgba(0,0,0,.24)';g.fillRect(w/2-size/2,y,size,.009);
  }
  g.strokeStyle='#d7b984';g.lineWidth=.014;g.strokeRect(w/2-size/2+.057,.185,size-.114,.66);
  g.save();g.scale(.01,.01);
  g.textAlign='center';g.font='bold 12.4px Georgia,serif';g.fillStyle='#f7e9c9';
  g.fillText('N E W   Y O R K',w*50,55.2,(size-.2)*100);
  g.restore();
}

// Flat files and case goods meet the floor across their full footprint.
// A trestle, open table or wire stand only touches at its feet.
export function giftShadow(shadow,x,{shape,b,w,d,batch}){
  if(shape==='easel'){
    shadow(x,b,.663,.511,.346,.256);
    shadow(x,b+.37,.061,.061,.078,.741);
    for(const s of [-1,1])shadow(x+s*w*.432,b-.321,.051,.057,.087,.781);
  }else if(shape==='cardWheel'){
    shadow(x,b,.412,.412,.282,.291);
    shadow(x,b,.462,.462,.131,.736);
  }else if(['printBin','modelTable','workTable'].includes(shape)){
    shadow(x,b,w-.089,d-.078,.321,.315);
    for(const s of [-1,1])for(const k of [-1,1])
      shadow(x+s*(w*.5-.126),b+k*(d*.5-.098),.063,.063,.115,.812);
  }else if(shape==='galleryBay'){
    if(batch%3===0)return false;
    shadow(x,b,w-.066,d-.129,.239,.245);
  }else return false;
  return true;
}
