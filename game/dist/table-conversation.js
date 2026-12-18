import {askToJoin,fresh} from './table-company.js';
import {hashOf} from './human-looks.js';
import {servingFor} from './food-catalog.js';

// Each opinion has a follow-up with a real answer. Don't promise a
// particular flavor or preparation for an item we don't recognize.
const opinions=[
  [/coffee|espresso|latte|cappuccino|cortado|americano|macchiato|cold brew/i,
    ['I could smell it halfway down the block. That’s what got me in here.','Would you come back for it?','Yeah. I walked right past my train for this.'],
    ['It’s doing its job. I can feel my eyebrows coming back up.','Rough morning?','My upstairs neighbor got a drum kit. He’s getting better, which is almost worse.']],
  [/bagel|biscuit|brioche|toast/i,
    ['Just enough chew. My dad judges a whole neighborhood by the bread.','Would he approve?','He’d complain about the price and buy a dozen.'],
    ['Good. I’m trying to keep the crumbs out of my sleeves.','Did you succeed?','Give it ten minutes. I’ll find breakfast in my coat.']],
  [/pizza|slice|margherita|calzone|pie$/i,
    ['I grew up arguing about crust. This one’s in the running.','What’s the test?','If you eat the middle and go back for the edge, that’s good dough.'],
    ['Worth it. Everyone in my building swears by a different spot.','Who gets the last word?','The guy downstairs. He’s tried every place within six stops.']],
  [/soup|ramen|pho\b|broth|noodle|jjigae|chowder/i,
    ['I’d come back for the broth alone.','What’s good about it?','There’s a depth to it. It’s the kind of thing I never have time to make.'],
    ['Good. My glasses fogged up and I lost the whole room for a minute.','Sounds kind of nice.','Probably the quietest minute I’ve had all week.']],
  [/tart|cookie|pastry|croissant|cake|doughnut|donut|concha|cannoli/i,
    ['I told myself I’d save half for later. Really funny in hindsight.','Should I get two?','If you’re planning to share, absolutely.'],
    ['It reminds me of Saturday mornings when my aunt ran a bakery.','Did you help out?','They put me on quality control. Very little made it to the counter.']],
  [/tea\b|matcha|chai/i,
    ['Good. I was going to get coffee and changed my mind at the counter.','Glad you switched?','Yeah. I can actually sit here without checking the clock.'],
    ['I like it. They let the flavor come through.','What do you usually get?','This, but my corner spot makes it sweet enough to glue your teeth together.']],
  [/dumpling|gyoza|dim sum|wonton/i,
    ['The filling’s good. I’ve been taking notes for my next attempt.','You make these?','My cousins do. They trust me to fold exactly one corner.'],
    ['Good enough that I wish I’d ordered more.','Another round?','I’ve got a train to catch. You’re a bad influence.']],
  [/beer|ale\b|lager|wine|negroni|martini|cocktail|margarita|whisk/i,
    ['The bartender steered me right tonight.','You let them pick?','Usually. I tell them one thing I hate and let them surprise me.'],
    ['It’s good. I’m pacing myself.','Big plans later?','An early shift and a train that runs twice an hour. That’s enough.']],
];
const food=[
  ['Very good. I was ready to be annoyed at the price.','Changed your mind?','Yeah. I owe the person who sent me here an apology.'],
  ['I like it. A guy at work has been talking about this place for months.','Was he right?','He was. I’m going to pretend I haven’t been yet. He’ll be unbearable.'],
  ['I’m glad I tried it. I always order the same three things.','What made you switch?','My little sister bet me I couldn’t go a week without my usual order.'],
  ['Pretty solid. The real test is whether I think about it on the train home.','What’s the last thing that passed?','A peach I got off a cart in August. Still thinking about it.'],
];
const sip=[
  ['Pretty good. I got the same thing the last time I was here.','A creature of habit?','The second they remember my order, I start feeling like I live here.'],
  ['Good. I needed an excuse to sit down.','Long walk?','I got on an express by accident. I’m trying to make the detour look intentional.'],
  ['I like it. I wish they had this near my job.','What do you get at work?','Whatever’s left in the break room. It builds character.'],
];

