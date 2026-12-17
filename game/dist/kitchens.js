// Every eating place has a kitchen of its own kind: a whole line behind a pass
// at the back of a dining room, a wok range behind a take-out counter, one
// deck oven in a slice shop. This fits each to the room a style has laid out,
// and writes down where each job is done (room.kitchen) for the cooks.
const STEEL='#a6aeaa', WALNUT='#655045';

// What can stand in a line: [shape, across, deep, high, what is done there, options, work height].
const MODULES={
  range:['gasRange',.9,.75,.92,['range'],{},.93],
  pots:['gasRange',.9,.75,.92,['range','steam'],{pots:true},.93],
  flat:['flatTop',.9,.75,.92,['flat'],{},.93],
  char:['flatTop',.9,.75,.92,['grill'],{char:true},.93],
  fryer:['fryer',.5,.75,.92,['fry'],{},.86],
  fryers:['fryer',.9,.75,.92,['fry'],{},.86],
  wok:['kitchenRange',1.3,.6,2.01,['wok'],{wok:true},.87],
  rotisserie:['spitStand',.759,.694,.9,[],{},.92],
  prep:['prepTable',1.2,.7,.9,['board'],{},.92],
  fridge:['reachIn',.75,.78,2.0,['cold'],{},1.0],
  sink:['dishSink',1.4,.65,.9,[],{},.9],
  stock:['stockBurner',.6,.6,.5,['steam'],{},.98],
  kettle:['stockBurner',.7,.7,.5,['range'],{kettle:true},.82],
  tandoor:['tandoor',.7,.7,.95,['oven'],{},.95],
  smoker:['smoker',.9,.8,1.9,['smoker'],{},1.0],
  sandwich:['sandwichUnit',1.2,.75,1.1,['board','cold'],{},.89],
  dough:['doughBench',1.4,.7,.92,['board'],{},.94],
  donuts:['donutFryer',1.0,.7,.92,['fry'],{},.88],
  bake:['rackOven',.95,.85,2.0,['oven'],{},1.05],
  mixer:['mixer',.55,.6,1.3,[],{},1.0],
  dip:['dipCabinet',1.4,.7,1.05,['scoop'],{},.87],
  soft:['softServe',.55,.7,1.5,['scoop','blender'],{},.76],
  pack:['packingBench',1.1,.5,1.7,['pass'],{},.93],
};
const HOT=new Set(['range','pots','flat','char','fryer','fryers','stock','kettle','tandoor','donuts']);

const kitchenOf=r=>r.kitchen??={stations:[]};
/** Note where a job is done. The first place given for a job is the one used. */
function station(r,kind,thing,{a=thing.a,b=thing.b,top}={}) {
  const k=kitchenOf(r);
  if(!k.stations.some(s=>s.kind===kind))k.stations.push({kind,thing,a,b,face:thing.face||[0,-1],top});
}
const take=(r,test)=>{const i=r.things.findIndex(test);return i<0?null:r.things.splice(i,1)[0];};
/** Take away a table with the seats at it and whatever is laid on it. */
function clearTable(r,table) {
  const seats=r.seats.filter(s=>Math.hypot(s.a-table.a,s.b-table.b)<1.25 && (table.a-s.a)*s.da+(table.b-s.b)*s.db>0);
  r.seats=r.seats.filter(s=>!seats.includes(s));
  r.things=r.things.filter(t=>t!==table && !seats.some(s=>t.solid && t.a===s.a && t.b===s.b) &&
    !(!t.solid && t.y>=table.h-.03 && t.y<table.h+.3 && Math.abs(t.a-table.a)<=table.w/2 && Math.abs(t.b-table.b)<=table.d/2));
}
/** Clear the dining furniture out of a part of the floor: a <= |..| box in room coordinates. */
function clearFloor(r,a0,a1,b0,b1) {
  const hit=(a,b,w,d)=>a+w/2>a0 && a-w/2<a1 && b+d/2>b0 && b-d/2<b1;
  for(const table of r.things.filter(t=>t.shape==='table')){
    const seats=r.seats.filter(s=>Math.hypot(s.a-table.a,s.b-table.b)<1.25 && (table.a-s.a)*s.da+(table.b-s.b)*s.db>0);
    if(hit(table.a,table.b,table.w,table.d) || seats.some(s=>hit(s.a,s.b,.5,.5)))clearTable(r,table);
  }
  const loose=r.seats.filter(s=>hit(s.a,s.b,.4,.4));
  r.seats=r.seats.filter(s=>!loose.includes(s));
  r.things=r.things.filter(t=>!loose.some(s=>t.solid && t.a===s.a && t.b===s.b));
}

