// Seats and their support frames use the same local coordinates as the
// journey. Positive Z is along the track. The aisle runs down TRAIN_X.
export const TRAIN_X=-5.05, CAR_CENTRES=[-8,12,32], BENCHES=[9,24,35];
export const CAR_FLOOR=.015;
export const CAR_BAYS=[-8.3,-3,3,8.3].map(offset=>Math.abs(offset)>5?
  {offset,width:2.96,count:4,pitch:.625}:{offset,width:4.4,count:7,pitch:.578});

function row(x,z,side,count,pitch,aboard){
  const heading=-side*Math.PI/2;
  const seats=Array.from({length:count},(_,index)=>({
    x,z:z+(index-(count-1)/2)*pitch,heading,seatKind:'bench',
    seatHeight:.45+(aboard?CAR_FLOOR:0),footHeight:aboard?CAR_FLOOR:0,
    seatWidth:pitch,seatDepth:.49,aboard
  }));
  return {x,z,heading,side,seats,pitch,width:count*pitch};
}
export const PLATFORM_ROWS=BENCHES.map(z=>row(2.19,z,1,4,.7,false));
export const CAR_ROWS=CAR_CENTRES.flatMap(z=>[-1,1].flatMap(side=>CAR_BAYS.map(bay=>
  row(TRAIN_X+side*1.09,z+bay.offset,side,bay.count,bay.pitch,true))));
