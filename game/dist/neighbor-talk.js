// Two-turn conversations available without a server. Give the player a
// question grounded in the person they're looking at and in the last line.
const shifts={
  Chef:['I run the hot side. The trick is getting six plates to land at the window together.','What’s the hardest thing to time?','The person who waits until the plates are up to tell us they’re allergic to something.'],
  Cook:['I work the grill. You can tell what time it is by what people order.','What gives the time away?','First egg sandwich with hot sauce means the overnight guys just got off.'],
  Cashier:['I work the register here. I know half the block by what they buy.','Do you know their names?','A few. There’s a man I’ve called Two Lemons for a year. At this point I’m scared to ask.'],
  Barista:['I make coffee here. I can hear when the milk is ready, even over the grinder.','What does it sound like?','Like tearing paper at first. Then it gets quiet. Right there, stop.'],
  Server:['I wait tables. I’ve got a whole little map of who wants to chat and who wants their check.','Which kind of table am I?','You asked a server about their day. You’re a chat. I like a chat.'],
  Bartender:['I work this bar. I’m good at remembering faces. The names come back with the order.','What’s an order you remember?','Club soda, three cherries, no ice. Every Friday. She mails me a card on my birthday.'],
  Barber:['I cut hair here. The real skill is knowing when to put the mirror down and listen.','Ever get asked for advice?','A guy once asked if he should propose. I said yes. Now I cut his kid’s hair.'],
  DJ:['I’m playing tonight. You can tell a lot about a room by who’s tapping a foot.','How do you get a room moving?','Watch the person who got dragged here. Get them smiling and the rest takes care of itself.'],
  Staff:['I work here. The people who come in every day are my favorite part.','Who’s your favorite regular?','There’s a lady who brings me yesterday’s crossword, with the last square left for me.'],
};
const jobs=[
  ['I do sound for small theaters. I spend a lot of time finding out which cable somebody stepped on.','Ever had a show go wrong?','A radio mic picked up the pizza place next door. Three actors stayed perfectly serious through a whole delivery order.'],
  ['I do alterations. Pants hems mostly, and a lot of panic two days before a wedding.','What’s the strangest thing you’ve fixed?','A velvet suit for a dog. The dog came in for two fittings. Excellent manners.'],
  ['I drive a delivery van. I know which buildings number the back entrance differently.','Which delivery do you remember?','An upright bass. Five flights up. The guy played me a song while I caught my breath.'],
  ['I work the desk at a hotel. I get more questions about breakfast than I do about the rooms.','Any good questions?','A guest asked if we could arrange for the sun to come up on their side of the building.'],
  ['I paint apartments between tenants. I see a lot of little pencil marks where kids grew up.','Do you paint over the marks?','I take a picture for the family if I can. Sometimes a parent comes by for the strip of molding.'],
  ['I take care of the plants in office lobbies. Three mornings a week it’s just me and the security guard.','Do the plants ever go home with you?','My kitchen is a recovery room for ferns. I eat standing up.'],
  ['I’m between jobs. I help a friend with their weekend market stall.','What do you sell there?','Old maps and postcards. Half the fun is watching people try to find their own building.'],
  ['I help a photographer with lights. Mostly I carry sandbags and try to look like I know where the sun’s going.','Do you take photos too?','Mostly people waiting at crosswalks. Everybody’s face changes the second the light turns.'],
];
const roots=[
  ['I grew up in Queens, in Jackson Heights.','What do you miss about Jackson Heights?','My aunt knew every kid on the block. You’d get home and she already knew why you were late.'],
  ['Sunset Park. Brooklyn. I used to race my brother up the hill.','Who usually won the race?','Me, until he figured out I’d stop to pet every dog. Then he started picking the route.'],
  ['I’m from the Bronx. My folks still live in Kingsbridge.','Do you get back to Kingsbridge much?','Most Sundays. My father calls to ask if I’m hungry when I’m still on the train.'],
  ['I grew up on the Lower East Side. We had a fire escape just wide enough for two chairs.','What could you see from up there?','Our neighbors’ TV. We watched half a summer of baseball with the sound off.'],
  ['Staten Island. I did a lot of homework on the ferry.','Could you concentrate on the ferry?','I got pretty good at finishing an essay between the horns. I still write better when I’m moving.'],
  ['Washington Heights. The first place I lived on my own was three doors down from my mother.','Did she give you any space?','She had a key. I’d come home and my kitchen towels had been folded into little triangles.'],
  ['I grew up outside the city. First place here was a room in Astoria.','How was that first apartment?','I could stir the soup from bed. I still miss that apartment.'],
  ['Brooklyn, down near Brighton Beach. Winter’s my favorite time there.','Why winter at the beach?','You can walk a long way with just the gulls for company. Then you find somewhere warm and get tea.'],
];
const breaks={
  Rider:['I’m on my way across town. I gave myself an extra half hour.','What are you doing with the extra time?','Listening to a whole record. I used to skip straight to the singles.'],
  Shopper:['Trying to decide whether I need what I came in for.','What were you looking for?','A present. Every time I get close to deciding, I think of something funnier.'],
  Guest:['I’m taking a little time for myself. I’ve been looking forward to sitting down all morning.','Do you come here often?','Enough that I know which chair wobbles. I like this spot.'],
  Neighbor:['Resting my feet a minute. There’s always something to see if you sit still.','Seen anything good today?','Two strangers trying to get a mirror into a cab. Three more people stopped to supervise.'],
};
const clean=text=>text.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim().replace(/^(?:hey |so |yo |listen |wait |ok |okay |man |bro )+/,'');
function details(ctx){
  const seed=ctx.character.seed>>>0;
  const shift=shifts[ctx.title];
  const job=shift||jobs[(seed>>>6)%jobs.length];
  const rootsHere=roots[(seed>>>13)%roots.length];
  const story=ctx.identity.story;
  const meeting=ctx.meeting && [ctx.meeting==='coffee'?'I’m here for coffee with you. I’ve been saving up a question.':
    ctx.meeting==='date'?'I thought we were on a date. Did I get the wrong idea?':'I’m here to see you. Glad we got a chance.',
    'What’s on your mind?','What would we do if we both had tomorrow off? I keep thinking about a long walk by the water.'];
  const now=meeting||shift||breaks[ctx.title]||[story[0]+' '+story[1],story[2],story[3]];
  return {job,roots:rootsHere,now,shift};
}

