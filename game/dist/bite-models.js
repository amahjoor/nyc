// Positive Y is along the utensil, X crosses the tines (or joins the
// tips of the two sticks) and Z faces up. Build each kind once, in cm,
// around the actual contact point. No per-frame ingredient meshes.
import {kitchen,bake,blob,brick,bit,tube,sheet,mottle,toward,smooth} from './food-kit.js';
import {rice,crust,wafer} from './food-relief.js';

const tastes=new Map();
function menu(id,list){
  for(const name of list.split(' '))tastes.set(name,'bite-'+id);
}
menu('rice','fried-rice chicken-rice lamb-rice lunch-special jollof bibimbap biryani pernil');
menu('seared','steak steak-frites ribeye bacon-slab bulgogi meatloaf bbq-ribs brisket gyro suya beef-broccoli pastrami');
menu('fish','nigiri salmon-poke ahi-poke grilled-salmon lobster-roll lox');
menu('crispy','tso stir-fry orange-chicken korean-fried-chicken wings chicken-potatoes roast-chicken jerk satay fried-chicken katsu-curry fish-chips schnitzel tempura');
menu('dumpling','dumplings gyoza pierogi dim-sum');
menu('greens','greek-salad wedge-salad papaya-salad house-salad caesar kale-salad collards spinach coleslaw gomen');
menu('egg','eggs omelette bec egg-cheese bagel-bec');
menu('mac','mac-cheese');
menu('layer','cheesecake crepe flan creme-brulee pancakes pie banana-pudding');
menu('dark','tiramisu babka chocolate');
menu('fruit','fruit cut-fruit mango-cup mango-sticky-rice fruit-cup acai');
menu('toast','pizza pizza-margherita pizza-pepperoni pizza-combo pizza-white pizza-vodka pizza-sicilian pizza-palermo grilled-cheese parm lasagna');
menu('dough','bread cornbread bagel bagel-everything garlic-knots butter-roll rye challah naan croissant pretzel');
export const biteModel=food=>tastes.get(food);

const scatter=(k,n,colors,r=1)=>{
  for(let i=0;i<n;i++){
    const a=i*2.39996,d=r*Math.sqrt((.5+i)/n);
    k.add(bit('leaf'),{at:[d*Math.cos(a),d*.61*Math.sin(a),.714-.31*d*d],
      rot:[1.52,k.rand(.12),k.rand(6.28)],scale:k.rand(.18,.41),color:k.pick(colors),shade:false,cast:false});
  }
};
const crusted=(k,w,h,d,up,color,other={})=>k.add(brick(w,h,d,.133,{bump:.046,freq:2.1}),
  {at:[0,-h*.5,up],color,gloss:.35,paint:mottle(.21,3.1),...other});
