import {CanvasTexture,SRGBColorSpace} from './vendor/three.module.min.js';

const papers=[
  ['First ferry','The East River','#a14a30',
    'We were early. The ticket office was still dark and a single gull stood on the turnstile. Across the water a few windows had begun to catch the sun.',
    'By the time the gates swung open there were twenty of us in line. We took our coffee up to the open deck. On the other side of the rail New York slid slowly into view.'],
  ['The stoop','Brooklyn','#346575',
    'At four the stoop on the corner belonged to a small black cat. She would sit there in the last warm patch of light until the shadow of the house across the street came to meet her.',
    'There was music from a second floor window. Somebody came by with a bag of oranges and sat on the lower step. The cat made room.'],
  ['Above the straits','The Narrows','#845538',
    'The ship looked too big to pass beneath the bridge. We followed it along the promenade, trying to keep up with the painted letters on its bow.',
    'A tug went out from the pier. For a moment it was hidden in the shadow of the ship. Then both were through, leaving two very different wakes behind them.'],
  ['Up on the roof','SoHo','#773e36',
    'Our kitchen faced a brick wall, but if you carried your plate up one more flight you could see all the way to the river. There were two lawn chairs and a blue enamel table.',
    'We watched the water towers turn red. Somewhere below, the doors of a truck slammed shut and the sound came back to us from three different streets.']
];

function illustration(g,k,ink){
  const navy='#243c44',paper='#e4d6b9';
  const rectangle=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  const line=(x,y,a,b,w,c)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()};
  rectangle(0,0,236,239,paper);
  g.beginPath();g.arc(171,53,27,0,Math.PI*2);g.fillStyle='#bd5837';g.fill();
  const river=k%2===0;
  const y=river?169:226;
  for(let i=0;i<19;i++){
    const h=19+((17*i+11*k)%58);
    rectangle(i*13,y-h,14,h,'#a39777');
  }
  if(river){
    rectangle(0,169,236,70,'#809da0');
    for(let j=0;j<27;j++)rectangle((j*43)%213,173+j%12*5,23,2,j%2?paper:navy);
  }
  if(k===0){
    for(let j=0;j<11;j++){
      const h=39+(j*29%95),x=21*j;
      rectangle(x,170-h,19,h,j%3?navy:ink);
      if(j%3===0)rectangle(x+4,158-h,11,17,ink);
      for(let v=0;v<h-23;v+=11)for(let u=0;u<2;u++)rectangle(x+3+u*8,154-v,4,5,paper);
    }
    rectangle(102,13,3,39,navy);rectangle(96,51,16,36,navy);rectangle(87,86,29,76,navy);
    rectangle(74,193,72,9,ink);rectangle(84,183,51,10,paper);rectangle(98,176,17,10,navy);
  }else if(k===1){
    for(let j=0;j<4;j++){
      const x=59*j,top=61-(j%2)*22;
      rectangle(x,top,58,239-top,j%2?ink:navy);rectangle(x-2,top-4,62,8,navy);
      for(let i=0;i<4;i++)for(let p=0;p<2;p++){
        const u=x+11+p*23,v=top+19+36*i;
        rectangle(u,v,14,22,paper);rectangle(u,v+8,14,3,navy);rectangle(u-2,v+21,18,2,'#ab7854');
      }
      for(let i=0;i<6;i++)rectangle(x+10-i*2,208+5*i,21+4*i,3,paper);
    }
  }else if(k===2){
    for(const x of [43,192]){
      rectangle(x-4,37,9,138,navy);
      rectangle(x-10,151,21,24,ink);
      for(let j=0;j<=10;j++){
        const u=x+(x===43?1:-1)*7.4*j;
        line(u,45+56*Math.sin(j*.157),u,122,1.7,navy);
      }
    }
    g.strokeStyle=navy;g.lineWidth=4;g.beginPath();
    g.moveTo(0,83);g.lineTo(43,41);g.quadraticCurveTo(117,161,192,41);g.lineTo(236,83);g.stroke();
    rectangle(0,121,236,9,navy);
  }else{
    for(const [x,h,s] of [[53,61,1],[179,121,.7]]){
      g.save();g.translate(x,h);g.scale(s,s);
      for(const u of [-23,24])line(u,89,u,158,6,navy);
      line(-23,92,24,142,3,navy);line(24,92,-23,142,3,navy);
      rectangle(-34,14,68,79,ink);
      for(let j=0;j<4;j++)rectangle(-35,21+j*21,70,3,navy);
      g.beginPath();g.moveTo(-39,15);g.lineTo(0,-8);g.lineTo(39,15);g.fillStyle=navy;g.fill();
      g.restore();
    }
    rectangle(0,203,236,36,navy);
  }
}

