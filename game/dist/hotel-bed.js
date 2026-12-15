// Pillows run across the width of the mattress. v grows toward its foot.
// The room can be mirrored and the surveyed floor plan can be skewed.
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
const clamp=(n,m)=>Math.max(-m,Math.min(m,n));

export function bedSeat(room){
  const {bed,side,tx,tz,nx,nz,skew=0}=room;
  const at=(u,v)=>{
    const b=bed.b+u,a=bed.a-side*v+skew*b;
    return {x:room.x+tx*a-nx*b,z:room.z+tz*a-nz*b};
  };
  const u=room.b-bed.b,v=side*(bed.a-room.a),width=bed.d*.5;
  const foot=v-bed.w*.5>=Math.abs(u)-width;
  const lane=u<0?-1:1;
  const edge=foot?at(clamp(u,width-.185),.943):at(lane*(width-.103),Math.max(-.191,Math.min(.63,v)));
  const pillow=at(lane*(width*.5-.035),.042);
  const aim=at(0,1),origin=at(0,0);
  const heading=Math.atan2(aim.x-origin.x,aim.z-origin.z);
  const facing=foot?heading:Math.atan2(-nx*lane,-nz*lane);
  const turn=heading-facing;
  return {...edge,y:room.floor,heading:facing,fixture:bed,seatKind:'bed',seatHeight:.638,
    path:{length:0,points:[]},
    bed:{pillow,foot,lane:lane*side,swing:Math.atan2(Math.sin(turn),Math.cos(turn)),clock:0,lean:0}};
}

// Run the very same path backwards to get up, even if interrupted before
// the player is horizontal. The seating controller owns collision and exit.
export function stepBed(p,seat,dt){
  const t=seat.progress,b=seat.bed,turn=smooth(t/.204);
  const sit=seat.weight=smooth((t-.139)/.243);
  const shift=smooth((t-.377)/.484);
  const sweep=smooth((t-.402)/.379);
  b.lean=smooth((t-.502)/.496);
  b.clock+=dt;
  const approach=.54*turn+.46*sit;
  const x=p.x,z=p.z;
  p.x=seat.fromX+(seat.x-seat.fromX)*approach+(b.pillow.x-seat.x)*shift;
  p.z=seat.fromZ+(seat.z-seat.fromZ)*approach+(b.pillow.z-seat.z)*shift;
  p.y=seat.fromY+(seat.y-seat.fromY)*sit;
  p.angle=seat.fromAngle+seat.turn*turn+b.swing*sweep;
  seat.stepSpeed=dt>0 && t<.22?Math.hypot(x-p.x,z-p.z)/dt:0;
}
