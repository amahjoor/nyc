import {paint,panel,ink} from './market-geometry.js';
import {cartMenu} from './street-goods.js';

let source;
function pictures(){
  if(typeof Image==='undefined')return;
  if(!source){
    source=new Image();
    source.src=new URL('./assets/cart-menu.webp',import.meta.url).href;
  }
  return source;
}
export const cartColors=[
  ['#ffcc12','#b31617','#240f0e'],
  ['#194739','#ffe5a1','#fff7ec'],
  ['#f8e92b','#053994','#111920'],
  ['#161e35','#ff8c17','#f5f4dd'],
];
function collage(c,menu,n,x,y,w,h){
  const pic=pictures();
  const dx=w/n,dy=h/Math.ceil(menu.length/n);
  for(let i=0;i<menu.length;i++){
    const item=menu[i];
    c.save();c.translate(x+i%n*dx,y+Math.floor(i/n)*dy);
    c.fillStyle='#191b18';c.fillRect(0,0,dx,dy);
    const blank=dy*.22;
    if(pic?.naturalWidth){
      const sw=pic.naturalWidth/3,sh=pic.naturalHeight/3;
      c.drawImage(pic,(item.photo%3+.025)*sw,(Math.floor(item.photo/3)+.025)*sh,
        sw*.95,sh*.95,2,2,dx-4,dy-blank-2);
    }
    const legend=item.name.replace('Chicken & lamb combo','Combo over rice');
    ink(c,legend.toUpperCase(),dx*.5,dy-blank*.49,dx*.95,blank*.74,'#fff2c1');
    const r=Math.min(dy*.124,dx*.162);
    c.fillStyle='#b81d0a';c.strokeStyle='#fffaaf';c.lineWidth=2;
    c.beginPath();c.arc(dx-r-6,r+6,r,0,2*Math.PI);c.fill();c.stroke();
    ink(c,'$'+item.price,dx-r-6,r+7,1.76*r,.96*r,'#fff');
    c.restore();
  }
}
function board(w,h,draw){
  const texture=paint(w,h,draw);
  const image=pictures();
  if(texture && image && !image.complete)image.addEventListener('load',()=>{
    if(!texture.image)return;
    draw(texture.image.getContext('2d'),w,h);
    texture.needsUpdate=true;
  },{once:true});
  return texture;
}
function shield(c,x,y,r,paper,inkColor){
  c.fillStyle=paper;c.strokeStyle=inkColor;c.lineWidth=4;
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();c.stroke();
  ink(c,'حلال',x,y-.17*r,1.7*r,.94*r,inkColor,'bold','serif');
  ink(c,'HALAL',x,y+.48*r,1.42*r,.368*r,inkColor);
}
export function halalSigns(group,place){
  const [paper,red,black]=cartColors[place.style];
  const menu=cartMenu(place).filter(d=>d.photo!=null);
  const head=paint(1024,148,(c,w,h)=>{
    c.fillStyle=paper;c.fillRect(0,0,w,h);
    c.strokeStyle=red;c.lineWidth=6;c.strokeRect(7,7,w-14,h-14);
    shield(c,87,74,55,paper,black);
    ink(c,place.name.toUpperCase(),w*.569,51,w*.795,67,red,'italic 950');
    ink(c,'CHICKEN   •   GYRO   •   FALAFEL    /    OPEN 24 HOURS',w*.569,101,w*.78,25,black);
  });
  const side=board(512,696,(c,w,h)=>{
    c.fillStyle=paper;c.fillRect(0,0,w,h);
    ink(c,place.name.toUpperCase(),w*.5,50,w*.95,58,red,'italic 950');
    ink(c,'FRESH OFF THE GRILL',w*.5,96,w*.84,27,black);
    collage(c,menu,2,8,122,w-16,h-196);
    ink(c,'WHITE  •  HOT  •  GREEN SAUCE',w*.5,h-34,w-32,30,black);
  });
  const frieze=board(1024,170,(c,w,h)=>collage(c,menu,6,0,0,w,h));
  const angle=Math.PI/2;
  panel(group,'Illuminated fascia',head,0,2.205,.70,3.05,.424,0,0,0,.72);
  panel(group,'Roadside banner',head,0,2.205,-.701,2.92,.412,Math.PI,0,0,.45);
  panel(group,'Photo menu',frieze,0,.616,.708,2.75,.45,0,0,0,.3);
  for(const sign of [-1,1]){
    panel(group,'End panel',side,sign*1.54,1.395,0,1.274,1.733,angle*sign,0,0,.38);
  }
  const grade=paint(320,164,(c,w,h)=>{
    c.fillStyle='#fcfcf9';c.fillRect(0,0,w,h);
    ink(c,'A',65,91,121,152,'#15569d');
    ink(c,'FOOD CART',218,45,162,34,'#182637');
    ink(c,'INSPECTED',218,86,166,30,'#182637');
    ink(c,place.id.slice(-6).toUpperCase(),218,124,148,21,'#29455d','700','monospace');
  });
  panel(group,'Inspection card',grade,-1.255,1.485,.672,.373,.192,0,0,0,.18);
  const special=paint(512,192,(c,w,h)=>{
    c.fillStyle=red;c.fillRect(0,0,w,h);
    ink(c,'YES, WE’RE OPEN',w*.5,35,w-36,42,paper);
    ink(c,'24 HOURS',w*.5,124,w-36,118,place.style===1?paper:'#fff');
  });
  panel(group,'Hours',special,.453,1.676,-.608,.58,.221,0,0,0,.7);
  if(place.style===0 || place.style===1){
    const totem=board(512,600,(c,w,h)=>{
      c.fillStyle=paper;c.fillRect(0,0,w,h);
      c.strokeStyle=red;c.lineWidth=6;c.strokeRect(9,9,w-18,h-18);
      ink(c,place.name.toUpperCase(),w/2,72,w*.894,72,red,'italic 950');
      shield(c,w/2,218,85,paper,red);
      for(const dir of [-1,1]){
        ink(c,'★',w/2+dir*166,205,80,76,black);
        ink(c,dir<0?'HOT':'FRESH',w/2+dir*166,264,105,28,black);
      }
      collage(c,menu.slice(0,2),2,25,325,w-50,214);
      ink(c,'PLATTERS   •   SANDWICHES',w/2,h-29,w-42,29,black);
    });
    panel(group,'Roof menu',totem,-1.115,2.65,.635,.828,.968,0,0,0,.42);
  }
}
