import {DOOR,WALL,TURN,GALLERY} from './oculus-plan.js';

const stone=0xe2e1d7,bronze=0x926330,edge=0x393430;
const brands=['Mercer','LOWER EAST','Oriel','POINT / LINE','Bramble','GOOD FORM','OAK AND ASH','Marlow','RAY','Bloom','First Light','STILL',
  'TWO RIVERS','The Lark','W A V E','Transit Books','Ninth House','FIELD NOTES','Crown','Canal Supply','Petal','Daybreak','VESTA','Atlas'];
const finishes=[0x432720,0x132238,0x9e4f38,0x203434,0x493c34,0x442929];
const covers=[0xd0a87c,0xc48365,0x462824,0x634846,0x36615b,0xeee6d2,0x374059,0xac3430];

// Full-depth display cases sit behind the glass. A shelf is visible from
// both ends of a gallery, with hangers, bags and books at different depths.
export function buildArcades(m,lights,glass,sheet){
  const labels=brands.map((name,i)=>sheet.label(336,62,(ctx,w,h)=>{
    ctx.fillStyle='#15191b';ctx.fillRect(0,0,w,h);
    ctx.fillStyle=i%3===0?'#f5dca9':'#faf9ee';
    ctx.font=['italic 47px serif','bold 40px sans-serif','44px serif'][i%3];
    ctx.textAlign='center';ctx.fillText(name,w/2,46,w-14);
  }));
  for(const s of [-1,1])for(const upper of [0,1]){
    const n=upper?8:12,len=upper?TURN*2+7.7:DOOR*2;
    const width=len/n,base=upper?GALLERY:0,z=WALL*s;
    for(let i=0;i<n;i++){
      // Two bays on the north side belong to the playable Core store.
      if(s<0 && (upper?i===5||i===6:i===7||i===8))continue;
      const x=(i-(n-1)*.5)*width,seed=(i*7+upper*5+(s>0?23:0))%41;
      const finish=finishes[seed%finishes.length],wood=seed%3?0x916c48:0x664534;
      const display=(a,b,u,w,h,d,c)=>m.box(x+a,base+b,z+s*u,w,h,d,c);
      display(0,2.4,2.57,width,4.86,.21,finish);
      display(0,.01,1.14,width,.095,2.7,wood);
      display(0,4.22,1.18,width,.42,2.81,edge);
      display(0,3.739,.07,width,.777,.29,0x15191b);
      labels[seed%labels.length](x,base+3.742,z-s*.08,3.91,.693,s>0?Math.PI:0);
      display(0,.139,0,width,.21,.11,bronze);
      for(let j=-2;j<=2;j++)display(j*width/4,1.73,-.016,.062,3.26,.075,edge);
      glass.box(x,base+1.755,z,width-.11,3.155,.02,0x8fbccf);
      const type=seed%4;
      for(const k of [-1,1]){
        const cx=k*width*.251;
        display(cx,.32,1.71,3.66,.639,.76,wood);
        display(cx,.657,1.679,3.71,.078,.85,stone);
        lights.box(x+cx,base+3.294,z+s*.51,3.61,.083,.086,0xfff0ce);
        if(type===0){
          display(cx,2.41,1.51,3.41,.047,.042,bronze);
          for(let j=-4;j<=4;j++){
            const len=.85+.21*Math.sin(seed+j),u=cx+j*.317;
            display(u,2.32,1.51,.025,.221,.04,bronze);
            display(u,2.19-len*.5,1.51,.228,len,.48,covers[(seed+13+j)%8]);
          }
        }else{
          for(let row=0;row<3;row++){
            const h=.783+row*.662;
            display(cx,h,1.814,3.52,.047,.726,wood);
            lights.box(x+cx,base+h+.055,z+s*1.625,3.47,.043,.036,0xffdfa8);
            if(type===1){
              for(let j=0;j<13;j++)display(cx-1.51+j*.246,h+.186,1.68,.19,.269+.203*Math.cos(j*6+row+seed)**2,.26,covers[(j+seed+row)%8]);
            }else{
              for(let j=-1;j<=1;j++){
                const u=cx+j*1.109,c=covers[(j+row+8+seed)%8];
                if(type===2){
                  display(u,h+.197,1.702,.502,.337,.258,c);
                  display(u,h+.24,1.56,.11,.066,.03,bronze);
                  for(const side of [-1,1])display(u+side*.131,h+.435,1.69,.026,.16,.023,c);
                  display(u,h+.51,1.69,.271,.03,.023,c);
                }else{
                  display(u,h+.11,1.671,.571,.168,.28,c);
                  display(u,h+.216,1.67,.604,.062,.311,stone);
                }
              }
            }
          }
        }
        display(0,1.78,1.28,.183,3.44,2.76,edge);
      }
      for(const u of [-1,1]){
        display(width*.49*u,2.156,.98,.187,4.44,3.3,stone);
        display(.12*u,1.31,-.073,.034,.768,.036,bronze);
      }
    }
  }
}
