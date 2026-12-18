import {roomLocal} from './room.js';

// Each row is one situation. Openers stand alone, and every follow-up in its row
// can follow any opener. Keep both short enough to hear while walking past.
const scene = (fallback, open, follow) => ({fallback, open:open.split('|'), follow:follow.split('|')});
export const situations = {
  brush: scene([21,22,23,24,25],
    "Oop, excuse me.|We picked the same side.|Pardon my elbow.|Didn't see you there.|Right past you here.|Little tight through here.|Sorry about the shoulder.|You going this way too?|Oh, my foot!|Let me squeeze past.|We doing the sidewalk dance?|My bad, I zigged.|Whoops, we traded lanes.|Sorry, that was my sleeve.|Here, let me get out of your way.|Are your toes okay?|My shoulder says hello.|I thought you were going left.|Little close there, huh?|Excuse the squeeze.|I barely missed your other shoe.|I should've looked up.|Did I catch your arm?|You all right there?|Sorry, I cut the corner.|We need turn signals for walking.|Pardon the close pass.|I'll scoot over.|Oof, that's a narrow gap.|You first, I insist.",
    "You go ahead.|All yours.|Everybody okay?|I'll take this side.|Plenty of room now.|Have a good one."),
  shove: scene([26,27,28,29,30],
    "Ow, my shoulder!|Where's the fire?|Hey, that actually hurt!|Nearly took me off my feet!|Easy on the elbows!|I felt that one.|You came straight through me!|Do I look like a revolving door?|My shoes almost stayed behind!|Whoa, give a person some warning!|I wasn't braced for that!|Did you even see me?|I need that arm, thanks!|You missed the gap by a whole person!|Look up before you take off!|Oh, right in the ribs!|This isn't a sprint final!|Wow, you can really throw a shoulder!|You about sent me into next week!|You could've gone around!|There's an easier way to get my attention!|Excuse you!|I nearly landed on my backside!|All that pavement and you picked me!|I was using that bit of sidewalk!|That knocked the breath out of me!|You clocked me pretty good!|Was I invisible just then?|My elbow would like a word!|You took me by surprise there!",
    "Take it easy.|Look up once in a while.|Let me catch my balance.|Give me a little space.|You could say excuse me.|I'm trying to walk here."),
  repeat: scene([31,32,33,34,35],
    "You clipped me already.|Oh, it's you again.|Same shoulder as last time!|We just did this.|There you go again.|Once was an accident.|You keep picking my side.|Didn't we just bump elbows?|You got the whole sidewalk.|How many chances do you need?|I moved over for you already.|Back in my personal space again?|Switch shoulders at least!|You circled back for that?|Okay, now I'm paying attention.|What did my elbow ever do to you?|We can't keep meeting like this.|I can recognize that elbow now.|You had time to go around.|I took a step aside for a reason.|I know the sidewalk's wider than this.|Can I finish a single step here?|You did see me the first time, right?|At this point I should charge a toll.|My shoes and I are getting tired of this.|You again, seriously?|Same two people, same square of pavement.|Didn't we sort this out already?|I'm running out of sides to move to.|I felt the first one just fine.",
    "Go around this time.|Enough already.|Walk ahead of me.|Let me get by.|I'd like some room.|Give it a rest."),
  fight: scene([5,6],
    "What's your problem?|Hands off me!|You got something to say?|Hold it right there.|We're done here.|Take a step back.|I saw that coming.|I'm standing right here.|You're in my face.|Don't put your hands on me.|Can you hear yourself?|That's enough out of you.",
    "Leave it alone.|Back up.|Give me space.|Walk away.|Let it go.|I'm serious."),
  cower: scene([16,20],
    "I can't move.|Please let me be.|I'm staying right here.|My legs are shaking.|Can somebody stay with me?|I just need a second.|I'm trying to breathe.|I don't want any trouble.|I can't look.|Is it safe yet?|I can hear my own heart.|Please don't come closer.",
    "Talk to me.|Give me a minute.|Please be careful.|Keep some distance.|I need room.|I'm scared."),
  held: scene([20,16],
    "My hands are up.|I'm keeping real still.|Okay, you can see my hands.|I hear you, okay?|I'm not reaching for anything.|I'll stay where I am.|Please lower that.|I'm listening.|I don't want anyone hurt.|I'm standing still.|You have my attention.|Easy, I hear you.",
    "Please stay calm.|Give me a second.|Take a breath.|Let me go home.|I'm scared right now.|There's no need for this."),
  // A gun in somebody's hand and nothing happening yet. Somebody with the nerve for it says so to their face.
  gunOut: scene([5,6],
    "Hey, put that away.|You can't carry that around here.|What do you need that for?|Put the gun down, man.|There are people out here, put it away.|Nobody wants to see that thing.|Are you out of your mind with that?|Holster that before somebody gets hurt.|You're scaring people with that.|Take that somewhere else.|Not on this block, put it away.|That had better not be loaded.",
    "I mean it.|Come on, now.|Think about it.|Do the right thing.|Not out here.|Be smart about this."),
  // The same gun, from somebody walking away from it: said to nobody, under their breath.
  uneasy: scene([20,16],
    "Nope, not today.|That's a gun.|Oh, I don't like that.|Let's not be near that.|I did not see anything.|Okay, time to go.|That's my cue to leave.|I'll take the long way.|That's not my business.|That guy has a gun out.|Something's not right over there.|I'm not sticking around for this.",
    "Just keep walking.|Don't look back.|Eyes forward.|Stay out of it.|Nice and easy.|Other side of the street."),
  // On the phone to the police about what they have just seen, loud enough to be heard doing it.
  calling: scene([18,19],
    "Yes, I need the police.|Hello, police, please.|I want to report a crime.|There's a man out here with a gun.|Somebody just got hurt out here.|You need to send someone right now.|I'm looking right at him.|Please hurry, he's still here.|I just watched the whole thing.|I can tell you what he looks like.|It happened right in front of me.|Send a car to this block.",
    "Yes, I'll hold.|I'm still here.|Right now, yes.|Please be quick.|I can see him.|On this street."),
  // Somebody who lives on the block seeing again the one who threatened, struck or shot them.
  remembers: scene([20,6],
    "Oh no, not you.|It's you again.|That's the one from before.|I know that face.|You stay away from me.|Don't come any closer to me.|I haven't forgotten you.|You're the one who did it.|Keep well away from me.|I'm not going near you.|I saw what you're like.|Not this one again.",
    "Leave me be.|Just keep walking.|I mean it.|Go on, go.|Stay over there.|Not again."),
  flee: scene([16,15],
    "I'm getting out of here!|Clear a path!|I need to get away!|I'm going the other way!|Let me through!|Keep moving!|I can't stay here!|I'm leaving right now!|Watch out behind you!|Come on, this way!|Get clear of here!|I need some room to run!",
    "Don't stop here!|Give people space!|Keep your head up!|Come away from there!|Watch your step!|Make some room!"),
  fire: scene([16,17],
    "That car's on fire!|There's smoke coming off the car!|Get away from that vehicle!|Careful by that car!|Everybody clear of the smoke!|There's a fire over there!|The car is burning!|Step away from the flames!|Look at the smoke!|Someone call the fire department!|Stay clear of that car!|There's smoke behind us!",
    "Move back!|Leave some room!|People need to get through!|Get clear!|Watch out!|Keep back!"),
  nearMiss: scene([15,16,17,20],
    "That mirror missed me by an inch!|Did you see me standing here?|Hey, use the brake!|That was my knee you almost hit!|I could touch your hood from here!|Whoa, too close!|Look where you're turning!|I had to jump back!|You're awfully close to my shoes!|That car came out of nowhere!|Slow down around people!|Hey, there's a human being here!",
    "Give us some room!|Eyes up!|Easy on the gas!|Let people pass!|Little more clearance next time!|What's the rush?"),
  crossing: scene([15,16,17],
    "We're still crossing!|There's a person in the crosswalk!|Give me time to get across!|Hold up, I'm halfway over!|Look at the stripes!|You see these two feet?|You can wait three seconds!|Let me reach the curb!|I'm still out here!|Leave the crossing clear!|I'm on foot over here!|Watch the crosswalk!",
    "Give us a second!|Slow down!|Look before you turn!|Take your time!|Eyes on the road!|I'll be out of your way!"),
  crash: scene([18,19],
    "Is everyone okay in there?|Did you hear that crunch?|Everybody all right?|I saw the impact.|Anybody need a hand?|That was a hard hit.|Can everyone get out okay?|I heard that from here.|Did anyone get hurt?|Someone check on the driver.|That sounded awful.|Do they need help over there?",
    "Give them some space.|Keep the street clear.|Take a breath.|Watch the traffic.|Careful around the cars.|Let's make some room."),
  injured: scene([18,19],
    "Can you hear me down there?|Somebody got hit!|Is that person breathing?|Can anyone call for help?|Hey, stay with us!|Someone check on them!|There's somebody on the ground!|Did anybody see what happened?|Are they awake?|Someone needs help over here!|Can they hear us?|Hey, somebody's hurt!",
    "Give them room.|Watch the road.|Don't crowd around.|Leave a path clear.|Stay close by.|Help's needed here."),
  followed: scene([6,20],
    "Are you trying to get my attention?|You headed somewhere behind me?|Can I help you with something?|I keep hearing your footsteps.|You need to ask me something?|Are we going to the same place?|You been behind me a while.|You looking for somebody?|I saw you back there earlier.|Everything okay back there?|You keep matching my pace.|Did you mean to catch up with me?",
    "You can pass me.|Go on ahead.|I'd like a little space.|I'll give you room.|You take the lead.|Let me walk a little."),
  chase: scene([7],
    "Police, stop!|Stop where you are!|Police, hold it!|I need you to stop!|Hold up right there!|Stop running!|That's far enough!|Stand still!|Police, stay put!|Stop right there!|Stay where I can see you!|Hold your position!",
    "Stay in sight!|Listen to me!|Easy now!|Keep still!|Look this way!|Stay right there!"),
  arrest: scene([8],
    "Keep your hands visible!|Show me both hands!|Hands where I can see them!|Keep your hands out!|Let me see your palms!|Keep those hands still!|Don't reach into your pockets!|Hold your hands up!|Keep both hands in view!|Show me your hands slowly!|I need to see your hands!|Leave your hands up!",
    "Stay calm.|Slowly now.|Listen carefully.|Keep looking at me.|Hold still.|Take your time."),
  greet: scene([0,4],
    "Hey there.|How's your day treating you?|What's going on?|Oh, hi there.|How's life on your end?|Hey, you doing okay?|Got a minute to chat?|How are things with you?|Hello there, stranger.|Hey, what's on your mind?|Good to see a friendly face.|You caught me between errands.",
    "What's new with you?|I've got a minute.|Nice to meet you.|How's the block treating you?|Glad you stopped.|It's good to talk."),
  theft: scene([11],
    "That's my wallet!|Hey, my pocket's empty!|Give me my wallet back!|I felt your hand in my pocket!|My wallet was right here!|Hey, that belongs to me!|You just took my wallet!|Somebody saw that, right?|My cards are in there!|I need that wallet!|Where do you think you're going with that?|I felt you take it!",
    "Come back here!|People saw you!|I'm calling for help!|Give it back!|That's mine!|Somebody help!"),
  give: scene([10],
    "Here, take this.|I can spare a little.|I've got something for you.|I found some change.|This is what I have handy.|Sure, here you are.|Let me get that for you.|Take what I've got here.|I can help a little today.|There's a bit in this pocket.|Oh, I do have some cash.|I can share this much.",
    "Hope it helps.|Take care of yourself.|Stay safe today.|Have a good one out there.|Good luck to you.|You're welcome."),
  decline: scene([9],
    "My pockets are empty today.|Sorry, I only have my card.|I haven't got any cash.|Can't swing it today.|Nothing to spare right now.|I wish I had something on me.|Sorry, I'm tapped out.|I've only got my fare.|I'm counting pennies myself.|I can't help this time.|All I've got are my keys.|Afraid I'm short today too.",
    "Good luck though.|Take care.|Hope someone can help.|Sorry about that.|Have a good one.|Stay safe out there."),
  coffee: scene([12],
    "Oh, that's a good cup.|Thanks for making this.|Just what I needed.|This'll keep me going.|That smells terrific.|I was hoping for a coffee.|Now my hands are warm.|Oh, I needed that first sip.|You caught me on a coffee break.|Thanks for the hot cup.|This is a treat.|I appreciate the coffee.",
    "Thanks again.|Have a good one.|See you around.|Take care out here.|Good luck with the cart.|Catch you later."),
  blackCoffee: scene([14],
    "Black coffee for me.|I'll take mine black.|Just coffee, please.|Skip the milk on mine.|Can I get it black?|Plain black is perfect.|No milk for me today.|Straight coffee suits me.|I'll have a cup without milk.|Black, if you please.|Just pour it as it is.|Leave mine nice and dark.",
    "Thanks for asking.|That'll do nicely.|I appreciate it.|That's how I like it.|Thank you kindly.|Much appreciated."),
  milkCoffee: scene([13],
    "Could you put milk in mine?|A splash of milk, please.|I'll take my coffee with milk.|A little milk would be lovely.|Leave some room for milk.|Make mine light, please.|Milk for me today.|Coffee with a drop of milk.|Can I have a little milk in there?|Just a touch of milk in mine.|I like it with milk.|A splash will do.",
    "Thanks so much.|That sounds good.|I appreciate you asking.|Much appreciated.|That'll be lovely.|That's my usual."),
  apology: scene([4,25],
    "Okay, we're good.|I appreciate you saying that.|Apology accepted.|We're all right.|Thanks for checking on me.|Yeah, I'm fine now.|I know it gets crowded.|All right, let's call it even.|I figured it was an accident.|I appreciate that.|Okay, I hear you.|No hard feelings.",
    "Just give me room next time.|Take care of yourself.|Watch your step out there.|Let's keep moving.|See you around.|Have a good one."),
  recognize: scene([21,25],
    "Oh, hello again.|We just passed each other.|Funny meeting you twice on one sidewalk.|We nearly walked through each other earlier.|I remember you from a minute ago.|There's my sidewalk dance partner.|We met elbows a little earlier.|Hey, we meet again.|I recognize you now.|We crossed paths just back there.|Looks like we're headed the same way.|Oh, I see you this time.",
    "How's it going?|You doing all right?|What's up?|Nice to meet you properly.|Did you want to ask me something?|Hello again."),
  wary: scene([31,32,20],
    "I remember that shoulder check.|You're the one who bumped me.|My shoulder remembers you.|We had a pretty rough introduction.|Oh, I remember you now.|Careful coming this way again.|I'd like to keep my balance this time.|I was hoping you'd slow down.|Last time you came through pretty fast.|We got off on the wrong foot.|I see you coming this time.|You're back on my side of the sidewalk.",
    "What's up?|Give me a little room.|Did you need something?|I'm listening.|Easy this time.|Let's start over."),
  robbedAgain: scene([11],
    "You took my wallet.|I know exactly who you are.|I remember your hand in my pocket.|You've got some nerve coming back.|My wallet didn't walk away by itself.|I remember what you did.|I haven't forgotten my wallet.|Oh, now you want to talk?|You remember taking my stuff?|You owe me my wallet.|I recognized you right away.|I don't trust you with my pockets.",
    "Keep your distance.|Leave me alone.|I want it back.|Stay where I can see you.|What do you want?|I've got my eye on you."),
  // Shot, and still able to say so. The first thing out of somebody is where it hurts, so each part has its own
  // row: nobody hit in the foot cries out about their arm. These are cried, not said: keep them to a breath.
  shotArm: scene([28,30],
    "Ah, my arm!|My arm, my arm!|You shot my arm!|I'm hit in the arm!|Oh God, my arm!|My arm is bleeding!",
    "I've been shot!|Somebody help me!|Get me out of here!"),
  shotHand: scene([28,30],
    "Ah, my hand!|My hand, my hand!|You shot my hand!|Oh God, my hand!|I can't move my fingers!|Look at my hand!",
    "I'm bleeding!|Somebody do something!|I have to get away!"),
  shotFoot: scene([28,30],
    "Ah, my foot!|My foot, my foot!|You shot my foot!|Oh God, my foot!|I can't put weight on it!|Something hit my foot!",
    "I can't run!|Help me walk!|Wait for me!"),
  shotLeg: scene([28,30],
    "Ah, my leg!|My leg, my leg!|You shot my leg!|Oh God, my leg!|My leg just gave out!|I'm hit in the leg!",
    "I can't get up!|Somebody help me up!|Don't leave me here!"),
  shotKnee: scene([28,30],
    "Ah, my knee!|My knee, my knee!|You shot my knee!|Oh God, my knee!|My knee is gone!|I can't bend my knee!",
    "I can't stand!|It won't hold me!|Please, it hurts!"),
  shotGut: scene([28,30],
    "Oh God, my stomach!|I'm hit in the stomach!|My stomach, my stomach!|I've been shot in the gut!|It went right through me!|Something tore into me!",
    "It burns!|I can't stand up straight!|I need a doctor!"),
  shotChest: scene([28,30],
    "I can't breathe!|I'm hit, I'm hit!|My chest, my chest!|Oh God, my chest!|I've been hit in the chest!|I can't get any air!",
    "Help me breathe!|Call an ambulance!|Stay with me!"),
  // On the ground with it, and it has not stopped.
  wounded: scene([20,16],
    "Please don't shoot again!|No more, please!|Somebody call an ambulance!|I need help over here!|It hurts so much!|Please, I'm begging you!|Don't let me die here!|Is anybody there?",
    "I have a family!|Just let me go!|Please help me!"),
};
const CRIES = {arm:'shotArm', hand:'shotHand', foot:'shotFoot', thigh:'shotLeg', shin:'shotLeg', knee:'shotKnee', gut:'shotGut', chest:'shotChest'};

