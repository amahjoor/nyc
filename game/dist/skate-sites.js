// Local metres, +X east and +Z south. Source geometry and tracing notes in README.
export const SKATE_SITES = [
  {
    id: "mccarren",
    name: "McCarren Park Skatepark",
    borough: 3,
    system: "B058-ZN01-SKATEPARK-01",
    origin: [4335.794,446.833],
    angle: 0.1159042,
    outline: [[8.07,3.34],[21.21,0.12],[23.33,0.0],[25.44,0.23],[27.49,0.79],[29.42,1.69],[31.18,2.88],[32.72,4.35],[36.06,7.31],[39.74,9.81],[43.72,11.83],[47.92,13.32],[52.27,14.26],[56.71,14.64],[60.34,14.12],[61.74,20.33],[59.21,20.82],[59.45,22.06],[56.68,22.48],[56.44,21.3],[48.24,22.72],[24.06,22.72],[19.05,21.88],[14.22,20.27],[9.7,17.92],[5.6,14.9],[2.02,11.27],[-0.0,3.03],[5.01,1.86],[5.19,2.24],[5.42,2.59],[5.72,2.89],[6.06,3.13],[6.43,3.31],[6.83,3.43],[7.25,3.47],[7.67,3.44]],
    start: [8,9],
    direction: 1,
  },
  {
    id: "maloof",
    name: "Flushing Meadows Maloof Skate Plaza",
    borough: 4,
    system: "Q099-ZN06-SKATEPARK-01",
    origin: [13350.518,-2207.297],
    angle: 1.48560502,
    outline: [[-0.0,19.76],[0.66,16.03],[1.96,12.47],[3.86,9.19],[6.3,6.29],[9.21,3.85],[12.5,1.95],[16.08,0.66],[19.82,0.0],[23.63,0.0],[27.37,0.66],[30.95,1.95],[34.24,3.85],[37.16,6.29],[39.6,9.19],[41.51,12.47],[42.81,16.03],[43.47,19.76],[43.47,23.55],[42.82,27.29],[41.52,30.85],[39.62,34.13],[37.17,37.03],[34.26,39.47],[30.97,41.36],[27.4,42.66],[23.65,43.32],[19.85,43.32],[16.1,42.66],[12.53,41.36],[9.23,39.47],[6.32,37.03],[3.87,34.13],[1.97,30.85],[0.66,27.29],[0.0,23.55]],
    start: [32,22],
    direction: -1,
  },
];

// Each pair of endpoints follows the long direction of an obstacle in the
// rotated orthophoto. Widths and positions are in metres. Heights are estimates.
const ledge=(a,b,width,height)=>({kind:'ledge',a,b,width,height});
const bank=(a,b,width,height)=>({kind:'bank',a,b,width,height});
const rail=(a,b,low,high=low)=>({kind:'rail',a,b,low,high});
const stairs=(a,b,width,height,count)=>({kind:'stairs',a,b,width,height,count});
SKATE_SITES[0].features=[
  bank([4.2,8.6],[2.2,9],4.6,.83),
  ledge([9.6,5.2],[15.1,3.9],.48,.42),
  ledge([22.9,4.8],[24.9,5.0],.44,.38),
  ledge([24.9,5.0],[26.8,5.8],.44,.38),
  ledge([26.8,5.8],[28.3,7.0],.44,.38),
  ledge([28.3,7.0],[29.5,8.6],.44,.38),
  bank([33.6,9],[36.3,11],2.35,.62),
  ledge([19.7,13.4],[22.7,11.3],.75,.46),
  rail([29.9,10.7],[33.5,13.3],.36),
  {kind:'quarter',a:[44.3,16.8],b:[46.7,17.6],width:5.7,height:1.22},
  ledge([33.5,21.1],[36.7,21.1],.52,.38)
];
// Contrasting paved strips across the former fountain are visible in the
// north-up aerial even where the low obstacles cast almost no shadow.
SKATE_SITES[1].paving=[
  [[.9,22.1],[36.6,12.1],[39.6,17.4],[40,19.7],[33.4,21.5],[34.2,25.2],[3.2,31.1],[1.3,27.5]],
  [[5.4,6.7],[7.2,5.0],[10.7,8.7],[13.4,12.6],[16.2,17.5],[14.3,18.4],[11.5,13.2],[8.8,9.5]],
  [[18.2,28.6],[20.6,28.3],[20.6,34.7],[20,39.7],[19,42.5],[17.5,42.1],[18.4,36.8]]
];
SKATE_SITES[1].features=[
  bank([6.8,7.7],[8.1,6.6],3.3,.64),
  stairs([16.9,4.8],[21.2,10.3],2.9,.96,7),
  rail([16.9,4.8],[21.2,10.3],.42,1.38),
  stairs([22.3,13.4],[26.8,23.9],2.5,1.22,9),
  rail([22.3,13.4],[26.8,23.9],.42,1.64),
  bank([6.1,12.9],[8.5,10.1],2.1,.61),
  ledge([7.8,14.9],[9.8,18.7],.55,.51),
  ledge([9.9,19.0],[11.4,21.6],.55,.51),
  ledge([9.5,22.2],[14.8,20.9],1.0,.52),
  ledge([9.6,22.6],[10.8,26.7],.66,.52),
  stairs([13.6,25.8],[14.7,32.7],1.55,.78,5),
  rail([13.6,25.8],[14.7,32.7],.39,1.17),
  bank([17.6,34.5],[19.7,34.7],5.8,.72),
  ledge([4.0,24.1],[5.4,28.3],.53,.41),
  ledge([31.1,36.8],[33.4,35.3],.56,.4)
];
export function sitePoint(site,[u,v]){
  const c=Math.cos(site.angle),s=Math.sin(site.angle);
  return [site.origin[0]+u*c-v*s,site.origin[1]+u*s+v*c];
}
export function addSkatePlaces(data){
  const kind=data.kinds.push('Skatepark')-1;
  for(const site of SKATE_SITES)data.places.push([site.name,...sitePoint(site,site.start),kind,site.borough]);
}

// Map pins and search results can arrive through different UI paths. Match
// the run-up coordinates so both face into the course from the same spot.
export function skateArrival(place){
  for(const site of SKATE_SITES){
    const [x,z]=sitePoint(site,site.start);
    if(Math.hypot(place.x-x,place.z-z)<.25)
      return {x,z,angle:site.direction*Math.PI/2-site.angle,exact:true};
  }
  return null;
}
