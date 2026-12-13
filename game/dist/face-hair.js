import {MathUtils} from './vendor/three.module.min.js';

// Use the same anatomical mask for a detailed player's beard and the
// street portrait baked in a worker. Lip margins follow the fitted face.
export function beardCoverage({position},marks,style){
  const [cx,chinY]=marks.chin;
  const height=marks.eye_l[1]-chinY, width=Math.abs(marks.eye_l[0]-marks.eye_r[0]);
  const lip=marks.lips?(marks.lips[1]-chinY)/height:.4;
  const alpha=new Float32Array(position.length/3);
  const ramp=(a,b,x)=>MathUtils.smoothstep(x,a,b);
  // A feathered mask follows the actual face surface. Interpolate coverage
  // across triangles so jaw and lip edges remain smooth on a narrow chin.
  for(let j=0;j<position.length;j+=3){
    const u=Math.abs(position[j]-cx)/width,v=(position[j+1]-chinY)/height;
    if(v<-.14 || v>.83 || u>1.4)continue;
    const band=(low,high)=>ramp(low-.045,low+.02,v)*(1-ramp(high-.02,high+.055,v));
    const wings=ramp(.17,.51,u);
    const moustache=(1-ramp(.39,.55,u))*band(lip+.079-.101*wings,lip+.159-.075*wings);
    const chin=(1-ramp(.225,.42,u))*band(-.045,lip-.135);
    const crest=lip-.138+.118*ramp(.30,.59,u)+.341*ramp(.53,1.33,u);
    const cheeks=(1-ramp(1.05,1.31,u))*band(-.1,crest);
    const lips=ramp(lip-.149,lip-.091,v)*(1-ramp(lip+.038,lip+.094,v))*(1-ramp(.28,.46,u));
    const coverage=style==='moustache'?moustache:style==='goatee'?Math.max(chin,moustache):
      style==='chinstrap'?cheeks*band(-.07,.12+.34*u):Math.max(moustache,cheeks);
    const nearChin=style==='goatee'||style==='moustache';
    const back=nearChin ? marks.chin[2]-.23*height : marks.jaw[2]-.05*width;
    const underside=ramp(-.095,.036,v);
    alpha[j/3]=coverage*(1-lips)*ramp(back,back+.017,position[j+2])*underside;
  }
  return alpha;
}
