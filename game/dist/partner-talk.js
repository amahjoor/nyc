import {relationshipContext} from './phone-relationships.js';

export const goingSteady='Do you want to make this official?';
export const askAboutUs='Where do we stand?';
export const propose='I want to build a life with you. Will you marry me?';
export const vows='Just us, right here. Do you want to say our vows?';
export const partWays='I want to end our relationship.';

export function relationshipOptions(state,romance){
  if(!state.dating && (!romance || !state.chemistry))return [];
  const status=relationshipContext(state);
  if(romance && status.readyForVows)return [vows,askAboutUs];
  if(romance && status.openToProposal)return [propose,askAboutUs];
  if(romance && status.openToDating)return [goingSteady,askAboutUs];
  return [askAboutUs];
}

export function partnerTurn(text,character,state,romance,inPerson){
  const official=/^(?:(?:do you |would you |you )?(?:want|like) to |lets |can we |will you )?(?:make (?:this|it|us) official|be (?:my (?:girlfriend|boyfriend|partner)|a couple)|start dating|go steady)$/.test(text);
  const proposal=/^(?:i want to build a life with you )?(?:will you marry me|marry me|lets get married|do you want to marry me)$/.test(text);
  const marry=/^(?:just us right here )?(?:do you want to say our vows|lets say our vows)$/.test(text);
  const status=/^(?:where do we stand|what are we|are we (?:dating|together|a couple|still friends|friends)|how do you feel about (?:me|us)|do you love me)$/.test(text);
  const ending=/^(?:i (?:want|need) to (?:break up(?: with you)?|end (?:this|our relationship))|lets break up|we should break up|i want a divorce|we should just be friends)$/.test(text);
  if(!official && !proposal && !marry && !status && !ending)return null;
  const reply=(text,event='ordinary',extra)=>({text,event,...extra});
  if(ending)return state.dating?reply(state.married?'I thought we had more time. I’ll respect your decision.':'I hear you. I’ll need some time before we talk again.','break_up'):reply('We’re not together. Let’s give each other some space.');
  const stage=relationshipContext(state);
  if(status && state.tension)return reply(state.dating?'We’re together, but we need to talk about what happened.':'Things are still a little raw. Give me a chance to cool off.');
  if(!state.tension && state.trust<3){
    return reply(state.dating?'We’re still together. I need to feel safe with you again.':'I can talk, but I’m still getting comfortable around you.');
  }
  if(status && !state.dating && !state.chemistry)return reply(state.closeness<4?'We’re still getting to know each other.':state.closeness>=7?'You’re one of the people I’d call on a bad day.':'I’d call you a friend. I’m glad we met.');
  if(!romance)return reply('I’d like to keep this a friendship.');
  if(state.tension)return reply('Let’s work out what happened first. I don’t want us to skip that part.');
  if(state.married)return reply(status?(state.lastPlace?'We’re married. I still think about that time at '+state.lastPlace+'.':'I made you a promise, and I meant it.'):'Remember? We already said yes.');
  if((proposal || marry) && state.dating && state.trust<6 && !state.married)
    return reply('I need to know I can count on you before we take that step.');
  if(marry){
    if(!inPerson)return reply('That’s something I want us to do in person.');
    if(!stage.readyForVows)return reply(state.engaged?'I want us to spend another date together first.':'Let’s take it a step at a time.');
    return reply('I do. I choose you, on the good days and the bad ones. And I promise to always save you a seat.','ordinary',{commitment:'marry'});
  }
  if(proposal){
    if(state.engaged)return reply('I said yes, remember? I’m still smiling about it.');
    if(!stage.openToProposal)return reply(state.dating?'I care about you. I want more time together before we decide that.':'That’s a big question. Let’s take it slower.');
    if(!inPerson)return reply('Ask me again when we’re together. I want to see your face.');
    const yes=['Yes. Could you just hold my hand a minute? I want to remember this.','Yes. You know I practiced saying that on the way over?','Yes! Can I tell everybody or do we get to keep this to ourselves for a minute?'][character.sociability];
    return reply(yes,'ordinary',{commitment:'engage'});
  }
  if(state.engaged)return reply(stage.readyForVows?'We’re engaged. I’m ready to make our promises whenever you are.':'We’re engaged. Can we have a date just for us before the wedding?');
  if(state.dating)return reply(stage.openToProposal?'I want to build a life with you. I think about that a lot.':state.lastPlace?'We’re together. I think I knew it that day at '+state.lastPlace+'.':'You’re my partner. I like the sound of that.');
  if(official && state.trust<4)return reply('Can we spend a little more time together first? I want to know we can count on each other.');
  if(official && stage.openToDating)return reply(['Yes. I’ve been trying to find a quiet minute to ask you.','I’d love that. You can stop introducing me as your friend.','Yes! Wait till I tell my friends.'][character.sociability],'start_dating');
  if(stage.openToDating)return reply('I’d like us to be a couple. How about you?','ordinary',{followUp:goingSteady});
  if(state.chemistry)return reply('There’s something here. I’d like to go on a date and see where it takes us.');
  return reply('I’d rather get to know you better first.');
}
