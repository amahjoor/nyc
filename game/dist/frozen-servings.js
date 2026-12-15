// Takeaway ice cream has a base like a tabletop model, but the hand
// wraps around it. Measurements follow the waist of each paper cup.
// A waffle cone needs two grips during the exchange. Leave the lower
// sleeve clear for the guest while the server supports the wider end.
const cone={height:.154,grip:.113,radius:.043,body:.0135,clearance:.066};
const offer={...cone,grip:.716,body:.0325};
const frozen={
  'plate-togo-cone':cone,
  'plate-togo-soft-serve':{height:.08,grip:.7,radius:.036,body:.032},
  'plate-togo-ice-cream-cup':{height:.056,grip:.716,radius:.048,body:.041},
  'plate-togo-italian-ice':{height:.075,grip:.64,radius:.043,body:.035},
  'plate-togo-sundae':{height:.094,grip:.525,radius:.062,body:.048},
};
export function frozenGrip(key,server=false){
  if(typeof key!=='string'||!key.startsWith('plate-togo-'))return null;
  const grip=frozen[key.split('@')[0]];
  return grip===cone && server?offer:grip;
}