/**
 * Stand equipment in a row against a wall. `wall` is 'back', or -1 / 1 for a
 * side wall; the row runs from `from` to `to` along it. `want` lists modules
 * most needed first; they stand in the order of `order`. What does not fit is
 * left out. `deep` caps how far the row comes out from the wall.
 */
function line(r,prop,{wall='back',from,to,want,order=want,deep=.8,inset=.02,hood=true}) {
  let room=to-from;
  const chosen=[];
  for(const name of want){
    const across=MODULES[name][1];
    if(across+.03<=room){chosen.push(name);room-=across+.03;}
  }
  const row=order.filter(name=>chosen.includes(name)), placed=[];
  // Spread what is left over between the pieces, a little, so the row fills its wall.
  const slack=Math.min(.12,room/Math.max(1,row.length));
  let at=from+slack/2, hot=null;
  for(const name of row){
    const [shape,across,depth,high,jobs,more,top]=MODULES[name], d=Math.min(depth,deep), mid=at+across/2;
    const back=wall==='back';
    const a=back?mid:wall*(r.half-inset-d/2), b=back?r.depth-inset-d/2:mid;
    prop(shape,a,b,back?across:d,back?d:across,high,shape==='smoker'?'#26292b':STEEL,{face:back?[0,-1]:[-wall,0],...more});
    const thing=r.things.at(-1);
    for(const job of jobs)station(r,job,thing,{top});
    placed.push({name,thing,from:at,to:at+across});
    if(HOT.has(name))hot=hot?[Math.min(hot[0],at),Math.max(hot[1],at+across)]:[at,at+across];
    at+=across+.03+slack;
  }
  if(hood && hot && r.depth>0){
    const span=hot[1]-hot[0]+.12, mid=(hot[0]+hot[1])/2, back=wall==='back', d=Math.min(.9,deep+.12);
    prop('exhaustHood',back?mid:wall*(r.half-inset-d/2),back?r.depth-inset-d/2:mid,back?span:d,back?d:span,.5,STEEL,{y:1.98,solid:false,face:back?[0,-1]:[-wall,0]});
  }
  return placed;
}
/** Something that sits on a counter: at (a, b), its foot `up` high. */
function onTop(r,prop,shape,a,b,up,face,jobs=[],size) {
  const [w,d,h]=size||{riceCooker:[.4,.4,.35],sodaFountain:[.55,.55,.75],coffeeBrewer:[.5,.4,.5],slicer:[.5,.5,.45],sushiStation:[.9,.5,.25],shakeMixer:[.3,.3,.55],toaster:[.45,.4,.4]}[shape];
  prop(shape,a,b,face[1]?w:d,face[1]?d:w,h,shape==='riceCooker'?'#e9e7df':shape==='sushiStation'?'#d8b98a':STEEL,{y:up,solid:false,face});
  const thing=r.things.at(-1);
  for(const job of jobs)station(r,job,thing,{top:up+.02});
  return thing;
}
/** A free stretch `need` long on top of a counter running along b (or along a), clear of what already stands on it. */
function freeStretch(r,counter,need,alongB,clearance=0) {
  const top=counter.h, lo=alongB?counter.b-counter.d/2:counter.a-counter.w/2, hi=alongB?counter.b+counter.d/2:counter.a+counter.w/2;
  const taken=r.things.filter(t=>t!==counter && t.y>=top-.02 && t.y<top+.5 && t.h>.06 &&
    Math.abs(t.a-counter.a)<counter.w/2+.01 && Math.abs(t.b-counter.b)<counter.d/2+.01)
    // A till needs elbow room on both sides of the mark that stands for it.
    .map(t=>{const pad=t.shape==='register'?.34:0;return alongB?[t.b-t.d/2-pad,t.b+t.d/2+pad+(pad?clearance:0)]:[t.a-t.w/2-pad,t.a+t.w/2+pad];}).sort((p,q)=>p[0]-q[0]);
  let at=lo+.08;
  for(const [from,to] of [...taken,[hi-.08,hi]]){
    if(from-at>=need+.06)return at+need/2+.03;
    at=Math.max(at,to);
  }
  return null;
}
const cookAt=(r,a,b,da,db,role='cook')=>{r.staff(a,b,da,db);r.people.at(-1).role=role;return r.people.at(-1);};

