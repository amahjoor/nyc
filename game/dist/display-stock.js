// Each display packs the fitted items that share a rail or a tabletop.
// Stores with other stock keep the individual fixtures from the room plan.
export const rails=[
  ['cotton-rail','tee-chalk','shirt-indigo','knit-sage'],
  ['flight-rail','hoodie-clay','mercer-flight','gallery-box-tee'],
  ['jersey-rail','auditorium-tee','river-survey-tee','offset-long-tee'],
  ['polo-rail','tucked-ringer','service-polo','relay-polo'],
  ['knit-rail','breakwater-crew','nightshift-knit','bias-halter'],
];
export const collectionRails=[
  ['tailoring-rail','bound-camisole','chalkline-jacket','long-vent-jacket']
];
const displaysByStock=rails.concat(collectionRails);
export const boots=['leather-boots','foldover-boots','welt-ankle-boots'];
export const footwear={
  loft:boots,
  workroom:['workroom-shoes','high-oxblood','foldover-boots'],
  gallery:['gallery-shoes','piped-flats','welt-ankle-boots'],
  track:['track-shoes','runner-graphite','low-chalk']
};

// The exporter dresses the window figure from these same product IDs.
// A shopper at the plinth can try the actual featured piece.
export const displayLooks={
  'studio-form':['shirt-indigo','repair-cutoffs','foldover-boots'],
  'showroom-form':['bias-halter','bias-full-skirt','piped-flats'],
  'pinstripe-form':['chalkline-jacket','knife-stripe-trousers','welt-ankle-boots'],
  'track-form':['hoodie-clay','switchback-cargos'],
  'everyday-form':['knit-sage','broadcloth-trousers','low-chalk'],
  'field-form':['mercer-flight','switchback-cargos','foldover-boots'],
  'weekend-form':['tucked-ringer','wrap-mini','low-chalk'],
  'canvas-form':['breakwater-crew','balloon-trousers','piped-flats'],
  'basement-form':['auditorium-tee','basement-tier-skirt','welt-ankle-boots'],
  'relay-form':['relay-polo','repair-cutoffs','high-oxblood'],
};

// Rest measurements of the posed exports, in metres.
export const forms={
  'mercer-form':[.683,1.783,.393],
  'dress-form':[.640,1.767,.383],
  'studio-form':[.626,1.781,.393],
  'showroom-form':[.708,1.776,.591],
  'pinstripe-form':[.688,1.778,.415],
  'track-form':[.695,1.779,.425],
  'everyday-form':[.630,1.780,.405],
  'field-form':[.680,1.773,.435],
  'weekend-form':[.595,1.781,.371],
  'canvas-form':[.627,1.778,.408],
  'basement-form':[.714,1.783,.422],
  'relay-form':[.641,1.776,.393]
};

// The detailed models are already laid out in metres. Keep the positions
// used by browsing customers in the same order on either side of a street.
export function clothingDisplays(room) {
  const displays=[];
  for(const stand of room.things) {
    if(stand.shape!=='garmentRail' || stand.face[1]!==-1 || stand.w!==1.27)continue;
    const fixtures=room.things.filter(t=>t.shape==='shirt' && Math.abs(t.a-stand.a)<.38 && Math.abs(t.b-stand.b)<.09);
    if(fixtures.length!==3)continue;
    const selection=displaysByStock.find(items=>fixtures.every((t,i)=>t.more?.sku===items[i+1]));
    if(!selection)continue;
    displays.push({id:selection[0],a:stand.a,b:stand.b,face:stand.face,y:fixtures[1].y,fixtures});
  }
  const shoes=room.things.filter(t=>t.shape==='sneaker');
  const pair=Object.values(footwear).find(line=>shoes.every((t,i)=>t.more?.sku===line[i+1]));
  if(shoes.length===2 && pair &&
    shoes[0].a===shoes[1].a && Math.abs(shoes[1].b-shoes[0].b-.28)<.01){
    const [first,last]=shoes;
    displays.push({id:pair[0],a:first.a,b:(first.b+last.b)/2,y:first.y,face:first.face,fixtures:shoes});
  }
  return displays;
}

export function fittingGlass(room){
  if(!room.finish?.house || room.width<5.45 || room.depth<5.14)return null;
  const side=Math.sign(room.things.find(t=>t.shape==='fittingRoom')?.a||-1);
  const a=side*Math.min((room.width-4.05)*.5-.29,.94);
  const b=room.depth-.171;
  const curved=room.finish.house==='gallery';
  function outline(edge=0){
    const radius=(curved?.582:.475)+edge, left=a-radius,right=a+radius,bottom=.117-edge;
    if(!curved)return [[left,bottom],[right,bottom],[right,2.086+edge],[left,2.086+edge]];
    const points=[[left,bottom],[right,bottom]];
    for(let i=0;i<=18;i++){
      const angle=Math.PI*i/18;
      points.push([a+radius*Math.cos(angle),1.537+radius*Math.sin(angle)]);
    }
    return points;
  }
  return {a,b,outline};
}

// Poster rails and pilasters stop at the glass of a corner shop. Both
// the millwork and the photography consume the same set of clear bays.
export function fashionBays(room){
  const {finish,width,depth}=room, style=finish.house;
  const sides=[];
  if(!style || style==='loft' || style==='basics'||style==='trail')return sides;
  const art=style==='gallery'?[5,7,15,12]:style==='track'?[6,13,15,5]:style==='resale'?[11,8,14,12]:[4,13,5,6];
  let j=(finish.seed>>>14)%art.length;
  for(const side of [-1,1]){
    const start=Math.max(.16,room.returns?.find(r=>r.side===side)?.length||0);
    const length=depth-start-.15,n=Math.floor(length/(style==='gallery'?2.01:2.46));
    for(let i=0;i<n;i++){
      const pitch=length/n,b=start+pitch*(i+.5);
      const near=room.things.filter(t=>t.a*side+t.w/2>width*.5-.73 &&
        Math.abs(b-t.b)<t.d/2+.79 && t.y+t.h>1.04);
      if(near.some(t=>t.y+t.h>1.94))continue;
      const high=near.length>0;
      const up=high?1.758:style==='gallery'?.924:1.26;
      const h=high?.88:style==='gallery'?1.54:1.256;
      sides.push({side,a:side*width/2,b,tile:art[j++%art.length],h,up,offset:.065});
    }
  }
  return sides;
}
