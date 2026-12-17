import {geographicToWorld} from './city-ground.js';
import {hallPlan,streetDoor} from './oculus-plan.js';

// Station locations, service order and approximate running times from
// Port Authority Trans-Hudson's December 2026 schedule. Track curves,
// entrances and clock-face headways are authored for the game.
export const PATH_FARE=3.25;
const stations=[
  ['WTC','World Trade Center',-74.01193,40.71271,1.24],
  ['EXP','Exchange Place',-74.03238,40.71676,1.41],
  ['GRV','Grove Street',-74.04245,40.71966,1.17],
  ['JSQ','Journal Square',-74.06289,40.73301,.98],
  ['HAR','Harrison',-74.15587,40.73942,1.46],
  ['NWK','Newark',-74.16375,40.73454,2.27],
  ['NEW','Newport',-74.03383,40.72699,1.62],
  ['HOB','Hoboken',-74.02922,40.73586,1.55],
  ['CHR','Christopher Street',-74.00707,40.73295,1.58,[-481,-1050]],
  ['09S','9th Street',-73.9991,40.73424,2.66,[197,-1211]],
  ['14S','14th Street',-73.99684,40.73735,2.64,[389,-1562]],
  ['23S','23rd Street',-73.99278,40.7429,2.64,[739,-2135]],
  ['33S','33rd Street',-73.98827,40.74912,2.64,[1110,-2872]]
];

// Waypoints in the same metre grid as the MTA tracks. Give a moving car
// several car lengths to turn out of a station and into the river tubes.
const bends={
  'HAR-JSQ':[-11900,-1680,-9390,-1230,-8040,-1320,-6380,-1275,-5440,-1190],
  'JSQ-GRV':[-4925,-835,-4210,-52,-3850,315],
  'GRV-NEW':[-3210,437,-3060,374,-2890,131,-2770,-285],
  'NEW-EXP':[-2668,-158,-2687,318,-2679,641],
  'NEW-CHR':[-2630,-598,-2511,-674,-1970,-762,-905,-1013],
  'NEW-HOB':[-2601,-829,-2420,-1146],
  'HOB-CHR':[-2150,-1338,-1220,-1102,-765,-1050],
  'EXP-WTC':[-2050,821,-1190,1037,-971,1149],
  'CHR-09S':[-271,-1052,16,-1041,111,-1072,163,-1120]
};
const services=[
  ['RED','D93A30','NWK HAR JSQ GRV EXP WTC',[2,11,4,3,4]],
  ['GRE','67AC28','HOB NEW EXP WTC',[4,3,4]],
  ['BLU','4288ED','HOB CHR 09S 14S 23S 33S',[9,2,2,2,2]],
  ['YEL','FB9900','JSQ GRV NEW CHR 09S 14S 23S 33S',[4,4,8,2,2,2,2]],
  ['ATW','FB9900','JSQ GRV NEW HOB CHR 09S 14S 23S 33S',[4,4,4,12,2,2,2,2]]
];
function departures(code,dir){
  const runs=[];
  for(const [days,weekend] of [[31,false],[96,true]]){
    for(let h=0;h<24;h++){
      const night=h<6 || h>=23;
      if(night && code!=='ATW' && code!=='RED' || !night && code==='ATW')continue;
      const peak=!weekend && (h>=7&&h<10 || h>=16&&h<19);
      const interval=night?30:weekend?20:peak?(code==='RED'?5:6):10;
      const offset=dir*2+(code==='GRE'||code==='BLU'?3:0);
      for(let m=offset%interval;m<60;m+=interval)runs.push([(h*60+m)*60,days,0]);
    }
  }
  return runs.sort((a,b)=>a[0]-b[0]);
}

export function withPath(network){
  if(!network?.platforms?.['138'] || network.platforms['PATH-WTC'])return network;
  const platforms={...network.platforms},list=[...network.stations];
  const routes={...network.routes},patterns=[...network.patterns],tracks=[...network.tracks];
  const oculus=streetDoor(hallPlan(()=>0),-1);
  for(const [key,name,lon,lat,angle,stair] of stations){
    const id='PATH-'+key,{x,z}=geographicToWorld(lon,lat);
    const pin=key==='WTC'?[oculus.x-2,oculus.z-.8]:null;
    const transferOnly=!stair&&!pin;
    list.push({id,name:pin?'World Trade Center · Oculus':name+' · PATH',x,z,routes:'PATH',fare:PATH_FARE,
      stops:[id],entrances:stair?[[...stair,0,id]]:[],mapPin:pin,transferOnly});
    platforms[id]={complex:id,name,structure:'Subway',angle,x,z,
      north:'Manhattan',south:'New Jersey',path:true,transferOnly};
  }
  for(const [code,color,keys,minutes] of services){
    const route='PATH-'+code;
    routes[route]={name:'PATH',color};
    const chain=keys.split(' '),segments=[];
    for(let i=0;i<chain.length-1;i++){
      const a=chain[i],b=chain[i+1],from=platforms['PATH-'+a],to=platforms['PATH-'+b];
      const points=[from.x,from.z,...(bends[a+'-'+b]||[]),to.x,to.z];
      const reverse=[];
      for(let j=points.length-2;j>=0;j-=2)reverse.push(points[j],points[j+1]);
      segments.push([tracks.length,tracks.length+1]);
      tracks.push(points,reverse);
    }
    for(const direction of [0,1]){
      const order=seq=>direction?[...seq].reverse():seq;
      const stops=order(chain).map(s=>'PATH-'+s);
      const headsign=platforms[stops.at(-1)].name+(code==='ATW'?' via Hoboken':'');
      let departure=0;
      const times=[0,0];
      for(const span of order(minutes)){
        departure+=span*60;
        times.push(departure-18,departure);
      }
      patterns.push({route,direction,headsign,stops,runs:departures(code,direction),profiles:[times],
        tracks:order(segments).map(pair=>pair[direction])});
    }
  }
  routes.PATH={name:'PATH',color:'0072AC'};
  return {...network,platforms,stations:list,routes,patterns,tracks};
}