// Keep overheard conversations in pairs. The reply belongs to this prompt.
export const exchanges = [
  ["Did you ever get that couch upstairs?", "Took the door off, but it fits."],
  ["Tell me you saved that receipt.", "Folded it into my phone case this time."],
  ["I thought your train was delayed.", "It was the one behind mine for once."],
  ["Did your sister like the cake?", "She asked for the corner with all the icing."],
  ["I swear that pigeon knows me.", "You eat a bagel here every day."],
  ["Did the shoes survive the walk?", "Ask me again when I get home."],
  ["How'd the audition go?", "I remembered the words on the train home."],
  ["When did you start carrying an umbrella?", "The day after I needed one."],
  ["Did you ever finish that crossword?", "Turns out I had Thursday upside down."],
  ["What happened to your old headphones?", "One ear still works if I stand perfectly still."],
  ["Is that the scarf you were knitting?", "It's meant to be a hat, actually."],
  ["You still taking pictures on film?", "Half the fun is forgetting what I took."],
  ["Did they fix the elevator yet?", "Let's just say my legs are getting stronger."],
  ["How early did you get in line?", "Early enough to know everybody's coffee order."],
  ["What happened to that little basil plant?", "It lives with my neighbor now and it's thriving."],
  ["Did you catch the end of the game?", "Heard the whole building cheer through the wall."],
  ["You still owe me a rematch.", "Pick a table that doesn't lean this time."],
  ["Did you bring lunch today?", "It's sitting on the kitchen counter enjoying itself."],
  ["Did you send your mom the photo?", "She cropped me out and kept the dog."],
  ["How did the first day go?", "Found the bathroom without asking twice."],
  ["Did they find your lost glove?", "Somebody put it on the fence like a little flag."],
  ["What did you name the kitten?", "Still calling her the kitten, which might be her name now."],
  ["Did the landlord call you back?", "Only after I stopped waiting by the phone."],
  ["You really walked the whole way?", "The bus kept catching up at every light."],
];
export const reactionPhrases = [...new Set([...Object.values(situations).flatMap(s => [...s.open, ...s.follow]), ...exchanges.flat()])];
const catalog = new Map();
for (const [kind, {open, follow}] of Object.entries(situations)) {
  for (const lead of open) {
    catalog.set(lead, kind);
    for (const tail of follow) catalog.set(lead + ' ' + tail, kind);
  }
}
for (const line of exchanges.flat()) catalog.set(line, 'greet');
export const reactionKind = text => catalog.get(text);

