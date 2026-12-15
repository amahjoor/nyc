// The simulation advances at 120 Hz. Most of the fleet stays on the
// same block for many steps. A buffered neighbour list lets each driver
// re-evaluate the current poses without scanning the entire fleet.
// Queueing drivers usually need only 14–20 metres. Preserve the longer
// lookahead for moving traffic and include the same padding at each range.
const PAD=3.6,NEAR=7,QUEUE=20,STREET=32,FAR=52;
export class TrafficNeighbours {
  constructor(){
    this.slots=[];
    this.revision=0;
  }
  prepare(cars){
    const slots=this.slots;
    if(this.cars!==cars || slots.length!==cars.length)return this.refresh(cars);
    for(let i=0;i<cars.length;i++){
      const a=slots[i],b=cars[i];
      if(a.car!==b || Math.abs(a.x-b.x)>PAD || Math.abs(a.z-b.z)>PAD)return this.refresh(cars);
    }
    return this;
  }
  refresh(cars){
    this.cars=cars;
    this.slots.length=cars.length;
    this.revision++;
    for(let i=0;i<cars.length;i++){
      const slot=this.slots[i]??={near:[],queue:[],street:[],far:[],revision:-1};
      slot.car=cars[i];slot.x=cars[i].x;slot.z=cars[i].z;
    }
    return this;
  }
  // Call after moving a car, even if its proposed position is rejected.
  moved(i,car){
    const a=this.slots[i];
    if(Math.abs(a.x-car.x)>PAD || Math.abs(a.z-car.z)>PAD)this.refresh(this.cars);
  }
  around(i,reach){
    if(reach>FAR)return this.cars;
    const a=this.slots[i];
    if(a.revision!==this.revision){
      a.revision=this.revision;
      const {near,queue,street,far}=a;
      near.length=queue.length=street.length=far.length=0;
      // Either car can travel PAD since the last rebuild. Preserve fleet
      // order for ties and for the first overlapping contact patch.
      for(let j=0;j<this.slots.length;j++){
        if(j===i)continue;
        const b=this.slots[j],dx=Math.abs(b.x-a.x);
        if(dx>FAR+2*PAD)continue;
        const dz=Math.abs(b.z-a.z);
        if(dz>FAR+2*PAD)continue;
        far.push(b.car);
        const gap=Math.max(dx,dz);
        if(gap<=STREET+2*PAD)street.push(b.car);
        if(gap<=QUEUE+2*PAD)queue.push(b.car);
        if(gap<=NEAR+2*PAD)near.push(b.car);
      }
    }
    return reach<=NEAR?a.near:reach<=QUEUE?a.queue:reach<=STREET?a.street:a.far;
  }
}
