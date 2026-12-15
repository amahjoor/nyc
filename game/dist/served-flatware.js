import {PLAIN_UV} from './food-surface.js';
import {dinnerFork,ceramicSpoon,lacquerSticks,soupSpoon} from './flatware.js';

// Reuse the hand model on the table. Bake into the end of a plate's
// existing draw so a pickup only changes the number of visible vertices.
const shapes=new Map();
function toolShape(place){
  const key=place.utensil==='spoon' && ceramicSpoon(place.food)?'porcelain':place.utensil;
  if(shapes.has(key))return shapes.get(key);
  const [mesh]=key==='sticks'?lacquerSticks():key==='fork'?dinnerFork():soupSpoon(key==='porcelain');
  mesh.computeBoundingBox();
  const {position:p,color:c,normal:n}=mesh.attributes;
  const {min}=mesh.boundingBox;
  const points=[];
  for(const i of mesh.index.array){
    const light=.74+.33*Math.max(0,n.getZ(i))+.147*Math.abs(n.getX(i));
    points.push([p.getX(i),p.getY(i),p.getZ(i)-min.z,c.getX(i)*light,c.getY(i)*light,c.getZ(i)*light]);
  }
  const shape={points};
  shapes.set(key,shape);
  return shape;
}

export function placeFlatware(table,setting,y,positions,colors,uv,service){
  if(!setting?.flatware || !Number.isFinite(setting.floor))return;
  const shape=toolShape(setting);
  const {gx,gz,dx,dz}=setting.flatware;
  const end=positions.length/3;
  const sticks=setting.utensil==='sticks',spoon=setting.utensil==='spoon';
  const surface=(table.y||0)+table.h+.001;
  for(const side of sticks?[-.007,.007]:[0]){
    for(const [u,v,h,r,g,b] of shape.points){
      positions.push(gx-dz*(u+side)+dx*v,y+surface+h,gz+dx*(u+side)+dz*v);
      colors.push(r,g,b,1);uv.push(PLAIN_UV[0],PLAIN_UV[1]);
    }
  }
  if(service.tiles){
    const tiles=new Uint8Array(positions.length/3).fill(6);
    tiles.set(service.tiles);service.tiles=tiles;
  }
  const heldAt=setting.floor+surface+(sticks?.004:spoon?.011:.007);
  const length=sticks?.148:spoon?.116:.119;
  return {end,grip:{x:gx,y:heldAt,z:gz},tip:{x:gx+dx*length,y:heldAt,z:gz+dz*length}};
}
