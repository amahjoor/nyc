import {saladBowl} from './salad-bowl.js';

const white=0xf7e8cb,bread=0xe9b46a,parsley=0x588531,steel=0x9da5a0,grain=10;
const tau=Math.PI*2;

// Map the real food print onto a domed surface inside a dish. The lip,
// toasted bread, herbs and toppings in front have their own silhouettes.
function mound(m,f,u,v,y,radius,height,cell,phase){
  const position=[u,v,y+height],uv=[.5,.5],index=[],n=26;
  const c=Math.cos(phase),s=Math.sin(phase);
  for(let ring=0;ring<6;ring++){
    const r=(ring+1)/6;
    for(let j=0;j<n;j++){
      const theta=tau*j/n;
      const x=Math.cos(theta)*r,z=Math.sin(theta)*r;
      const h=height*(1-r**3)+Math.sin(3.43*j+phase+ring)*.005*r;
      position.push(u+x*radius,v+z*radius,y+h);
      uv.push(.5+.389*(x*c-z*s),.5+.389*(z*c+x*s));
      const k=ring*n+j+1,next=k+1-(j===n-1?n:0);
      if(!ring)index.push(0,k,next);
      else index.push(k-n,k,next,k-n,next,next-n);
    }
  }
  m.indexed({position,uv,print:cell},index,f.point,()=>[0xfff3da,8]);
}

function spread(m,f,u,v,y,seed){
  f.lathe(u,v,[[y,.079],[y+.008,.081],[y+.026,.115],[y+.043,.121],[y+.052,.119],
    [y+.052,.111],[y+.039,.108]],0x587f79,6,18);
  f.lathe(u,v,[[y+.043,.121],[y+.049,.121]],white,6,18,false);
  mound(m,f,u,v,y+.047,.111,.018,12,seed*.53);
  for(let j=0;j<8;j++){
    const a=j*tau/8,r=.019+.011*Math.sin(a*6+seed);
    const x=u+r*Math.cos(a),z=v+r*Math.sin(a);
    f.lathe(x,z,[[y+.062,.004],[y+.068,.007],[y+.074,.004]],0xd1a357,grain,6);
    const k=y+.064-.005*(j%2);
    f.box(u+.06*Math.cos(a),v+.048*Math.sin(a),.009,.006,.004,k,parsley,grain);
  }
}

function pita(f,u,v,y,seed){
  f.lathe(u,v,[[y,.08],[y+.021,.121],[y+.028,.125],[y+.03,.121]],white,6,16);
  const low=y+.027;
  for(let j=0;j<4;j++){
    const x=u+Math.sin(seed+j*13)*.009,z=v+.006*Math.sin(j*25),base=low+.014*j;
    f.lathe(x,z,[[base,.094],[base+.005,.106],[base+.012,.105],
      [base+.018,.091],[base+.02,.038]],j%2?0xe3aa5a:bread,grain,14);
  }
  for(let i=0;i<18;i++){
    const a=seed+i*2.4,r=.018+i*.0041,h=low+.063-.002*(r>.055);
    f.lathe(u+Math.cos(a)*r,v+Math.sin(a)*r,[[h,.003],[h+.001,.005+.002*(i%3)]],i%2?0xaa5d2c:0xc8823b,grain,5);
  }
}

function platter(m,f,u,v,y,seed,cell){
  f.lathe(u,v,[[y,.094],[y+.013,.106],[y+.045,.121],[y+.047,.123],
    [y+.052,.123],[y+.054,.114],[y+.041,.11]],steel,5,24);
  for(let k=0;k<24;k++){
    const a=k*tau/24,c=Math.cos(a),s=Math.sin(a);
    f.rod([u+c*.101,v+s*.101,y+.013],[u+c*.122,v+s*.122,y+.05],.002,0xe0ddd2,5,.004,4);
  }
  mound(m,f,u,v,y+.046,.114,.033,cell,seed*.043);
  if(cell===8){
    for(let i=0;i<6;i++){
      const a=seed+i*tau/6,x=u+.069*Math.cos(a),z=v+.069*Math.sin(a);
      f.lathe(x,z,[[y+.058,.012],[y+.066,.023],[y+.081,.025],
        [y+.096,.019],[y+.101,.01]],i%2?0x9c5420:0x753815,grain,7);
      for(let k=0;k<4;k++)f.box(x+.014*Math.cos(k*4),z+.013*Math.sin(k*4),
        .007,.004,.004,y+.097,k?0xb58546:parsley,grain);
    }
  }else{
    for(let j=0;j<2;j++){
      const k=y+.085,x=u-.075+j*.148;
      f.rod([x-.029,v-.069,k-.019],[x+.024,v+.067,k-.009],.004,0xc89c59,1);
      for(let i=0;i<4;i++){
        const a=x-.02+i*.011,b=v-.04+i*.023;
        f.box(a,b,.03,.026,.015,k-.02+Math.sin(i*2.2)*.004,i%3?0xb16631:0xb93517,grain);
        f.box(a,b,.025,.007,.015,k-.018+Math.sin(i*2.2)*.004,0x562811,grain);
      }
    }
  }
}

// Give each counter a different leading dish and rotate the smaller plates
// through the longer case, using the same print sheet as its wall tile.
export function mezze(m,f,u,v,y,dish,seed){
  switch(dish){
    case 'bread':pita(f,u,v,y,seed);break;
    case 'salad':saladBowl(m,f,u,v,y,seed,'ceramic');break;
    case 'hummus':spread(m,f,u,v,y,seed);break;
    default:platter(m,f,u,v,y,seed,dish==='falafel'?8:dish==='kebab'?10:9);
  }
}