// A dining room: the whole back of the room is the kitchen, seen over a pass
// with heat lamps. Servers come round its open end; a drinks station stands by it.
export const passDepth=depth=>depth>=10.5?2.75:depth>=7?2.4:2.05;
function diningKitchen(r,prop,fine) {
  const strip=passDepth(r.depth), passB=r.depth-strip+.3;
  // Tables give way to the pass and to the way round it.
  clearFloor(r,-r.half,r.half,passB-.9,r.depth);
  const want=fine?['char','range','fryer','prep','fridge','pots','sink']:['flat','fryer','range','prep','fridge','pots','sink'];
  const order=['fridge','prep','sink','fryer',fine?'range':'flat',fine?'char':'range','pots'];
  const placed=line(r,prop,{from:-r.half+.12,to:r.half-.12,want,order,deep:strip>2.2?.78:.66});
  // The pass runs in from the right-hand wall and stops short of the left: that gap is the kitchen door.
  const gap=Math.min(1.5,Math.max(1.05,r.width*.2)), passW=Math.min(r.width-gap-.1,4.4), passA=r.half-.06-passW/2;
  prop('passShelf',passA,passB,passW,.6,1.45,fine?WALNUT:'#8d9795',{face:[0,-1]});
  const pass=r.things.at(-1);
  station(r,'pass',pass,{top:.97});
  prop('plates',passA+passW/2-.3,passB,.28,.28,.12,'#eee7d8',{y:.97,solid:false});
  const hot=placed.find(p=>p.name===(fine?'char':'flat'))||placed[0], prep=placed.find(p=>p.name==='prep');
  const lineFront=r.depth-.8, mid=(lineFront+passB+.3)/2;
  if(!placed.some(p=>p.name==='prep'))station(r,'board',pass,{a:passA-passW/2+.5,top:.97});
  cookAt(r,Math.min(r.half-.6,Math.max(passA-passW/2+.5,(hot.from+hot.to)/2)),mid,0,1);
  // Drinks are the floor staff's own work: coffee and the soda gun in a diner, espresso and wine in a dining room.
  const side=r.half-.33, wide=r.width>=5.2, stationB=passB-.3-.82;
  if(wide){
    clearFloor(r,side-.9,r.half,stationB-.95,passB);
    r.add(side,stationB,.56,1.3,.93,fine?WALNUT:'#99816a');
    const counter=r.things.at(-1);counter.face=[-1,0];
    if(fine){
      // A compact espresso machine leaves the end free for a till when
      // the room ends too close to the pass for a separate cashier stand.
      const short=stationB<1.42;
      prop('espresso',side,stationB+(short?.312:.2),.49,short?.642:.8,.56,'#b9c2b9',{y:.93,solid:false,face:[-1,0]});
      station(r,'espresso',r.things.at(-1),{top:.95});station(r,'brew',r.things.at(-1),{top:.95});
      prop('bottleShelf',r.half-.16,stationB,.28,1.2,.39,WALNUT,{y:1.6,face:[-1,0],solid:false});
      station(r,'bar',counter,{b:stationB-.42,top:.95});station(r,'fountain',counter,{b:stationB-.42,top:.95});
    }else{
      onTop(r,prop,'coffeeBrewer',side,stationB+.36,.93,[-1,0],['brew','espresso']);
      onTop(r,prop,'sodaFountain',side,stationB-.3,.93,[-1,0],['fountain','bar']);
      const shake=onTop(r,prop,'shakeMixer',side,stationB+.02,.93,[-1,0],['blender']);
      shake.more.seed=r.seed;
    }
    station(r,'case',counter,{top:.95});
    cookAt(r,side-.75,stationB,fine?-1:1,0,'server').checkout=true;
  }else{
    // A narrow room keeps its coffee on the end of the pass.
    for(const job of ['brew','espresso','fountain','bar','case'])station(r,job,pass,{a:passA-passW/2+.32,top:.97});
    cookAt(r,passA-passW/2-.1-gap/2+.25,passB-.75,fine?1:0,fine?0:-1,'server').checkout=true;
  }
  if(prep && r.width>=6.4)cookAt(r,(prep.from+prep.to)/2,lineFront-.5,0,1);
}