export function neighborQuestion(ctx){
  if(ctx.special==='tension')return 'Why are you upset with me?';
  if(ctx.special)return null;
  const {job,now,roots,shift}=details(ctx);
  const used=ctx.entry?.rows||[];
  return [[now,shift?'How’s your shift going?':'What are you doing here?'],
    [roots,'Are you from around here?'],[job,'What do you do for work?']]
    .find(([part])=>!used.some(r=>r.who==='them' && (r.text===part[0] || r.text===part[2])))?.[1];
}

export function disagreement(state){
  const line={
    attack:'You hit me. I’m still trying to understand why.',
    shot:'You shot me. Don’t ask me to act like nothing happened.',
    threat:'You threatened me. I need to know you heard me when I said stop.',
    steal:'You took my wallet. I had to go home and start canceling cards.',
    neglect:'I made time for you and spent it watching you scroll.',
    collision:'You hit me with a vehicle. I’m still shaken up.',
    insult:'It was what you said to me. I didn’t deserve that.',
  }[state.breach];
  if(state.tension)return line||'I’m still thinking about the way you spoke to me.';
  return state.trust<3?'I heard your apology. It takes a little longer to feel comfortable again.':'We’re all right. Did something happen?';
}

export function neighborTurn(ctx,text){
  const s=clean(text), {state,entry,character}=ctx;
  const say=words=>({text:words,event:'ordinary'});
  if(/^(?:why (?:are you|you|r u) (?:so )?(?:mad|angry|upset|annoyed|scared)(?: (?:with|at|of) me)?|what did i do(?: wrong)?|are you (?:still )?(?:mad at me|upset)|do you trust me|why dont you trust me)$/.test(s)){
    if(s==='do you trust me' && !state.tension && state.trust>=3)return say(state.trust>=7?'Yeah. You’ve shown up when it counts.':state.trust>=5?'I do. I like that you remember the things I tell you.':'I’m still getting to know you. Give it time.');
    return say(disagreement(state));
  }
  if(/^(?:do you remember me|remember me|have we met(?: before)?|do (?:we know each other|you know me))$/.test(s)){
    if(state.tension || state.trust<3)return say(disagreement(state));
    if(state.lastPlace)return say('Of course. Last time we got together was at '+state.lastPlace+'.');
    if(entry?.playerName)return say('Yeah, '+entry.playerName+'. Good to see you.');
    if(state.lastChange==='gift')return say('Yeah. You shared what you had with me. I appreciated that.');
    if(state.married)return say('I remember promising you the last seat. We’re married.');
    if(state.dating)return say('You’re the person I’m seeing. I should hope so.');
    if(entry?.news || ['listen','follow'].includes(state.lastChange))return say('I remember you. You actually stuck around to hear the end of my story.');
    return say(entry?.rows.some(r=>r.who==='me') || state.closeness>=3?'Yeah, we talked a little.':'I don’t think we’ve met. I’m '+ctx.identity.name+'.');
  }
  if(/^(?:thanks|thank you|thanks a lot|appreciate it|cheers|good looking out)$/.test(s))
    return say(state.tension?'Okay. Take care.':['Sure thing.','Of course.','Anytime.'][character.warmth]);
  if(/^(?:bye|goodbye|see (?:ya|you)(?: later| around)?|take care|have a good (?:day|one|night))$/.test(s))
    return say(state.tension?'All right.':state.dating?'Text me when you get home.':['Later.','Take it easy.','See you around!'][character.sociability]);
  const topics=details(ctx);
  const last=entry?.rows.findLast(row=>row.who==='them')?.text;
  for(const part of [topics.job,topics.roots,topics.now]){
    if(last===part[0] && (s===clean(part[1]) || /^(?:tell me more|really|and then|go on|how come|why|what happened next)$/.test(s)))
      return {text:part[2],event:'connection',cue:'listen'};
  }
  let part;
  if(/^(?:(?:what|which) (?:is your job|do you do(?: for (?:work|a living))?|do you do here|kind of work do you do)|whats your job|do you work here|where do you work|hows (?:your|the) shift(?: going)?)$/.test(s))part=topics.job;
  if(/^(?:where (?:are you|you) (?:originally )?from|where did you grow up|(?:are )?you from (?:here|around here|new york|the city)|are you a local)$/.test(s))part=topics.roots;
  if(/^(?:(?:what (?:are you|you) (?:up to|doing)|what brings you)(?: here| today)?|(?:do )?you come here (?:often|a lot))$/.test(s))part=topics.now;
  if(!part)return null;
  if(state.tension>=2 || state.trust<2 && part===topics.roots)return say('I’d rather keep that to myself for now.');
  if(!topics.shift && (s==='do you work here' || s.startsWith('hows ')))return say('I’m off the clock. '+topics.job[0]);
  if(entry?.rows.some(r=>r.who==='them' && r.text===part[2]))return say(part===topics.job?'Same job as last time. '+part[0]:part===topics.roots?'Same answer. '+part[0]:part[0]);
  return {text:part[0],followUp:part[1],topic:true,event:'ordinary'};
}
