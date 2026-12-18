// A regular's notebook. The display, keycaps and hands use the same
// layout. Character times are local to a break between two drinks.
import {sipElapsed} from './service-timing.js';

export const KEY_SURFACE=.0151,TRAVEL=.00155;
export const keys=[];
const byChar=new Map();
function row(z,cells){
  const units=cells.reduce((sum,k)=>sum+(k.w||1),0);
  const pitch=.269/units;
  let x=.1345;
  for(const {name,w=1,finger=0} of cells){
    const width=w*pitch,side=finger>0?'l':'r';
    const key={x:x-width*.5,z,w:width-.002,name,side,finger:Math.abs(finger),id:keys.length};
    keys.push(key);
    if(finger)byChar.set(name,key);
    x-=width;
  }
}
const letters=(line,digits)=>Array.from(line,(name,i)=>({name,finger:digits[i]}));
row(.078,[...letters('1234567890-=',[]),{name:'delete',w:1.62}]);
row(.059,[{name:'tab',w:1.5},...letters('qwertyuiop',[5,4,3,2,2,-2,-2,-3,-4,-5]),{name:'['},{name:']'}]);
row(.04,[{name:'caps',w:1.72},...letters("asdfghjkl;'",[5,4,3,2,2,-2,-2,-3,-4,-5,-5]),{name:'return',w:1.74}]);
row(.021,[{name:'shift',w:2.2},...letters('zxcvbnm,./',[5,4,3,2,2,-2,-2,-3,-4,-5]),{name:'shift',w:2.2}]);
row(.002,[{name:'fn'},{name:'ctrl'},{name:'alt'},{name:'cmd',w:1.3},{name:' ',w:5.5,finger:-1},
  {name:'cmd',w:1.3},{name:'alt'},{name:'◀'},{name:'▶'}]);

// Original short pieces set along the same walk. On the desk the
// final line appears one character at a time, including the spaces.
const pages=[
  ['Bleecker Street','The last record shop was still open.',
    'I gave him the first four notes.','he knew the song before the fifth.'],
  ['The local','I had the whole car to myself.',
    'At Prince a man got on with a cello.','he took the seat beside me.'],
  ['At the old bakery','A woman in line passed me a peach.',
    'I asked her what I owed her.','she said it was the last of summer.'],
  ['Night crossing','We missed the boat by half a minute.',
    'You had two coffees in your hands.','i think we meant to miss it.']
];
export const drafts=pages.map(([title,first,second,line],page)=>{
  let at=2.12;
  const strokes=[],l=[],r=[];
  for(const [i,c] of Array.from(line).entries()){
    const key=byChar.get(c);
    const stroke={key,at,count:i+1};
    strokes.push(stroke);
    (key.side==='l'?l:r).push(stroke);
    const accent=((i*23+page*41)%17)/16;
    at+=.158+.135*accent+(c===' '?.125:0)+(i===15?.762:0);
  }
  return {title,first,second,line,l,r,strokes,end:at};
});

const ease=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
export function keyPressure(stroke,time){
  const t=time-stroke.at;
  return ease((t+.067)/.067)*(1-ease((t-.037)/.071));
}

// Read the current draft directly from the clock. Leaving the room,
// pausing or skipping a draw does not consume a letter or reset a hand.
export function cafeDraft(desk,mark,time){
  const cycle=Math.floor((time+mark.offset)/mark.interval);
  const age=sipElapsed(mark,time)-mark.duration;
  const remaining=mark.interval-mark.duration-age;
  const swap=age<1.073;
  const page=((cycle+desk.index-(swap?1:0))%drafts.length+drafts.length)%drafts.length;
  const draft=drafts[page];
  const t=swap?draft.end+1:age;
  let index=0;
  while(index<draft.strokes.length && draft.strokes[index].at<=t)index++;
  const before=draft.strokes[index-1],after=draft.strokes[index];
  const stroke=after && after.at-t<.067?after:before;
  const depth=stroke?keyPressure(stroke,t):0;
  const amount=ease(age/.655)*ease(remaining/.69);
  const touch=ease((age-.486)/.354)*(1-ease((age-1.287)/.544));
  const drag=ease((age-.846)/.417);
  const review=swap?1-ease(age/.74):ease((t-draft.end)/.867);
  const blink=(time%1)<.61 || depth>0;
  const screen=[page,index+(blink?.5:0),stroke?.key.id??-1,depth];
  return {time:t,age,amount,touch,drag,review,screen,draft,stroke,pressed:before};
}

// Finish a sip before turning, then leave the cursor on the same
// sentence through the conversation. Ease back into the typing pose
// before the next keystroke instead of skipping ahead by a whole page.
const pauses=new WeakMap();
export function deskSession(desk,mark,time,talking){
  let state=pauses.get(desk);
  if(!state || state.mark!==mark || time<state.time){
    state={time,mark,held:0,turn:0};
    pauses.set(desk,state);
  }
  const dt=time-state.time;
  const elapsed=sipElapsed(mark,state.time-state.held);
  const look=!!talking && elapsed>=mark.duration;
  if(look || state.turn>0)state.held+=dt;
  state.time=time;
  state.turn=Math.max(0,Math.min(1,state.turn+dt*(look?3:-2.5)));
  const clock=time-state.held;
  const draft=cafeDraft(desk,mark,clock);
  draft.listening=ease(state.turn);
  const weight=1-draft.listening;
  if(weight<1){
    draft.amount*=weight;
    draft.screen[3]*=weight;
    draft.pressed=null;
  }
  return {clock,draft};
}