// Behind a take-out or lunch counter: the line that kind of food is cooked on.
const COUNTER_LINES={
  mediterranean:['rotisserie','fryer','prep','flat','fridge'],
  chinese:['wok','fryer','prep','stock','fridge'], asian:['wok','stock','prep','fryer','fridge'], thai:['wok','prep','stock','fryer','fridge'],
  burgers:['flat','fryers','sandwich','fridge'], chicken:['fryers','prep','fryer','fridge','pots'],
  sandwiches:['sandwich','flat','stock','fridge'], indian:['tandoor','pots','prep','range','fridge'],
  mexican:['flat','pots','sandwich','fryer','fridge'], bbq:['smoker','prep','pots','fryer','fridge'],
  latin:['pots','fryer','prep','flat','fridge'], caribbean:['pots','flat','prep','fryer','fridge'],
  african:['pots','char','prep','fryer','fridge'], kosher:['flat','pots','prep','fryer','fridge'],
};
// Place the equipment for the first preparation before the optional units.
// A narrow shop may have only two stations beside the pass.
const HOUSE_LINES={
  poke:['sandwich','pots','prep','fridge'],
  maki:['prep','pots','fridge','fryer','stock'],
  broth:['pots','prep','stock','fryer','fridge'],
  pho:['pots','prep','stock','wok','fridge'],
  baguette:['bake','sandwich','pots','prep','fridge'],
  baskets:['stock','wok','prep','flat','fridge'],
  dosa:['flat','pots','tandoor','prep','fryer','fridge'],
  chaat:['fryer','flat','pots','prep','tandoor','fridge'],
  biryani:['pots','tandoor','prep','fryer','fridge'],
  somTam:['prep','char','pots','wok','fridge'],
  curry:['wok','pots','prep','char','fridge'],
  market:['char','pots','wok','prep','fridge'],
  suya:['char','prep','pots','fryer','fridge'],
  injera:['prep','pots','fryer','flat','fridge'],
  egusi:['pots','prep','char','fryer','fridge']
};
function counterKitchen(r,prop) {
  const kind=r.place.kind, desk=r.things.find(t=>t.shape==='checkoutCounter'), old=take(r,t=>t.shape==='kitchenRange');
  if(!desk || !old)return;
  const bench=take(r,t=>t.shape==='packingBench'), side=desk.face?.[0]===1, compact=r.depth<5.7;
  const salad=r.finish?.salad;
  const want=salad?['sandwich','prep','fridge','flat']:[...(HOUSE_LINES[r.finish?.quick]||COUNTER_LINES[kind]||['flat','fryer','prep','pots','fridge'])];
  if(bench)want.splice(2,0,'pack');
  const order=['fridge',...want.filter(n=>n!=='fridge' && n!=='pack'),'pack'];
  // Beside a steam line the cooking stays at its own end of the back wall.
  const to=side?Math.min(r.half-.14,-r.half+.14+Math.max(old.w,2.6)):r.half-.14;
  // Keep the aisle around the far end of the servery open. Wider
  // kitchens have space for a separate prep bench and steam station.
  const end=side && (r.finish?.comedor||r.finish?.quick)?Math.max(to,r.half-2.05):to;
  const placed=line(r,prop,{from:-r.half+.14,to:end,want:compact?want.filter(n=>n!=='pack' && n!=='fridge').slice(0,3):want,order,deep:compact?.56:.78});
  const roast=placed.find(p=>p.name==='rotisserie')?.thing;
  if(roast){
    const spit=onTop(r,prop,'spit',roast.a,roast.b,roast.h,[0,-1],[],[.649,Math.min(roast.d-.027,.607),1.021]);
    station(r,'spit',spit,{top:roast.h+.115});
  }
  const prep=placed.find(p=>p.name==='prep')||placed.find(p=>p.name==='sandwich');
  if(prep && ['maki','broth'].includes(r.finish?.quick)){
    onTop(r,prop,'sushiStation',prep.thing.a,prep.thing.b,.9,[0,-1],['sushi']);
  }else if(prep && ['chinese','asian','thai','indian','latin','caribbean','african','mediterranean'].includes(kind))
    onTop(r,prop,'riceCooker',prep.to-.26,prep.thing.b-.1,.9,[0,-1],['steam']);
  if(prep && !salad && ['sandwiches','kosher'].includes(kind))onTop(r,prop,'slicer',prep.from+.3,prep.thing.b-.05,.9,[0,-1],[]);
  station(r,'board',desk,{top:1.01});
  // Fountain drinks on the end of the counter away from the till, where there is counter to spare.
  const along=side?desk.d:desk.w;
  if(salad){
    const bar=along>=3.4?desk:prep?.thing;
    if(bar){
      const face=bar===desk?1:-1;
      const machine=onTop(r,prop,'blenders',bar===desk?bar.a-bar.w/2+.302:bar.a,bar.b+face*(bar.d/2-.267),bar.h,[0,face],
        ['blender','fountain'],[.529,.512,.45]);
      machine.more.chute={u:.117,v:.128,lip:.396,pour:.183};
    }
  }else if(['burgers','chicken','mexican','bbq','sandwiches','kosher'].includes(kind) && along>=3.4){
    if(side)onTop(r,prop,'sodaFountain',desk.a,desk.b+desk.d/2-.34,1.01,[-1,0],['fountain']);
    else onTop(r,prop,'sodaFountain',desk.a-desk.w/2+.3,desk.b,1.01,[0,1],['fountain']);
  }
  if(kind==='burgers' && along>=3.9 && !side)onTop(r,prop,'shakeMixer',desk.a-desk.w/2+.78,desk.b+.05,1.01,[0,1],['blender']);
  // The tall ticket rail on the packing bench isn't its work surface.
  // Dishes and the cook's hands meet on the free strip in front.
  const pass=placed.find(p=>p.name==='pack')?.thing;
  if(pass){
    r.kitchen.pickup=[-.239,.239].map(u=>({a:pass.a+u,b:pass.b-.083}));
  }else{
    const spot=side
      ? {a:desk.a,b:desk.b+((r.finish.quick||r.finish.comedor) ? .424 : -.39)}
      : {a:desk.a+.106,b:desk.b+.036};
    station(r,'pass',desk,{...spot,top:desk.h});
    r.kitchen.pickup=[spot];
  }
  // The cook stands where the heat is.
  const cook=r.people.find(p=>p.role==='cook'), hot=placed.find(p=>HOT.has(p.name) || p.name==='wok' || p.name==='smoker');
  if(cook && hot)cook.a=(hot.from+hot.to)/2;
}

