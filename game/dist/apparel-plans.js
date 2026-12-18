import {placeName,tenantName} from './places.js';
import {blocksShopEntry} from './room.js';
import {apparelLine} from './apparel-identity.js';
import {fittingStock} from './shop-stock.js';
import {rails,collectionRails,footwear,displayLooks} from './display-stock.js';

const collections={
  workroom:{floor:'wood',ground:'#9a7252',wall:'#e7ddd0',color:'#283342',edge:'#b87844',ink:'#efe7da',
    ceiling:'#4f4034',line:'DENIM   /   ALTERATIONS',form:'studio-form',order:[0,1,3,2,4,5],first:2.96,pitch:1.63,side:-1},
  loft:{floor:'wood',ground:'#ba9e7d',wall:'#ebe7dd',color:'#53635b',edge:'#c8b696',ink:'#fff9ea',
    ceiling:'#dfd8cb',line:'',form:'dress-form',order:[0,1,2,3,4,5],first:3.23,pitch:1.75,side:1},
  track:{floor:'rubber',ground:'#888c90',wall:'#d5d7d7',color:'#282b30',edge:'#ec5427',ink:'#faf8f2',
    ceiling:'#29292c',line:'RUNNING     /     TRAINING',form:'track-form',order:[2,3,1,0,4,5],first:2.94,pitch:1.56,side:-1},
  basics:{floor:'stone',ground:'#c6b9a5',wall:'#f3f0e9',color:'#d7452b',edge:'#b1977d',ink:'#fffaf1',
    ceiling:'#f0ede9',line:'EVERYDAY    /    COTTON',form:'everyday-form',order:[0,4,2,3,1,5],first:3.13,pitch:1.93,side:1},
  trail:{floor:'wood',ground:'#926f51',wall:'#d2cab7',color:'#223f37',edge:'#cca547',ink:'#ffffef',
    ceiling:'#383f38',line:'FIELD EQUIPMENT',form:'field-form',order:[1,2,4,3,0,5],first:3.39,pitch:2.13,side:-1},
  resale:{floor:'wood',ground:'#875e40',wall:'#c59471',color:'#66303c',edge:'#d0a265',ink:'#fff0cb',
    ceiling:'#463530',line:'BUY    /    SELL    /    TRADE',form:'basement-form',order:[2,4,3,1,5,0],first:3.17,pitch:1.87,side:1},
  gallery:{floor:'stone',ground:'#cbc2ae',wall:'#f3ebdd',color:'#efe5d4',edge:'#9e8868',ink:'#2e2a25',
    ceiling:'#e6e1d7',line:'NEW  YORK',form:'showroom-form',order:[5,4,0,3,2,1],first:3.38,pitch:2.25,side:1}
};
const groups=rails.concat(collectionRails);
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
  const house=apparelLine(r.place,seed), style=collections[house],name=tenantName(r.place);
  const basics=house==='basics', trail=house==='trail', vintage=house==='resale', denim=house==='workroom';
  const mercer=r.place.id==='mercer-clothes', gallery=house==='gallery', loft=house==='loft';
  const discount=/t\.?\s*j\.?\s*maxx/i.test(name), navy=/old navy/i.test(name);
  const feature=navy?'#334763':discount?'#893e48':/\bgap\b/i.test(name)?'#1e3150':
    /\bmuji\b/i.test(name)?'#733338':style.color;
  r.wall=style.wall;r.floor=discount?'#b4aca2':style.ground;
  r.finish={house,floor:discount?'stone':style.floor,feature,accent:style.edge,ink:style.ink,title:placeName(r.place),
    line:style.line,zones:['APPAREL','FITTING ROOM'],brick:denim||vintage};
  r.light={color:basics?0xfffffa:house==='track'?0xeef6ff:gallery?0xfff1dd:vintage?0xffdfa8:0xffeed8,power:basics?88:gallery?72:house==='track'?82:62,ceiling:style.ceiling};

  const all=fittingStock(r.place), local=all.filter(item=>item.slot==='top');
  const order=style.order.slice();
  if(!mercer && (seed>>>6&1))[order[2],order[3]]=[order[3],order[2]];
  const cloth=lines(local.length?local:fittingStock('clothes').filter(item=>item.slot==='top'),order);
  const model=mercer?'mercer-form':gallery&&/zara|aritzia|eileen fisher/i.test(name)?'canvas-form':
    house==='track' && (seed&1)?'relay-form':loft&&seed%3===0?'weekend-form':style.form;
  const form=(a,b,type,side=0)=>{
    const top=local.find(item=>item.sku===displayLooks[type]?.[0]);
    const tone=top?.design.topColour||cloth[seed%cloth.length].design.topColour||'#35364b';
    prop('mannequin',a,b,.54,.46,1.78,tone,{model:type,face:side?[-side,0]:[0,-1],
      ...(top?{sku:top.sku}:{})});
  };
  // On an acute lot the entry path runs diagonally across one bay.
  const inset=blocksShopEntry(r,{a:-half+.76,b:1,w:.54,d:.46})?.425:.76;
  form(-half+inset,1,model);
  if(width>=5.86 && (gallery||basics||house==='track')){
    const next=basics?'weekend-form':gallery?'pinstripe-form':model==='relay-form'?'track-form':'relay-form';
    form(-half+1.672,.864,next);
  }
  const cotton=all.filter(item=>item.sku.startsWith('cotton-'));
  let shade=(seed%3)*4;
  const folds=(a,b,side)=>{
    const wall=side!==0,face=wall?[-side,0]:[0,-1];
    const item=r.add(a,b,wall?.48:1.56,wall?1.74:.76,wall?2.55:.84,'#ebe6d9',0,true,
      wall?'cottonWall':'cottonTable',face);
    if(blocksShopEntry(r,item)){r.things.pop();return false;}
    for(let j=0;j<4;j++){
      const u=(j-1.5)*(wall?.411:.365);
      const stock=cotton[(shade+j)%cotton.length];
      prop('foldColumn',a+u*face[1],b-u*face[0],wall?.43:.331,wall?.358:.626,wall?2.27:.513,
        stock.design.topColour,{solid:false,y:wall?.147:.84,face,sku:stock.sku,wall});
    }
    shade+=4;
    return true;
  };
  let index=0;
  const rail=(a,b)=>{
    if(blocksShopEntry(r,{a,b,w:1.27,d:.47})){
      if(b>1.55 || depth<4.16)return;
      b=1.86;
    }
    prop('garmentRail',a,b,1.27,.47,1.50,'#807c72');
    for(let j=-1;j<=1;j++){
      const item=cloth[index++%cloth.length];
      prop('shirt',a+j*.34*r.right,b+j*.055,.62,.08,.72,item.design.topColour,
        {y:.82,solid:false,sku:item.sku});
    }
  };
  const showcase=width>=5.5&&depth>=5.3;
  if(showcase && basics && cotton.length===12)folds(half-.987,1.02,0);
  else if(showcase && denim)prop('alterations',half-.963,1.11,1.54,.776,.894,'#b88955');
  else if(showcase && trail)prop('packDisplay',half-.95,1.16,1.46,.72,1.92,'#536447');
  else if(showcase && vintage)prop('listeningCabinet',half-.866,1.14,1.25,.61,1.22,'#794328');
  else rail(half-.81,width>=4.6?1.28:1.80);
  // Keep a width for browsing clothes from the aisle. The facing wall
  // has a different fixture, with enough room for each end to be passed.
  const mirror=mercer?1:(seed>>>11&1?-1:1);
  for(let b=style.first,i=0;b<depth-2.15;b+=style.pitch,i++){
    const side=mirror*(i%2?1:-1);
    rail(side*(half-(gallery?1.04:.84)),b);
    if(loft || width<5.4)continue;
    const start=r.returns?.find(edge=>edge.side===-side)?.length||0;
    if(b-.94<start || b+.91>depth-1.56)continue; // Leave returns open for side-window sightlines.
    if(basics && cotton.length===12){
      folds(-side*(half-.275),b,-side);
    }else if(trail && i%2===0){
      r.add(-side*(half-.344),b,.597,1.58,1.92,'#455337',0,true,'packDisplay',[side,0]);
    }else if(vintage){
      prop('vintageRail',-side*(half-.408),b,.71,1.52,1.693,'#78402a',{face:[side,0]});
    }else if(gallery){
      if(width>=6.3 && i===0 && depth>=7.1)
        form(-side*(half-.66),b+.31,'dress-form',-side);
    }else if(house==='workroom' && i%2===0){
      const shelf=r.add(-side*(half-.253),b,.492,1.64,2.49,'#674736',0,true,'denimShelves',[side,0]);
      const jean=all.find(item=>item.sku===(i%4?'straight-washed':'straight-rinse'));
      if(jean)shelf.sku=jean.sku;
    }else if(house==='track' && i%2!==1){
      r.add(-side*(half-.209),b,.402,1.43,2.41,'#494c51',0,true,'runningWall',[side,0]);
    }
  }
  if(width>=6 && depth>=6){
    const folded=all.filter(item=>item.slot==='bottom');
    const footwearLine=footwear[house]||(trail?footwear.workroom:basics?footwear.track:footwear.loft);
    const preferred=footwearLine.slice(1).map(sku=>all.find(item=>item.sku===sku));
    const pairs=preferred.every(Boolean)?preferred:all.filter(item=>item.slot==='shoes').slice(0,2);
    if(folded.length || pairs.length){
      const at=basics?3.39:loft || depth<7.7?2.25:gallery?4.58:house==='track'?3.68:4.38;
      // In a six-metre storefront leave a continuous aisle to the till.
      const centre=width<6.64?-.337*style.side:0;
      const top=r.add(centre,at,1.5,.6,.72,'#8d7a63');
      top.more={collectionTable:true};
      const start=mercer || denim || !folded.length?0:(seed>>>10)%folded.length;
      for(let i=0;i<Math.min(folded.length,3);i++){
        const item=folded[(start+i)%folded.length];
        r.add(centre-.55+i*.35,at,.29,.42,.07,item.design.bottomColour||'#3a3d45',.72,false).sku=item.sku;
      }
      pairs.forEach((item,i)=>prop('sneaker',centre+.52,at-.14+i*.28,.30,.14,.18,item.design.shoeColour??'#464246',
        {y:.72,solid:false,sku:item.sku,profile:item.design.shoes}));
    }
  }
  // A full-height fitting curtain needs an opaque side wall. In a
  // shallow corner unit give the window to the lower cash desk.
  const glazed=side=>r.returns?.find(edge=>edge.side===side)?.length||0;
  const till=glazed(-style.side)>depth-1.32 && glazed(style.side)<glazed(-style.side)?-style.side:style.side;
  const desk=till*(half-.89);
  r.add(desk,depth-1.19,1.43,.63,1,'#93806a').more={wrap:true};
  // Put the terminal at the outside end of the wrap, leaving space
  // for folding and a clear view of the person across the counter.
  prop('register',desk+till*.283,depth-1.19,.4,.4,.35,'#3e4645',{y:1,solid:false});
  r.staff(desk-till*.186-(r.skew||0)*.66,depth-.53,0,-1);
  const fitting=-till*(half-.70),b=depth-.67;
  prop('fittingRoom',fitting,b,1.24,1.16,2.24,'#635952',{solid:false});
  r.add(fitting+till*.59,b-.029,.055,1.102,2.24,'#635952');
  r.add(fitting,b+.55,1.24,.055,2.24,'#635952');
}
