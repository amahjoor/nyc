// npm packages aren't needed. Run `node scripts/barber-grain.mjs` with
// ImageMagick on PATH to bake the three neutral, dyeable scalp maps.
import {mkdirSync, mkdtempSync, writeFileSync, unlinkSync, rmdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {barberCuts} from '../dist/barber-cuts.js';
import {mulberry} from '../dist/human-looks.js';
const folder=fileURLToPath(new URL('../dist/human/tex/barber/',import.meta.url));
mkdirSync(folder,{recursive:true});
const {PI,sin,cos,floor,min,max}=Math,tau=2*PI;
const ease=x=>{x=min(1,max(0,x));return x*x*(3-2*x)};
const mix=(a,b,t)=>a+t*(b-a);
const size=512;
for(const style of new Set(barberCuts.map(c=>c.groom))){
  const random=mulberry(519),out=Buffer.alloc(size*size*4);
  const coil=style==='curl',brush=style==='swept';
  const dots=Float32Array.from({length:512*512},()=>random()-.5);
  function noise(x,y){
    const i=floor(x),j=floor(y),a=ease(x-i),b=ease(y-j);
    const cell=(i,j)=>dots[(i&511)+((j&511)<<9)];
    return mix(mix(cell(i,j),cell(i+1,j),a),mix(cell(i,j+1),cell(i+1,j+1),a),b);
  }
  for(let j=0;j<size;j++){
    const t=j/size;
    for(let i=0;i<size;i++){
      const u=i/size,a=(u-.5)*tau,side=ease((Math.abs(a)-.382)/.722);
      let q=u+sin(19*t+12*a)*.0015*t+.001*noise(u*58,t*4);
      if(brush)q+=.063*sin(PI*t*.51)*sin(a+1.25);
      const stripes=noise(q*512,t*6),clump=noise(q*128,t*3),grain=noise(q*470,t*40);
      const curl=coil?noise(u*128,t*48)+noise(u*286,t*98)*.6:0;
      const comb=brush?.5+.5*cos((stripes+q*3150)*2.91):0;
      const crown=1-ease((.1-t)/.1);
      const roll=cos(43*t+3*sin(2*a)+3.7*noise(5*u,4*t))*.5;
      const depth=coil?1.26*curl+.4*noise(q*49,t*23)+.5*grain:
        (brush?.69:1.15)*stripes+clump*.69+grain*.77+roll*(brush?.11:.31)+comb*.27;
      const light=124+(random()-.5)*(coil?49:31)+depth*(coil?104:92)-26*crown+5*sin(a*3+t*3);
      const taper=brush?.195:coil?.299:.394;
      const hairline=.004+.012*stripes+.006*clump+.005*sin(a*26);
      const fade=ease((1-t-hairline)/((brush?.097:.084)+taper*side));
      // The last few millimetres alternate skin and cut fibres.
      const fuzz=.19*(grain+stripes)+.235*(random()-.5);
      const cover=min(1,max(0,fade+min(1-fade,.02+fade)*fuzz));
      const o=4*(i+j*size);
      out[o]=out[o+1]=out[o+2]=min(234,max(22,light));
      out[o+3]=Math.round(cover*63)*4+(cover>.982?3:0);
    }
  }
  const scratch=mkdtempSync(tmpdir()+'/barber-'),raw=scratch+'/hair.rgba';
  writeFileSync(raw,out);
  try{
    execFileSync('magick',['-size',size+'x'+size,'-depth','8',raw,'-quality','82',folder+style+'.webp'],{timeout:15000});
  }finally{
    unlinkSync(raw);rmdirSync(scratch);
  }
}