// A slice shop is its oven. A bigger pizzeria also has a bench to stretch dough on.
function pizzaKitchen(r,prop) {
  const oven=r.things.find(t=>t.shape==='oven'), counter=r.things.find(t=>t.solid && !t.shape && t.h===1.05 && t.w===.8);
  if(!oven)return;
  station(r,'oven',oven,{top:1.02});
  const pie=r.things.find(t=>t.shape==='pizza');
  if(pie)station(r,'case',pie,{top:1.07});
  if(counter){
    counter.face=[1,0];
    station(r,'pass',counter,{b:counter.b-counter.d/2+.26,top:1.06});
    station(r,'board',counter,{b:counter.b+counter.d/2-.29,top:1.06});
  }
  const lane=r.people.find(p=>p.da===1);
  // Behind the counter the lane is a metre wide: a bench goes against the back wall where the room runs on past the oven.
  if(r.depth-(oven.b+oven.d/2)>=1.5 && r.width>=5){
    const [placed]=line(r,prop,{from:-r.half+.14,to:-r.half+.14+1.5,want:['dough'],deep:.7,hood:false});
    if(placed){
      const bench=placed.thing;
      bench.more={...bench.more,workBoard:true};
      r.kitchen.stations=r.kitchen.stations.filter(s=>s.kind!=='board');
      station(r,'board',bench,{b:bench.b-bench.d/2+.22,top:bench.h+.006});
    }
  }
  const fridge=r.things.find(t=>t.shape==='cooler') || r.things.find(t=>t.solid && !t.shape && t.h===1.9 && t.color==='#d7dde0');
  if(fridge){fridge.face??=[-1,0];station(r,'fountain',fridge,{top:1.0});}
  if(lane)lane.role='cook';
}

