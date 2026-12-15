import {playbillSheet} from './service-art.js';
import {placeName} from './places.js';
import {displayUnit,salesDesk} from './retail-plan.js';

const velvet=[
  ['#6b1c29','#be904e','#371c25','#38242a','#542a19'],
  ['#254154','#c7aa7a','#232b37','#36313a','#514135'],
  ['#823323','#d3994e','#3b2930','#44272a','#5e3621']
];
const stages=[
  ['#6e252d','#daa250','#593426','#946341','#653920'],
  ['#1e4945','#c69766','#263e39','#af8058','#744530'],
  ['#524066','#dbad6a','#3f2c43','#855c4b','#533129']
];

// A single-screen neighbourhood house. The box office runs beside the
// entrance. The paying customer and the clerk have their own ways out.
export function venue(r){
  const {seed,place,width,half,depth}=r,live=place.kind==='theatre';
  const i=(seed>>>4)%3,side=seed&1?1:-1;
  const [feature,accent,wall,floor,wood]=(live?stages:velvet)[i];
  const recital=live && depth>=9.04 && width>=5.21;
  const featureDepth=recital?.84:live && depth>6.7?1.885:live && depth>=5.15?1.205:.386;
  const upstage=depth-featureDepth-.05;
  const start=1.578;
  const length=Math.min([2.096,2.484,2.798][(seed>>>9)%3],upstage-start-.253);
  r.floor=floor;r.wall=wall;
  const title=placeName(place);
  const f=r.finish={title,feature,accent,wood,metal:accent,second:wall,ink:'#ffebc9',
    line:'',zones:[],floor:live?'wood':'carpet',venue:live?'theatre':'cinema',
    side,recital,sheet:playbillSheet,show:(seed>>>6)%4,frames:[]};
  r.light={power:live?47:39,color:live?0xffdcaa:0xffe6c3,track:true,height:2.881,ceiling:'#28272c'};
  const office=salesDesk(r,side*(half-1.243),start+length*.5,[-side,0],length,.723,wood);
  Object.assign(office.more,{trim:accent,top:'#b89b76',tickets:true});
  displayUnit(r,live?'stage':'screenWall',0,upstage+featureDepth*.5,[0,-1],width-.19,featureDepth,
    live?.31:2.931,feature);
  if(!live)f.screen={b:depth-.256,h:Math.min(2.276,(width-.981)*.484)};
  // A stand for house programmes in a theatre, a lit popcorn warmer
  // across from the ticket counter at a picture house.
  const run=Math.min(1.718,length-.09);
  displayUnit(r,live?'programmes':'popcorn',-side*(half-.448),start+run*.5,[side,0],run,.723,
    live?1.245:1.829,wood);

  // A floor-level pit leaves the stage and both side exits clear.
  // The player's left hand is always upstage, even on mirrored lots.
  if(recital){
    const dir=r.right,b=upstage-.94;
    displayUnit(r,'grandPiano',dir*.355,b,[-dir,0],1.382,1.82,1.272,'#161316');
    r.seat(-dir*.983,b,dir,0,0,'#38272a',.416,.608,.458,'chair');
    r.things.at(-1).shape='pianoBench';
    r.seats.at(-1).recital=true;
  }

  // Keep a passable middle aisle and space between each seat and the
  // back in front of it. The last metre or two stay clear of the stage.
  const first=start+length+.947,end=upstage-(recital?2.755:live?1.112:1.699);
  const gap=i===2?1.551:1.356;
  const rows=Math.min(3,1+Math.floor((end-first)/gap));
  const pitch=i===0?.745:i===1?.893:.827;
  const count=Math.min(3,Math.floor((half-1.168)/pitch));
  const offset=Math.min(1.051,half-count*pitch-.255);
  for(let row=0;row<rows;row++){
    const b=first+row*gap+Math.min(.37,(end-first-(rows-1)*gap)*.5);
    for(const s of [-1,1]){
      for(let j=0;j<count;j++){
        const a=s*(offset+(j+.5)*pitch);
        r.seat(a,b,0,1,0,feature,pitch-.026,.733,.464,'lounge');
        const t=r.things.at(-1);
        t.more={row,number:j+1,aisle:j===0};
      }
    }
  }
  // Nothing tall is fastened to the street glass around a corner.
  for(const s of [1,-1]){
    const glass=r.returns.find(edge=>edge.side===s)?.length||0;
    const front=s===side?start+length:live?.201:start+run;
    const begin=Math.max(front+.024,glass+.053),space=upstage-begin;
    const n=Math.min(4,Math.floor(space/1.226));
    for(let k=0;k<n;k++){
      const b=begin+space*(k+.5)/n;
      f.frames.push({side:s,b,tile:(k+f.show+(s===side?2:0))%4+(live?4:0)});
    }
  }
}
