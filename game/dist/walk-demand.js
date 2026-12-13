// Scale simultaneous sidewalk and plaza attendance only when the local
// simulation cannot meet demand. A long block should receive its share
// near the player even when most of it lies outside the active radius.
export function allocateWalkers(stretches,capacity,range){
  let demand=0,reserve=0;
  for(const section of stretches){
    demand+=section.want;
    reserve+=section.reserve;
  }
  // Leave room for the afternoon plaza peak as in the attendance model.
  const peak=reserve>0?Math.sqrt(demand*(demand+reserve)):demand;
  if(peak<=capacity || !demand)return demand;
  const budget=capacity*demand/peak;
  let available=budget,weight=0;
  for(const section of stretches){
    const distance=section.d/(.41*range);
    // A packed plaza contains several adjacent walking lines plus
    // stationary visitors. Preserve movement on walks connecting them.
    const priority=section.run.plaza?.28:1;
    section.weight=section.want*priority*(.06+.94/(1+distance**4));
    weight+=section.weight;
  }
  // Redistribute shares left by stretches that reached their measured
  // totals. Never inflate a quiet block beyond its unscaled estimate.
  while(weight>0){
    const scale=available/weight;
    let capped=false;
    for(const section of stretches){
      if(section.weight && section.weight*scale>section.want){
        available-=section.want;
        weight-=section.weight;
        section.weight=0;
        capped=true;
      }
    }
    if(!capped){
      for(const section of stretches)if(section.weight)section.want=section.weight*scale;
      break;
    }
  }
  return budget;
}