function taste(t,seed){
  const pool=opinions.find(row=>row[0].test(t.item?.name||''))?.slice(1)??(t.drink?sip:food);
  return pool[hashOf('taste/'+seed+'/'+t.item?.name)%pool.length];
}
const calm=['I got you. Thanks for hearing me.','Okay. Appreciate it.','All right. We’re good.','Fair enough. Let’s leave it there.'];
const dish=t=>t.item?.name|| (t.drink?'A drink':'Something to eat');
const low=t=>dish(t).replace(/^[A-Z](?=[a-z])/,c=>c.toLowerCase());
const key=t=>t.phase+':'+(t.item?.name||'');
const choice=(id,label,line)=>({id,label,line});

function current(t){
  switch(t.phase){
    case 'menu':return choice('menu','Ask what looks good',t.drink?'What are you thinking of drinking?':'What are you thinking of getting?');
    case 'ordered':return choice('ordered','Ask what they ordered','What did you order?');
    case 'served':return choice('served','Ask what just arrived',t.drink?'What did they pour you?':'What did they bring you?');
    case 'tasting':return choice('tasting',t.drink?'Ask about the drink':'Ask about the food',t.drink?'How’s your drink?':'How’s the food?');
    case 'finished':return choice('finished',t.drink?'Ask how it was':'Ask about their meal',t.drink?'How was your drink?':'How was the food?');
  }
}
const apologize=choice('space','Give them space','I’m sorry. I’ll give you some room.');
const friendly=choice('friendly','Introduce yourself','I don’t think we’ve met. I’m just looking for a little company.');
const regular=choice('regular','Ask if they’re a regular','Do you come here often?');
const leave=choice('leave','Offer to move','I can move if you’d like the table to yourself.');
function jab(ctx,limited){
  const t=ctx.table,m=t.m;
  const reply=(label,lines)=>choice('insult',label,fresh(ctx,lines,'barb'));
  if(m.used.has('insult'))return reply('Double down',[
    'Oh, did I hit a nerve?','Go ahead. Tell me what you really think.',
    'You heard me the first time.','You planning to do something about it?',
    'All that attitude and nowhere to put it.']);
  if(limited && t.counter)return reply('Crowd them',['Why don’t you slide down a few seats?','You taking up the whole counter today?']);
  if(limited && t.together)return reply('Dismiss them',[
    'I don’t see your name on the chair.','Should’ve put up a little velvet rope.',
    'I didn’t realize you owned the place.']);
  if(m.used.has(key(t)) && t.item)return reply('Mock their order',[
    'Of all the things on the menu, you picked that?','Well, now I know what to avoid.',
    'Is that the best your taste buds can do?']);
  if(t.person.laptop)return reply('Needle them',[
    'Is this your office? Does the boss know you’re here?','How much rent do they charge for that desk?']);
  if(!t.together && !t.counter)return reply('Insult',[
    'I can see why that seat’s empty.','You always this friendly to strangers?']);
  return reply('Insult',['You’re a real treat to sit next to.','Let me guess. Everybody else had plans?',
    'I can see why people move tables.']);
}
function another(view,t){
  const original=t.item;
  if(!original)return;
  const alternatives=view.menu?.filter(item=>item.name && item.name!==original.name &&
    item.effect===original.effect && servingFor(item,true) && !item.toGo);
  return alternatives?.[t.m.seed%alternatives.length];
}

function primary(ctx){
  const t=ctx.table,m=t.m;
  if(!t.together && !m.permission && t.free && !ctx.state.tension)
    return choice('ask','Ask to sit',t.counter?'Is this stool free?':'Mind if I sit with you?');
  if(m.permission==='no' || m.patience>0 || ctx.state.tension>0)return;
  if(t.together && !t.familiar && !m.used.has('friendly') && (m.mood==='curious' || m.mood==='wary'))return friendly;
  if(m.follow && !m.used.has('follow:'+m.follow[1]))return choice('follow','Follow up',m.follow[1]);
  if(t.phase && !m.used.has(key(t)))return current(t);
  if(!m.used.has('regular'))return regular;
}

