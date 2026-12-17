import {playerUpdate,replySuggestions} from './life-news.js';
import {declinesOuting, findMeetingPlace, readOuting} from './social-outings.js';
import {formatClock} from './atmosphere.js';

const minute = n => Number.isSafeInteger(n) && n>=0 ? n : null;
const clean = s => typeof s==='string'?s.slice(0,240):'';

export function readCadence(raw) {
  return {due:minute(raw?.due),sent:minute(raw?.sent),count:minute(raw?.count) ?? 0,
    awaiting:raw?.awaiting===true, checkedBack:raw?.checkedBack===true, sharedUpdate:raw?.sharedUpdate===true,
    askedAbout:clean(raw?.askedAbout),remembered:clean(raw?.remembered),addressed:clean(raw?.addressed)};
}

// These intervals are in city minutes. They are pacing choices for the game.
export function nextReach(person,bond,minute,count,soon=false) {
  const c=person.character, spread=(c.seed%167+count*73)%173;
  if (soon) return minute+75+(2-c.sociability)*50+spread;
  return minute+1080+(2-c.sociability)*420+(2-c.warmth)*180+c.planning*150+spread-Math.min(8,bond.closeness)*35;
}

export function reachOut(person,bond,cadence,now,places,closed) {
  const c=person.character;
  if (bond.tension>=2) {
    if (!bond.conflict || cadence.addressed===bond.conflict) return null;
    return {outreach:'space',text:'I’m still thinking about what happened. Can we talk about it when you have a minute?'};
  }
  if (bond.closeness<3 || bond.trust<3 || bond.tension) return null;
  if (cadence.awaiting) return {outreach:'hello',text:'Hey, you crossed my mind today. Have you had a minute to yourself lately?'};
  const update=playerUpdate(bond);
  if(update && update.check!==cadence.askedAbout)return {outreach:'checkin',text:update.check};
  if (bond.lastOuting && cadence.remembered!==bond.lastOuting) {
    const where=bond.lastPlace?' at '+bond.lastPlace:'';
    const text=bond.lastOuting.includes('splitting the house special')?'Still thinking about that house special'+where+'. Good call sharing it.':
      bond.lastOuting.includes('second date')?'I meant what I said'+where+'. I’d like to see you again.':
      bond.lastOuting.includes('scrolling') || bond.lastOuting.includes('looking at your phone')?'Next time we get together, could we put our phones away for a bit?':
      /walked together|went for a walk|took a walk/i.test(bond.lastOuting)?'I liked having that time to walk and talk. How’s the rest of your day going?':
      'Glad we got to catch up'+where+'. How’s your day going?';
    return {outreach:'visit',text};
  }
  if (!cadence.sharedUpdate && bond.memories.some(m=>m.who==='them' && (m.quote===c.bond[0] || m.quote===c.bond[2])))
    return {outreach:'news',text:c.update[0]};
  if (cadence.count%3!==2) {
    const preferred=(bond.dating || bond.chemistry>=2) && now.hours>=16?'date':c.sociability===2 && now.hours>=17?'bar':
      c.sociability===0 && now.hours<17?'walk':'meal';
    for (const kind of new Set([preferred,'meal'])) {
      if (declinesOuting(kind,c,bond,now.playerAge)) continue;
      const place=findMeetingPlace(kind,places(),now,closed);
      if (!place) continue;
      const text=kind==='walk'?'Up for a walk? We could meet outside '+place.name+'.':kind==='date'?'Want to make it a date at '+place.name+'?':
        kind==='bar'?'Feel like a drink at '+place.name+'?':
        (c.planning===2?'I’ve got a little time today. Want to meet at ':'Hey, up for a bite at ')+place.name+'?';
      return {outreach:'invite',text,offer:{kind,place,expires:now.socialMinute+180}};
    }
  }
  const messages=['Hey, you crossed my mind today. How’ve you been?','Got a minute? I’d love to hear what you’ve been up to.','Feels like a good day to catch up. How’s yours going?'];
  return {outreach:'hello',text:messages[(c.seed+cadence.count)%messages.length]};
}

export function suggestedResponse(row,person) {
  if (!person?.social) return [];
  switch(row?.outreach) {
    case 'checkin': return replySuggestions(row);
    case 'invite': return ['Yes, meet you there.','Another time?'];
    case 'news': return [person.character.update[1]];
    case 'visit': return ['I’m glad we got to catch up.'];
    case 'hello': return ['Good to hear from you. How are you?'];
    case 'space': return ['I’m sorry about what happened.'];
    default: return [];
  }
}

export function answerReach(row, text, person, now, invite) {
  const quick=suggestedResponse(row,person);
  if (!quick.length) return null;
  const words=text.toLowerCase().trim().replace(/[’']/g,'').replace(/[.!?]+$/,'');
  if (row.outreach==='invite') {
    if (/\b(?:another time|some other time|tomorrow|next (?:week|weekend|time)|maybe later|not (?:now|today|tonight)|cant (?:today|tonight|make it))\b/.test(words) ||
        /^(?:no(?: thanks)?|cant|i cant|sorry,? (?:im busy|i cant))\b/.test(words))
      return {text:'Another time works. Catch you later.'};
    const aboutPlace=/^(?:where\b|which (?:place|corner|one)\b|out front\b|outside\b)/.test(words);
    const aboutTime=/^(?:when\b|what time\b|still (?:free|around)\b|are you still (?:free|around)\b)/.test(words);
    const accepts=/^(?:yes|yeah|yep|sure|sounds good|im in|lets do it|see you there|ok(?:ay)?)\b/.test(words) &&
      !/\b(?:but|cant|unless|if|not|maybe|later|instead)\b/.test(words) && !text.trim().endsWith('?');
    if (!accepts && !aboutPlace && !aboutTime) return null;
    const offer=readOuting(row.offer);
    if (!offer || minute(row.offer?.expires)==null || minute(now.socialMinute)==null || now.socialMinute>=row.offer.expires)
      return {text:'That window’s passed. Let’s make a fresh plan.'};
    if (aboutPlace || aboutTime) {
      const clock=formatClock((row.offer.expires%1440)/60).toLowerCase();
      return {outreach:'invite',offer:row.offer,text:aboutPlace?'Out front at '+offer.place.name+'. Does that work for you?':
        'I can make it if we meet before '+clock+'. Work for you?'};
    }
    return {text:invite(person,offer.kind,offer.place)};
  }
  if (text.toLowerCase()!==quick[0].toLowerCase()) return null;
  switch(row.outreach) {
    case 'news': {
      const answer=person.character.update[2];
      return {text:answer,event:'connection',cue:'follow',memory:{key:'news from my life',who:'them',quote:answer}};
    }
    case 'hello': return {text:'Doing all right. It’s nice to hear your voice, even on a screen.',event:'connection'};
    case 'visit': return {text:'Me too. Let’s make time for it again.'};
    // An apology goes through the same repair rules as a face-to-face one.
    default: return null;
  }
}
