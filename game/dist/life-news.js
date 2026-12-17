// What the player volunteered. Keep callbacks specific to this relationship
// and avoid repeating the player's free text in a notification.
const news=[
  {
    key:'new job',match:/^i (?:just |finally )?(?:got|started|landed|accepted) (?:a |the |my )?(?:new |first )?job\b/,
    replies:['Hey, congratulations. Save that first pay stub. I still have mine.','You got it! What are you going to do with that first paycheck?','That’s big. I hope somebody remembers to show you where the good coffee is.'],
    check:'How’s the new job going? Figured I’d give you a few days to settle in.',
    yes:'I’m getting the hang of it.',no:'I still feel out of place.',
    answers:['Look at you. Pretty soon they’ll be sending the new people to you.','I ate lunch on the stairs my first week. Want some company on your break?'],
  },
  {
    key:'job search',match:/^i (?:just )?(?:lost my job|got (?:laid off|fired)|am looking for (?:a )?(?:job|work)|need (?:a job|work))\b/,
    replies:['I’m sorry. You don’t owe me the whole story.','That’s a lot to carry around by yourself. I’ll keep an ear out for work.','I remember that feeling. Want me to listen or help you think of a next step?'],
    check:'Any luck with work? I’ve been thinking about you.',
    yes:'I have a lead.',no:'I’m still looking.',
    answers:['I’m rooting for you. Let me know what happens.','It’s a tough stretch. I’m glad you told me. I’ll keep asking around.'],
  },
  {
    key:'new place',match:/^i (?:just |finally )?(?:(?:rented|got|found|bought) (?:a |my |the )?(?:new |first )?(?:place|apartment|house)|moved (?:here|in|to|into))\b/,
    replies:['Welcome to the neighborhood. Learn the name of the person with the spare keys first.','Congrats! Are you at the unpacking stage or the eating pizza on the floor stage?','First night in a new place always sounds strange to me. Every pipe’s got its own voice.'],
    check:'How’s the new place treating you? Got a favorite corner yet?',
    yes:'It’s starting to feel like home.',no:'Still living out of boxes.',
    answers:['I love that moment when you stop reaching for the wrong light switch.','Do one box tonight. Call that a win. I had one marked “misc” for two years.'],
  },
  {
    key:'performance',match:/^i (?:just |finally )?(?:booked (?:a |my )?(?:first )?(?:gig|show)|(?:released|recorded|made|dropped) (?:a |my )?(?:new |first )?(?:record|track|album|song))\b/,
    replies:['Hey, putting your name on something takes guts. I’m happy for you.','That deserves an audience. Who was the first person you told?','I want to hear it in a room full of people who know the words.'],
    check:'How’s the music going? I want to hear what happened next.',
    yes:'People actually liked it.',no:'I’m having trouble finding an audience.',
    answers:['There it is. Somebody’s walking around with your tune in their head.','I’ve been to a show with four people there. Still one of my favorite nights. Keep going.'],
  },
  {
    key:'hard day',match:/^(?:i (?:had|have had|just had) a (?:hard|rough|bad|terrible|long) (?:day|week)|im (?:exhausted|stressed out|overwhelmed|having a (?:rough|bad|hard) (?:day|week))|today (?:was|is) (?:rough|awful|the worst))\b/,
    replies:['I’m listening. What was the hardest part?','Want to sit for a minute? We don’t have to fix it right now.','Some days the whole city feels too loud. You can tell me about it.'],
    check:'Last time we talked you had a lot going on. How are you holding up?',
    yes:'A little better today.',no:'Still a lot on my mind.',
    answers:['I’m glad. What made the difference?','I’m here. We can talk about it or take your mind off it. Your call.'],
  },
  {
    key:'win',match:/^i (?:just |finally )?(?:got (?:the |a )?(?:promotion|raise)|got promoted|passed (?:the |a |my )?(?:exam|test)|graduated|won (?:my |a |the )?(?:game|match|race|tournament))\b/,
    replies:['That’s a good feeling. Don’t let the day go by without celebrating.','Look at you! Who did you call first?','Wait a minute, that’s cause for a toast. Even if all we have is tap water.'],
    check:'Did you get a chance to celebrate your good news?',
    yes:'Yeah, we went out.',no:'I haven’t had a chance.',
    answers:['Good. You earned a night like that.','Then it’s still on the calendar. Pick a day and make it yours.'],
  },
];
const clean=s=>s.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const byQuestion=q=>news.find(item=>item.check===q);
export const playerUpdate=state=>{
  const last=state.memories?.findLast(note=>note.who==='me' && news.some(item=>note.key===item.key));
  return last && news.find(item=>item.key===last.key);
};
export function replySuggestions(row){
  const item=byQuestion(row?.text);
  return item?[item.yes,item.no]:[];
}
export function playerNews(character,state,rows){
  const quote=rows.at(-1)?.text;
  if(!quote || state.tension)return null;
  const words=clean(quote);
  const check=byQuestion(rows.findLast(row=>row.who==='them')?.text);
  if(check){
    const side=[check.yes,check.no].findIndex(s=>clean(s)===words);
    if(side!==-1)return {text:check.answers[side],event:'connection',cue:'share'};
  }
  if(quote.trim().endsWith('?'))return null;
  const item=news.find(item=>item.match.test(words));
  if(!item)return null;
  if(state.trust<2)return {text:'I hear you. I’m not really ready for a heart-to-heart yet.',event:'ordinary'};
  const index=(character.seed+character.warmth+character.sociability)%3;
  if(playerUpdate(state)?.key===item.key)
    return {text:item.replies[(index+1)%3],event:'ordinary'};
  return {text:item.replies[index],event:'connection',cue:'share',memory:{who:'me',quote,key:item.key}};
}
