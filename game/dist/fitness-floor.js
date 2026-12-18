import {brandKey,placeName} from './places.js';

// Materials, equipment and circulation of the club's public floor.
const CLUBS = {
  gym:     { floor: '#444848', wall: '#d4d5ce', feature: '#3a4d50', ink: '#f1efdf', accent: '#de9b54', frame: '#53595a', entry: 'tile', title: '', line: 'STRENGTH   /   CONDITIONING' },
  planet:  { floor: '#424046', wall: '#dad6dd', feature: '#533182', ink: '#ffdd45', accent: '#ffcf27', frame: '#684093', entry: 'tile', title: 'planet fitness', line: 'CARDIO   /   STRENGTH' },
  equinox: { floor: '#333637', wall: '#b5b2aa', feature: '#232727', ink: '#f3f1ec', accent: '#b5a17c', frame: '#363a3b', entry: 'stone', title: 'EQUINOX', line: 'TRAINING FLOOR' },
  lifetime:{ floor: '#494540', wall: '#e0d9c8', feature: '#5d4638', ink: '#fff4e1', accent: '#bea17a', frame: '#514d46', entry: 'wood', title: 'LIFE TIME', line: 'ATHLETIC CLUB' },
  boxing:  { floor: '#373f4a', wall:'#afb9c1', feature:'#233146', ink:'#f5ece1', accent:'#c34e38', frame:'#484752', entry:'tile', title:'', line:'BOXING CLUB' },
  strength:{ floor: '#3e4040', wall: '#b6b9b5', feature: '#283839', ink: '#f6efe0', accent: '#dd8154', frame: '#434f50', entry: 'stone', title: '', line: 'BARBELL CLUB' },
  cycling: { floor: '#393b3e', wall: '#777978', feature: '#2b3337', ink: '#faf5dc', accent: '#e9ae4e', frame: '#41474a', entry: 'tile', title: '', line: 'CYCLE STUDIO' },
  yoga:    { floor: '#c5a180', wall: '#eee6d9', feature: '#737e6e', ink: '#fbf5e7', accent: '#a9b09c', frame: '#7b9083', entry: 'wood', title: '', line: 'YOGA STUDIO' },
  pilates: { floor: '#b29071', wall: '#e9e3d7', feature: '#816e60', ink: '#fff5e4', accent: '#baa07f', frame: '#b18761', entry: 'wood', title: '', line: 'PILATES STUDIO' },
};
const CHAINS = { 'planet-fitness': 'planet', 'equinox-fitness': 'equinox', 'life-time-fitness': 'lifetime' };
function clubOf(name) {
  const chain = CHAINS[brandKey(name)];
  if (chain) return chain;
  if (/box(?:ing|e)\b|fight club|ufc gym|muay thai|\bmma\b/i.test(name))return 'boxing';
  if (/barbell|power\s?lifting|weight\s?lifting|strength|powerhouse gym|crossfit/i.test(name)) return 'strength';
  if (/pilates|solidcore|club lagree/i.test(name)) return 'pilates';
  if (/yoga/i.test(name)) return 'yoga';
  if (/soulcycle|cyclebar|\b(?:cycling|spin studio)\b/i.test(name)) return 'cycling';
  return 'gym';
}