// Boldness already governs how a pedestrian stands their ground in the crowd.
// Bias the first words without assigning any voice or disposition by appearance.
const assertive = new Set([
  "Right past you here.", "Let me squeeze past.", "You first, I insist.",
  "You could've gone around!", "Look up before you take off!", "Excuse you!",
  "You came straight through me!", "Do I look like a revolving door?",
  "You had time to go around.", "I took a step aside for a reason.", "You again, seriously?",
  "I felt the first one just fine.", "You got the whole sidewalk.",
  "You been behind me a while.", "You keep matching my pace.", "I saw you back there earlier.",
]);
const tentative = new Set([
  "Didn't see you there.", "Are your toes okay?", "Sorry, that was my sleeve.", "I should've looked up.",
  "I wasn't braced for that!", "I felt that one.", "You took me by surprise there!", "Ow, my shoulder!",
  "We just did this.", "Oh, it's you again.", "I moved over for you already.", "Didn't we just bump elbows?",
  "Did you mean to catch up with me?", "Are we going to the same place?", "Everything okay back there?",
]);

// Deal every opening once per round citywide. For each opening, deal every
// compatible ending (including silence) before reusing a complete response.
function draw(deck, options, avoid, random, preference) {
  if (!deck.length) deck.push(...options);
  let pool = deck.length > 1 ? deck.filter(value => value !== avoid) : deck;
  if (preference && random() < .72) {
    const preferred = pool.filter(value => preference.has(value));
    if (preferred.length) pool = preferred;
  }
  const pick = pool[Math.floor(random() * pool.length)];
  deck.splice(deck.indexOf(pick), 1);
  return pick;
}

