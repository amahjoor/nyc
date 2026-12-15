// Choose the mesh by how tall the person appears. A person seen from the
// chase camera can be several metres closer or farther than the player.
// Leave pose, attention, collision and contact distances in world units.
export function figureDetail(){
  let clip=null,scale=0,eyeX,eyeY,eyeZ;
  const last=new WeakMap();
  function look(camera,projection,pixels){
    clip=camera?.isPerspectiveCamera && pixels>0 ? projection.elements : null;
    // Retain silhouettes on a phone and cap the cost of high-DPI displays.
    if(clip){
      scale=.5*Math.min(1440,Math.max(660,pixels))*camera.projectionMatrix.elements[5];
      const eye=camera.matrixWorld.elements;
      eyeX=eye[12];eyeY=eye[13];eyeZ=eye[14];
    }
  }
  function select(person,x,y,z,height,distance){
    if(!clip)return distance<=22?0:distance<=60?1:2;
    const depth=x*clip[3]+(y+height*.5)*clip[7]+z*clip[11]+clip[15];
    // The lens can be over a shoulder, past the centre of a seated
    // person. Their hands still fill the frame. Use the camera here,
    // since the player whose distance we get may be across the room.
    // More distant people behind the lens only need to cast a shadow.
    const close=depth<=0 && depth>-height*.7 &&
      (x-eyeX)**2+(y+height*.5-eyeY)**2+(z-eyeZ)**2<(height*.7)**2;
    const size=depth>0?scale*height/depth:close?Infinity:scale*height/Math.max(distance,16);
    const previous=person && last.get(person);
    const level=size>=(previous===0?109:129)?0:size>=(previous===2?39:33)?1:2;
    if(person && previous!==level)last.set(person,level);
    return level;
  }
  return {look,select};
}