// Clear the full width of the rear landing on both floors. Equipment is
// laid out in bays with access from the centre, including the short walls
// beside the desk and the two sides of a reformer.
function trainingBays(r,prop,design,club,zone){
  const {half,depth:d,width:w,venue}=r;
  const {frame,feature,accent}=design;
  const left=-half+1.09,right=half-1.09;
  const loft=venue?.level===1;
  const end=d-(venue?1.78:1.53);
  const quiet=['yoga','pilates','mobility'].includes(zone);
  const studio=quiet || zone==='cycling';
  const rack=(shape,a,b,width,depth,height,color=frame,face=[0,-1])=>
    prop(shape,a,b,width,depth,height,color,{face,accent});
  const station=(shape,a,b)=>{
    const [width,depth,height]={
      treadmill:[.91,1.88,1.47],spinBike:[.56,1.15,1.17],
      reformer:[.77,2.06,.72],exerciseMat:[.77,1.87,.14],
      weightBench:[.54,1.53,.67],barbellRack:[1.84,1.42,2.3],
      cableStation:[1.83,1.05,2.23],heavyBag:[.64,.64,3.065]
    }[shape];
    prop(shape,a,b,width,depth,height,shape==='exerciseMat'?feature:shape==='weightBench'?'#372e2a':frame,
      {accent,solid:shape!=='exerciseMat',training:true});
  };
  const towels=(a,b)=>rack('towelShelf',a,b,1.36,.52,1.5,quiet?'#a78765':'#5b6664');
  const lockers=(a,b)=>rack('gymLockers',a,b,1.52,.56,2.13,feature);
  function weights(b){
    rack('dumbbells',-half+.43,b,.73,1.8,.98,frame,[1,0]);
    if(w>=7)station('weightBench',-half+2.21,b);
  }

  // Dry changing alcove beside the return. The towel cubbies and bottle
  // filler face into the cross aisle, away from the two flights.
  if(venue){
    if(loft || club==='lifetime')towels(left,d-.35);
    else lockers(left,d-.36);
    if(w>6.5)rack('gymFiller',left+1.31,d-.35,.7,.51,1.62,frame);
  }
  if(studio){
    if(loft){
      lockers(left,.58);
      towels(right,.58);
    }else{
      station(zone==='cycling'?'spinBike':zone==='pilates'?'reformer':'exerciseMat',right,1.54);
    }
    const pitch=zone==='cycling'?1.86:2.81;
    const from=loft?2.66:3.97;
    for(let i=0,b=from;b<=end-1.05;i++,b+=pitch){
      for(const lane of [left,right]){
        const shape=zone==='cycling'?'spinBike':
          zone==='pilates'?'reformer':zone==='mobility' && lane===right && i===0?'reformer':'exerciseMat';
        station(shape,lane,b);
      }
    }
    if(!venue)towels(left,d-.34);
    return;
  }
  if(zone==='strength'){
    station('barbellRack',right,1.49);
    if(loft)station('cableStation',left,1.22);
    for(let i=0,b=4.16;b<=end-1;i++,b+=3.03){
      if(i%2===0)weights(b);
      else station('weightBench',left,b);
      station(['weightBench','barbellRack','exerciseMat','heavyBag'][i%4],right,b);
    }
    if(!loft && !venue)station('cableStation',left,d-.61);
    return;
  }
  if(zone==='boxing'){
    if(loft)weights(1.37);
    station('heavyBag',right,1.86);
    for(let i=0,b=4.29;b<end-1;i++,b+=2.81){
      station(i%2?'spinBike':'exerciseMat',left,b);
      station(i%2?'heavyBag':'barbellRack',right,b);
    }
    return;
  }
  const lounge=club==='lifetime';
  if(lounge)r.seat(left,1.3,0,1,0,'#b19571',1.41,.61);
  else station('treadmill',right,1.54);
  if(loft)station('spinBike',left,1.32);
  for(let i=0,b=4.22;b<end-.98;i++,b+=2.72){
    if(lounge){
      station(i%2?'treadmill':'spinBike',left,b);
      station(i%2?'exerciseMat':'reformer',right,b);
      continue;
    }
    station(i%3===2?'spinBike':'treadmill',right,b);
    if(club==='planet' && w>=7)station('treadmill',right-1.25,b);
    if(i===0 || zone==='mixed' && i===3)weights(b);
    else if(zone==='mixed' && i===2)station('barbellRack',left,b);
    else station(i%2?'spinBike':'exerciseMat',left,b);
  }
  if(!venue){
    if(lounge)towels(right,d-.34);
    rack('cableStation',left,d-.61,1.79,1,2.19);
  }
}

const levels={
  cycling:['cycling','mobility'],pilates:['pilates','mobility'],yoga:['yoga','pilates'],
  strength:['strength','boxing'],boxing:['boxing','strength'],lifetime:['cardio','strength'],
};
const districts={
  cycling:['Cycle studio','RIDE','INTERVALS'],pilates:['Reformer studio','SPRINGS','PILATES'],
  yoga:['Yoga studio','FLOW','BALANCE'],mobility:['Mat studio','MOBILITY','CORE'],
  strength:['Weight room','FREE WEIGHTS','RACKS'],boxing:['Fight room','CONDITIONING','BOXING'],
  cardio:['Cardio floor','CYCLE','RUN'],mixed:['Training floor','STRENGTH','CARDIO']
};

