import {BoxGeometry,BufferGeometry,CanvasTexture,Color,Float32BufferAttribute,Mesh,MeshBasicMaterial,SRGBColorSpace} from './vendor/three.module.min.js';
import {checkPrice,guestCheck,staffName} from './guest-check.js';
import {checkPlace} from './check-place.js';

// A single small texture per open tab. The strip at the right holds the
// pen and the blank corner supplies a white texel for the solid edges.
function print(check,bar,fine){
  if(typeof document==='undefined')return null;
  const page=document.createElement('canvas');
  page.width=512;page.height=832;
  const c=page.getContext('2d');
  if(!c)return null;
  const ink=bar?'#173e36':fine?'#772825':'#23476a';
  c.fillStyle=bar?'#193533':fine?'#522722':'#25354b';c.fillRect(0,0,512,832);
  c.lineWidth=3;c.setLineDash([8,7]);
  c.strokeStyle='#bd9665';c.strokeRect(12,12,488,808);c.setLineDash([]);
  c.shadowColor='#160e09';c.shadowBlur=12;c.shadowOffsetY=7;
  c.fillStyle=bar?'#f2ede3':'#fff6e2';c.fillRect(30,38,390,729);
  c.shadowBlur=0;c.shadowOffsetY=0;
  const rule=y=>{c.fillStyle=ink;c.fillRect(53,y,344,3);};
  const text=(s,x,y,size,align='center',width=344,font='monospace')=>{
    c.fillStyle=ink;c.textAlign=align;c.font='bold '+size+'px '+font;c.fillText(s,x,y,width);
  };
  text(check.place.toUpperCase(),225,128,44,'center',346,'Georgia, serif');
  text('N E W   Y O R K',225,165,20);
  rule(190);rule(196);
  text(check.seat.toUpperCase(),55,235,21,'left',141);
  text(check.server.toUpperCase(),395,235,21,'right',185);
  rule(256);
  const gap=Math.min(44,278/check.lines.length),size=Math.min(23,gap*.81);
  for(const [i,line] of check.lines.entries()){
    const y=273+gap*(i+.57);
    text(line.count+' '+line.name,55,y,size,'left',229);
    text(checkPrice(line.amount),396,y,size,'right',96);
  }
  rule(560);
  text('TOTAL',54,608,31,'left');text(checkPrice(check.total),394,608,31,'right',196);
  rule(633);
  text('Thank you',225,702,34,'center',320,'Georgia, serif');
  text('·   ·   ·',225,737,19);
  c.fillStyle='#fff';c.fillRect(0,0,10,10);
  const map=new CanvasTexture(page);
  map.colorSpace=SRGBColorSpace;map.anisotropy=4;
  return map;
}

function cover(w,d){
  const position=[],uv=[],color=[],index=[],tint=new Color();
  function quad(a,b,c,d,hex,printed=false){
    const i=position.length/3;
    position.push(...a,...b,...c,...d);
    if(printed)uv.push(0,1,0,0,1,0,1,1);
    else for(let k=0;k<4;k++)uv.push(.009,.995);
    tint.set(hex);
    for(let k=0;k<4;k++)color.push(tint.r,tint.g,tint.b);
    index.push(i,i+1,i+2,i,i+2,i+3);
  }
  function box(x,z,width,depth,y0,y1,tone,printed=false){
    const corners=[[x-width/2,z-depth/2],[x-width/2,z+depth/2],[x+width/2,z+depth/2],[x+width/2,z-depth/2]];
    const top=corners.map(([x,z])=>[x,y1,z]),base=corners.map(([x,z])=>[x,y0,z]);
    quad(...top,tone,printed);quad(...base.slice().reverse(),printed?0x2a1914:tone);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      quad(top[i],base[i],base[j],top[j],printed?0x382821:tone);
    }
  }
  box(0,0,w,d,0,.006,0xf3ecdf,true);
  box(-.058*w,-.45*d,.043,.014,.006,.008,0x917249);
  box(-.058*w,-.42*d,.034,.004,.008,.009,0xe1bf8a);
  // A lacquered pen held in a narrow loop, with a brass clip and nib.
  const x=w*.389;
  const pen=(z0,z1,r0,r1,tone)=>{
    const p=(i,z,r)=>[x+r*Math.sin(i*Math.PI/5),.011+r*Math.cos(i*Math.PI/5),z];
    for(let i=0;i<10;i++){
      const shade=.58+.42*Math.cos((i-.6)*Math.PI/5);
      quad(p(i,z0,r0),p(i,z1,r1),p(i+1,z1,r1),p(i+1,z0,r0),new Color(tone).multiplyScalar(shade));
    }
  };
  pen(-.071,-.068,0,.0047,0xf4cc8c);pen(-.068,-.024,.0047,.0047,0x21232b);
  pen(-.024,-.019,.0047,.0046,0xf3c179);pen(-.019,.053,.0046,.004,0x303036);
  pen(.053,.068,.004,.0004,0xe8c57c);
  box(x,-.049,.0017,.033,.015,.016,0xddb67f);
  box(x,.016,.014,.016,.006,.016,0x604735);
  const geo=new BufferGeometry();
  for(const [name,values,n] of [['position',position,3],['color',color,3],['uv',uv,2]]){
    geo.setAttribute(name,new Float32BufferAttribute(values,n));
  }
  geo.setIndex(index);
  return geo;
}

