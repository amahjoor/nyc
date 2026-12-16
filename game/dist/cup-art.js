import {CanvasTexture,SRGBColorSpace} from './vendor/three.module.min.js';

// One small stock of two-sided paper bands. Reserve white at the
// right edge for the mesh parts without print, like the grocery labels.
const prints=[
  ['MORNING','BLEND','#1b3d68','#f7deac','#ee7043'],
  ['NIGHT','SHIFT','#48273b','#f5d69b','#f08763'],
  ['PARK','TEA','#153d36','#f7edc6','#abc66e'],
  ['COCOA','HOUSE','#652f1e','#f9d59f','#e98b3d'],
  ['ICED COFFEE','NEW YORK','#10505b','#fff1cc','#ffae4a'],
  ['TEA ON ICE','NEW YORK','#1b5947','#fff1cc','#f5a346'],
  ['DAILY PRESS','NEW YORK','#d54c27','#fff5de','#ffce47'],
  ['COUNTER','NEW YORK','#855050','#fff5de','#f7ad9c'],
];
const tile={espresso:1,latte:1,tea:2,'green-tea':2,matcha:2,chai:2,'hk-milk-tea':2,
  'hot-chocolate':3,'iced-coffee':4,'iced-tea':5,'thai-tea':5,jamaica:5,sorrel:5,
  'orange-juice':6,'green-juice':6,'carrot-juice':6,smoothie:6,lemonade:6,
  'morir-sonando':6,horchata:7,shake:7,'egg-cream':7,lassi:7,'protein-shake':7,soda:7};
const width=1040,height=640;
export function sleeveUV(id,u,v){
  const index=tile[id]??0,y=index<4?(index>>1)*204:408+((index-4)>>1)*116;
  return [((index%2)*512+3+u*506)/width,1-(y+3+(1-v)*(index<4?198:110))/height];
}

function drawBand(c,row,i){
  const [main,sub,ink,cream,spot]=row;
  const cold=i>=4,h=cold?116:204,w=512;
  const box=(x,y,a,b,color)=>{c.fillStyle=color;c.fillRect(x,y,a,b);};
  const line=(text,x,y,size,color,max)=>{
    c.fillStyle=color;
    c.font='900 '+size+'px '+(cold?'sans-serif':'Georgia,serif');
    c.fillText(text,x,y,max);
  };
  c.save();
  c.translate((i%2)*w,cold?408+((i-4)>>1)*h:Math.floor(i/2)*h);
  c.textAlign='center';
  box(0,0,w,h,ink);
  for(const y of [7,h-11]){
    box(0,y,w,4,cream);
    box(0,y+(y===7?9:-7),w,2,spot);
  }
  const mid=h*.5;
  for(const side of [-1,1]){
    c.save();
    c.translate(256+side*(cold?176:173),mid);
    c.beginPath();c.arc(0,0,cold?30:64,0,Math.PI*2);c.fillStyle=spot;c.fill();c.clip();
    if(i===2 || i===5){
      for(const [x,y] of [[-12,13],[12,0],[-11,-16]]){
        c.beginPath();c.ellipse(x,y,15,7,x<0?.66:-.66,0,Math.PI*2);
        c.fillStyle=ink;c.fill();
      }
      box(-1,-12,3,52,ink);
    }else{
      // Water tower, tenements and a stepped crown in silhouette.
      if(cold)c.scale(.52,.52);
      box(-72,29,146,40,ink);
      for(const [x,y,d] of [[-61,2,14],[-44,-4,21],[-22,6,17],[-3,-12,18],[16,11,12],[30,-3,31]]){
        box(x,y,d,35-y,ink);
        for(let t=y+4;t<26;t+=7)for(let j=0;j<d-4;j+=7)box(x+j+3,t,3,4,cream);
      }
      box(-1,-22,14,10,ink);box(3,-31,6,12,ink);box(5,-51,2,20,ink);
      for(const x of [-40,-30])box(x,-23,3,23,ink);
      box(-44,-32,20,18,ink);
      c.beginPath();c.moveTo(-48,-32);c.lineTo(-34,-44);c.lineTo(-20,-32);c.fillStyle=ink;c.fill();
      for(const y of [-28,-21])box(-43,y,18,1.5,spot);
    }
    c.restore();
  }
  if(cold){
    line(main,256,61,39,cream,244);
    line(sub,256,87,17,cream,219);
  }else{
    line('N E W   Y O R K',256,47,16,spot,155);
    line(main,256,99,48,cream,200);
    line(sub,256,145,46,cream,194);
    for(const x of [225,256,287])line('★',x,177,21,spot,24);
    for(let x=0;x<w;x+=4)box(x,0,1,h,'rgba(58,26,19,.08)');
  }
  c.restore();
}

let stock;
export function cupLabels(){
  if(typeof document==='undefined')return null;
  if(stock)return stock;
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const c=canvas.getContext('2d');
  c.fillStyle='#fff';c.fillRect(0,0,width,height);
  prints.forEach((row,i)=>drawBand(c,row,i));
  stock=new CanvasTexture(canvas);
  stock.name='Takeaway sleeves';stock.colorSpace=SRGBColorSpace;stock.anisotropy=4;
  return stock;
}
