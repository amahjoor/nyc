import {placeName} from './places.js';
import {footwearLine} from './shoe-lines.js';
import {fittingStock} from './shop-stock.js';
import {blocksShopEntry} from './room.js';

// Wall, sign, case, detail, timber and floor. The last two columns are
// the artwork for the store and the spacing of its display bays.
const schemes={
  court:['#eee7d8','#202022','#343335','#ee5019','#d9a56a','#d3a76d',[5,4,1],1.827],
  vault:['#a9a7a4','#17171c','#333339','#b33828','#877469','#8a8988',[4,2,6],1.745],
  skate:['#ece8d8','#a42d23','#26262a','#cd2c29','#bf8a59','#aa8668',[6,7,4],1.704],
  track:['#e6e6dd','#28383f','#b6c3c5','#d74329','#d5b392','#c1c0b9',[1,0,2,3],2.015],
  bench:['#c8b08f','#343a2c','#623f28','#c3914f','#784128','#995d3f',[8,10,9,11],1.53],
  garden:['#f4e8d1','#4b5744','#aabd97','#cc8c62','#ad7552','#d7c7ae',[15,13,14],1.988],
  salon:['#eee4dd','#52252b','#d8b3ac','#b7784b','#703e32','#cbc2b7',[12,14,15],1.642],
  stock:['#e6ddcd','#19374c','#34464b','#c34129','#947252','#b7b5a4',[2,14,8,0],1.353]
};

function checkout(r,prop){
  const {width,depth,finish:f}=r, b=Math.max(2.011,depth-1.716);
  const w=Math.min(width-2.19,f.footwear==='vault'?2.709:2.31);
  const desk=r.add(0,b,w,.769,.924,f.wood);
  desk.counter='shoes';
  const operator=-f.side*Math.min(.475,w*.187);
  prop('register',operator,b+.174,.499,.359,.331,f.feature,{y:desk.h,solid:false,face:[0,1]});
  r.staff(operator,b+.803,0,-1);
  return b;
}

function seat(r,side,b,length){
  const f=r.finish,wide=f.soft?.667:.569;
  const a=side*(r.half-wide/2-.167);
  if(blocksShopEntry(r,{a,b,w:wide,d:length}))return false;
  r.seat(a,b,-side,0,0,f.second,wide,length,.451,'bench');
  const t=r.seats.at(-1).fixture;
  t.tryOn=true;
  const window=r.returns.find(q=>q.side===side);
  if((!window || b-length/2>window.length) && length>1.19 && !r.things.some(q=>q.mirror)){
    t.mirror={a:side*(r.half-.089),b,half:Math.min(.63,length/2-.104),bottom:.704,top:2.377};
  }
  return true;
}

function run(r,prop,side,start,end,samples){
  const f=r.finish,kind=f.footwear,from=side===f.side;
  const glass=r.returns.find(q=>q.side===side)?.length||0;
  const span=end-start;
  if(span<.667)return;
  const n=Math.max(1,Math.round(span/f.pitch)),pitch=span/n;
  for(let i=0;i<n;i++){
    const b=start+(i+.5)*pitch;
    const low=start+i*pitch<glass;
    const d=kind==='stock' && r.width>=5?.48:.414,a=side*(r.half-d/2-.073);
    if(blocksShopEntry(r,{a,b,w:d,d:pitch}))continue;
    // Break up a long sneaker wall with a campaign image. On the other
    // side keep a working bench or fitting station between two bays.
    const story=!low && pitch>1.15 && n>1 && (from?i===Math.floor(n*.55):i===0);
    const h=low?.937:story?2.596:f.soft?2.444:kind==='track'?2.24:kind==='bench'?2.394:2.537;
    const batch=i+(from?0:7);
    prop('shoewall',a,b,d,pitch-.009,h,f.wood,{face:[-side,0],batch,low,story});
    const wall=r.things.at(-1);
    wall.samples=[];
    // Product selection and positions live on the room plan. The shop
    // menu, the browsing actor and the mesh all use the very same ids.
    const levels=low?[.52]:story?[.882]:f.soft?[.493,1.013,1.546]:
      kind==='bench'?[.586,1.094,1.599,2.008]:
      kind==='track'?[.491,.908,1.32,1.732]:
      kind==='stock'?[.965,1.447,1.927]:kind==='vault'?[.521,.928,1.309,1.704,2.1]:[.567,1.028,1.49,1.94];
    const columns=Math.max(1,Math.min(f.soft||story?3:kind==='vault'?4:3,Math.floor((pitch-.12)/(f.soft?.486:.38))));
    wall.levels=levels;
    for(const [level,base] of levels.entries()){
      const clearance=Math.min(h,levels[level+1]||h)-base-.065;
      for(let k=0;k<columns;k++){
        if(story && (kind==='bench'||kind==='track') && k>0)continue;
        const u=((k+.5)/columns-.5)*(pitch-(f.soft?.24:.143));
        const angle=(from?1:-1)*(low?.97:story?1.44:kind==='vault'?1.46:1.174+.16*Math.sin(level+batch));
        const item=samples.next();
        const sample={id:item.design.shoes,sku:item.sku,u,base,angle,clearance,step:(pitch-(f.soft?.24:.143))/columns};
        wall.samples.push(sample);
        if(level===Math.min(1,levels.length-1)){
          prop('sneaker',a-side*.027,b+side*u,.181,.29,Math.min(.223,clearance),
            item.design.shoeColour||f.feature,{face:[-side,0],sku:item.sku,profile:sample.id,
              y:base,solid:false,wall:true});
        }
      }
    }
  }
}

