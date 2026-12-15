import {serviceReach,tableware} from './tableware.js';
import {roomPoint} from './room.js';

// Test the whole rectangle, not just the centre. In particular, one stool
// only owns a short section of the rail, and a round top has no corners.
export function checkPlace({room,table,items,view},guest,paths){
  const da=guest.a-table.a,db=guest.b-table.b;
  const across=table.bar || Math.abs(da)>Math.abs(db);
  const sign=Math.sign(across?da:db)||1;
  const w=table.bar?.109:.122,d=table.bar?.172:.192;
  const ha=(across?d:w)/2,hb=(across?w:d)/2;
  const aw=table.w/2-ha-.024,bw=table.d/2-hb-.024;
  const skew=room.skew||0;
  const extra=serviceReach(view,table,guest,paths);
  const marks=tableware(room,table,items);
  const na=Math.max(2,Math.ceil(aw/.024)),nb=Math.max(2,Math.ceil(bw/.024));
  let best=Infinity,spot;
  for(let ia=-na;ia<=na;ia++)for(let ib=-nb;ib<=nb;ib++){
    const u=ia*aw/na,v=ib*bw/nb;
    if(table.round && Math.hypot(Math.abs(u)+ha,Math.abs(v)+hb)>Math.min(table.w,table.d)/2-.014)continue;
    const a=table.a+u,b=table.b+v;
    const reach=Math.hypot(u-da+skew*(v-db),v-db);
    let cost=Math.abs(reach-.496)+.17*Math.abs(across?v-db:u-da);
    // Reserve the far end of a shelf for the cup even if it has been cleared.
    if(table.shelf && v*table.drinkSide>0)cost+=.31;
    cost+=3.87*extra(a,b);
    for(const mark of marks){
      const x=Math.abs(a-mark.a+skew*(b-mark.b))-ha,z=Math.abs(b-mark.b)-hb;
      const clearance=Math.hypot(Math.max(0,x),Math.max(0,z))+Math.min(0,Math.max(x,z))-mark.radius;
      cost+=Math.max(0,.023-clearance)*1.4+Math.max(0,.004-clearance)*24;
    }
    if(cost<best){best=cost;spot={a,b};}
  }
  const {a,b}=spot,[x,z]=roomPoint(room,a,b);
  const [tx,tz]=roomPoint(room,a+(across?sign:0),b+(across?0:sign));
  return {a,b,x,z,y:(table.y||0)+table.h+(room.style==='fine'?.004:.002),
    w,d,heading:Math.atan2(tx-x,tz-z),receipt:true};
}
