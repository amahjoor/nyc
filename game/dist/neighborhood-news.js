// Each story has a second possible ending. The choice changes the news
// you get if you remember to ask the next time you see that person.
// [other choice, immediate reply, check-in, first outcome, second outcome]
const news={
  radio:['Tell her you’re tuned in before she starts.','Yeah. A little less lonely that way.','How was your sister’s radio show?','She picked up, I laughed, she said my full government name on the air.','I texted her. She opened with the song our dad used to play.'],
  pigeons:['Keep an eye on the little ones.','You think they’re planning something?','How’s the pigeon with the white wing?','Still the boss. He’s got a whole second crew over by the bus stop.','You called it. Two of the little ones ran off with his lunch.'],
  moving:['Tell them to trade it for a keyboard.','I’ll offer to carry the batteries.','How’d it go with the piano?','They got movers. I made the mistake of picking up when they asked about a couch.','Know anybody who wants a piano? We’re going electric.'],
  soup:['Maybe offer your neighbor a lesson.','She’s got a nice voice, actually.','Any more soup from your neighbor?','She caught me singing in the hall. Now she wants to know if I do weddings.','We did a duet over the stove. First time I’ve heard her miss a note.'],
  rent:['Ask if the playground comes with it.','Yeah. I want the swing in writing.','What happened with the apartment by the school?','I went back at recess. Twenty kids playing recorder. I kept looking.','I asked about the swing. Broker came back with fifty off the rent.'],
  movie:['I hope the fan’s getting a credit.','It should get my check. It did all the work.','Ever find out what you were in?','A commercial for air conditioners. My mother’s seen it more than I have.','The ad came out. A close-up of that stupid fan and half my sleeve.'],
  late:['Take the cook out for breakfast one day.','He’d complain about the eggs.','How’s the breakfast crew?','Somebody took my seat by the outlet. The cook ran me an extension cord.','We had breakfast on his day off. He liked the eggs. Hated the coffee.'],
  quiet:['Look for me waving back from the other side.','Wear something bright.','Been down by the river lately?','Yeah. Saw the moon in the water and almost missed my bus home.','Saw somebody in orange waving like crazy. That better have been you.'],
  morning:['You two should take that rope outside.','I’ll scout a spot in the park.','Still jumping rope with the neighbor?','I can go a whole minute now. My downstairs neighbor came up to tell me.','There’s four of us in the park now. Nobody’s up before eight.'],
  rain:['Ask for a job. He needs a demonstrator.','I’ve got the broken umbrella ready.','How’d the umbrella business turn out?','I bought one from the hardware store. Wind hasn’t picked up since.','I showed him the busted one in front of a customer. Got a replacement real quick.'],
  bench:['Go tell them which way to go.','You’re assuming I know.','Did those people ever find their way?','They got in a cab. We all watched it go a fifth way.','I walked them there. Turns out we were standing by the back entrance.'],
  counter:['You should’ve said “transfer here.”','I’m saving that one.','Any more people trying to pay with a MetroCard?','Same guy. He brought cash and the exact change in a little envelope.','I got to use your line. He went and made me repeat it to his wife.'],
  queue:['Where do you hide when the tour comes back?','Behind the tallest one.','Any more tour groups?','Another one today. They’d drawn a star on the map where the bathroom is.','I slipped in with them. Got two blocks of local history on my break.'],
  cafe:['Ask him if he needs a partner.','Actually, I could use a few extra bucks.','What’s the story with your roommate and the dogs?','Dog walker. And he paid the rent early. I owe him an apology.','I took the little one out. Turns out the little one thinks he’s a horse.'],
  sketch:['You should give somebody their portrait.','I’d have to get up the nerve to ask.','How’s the sketchbook coming?','I had five copies bound at the print shop. The guy there asked for number six.','I gave a drawing to a couple. It was their first date. They both wanted it.'],
  dinner:['Bring a baseball next time.','I still have one with his handwriting on it.','Been back for your Thursday fries?','Yeah. Sat in his seat for a change. You can see the kitchen from there.','Brought the ball. Turns out the guy at the register played second with my dad.'],
  bakery:['Save me the next crooked one.','Get here before I do and it’s a deal.','Any more crooked ones?','I made a whole tray by accident. The boss wants them like that now.','I set one aside. Then I had to explain to the boss who I was saving it for.'],
  server:['Just write the date on it.','That’s a lot safer.','What went on the birthday and divorce cake?','I wrote “Many happy returns.” The divorce was the one who laughed.','Wrote the date. They ordered another for the same day next year.'],
  cook:['Put it on the menu as “what they’re having.”','I might put your name under it.','Still making that one order?','Lasted to closing. I can do it with my eyes shut now.','We put up your sign. Two people pointed at it from outside.'],
  bar:['Play it one more time at closing.','That’ll clear the place.','Did they ever quit asking for that song?','They came back with the lyrics printed out. Still got the chorus wrong.','We played it at closing. They sang the whole way down the block.'],
  pages:['Write your number inside the next one.','Or an address for postcards.','Any luck finding your old book?','Found a copy with my name, wrong handwriting. Now I’m looking for them too.','I put a return address in another one. Got a postcard from Buffalo.'],
  records:['Play it for your mom without warning.','That is incredibly sneaky. I love it.','Did you ever find your mom’s live record?','Found a copy. She signed the sleeve and still swears it isn’t her.','I played it at dinner. She yelled along with herself at exactly the right time.'],
  gym:['Give it a day off.','I’m terrible at resting. Worth a shot.','Did you get that last rep?','Got it! Nobody was looking. I had to tell the guy at the desk.','Took the day off like you said. Came back and got two extra.'],
  court:['Bet he can’t make it with his eyes closed.','I’ve got a dollar says he’ll try.','How about that guy who never missed?','He guarded the smallest guy on the court. Got cooked.','One shot, eyes shut, nothing but net. I owe somebody a dollar.'],
  train:['I’d settle for a train.','Let’s start small.','Did you ever get that seat on the train?','A whole row. Then I figured out why it was empty.','I walked. Beat the train by two blocks.'],
  rider:['Try “aisles.”','Hang on. That works.','Did you finish the crossword?','Right before my stop. I put “pocket” in the margin for luck.','Yeah, “aisles” got me the whole corner. You’re on my team next time.'],
  coffee:['They should switch sides tomorrow.','I’d buy a coffee just to watch that.','Who won the argument over the sunny side?','It started raining. They shook hands and went inside.','They switched spots. Each is now convinced the other guy was right.'],
  barber:['He should bring a more recent picture.','I’ll take one myself.','How’s the guy with the old haircut?','Came in with a photo of his brother. We’re going back another decade.','Took his picture. He’s already used it to get a date.'],
  encore:['Ask them for a song.','I’ll write it on a bedsheet.','How’s the courtyard band?','I clapped. Seven other windows opened. We had no idea there were so many of us.','I hung up my request. They played it twice. I’ve gotta buy a new sheet.'],
  keys:['Put a sign in the lobby.','“Will the real Tony please stand up?”','Did you get your keys back?','I asked all four. The fish guy was the only one without a license.','Three Tonys came downstairs. The other two sent their wives. We got it sorted.'],
  cake:['Buy him the first slice tomorrow.','He’s gonna ask for that in writing.','Did you make peace with your brother over the cake?','I gave him half. He took out a ruler to check.','Went back at opening. He was already outside, saving me a spot.'],
  shoes:['He might as well try dancing in them.','There’s a joke in there somewhere.','Still thinking about those two left shoes?','Saw him again. One of each this time. I almost congratulated him.','I told my dance teacher. She’s been using that line on me all week.'],
  pigeonPost:['Do you know where he moved to?','I know somebody who would.','Any word from the fruit guy?','He’s got a group chat now. I’m up to seventy unread messages.','Found him two blocks over. He knew I was looking before I got there.'],
  flatmates:['Learn how to make those ice cubes.','I think I know where the mold is.','How was the house meeting about the ice?','I confessed. My roommate wanted to know if it looked good in milk.','I made a whole tray. The charges were dropped.'],
  neon:['See if they’ll sell you the old letters.','I’ve got room for an F.','What happened with the laundry sign?','They fixed it. Ash misses it too.','They gave me a W. You can see it from the street if my light’s on.'],
  double:['Tell them you’re off the clock.','I should start carrying a little sign.','Any more packages for the post office?','Met my double. Same chin. Completely different attitude.','Somebody asked about stamps. I told them I was on vacation.'],
  lunch:['Get the usual with one thing on the side.','You know what? That’s how I’m doing it.','Did you change up your usual?','Same order. They had it ready before I sat down.','I got a different side. Now they ask if I want the old usual or the new one.'],
  table:['You should get him a round of applause.','I’ll have to get the timing right.','Did the guy practicing his proposal come back?','Yeah. His hands were shaking so hard she opened the ring box for him.','She said yes and we all cheered. I might’ve started a little early.'],
  regular:['Rest. Final answer.','You know, that might be it.','What was the answer to that crossword clue?','Tips. They drew a big check mark next to it and left a twenty.','It was “rest.” They left me a little pillow from an airplane.'],
  shift:['You should bring her one next time.','Maybe I could get her name on it.','Any news from the lady with the spare spoon?','She checks my apron every time she comes in.','Got her a tiny silver one. She wears it on a chain.'],
  sauce:['Let her teach you the recipe.','I’m gonna need a bigger notebook.','Did your aunt let you near the sauce again?','I handed her a jar with a bow. She took the bow.','She let me watch. Turns out there’s a whole second pot I didn’t know about.'],
  kitchen:['Try a little cinnamon on that.','I could get fancy.','Anything new on the after-work menu?','Got milk. Forgot cereal. Big night for bananas.','Your cinnamon made the cut. I’m charging extra now.'],
  lastCall:['I’m stealing that napkin trick.','Get a good pen first.','Still getting those two in for water and an olive?','Every week. There’s a little heart on the napkin now.','Yeah. They told me to tell you the pen was borrowed.'],
  tab:['So who paid in the end?','They split it down to the penny.','Any more arguments about the tab?','Same two. They gave me a roll of quarters this time.','Next time one of them paid before the other one got here.'],
  foam:['I’d put that screw back.','All right. Give me a minute.','How’s the coffee machine?','Nothing exploded. The screw was from my glasses.','The repair guy came in. Turns out he’s been looking for that screw for a month.'],
  names:['Try giving them a new name yourself.','I’ve always wanted to yell “Your Majesty.”','Who was the Captain this time?','Admiral. Came up with a little speech and everything.','I went with Your Majesty. Got a bow and a five.'],
  dough:['Ask him what his favorite is.','I’ve never actually asked.','How’s the driver on the first bus?','He got lemon before I put a foot on the step.','I asked him what he liked. He said the company.'],
  dozen:['What if you hide two?','I like the way you do math.','Still hiding one under the paper?','I forgot I’d done it at lunch. Surprised myself.','We tried two. The kids found them before the box was out the door.'],
  returns:['Ask them if they knew your grandfather.','I think I know how to reach them.','Still have your grandfather’s old receipt?','Found a frame for a dollar. He’d be proud.','They knew him! They brought in a picture of him playing cards.'],
  change:['Try paying it forward.','I can probably do a little magic myself.','Seen the guy with the quarters again?','He came in with a bag of laundry. Took a bow at the door.','I did his trick back to him. He said I had good timing.'],
  cut:['Give the tall one a buzz cut.','That might get us halfway there.','How’d the twins make out?','They fooled their coach. Their mother took one look and started laughing.','We went short. Now the tall one keeps coming in to make sure it stays that way.'],
  chair:['Ask the next one to hire you.','I’d need business cards.','Any luck with those interviews?','My guy got the job! First thing he did was book a cut for his first day.','I got a call to do a whole office before picture day. You were onto something.'],
  window:['Give them a day out instead.','There’s a boat ride they’ve been talking about.','Did the gift go over okay?','They liked it. Spent twenty minutes looking for the receipt.','We went out on the water. They bought the tickets home.'],
  list:['Call somebody at home.','Let’s hope they know where the fridge is.','Did you remember the shopping list?','Soon as I stepped outside. Batteries.','I got a picture of the fridge. Right under the lobster it said “milk.”'],
  booth:['Save that track for the end.','Yeah. Send everybody home moving.','How’d your set go?','The one with the coats went first. That got everybody out there.','Closed with that track. Even the guy sweeping up was into it.'],
  sound:['Hand them the headphones.','I kind of want to see what they’d do.','Did you figure out that song request?','Took five tries. They bought me a drink for every miss.','They found it in ten seconds. It was the first one. They just liked the game.'],
};

export function storyChoice(id){
  return news[id]?.[0];
}
export function choiceResult(id){
  return news[id]?.[1];
}
export function readCheckIn(saved){
  const id=saved?.story;
  if(typeof id!=='string' || !Object.hasOwn(news,id))return null;
  return {story:id,other:saved.other===true};
}

export function checkIn(saved){
  if(!saved)return null;
  const words=news[saved.story];
  return words?{question:words[2],reply:words[saved.other?4:3]}:null;
}
