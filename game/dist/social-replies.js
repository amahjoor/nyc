// Replies are grouped by intent and temperament. The first person who
// pushes back and the one who walks away shouldn't share a punchline.
export function manner(character,nerve){
  if(nerve>.69)return 'blunt';
  if(character.sensitivity===2 && nerve<.32)return 'wary';
  if(character.warmth===2)return 'warm';
  if(character.sociability===2)return 'outgoing';
  return character.sensitivity===0?'dry':'reserved';
}

const voices={
  blunt:{
    insult:['Who put a quarter in you?','Run that by me again, nice and slow.','You got a problem, say what it is.'],
    threat:['You sure you want to finish that thought?','Take a step back. That’s the last time I ask.','You don’t get to tell me where to stand.'],
    apology:['All right. We can leave it right there.','I heard you. Give me some room now.'],
    compliment:['I do all right. Appreciate you saying so.','Hey, I’ll take it.'],
    bump:['Watch those elbows, will you?','You almost took my shoulder off.'],
    hello:['Well, look who it is.','Hey. You good?']
  },
  wary:{
    insult:['Why would you say that to me?','I was just minding my business.','Can you leave me alone? Please?'],
    threat:['Okay, okay. I’m moving.','I don’t want trouble. Just let me go.','Please don’t follow me.'],
    apology:['Okay. You scared me a little.','I appreciate that. I didn’t know what was happening.'],
    compliment:['Really? I needed that today.','That took me by surprise. Thank you.'],
    bump:['Oh! Sorry, I didn’t see you.','Whoa, give me a second.'],
    hello:['Hey, I remember you.','Hi again. I wasn’t sure if you saw me.']
  },
  warm:{
    insult:['Hey, we were having a nice minute here.','Well, that stung a little.','I hope the rest of your day goes better than this.'],
    threat:['Hey, easy. We can both just walk away.','You’re making me nervous. Give me some space.','Okay. I hear you. I’m leaving.'],
    apology:['We’re good. Take a breath.','Thanks for coming back and saying that.'],
    compliment:['Aw, look at you making my day.','Thank you. That means a lot, actually.'],
    bump:['Oop! You all right there?','That was close. You okay?'],
    hello:['There you are! How’ve you been?','Hey! Good to see a familiar face.']
  },
  outgoing:{
    insult:['Oh, everybody heard that one. You proud?','Who’s writing your material? You should get a refund.','Was that the whole act?'],
    threat:['You want the whole block over here? Keep going.','Hey, can somebody get this person away from me?','Back up! Everybody can see you!'],
    apology:['Truce. Tell your friends we had a very mature discussion.','All good. No hard feelings.'],
    compliment:['Little louder, my friends need to hear this.','See, that’s what I’ve been telling people!'],
    bump:['Easy, there’s no prize for first place.','Hey, I’m walking in this body!'],
    hello:['My favorite troublemaker! What’s new?','Hey, we meet again. You following me or am I following you?']
  },
  dry:{
    insult:['Was that better in your head?','You practice that on the way over?','And here I was worried we’d run out of things to discuss.'],
    threat:['Quite the speech. I’m going to go now.','You can have the whole sidewalk. Congratulations.','All yours. Try not to hurt yourself.'],
    apology:['Apology accepted. Let’s never do that again.','All right. I’ll cancel the parade.'],
    compliment:['I’m putting that on my résumé.','I’ll remember that the next time I look in a mirror.'],
    bump:['We merging lanes here?','Did your brakes go out?'],
    hello:['Back for more, huh?','Look at that. Small island.']
  },
  reserved:{
    insult:['Keep that to yourself.','What was that for?','I’m done talking to you.'],
    threat:['Okay. Just stay over there.','I’m going. Don’t come after me.','Look, I don’t want any part of this.'],
    apology:['All right. Thanks.','Okay. We’re square.'],
    compliment:['Oh. That’s kind of you.','Thanks. I appreciate it.'],
    bump:['Hey. Watch it.','Little space, please.'],
    hello:['Hey again.','Oh, hi. How’s it going?']
  }
};

export function personalLine(voice,kind,seed,avoid=[]){
  const lines=voices[voice][kind],start=(seed>>>0)%lines.length;
  for(let i=0;i<lines.length;i++){
    const line=lines[(start+i)%lines.length];
    if(!avoid.some(r=>r.who==='them' && r.text===line))return line;
  }
  return lines[start];
}

// Recognize directed speech in typed and spoken turns. A story about
// somebody else or a question about an attack isn't a threat to this NPC.
export function socialIntent(input){
  const s=input.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim()
    .replace(/^(?:hey |yo |listen |look |man |dude |bro )+/,'');
  if(/^(?:sorry\b|my bad\b|im sorry\b|i apologize\b|i didnt mean (?:it|that)\b|i went too far\b|can we start over\b)/.test(s))return 'apology';
  if(/^(?:(?:you (?:better |need to )?)?(?:back (?:the (?:hell|fuck) )?(?:off|up)|stay away from me|watch your back|get out (?:of )?my (?:face|way))|or else\b|(?:ill|i will|im (?:going to|gonna)) (?:hurt you|beat (?:you|your)|kill you|knock (?:you|your)|make you pay))\b/.test(s))return 'threat';
  if(/^(?:(?:you(?:re| are)? |what a |such a |you sound like |you look like )?(?:(?:such |so |really |an? |damn |fucking )*(?:idiot|loser|jerk|moron|asshole|clown|chump|pathetic|ugly|worthless|stupid|dumbass|boring|creep|lame|trash|sucker))|you (?:suck|stink|smell bad)|shut (?:the (?:hell|fuck) )?up|(?:screw|fuck) you|piss off|go to hell)\b/.test(s))return 'insult';
  if(/^(?:you(?:re| are) (?:really |so |pretty )?(?:cool|nice|sweet|funny|kind|awesome|amazing|the best|a good friend)|(?:i (?:like|love)|nice) (?:your )?(?:jacket|shoes|outfit|style|hat|hair|smile|shirt|taste|vibe)|you look (?:nice|great|sharp)|nice work)\b/.test(s))return 'compliment';
  if(/^(?:what (?:are you|you) (?:up to|doing)(?: here)?|whats up|hows (?:life|it going|your (?:day|night|shift)(?: going)?)|you (?:from around here|come here often)|how are you(?: doing)?)$/.test(s))return 'start';
  return null;
}
