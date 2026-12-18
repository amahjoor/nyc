import {coreFront,CORE_STORES} from './core-stores.js';
import {planCore} from './core-layout.js';
import {buildCore} from './core-room.js';
import {shopWorkshop} from './shop-prep.js';
import {SUBWAY_LAYER} from './subway-light.js';

const location=CORE_STORES.find(place=>place.core.design==='oculus');

// Keep this shop on the concourse layer, out of the street's facade map,
// shadow cutaways and outdoor pedestrian pool. Both entrances to the
// station share the streamed room and the same unpaid/paid inventory.
export function concourseShop(scene,populate,workshop=shopWorkshop()){
  const front=coreFront(location),plan=planCore(front);
  let view;
  function update(hall,closed){
    if(!view){
      if(!workshop.ready(plan))return null;
      const group=buildCore(plan,0,workshop.take(plan));
      group.traverse(o=>o.layers.set(SUBWAY_LAYER));
      scene.add(group);
      view={front,plan,group,stationShop:true,door:group.userData.door,floor:hall.y,actors:[],occupied:new Set()};
      populate?.(view);
      for(const a of view.actors)a.subway=true;
      workshop.dispose();
    }
    view.group.position.y=view.floor=hall.y;
    if(view.closed!==closed)view.group.userData.closed(closed);
    view.closed=closed;
    return view;
  }
  return {place:location,update,dispose(){workshop.dispose();view?.group.userData.dispose();}};
}
