// The 2014 volume includes an open apron and canopy. The pier survey
// follows the outside of that volume, leaving a hole underneath the hall.
// Local +Z follows the Wall Street pier out from South Street. +X faces upriver.
export const PIER_11={feature:'479189',x:-431.35,z:2201.9,angle:.683,deck:1.845};
const c=Math.cos(PIER_11.angle),s=Math.sin(PIER_11.angle);
export const pierPoint=(x,z)=>[PIER_11.x+c*x+s*z,PIER_11.z-s*x+c*z];

// Four equal rises to the maintenance walk where the yellow ladders end.
export function pierHallSteps() {
  return [3,2,1].map(n=>{
    const z=42.91-(4-n)*.316;
    const edge=[[1.91,z],[3.39,z],[3.39,z+.332],[1.91,z+.332]];
    return [-1100-n,PIER_11.deck+n*(2.53-PIER_11.deck)/4,[edge.map(pt=>pierPoint(...pt))]];
  });
}
export function pierHallDeck() {
  const edge=[[-3.34,.35],[2.68,.35],[3.44,42.91],[2.71,68.55],[4.05,68.55],[4.05,82.2],
    [-1.34,82.2],[-2.29,70],[-10.96,70],[-10.96,40.52],[-2.45,40.23]];
  return [-1100,PIER_11.deck,[edge.map(pt=>pierPoint(...pt))]];
}

// Shared by the scene and the tile decoder. Leave both lines of travel
// open from the entrance to the covered waiting room and the ferry slips.
export const pierHallParts=[
  {kind:'tickets',x:.78,z:15,w:2.18,d:7.1,h:3.05},
  {kind:'glass',x:.99,z:54.8,w:.19,d:26.42,h:3.9},
  {kind:'board',x:-2.55,z:39.6,w:.26,d:5.32,h:2.24},
  {kind:'rail',x:2.63,z:15.7,w:.1,d:29.9,h:1.08},
  {kind:'rail',x:2.75,z:38.15,w:.1,d:7.5,h:1.08},
  {kind:'rail',x:3.86,z:74.92,w:.1,d:11.8,h:1.08},
];
for (const x of [-7.6,-3.18]) for (const z of [47.25,54.8,62.35]) {
  pierHallParts.push({kind:'bench',x,z,w:.8,d:3.35,h:.89});
}
for(const x of [-10.15,.99])for(let i=0;i<=6;i++) {
  pierHallParts.push({kind:'leg',x,z:41.6+i*4.4,w:.19,d:.19,h:4.3});
}
for(const x of [-2.15,2.04])for(let i=0;i<=6;i++) {
  pierHallParts.push({kind:'post',x,z:1.75+i*6.31,w:.16,d:.16,h:3.74});
}

export function pierHallColliders() {
  return pierHallParts.map(({x,z,w,d,h})=>({
    polygon:[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>pierPoint(x+i*w/2,z+j*d/2)),
    holes:[],height:h,baseElevation:PIER_11.deck+.035,heightEstimated:true,heightSource:'pier-11'
  }));
}
