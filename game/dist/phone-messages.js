import {disagreement} from './neighbor-talk.js';
import {manner,personalLine,socialIntent} from './social-replies.js';
import { publicBuild } from './release-mode.js';
import { messageWindow } from './phone-relationships.js';
import { CALL_OUT, DELIVERY } from './garage.js';
import { formatMoney } from './money.js';

const oldScriptedReply = row => row.who==='them' && (row.source==='scripted' || row.source!=='model' &&
  /^(wait, what do you mean\?|i think i missed something\. what are you talking about\?|where for what\?)$/i.test(row.text));

export async function requestContactReply(rows,context,signal) {
  if (publicBuild) return localText(rows,context);
  const response = await fetch(context.contact ? './api/phone/contact' : './api/phone/maya',{
    method:'POST',headers:{'Content-Type':'application/json'},signal,
    body:JSON.stringify({rows:rows.slice(-messageWindow).filter(row=>!oldScriptedReply(row)).map(({who,text})=>({who,text})),context}),
  });
  if(!response.ok)return '';
  return await response.json();
}

function conversation(rows) {
  const sent = rows.filter(row => row.who === 'me');
  const previous = rows.filter(row => row.who === 'them').slice(-3).map(row => row.text);
  const latest = sent.at(-1)?.text.toLowerCase().replace(/’/g, "'") ?? '';
  return {
    latest, earlier: sent.slice(-3, -1).map(row => row.text.toLowerCase()).join(' '),
    choose(...options) {
      const fresh = options.filter(text => !previous.includes(text));
      const pool = fresh.length ? fresh : options;
      return pool[(sent.length - 1) % pool.length];
    },
  };
}

export function mechanicReply(rows, quote) {
  const { latest, earlier, choose } = conversation(rows);
  if (/^(thanks|thank you|ty|cheers|appreciate it)\b/.test(latest)) return choose('Anytime.', 'No problem.', 'You got it.');
  if (/\b(cab|taxi)\b/.test(latest) && /\b(deliver|bring|pick.?up)\b/.test(latest))
    return `It's ${formatMoney(DELIVERY)} to bring your cab around. Hit “Deliver my cab” on my contact card when you're ready.`;
  if (/\b(how much|price|cost|charge|quote|\d+ bucks|\d+ dollars)\b/.test(latest)) {
    if (quote?.condition >= 100) return "Looks fine from here. I wouldn't pay for a call-out.";
    if (quote) return `${formatMoney(quote.price)} total. That includes me coming out.`;
    return `Call-out is ${formatMoney(CALL_OUT)}. Get in the car and I can give you the full number.`;
  }
  if (/\b(where|how long|when|eta|come|on my way|send help|asap)\b/.test(latest) ||
      /^(yes|yeah|yep|ok|okay|please)\b/.test(latest) && /\b(repair|tire|tyre|broken|car|engine)\b/.test(earlier))
    return choose("Stay with the car and give me a call.", "I'm at the shop. Call when you're by the car.");
  if (/\b(tire|tyre|flat|wheel|puncture)\b/.test(latest)) return choose('Is it losing air or can you see damage to the wheel?', 'Flat tire? Are you pulled over somewhere?');
  if (/\b(smok\w*|engine|won'?t start|breakdown|broke down|broken|crash\w*|help|car)\b/.test(latest))
    return choose("What's it doing? Won't start, or did you hit something?", 'Can you still move it, or is it stuck where it is?');
  if (/^(hi|hey|hello|yo)\b/.test(latest)) return choose("Hey. What's up with the car?", 'Hey, what are you driving?');
  return choose("Didn't catch that. What's happening with the car?", 'Send me what the car is doing when you try to drive it.');
}

// Text messages can affect trust without starting a physical encounter.
export function textReaction(character,state,rows){
  const message=rows.at(-1)?.text||'';
  const s=message.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const intent=socialIntent(message);
  const voice=manner(character,(character.seed%101)/100);
  const answer=kind=>personalLine(voice,kind,character.seed+rows.length,rows);
  if(intent==='threat')return {text:voice==='blunt'?'I’m saving that message. Leave me alone.':'Please don’t contact me like that again.',event:'hurt',cue:'threat'};
  if(intent==='insult')return {text:state.dating?'That hurts coming from you. Why would you send me that?':answer('insult'),event:'hurt'};
  if(intent==='compliment')return state.tension || state.trust<2?
    {text:'I’d rather talk about what happened first.'}:{text:answer('compliment'),event:'connection'};
  if(intent==='apology' && state.tension)return {text:state.tension>2?'I read your message. I’m still upset. Give me a little time.':'Thanks for owning it.',event:'repair'};
  if(/^(?:why (?:are you|you) (?:so )?(?:upset|mad|angry|scared)(?: (?:with|at|of) me)?|what did i do(?: wrong)?|are you (?:still )?(?:mad at me|upset))$/.test(s))
    return {text:disagreement(state)};
  return null;
}

export function localText(rows,context){
  const {latest,choose}=conversation(rows),bond=context.relationship||{};
  const s=latest.replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  const scripted=text=>({text,source:'scripted'});
  if(/^(?:bye|goodnight|night|gn|good night|see you|see ya|talk later)\b/.test(s))
    return scripted(choose('Talk later.','Take care.','Get home safe.'));
  if(/^(?:thank you|thanks|appreciate it|ty)\b/.test(s))return scripted(choose('Of course.','You got it.','Anytime.'));
  if(bond.unresolvedConflict)return scripted(choose('Are we going to talk about what happened?','I’m still bothered by our last conversation.'));
  const spot=context.nearby?.find(p=>s.includes(p.kind));
  if(spot && /\b(?:where|near|recommend|find|good|place|best|suggest)\b/.test(s))
    return scripted(choose('I’d try '+spot.name+'. It’s close.','Have you looked at '+spot.name+'?'));
  if(/^(?:yes|yeah|sure|ok|okay|sounds good|cool)\b/.test(s))
    return scripted(context.plan?'We’re still on. '+context.plan:choose('Okay. Let me know what you’re thinking.','All right, I’m listening.'));
  if(/^(?:no|nah|nope|not now|maybe later)\b/.test(s))return scripted(choose('Okay. No pressure.','Another time, then.'));
  if(/^(?:wya|where (?:are you|you|r u)|what (?:are you|you) doing|wyd|whats up)\b/.test(s))
    return scripted(context.plan?'We’ve got plans. '+context.plan:choose('Out for a walk. What are you up to?','Getting a minute to myself. What’s happening?','Deciding what to have for dinner. Any ideas?'));
  if(/^(?:hi|hey|yo|hello|sup|how are you|hows it going)\b/.test(s))
    return scripted(choose('Hey, glad you reached out. How’s your day going?','Hey! Anything good happen today?','Hi. You’ve got me for a minute. What’s up?'));
  if(/\b(?:missed|late|stuck|canceled|delayed)\b.*\b(?:train|bus|ferry|subway)\b/.test(s))
    return scripted('Ugh. I hope you don’t have to wait too long. Text me when you’re moving.');
  return scripted(latest.includes('?')?choose('What made you think of that?','I don’t know enough to say. What do you think?','Can you ask me that another way?'):
    choose('Tell me a little more.','How did that come up?','How are you feeling about that?'));
}
