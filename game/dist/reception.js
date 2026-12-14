import {stationCat} from './pet-fittings.js';
import {workArea,furnishArea} from './consultation.js';
import {placeName} from './places.js';

// Mirroring uses the address, never the order in which the block streams.
const identities={
  clinic:{line:'Patient check-in',pictures:[6,7,12,13],colors:['#346454','#416484','#893f32','#307078']},
  dentist:{line:'Dental reception',pictures:[4,5,7,12],colors:['#215369','#415866','#50504e','#487681']},
  vet:{line:'Animal care',pictures:[0,1,6,3],colors:['#316d67','#583e35','#315274','#7e5137']},
  massage:{line:'Reception',pictures:[2,3,14,15],colors:['#443731','#494d36','#573837','#2e4141']},
  travel:{line:'Reservations',pictures:[8,9,10,11],colors:['#204c62','#394661','#0f6667','#894431']},
};
const finishes=[
  ['#e3ded1','#c3b6a8','#be9466','#e7e6d8','#acb6ae'],
  ['#f2ebdc','#c4ae94','#815638','#b77a47','#75948b'],
  ['#e1ddce','#aaa6a2','#604538','#d4a059','#c27548'],
  ['#f0eade','#ba9a7c','#a97750','#b99b6a','#b6b598']
];

function gallery(r,side,start,end,skip){
  const f=r.finish;
  const glass=r.returns.find(e=>e.side===side)?.length||0;
  const from=Math.max(glass+.23,start),length=end-from;
  if(length<.74)return;
  const count=Math.min(3,Math.ceil(length/3.05)),pitch=length/count;
  const h=Math.min(f.reception==='travel'?1.42:1.02,pitch*.76);
  for(let k=0;k<count;k++){
    const tile=f.tiles[(k+skip)%4];
    f.prints.push({a:side*r.half,b:from+pitch*(k+.5),tile,h,side,up:1.822-h/2,offset:.017});
  }
}

function seating(r,side,end){
  const f=r.finish,start=1.02;
  const n=Math.max(1,Math.min(9,Math.floor((end-start)/.77)));
  const spacing=Math.min(1.15,(end-start)/n);
  const linked=f.shift===0||f.reception==='clinic';
  for(let i=0;i<n;i++){
    const b=start+spacing*(i+.5),a=side*(r.half-.465);
    if(f.reception==='travel'&&n>=3&&i===Math.min(n-1,1+f.shift)){
      r.add(a,b,.354,.613,1.064,f.second,0,true,'carryOn',[-side,0]);
    }else if(n>2 && (i+f.shift)%4===2){
      r.add(a,b,.53,.54,.431,f.wood,0,true,'magazines',[-side,0]).cover=f.tiles[i%4];
    }else{
      r.seat(a,b,-side,0,0,i%3===1?f.second:f.accent,.626,.64,.457,'chair');
      r.things.at(-1).linked=linked;
    }
  }
  gallery(r,side,.43,end,0);
}

export function waiting(r,prop){
  const kind=r.place.kind,{line,colors,pictures}=identities[kind];
  const shift=r.seed%4,side=(r.seed&8)?1:-1;
  const [wall,floor,wood,metal,second]=finishes[shift];
  const spa=kind==='massage',travel=kind==='travel',clinic=kind==='clinic';
  const featured=(r.seed>>>6)%colors.length,accent=colors[featured];
  const tileStart=(r.seed>>>10)%2,tiles=[pictures[tileStart],pictures[1-tileStart],pictures[2],pictures[3]];
  const panel=spa?'flute':clinic?'glass':['rib','flute','arch','band'][shift];
  r.wall=wall;
  const timber=spa||(!clinic&&shift%2===1);
  r.floor=timber?(spa?'#977043':'#b69371'):floor;
  r.light={color:spa?0xffdfb5:0xfff2e5,power:spa?44:68,ceiling:spa?'#765343':'#eee9df',recessed:spa,strip:spa?null:'#fff8e8'};
  const area=workArea(r,side);
  const span=area?.span??Math.min(2.82+.16*shift,r.width*.467);
  const desk=side*(r.half-.18-span/2),b=r.depth-1.51;
  const f=r.finish={reception:kind,area,shift,side,desk,span,panel,tiles,prints:[],sheet:20,
    title:placeName(r.place),line,ink:'#fff3d8',wood,metal,second,accent,feature:accent,
    floor:timber?'wood':clinic?'vinyl':'stone',entry:'stone',entryDepth:r.depth>=5?1.08:0,zones:[]};
  prop('serviceDesk',desk,b,span,.795,.978,wood);
  r.staff(desk,b+.821,0,-1);
  prop('deskMonitor',desk-side*(span*.5-.351),b+.065,.483,.243,.432,'#435354',{y:.978,solid:false,face:[0,-1]});
  const tree=area?b-.943:r.depth-.445;
  prop('planter',(area?side:-side)*(r.half-.435),tree,.684,.684,1.54,metal);

  // Keep the inside end of the counter free for the employee to get out.
  const waitingEnd=area?furnishArea(r,area):r.depth-1.31;
  seating(r,-side,waitingEnd);
  const nearEnd=b-(area?1.68:1.25);
  if(spa&&nearEnd>2.16){
    const length=Math.min(nearEnd-.965,2.172);
    r.add(side*(r.half-.251),.965+length/2,.452,length,1.452,wood,0,true,'linenRack',[-side,0]);
  }else if(kind==='vet'&&nearEnd>2.19){
    const length=Math.min(1.883,nearEnd-1);
    const station=r.add(side*(r.half-.402),1+length/2,.771,length,1.182,accent,0,true,'petStation',[-side,0]);
    f.cat=stationCat(station,r.seed);
    if(nearEnd>5.183){
      const l=Math.min(nearEnd-3.616,1.484);
      r.add(side*(r.half-.243),3.423+l/2,.424,l,1.129,wood,0,true,'brochures',[-side,0]);
    }
  }else if(nearEnd>2.52){
    const length=Math.min(1.832,nearEnd-1.06);
    r.add(side*(r.half-.23),1.054+length/2,.424,length,1.129,wood,0,true,'brochures',[-side,0]);
    if(travel&&nearEnd>5.539&&r.width>=5.58){
      const a=side*(r.half-1.04),mid=nearEnd-1.187;
      const desk=r.add(a,mid,1.573,.915,.774,wood,0,true,'travelTable',[0,-1]);
      for(const end of [-1,1]){
        r.seat(a-side*.16,mid+end*.808,0,-end,0,accent,.528,.523,.455,'chair');
        r.seats.at(-1).reading=desk;
      }
    }else if(nearEnd>4.19)r.seat(side*(r.half-.5),nearEnd-.473,-side,0,0,f.second,.63,travel?1.72:.74,.457,'bench');
  }
  gallery(r,side,.38,b-.46,travel?1:2);
}
