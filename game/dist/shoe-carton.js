import {BufferGeometry,Float32BufferAttribute,CanvasTexture,Color,MeshStandardMaterial,SRGBColorSpace} from './vendor/three.module.min.js';

// Each shoe floor has a different house label. Key the batch by store
// line so a box keeps its print across the clerk/customer handoff.
const labels={
  stock:['PIER 36','EAST RIVER GOODS','#bb4625','#fff4d9','#232735'],
  court:['FULL COURT','WEST 4TH STREET','#ef501e','#201f20','#f9ecd5'],
  skate:['CURB CUT','CHRYSTIE STREET','#222427','#f8eed4','#d4342f'],
  track:['NORTH LOOP','RIVERSIDE DRIVE','#e2e5d9','#243541','#ea5333'],
  vault:['DEADSTOCK','LAFAYETTE   /   NYC','#232326','#e3b368','#a23823'],
  bench:['Willett','FINE BOOTMAKERS','#503126','#e4c494','#231d1b'],
  garden:['Linden','SPRING STREET','#b1c5a2','#304638','#fcf1db'],
  salon:['ADALIE','MADISON AVENUE','#edd3c5','#6e353b','#fff1da']
};
const lid=[7,7,498,330],front=[7,347,318,100],end=[333,347,172,84],band=[7,457,318,31];
const plain=[459,470,1,1];
export function shoePackage(actor){
  const type=(actor?.serviceOwner||actor?.visit)?.room?.finish?.footwear;
  return type && type!=='stock' && Object.hasOwn(labels,type)?'shoebox-'+type:'shoebox';
}

function printBox(type,print){
  if(typeof document==='undefined')return null;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  if(!c)return null;
  const [title,subtitle,paper,ink,trim]=print;
  const line=Object.keys(labels).indexOf(type);
  const classic=['garden','bench','salon','vault'].includes(type);
  const typeface=classic?'Georgia, serif':'Arial, sans-serif';
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h);}
  function text(label,x,y,width,size,style='',face=typeface,color=ink){
    c.fillStyle=color;c.font=style+' '+size+'px '+face;
    c.textAlign='center';c.textBaseline='middle';
    c.fillText(label,x,y,width);
  }
  function panel(area,paint){
    const [x,y,w,h]=area;
    rect(x-3,y-3,w+6,h+6,paper);
    c.save();c.translate(x,y);
    c.beginPath();c.rect(0,0,w,h);c.clip();
    paint(w,h);c.restore();
  }
  // Print folds and the size sticker at the scale of the actual panels.
  rect(0,0,512,512,'#ffffff');
  panel(lid,(w,h)=>{
    c.strokeStyle=trim;
    if(classic){
      c.lineWidth=2;c.strokeRect(23,23,w-46,h-46);
      c.lineWidth=.85;c.strokeRect(28,28,w-56,h-56);
      if(type==='garden'||type==='salon'){
        for(let i=0;i<17;i++){
          c.beginPath();c.ellipse(248,161,126,44,i*Math.PI/17,0,Math.PI*2);c.stroke();
        }
      }else{
        for(const y of [87,243])rect(223,y,52,2,ink);
      }
      text(title,w/2,158,w-105,68,type==='bench'||type==='garden'?'italic bold':'');
      text(subtitle,w/2,208,w-100,13,'bold','monospace');
    }else{
      if(type==='skate'){
        c.save();c.translate(335,123);c.rotate(.42);
        for(let i=-8;i<=8;i++)rect(-115,22*i,430,11,trim);
        c.restore();
      }else if(type==='court'){
        c.lineWidth=8;
        for(const r of [52,135,221]){
          c.beginPath();c.arc(w,h*.13,r,0,Math.PI*2);c.stroke();
        }
      }else{
        c.lineWidth=8;
        for(let i=0;i<6;i++){
          c.beginPath();c.moveTo(-15,226+i*16);c.lineTo(295,226+i*16);
          c.bezierCurveTo(416-i*6,226+i*16,377+i*19,-24,481+i*19,-24);c.stroke();
        }
      }
      c.save();c.transform(1,0,-.18,1,0,0);
      text(title,256,159,409,103,'900');c.restore();
      text(subtitle,128,69,185,14,'bold','monospace');
      rect(39,86,182,3,ink);
    }
  });
  panel(front,(w,h)=>{
    text(title,86,50,134,33,'bold');
    rect(188,25,2,50,trim);
    text(subtitle,254,44,97,11,'bold','monospace');
    text('NEW YORK',254,60,83,9,'','monospace');
    rect(0,h-6,w,6,trim);
  });
  panel(end,()=>{
    const black='#28252a';
    rect(12,14,101,59,'#f8f3e9');
    text(title,48,25,61,10,'bold','sans-serif',black);
    text(['9½','11','10','8½','9','10½','6','7½'][line],96,31,23,18,'bold','sans-serif',black);
    text('NYC   04 / '+(86+line),47,37,58,7,'','monospace',black);
    for(let i=19;i<106;i+=3)rect(i,46,(i+line)%7<3?1:2,i%5?17:20,black);
    c.lineWidth=2;c.strokeStyle='#fff6';c.fillStyle='#211c18';
    c.beginPath();c.arc(141,42,11,0,Math.PI*2);c.stroke();c.fill();
  });
  panel(band,(w,h)=>{
    rect(0,0,w,h,trim);
    text(classic?title:subtitle,w/2,h/2,206,13,'bold',typeface,paper);
  });
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;map.anisotropy=4;
  return map;
}