export class ReactionLines {
  constructor(random = Math.random) {
    this.random = random;
    this.rounds = new Map();
    this.actors = new WeakMap();
  }
  choose(actor, kind) {
    const s = situations[kind];
    let round = this.rounds.get(kind);
    if (!round) {
      round = {leads:[], endings:new Map()};
      this.rounds.set(kind, round);
    }
    const tone = actor.bold == null ? null : actor.bold ? assertive : tentative;
    const lead = draw(round.leads, s.open, round.lastLead, this.random, tone);
    round.lastLead = lead;
    let endings = round.endings.get(lead);
    if (!endings) round.endings.set(lead, endings = []);
    const tail = draw(endings, ['', ...s.follow], this.actors.get(actor) || round.lastTail, this.random);
    round.lastTail = tail;
    this.actors.set(actor, tail);
    return tail ? lead + ' ' + tail : lead;
  }
}

export const streetLines = new ReactionLines();

// Only mention things the player could actually see at the instant of
// contact. Each row has a brush, a shove and a second intrusion.
const contactLines={
  sweeping:[
    ['Careful where you step.','Hey! There are still pieces on the floor.','Let me get the rest of this up, okay?'],
    ['Watch your shoes.','A little room for the broom?','Could you use the other aisle for a second?']
  ],
  wiping:[
    ['Wet floor, give me a second.','Hey, it’s slippery right here!','Please walk around me. It’s still wet.'],
    ['Mind that puddle there.','Careful! You’re going to slip.','All the way around, please.']
  ],
  chair:[
    ['Oh! You caught my chair.','Hey, easy with the chair!','Can you give my chair a little room?'],
    ['Sorry, am I sticking out?','Whoa! Nearly came out of my seat.','Right here. I’m still sitting right here.']
  ],
  stool:[
    ['Oops. Did I catch you with my elbow?','Hey, steady! It’s a long way down.','Mind the stool this time.'],
    ['These stools are close, huh?','Nearly knocked me off.','Go around the stool, please.']
  ],
  reading:[
    ['Oh, sorry. I was miles away.','Great, I lost my place.','I’d like to finish this page.'],
    ['Oh! Didn’t hear you.','You made me jump.','All I want is five minutes to read.']
  ],
  table:[
    ['Mind your hip on the table.','Whoa, the whole table moved!','Can we have a little room here?'],
    ['Tight squeeze, huh?','You nearly knocked me off my chair!','Could you go around our table?']
  ],
  glass:[
    ['Watch the glass there.','That was close. Nearly wore my drink.','The glass is still there, okay?'],
    ['Careful of my drink.','Whoa, my drink!','Please stop bumping the table.']
  ],
  meal:[
    ['Oh! Give me a little elbow room.','I almost dropped my food!','I’m trying to eat here.'],
    ['Careful, please.','Whoa. Let me get my food out of the way.','Mind if I eat in peace?']
  ],
  behindCounter:[
    ['Can I help you out front?','Easy. This side is for staff.','I need you back on the other side, please.'],
    ['Hey, customers on the other side, please.','There’s not room for both of us back here.','I asked you to step around the front.']
  ],
  cook:[
    ['Careful, right behind you.','Watch your hands back here!','Please give me some space to cook.'],
    ['Excuse me. Little room here.','Careful, I’m cooking!','Can you step out of my work area?']
  ],
  drinks:[
    ['Careful of the drinks.','Whoa, easy. I nearly spilled it.','Please give me room with these drinks.'],
    ['Watch the glass, please.','Oh! Watch the drinks!','I’ve still got drinks in my hands.']
  ],
  dishes:[
    ['Careful with the plates.','Whoa! Mind the dishes!','Please give me a clear path with these dishes.'],
    ['Right behind you with the dishes.','Easy! That almost hit the floor.','Wait till I put these down, please.']
  ],
  moving:[
    ['Oop, can I squeeze by?','Whoa, coming through!','Let me get by this time.'],
    ['Sorry, I’m coming through.','Easy. Didn’t see you coming.','I need to get through here.']
  ],
  idle:[
    ['Oh! Excuse me.','Hey, take it easy.','You’ve bumped me twice now.'],
    ['Oh. You all right?','You startled me!','Is there a reason you keep doing that?'],
    ['Sorry, little tight in here.','Whoa! What was that for?','I haven’t moved. You can see me, right?'],
    ['Oh, hi there.','Hey, watch the elbow.','A little space, that’s all I’m asking.']
  ]
};

