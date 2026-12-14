import {brassStand,displayGift,fitGift,keepsakeMesh,citySheet} from './keepsake-models.js';
import {fixtureFrame,roomModel} from './room-model.js';

const local={x:0,z:0,tx:1,tz:0,nx:0,nz:-1};
const wood=0x44291d, metal=0xbd9563, lining=0x173637;

// A room's desk is built in street coordinates. Residential furniture
// lives under a rotated parent and faces the sofa across the table.
function placement(plan){
  if(plan.guestRoom){
    const t=plan.desk;
    return {table:t,face:[plan.side,0],u:-t.d*.258,v:.126,width:.303};
  }
  const t=plan.things.find(t=>t.model==='tableCoffee'||t.model==='tableCoffeeGlassSquare');
  if(!t)return null;
  const side=t.turn===1?-1:1;
  // The books occupy the middle 32 cm.
  return {table:t,face:[side,0],u:t.d/4+.077,v:0,width:Math.min(.303,t.d/2-.208)};
}

function mount(plan,spot,item){
  const {table,face,u,v,width}=spot;
  const m=roomModel(plan.guestRoom?plan:local,0,citySheet);
  const frame=fixtureFrame(m,{...table,face});
  const flat=['frame','journal','card','folio'].includes(item.form);
  const bounds={width,height:.337,depth:.152,lean:flat?.131:0};
  const fit=fitGift(item,bounds);
  const w=Math.min(width+.029,Math.max(.124,fit.w+.034)),d=flat?.167:Math.max(.103,fit.d+.019);
  const y=table.h+(table.y||0);
  frame.rounded(u,v,w,d,.014,y,.013,wood,1);
  frame.rounded(u,v,w+.001,d+.001,.003,y+.011,.013,metal,5);
  frame.rounded(u,v,w-.012,d-.012,.004,y+.014,.012,lining,3);
  if(flat)brassStand(frame,u,v,y+.018,fit.w);
  displayGift(m,frame,item,u,v,y+(flat?.024:.018),bounds);
  const mesh=plan.guestRoom?m.mesh():keepsakeMesh(item,m.buildGeometry());
  mesh.name=item.name;
  mesh.userData.keepsake=item.sku;
  return mesh;
}

// One movable display, one extra draw. The print atlas is also used by
// shops and the inventory mirror and outlives any particular room.
export function keepsakeStand(plan,group,layer=1){
  const spot=placement(plan);
  let mesh;
  return item=>{
    if(!spot || mesh?.userData.keepsake===item?.sku)return;
    if(mesh){
      mesh.removeFromParent();
      mesh.geometry.dispose();mesh.material.dispose();
      mesh=null;
    }
    if(item){
      mesh=mount(plan,spot,item);
      mesh.layers.set(layer);
      group.add(mesh);
    }
  };
}
