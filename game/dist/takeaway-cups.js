import {DoubleSide,Float32BufferAttribute} from './vendor/three.module.min.js';
import {lathe,loft,bake,kitchen,circle,mottle} from './food-kit.js';
import {stamp} from './food-packaging.js';
import {glassWall,strawAxis,paperRadius,paperSleeve,tumblerProfile,glassFloor,packedDrink,lidRise} from './drink-profile.js';
import {sleeveUV} from './cup-art.js';

// Continue the print right up to the two seams without interpolating
// across the entire label on the last face of each half.
function sleeve(k,id,radius,low,high,thickness){
  const n=40;
  const outer=y=>radius(y)+thickness;
  const wall=lathe([[outer(low),low],[outer(high),high]],n);
  const wrap=wall.toNonIndexed(),uv=[];
  for(let j=0;j<wall.index.count;j++){
    const i=wall.index.array[j],back=j>=n*3;
    const u=(back?2:1)-(back&&i%n===0?1:i%n/n)*2;
    uv.push(...sleeveUV(id,u,i>=n?1:0));
  }
  wrap.setAttribute('uv',new Float32BufferAttribute(uv,2));
  k.ware(wrap,{printed:true,gloss:.136,color:0xffffff,cast:false,shade:false});
  if(thickness>.06)for(const y of [low,high]){
    k.ware(lathe([[radius(y)-.01,y],[outer(y),y]],n),{color:0xb78654,gloss:.15});
  }
}

const drinkTone={coffee:0x35211b,tea:0x854823,'green-tea':0x9e9932,chai:0xc78a49,
  'hk-milk-tea':0xb77843,'hot-chocolate':0x4c241a,espresso:0x271512,cappuccino:0xd09765,
  matcha:0x7a9139,latte:0xd9aa73};

// The paper and lid stay with the customer. Keep a dark meniscus
// down inside the cup so the opening still has depth after the last sip.
export function takeawayHot(k,id,pack){
  const {h,r}=pack,body=h-.96;
  const radius=y=>paperRadius(pack,y);
  // The lid shades the paper lining even in direct window light.
  const lining=(c,p)=>{
    if(p.y>.29 && Math.hypot(p.x,p.z)<radius(p.y)-.05)c.multiplyScalar(.033);
  };
  const stock={color:0xfbf2dd,gloss:.24,shade:false,paint:[mottle(.045,1.4),lining]};
  k.ware(lathe([[0,.11],[r*.697,.11],[r*.71,0],[r*.732,0],[r*.732,.23],
    [r,body],[r+.072,body+.052],[r-.15,body+.12],[r*.7,.35],[0,.35]],32),stock);
  sleeve(k,id,radius,body*.283,body*.692,paperSleeve);
  paperLid(k,id,pack);
  if(k.amount>0){
    const y=.35+(body-.93)*k.amount;
    k.add(lathe([[radius(y)-.103,y],[0,y]],28),{color:drinkTone[id],paint:c=>c.multiplyScalar(.12),gloss:.62,whole:true,cast:false});
  }
}

function paperLid(k,id,{h,r,slot}){
  const body=h-.96;
  const light=['tea','green-tea','chai','matcha','hk-milk-tea','cappuccino'].includes(id);
  const lid={color:light?0xede6cf:0x272526,gloss:.56,shade:false,cast:false};
  k.ware(lathe([[r-.05,body-.13],[r+.17,body-.13],[r+.19,body-.041],
    [r+.16,body+.19],[r+.064,body+.26],[r+.058,body+.46],
    [r+.016,body+.523],[r-.031,h-.065],[r-.098,h],[r-.161,h]],40),lid);
  const gap=r*.731,slotWidth=r*.171,slotDepth=r*.057;
  k.ware(stamp([0,0,r-.13,r-.13],[[0,0,gap,gap],[0,slot,slotWidth,slotDepth]]).translate(0,h,0),lid);
  k.ware(lathe([[gap+.026,h],[gap-.055,h-.072],[gap-.116,h-.364],
    [gap-.21,h-.426],[gap-.34,h-.426],[gap-.44,h-.387],[.113,h-.387],[.096,h-.456],[0,h-.456]],40),lid);
  const hole=(a,b,y)=>circle(a,40,b).map(([x,z])=>[x,h+y,z-slot]);
  k.ware(loft([hole(slotWidth,slotDepth,0),hole(slotWidth-.054,slotDepth-.046,-.084),
    hole(slotWidth-.058,slotDepth-.051,-.189)]),{...lid,paint:(c,p)=>c.multiplyScalar(.19+.81*Math.exp((p.y-h)*15))});
}

// A clear snap lid. Cut the hole where the straw actually crosses the
// cover, then lift the lip around the opening. All coordinates are cm.
const clearStock={color:0xe2f4f4,opacity:.209,gloss:.91,cast:false,shade:false};
const bead={...clearStock,opacity:.379};
function coldLid(k,v,style){
  const {r,top:h}=v,cover=h+lidRise,finish=clearStock;
  k.ware(lathe([[r-.117,h-.21],[r+.128,h-.21],[r+.158,h-.145],[r+.126,h+.069],
    [r+.087,h+.201],[r-.074,h+.246],[r-.143,h+.303],[r-.224,h+.518],
    [r-.29,cover],[r-.55,cover]],32),bead);
  const [[x,y],[u,j]]=strawAxis(v,style.lean);
  const at=x+(u-x)*((cover-y)/(j-y)),cut=style.r+.087;
  k.ware(stamp([0,0,r-.53,r-.53],[[at,0,cut,cut]],32).translate(0,cover,0),finish);
  k.ware(lathe([[cut,0],[cut,.062],[cut+.073,.076],[cut+.128,0]],16),{...bead,at:[at,cover,0]});
}

export function takeawayLid(k,id,v,style){
  coldLid(k,v,style);
  const h=v.top;
  // PET stacking ridges just below the lip.
  for(const down of [.86,1.102]){
    const radius=v.width(h-down)+glassWall;
    k.ware(lathe([[radius-.02,-.066],[radius+.058,0],[radius+.015,.063]],32),{...bead,at:[0,h-down,0]});
  }
  sleeve(k,id,y=>v.width(y)+glassWall,1.61,4.11,.047);
}

// The loose lid is built by the same lathe and cutter as the one on
// the finished cup. Its local origin is at the top of the rim.
export function looseLid(id){
  const pack=packedDrink(id);
  if(!pack)return null;
  const k=kitchen('lid-'+id),[r,top]=tumblerProfile.at(-1);
  if(pack.paper)paperLid(k,id,pack);
  else coldLid(k,{r,top,floor:glassFloor},pack);
  const g=bake(k).translate(0,-.01*(pack.paper?pack.h:top+lidRise),0);
  g.userData.finish={roughness:pack.paper?.43:.19,side:DoubleSide,transparent:!pack.paper,forceSinglePass:true};
  return [[g,0xffffff]];
}