// Four contiguous spreads. The front and reverse of the turning leaf
// address adjacent illustrations and line up with the sheets underneath.
export function readerPress(){
  if(typeof document==='undefined')return null;
  const sheet=document.createElement('canvas');
  sheet.width=640;sheet.height=448*papers.length;
  const g=sheet.getContext('2d');
  g.fillStyle='#eee2c5';g.fillRect(0,0,sheet.width,sheet.height);
  papers.forEach(([title,place,ink,...paragraphs],i)=>{
    g.save();g.translate(0,448*i);
    g.fillStyle=ink;g.fillRect(36,38,246,2);g.fillRect(358,38,246,2);
    g.font='bold 11px Georgia';g.fillText('N E W   Y O R K     /     N O T E S',36,27);
    g.fillText(place.toUpperCase(),359,27);
    g.font='bold 32px Georgia';g.fillText(title,36,89,243);
    g.fillStyle='#282827';g.font='16px Georgia';
    let y=126;
    for(const p of paragraphs){
      let row='';
      for(const word of p.split(' ')){
        const next=row?row+' '+word:word;
        if(g.measureText(next).width>246){g.fillText(row,36,y);row=word;y+=18;}
        else row=next;
      }
      if(row)g.fillText(row,36,y);y+=30;
    }
    g.save();g.translate(364,83);illustration(g,i,ink);g.restore();
    g.fillStyle=ink;g.font='italic 16px Georgia';g.fillText('Plate '+(i+1)+'   /   '+place,364,354);
    g.font='12px Georgia';g.fillText(String(14+i*2),36,419);g.fillText(String(15+i*2),586,419);
    g.restore();
  });
  const texture=new CanvasTexture(sheet);texture.colorSpace=SRGBColorSpace;
  texture.anisotropy=4;texture.name='City notebook';
  return texture;
}

// The reader's book gets its own ink. Reprint just the newly exposed
// spread so the moving paper keeps the previous page on the reverse.
export function printSpread(texture,slot,{title,section,left,right,number,plate}){
  if(!texture)return;
  const g=texture.image.getContext('2d');
  g.save();
  g.translate(0,448*slot);
  g.fillStyle='#f6ecd4';g.fillRect(0,0,640,448);
  for(const [side,copy] of [left,right].entries()){
    if(!copy)continue;
    const x=side*320+31;
    g.fillStyle='#854329';g.fillRect(x,39,258,2);
    g.font='bold 13px Georgia,serif';g.fillText((side?section:title).toUpperCase(),x,29,258);
    g.font='14px Georgia,serif';g.fillText(String(number+side),x+(side?230:1),420);
    g.fillStyle='#302825';
    // Layout in ems. Measure each word only once, even for a long passage.
    g.font='100px Georgia,serif';
    const words=copy.split(/\s+/).filter(Boolean),space=g.measureText(' ').width/100;
    const widths=words.map(w=>g.measureText(w).width/100);
    const wrap=size=>{
      const lines=[];
      let line='',width=0;
      for(let i=0;i<words.length;i++){
        if(line&&(width+widths[i])*size>257){lines.push(line);line='';width=0;}
        line+=(line?' ':'')+words[i];
        width+=widths[i]+space;
      }
      if(line)lines.push(line);
      return lines;
    };
    const inset=plate&&!side?114:0,spaceLeft=345-inset;
    if(inset)g.drawImage(plate,x,53,258,103);
    let size=17,lines=wrap(size);
    while(size>4&&lines.length*size*1.21>spaceLeft)lines=wrap(--size);
    const lead=Math.min(1.21*size,spaceLeft/lines.length);
    g.font=size+'px Georgia,serif';
    lines.forEach((line,n)=>g.fillText(line,x,53+inset+size+n*lead,258));
  }
  g.restore();
  texture.needsUpdate=true;
}
