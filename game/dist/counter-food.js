import {freshFish} from './fresh-catch.js';

const cream=0xf7dda8,snow=0xe2edf1;

// Cuts and portions are individual solids. Bend the edges over the sides
// while the centres retain their marbling and catch a refrigerated strip.
function portion(print,n){
  const position=[0,0,1],uv=[.5,.5],index=[];
  for(const [radius,h] of [[.778,.94],[1,.695],[.972,0]]){
    for(let i=0;i<n;i++){
      const a=2*i*Math.PI/n,x=Math.cos(a),b=Math.sin(a);
      const lean=print===5?1+.23*x:print===4?1+.089*Math.sin(a*3)+.058*Math.sin(a*5):1;
      const fillet=print===6||print===9;
      position.push(radius*x*(fillet?1.42-.42*x*x:1),radius*b*lean*(fillet?1.42-.42*b*b:1),
        h*(.955+.065*Math.sin(a*3)));
      uv.push(.5+.481*x*radius,.5+.481*b*radius);
      const a0=(position.length/3)-1,a1=i===n-1?a0-n+1:a0+1;
      if(radius<.8)index.push(0,a0,a1);
      else index.push(a0-n,a0,a1,a0-n,a1,a1-n);
    }
  }
  return {position,uv,index,print};
}
const portions=[4,5,6,8,9,10,11].map(print=>[print,portion(print,print===4?14:10)]);
const surfaces=new Map(portions);
function slice(m,f,print,x,v,y,w,d,h,turn,tone=0xffffff){
  const c=Math.cos(turn),s=Math.sin(turn),shape=surfaces.get(print);
  const transform=(a,b,z)=>f.point(x+.5*(a*w*c-b*d*s),v+.5*(b*d*c+a*w*s),y+z*h);
  m.indexed(shape,shape.index,transform,i=>[i<shape.position.length-30?tone:0xd5c6ae,38]);
}

function bed(m,f,x,v,w,d,y,tile,n){
  const point=(u,b,h)=>f.point(x+u*w*.5,v+b*d*.5,y+h);
  m.quad(point(-1,-1,0),point(1,-1,0),point(1,1,0),point(-1,1,0),0xffffff,12,tile);
  if(tile!==7)return;
  // Irregular chips break the silhouette along both visible tray edges.
  const count=Math.min(21,Math.floor(41*w));
  for(let k=0;k<count;k++){
    const r=.011+.013*Math.abs(Math.cos(k*4.991)),a=x+w*(k/(count-1)-.5)*.87;
    const b=v+(k%2?1:-1)*d*(.326+.096*Math.sin(n+k*2.79));
    const h=y+.026+.011*Math.sin(k*2.47);
    const tip=f.point(a+r*.34,b,h);
    for(let j=0;j<4;j++){
      const foot=i=>f.point(a+r*Math.cos(i*Math.PI*.5+k),b+r*Math.sin(i*Math.PI*.5+k),y-.002);
      const mid=f.point(a-r*.23,b+r*.31,h-.006);
      m.quad(foot(j),foot(j+1),tip,mid,j%2?snow:0xaebfc6,6);
    }
  }
}

function links(m,f,x,v,w,y,n){
  for(let j=0;j<4;j++){
    const b=v+(j-1.5)*.123,up=y+.044+(j%2)*.003;
    const tone=j%2?0xbc6545:0xe5a281;
    const len=Math.min(.39,w*.876);
    const rings=Array.from({length:10},(_,k)=>{
      const t=k/9,phi=(t-.5)*1.842,sign=n%2?1:-1;
      const a=x+(t-.5)*len,depth=b+sign*(Math.cos(phi)-.83)*.149;
      const r=k===0||k===9?.009:k===1||k===8?.032:.04;
      return Array.from({length:7},(_,i)=>{
        const beta=i*2*Math.PI/7,side=r*Math.cos(beta);
        return f.point(a+side*.54*sign*Math.sin(phi),depth+side,up+r*Math.sin(beta));
      });
    });
    m.skin(rings,tone,44);
    for(const k of [-1,1])f.box(x+k*len*.491,b-.029*(n%2?1:-1),.008,.028,.027,up-.013,cream,3);
  }
}

export function provisions(m,f,stock,x,v,w,d,y,n){
  const ice=['whole','catch','fillets','shellfish'].includes(stock);
  if(ice)bed(m,f,x,v,w,d,y,7,n);
  if(stock==='whole'||stock==='catch'){
    const length=Math.min(w*.905,d*.712,.486);
    for(let j=0;j<3;j++){
      const kind=(n+j+(stock==='catch'?1:0))%4;
      const turn=(j===1?Math.PI:0)+.126*Math.sin(n*2.117+j);
      freshFish(m,f,kind,x+.009*Math.cos(n+j),v+(j-1)*d*.283,y+.002,length,turn);
    }
  }else if(stock==='shellfish'){
    const tile=n%2?10:11;
    bed(m,f,x,v,w*.896,d*.904,y+.012,tile,n);
    for(let i=0;i<6;i++){
      const turn=i*1.652+n;
      slice(m,f,tile,x+(i%2?1:-1)*w*.194,v+(Math.floor(i/2)-1)*d*.271,y+.011,w*.503,d*.373,.035,turn);
    }
  }else if(stock==='sausages')links(m,f,x,v,w,y,n);
  else if(stock==='sliced'){
    for(let j=0;j<2;j++)for(let k=0;k<7;k++){
      slice(m,f,j===0?8:9,x+(j-.5)*w*.435,v+(k-3)*d*.106,y+.005*k,
        w*.443,d*.274,.014,.139*Math.sin(n+k*1.175));
    }
  }else{
    const poultry=stock==='poultry';
    const columns=poultry?2:1,rows=stock==='steaks'?3:4;
    for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){
      const tile=poultry?5:stock==='steaks'?4:6;
      const a=x+(i-(columns-1)*.5)*w*.456;
      const b=v+(j-(rows-1)*.5)*d*(poultry?.203:rows===3?.269:.216);
      const angle=(poultry?.49:.124)*Math.sin(1.626*(n+j+2*i));
      slice(m,f,tile,a,b,y+j*.008+(ice?.004:0),w*(poultry?.43:.852),d*(rows===3?.378:.239),
        poultry?.073:ice?.049:.055,angle);
    }
  }
}