export function tableOptions(work,ctx){
  const t=ctx.table;
  if(!t || ['calling','hurt','bump','check','nearMiss'].includes(ctx.special))return;
  const m=t.m;
  const limited=m.permission==='no' || m.patience>0 || ctx.state.tension>0;
  const options=[];
  const add=o=>{if(o && !options.some(a=>a.id===o.id))options.push(o);};
  if(limited){
    if(m.permission==='no' || m.patience)add(apologize);
    if(t.together && !t.counter)add(leave);
  }else{
    const answers=t.together && ctx.recent?.answers;
    // Leave the order question on quick greet for an invited diner.
    // The full conversation always offers both answers.
    if(answers && m.mood==='invited')add(primary(ctx));
    if(answers){
      for(const [i,[line,reply]] of answers.slice(0,2).entries()){
        add({...choice('answer'+i,'Answer them',line),reply,short:answers[2]});
      }
    }
    add(primary(ctx));
    if(t.phase && !m.used.has(key(t)))add(current(t));
    if(t.phase==='menu' && m.used.has(key(t)) && !m.used.has('suggest')){
      const item=another(work.sim.doorway,t);
      if(item)add({...choice('suggest','Suggest a dish','Have you thought about the '+low({item})+'?'),item});
    }
    if(t.together && !m.used.has('friendly') && !t.familiar)add(friendly);
    if(!m.used.has('regular'))add(regular);
    if(t.together && m.mood==='wary')add(leave);
  }
  const negative=jab(ctx,limited);
  return {first:options[0],negative,all:[...options,negative]};
}

function aboutOrder(ctx,action){
  const t=ctx.table,m=t.m,what=dish(t);
  if(!t.phase)return 'I haven’t got anything in front of me yet.';
  m.used.add(key(t));
  if(t.phase==='menu'){
    const plans=[what+', I think. I’m giving myself until they come over.',
      'I keep coming back to the '+low(t)+'. What would you do?',
      'Probably the '+low(t)+'. I always change my mind at the last second.',
      'I’m leaning toward the '+low(t)+'. Nothing’s decided yet.'];
    return fresh(ctx,plans,'menu');
  }
  if(t.phase==='ordered'){
    const intro=action==='tasting'||action==='finished'?'Still waiting. ':'';
    return intro+(m.suggested===what?'I took your suggestion. '+what+'.':m.used.has('menu:'+what)?'I went with the '+low(t)+' after all.':what+'. I just put the order in.');
  }
  if(t.phase==='served')return what+'. Give me a second, I haven’t tried it yet.';
  if(action==='ordered' || action==='served')return what+'.'+(t.phase==='finished'?' Just finished.':'');
  if(m.reviewed)return t.phase==='finished'?'I’d order it again, like I said.':'Still good. Give me a minute with it.';
  m.reviewed=true;
  m.follow=taste(t,m.seed);
  return (what && t.item?what+'? ':'')+m.follow[0];
}

function regularLine(ctx){
  const {m,busy,bar}=ctx.table;
  if(busy)return ['I come here when I need to get something done.','Am I interrupting?','A little. Can I catch you another time?'];
  const stories=bar?[
    ['Only when my friend’s on shift. I try to catch the end of it.','You two work together?','We used to. Same terrible job, different excuses for being late.'],
    ['I’m here on trivia nights.','What’s your category?','Old television. I spent a lot of summers at my grandma’s.'],
    ['First time. I followed the music in.','You play?','Bass. Only at home since our drummer moved to Jersey.'],
  ]:[
    ['Every Thursday. My sister and I took our first paychecks here.','What did you spend yours on?','Dinner, a pair of boots, and a week of figuring out rent.'],
    ['Sometimes. This used to be a shoe repair shop.','You remember that far back?','I swept the floor here after school. Same tiles.'],
    ['First time. I’m trying a new place every weekend.','How do you pick?','I get off a stop early and follow somebody who looks hungry.'],
    ['Usually on my break. I get exactly thirty minutes.','Where do you work?','I deliver flowers. People always think a bouquet means someone’s in trouble.'],
    ['Pretty often. My dad and I used to meet halfway between our jobs.','Still meet here?','He retired last year. Now he gets here early and saves me a seat.'],
  ];
  return stories[hashOf('regular/'+m.seed)%stories.length];
}

