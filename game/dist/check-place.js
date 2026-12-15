import {platePosition} from './dining-place.js';
import {formalSetting} from './place-setting.js';
import {shopAisle} from './room-walk.js';
import {roomPoint} from './room.js';

function tableware(room,table,items){
  const {a,b}=table,marks=[];
  const mark=([a,b],radius)=>marks.push({a,b,radius});
  const setting=room.style==='fine' && room.things.find(t=>t.shape==='placeSetting' && t.a===a && t.b===b);
  if(setting){
    const {settings,light,across}=formalSetting(setting,room);
    mark(light,.077);
    for(const {x,z,p,stem,cloth} of settings){
      mark([x,z],.126);mark(stem,.046);
      for(const t of [-.074,0,.074]){
        for(const side of [-1,1])mark(p(.154*side,t),.013);
        mark([cloth[0]+(across?t:0),cloth[1]+(across?0:t)],.048);
      }
    }
  }
  if(table.bar){
    const taps=room.things.find(t=>t.shape==='draftTaps');
    if(taps)for(const db of [-.19,0,.19])mark([taps.a,taps.b+db],.161);
  }else if(room.finish?.night){
    mark([a+(table.round && !room.finish.dance ? .141 : 0),b],.075);
    for(const s of [-1,1])mark([a-.113*s,b+.174*s],.064);
  }else if(table.plateOffset!=null)mark([a,b],.238);
  else if(!setting)mark([a,b],.089);
  for(const item of items){
    if(item.state!=='table' && item.state!=='eating')continue;
    if(item.drink && item.spot)mark([item.spot.a,item.spot.b],.072);
    else {
      const plate=platePosition(room,table,item.setting);
      mark([plate.a,plate.b],.163);
    }
  }
  return marks;
}

// Test the whole rectangle, not just the centre. In particular, one stool
// only owns a short section of the rail, and a round top has no corners.
export function checkPlace({room,table,items,view},guest){
  const da=guest.a-table.a,db=guest.b-table.b;
  const across=table.bar || Math.abs(da)>Math.abs(db);
  const sign=Math.sign(across?da:db)||1;
  const w=table.bar?.109:.122,d=table.bar?.172:.192;
  const ha=(across?d:w)/2,hb=(across?w:d)/2;
  const aw=table.w/2-ha-.024,bw=table.d/2-hb-.024;
  const skew=room.skew||0;
  const paths=shopAisle(view);
  const aisle=table.bar?[]:paths.nodes.filter(n=>Math.abs(n.a)<room.width*.5-.243 &&
    n.b>.264 && n.b<room.depth-.248 && Math.hypot(n.a-table.a,n.b-table.b)<1.57 &&
    Math.hypot(n.a-guest.a,n.b-guest.b)>.587 && (table.h>.95 || paths.clear(n,n,.212)));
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
    if(aisle.length){
      let near=Infinity;
      for(const edge of aisle){
        const dz=edge.b-b,dx=edge.a-a+skew*dz;
        near=Math.min(near,dx*dx+dz*dz);
      }
      cost+=1.34*Math.max(0,Math.sqrt(near)-.734);
    }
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
