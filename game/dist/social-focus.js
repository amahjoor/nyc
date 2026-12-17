// The quick choices apply to the person in focus. Normal controls resume on release.
//
// With nothing in hand, holding the focus button on somebody near brings up two prompts in the corner of the screen:
// Greet and Taunt. If that person has squared up, or is an officer who has come about one star, the same two keys
// are Defuse and Provoke. With a gun out the button aims and nothing is offered. No DOM and no three.js here.

/** How near somebody has to be for the player to turn to them, in metres. */
export const SOCIAL_RANGE = 6;
/** The keys, in the order the prompts are listed. */
export const SOCIAL_KEYS = { first: 'E', second: 'T', more: 'G' };

/**
 * What is offered for whoever the player has turned to.
 * @param {{officer?: boolean, hostile?: boolean, stars?: number, armed?: boolean, more?: boolean}} about
 *   `hostile`: they have squared up or are fighting; `stars`: the player's wanted stars; `more`: the longer menu
 *   (talk for a while, ask for change) can be opened for them.
 * @returns {{key: string, action: string, label: string}[]}
 */
export function socialPrompts({ officer=false, hostile=false, stars=0, armed=false, more=false,
  positive='Greet',negative='Taunt',threaten=false,pad=false }={}) {
  if (armed) return [];
  // From two stars the police are past talking.
  if (officer && stars >= 2) return [];
  const tense = hostile || officer && stars === 1;
  const rows = tense
    ? [{ key: SOCIAL_KEYS.first, action: 'defuse', label: 'Defuse' }, { key: SOCIAL_KEYS.second, action: 'provoke', label: 'Provoke' }]
    : [{ key: SOCIAL_KEYS.first, action: 'greet', label: positive }, { key: SOCIAL_KEYS.second, action: 'taunt', label: negative }];
  if(threaten && !officer && !tense)rows.push({key:'B',action:'intimidate',label:'Intimidate'});
  if (more && !tense && !officer) rows.push({ key: SOCIAL_KEYS.more, action: 'more', label: 'More' });
  if(pad)for(const row of rows)row.key=({E:'→',T:'←',B:'↓',G:'↑'})[row.key];
  return rows;
}

// What an officer says. Nobody else's words are written here: pedestrians answer from street-reactions.js.
export const OFFICER_LINES = {
  greet: ['Afternoon.', 'How are you doing?', 'Stay safe out there.', 'Morning. Everything all right?'],
  warn: ['Watch your mouth and keep walking.', 'I am going to pretend I did not hear that.', 'Move along. Last time I say it.'],
  stop: ['That is enough. Hands where I can see them.', 'All right. You are coming with me.'],
  letGo: ['All right. Go on, and keep it down.', 'I will let it go this once. Walk away.', 'Fine. Do not let me see you again today.'],
  refuse: ['Save it. Turn around.', 'Not this time. Hands behind your back.'],
};
