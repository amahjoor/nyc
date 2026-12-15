// Cabin coordinates are measured from the centre of the vehicle.
// Positive Z is towards the driver. The two curb doors are on -X.
export const BUS_FRONT_DOOR=4,BUS_REAR_DOOR=-1.8,BUS_DOOR_RADIUS=.64,BUS_FLOOR=.36;
export const BUS_AXLES=[-3.76,2.63];
export const BUS_POSTS=[-4.795,-2.675,-.595,.785,2.17];
export const BUS_SEATS=[];
for(const side of [-1,1]){
  for(const z of [-5.15,-4.44,-3.72,-3.02,-2.33,-1.65,-.94,-.25,.44,1.13,1.82,2.51,3.2]){
    if(side<0 && [BUS_REAR_DOOR,BUS_FRONT_DOOR].some(door=>Math.abs(z-door)<BUS_DOOR_RADIUS+.39))continue;
    if(BUS_AXLES.some(centre=>Math.abs(z-centre)<.5))continue;
    BUS_SEATS.push({x:side*.93,z,heading:-side*Math.PI/2,seatKind:'chair',seatHeight:.456});
  }
}
