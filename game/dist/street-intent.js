// Resolve only places the character can actually point out. The street index
// contains local shops. The court and transit lists cover the whole city.
const destinations=[
  [/\b(?:basketball|hoops|shoot around|pickup game)\b/i,'basketball'],
  [/\b(?:soccer|football pitch)\b/i,'soccer'],
  [/\b(?:subway|train|station|metro)\b/i,'subway'],
  [/\b(?:records?|vinyl|record shop)\b/i,'music'],
  [/\b(?:library|libraries|borrow a book)\b/i,'library'],
  [/\b(?:books?|bookshops?|bookstores?)\b/i,'books'],
  [/\b(?:barbers?|barbershop|haircut)\b/i,'barber'],
  [/\b(?:hotel|room for the night|stay tonight)\b/i,'hotel'],
  [/\b(?:pizza|slice|pizzeria)\b/i,'pizza'],
  [/\b(?:bagels?)\b/i,'bagels'],
  [/\b(?:bakery|bakeries|pastry|pastries)\b/i,'bakery'],
  [/\b(?:bodega|deli)\b/i,'bodega'],
  [/\b(?:bars?|pub|drinks?|cocktails?)\b/i,'bar'],
  [/\b(?:coffee|espresso|latte|cafes?)\b/i,'coffee'],
  [/\b(?:eat|lunch|dinner|breakfast|food|restaurants?|bite)\b/i,'food'],
];
function destination(text){
  const normalized=text.normalize('NFD').replace(/\p{M}/gu,'');
  return destinations.find(([pattern])=>pattern.test(normalized))?.[1];
}
export function asksForPlace(text) {
  return /\b(?:where|close by|near(?:by|est)?|closest|recommend|directions|show me|somewhere|around here|point me|how (?:do|can) (?:i|we) get to)\b/i.test(text) &&
    !!(destination(text) || /\b(?:places?|nearby|map)\b/i.test(text));
}

export function talkDestination({x,z},request,{courts,subway,places,open,nameOf}){
  const kind=destination(request);
  const distance=p=>Math.hypot(p.x-x,p.z-z);
  if(kind==='subway'){
    const entry=subway?.entrancesNear(x,z,1500)[0];
    if(!entry)return null;
    const {station}=entry;
    return {x:entry.x,z:entry.z,name:station.name,kind,lines:station.routes};
  }
  if(kind==='basketball' || kind==='soccer'){
    let chosen=null,range=1500;
    for(const court of courts??[])if(court.sport===kind){
      const d=distance(court);
      if(d<range){range=d;chosen=court;}
    }
    if(!chosen)return null;
    const label=kind==='basketball'?'Basketball court':'Soccer field';
    return {x:chosen.x,z:chosen.z,name:chosen.park || label,kind};
  }
  let best=null,range=Infinity;
  for(const spot of places?.near(x,z,kind?425:250)??[]){
    if(!open(spot))continue;
    if(kind==='food'){
      if(!['dining','food','cafe'].includes(spot.group))continue;
    }else if(kind && kind!==spot.kind && kind!==spot.group)continue;
    const d=distance(spot);
    if(d<range){range=d;best=spot;}
  }
  return best && {name:nameOf(best),x:best.x,z:best.z,kind};
}

export function placeFollowUp(place,text,person){
  if(!place || destination(text))return null;
  if(/\b(?:how far|how close|walking distance|is (?:it|that) far|far (?:away|from here))\b/i.test(text)){
    const metres=Math.hypot(place.x-person.x,place.z-person.z);
    if(!Number.isFinite(metres))return null;
    const miles=metres/1609.344;
    const detail=metres<16?'Right here.':miles<.16?'About '+Math.round(metres/.3048/25)*25+' feet from here.':
      'About '+miles.toFixed(1)+' miles in a straight line. The walk might be longer.';
    return {text:detail+' I can point it out on your map.',action:'map'};
  }
  if(/^(?:yeah|yes|sure|please|show me|that one|(?:can you )?(?:pin|mark|map) (?:it|that))\b/i.test(text))
    return {text:'Here, I’ll show you where '+place.name+' is on your map.',action:'map'};
  return null;
}

// Facts with exact answers can go straight to the player, including on a static host.
export function groundedTurn(facts,text) {
  if (/\b(?:remember|know|what(?:'s| is)|tell me)\b[^?]{0,30}\bmy name\b/i.test(text)) {
    return {text:facts.playerName ? `Of course, ${facts.playerName}. Good to see you.` : 'I don’t think you told me. What should I call you?',
      followUp:'How has your day been?',action:null};
  }
  if(facts.street && /\b(?:what|which) street (?:is this|are (?:we|i) on|am i on)\b/i.test(text))
    return {text:'You’re on '+facts.street+'.',action:null};
  if(facts.time && /\b(?:what time is it|got the time|have the time|tell me the time)\b/i.test(text)){
    const [hour,minute]=facts.time.split(':');
    return {text:'It’s '+(Number(hour)%12||12)+':'+minute+(Number(hour)>=12?' PM.':' AM.'),action:null};
  }
  if (asksForPlace(text)) {
    if(facts.nearby){
      const site=facts.nearby;
      const sport=facts.placeKind;
      if(sport==='basketball' || sport==='soccer'){
        const activity=sport==='basketball'?'shoot around':'kick a ball around';
        return {text:'Try '+site+'. People usually '+activity+' there. Want the pin?',action:'map'};
      }
      if(sport==='subway'){
        const lines=facts.lines?' for the '+facts.lines.split(' ').join(', '):'';
        return {text:'Head to '+site+lines+'. I can show you the entrance.',action:'map'};
      }
    }
    return facts.nearby ? {text:`There’s ${facts.nearby} close by. Want me to show you where it is?`,followUp:'Do you come here often?',action:'map'} :
      {text:'I don’t know a spot for that around here. I’d have to check the map myself.',followUp:'Do you spend much time on this block?',action:null};
  }
  return null;
}
