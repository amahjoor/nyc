import {spiceHouse} from './spice-house.js';
import {spiceFinishes} from './spice-finishes.js';
import {pitaHouse} from './pita-house.js';
import {saladCounter} from './salad-menu.js';
import {counterSeats} from './counter-seats.js';

// A house controls the service line, counter stock and seating as well as
// the architecture. Pick once per address, including in the shop window.
const choices={
  sandwiches:['heros','garden','press','soda'],
  kosher:['carvers','knish','fountain'],
  chicken:['wings','crispy','hotBird'],
  burgers:['smash','malt','driveIn'],
  bbq:['smokehouse','ribShack','soul']
};
const houses={
  // seating, side line, floor, light fixture, enamel, edging, panelling, chairs, worktop, walls, ceiling, menu tile
  heros:     ['pairs',2,'chips','school','#125348','#c69746','#b3ccac','#973b2a','#d1b17e','#fff1da','#f5eddc',0],
  garden:    ['rail',1,'stone','drum','#345b37','#847242','#bbc19d','#608358','#c9a675','#f3ecdf','#f4eddf',0],
  bowlClub:  ['pairs',2,'stone','drum','#135c87','#7db8cc','#94b0a8','#55869a','#d1ab81','#fffaef','#f0f0e7',0],
  chopped:   ['booth',1,'chips','bell','#23543a','#d0a257','#598167','#ca5d2d','#ae895f','#e7dec8','#48493e',4],
  sprout:    ['pairs',0,'oak','pleat','#6a3136','#c28045','#778450','#65946a','#c69669','#f1ebcd','#fff4d6',5],
  press:     ['booth',0,'oak','bell','#923723','#cb9347','#684839','#365740','#be8855','#e9cc91','#604433',0],
  soda:      ['diner',0,'check','globe','#753e31','#c9b481','#b56b59','#b2392a','#f3d7a4','#f9eccc','#ecdfc6',1],
  carvers:   ['diner',2,'chips','school','#782622','#b28c44','#664634','#923328','#cfa975','#fce8c6','#f4e5c7',2],
  knish:     ['rail',1,'check','globe','#294c6b','#bd9354','#b1c4c5','#3c7478','#e1c496','#f7eddd','#ffefd2',2],
  fountain:  ['booth',0,'stone','school','#256361','#b3a970','#84babc','#9f3732','#e8d2b2','#f5e7cd','#f2e3c9',1],
  wings:     ['booth',1,'slate','bell','#263848','#b86c35','#4d4540','#7c3928','#bb7843','#d69348','#343c3c',7],
  crispy:    ['rail',0,'check','drum','#b4301c','#ffad21','#df8a27','#bd3025','#edd3a9','#fff0ce','#fff4e0',4],
  hotBird:   ['pairs',0,'chips','globe','#086077','#ed7b32','#e8ab36','#c83819','#c7a05b','#f8efd5','#fff6df',6],
  smash:     ['rail',2,'stone','bell','#18372a','#a9c230','#586c48','#41613d','#a97347','#d6d0bf','#3e4238',8],
  malt:      ['diner',0,'check','globe','#b42d3a','#aabaad','#b4d1c6','#c23537','#e8d9c0','#faead2','#f8ebd0',9],
  driveIn:   ['booth',0,'chips','drum','#a13220','#e29b28','#8a3c29','#ac3527','#dda85c','#f8d6a0','#faecd3',8],
  smokehouse:['pairs',2,'oak','bell','#373531','#d08039','#452a1e','#774331','#90633c','#97533b','#36342d',12],
  ribShack:  ['rail',1,'slate','bell','#812213','#be824b','#773c2a','#925038','#bb8351','#efcc87','#483227',14],
  soul:      ['booth',0,'oak','pleat','#45604e','#c59a56','#5b6f55','#b4642f','#b97d48','#e4b85f','#78573b',12]
};

function identity({kind,name,registeredName},seed){
  const row=choices[kind];
  if(!row)return;
  const sign=registeredName||name||'';
  switch(kind){
    case 'sandwiches':
      if(/sweetgreen|salad|green|fresh|vegan|farm|garden|chopt/i.test(sign))return 'garden';
      if(/potbelly|panini|press|melt/i.test(sign))return 'press';
      if(/heroe?s?|subway|hoagie|italian|parm\b/i.test(sign))return 'heros';
      break;
    case 'kosher':
      if(/pastrami|delicatessen|katz|deli\b/i.test(sign))return 'carvers';
      if(/knish|bakery/i.test(sign))return 'knish';
      break;
    case 'chicken':
      if(/wing/i.test(sign))return 'wings';
      if(/hot |nashville|blue ribbon|spicy/i.test(sign))return 'hotBird';
      if(/fried|kennedy|crown |popeyes/i.test(sign))return 'crispy';
      break;
    case 'burgers':
      if(/shake shack|smash|bareburger/i.test(sign))return 'smash';
      if(/shake|milk|malt|\bice|soda/i.test(sign))return 'malt';
      if(/five guys|drive|mcdonald|king\b/i.test(sign))return 'driveIn';
      break;
    case 'bbq':
      if(/hometown|smokehouse|brisket|wood/i.test(sign))return 'smokehouse';
      if(/dinosaur|rib/i.test(sign))return 'ribShack';
      if(/soul|creole|fried chicken|cajun/i.test(sign))return 'soul';
  }
  return row[(seed>>>6)%row.length];
}

