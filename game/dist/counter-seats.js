// A short counter can face the door. Long serving lines face the public
// aisle. Leave the end of each run clear for the trip to the kitchen.
export function counterSeats(r,plan,deskB,sideLine,prop){
  const f=r.finish,{setting,variant,fast}=f;
  const side=sideLine?1:-1;
  const last=sideLine?r.depth-1.022:deskB-(r.width-plan.deskWidth<2.33?1.205:.629);
  // The opening behind the last table belongs to the staff.
  const from=1.286+variant*.109;
  function pictures(s,first,back){
    const skip=r.returns.find(t=>t.side===s)?.length||0;
    const head=Math.max(skip+.217,first);
    const height=fast?.714:setting==='diner'?.687:.818;
    const n=Math.min(fast?4:3,Math.floor((back-head+.35)/(height+.616)));
    const shift=(n===1?0:(r.seed>>>4)%n)+(s===side?0:2);
    for(let i=0;i<n;i++){
      const b=head+(back-head)/n*(i+.5);
      f.prints.push({side:s,a:s*r.half,b,h:height,up:fast?1.407:1.299,tile:f.tiles[(shift+i)%4],offset:.033});
    }
  }
  function stools(s,lo,hi){
    const n=Math.floor((hi-lo)/.914);
    if(n<1)return;
    const seat=s*(r.half-.92),pitch=(hi-lo)/n;
    for(let i=0;i<n;i++){
      const b=lo+(i+.5)*pitch;
      const t=r.add(s*(r.half-.318),b,.521,pitch-.006,1.026,f.wood,0,true,'table');
      t.more={rail:true,side:s};
      r.seat(seat,b,s,0,.255,f.seat,.396,.396,.721,'stool');
    }
  }
  function run(s,lo,hi,kind){
    const pairs=kind==='pairs' && r.width>=5.6;
    const booth=(kind==='booth'||kind==='diner') && r.width>=5.17;
    const pitch=pairs?1.674:booth?2.318:plan.pitch;
    const count=Math.floor((hi-lo)/pitch);
    if(!count)return;
    const span=Math.min((hi-lo)/count,pitch+.215);
    const a=s*(r.half-(pairs?1.006:booth?.788:.621));
    const start=lo+(hi-lo-span*count)*.5;
    for(let j=0;j<count;j++){
      const b=start+(j+.5)*span,slot=r.things.length;
      if(booth)r.booth(a,b,f.seat);
      else if(pairs)r.table(a,b,f.wood,f.seat);
      else {
        r.add(a,b,.804,.691,.751,f.wood,0,true,'table');
        for(const k of [-1,1])r.seat(a,b+k*.643,0,-k,0,f.seat,.439,.432,.459);
      }
      const table=r.things[slot];
      table.more={side:s,across:pairs};
      prop('tableSupplies',pairs?a:a+s*(booth?.429:.284),pairs?b+.273:b,.198,.147,.185,f.seat,
        {solid:false,y:table.h,face:pairs?[0,-1]:[-s,0]});
    }
  }
  let cutoff=last;
  const fridge=r.width>5.57 && last>4.53 && (fast || setting==='diner' || variant===1);
  const coldSide=sideLine?1:-side;
  const coldAt=sideLine?last-.643:Math.min(2.03,last-.71);
  if(fridge){
    prop('cooler',coldSide*(r.half-.365),coldAt,.611,1.118,1.956,'#d4d6c9',{face:[-coldSide,0]});
    if(sideLine)cutoff=coldAt-.705;
  }
  // For the long servery, mix a stand-up ledge with two-tops on the
  // public side. Shorter leases use a single choice of seating.
  const ledge=fast && sideLine && cutoff-from>4.78;
  if(ledge){
    const take=variant===2?2.977:2.063;
    stools(side,from,from+take);
    run(side,from+take+.146,cutoff,'chairs');
  }else if(fast && sideLine)stools(side,from,cutoff);
  else run(side,from,cutoff,setting);
  // In a broad room a communal top is split into serviceable places.
  // A guest can sit at any pair without another diner's plate moving.
  if(sideLine && r.width>=6.66 && r.depth>=8.3 && (f.fast || variant!==1)){
    const n=Math.min(4,Math.floor((cutoff-2.88)/1.057));
    const a=setting==='pairs'?-.049:.177,span=1.061;
    for(let j=0;j<n;j++){
      const b=2.903+span*(j+.5);
      const t=r.add(a,b,.772,span-.002,.749,f.wood,0,true,'table');
      t.more={across:true,shared:true};
      for(const s of [-1,1])r.seat(a+s*.642,b,-s,0,0,f.seat,.447,.434,.457);
      prop('tableSupplies',a,b+.344,.214,.153,.189,f.seat,{solid:false,y:t.h,face:[0,-1]});
    }
  }
  pictures(side,.51,Math.max(1,cutoff));
  // An oblique window can run the whole length of a small dining room.
  // A visible stretch behind the host is enough for a single framed sign.
  if(!f.prints.length && !sideLine)pictures(side,.189,deskB+.477);
  if(!sideLine && r.width>5.77 && deskB>4.12){
    const lo=fridge?coldAt+.814:1.511;
    if(fast || setting==='diner' || variant===1)stools(-side,lo,last-.24);
    else if(r.width>6.29)run(-side,lo,last-.08,setting==='booth'?'chairs':'booth');
    pictures(-side,fridge?lo:.73,deskB-.593);
  }
  if(!sideLine && !fridge && !f.prints.some(p=>p.side===-side)){
    pictures(-side,.38,deskB+.284);
  }
  if(!r.seats.length){
    // Turn a window ledge into a one-seat counter when a pair would
    // obstruct the kitchen. Use the wider jamb on a skewed lot.
    const s=sideLine?side:r.skew<0?-1:1;
    if(s<0)stools(s,.084,Math.max(1.006,Math.min(last,2.538)));
    else stools(s,.314,Math.min(sideLine?cutoff:deskB-.484,2.538));
  }
}