// One indexed mesh, including the folded lip, shadow line and bevels.
// The grip, the shelf cartons and the printed box all use a 337 mm base.
export function shoeCarton(key){
  const type=Object.hasOwn(labels,key.slice(8))?key.slice(8):'stock';
  const print=labels[type];
  const map=printBox(type,print);
  const position=[],color=[],uv=[],index=[];
  const stock=new Color(print[2]),fold=stock.clone().multiplyScalar(.32);
  const white=map?new Color(0xffffff):stock;
  function face(a,b,c,d,tint,area=plain){
    const n=position.length/3,[x,y,w,h]=area;
    for(const p of [a,b,c,d]){
      position.push(p[0]*.001,p[1]*.001,p[2]*.001);
      color.push(tint.r,tint.g,tint.b);
    }
    for(const [u,v] of [[x,y+h],[x+w,y+h],[x+w,y],[x,y]])uv.push(u/512,1-v/512);
    index.push(n,n+1,n+2,n,n+2,n+3);
  }
  const rim=(w,d,y)=>[[-w,y,d],[w,y,d],[w,y,-d],[-w,y,-d]];
  function wrap(base,top,tint,wide,narrow=wide){
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      face(base[i],base[j],top[j],top[i],tint,i%2?narrow:wide);
    }
  }
  const bottom=rim(168.5,111,0),body=rim(168.5,111,104),seam=rim(168.5,111,108);
  const lip=rim(170.5,113.5,108),edge=rim(170.5,113.5,139.5),top=rim(169,112,141);
  face(bottom[3],bottom[2],bottom[1],bottom[0],stock);
  wrap(bottom,body,white,front,end);
  wrap(body,seam,fold);
  wrap(seam,lip,fold);
  wrap(lip,edge,white,band);
  wrap(edge,top,stock);
  face(...top,white,lid);
  const geometry=new BufferGeometry();
  geometry.setIndex(index);
  for(const [name,data,count] of [['position',position,3],['color',color,3],['uv',uv,2]]){
    geometry.setAttribute(name,new Float32BufferAttribute(data,count));
  }
  geometry.computeVertexNormals();
  const material=new MeshStandardMaterial({map,vertexColors:true,roughness:.78});
  return {geometry,material};
}
