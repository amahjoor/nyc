// A person touching a door can be different from the person driving the
// car. Keep remote hands visual only. They cannot drive, damage or move it.
export function remoteDoors(){
  const active=new Map();
  return {
    reach(car,person,[,side,open]){
      if(!car || car.destroyed || Math.abs((car.y||0)-person.y)>2 ||
        Math.hypot(car.x-person.x,car.z-person.z)>3.6)return;
      let pair=active.get(car);
      if(!pair){
        pair={left:0,right:0,toLeft:0,toRight:0};
        car.peerDoors=pair;
        active.set(car,pair);
      }
      if(side===1)pair.toLeft=Math.max(pair.toLeft,open);
      else pair.toRight=Math.max(pair.toRight,open);
    },
    // A missing report, a player who has finished boarding or a disconnect
    // must always allow the panel to close and the batched body to return.
    step(dt){
      if(!active.size)return;
      const f=1-Math.exp(-Math.max(0,dt)*22);
      for(const [car,pair] of active){
        pair.left+=(pair.toLeft-pair.left)*f;
        pair.right+=(pair.toRight-pair.right)*f;
        if(!pair.toLeft && !pair.toRight && Math.max(pair.left,pair.right)<.002){
          delete car.peerDoors;
          active.delete(car);
        }
        pair.toLeft=pair.toRight=0;
      }
    },
    clear(){
      for(const car of active.keys())delete car.peerDoors;
      active.clear();
    }
  };
}