function island(r,prop,side,b,w,number,samples){
  const f=r.finish;
  const a=side*(r.width>6.13?.594:.215);
  const width=Math.min(w,r.width-3.572);
  const h=f.soft?.629:f.footwear==='stock'?.958:.782;
  const t=r.add(a,b,width,f.footwear==='stock'?1.007:.818,h,f.second,0,true,'shoeTable',[0,-1]);
  t.group=number;
  const count=Math.max(2,Math.floor(width/.443));
  for(let k=0;k<count;k++){
    const x=(k+.5-count/2)*(width-.095)/count;
    const item=samples.next();
    const rise=number?.03:k%3===1?.214:k%3===2?.092:.028;
    prop('sneaker',a+x,b-.072+.083*Math.sin(k*3.774),.292,.224,.217,
      item.design.shoeColour||f.feature,{sku:item.sku,profile:item.design.shoes,
        y:h+rise,solid:false,rise,angle:1.138-.223*k});
  }
}

export function shoes(r,prop){
  const {place,depth:d,width:w,seed}=r;
  const kind=footwearLine(place.registeredName??place.name);
  const [wall,feature,second,accent,wood,ground,prints,pitch]=schemes[kind];
  const side=seed%2?1:-1;
  const soft=kind==='garden'||kind==='salon';
  const oak=kind==='bench'||kind==='skate'||kind==='court';
  const stock=fittingStock(place);
  const start=seed%stock.length;
  let cursor=0;
  const samples={next:()=>stock[(start+cursor++)%stock.length]};
  r.wall=wall;r.floor=ground;
  r.light={color:soft||kind==='bench'?0xffe6c6:0xfff7f2,power:kind==='bench'?65:kind==='vault'?70:78,
    height:2.677,recessed:true,ceiling:kind==='vault'||kind==='court'?'#323238':soft?'#f1e6cf':'#dedbd4'};
  r.finish={footwear:kind,feature,second,accent,wood,seed,side,soft,pitch,ads:prints,sheet:25,
    title:placeName(place),floor:oak?'wood':'stone',brick:false,prints:[]};
  const till=checkout(r,prop);
  const wide=w>=5.935;
  const end=wide?d-.639:till-.751;
  const length=Math.max(.871,Math.min(soft?2.104:1.694,till-1.186));
  const begin=w<4.59?.507:.686;
  const b=begin+length/2;
  const hasSeat=seat(r,-side,b,length);
  if(!hasSeat)seat(r,side,b,length);
  const sitting=hasSeat?-side:side;
  const extra=till>8.7 && wide && !['stock','vault'].includes(kind);
  const back=till-2.401;
  run(r,prop,sitting,begin+length+.075,end,samples);
  run(r,prop,-sitting,begin,extra?back-.846:end,samples);
  if(extra){
    seat(r,-sitting,back,1.578);
    run(r,prop,-sitting,back+.847,end,samples);
  }
  if(w>4.82 && till>4.13){
    const at=Math.min(kind==='track'?3.408:soft?3.262:2.868,till-1.642);
    island(r,prop,-sitting,at,soft?1.572:kind==='vault'?2.47:1.998,0,samples);
    if(till>7.431 && wide && !['court','track','garden'].includes(kind))
      island(r,prop,sitting,Math.min(at+3.571,till-1.87),kind==='stock'?2.507:1.613,1,samples);
  }
}