// A sushi bar: the chef's board and rice at the bar, and at the back the stock, the fryer and a burner for what is served hot.
function sushiKitchen(r,prop) {
  const counter=r.things.find(t=>t.counter==='sushi');
  const {korean,grill,short,across,bar}=r.finish;
  const {a,b,face,span}=bar;
  const place=(u,v=0)=>[a+face[1]*u+face[0]*v,b-face[0]*u+face[1]*v];
  // The workstation occupies the end of the counter. Leave one clear
  // stretch between the case and board for the register and hand-off.
  const board=span/2-.514,gap=Math.min(1.493,1.088+Math.max(0,span-2.554)*.162);
  const length=span-.078-.987-gap;
  const begin=-span/2+.056;
  const run=Math.min(length,r.finish.tea?1.876:grill?1.227:r.finish.noodles?1.696:3.516);
  const here=board-.462-gap+.366;
  prop('register',...place(here),.455,.412,.384,'#22212a',{y:1.05,solid:false,face});
  if(run>.237){
    const pos=board-.462-gap-run/2;
    prop('showcase',...place(pos,-.108),across?run:.339,across?.339:run,.294,r.finish.wood,
      {y:1.05,solid:false,face:[-face[0],-face[1]],items:'sushi',felt:r.finish.top,deck:.052});
    station(r,'case',r.things.at(-1),{top:1.114});
  }
  onTop(r,prop,'sushiStation',...place(board,.034),1.05,face,['sushi','board']);
  // The stretch between till and rice tub holds one or two finished
  // plates. Working positions and collected portions use the same marks.
  const spots=Array.from({length:gap>=1.451?2:1},(_,i)=>{
    const [a,b]=place(here+.516+.391*i,.062);
    return {a,b};
  });
  station(r,'pass',counter,{...spots[0],top:1.051});
  r.kitchen.pickup=spots;
  if(!short){
    const width=across?Math.min(5.337,r.width-.317):Math.min(r.width-1.614,3.528);
    const from=across?-width/2:-r.half+.11;
    line(r,prop,{from,to:from+width,want:korean?['char','stock','fryer','range','sink','fridge']:['stock','fryer','range','prep','sink','fridge'],
      order:['sink','stock','fryer','range','char','prep','fridge'],deep:.719});
  }else{
    const tray=r.add(0,r.depth-.172,r.width-.341,.337,.883,r.finish.wood);
    tray.buffet=true;
    onTop(r,prop,'riceCooker',-.707,r.depth-.22,.883,[0,-1],['steam']);
  }
  if(!short && length-run>.672)onTop(r,prop,'riceCooker',...place(begin+.288,.021),1.05,face,[]);
  const chef=r.people[0];
  [chef.a,chef.b]=place(here+.293,.738);
}

