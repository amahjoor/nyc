// Local a runs across the frontage, b runs from the street windows to the rear hall.
import { planStairs } from './home-stairs.js';
import { movable } from './home-catalog.js';
import { thingsFor } from './home-decor.js';
const clamp = (n,lo,hi) => Math.max(lo,Math.min(hi,n));
const PALETTES = [
  ['Ochre & oak','#efe2cb','#a37450','#c4a67b','#667650','#434e39'],
  ['Walnut & linen','#e9e2d7','#885f4a','#ad8f77','#58787a','#415a58'],
  ['Brick & iron','#eaded1','#95684c','#a35f4b','#4b5961','#434442'],
  ['Maple & sage','#e3e4d5','#b49068','#b6b49c','#778a74','#4d6157'],
  ['Ash & indigo','#e1e4e3','#9b8877','#aeb3b0','#5e7292','#374452'],
  ['Cherry & cream','#eee1d3','#906a55','#b89579','#9c6f70','#64434a'],
];
export const finishesFor = home => PALETTES[(home.variant>>>4)%PALETTES.length];
const labelOf = {living:'Living',sleep:'Sleeping alcove',bed:'Bedroom',bath:'Bath',kitchen:'Kitchen',dining:'Dining',study:'Study',studio:'Studio',entry:'Hall',laundry:'Laundry'};
// `pieces` is the furniture of a player who lives here (home-decor.js). Without it the home is
// staged as an open house.
export function homePlan(home,level=0,pieces=null) {
  const {width,depth,layout,beds,variant}=home, half=width/2;
  const finish=finishesFor(home), things=[],walls=[],openings=[],rooms=[],seats=[];
  const mirror=(variant&1)?-1:1;
  const zone=(kind,left,right,front,back)=>{const r={kind,label:labelOf[kind],left,right,front,back};rooms.push(r);return r;};
  const wall=(a,b,w,d,h=2.82)=>{if(w<=.02 || d<=.02)return;const t={kind:'wall',a,b,w,d,h,solid:true};walls.push(t);things.push(t);};
  function doorwayWall(axis, fixed, start, end, door) {
    const mid=clamp(door,start+.65,end-.65);
    openings.push({axis,a:axis==='b'?mid:fixed,b:axis==='a'?mid:fixed,width:1.3});
    for(const [s,e] of [[start,mid-.65],[mid+.65,end]])if(e>s+.05){
      if(axis==='b')wall((s+e)/2,fixed,e-s,.11);else wall(fixed,(s+e)/2,.11,e-s);
    }
  }
  // The front room spans the street windows. A side hall in narrow walk-ups allows one room per bay.
  const isUpper=home.stories>1 && level>0;
  const sleeping=home.stories===1?beds:isUpper?Math.ceil(beds*level/(home.stories-1))-Math.ceil(beds*(level-1)/(home.stories-1)):0;
  const frontUse=isUpper?(sleeping?'bed':'study'):beds===0?'studio':'living';
  const railroad=['railroad','parlor'].includes(layout);
  const open=['open','loft','corner','alcove'].includes(layout);
  let livingDepth=depth*(isUpper?.33:layout==='loft'?.57:railroad?.34:layout==='gallery'?.38:.45);

  const sideHall=railroad || width<5.5 || width<6.3 && beds>0;
  const hallWidth=sideHall?1.08:1.25;
  const hallA=sideHall?half-hallWidth/2:layout==='corner'?-.44:layout==='gallery'?.38:0;
  const leftHall=hallA-hallWidth/2,rightHall=hallA+hallWidth/2;
  const entry={a:mirror*(hallA+(sideHall?.11/4:0)),b:depth-2.35};
  let frontDoor=null;
  if(home.whole && level===0){
    const count=Math.max(2,Math.round(width/2)),bay=width/count;
    const index=clamp(Math.floor((entry.a+half)/bay),0,count-1);
    const a=-half+(index+.5)*bay;
    frontDoor={index,a,bay};
  }
  const rear=depth-1.45;
  // The stair starts on the side opposite a narrow passage. Save its
  // footprint before placing the coat stand or bench and mirror it once.
  const run=Math.min(2.15,half-.78);
  const landing=home.stories>1?{kind:'landing',a:-half+run/2,b:depth-.72,w:run,d:.94,
    h:level+1<home.stories?1.42:.95,y:0,solid:true}:null;
  let remaining=Math.max(0,sleeping-(isUpper?1:0));
  const program=[];
  if(!isUpper)program.push('kitchen');
  program.push('bath');
  while(remaining-->0)program.push('bed');
  if(layout==='railroad')program.splice(0,program.length,'bed','kitchen','bath');
  if(home.stories>1 && !isUpper)program.push('dining');
  if(beds===0 && layout==='loft')program.push('study');
  if(isUpper && program.length<3)program.push(level===1?'laundry':'study');
  if(!sideHall && program.length%2)program.push(layout==='gallery'?'dining':'study');
  const bands=sideHall?program.length:program.length/2;
  livingDepth=Math.min(livingDepth,Math.max(2.55,rear-2.5*bands));
  const front=zone(frontUse,-half,half,0,livingDepth);
  const bandDepth=(rear-livingDepth)/bands;
  for(let i=0;i<bands;i++){
    const b0=livingDepth+i*bandDepth,b1=b0+bandDepth;
    const strip=(kind,l,r,hallEdge)=>{
      const room=zone(kind,l,r,b0,b1);
      const openKitchen=kind==='kitchen' && open && i===0;
      if(!openKitchen){
        if(layout==='railroad' && kind!=='bath')doorwayWall('b',b0,l,r,r-.77);
        else wall((l+r)/2,b0,r-l,.11);
        doorwayWall('a',hallEdge,b0,b1,(b0+b1)/2);
      }
      if(i===bands-1)wall((l+r)/2,b1,r-l,.11);
      return room;
    };
    strip(program[sideHall?i:i*2],-half,leftHall,leftHall);
    if(!sideHall)strip(program[i*2+1],rightHall,half,rightHall);
  }
  zone('entry',-half,half,rear,depth);
  // Each piece fits inside its own room. The long edge opposite the hall stays furnished,
  // leaving the center of the threshold free even on a narrow prewar lot.
  function furnish(r) {
    const w=r.right-r.left,d=r.back-r.front;
    const outside=r.right<=leftHall+.01?-1:r.left>=rightHall-.01?1:-1;
    const clear=[],placed=[];
    const keep=(a,b,w,d)=>clear.push({a,b,w,d});
    if(r===front){
      keep(hallA,(r.front+r.back)/2,1.04,d);
      if(frontDoor)keep(frontDoor.a*mirror,.71,1.03,1.48);
      keep(hallA/2,r.front+.68,Math.abs(hallA)+1.0,1.02);
    }else if(r.kind==='entry'){
      if(landing){
        keep(landing.a,landing.b,landing.w,landing.d);
        keep((hallA+landing.a)/2,landing.b,Math.abs(landing.a-hallA)+.74,.83);
      }
      keep(hallA/2,rear+.64,Math.abs(hallA)+1.0,1.08);
      keep(hallA,rear+.34,1.06,.72);
    }else{
      const edge=r.right<=leftHall+.01?r.right:r.left,dir=edge===r.right?-1:1;
      keep(edge+dir*.47,(r.front+r.back)/2,1.14,1.13);
      if(layout==='railroad' && r.kind!=='bath')keep(r.right-.73,(r.front+r.back)/2,1.03,d);
    }
    function put(model,fx,fz,sw,sd,h,turn=0,up=0,solid=true){
      const fw=Math.min(sw,Math.max(.18,w-.28)),fd=Math.min(sd,Math.max(.18,d-.30));
      const a=r.left+.12+fw/2+fx*Math.max(0,w-.24-fw);
      const b=r.front+.14+fd/2+fz*Math.max(0,d-.28-fd);
      const thing={kind:'model',model,a,b,w:fw,d:fd,h,turn,y:up,solid};
      if(solid){
        const fits=(aa,bb)=>![...clear,...placed].some(o=>Math.abs(aa-o.a)<(fw+o.w)/2+.014 && Math.abs(bb-o.b)<(fd+o.d)/2+.014);
        if(!fits(a,b)){
          let best=null,score=Infinity;
          for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
            const aa=r.left+.12+fw/2+(w-.24-fw)*i/8,bb=r.front+.14+fd/2+(d-.28-fd)*j/8;
            const delta=(aa-a)**2+(bb-b)**2;
            if(delta<score && fits(aa,bb)){best=[aa,bb];score=delta;}
          }
          if(!best)return null;
          [thing.a,thing.b]=best;
        }
        placed.push(thing);
      }
      things.push(thing);return thing;
    }
    function onTop(base,model,w,d,h,turn=0){
      if(base)things.push({kind:'model',model,support:base.model,a:base.a,b:base.b,y:base.h,w,d,h,turn,solid:false});
    }
    const edge=outside<0?0:1, opposite=1-edge;
    if(['living','studio','sleep'].includes(r.kind)){
      if(r.kind==='studio')put('bedSingle',0,.45,1.03,Math.min(2.02,d*.76),.58);
      const sofa=w>8 && variant%3===1?'loungeSofaLong':variant%3===0?'loungeDesignSofa':'loungeSofa';
      const couch=put(sofa,0,.52,.86,Math.min(sofa==='loungeSofaLong'?2.46:2.08,d*.64),.86,3);
      // Keep the lower shelf of a coffee table beyond the seated toes.
      if(couch)keep(couch.a+couch.w/2+.242,couch.b,.484,.623);
      const tableX=couch?clamp((couch.a+1.243-r.left-.385)/(w-.77),0,1):.24;
      const table=put(layout==='corner'?'tableCoffeeGlassSquare':'tableCoffee',tableX,.50,.53,Math.min(1.02,d*.30),.40,1);
      onTop(table,'books',.26,.32,.08,1);
      put('pottedPlant',0,0,.43,.43,.94);
      if(r.kind==='studio'){
        put('cabinetBedDrawerTable',1,0,.42,.40,.49);
      }else{
        const cabinet=put('cabinetTelevision',1,.65,.42,1.25,.53,1);
        onTop(cabinet,'televisionModern',.19,.90,.57,1);
        if(w>7)put(variant%2?'loungeDesignChair':'loungeChairRelax',.70,.04,.81,.86,.89,2);
      }
      put('lampRoundFloor',0,.98,.37,.37,1.48);
      if(layout==='loft'){
        const shelf=put('bookcaseOpen',1,.06,.39,1.22,1.74,1);
        if(shelf)for(const height of [.13,.54,.97])things.push({kind:'model',model:'books',a:shelf.a,b:shelf.b+.12,w:.26,d:.62,h:.18,y:height,turn:1,solid:false});
      }
    }else if(r.kind==='bed'){
      const bed=variant%7===0 && beds>1?'bedBunk':w>2.8?'bedDouble':'bedSingle';
      const placedBed=put(bed,edge,0,bed==='bedDouble'?1.52:.97,Math.min(2.04,d*.72),bed==='bedBunk'?1.67:.62);
      if(!placedBed && bed==='bedDouble')put('bedSingle',edge,0,.97,Math.min(2.04,d*.72),.62);
      if(w>2.75)onTop(put('sideTableDrawers',opposite,0,.43,.43,.51),'lampSquareTable',.31,.27,.36);
      if(d>2.8)put('bookcaseOpenLow',edge,1,.84,.33,.87);
    }else if(r.kind==='bath'){
      put(variant%3===0?'bathtub':'shower',edge,0,variant%3===0?Math.min(1.42,w-.85):.82,.79,variant%3===0?.57:1.95);
      put('toilet',edge,1,.48,.65,.78);
      // A shallow wall basin fits beside the shortest door return.
      const sink=put('bathroomSink',opposite,0,.54,Math.min(.43,d*.5-.762),.86,2);
      if(sink){
        sink.b=r.front+.09+sink.d/2;
        things.push({kind:'model',model:'bathroomMirror',a:sink.a,b:r.front+.099,w:.49,d:.072,h:.66,turn:2,y:1.09,solid:false});
      }
    }else if(r.kind==='kitchen'){
      // Plan one continuous run against a solid wall. Moving modules
      // independently to clear a doorway separates the counter from its
      // upper cabinets, or leaves a fridge floating in an open kitchen.
      const across=!open && layout!=='railroad' && w>=3.49;
      const span=across?w-1.22:d-.264;
      const count=clamp(Math.round(span/.634),4,6),sz=Math.min(.746,span/count);
      const turn=across?2:outside<0?3:1;
      const modules=['kitchenFridge','kitchenSink','kitchenStove','kitchenCabinetDrawer'];
      if(count>=5)modules.splice(2,0,'kitchenCabinetDrawer');
      if(count>=6)modules.splice(1,0,'kitchenCabinetDrawer');
      modules.forEach((model,i)=>{
        const start=across?.13:(d-sz*count)/2;
        const along=start+sz*(i+.5),outer=outside<0?r.left:r.right;
        const cabinet=(name,depth,height,y=0)=>{
          const inset=.096+depth*.5;
          const a=outer-outside*(across?along:inset),b=r.front+(across?inset:along);
          const t={kind:'model',model:name,a,b,w:across?sz:depth,d:across?depth:sz,h:height,turn,y,solid:y===0};
          things.push(t);return t;
        };
        const base=cabinet(model,.61,i===0?1.82:.92);
        if(i===count-1)onTop(base,'kitchenCoffeeMachine',.25,.27,.32,turn);
        if(i>0)cabinet(model==='kitchenStove'?'hoodModern':'kitchenCabinetUpper',.34,.46,1.52);
      });
    }else if(r.kind==='dining'){
      const table=put(variant%2?'tableRound':'tableCross',.5,.5,Math.min(1.15,w*.55),Math.min(1.15,d*.52),.75);
      onTop(table,'plantSmall1',.23,.23,.26);
      const chair=variant%3===0?'chairModernCushion':'chairCushion';
      put(chair,.05,.52,.42,.48,.85,3);put(chair,.95,.52,.42,.48,.85,1);
    }else if(r.kind==='laundry'){
      put('washerDryerStacked',edge,.14,.73,.72,1.82,outside<0?3:1);
      put('bookcaseOpen',edge,.90,.76,.36,1.54);
    }else if(r.kind==='study'){
      onTop(put('desk',edge,.05,Math.min(1.20,w*.70),.59,.76),'computerScreen',.56,.18,.38,2);
      put('chairDesk',edge,.68,.46,.48,.86,2);
    }else if(r.kind==='entry'){
      put('coatRackStanding',.03,.75,.41,.41,1.65);
      if(w>6.1)put('benchCushionLow',.96,.82,1.06,.40,.48);
    }
  }
  for(const r of rooms)furnish(r);
  if(landing)things.push(landing);
  if(mirror<0){
    for(const t of things){t.a=-t.a;if(t.turn)t.turn=(4-t.turn)%4;}
    for(const opening of openings)opening.a=-opening.a;
    for(const r of rooms)[r.left,r.right]=[-r.right,-r.left];
  }
  if(pieces){
    // The plumbing, the kitchen run and the walls stay. Everything else is the player's.
    const kept=things.filter(t=>!(t.kind==='model' && movable(t.model)));
    things.splice(0,things.length,...kept,...thingsFor(pieces));
  }
  for(const t of things){
    if(!t.model || !/^(lounge|chair|bench)/.test(t.model) || t.y>0)continue;
    let da=[0,-1,0,1][t.turn],db=[-1,0,1,0][t.turn];
    const seatKind=t.model.startsWith('lounge')?'lounge':t.model.startsWith('bench')?'bench':'chair';
    // The lounge pose sits back in the cushion. Its knees need to clear
    // the front edge on both a short armchair and a deep sofa.
    const [wide,deep]=t.size||[t.w,t.d];
    const depth=da?wide:deep,width=da?deep:wide,forward=seatKind==='lounge'?Math.max(0,depth*.5-.22):0;
    // A seat placed off the square faces the way it was turned.
    if(t.spin){const c=Math.cos(t.spin),s=Math.sin(t.spin);[da,db]=[da*c+db*s,-da*s+db*c];}
    seats.push({a:t.a+da*forward,b:t.b+db*forward,da,db,seatKind,seatHeight:seatKind==='lounge'?.43:.45,
      seatWidth:width,seatDepth:depth-2*forward,fixture:t});
  }
  // Arrive facing down the actual hall, with enough space behind the
  // shoulders for the chase camera. Mirror the hall with the room plan.
  // In a side hall only the inner partition (11 cm) projects into
  // the passage. Measure from its face to the inside of the outer wall.
  const floorHeight=Math.min(home.rise-.15,layout==='loft'?3.55:layout==='parlor'?3.20:2.88);
  for(const w of walls)w.h=floorHeight-.10;
  const returns=home.corner?[{side:home.corner,length:Math.min(depth*.44,front.back)}]:[];
  const stairs=landing?planStairs(home,level,landing,things):null;
  return {property:home,width,depth,rooms,things,stairs,frontDoor,walls,seats,returns,openings,staff:[],finish,ceiling:floorHeight,frontRoom:front.kind,panoramic:['corner','open','loft'].includes(layout)||home.floor>8,
    style:'residence',name:home.name,entry,level,own:Boolean(pieces)};
}

