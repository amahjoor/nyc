import { shared } from './gfx-common.js';

// One instanced window box. The leaf and petal coordinates run from
// root to tip across the raised rib, regardless of the stem direction.
const {sin,cos,PI}=Math;
const greens=[0x688342,0x739141,0x34582d,0x869c44,0x467437,0x4c7134];
const leaf=5,petal=9,stem=10;
const blade=[0,.26,.56,.83,1],grass=[0,.23,.47,.71,.87,1],fold=[0,.46,.83,1];

export function plantCafeBox(m){
  let seed=73771;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function foliage(x,y,z,angle,length,rise,width,arch,bands=blade){
    const twist=rand()-.5,sweep=(rand()-.5)*.78;
    const slender=bands===grass;
    const rows=bands.map(t=>{
      const a=angle+t*sweep,w=width*(.015+(slender?1-t*t:sin(t*PI)**.76));
      const r=t*length,up=y+rise*t+arch*sin(PI*t);
      const p=x+r*cos(a),q=z+r*sin(a);
      const edge=k=>[p-k*w*sin(a),up+w*(t*twist*k-.33),q+k*w*cos(a)];
      return slender?[edge(-1),edge(1)]:[edge(-1),[p,up,q],edge(1)];
    });
    m.loft(rows,greens[Math.floor(rand()*greens.length)],leaf,false,false,bands);
  }
  function flower(x,z,h,r,tilt,angle,tint){
    const c=cos(angle),s=sin(angle),up=cos(tilt),lean=sin(tilt);
    const root=[x-.054*c,.54,z-.054*s];
    m.rod(root,[x,h,z],.0026,0x526c2b,stem,.0019,4);
    for(const t of [.46,.73]){
      foliage(x-.054*c*(1-t),.54+(h-.54)*t,z-.054*s*(1-t),
        angle+(t>.5?1.38:-1.38),.069,.038,.022,.019,fold);
    }
    // Fold overlapping petals around an inclined flower head. Curve
    // the tips back down so the edge reads from either side of a chair.
    const rotate=rand()*PI;
    for(let j=0;j<5;j++){
      const a=rotate+2*PI*j/5,k=cos(a),l=sin(a);
      const size=r*(.86+.23*rand()),cup=rand()*.22+.11;
      const rows=fold.map(t=>[-1,0,1].map(v=>{
        const reach=t*size*(1-.14*v*v*t);
        const across=v*size*(.055+.43*sin(t*2.56));
        const height=size*(t*cup+.12*v*v*t-.12*t*t*t+.05*v);
        const u=k*reach-l*across,b=l*reach+k*across;
        const d=u*up+height*lean;
        return [x+d*c-b*s,h+height*up-u*lean,z+d*s+b*c];
      }));
      m.loft(rows,tint,petal,false,false,fold);
    }
    m.turn([[.009,0],[.006,.006],[.0003,.008]],0xffbc49,stem,6,[x,h,z],[lean*c,up,lean*s]);
  }

  // Alternate low, broad leaves with tufts of arching fountain grass.
  for(let i=0;i<9;i++){
    const x=(i-4)*.149,z=(i%2?1:-1)*(.044+rand()*.048);
    for(let j=0;j<7;j++){
      const a=2.4*j+i,r=.09+.081*rand();
      foliage(x,.538,z,a,r,.064+.19*rand(),.033+.021*rand(),.046+.054*rand());
    }
    for(let j=0;j<5;j++){
      const a=2.4*j+i+.7;
      foliage(x,.54,-z,a,.066+.125*rand(),.111+.26*rand(),.008+.011*rand(),.086+.105*rand(),grass);
    }
    if(i%2===0){
      for(let j=0;j<2;j++){
        const angle=i*2.4+j*PI;
        flower(x+.052*cos(angle),z+.071*sin(angle),.792+.137*rand(),.043+.015*rand(),
          .28+.82*rand(),angle,i===2||i===8?0xffebdd:0xffffff);
      }
    }
  }
}

// Follow the street trees' wind direction and clock. Both passes bend
// from the soil line so a blossom casts its shadow where it is drawn.
export function patioBreeze(shader){
  shader.uniforms.uPlanterClock=shared.uNycTime;
  shader.vertexShader=`
    attribute float finish;
    uniform float uPlanterClock;
    `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      if(finish==5. || finish>8.5){
        vec2 wind=vec2(.88,.47);
        vec2 localWind=vec2(dot(instanceMatrix[0].xz,wind),dot(instanceMatrix[2].xz,wind));
        float h=max(0.,position.y-.544);
        float phase=dot(instanceMatrix[3].xz,vec2(.085,.048));
        float wave=sin(phase-1.28*uPlanterClock+.52*position.y);
        float sprig=sin(2.*phase+position.x*7.6+position.z*4.);
        float ripple=sin(uPlanterClock*3.6+sprig*2.+phase*2.);
        transformed.xz+=localWind*(.075*wave+.024*ripple)*h*h;
        transformed.y+=.061*sprig*h;
      }`);
}
