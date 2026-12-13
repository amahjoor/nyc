// Model a printed face in the same batch as a plate. Use the full
// ingredient across the top and let the rim and sides catch room light.
const discs=new Map();
export function platterTop(m,f,u,v,y,r,tile,material=11,tint=0xffffff,sides=16){
  if(!discs.has(sides)){
    const position=[0,0,0],uv=[.5,.5],index=[];
    for(let i=0;i<sides;i++){
      const a=i*Math.PI*2/sides,x=Math.cos(a),z=Math.sin(a);
      position.push(x,z,0);uv.push(.5+.5*x,.5+.5*z);
      index.push(0,1+i,1+(i+1)%sides);
    }
    discs.set(sides,{position,uv,index});
  }
  const {position,uv,index}=discs.get(sides);
  m.indexed({position,uv,print:tile},index,(x,z)=>f.point(u+r*x,v+r*z,y),()=>[tint,material]);
}
