import {playerNews} from './life-news.js';
import {partnerTurn} from './partner-talk.js';
import {hashOf, mulberry} from './human-looks.js';
import {castAge, guestFor, MEMBERS} from './human-cast.js';

// One facet from each Big Five domain. The words cue the dialogue model and the
// same levels drive the authored choices. Personal history is drawn separately.
const facets = {
  sociability:['likes talking one on one', 'enjoys small groups', 'comes alive in a crowd'],
  warmth:['takes time to trust people', 'friendly once introduced', 'puts strangers at ease'],
  planning:['likes last-minute plans', 'leaves room for a change of plan', 'likes knowing the plan in advance'],
  sensitivity:['lets teasing roll off', 'notices a change of tone', 'takes teasing to heart'],
  curiosity:['has favorite places and orders', 'tries new things with company', 'seeks out unfamiliar things'],
};
// Keep the street disclosure and the later text about the same person together.
const personalTies = [
  {
    bond:['My sister got a slot on community radio. She asked me to be her first caller.', 'What will you ask your sister on air?', 'I want her to tell the story of the cassette our dad played until the tape snapped.'],
    update:['My sister played an old family cassette on air today. Thought of you when I got off the phone.', 'Did you get to call in?', 'I did. She recognized my voice before I even said my name.'],
  },
  {
    bond:['My old neighbor is teaching me dominoes. I still owe her a rematch.', 'How did your dominoes match go?', 'She beat me before her tea got cold. She already set out two cups for Sunday.'],
    update:['Got my dominoes rematch with my neighbor today. Guess who finally won a round?', 'Did you win?', 'One round! She put the kettle on and immediately won the next three.'],
  },
  {
    bond:['My friend finally got a stall at the weekend market. We painted the sign together.', 'What did you paint on the sign?', 'A huge yellow peach. We had paint on our elbows by the time we finished.'],
    update:['The sign is up at my friend’s market stall! Thought you’d want to know.', 'How did opening day go?', 'Somebody stopped for a photo of the sign and left with a bag of peaches.'],
  },
  {
    bond:['My cousin is running their first race. I promised to find a spot by the finish.', 'How will your cousin spot you?', 'I kept the ridiculous little cowbell they used at my graduation. They’ll know that sound.'],
    update:['My cousin just sent the finish-line photo. You can see me in the back with the cowbell.', 'Did they hear you?', 'They turned toward me just before the finish. I nearly dropped the bell waving.'],
  },
  {
    bond:['Our building has a courtyard garden. The kid upstairs just got the first tomato to ripen.', 'Who gets the first tomato?', 'The kid who grew it. We made a whole ceremony out of handing over the salt.'],
    update:['Another tomato came in upstairs. The kid is keeping a tally on the garden gate now.', 'Who got this one?', 'The neighbor who watered while we were out. The kid insisted on delivering it.'],
  },
];
const ideals = [
  'Showing up for somebody matters to me. Little things count.',
  'I like when people get to make something their own.',
  'I think good things deserve an audience, even if it’s just one person.',
  'I want people on my block to feel they have someone in their corner.',
];
const flaws = [
  'I say yes to favors and then double-book myself.',
  'I rehearse a difficult conversation until I’ve missed my chance to have it.',
  'I can turn a friendly game into a competition without noticing.',
  'When I’m excited about a story I interrupt people. I’m working on it.',
];
export const personalQuestion = 'What’s been on your mind lately?';
export const nightOutQuestion = 'What’s your idea of a good night out?';
const valueQuestion = 'Why does that mean so much to you?';
const supportQuestion = 'Is there anything I can do to help?';
const flawQuestion = 'What do you wish you were better at?';
export const interestQuestion = 'I like spending time with you. Do you feel a spark too?';
const normalize = text => text.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9 ]/g,'').trim();

const ephemeralIds=new WeakMap();
export function streetKey(person) {
  if (person.socialContact) return person.socialContact.id;
  if (person.resident?.id != null) return 'resident/'+person.resident.id;
  if (person.shopIdentity) return person.shopIdentity;
  let walker=person.id ?? person.look?.voiceKey ?? person.voiceKey;
  if (walker == null) {
    if(!ephemeralIds.has(person)) ephemeralIds.set(person,globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2));
    walker=ephemeralIds.get(person);
  }
  return 'walker/'+walker;
}

export function characterFor(key, look) {
  const seed=hashOf(key), draw=mulberry(seed);
  const pick = list => list[Math.floor(draw() * list.length)];
  const levels = Object.fromEntries(Object.keys(facets).map(facet => [facet, Math.floor(draw() * 3)]));
  const {bond,update} = pick(personalTies), ideal = pick(ideals), flaw = pick(flaws), romantic = draw() < .7;
  // Older walker contacts carry the cast member in their voice key.
  const oldMember = /^walker\/(\d+)\/\d+$/.exec(key);
  const member = look?.member ?? (oldMember ? Number(oldMember[1]) : null);
  const age = Number.isInteger(member) && member >= 0 && member < MEMBERS ? castAge(member, look?.variant) : null;
  // A guest (guest-cast.js) is somebody real. Nobody dates them or is given their number.
  const guest = Boolean(guestFor(look));
  return {...levels, seed, age:key === 'maya' ? 28 : age, bond, update, ideal, flaw, romantic:!guest && (key === 'maya' || romantic), guest};
}

