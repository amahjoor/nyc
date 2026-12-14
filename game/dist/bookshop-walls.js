import {jackets} from './book-catalog.js';

const slogans={
  corner:'FICTION   •   POETRY   •   ESSAYS',gallery:'PHOTOGRAPHS   /   EDITIONS',
  study:'CRIME   ◆   MYSTERY   ◆   RARE BOOKS',stacks:'NEW   •   USED   •   OUT OF PRINT',
  picture:'READ   ✦   IMAGINE   ✦   EXPLORE',cafe:'SECONDHAND BOOKS   •   CAFÉ',
};

export function bookshopWall(g,room,span,label,side=0){
  const f=room.finish,type=f.bookshop;
  const light=type==='picture',art=type==='gallery';
  const cream=art?'#f7f6ef':light?'#ffedb6':'#f7dba2';
  g.fillStyle=room.wall;g.fillRect(0,0,span,3.1);
  if(f.classic){
    g.fillStyle='rgba(255,233,158,.125)';
    for(let i=0;i<span;i+=.128)g.fillRect(i,.116,.046,2.231);
  }else if(light){
    for(let i=0;i<span;i+=.257){
      const y=.418+.163*Math.sin(3.964*i);
      g.save();g.translate(i,y);g.rotate(3*i);
      g.fillStyle=Math.sin(i*7.9)<0?f.accent:f.feature;
      g.beginPath();
      for(let j=0;j<10;j++){
        const t=j*Math.PI/5,r=j%2?.031:.072;
        g.lineTo(r*Math.cos(t),r*Math.sin(t));
      }
      g.fill();g.restore();
    }
  }
  g.fillStyle=f.second;g.fillRect(0,2.017,span,1.083);
  g.fillStyle=f.feature;
  for(const y of [.081,1.954,2.966])g.fillRect(0,y,span,.087);
  if(f.classic){
    const w=span/Math.ceil(span/.657);
    for(let i=0;i<span-.122;i+=w){
      g.strokeStyle='#331b11';g.lineWidth=.016;g.strokeRect(i+.043,2.109,w-.086,.79);
      g.strokeStyle='#b68c51';g.lineWidth=.009;g.strokeRect(i+.065,2.131,w-.13,.746);
    }
  }
  if(side){
    for(const desk of room.things){
      if(desk.event && Math.sign(desk.a)===side)readingPoster(g,room,desk,side,span,label);
    }
    return;
  }
  const x=span/2,w=f.header;
  g.fillStyle=f.feature;g.fillRect(x-w/2,.312,w,.972);
  g.strokeStyle=cream;g.lineWidth=.012;
  g.strokeRect(x-w/2+.041,.353,w-.082,.89);
  if(f.classic){g.lineWidth=.006;g.strokeRect(x-w/2+.064,.376,w-.128,.844);}
  const font=f.classic?'Georgia,serif':'Arial,sans-serif';
  label(g,f.title,x,.718,w-.26,.361,font,cream);
  label(g,slogans[type],x,1.048,w-.25,.106,'Arial,sans-serif',cream);
  label(g,art?'N Y C   /   E D I T I O N S':'N E W   Y O R K',x,.486,w-.28,.071,'Arial,sans-serif',cream);
}

export function bookshopFloor(g,room,right){
  const {finish:f,width:w,depth:d}=room;
  if(f.bookshop==='stacks'||f.bookshop==='gallery'){
    g.strokeStyle=f.feature;g.lineWidth=.026;g.strokeRect(.34,.316,w-.68,d-.652);
    return;
  }
  const b=room.things.find(t=>t.selection && t.shape==='bookTable');
  if(!b)return;
  const x=w/2+b.a*right,y=b.b;
  g.save();g.translate(x,y);
  const width=b.w+.889,depth=b.d+.926,h=width/2,l=depth/2;
  g.fillStyle=f.accent;g.fillRect(-h,-l,width,depth);
  for(const [i,c] of [f.second,'#ecd19b',f.second,'#f0c190'].entries()){
    const a=.021+i*.038;
    g.strokeStyle=c;g.lineWidth=i%2?.012:.04;
    g.strokeRect(-h+a,-l+a,width-2*a,depth-2*a);
  }
  const count=Math.round((width-.343)/.211),step=(width-.343)/count;
  for(const s of [-1,1]){
    g.fillStyle='#eacd90';
    for(let j=0;j<depth-.042;j+=.022)g.fillRect(s*h-.034,-l+j+.021,.068,.009);
    for(let j=0;j<count;j++){
      g.save();g.translate(-h+.1715+step*(j+.5),s*(l-.257));g.rotate(Math.PI/4);
      g.fillStyle='#f7d290';g.fillRect(-.059,-.059,.118,.118);
      g.fillStyle=f.feature;g.fillRect(-.044,-.044,.088,.088);
      g.fillStyle=f.second;g.fillRect(-.028,-.028,.056,.056);g.restore();
    }
  }
  g.restore();
}

function readingPoster(g,room,desk,side,span,label){
  const {finish:f,depth}=room;
  const right=room.tx*room.nz-room.tz*room.nx>0?1:-1;
  const x=side*right>0?depth-desk.b:desk.b-(depth-span);
  const kids=f.bookshop==='picture',gallery=f.bookshop==='gallery',club=desk.event==='club';
  const title=jackets[f.featured[club?1:0]];
  const series=club?'THE BOOK CLUB':kids?'STORY HOUR':gallery?'ARTIST TALK':f.bookshop==='study'?'CRIME NIGHT':'MEET THE AUTHOR';
  const paper=gallery?'#fbf8ec':'#fff1c8',ink=gallery?'#18374c':f.feature;
  g.save();g.translate(x,0);
  g.fillStyle=paper;g.fillRect(-.479,.487,.958,1.166);
  g.fillStyle=ink;g.fillRect(-.442,.527,.884,.263);
  label(g,series,0,.665,.807,.125,'Arial,sans-serif',paper);
  label(g,title.author,0,.932,.791,.149,'Georgia,serif',ink);
  label(g,title.title,0,1.103,.792,.109,'Georgia,serif',ink);
  g.fillStyle=ink;g.fillRect(-.206,1.224,.412,.008);
  const day=kids?'SUNDAY   /   11 AM':club?'THURSDAY   /   7 PM':'FRIDAY   /   6 PM';
  label(g,day,0,1.334,.778,.078,'Arial,sans-serif',ink);
  label(g,f.title,0,1.497,.777,.071,'Arial,sans-serif',ink);
  g.restore();
}