// The player's pinch and the table share the same object through the
// handoff. Never draw a second bill or card at the top of the reach.
function paymentPiece(card){
  const geometry=new BoxGeometry(card?.054:.066,card?.0016:.0027,card?.086:.151);
  let map=null;
  if(typeof document!=='undefined'){
    const page=document.createElement('canvas');
    page.width=192;page.height=card?306:436;
    const c=page.getContext('2d');
    if(c){
      c.fillStyle=card?'#153961':'#c5d3ae';c.fillRect(0,0,page.width,page.height);
      c.translate(0,page.height);c.rotate(-Math.PI/2);
      if(card){
        c.fillStyle='#a23b34';c.beginPath();c.arc(289,12,91,0,7);c.fill();
        c.fillStyle='#f8ead0';c.font='bold 22px sans-serif';c.fillText('METRO',19,36);
        c.fillStyle='#d9b269';c.fillRect(27,62,47,37);
        c.fillStyle='#5d4f42';c.fillRect(35,72,31,2);c.fillRect(35,88,31,2);
        c.fillStyle='#f9efe6';c.font='18px monospace';c.fillText('••••  ••••  ••••  1837',22,135);
        c.font='bold 13px sans-serif';c.fillText('DEBIT',239,174);
      }else{
        c.strokeStyle='#355944';c.strokeRect(10,10,416,172);c.lineWidth=5;c.strokeRect(16,16,404,160);
        c.fillStyle='#38634d';c.font='bold 24px serif';c.textAlign='center';c.fillText('M E T R O',218,48);
        for(const x of [64,372,218]){
          c.beginPath();c.ellipse(x,100,32,40,0,0,7);c.fill();c.stroke();
          c.fillStyle='#dfe7cc';c.font='bold 40px serif';c.fillText('$',x,113);c.fillStyle='#38634d';
        }
        c.font='16px serif';c.fillText('N E W   Y O R K',218,164);
      }
      map=new CanvasTexture(page);map.colorSpace=SRGBColorSpace;map.anisotropy=4;
    }
  }
  const piece=new Mesh(geometry,new MeshBasicMaterial({map}));
  piece.name=card?'Debit card':'Cash on the check';
  return piece;
}

export function prepareCheck(order,server,guest,paths){
  order.check=guestCheck(order,staffName(order.view,server));
  return makeCheck(order,checkPlace(order,guest,paths));
}

export function makeCheck(order,spot){
  const {view,room,table,check}=order;
  const map=print(check,table.bar,room.style==='fine');
  const coverArt=new MeshBasicMaterial({vertexColors:true,map});
  const mesh=new Mesh(cover(spot.w,spot.d),coverArt);
  mesh.name='Guest check';mesh.visible=false;
  view.group?.add?.(mesh);
  function place(point,heading){
    mesh.position.set(point.x,point.y-(view.floor||0),point.z);
    mesh.rotation.y=heading;
    mesh.visible=true;
  }
  const target={x:spot.x,y:spot.y+(view.floor||0),z:spot.z,heading:spot.heading};
  let piece;
  function exchange(tender,start,takeBack=false){
    const card=tender==='card';
    if(!piece){
      piece=paymentPiece(card);
      mesh.add(piece);
    }
    const x=-.009,z=card?.022:.004;
    const pinch=card?.031:.053;
    const u=x-.009,v=z+pinch;
    const cos=Math.cos(target.heading),sin=Math.sin(target.heading);
    function finish(){
      piece.visible=!takeBack;
      piece.rotation.set(0,.063,0);piece.position.set(x,.009,z);
    }
    piece.visible=takeBack;
    return {
      start,tender,finish,x:target.x+cos*u+sin*v,y:target.y+.017,z:target.z+cos*v-sin*u,
      follow(point,time){
        const t=(time-start)/.72,p=takeBack?1-t:t;
        if(p>=.5){
          finish();
          piece.visible=true;
          return;
        }
        const a=Math.max(0,Math.min(1,(.5-p)/.196)),f=a*a*(3-2*a);
        const dx=point.x-this.x,dz=point.z-this.z;
        piece.position.set(x+f*(cos*dx-sin*dz),.009+f*Math.max(0,point.y-this.y),z+f*(sin*dx+cos*dz));
        piece.rotation.set(.136*f,.063-.61*f,.142*f);
        piece.visible=true;
      }
    };
  }
  return {mesh,spot,target,place,exchange,rest:()=>place(target,spot.heading),
    handoff(task,phase){
      task.receipt={book:this,phase,duration:task.time};
      return task;
    },
    dispose(){
      if(piece){piece.geometry.dispose();piece.material.map?.dispose();piece.material.dispose();}
      mesh.removeFromParent();
      mesh.geometry.dispose();coverArt.dispose();map?.dispose();
    }};
}
