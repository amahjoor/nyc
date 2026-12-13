import {placeName} from './places.js';
import {fittingStock} from './shop-stock.js';
import {rails,collectionRails,footwear} from './display-stock.js';

const collections={
  workroom:{floor:'wood',ground:'#9a7252',wall:'#e7ddd0',color:'#283342',edge:'#b87844',ink:'#efe7da',
    ceiling:'#4f4034',line:'DENIM   /   ALTERATIONS',form:'studio-form',order:[0,1,3,2,4,5],first:2.96,pitch:1.63,side:-1},
  loft:{floor:'wood',ground:'#ba9e7d',wall:'#ebe7dd',color:'#53635b',edge:'#c8b696',ink:'#fff9ea',
    ceiling:'#dfd8cb',line:'',form:'dress-form',order:[0,1,2,3,4,5],first:3.23,pitch:1.75,side:1},
  track:{floor:'rubber',ground:'#888c90',wall:'#d5d7d7',color:'#282b30',edge:'#ec5427',ink:'#faf8f2',
    ceiling:'#29292c',line:'RUNNING     /     TRAINING',form:'track-form',order:[2,3,1,0,4,5],first:2.94,pitch:1.56,side:-1},
  gallery:{floor:'stone',ground:'#cbc2ae',wall:'#f3ebdd',color:'#efe5d4',edge:'#9e8868',ink:'#2e2a25',
    ceiling:'#e6e1d7',line:'NEW  YORK',form:'showroom-form',order:[5,4,0,3,2,1],first:3.38,pitch:2.25,side:1}
};
const groups=rails.concat(collectionRails);
const cuts=['workroom','loft','track','gallery'];

function shopType(r){
  const {name='',kind,id}=r.place;
  if(id==='mercer-clothes')return 'loft';
  if(kind==='sports' || /\b(run|yoga|sport(s|ing)?|athletic|fitness|active|marathon)\b/i.test(name))return 'track';
  if(/\b(denim|jeans|workwear|western|vintage)\b/i.test(name))return 'workroom';
  if(/\b(bridal|couture|atelier|formal|tailored)\b/i.test(name))return 'gallery';
  if(kind==='bags')return 'loft';
  return cuts[r.seed%cuts.length];
}

// Match whole rails by SKU. A store selling its own line still uses its
// own items. Those garments are fitted and rendered individually.
function lines(tops,order){
  const stock=new Map(tops.map(t=>[t.sku,t])), result=[];
  for(const line of order){
    const ids=groups[line].slice(1);
    if(ids.every(sku=>stock.has(sku))){
      result.push(...ids.map(sku=>stock.get(sku)));
      for(const sku of ids)stock.delete(sku);
    }
  }
  return result.concat([...stock.values()]);
}

export function apparel(r,prop){
  const {half,depth,width,seed}=r;
  const house=shopType(r), style=collections[house];
  const mercer=r.place.id==='mercer-clothes', gallery=house==='gallery', loft=house==='loft';
  const discount=/t\.?\s*j\.?\s*maxx/i.test(r.place.name), navy=/old navy/i.test(r.place.name);
  const feature=navy?'#334763':discount?'#893e48':style.color;
  r.wall=style.wall;r.floor=discount?'#b4aca2':style.ground;
  r.finish={house,floor:discount?'stone':style.floor,feature,accent:style.edge,ink:style.ink,title:placeName(r.place),
    line:style.line,zones:['APPAREL','FITTING ROOM'],brick:house==='workroom'};
  r.light={color:house==='track'?0xeef6ff:gallery?0xfff1dd:0xffeed8,power:gallery?72:house==='track'?82:62,ceiling:style.ceiling};

  const all=fittingStock(r.place), local=all.filter(item=>item.slot==='top');
  const order=style.order.slice();
  if(!mercer && (seed>>>6&1))[order[2],order[3]]=[order[3],order[2]];
  const cloth=lines(local.length?local:fittingStock('clothes').filter(item=>item.slot==='top'),order);
  const model=mercer?'mercer-form':style.form;
  const form=(a,b,type,side=0)=>prop('mannequin',a,b,.54,.46,1.78,cloth[seed%cloth.length].design.topColour,
    {model:type,face:side?[-side,0]:[0,-1]});
  form(-half+.76,1,model);
  if(gallery && width>=5.86)form(-half+1.672,.864,'pinstripe-form');
  let index=0;
  const rail=(a,b)=>{
    prop('garmentRail',a,b,1.27,.47,1.50,'#807c72');
    for(let j=-1;j<=1;j++){
      const item=cloth[index++%cloth.length];
      prop('shirt',a+j*.34*r.right,b+j*.055,.62,.08,.72,item.design.topColour,
        {y:.82,solid:false,sku:item.sku});
    }
  };
  rail(half-.81,width>=4.6?1.28:1.80);
  // Keep a width for browsing clothes from the aisle. The facing wall
  // has a different fixture, with enough room for each end to be passed.
  const mirror=mercer?1:(seed>>>11&1?-1:1);
  for(let b=style.first,i=0;b<depth-2.15;b+=style.pitch,i++){
    const side=mirror*(i%2?1:-1);
    rail(side*(half-(gallery?1.04:.84)),b);
    if(loft || width<5.4)continue;
    if(gallery){
      if(width>=6.3 && i===0 && depth>=7.1)
        form(-side*(half-.66),b+.31,'dress-form',-side);
    }else if(house==='workroom' && i%2===0){
      r.add(-side*(half-.253),b,.492,1.64,2.49,'#674736',0,true,'denimShelves',[side,0]);
    }else if(house==='track' && i%2!==1){
      r.add(-side*(half-.209),b,.402,1.43,2.41,'#494c51',0,true,'runningWall',[side,0]);
    }
  }
  if(width>=6 && depth>=6){
    const folded=all.filter(item=>item.slot==='bottom');
    const preferred=footwear[house].slice(1).map(sku=>all.find(item=>item.sku===sku));
    const pairs=preferred.every(Boolean)?preferred:all.filter(item=>item.slot==='shoes').slice(0,2);
    if(folded.length || pairs.length){
      const at=loft || depth<7.7?2.25:gallery?4.58:house==='track'?3.68:4.38;
      // In a six-metre storefront leave a continuous aisle to the till.
      const centre=width<6.64?-.337*style.side:0;
      const top=r.add(centre,at,1.5,.6,.72,'#8d7a63');
      top.more={collectionTable:true};
      const start=mercer || !folded.length?0:(seed>>>10)%folded.length;
      for(let i=0;i<Math.min(folded.length,3);i++){
        const item=folded[(start+i)%folded.length];
        r.add(centre-.55+i*.35,at,.29,.42,.07,item.design.bottomColour||'#3a3d45',.72,false).sku=item.sku;
      }
      pairs.forEach((item,i)=>prop('sneaker',centre+.52,at-.14+i*.28,.30,.14,.18,item.design.shoeColour??'#464246',
        {y:.72,solid:false,sku:item.sku,profile:item.design.shoes}));
    }
  }
  const till=style.side, desk=till*(half-.89);
  r.add(desk,depth-1.19,1.43,.63,1,'#93806a').more={wrap:true};
  prop('register',desk,depth-1.19,.4,.4,.35,'#3e4645',{y:1,solid:false});
  r.staff(desk,depth-.53,0,-1);
  const fitting=-till*(half-.70),b=depth-.67;
  prop('fittingRoom',fitting,b,1.24,1.16,2.24,'#635952',{solid:false});
  r.add(fitting+till*.59,b-.029,.055,1.102,2.24,'#635952');
  r.add(fitting,b+.55,1.24,.055,2.24,'#635952');
}