const prints={sandwiches:[0,3,1,0],kosher:[2,1,3,2],chicken:[4,5,7,6],burgers:[8,9,11,10],bbq:[12,13,15,14]};

function stock(r,desk,prop){
  const {kind}=r.place,side=desk.face[0]===1;
  const {a,b,w,d,h}=desk;
  // Keep the centre clear for handoffs. Bag handles stay beyond the
  // register and the food is clear of the fountain and milkshake mixer.
  const packs=side?.782:w*.41;
  prop('pickupSupplies',side?a:a+packs,side?b+packs:b-.033,side?.219:.372,side?.372:.219,.269,'#bc8559',
    {solid:false,y:h,face:desk.face});
  if(side){
    let start=b+d/2+.043;
    if(r.finish.spice && r.depth-start-2.42>=1.327){
      prop('houseService',a,start+.269,w,.538,1.59,r.finish.feature,{face:[1,0]});
      start+=.538;
    }
    const span=r.depth-start-2.42;
    if(span>=.79){
      prop('orderPass',a,start+span/2,w,span,1.49,r.finish.feature,{face:[1,0]});
    }
    prop('orderPass',a,b-.676,.55,.451,.477,r.finish.feature,{face:[1,0],y:h,solid:false});
  }else{
    if(w>=3.4 && r.finish.dishes)prop('lemonade',a-w/2+.32,b,.542,.51,.565,'#ebbc3b',{y:h,solid:false,face:desk.face});
    if(w>=3.4 && r.finish.spice)prop('houseService',a-w/2+.32,b,.537,.51,.58,r.finish.feature,{y:h,solid:false,face:desk.face});
    const free=w/2-(w>=3.9&&kind==='burgers'?1.061:w>=3.4?.63:.065);
    const length=free-.29;
    prop('orderPass',a-.29-length/2,b,length,.58,.477,r.finish.feature,{face:[0,-1],y:h,solid:false});
  }
}

export function grillRoom(r){
  const salad=saladCounter(r.place);
  const pita=r.place.kind==='mediterranean'?pitaHouse(r.place,r.seed):null;
  const spice=spiceHouse(r.place,r.seed);
  const quick=spice?.key||pita?.key||(salad?({blue:'bowlClub',plant:'sprout',chopped:'chopped',market:'garden'})[salad]:identity(r.place,r.seed));
  if(!quick)return;
  const [setting,service,paving,lamp,feature,accent,lower,seat,wood,wall,ceiling,cover]=spice?spiceFinishes[quick]:pita?.palette||houses[quick];
  const variant=(r.seed>>>15)%3,fast=setting==='rail',compact=r.depth<5.7;
  const kind=r.place.kind,brisket=kind==='bbq',brick=brisket||quick==='suya'||quick==='falafel'||quick==='press'||quick==='wings';
  const aisle=service>0 && (service===2||variant===1) && r.depth>=7.4 && r.width>=5.18;
  const deskWidth=kind==='burgers'?4.30:fast?3.216+variant*.31:3.742+variant*.191;
  const tiles=spice?.tiles||pita?.tiles||(salad?(variant===1?[0,7,2,3]:variant===2?[1,4,5,7]:[6,0,1,5]):prints[kind]);
  r.wall=wall;
  r.floor=paving==='oak'?'#805737':paving==='slate'?'#6e6962':'#bcb4a1';
  r.light={color:brick?0xffcd98:fast?0xfff1d6:0xffe7bc,power:brick?55:fast?72:64,
    height:brick?2.394:2.511,recessed:!brick,ceiling};
  Object.assign(r.finish,{quick,variant,setting,feature,accent,seat,wood,lower,lamp,tiles,salad,
    dishes:pita?.dishes,spice:spice?.spice,plates:spice?.plates,signboard:spice?.signboard||pita?.signboard,
    sheet:spice?spice.sheet:salad||pita?17:16,prints:[],cover:[spice?tiles[0]:salad&&variant===2?7:cover],
    floor:paving==='oak'?'wood':'tile',paving,fast,brick,seed:r.seed,
    entryDepth:compact?0:.97,entry:'stone'});
  return {aisle,run:1.974,deskB:2.61,deskWidth,stock,serve:counterSeats,trim:feature,brass:accent,
    inset:compact?1.59:brisket?2.987:2.822+variant*.094,pitch:fast?1.867:2.017+variant*.041};
}