export function gym(r, prop) {
  const name = placeName(r.place), club = Object.hasOwn(CLUBS,r.place.discipline) ? r.place.discipline : clubOf(r.place.registeredName ?? name), design = r.place.registeredName !== undefined && CHAINS[brandKey(r.place.registeredName)]
    ? { ...CLUBS[club], feature:'#295d55', wall:'#d6daca', ink:'#fff5da', accent:'#d68156', frame:'#516961' }
    : CLUBS[club];
  const lounge = club === 'lifetime', dark = club === 'equinox', studio = ['yoga', 'pilates', 'cycling'].includes(club);
  const narrow=r.width<4.8;
  const side = lounge ? 1 : -1, desk = side * (r.half - (narrow?.73:.93));
  r.wall = design.wall; r.floor = design.floor;
  r.light = { color: lounge || studio ? 0xffead4 : 0xf2f4ff, power: 72,
    ceiling: dark || club === 'cycling' ? '#383b3b' : '#dedcd4', strip: lounge || club === 'pilates' ? '#fff0ce' : '#fff9ed' };
  r.finish = { floor: studio && club !== 'cycling' ? 'wood' : 'rubber', entry: design.entry, entryDepth: lounge ? 3.2 : 2.3,
    feature: design.feature, ink: design.ink, accent: design.accent, title: r.place.registeredName !== undefined ? name : design.title || name, line: design.line,
    slats: lounge || club === 'pilates', mirror: false,
    zones: club === 'strength' ? ['FREE WEIGHTS', 'LIFTING PLATFORMS'] : lounge ? ['CYCLE', 'PILATES'] : studio ? ['CHECK-IN', design.line] : ['STRENGTH', 'CARDIO'] };

  const types=levels[club]||['cardio','strength'];
  if(r.venue){
    r.venue.types=types;
    r.venue.titles=types.map(id=>districts[id][0]);
  }
  const upper=!!r.venue?.level,full=!!r.venue||r.depth>13 && r.width>=5.2;
  const zone=r.venue?types[r.venue.level]:studio||club==='strength'||club==='boxing'?club:'mixed';
  r.finish.fitness={club,zone,level:upper?1:0};
  if(full){
    r.finish.zones=districts[zone].slice(1);
    r.finish.line=districts[zone][0].toUpperCase();
    if(upper){
      r.finish.entryDepth=0;
      r.finish.floor=['mobility','pilates','yoga'].includes(zone)?'wood':'rubber';
      r.finish.title=zone==='strength'?'LIFT':zone==='mobility'?'RESET':zone==='boxing'?'ROUND TWO':'FLOW';
      return trainingBays(r,prop,design,club,zone);
    }
  }
  // The check-in desk opens straight onto the central aisle. Its slats and
  // reader face the door, with the staff member on the other side.
  r.add(desk, 1.38, Math.min(narrow?1.12:1.53,2*(Math.abs(desk)-.48)), .69, .99, design.feature);
  r.staff(desk, 2.09, 0, -1);
  for (let i = -3; i <= 3; i++) r.add(desk + i * .18, 1.024, .048, .022, .69, lounge ? '#a38162' : design.frame, .19, false);
  r.add(desk, 1.017, 1.39, .026, .038, design.accent, .87, false);
  r.add(desk - side * .53, 1.27, .16, .19, .045, '#3b4143', 1.0, false);

  if(full)return trainingBays(r,prop,design,club,zone);
  if(club==='boxing'){
    prop('heavyBag',r.half-.83,1.53,.64,.64,3.065,design.frame,{accent:design.accent});
    for(let b=4;b<r.depth-1;b+=2.8){
      prop('exerciseMat',desk,b,.72,1.8,.14,design.feature,{solid:false});
      prop('heavyBag',r.half-.87,b,.64,.64,3.065,design.frame,{accent:design.accent});
    }
    return;
  }
  // Keep the opposite window active even in the smallest footprint.
  const windowA = -side * (r.half - (narrow && club!=='strength' && !lounge?.65:.89));
  const machine = (shape, a, b) => {
    const [w, d, h] = { treadmill: [.91, 1.88, 1.47], spinBike: [.54, 1.12, 1.17],
      reformer: [.72, 2.02, .72], exerciseMat: [.68, 1.68, .14] }[shape];
    prop(shape, a, b, w, d, h, design.frame, { accent: design.accent, solid: shape !== 'exerciseMat' });
  };
  if (club === 'strength') {
    prop('barbellRack', windowA, 1.34, Math.min(1.6,r.width/2-.52), 1.2, 2.12, design.frame, { accent:design.accent });
    if(r.depth<4)prop('dumbbells',-r.half+.42,r.depth-.625,.65,1.09,.94,design.frame,{face:[1,0]});
    else prop('dumbbells', desk, r.depth-.40, 1.46,.60,.94,design.frame);
    for (let b=3.7; b<r.depth-.9; b+=2.35) {
      prop('weightBench',windowA,b,.46,1.42,.67,'#67463c');
      if (b<r.depth-2.4) prop('dumbbells',desk,b,1.44,.62,.94,design.frame);
    }
    return;
  }
  if (lounge) {
    r.seat(windowA, 1.28, 0, 1, 0, '#ad9578', 1.24, .60);
    if (r.depth >= 5) prop('planter', -r.half + .44, 2.22, .60, .60, 1.43, '#998674');
    if (r.depth < 5.2) machine('spinBike', windowA, 2.53);
    prop('towelShelf', r.half - .82, r.depth - .32, 1.36, .52, 1.53, '#967654');
  } else {
    machine(club === 'pilates' ? 'reformer' : club === 'yoga' ? 'exerciseMat' : club === 'cycling' ? 'spinBike' : 'treadmill', windowA, 1.53);
  }

  if (studio) {
    const equipment = { cycling: 'spinBike', yoga: 'exerciseMat', pilates: 'reformer' }[club];
    const pitch = club === 'cycling' ? 1.6 : 2.4;
    for (let b = 3.75; b < r.depth - 1.58; b += pitch) {
      for (const lane of [-1, 1]) machine(equipment, lane * (r.half - 1.0), b);
    }
    prop('towelShelf', -r.half + .80, r.depth - .29, 1.31, .50, 1.53, '#93775e');
    return;
  }

  if (lounge) {
    // The lounge gives way to a wood-framed studio on one side and cardio
    // facing the training floor on the other.
    for (let b = 3.86; b <= r.depth - 1.66; b += 2.65) {
      machine('reformer', r.half - .98, b);
      machine('spinBike', -r.half + .93, b);
    }
  } else if (dark) {
    for (let b = 4.15; b <= r.depth - 1.05; b += 2.35) {
      if (b < r.depth - 2.87) {
        prop('dumbbells', -r.half + .42, b, .69, 1.78, .99, design.frame, { face: [1, 0] });
        if (r.width >= 6) prop('weightBench', -r.half + 2.16, b, .43, 1.38, .66, '#373b3b');
      }
      machine('treadmill', windowA, b);
    }
    if (r.depth>=4) prop('cableStation', -r.half + .95, r.depth - .58, Math.min(1.68,r.width-2.68), .94, 2.15, design.frame, { accent: design.accent });
  } else {
    // Cardio in paired lanes at Planet Fitness, a single lane at smaller clubs.
    for (let b = 4.22; b < r.depth - 1.05; b += 2.72) {
      machine('treadmill', windowA, b);
      if (club === 'planet' && r.width >= 6.8) machine('treadmill', windowA - 1.18, b);
    }
    if (r.depth>=4) prop('cableStation', -r.half + .95, r.depth - .57, Math.min(1.64,r.width-2.68), .94, 2.18, design.frame, { accent: design.accent });
    for (let b = 3.65; b < r.depth - 2.82; b += 2.25)
      prop('dumbbells', -r.half + .44, b, .70, 1.7, 1.02, design.frame, { face: [1, 0] });
  }
}