export function characterBrief(character) {
  const tendencies = Object.entries(facets).map(([key, words]) => words[character[key]]);
  return tendencies.join(', ')+'. '+[character.ideal, character.bond[0], character.flaw].join(' ');
}

export function sharesNumber(character, state) {
  return !character.guest && (state.trust??3)>=3 && state.closeness >= (character.warmth === 0 ? 5 : 4) && state.tension === 0;
}

export function romanceAllowed(character, state, playerAge) {
  return !character.guest && character.age >= 18 && playerAge >= 18 && (character.romantic || state.chemistry > 0 || state.dating);
}

// These are turns the player can play all the way through with or without a
// local model. A follow-up earns trust when it refers to an actual disclosure.
export function personalTurn(character, state, rows, playerAge, inPerson=false) {
  const text = normalize(rows.at(-1)?.text || '');
  const partner=partnerTurn(text,character,state,romanceAllowed(character,state,playerAge),inPerson);
  if(partner)return partner;
  const news=playerNews(character,state,rows);
  if(news)return news;
  const heard = words => rows.some(row => row.who === 'them' && row.text === words) ||
    state.memories.some(memory => memory.who === 'them' && memory.quote === words);
  const [opening, question, answer] = character.bond;
  const remembered = (text, followUp, event, key) => ({text, followUp, event, cue:event==='connection'?'support':undefined, memory:{key, who:'them', quote:text}});
  if (text === normalize(nightOutQuestion)) {
    const nights=['Somewhere quiet enough to hear the person across the table.', 'Dinner with a few friends. I like having time to catch up.', 'A place with a bit of noise and a lot of people to talk to.'];
    return remembered(nights[character.sociability], personalQuestion, 'ordinary', 'favorite night out');
  }
  if (state.lastOuting && (/what did we do last time/.test(text) ||
      /\b(?:remember|last)\b/.test(text) && /\b(?:outing|date|meal|drinks|ate|went|hangout|met|dinner|lunch|bar)\b/.test(text)))
    return {text:state.lastOuting, event:'ordinary'};
  if (text === normalize(personalQuestion)) {
    if (state.tension >= 2) return {text:'Honestly? I’m still thinking about what happened between us.', event:'ordinary'};
    if(state.trust<2)return {text:'I’m not ready to get into family stuff. We can talk about the neighborhood.',event:'ordinary'};
    return remembered(opening, question, 'ordinary', 'people in my life');
  }
  if (text === normalize(question) && heard(opening)) return remembered(answer, valueQuestion, 'connection', 'what we talked about');
  if (text === normalize(valueQuestion) && heard(answer)) return remembered(character.ideal, supportQuestion, 'connection', 'what matters to me');
  if (text === normalize(supportQuestion) && heard(character.ideal))
    return {text:'Ask me how it went next time you see me. I’d like that.', followUp:flawQuestion, event:'connection', cue:'support'};
  if (text === normalize(flawQuestion) && state.closeness >= 3 && state.tension < 2 && (state.trust??4)>=4)
    return remembered(character.flaw, personalQuestion, 'ordinary', 'something I am working on');
  if (/\b(?:i feel lonely|ive been lonely|i had a rough day|im having a hard time)\b/.test(text) && state.tension < 2)
    return {text:character.warmth === 0 ? 'I don’t always know what to say. I can stay and listen, though.' : 'I’m glad you told me. What’s been the hardest part?', event:'connection', cue:'share'};
  if (text === normalize(interestQuestion) || /^(?:i like you romantically|do you (?:feel a spark|like me back))\b/.test(text)) {
    if (!romanceAllowed(character, state, playerAge)) return {text:'I like being friends. That’s where I want to keep this.', event:'ordinary'};
    if(state.trust<3 && !state.tension)return {text:'I need to feel comfortable with you again before we go there.',event:'ordinary'};
    if (state.tension || state.closeness < 4) return {text:state.tension ? 'I’d like to talk through what happened first.' : 'I’m still getting to know you. Give me a little time?', event:'ordinary'};
    return {text:state.chemistry ? 'Yeah, I still feel it. I’d like a date with you.' : 'I do. I was hoping you’d bring it up.', event:'mutual_flirt'};
  }
  if (/^(?:youre|you are) (?:pathetic|a loser|an idiot|worthless)\b/.test(text))
    return {text:character.sensitivity === 2 ? 'Wow. I thought I could trust you with that.' : 'Hey. That was out of line.', event:'hurt'};
  if (state.tension && /^(?:im sorry|sorry|i apologize|i shouldnt have|you deserved better)\b/.test(text))
    return {text:state.tension > 2 ? 'Thanks for saying that. I still need a minute.' : 'I appreciate you hearing me. We’re okay.', event:'repair'};
  return null;
}
