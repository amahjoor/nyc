// Choose the mesh by how tall the person appears. A person seen from the
// chase camera can be several metres closer or farther than the player.
// Leave pose, attention, collision and contact distances in world units.
export function figureDetail(){
  let clip=null,scale=0;
  const last=new WeakMap();
  function look(camera,projection,pixels){
    clip=camera?.isPerspectiveCamera && pixels>0 ? projection.elements : null;
    // Retain silhouettes on a phone and cap the cost of high-DPI displays.
    if(clip)scale=.5*Math.min(1440,Math.max(660,pixels))*camera.projectionMatrix.elements[5];
  }
  function select(person,x,y,z,height,distance){
    if(!clip)return distance<=22?0:distance<=60?1:2;
    const depth=x*clip[3]+(y+height*.5)*clip[7]+z*clip[11]+clip[15];
    // A nearby walker just behind the lens can still cast a street shadow.
    // Keep the middle mesh until their shadow stops being resolved.
    const size=depth>0?scale*height/depth:scale*height/Math.max(distance,16);
    const previous=person && last.get(person);
    const level=size>=(previous===0?109:129)?0:size>=(previous===2?39:33)?1:2;
    if(person && previous!==level)last.set(person,level);
    return level;
  }
  return {look,select};
}
