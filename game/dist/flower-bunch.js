import {flower,stem} from './cut-flowers.js';
import {leaf,planter} from './house-plants.js';

const sage=0x769348,shadow=0x395938,white=0xeee9dc;
const pots=[0xb15d42,0x996349,0x79422d,0xbe8461,0x6f7d59,0xb49065];

function tulip(m,x,z,y,r,az,color){
  const ring=(scale,up,spread)=>Array.from({length:10},(_,i)=>{
    const a=i*Math.PI/5+az;
    return [x+Math.cos(a)*r*scale,z+Math.sin(a)*r*scale,y+r*(up+(i%2)*spread)];
  });
  m.skin([ring(.22,-.45,0),ring(.681,.17,0),ring(.636,.866,.037),ring(.483,1.281,.133)],color,0,false);
}

// Six overlapping petals cup in toward the central stamens. Use the
// denser shape for a bouquet held up to the player's eye.
function tulipCup(m,x,z,y,r,az,color){
  m.lathe(x,z,[[y-r*.45,r*.102],[y+r*.554,r*.452]],color,0,8);
  for(let k=0;k<6;k++){
    const outer=k%2===0;
    const arc=(u,t)=>{
      const radius=(outer?.72:.531)*(.284+.732*Math.sin(t*2.341));
      const phi=az+k*Math.PI/3+u*.806;
      return [x+r*radius*Math.cos(phi),z+r*radius*Math.sin(phi),
        y+r*(t*(outer?1.713:1.782)-.411-t*t*(.187*u*u+.05*Math.sin(k)))];
    };
    for(let j=0;j<4;j++)for(let i=-2;i<2;i++){
      const t=j/4,u=i/2;
      m.quad(arc(u,t),arc(u+.5,t),arc(u+.5,t+.25),arc(u,t+.25),color);
    }
  }
}

// Folded paper opens higher at the back. The tie and cut ends belong to
// the same bunch whether a customer is holding it or it is in a bucket.
export function wrapper(m,x,z,y,r,h,paint){
  const ring=(scale,up,spread=0)=>Array.from({length:12},(_,i)=>{
    const a=i*Math.PI/6;
    return [x+r*scale*Math.cos(a),z+r*scale*Math.sin(a),y+h*(up+spread*(Math.sin(a)*.54+i%3*.27))];
  });
  m.skin([ring(.22,0),ring(.275,.296),ring(.977,.827,.19)],paint,3,false);
  m.skin([ring(.24,.25),ring(.92,.882,.18)],white,0,false);
  m.lathe(x,z,[[y+h*.271,r*.292],[y+h*.316,r*.322]],0x88532f,3,10,false);
}

// Spread stems outward from a narrow waist so that the bunch fits a real
// bucket. Rotate and vary heights even in ranks of a single cultivar.
export function bunch(m,x,z,y,h,r,tile,n,angle,detail=8,mixed=false,wrapped=false){
  const size=r*(n>=10?.364:n>=7?.456:.498);
  for(let i=0;i<n;i++){
    const az=angle+i*2.39996+.19*Math.sin(i*11+angle),radial=.883*Math.sqrt((i+.21)/n);
    const dx=r*Math.sin(az)*radial,dz=r*Math.cos(az)*radial;
    const a=x+dx,b=z+dz,up=y+h-.62*r*radial**2+.025*Math.sin(i*1.713+angle);
    const kind=mixed&&i%3===0?1:tile;
    const span=size*(.942+.18*Math.sin(i*1.231+angle));
    stem(m,[x+dx*.081,z+dz*.081,y],[a,b,up],.0042,i%3?sage:shadow);
    if(kind<0)(detail===24?tulipCup:tulip)(m,a,b,up,span*.782,az,i%3?0xf59878:0xe4cd43);
    else flower(m,a,b,up,span,kind,Math.PI/2-az,.082+.874*radial,detail);
    const u=wrapped?.753:.294+.27*(i%2);
    const pitch=wrapped?.703:.81+.155*Math.sin(i*4.93);
    const t=.081+.919*u;
    leaf(m,x+dx*t,z+dz*t,y+(up-y)*u,Math.PI*.5-az+.292,
      r*pitch,h*(wrapped?.169:.229),h*.146,r*.23,i%5,wrapped?6:3);
  }
}

export function cutBucket(m,x,z,up,selection,tile,color,dense=false){
  const r=.092,n=selection%3+5;
  m.lathe(x,z,[[up,.077],[up+.312,r],[up+.321,.101],[up+.337,.1],[up+.339,.086]],
    color,11,8,false);
  m.lathe(x,z,[[up+.281,.081],[up+.285,.082]],0x293329,5,7);
  m.lathe(x,z,[[up+.083,.082],[up+.087,.082]],0xa6a099,5,8,false);
  const cut=(dense?.663:.582)+.047*Math.sin(selection*1.956);
  bunch(m,x,z,up+.273,cut-.273,.119,tile,n,selection*2.437,dense&&selection%3===0?12:8);
}

export function houseplant(m,x,z,up,r,seed,tall=false){
  const color=pots[seed%pots.length],h=r*1.119;
  planter(m,x,z,up,h,r,color,seed%2?6:2,tall?10:8);
  const n=tall?11:8,cactus=seed%3===0;
  const size=r*(tall?3.29:cactus?1.23:1.961);
  for(let i=0;i<n;i++){
    const az=i*2.3999+seed*.149,spread=i/n;
    const height=size*(1.0-spread*.885);
    const reach=r*(.23+spread*(cactus?.802:1.33));
    leaf(m,x,z,up+h*.862,az,reach,height,r*(cactus?.096:.6)*spread,r*(cactus?.258:.369),i%6,tall?3:2);
  }
}

export function trail(m,a,b,y,seed,side=1){
  const r=.133;
  planter(m,a,b,y,r*1.161,r,pots[seed%pots.length]);
  for(let i=0;i<5;i++){
    let prev=[a,b,y+.139];
    const az=i*1.873+seed*.248,reach=.197-.05*Math.cos(az),length=.282+.243*Math.sin(az*.734);
    for(let j=0;j<6;j++){
      const u=j/5;
      const x=a-side*(.136+reach*u*.364+.051*Math.cos(az+4*u));
      const z=b+Math.sin(az)*reach+.041*Math.sin(az+3*u),h=y+.184-u*length;
      const end=[x,z,h];
      stem(m,prev,end,.0035);
      leaf(m,x,z,h,az+j*1.41,.061,-.071,.036,.047,(i+j)%6,2);
      prev=end;
    }
  }
}