export function contactSetting(person,view){
  if(person.sitting){
    const seat=person.seat,carry=person.carry;
    if(person.reading)return 'reading';
    if(person.tableGlass || /^(?:mug|drink-|coffee)/.test(carry))return 'glass';
    if(/^(?:fork|plate-|food-|bite-)/.test(carry))return 'meal';
    if(seat?.seatKind==='stool')return 'stool';
    if(person.diningTable || seat?.table || seat?.station?.shape==='table')return 'table';
    return 'chair';
  }
  if(!view?.plan)return;
  const staff=person===view.clerk || view.plan.staff?.includes(person.spot) || person.serviceOwner;
  if(staff){
    if(person.cleaning)return person.cleaning.stage==='wipe' || !person.cleaning.shards && person.cleaning.wet?'wiping':'sweeping';
    if(person.serviceOwner?.task?.wine || /mug|drink|coffee|glass|wine|^cup/.test(person.carry))return 'drinks';
    if(person.serviceOwner?.batch || /plate|tray|bowl|dishes/.test(person.carry))return 'dishes';
    if(person.preparation || person.cooking)return 'cook';
    if(person===view.clerk && !person.returning && !person.serviceOwner && view.plan.register){
      const {a,b}=view.plan.register;
      const spot=Number.isFinite(person.x) && Number.isFinite(person.z) && Number.isFinite(view.plan.tx)
        ? roomLocal(view.plan,person.x,person.z) : person.spot;
      if(spot && Math.hypot(a-spot.a,b-spot.b)<1.5)return 'behindCounter';
    }
  }
  if(person.stride>.2 && (person.clip==='walk' || person.clip==='jog'))return 'moving';
  return 'idle';
}