const grain=blob({r:[.52,.204,.211],bump:.04,detail:0});
function grains(k,plain=false){
  const colors=plain?[0xf9edda,0xfff9ef,0xe3d9bf]:[0xd19b55,0xe4b573,0xc88739,0x99531c,0xf7d59d];
  k.add(blob({r:[1.115,.846,.739],detail:1,bump:.23,freq:1.2}),{
    color:plain?0xe5dbc9:0xa86732,relief:rice,gloss:.38,paint:mottle(.63,4)});
  // A spiral covers both faces of the clump. The grains on an exposed
  // edge have a silhouette even at a very shallow first-person angle.
  for(let i=0;i<115;i++){
    const v=1-2*(i+.5)/115,u=Math.sqrt(1-v*v),a=i*2.39996;
    const x=Math.sin(a)*u,y=Math.cos(a)*u;
    const at=[x*1.12,y*.83,v*.755];
    const rot=[k.rand(-.48,.48),k.rand(-.43,.43),k.rand(-2,2)];
    if(!plain && !(i%11))k.add(bit(i%2?'bead':'cube'),{at,rot,scale:i%2?.209:.317,
      color:k.pick([0x71952b,0xef7322,0x8d3722,0x58852b]),gloss:.37,shade:false,cast:false});
    else k.add(grain,{at,rot,scale:[k.rand(.408,.617),.569,.558],color:k.pick(colors),
      gloss:.374,shade:false,cast:false});
  }
}
const garnish=[0x315723,0x749339,0x417126];
const fillings={
  rice:grains,
  fish(k){
    grains(k,true);
    crusted(k,2.28,1.535,.49,.667,0xf47743,{rot:[.046,.019,-.08],gloss:.59,
      paint:[mottle(.11,2.4),toward(0xffd5aa,(p,n,l)=>smooth(.13,.035,Math.abs(Math.sin(5.6*l.x+2.17*l.y))))]});
  },
  seared(k){
    crusted(k,2.34,1.68,1.41,.01,0xb86250,{gloss:.48,
      paint:[mottle(.49,3.62),toward(0x602914,(p,n,l)=>smooth(.214,.575,Math.abs(l.z))),
        toward(0x36150c,(p,n,l)=>smooth(.19,.69,Math.abs(l.z))*smooth(.14,.9,Math.sin(l.x*11+l.y*5)))]});
    scatter(k,6,garnish);
  },
  crispy(k){
    k.add(blob({r:[1.215,.96,.752],bump:.53,freq:2.3}),{
      color:0xc85718,paint:mottle(.72,3.6),gloss:.64,relief:crust});
    for(let i=0;i<13;i++){
      const a=i*2.39996;
      k.add(bit('seed'),{at:[.83*Math.cos(a),.622*Math.sin(a),.55],rot:[1.33,0,a],
        scale:.29,color:0xffdea1,gloss:.38,cast:false});
    }
    scatter(k,5,garnish,.86);
  },
  dumpling(k){
    k.add(blob({r:[1.272,.83,.724],bump:.103,flat:.13}),{color:0xecd0a0,gloss:.48,
      paint:[mottle(.166,3.1),toward(0x885023,p=>smooth(-.26,-.68,p.z))]});
    const crest=[];
    for(let i=-9;i<=9;i++)crest.push([.136*i,.116*Math.sin(i*2.28),.83-.0079*i*i]);
    k.add(tube(crest,.159,{steps:32}),{color:0xf8dbab,gloss:.43});
  },
  greens(k){
    for(let i=0;i<5;i++)k.add(sheet((u,v)=>[(u-.5)*2.68,(v-.5)*1.58,
      .211*Math.sin(v*9+u*3)+.274*(u-.5)**2+.178*Math.sin(9*u-i*.42)],11,7),
    {at:[0,0,-.226+.142*i],rot:[.216*i,-.134,i*1.97],
      color:[0x93af4d,0x416724,0x88ac38,0xbbcd63,0x547828][i],gloss:.56,paint:mottle(.38,3.2)});
    k.add(bit('bead'),{at:[.305,0,.434],scale:.455,color:0xc43711,gloss:.52});
    k.add(bit('cube'),{at:[-.411,.265,.53],scale:.56,rot:[.12,.265,.74],color:0xf6f0ce});
  },
  egg(k){
    for(let i=0;i<17;i++){
      const a=i*2.39996,r=.841*Math.sqrt(i/17);
      k.add(bit('bead'),{at:[r*Math.sin(a),r*.761*Math.cos(a),k.rand(-.367,.36)],
        rot:[i*.712,.321,a],scale:[.655,.51,.286],color:k.pick([0xffcf3c,0xffeb86,0xffedbd,0xf3a929]),gloss:.38});
    }
    scatter(k,6,garnish);
  },
  mac(k){
    for(let i=0;i<5;i++){
      const a=i*2.39996;
      k.add(tube([[-.66,.08,0],[-.09,.36,0],[.49,.22,0],[.67,-.1,0]],.264),
        {at:[.51*Math.cos(a),.49*Math.sin(a),.276*i-.52],rot:[.264,.394,a],
          color:i%2?0xffbd4e:0xfc9730,gloss:.55,paint:mottle(.15,1.86)});
    }
  },
  layer(k,dark=false){
    for(let i=0;i<5;i++)crusted(k,2.04,1.63,.38,.339*(i-2),i%2?0xffedc7:dark?0x713e29:0xd09a57,
      {relief:i%2?0:wafer,rot:[.004*i,-.018,.03*Math.sin(i)]});
    scatter(k,13,dark?[0x472512,0xa8753c]:[0xffd88f,0xebbf70]);
  },
  dark(k){fillings.layer(k,true);},
  fruit(k){
    crusted(k,1.72,1.55,1.26,0,0xffa629,{gloss:.55});
    k.add(blob({detail:1,r:.45}),{at:[.73,.44,.36],color:0x4d3667,gloss:.49});
    k.add(bit('leaf'),{at:[-.41,0,.63],scale:1.08,rot:[1.253,0,.31],color:0x749942});
  },
  toast(k){
    crusted(k,2.23,1.95,.867,-.255,0xe7ad61,{relief:crust});
    crusted(k,2.32,1.98,.296,.211,0xbe3718,{gloss:.61});
    crusted(k,2.21,1.86,.39,.446,0xffdfa1,{gloss:.51,paint:mottle(.47,3.6)});
    scatter(k,9,garnish);
  },
  dough(k){
    crusted(k,2.33,1.71,1.32,0,0xf2dfb4,{relief:crust,
      paint:[mottle(.36,3.4),toward(0x9b551e,p=>smooth(.387,.561,p.z))]});
  }
};
export const isBite=id=>id?.startsWith('bite-') && Object.hasOwn(fillings,id.slice(5));

export function biteGeometry(id){
  const k=kitchen(id);
  fillings[id.slice(5)](k);
  return bake(k);
}