function resolve(ctx,action,person){
  const t=ctx.table,m=t.m,id=action.id;
  if(action.reply){
    m.used.add('friendly');
    return action.reply;
  }
  if(id==='ask')return askToJoin(ctx);
  if(id==='suggest'){
    if(t.phase!=='menu' || !person.visit)return 'Too late. I already put my order in.';
    if(ctx.character.curiosity===0 || ctx.state.tension)return 'Maybe next time. I think I’ll stick with my first choice.';
    person.visit.item=action.item;
    m.suggested=action.item.name;
    return 'You know what, I’ll try the '+low({item:action.item})+'. You’re making a good case.';
  }
  if(id==='regular'){
    m.follow=regularLine(ctx);
    return m.follow[0];
  }
  if(id==='friendly')return fresh(ctx,[
    'Well, now we’ve met. I’m '+ctx.identity.name.split(' ')[0]+'.',
    'Oh, okay. I thought I was supposed to recognize you.',
    'Fair enough. Sometimes it’s nice to talk to someone you don’t work with.',
    'You picked an interesting way to meet people. I respect it.'],'intro');
  if(id==='follow'){
    const follow=m.follow;m.follow=null;
    if(t.busy)m.permission='no';
    return follow[2];
  }
  if(id==='space' || id==='leave'){
    const wantsSpace=m.permission==='no' || m.patience || ctx.state.tension || t.busy;
    m.patience=Math.max(0,m.patience-2);
    if(t.together && wantsSpace)m.stepAway=true;
    if(!wantsSpace)return 'No, you’re good. Stay if you like.';
    m.mood='wary';
    return fresh(ctx,calm,'settle');
  }
  return aboutOrder(ctx,id);
}

function parse(options,text){
  const exact=options.all.find(o=>o.line===text);
  if(exact)return exact;
  const q=text.toLowerCase().replace(/[’']/g,'');
  const short=q.trim().replace(/[!?.]+$/,'');
  if(/^(?:yes|yeah|yup|yep|sure|no|nope|nah)$/.test(short)){
    const id=short.startsWith('n')?'answer1':'answer0';
    return options.all.find(o=>o.id===id && o.short);
  }
  let id;
  if(/\b(?:join you|sit (?:here|down|with you)|(?:chair|seat|stool) (?:free|taken|open))\b/.test(q))id='ask';
  else if(/\b(?:regular|come here (?:often|a lot)|first time here)\b/.test(q))id='regular';
  else if(/\b(?:ill (?:leave|move)|give you (?:space|some room))\b/.test(q))id='space';
  else if(/\b(?:how|hows|what|whats|did you like|do you like|is)\b.*\b(?:food|meal|drink|order|drinking|eating|getting|ordering|coffee|dinner|lunch|breakfast)\b/.test(q)){
    const ask=/\bwhat/.test(q)?'ordered':'tasting';
    const live=options.all.find(o=>['menu','ordered','served','tasting','finished'].includes(o.id));
    if(live)return {...live,id:ask};
  }
  if(id)return options.all.find(o=>o.id===id);
}

export function tableReply(work,person,ctx,kind,text){
  const options=tableOptions(work,ctx);
  if(!options)return;
  const t=ctx.table,m=t.m;
  const a=text?parse(options,text):kind==='greet'?options.first:kind==='taunt'?options.negative:null;
  if(!a)return;
  const player=text||a.line;
  const hostile=a.id==='insult';
  const first=!m.used.has(a.id);
  const event=hostile?'hurt':['leave','space'].includes(a.id)?'repair':
    a.id==='follow' && first && !t.busy?'connection':'ordinary';
  const reply=hostile ? fresh(ctx,['Watch it. I’m just trying to enjoy my time here.',
    'Did you come over here looking for an argument?','What’s your problem?',t.together?'I was having a perfectly good day until you sat down.':'I was having a perfectly good day until you came over.'],'snub') :
    resolve(ctx,a,person);
  if(a.id==='follow')m.used.add('follow:'+a.line);
  m.count++;m.used.add(a.id);m.last=reply;
  if(m.stepAway){m.stepAway=false;work.sim.stand?.();}
  return {text:reply,player,event,sharp:hostile,cue:hostile?'insult':event==='connection'?'listen':undefined,
    name:ctx.identity.name,intent:hostile?'taunt':'greet',result:hostile?'objects':'greets'};
}