const lastContactLine=new WeakMap();
export function shopContact(person,view,kind,speed=0){
  if(!kind || person.escape || person.wound || person.reaction?.fall)return;
  const key=contactSetting(person,view);
  if(!key)return;
  const pool=contactLines[key],column=kind==='repeat'?2:kind==='shove'?1:0;
  if(person.streetContact)person.streetContact.setting=key;
  if(speed>6.5 && (key==='drinks'||key==='dishes')){
    if(kind==='repeat')return 'Again? Come on!';
    return key==='drinks'?'Oh, the drinks!':'Heads up! Plates!';
  }
  const previous=lastContactLine.get(person);
  const pick=previous?.key===key ? (previous.pick+1)%pool.length :
    ((Math.round((person.look?.height||1.7)*10000)+31*(person.look?.member||0))>>>0)%pool.length;
  lastContactLine.set(person,{key,pick});
  return pool[pick][column];
}

export function noteContact(person, speed, time) {
  if (!person || person.dead || person.out || !(speed > 1.2)) return;
  const age = time - (person.streetContact?.time ?? -Infinity);
  if (age >= 0 && age < 1.3) return;
  const kind = age >= 0 && age < 25 ? 'repeat' : speed >= 4 ? 'shove' : 'brush';
  person.streetContact = {time, kind};
  return kind;
}
export function recentContact(person, time) {
  const event = person.streetContact;
  return event && time >= event.time && time - event.time < 120 ? event.kind : null;
}