export function garagePlan(spaces) {
  const width=spaces*3.25+1.65,depth=7.5,things=[],bays=[];
  for(let i=0;i<spaces;i++)bays.push({a:-width/2+2.05+i*3.25,b:3.62});
  things.push({kind:'model',model:'bookcaseOpen',a:-width/2+.67,b:depth-.40,w:1.1,d:.46,h:1.7,turn:0,solid:true},
    {kind:'model',model:'cardboardBoxClosed',a:width/2-.56,b:depth-.54,w:.64,d:.60,h:.58,turn:0,solid:true});
  return {width,depth,things,bays,rooms:[],walls:[],seats:[],staff:[],style:'homeGarage',name:'Residents’ garage',ceiling:2.85,entry:{a:0,b:depth-.80}};
}
export function showroomPlan() {
  return {width:14.8,depth:11.8,ceiling:3.45,style:'showroom',name:'Sales floor',rooms:[],walls:[],seats:[],staff:[],
    bays:[{a:-4.6,b:4.4},{a:0,b:4.0},{a:4.6,b:4.4}],entry:{a:0,b:10.85},things:[
      {kind:'model',model:'desk',a:-4.6,b:9.4,w:1.65,d:.77,h:.75,turn:2,solid:true},
      {kind:'model',model:'chairDesk',a:-4.6,b:10.32,w:.55,d:.57,h:.94,turn:2,solid:true},
      {kind:'model',model:'computerScreen',a:-5,b:9.45,w:.57,d:.21,h:.44,y:.75,turn:2,solid:false},
      {kind:'model',model:'loungeDesignSofa',a:4.9,b:10.8,w:2.2,d:.86,h:.88,turn:0,solid:true},
      {kind:'model',model:'pottedPlant',a:6.65,b:9.4,w:.54,d:.53,h:1.28,turn:0,solid:true}]};
}