// A cafe makes everything at its bar: the machine, a brewer for drip, a toaster for what is eaten warm.
function cafeKitchen(r,prop) {
  const bar=r.things.find(t=>t.solid && !t.shape && Math.abs(t.w-.64)<.01 && t.h===1.01);
  if(!bar)return;
  bar.face=[1,0];
  const up=1.045, machine=r.things.find(t=>['espresso','blenders','teaSealer','teaWhisk'].includes(t.shape)), glass=r.things.find(t=>t.shape==='showcase');
  const jobsByMachine={espresso:['espresso'],blenders:['blender','fountain'],
    teaSealer:['fountain','blender','brew'],teaWhisk:['brew','espresso','blender']};
  if(machine)for(const job of jobsByMachine[machine.shape])station(r,job,machine,{top:up});
  if(glass)station(r,'case',glass,{top:up+.05});
  // Where the appliances still fit, leave a full forearm of space
  // beside the till for a drink. Kiosks keep the single pickup lane.
  const run=machine?.shape==='espresso'?1.11:.5;
  const clearance=freeStretch(r,bar,run,true,.48)!=null?.48:0;
  for(const [shape,jobs] of [['toaster',['oven','flat']],[machine?.shape==='espresso'?'coffeeBrewer':null,['brew']]]){
    if(!shape)continue;
    const at=freeStretch(r,bar,shape==='toaster'?.5:.55,true,clearance);
    if(at!=null)onTop(r,prop,shape,bar.a-.04,at,up,[-1,0],jobs);
  }
  if(machine?.shape==='espresso')station(r,'brew',machine,{top:up});
  const cup=r.things.find(t=>t.shape==='cup' && t.more?.pickup);
  station(r,'pass',bar,{b:cup?cup.b-.3:bar.b,top:up});station(r,'board',bar,{b:cup?cup.b-.3:bar.b,top:up});
}

// Where things are baked, fried, boiled or scooped behind the case.
const BAKE_LINES={bakery:['bake','mixer','prep'],donuts:['donuts','mixer','bake'],bagels:['kettle','bake','prep'],icecream:['dip','soft']};
function bakeKitchen(r,prop) {
  const f=r.finish,{a,b,face:[da,db],span,sideBar}=f.bar;
  const counter=r.things.find(t=>t.counter==='pastry');
  const face=counter.face,kind=r.place.kind;
  const place=(u,v=.095)=>[a+db*u+da*v,b-da*u+db*v];
  const mark=(u,v)=>{
    const [a,b]=place(u,v);
    return {a,b};
  };
  // Keep the glass visible from the street and the back edge clear for
  // service. A scoop, toaster and payment terminal never share a mark.
  const far=-span/2;
  const pass=span/2-.988;
  // Each parlour uses the far end of the counter for its own drinks.
  // Keep even the shortest case clear at the till and pick-up end.
  const coffee=f.bakery==='gelato';
  const wellStart=(coffee || f.fountain) ? .855 : .538;
  const wellLength=Math.min(span-wellStart-1.442,1.872);
  const equipmentEnd=f.ice?far+wellStart+wellLength:f.bagels&&span>3.347?far+1.146:far+.611;
  const board=Math.min(pass,equipmentEnd+.399);
  const top=counter.h;
  station(r,'case',counter,{...mark(board),top:top+.012});
  station(r,'board',counter,{...mark(board,0),top:top+.001});
  station(r,'pass',counter,{...mark(pass,.026),top:top+.002});
  const left=pass-equipmentEnd;
  r.kitchen.pickup=[mark(pass,.026)];
  if(left>1.07)r.kitchen.pickup.push(mark(pass-.467,.026));
  if(!f.ice){
    onTop(r,prop,'coffeeBrewer',...place(far+.361,.051),top,face,['brew','espresso','fountain']);
    if(f.bagels&&span>3.347)onTop(r,prop,'toaster',...place(far+.921,.059),top,face,['flat']);
  }else{
    if(coffee){
      onTop(r,prop,'espresso',...place(far+.423,.042),top,face,['espresso','brew'],[.733,.492,.56]);
    }else{
      onTop(r,prop,'shakeMixer',...place(far+(f.fountain?.19:.26),.042),top,face,['blender']);
      if(f.fountain)onTop(r,prop,'sodaFountain',...place(far+.597,.042),top,face,['fountain'],[.431,.468,.624]);
    }
    // Work from a cold well set into the top of the display unit. The
    // marked centre is also used by the server's hand motion.
    const length=wellLength,mid=far+wellStart+length/2;
    const [x,z]=place(mid,-.016);
    const count=2*Math.max(1,Math.round(length/.44)),pitch=(length-.036)/count;
    const pans=Array.from({length:count},(_,i)=>{
      const u=(i+.5-count/2)*pitch;
      const flavor=i===count/2-1?'vanilla':i===count/2?'berry':null;
      return {u,span:pitch-.022,flavor,...mark(mid+u,.161)};
    });
    prop('gelatoWell',x,z,sideBar?.543:length,sideBar?length:.543,.064,f.top,{face,y:top,solid:false,pans});
    station(r,'scoop',r.things.at(-1),{top:top+.054});
  }
  if(!f.short){
    const to=Math.min(...r.things.filter(t=>t.shape==='breadrack').map(t=>t.a-t.w/2-.022),r.half-.066);
    const want=f.bakery==='hearth'?['bake','kettle','prep']:BAKE_LINES[kind]||BAKE_LINES.bakery;
    line(r,prop,{from:-r.half+.065,to,want,deep:.741});
  }
}