export function pedestrianSituation(person) {
  if (person.dead || person.out || person.gone || person.talkingTo) return null;
  const wound = person.wound, fear = person.fear;
  if (wound) {
    // The first thing out of them is where it hurts. After that, on the ground, they plead and call for help.
    if ((wound.age ?? 0) < 8 && CRIES[wound.region]) return CRIES[wound.region];
    if (person.state === 'down') return 'wounded';
  }
  if (person.state === 'down') return null;
  // With a phone at their ear, telling the police.
  if (person.calling?.active) return 'calling';
  if (person.state === 'cower') {
    if (person.held) return 'held';
    // Stopped for somebody lying hurt, looking on or down beside them.
    if (fear?.casualty) return fear.stage === 'act' ? 'injured' : null;
    // Telling whoever has a gun out to put it away, or whoever is in their face to get out of it.
    if (fear?.plan === 'object') return fear.stage !== 'act' ? null : fear.kind === 'pest' ? 'fight' : 'gunOut';
    // Somebody who has only just started at it, or stands looking on, has not found words for it.
    return fear && (fear.stage !== 'act' || fear.plan === 'watch') ? null : 'cower';
  }
  if (person.state === 'fight') return 'fight';
  // Somebody who lives here has just seen again the one who hurt or threatened them (crowd.js).
  if (person.recalls) return 'remembers';
  // Somebody is standing too close, staring or following, and they have turned to ask what is wanted (crowd.js).
  if (person.asks) return 'followed';
  // A car has just come too close, and they are somebody who says so (crowd.js).
  if (person.yelling || person.scare > 2.45) return person.state === 'cross' ? 'crossing' : 'nearMiss';
  if (person.state === 'flee' && (person.fireOrigin || fear?.kind === 'fire')) return 'fire';
  // Walking away from a gun in somebody's hand, some have a word to say about it.
  if (person.state === 'flee' && fear?.mutter && fear.plan === 'leave') return 'uneasy';
  // Backing off with their eyes on it, or stepping round a scuffle, people keep quiet.
  if (person.state === 'flee' && fear && (fear.plan === 'backoff' || fear.level < .5)) return null;
  if (person.state === 'flee' || person.visit?.scared) return 'flee';
  return null;
}