// A bar that serves food fries and grills it in a corner at the back.
function barKitchen(r,prop) {
  const bar=r.things.find(t=>t.shape==='serviceDesk'), taps=r.things.find(t=>t.shape==='draftTaps');
  if(!bar || r.place.kind==='club')return;
  if(taps)for(const job of ['bar','fountain','brew'])station(r,job,taps,{top:1.06});
  // Four metres is not room for stools at the bar and booths opposite them.
  if(r.width<4.7)for(const table of r.things.filter(t=>t.shape==='table'))clearTable(r,table);
  station(r,'pass',bar,{b:bar.b+bar.d/2-.5,a:bar.a+.05,top:1.06});station(r,'board',bar,{b:bar.b+bar.d/2-.9,a:bar.a-.05,top:1.06});
  if(r.depth<7 || r.width<5.4)return;
  const from=r.half-.14-1.5;
  clearFloor(r,from-.5,r.half,r.depth-2.3,r.depth);
  r.things=r.things.filter(t=>!(t.shape==='wallSconce' && t.a>0) && !(t.shape==='bottleShelf' && t.b>r.depth-.5 && t.a+t.w/2>from-.1));
  const placed=line(r,prop,{from,to:r.half-.14,want:['flat','fryer'],order:['fryer','flat'],deep:.72});
  if(placed.length)cookAt(r,(placed[0].from+placed.at(-1).to)/2,r.depth-1.4,0,1);
}

const FIT={diner:(r,p)=>diningKitchen(r,p,false),fine:(r,p)=>diningKitchen(r,p,true),takeout:counterKitchen,steamtable:counterKitchen,
  pizza:pizzaKitchen,halal:counterKitchen,sushi:sushiKitchen,coffee:cafeKitchen,bakery:bakeKitchen,bar:barKitchen};
/** Give a furnished eating place the kitchen its kind of food is cooked in. */
export function fitKitchen(r,prop,style) {
  const fit=FIT[style];
  if(!fit)return;
  fit(r,prop);
  const cooks=r.people.filter(p=>p.role==='cook');
  // Whoever leads the line is first on the staff list: the room's cook.
  if(cooks.length && r.people[0].role!=='cook' && ['diner','fine'].includes(style))r.people=[cooks[0],...r.people.filter(p=>p!==cooks[0])];
}
