// Layout in display pixels. The rig taps the same key centres that are
// painted once into the screen atlas. Each thread has its own cadence.
export const keyRows=['qwertyuiop','asdfghjkl','zxcvbnm'];
export const keyPoint=(row,column)=>[176+34*(column-(keyRows[row].length-1)/2),509+58*row];
export const spacePoint=[176,688],sendPoint=[306,443];

const threads=[
  ['June','Still on the 6?','Just got off','Meet me at Astor Pl','on my way',"I'm by the cube",1.96,.16],
  ['Mateo','At the deli','Is there a line?','Nah. What do you want?','the usual','Extra pickles?',1.84,.29],
  ['Sam','You free tonight?','After six','Jazz in the park?','count me in',"I'll bring a blanket",2.07,.31],
  ['Lina','We found a table','Inside?','Out back by the stage','save a seat','Already did',1.52,.37],
];
const keys=new Map([[' ',spacePoint]]);
for(const [r,row] of keyRows.entries())for(const [c,ch] of [...row].entries())keys.set(ch,keyPoint(r,c));

export const messages=threads.map(([name,incoming,previous,question,reply,answer,delay,smile],index)=>{
  let at=1.35+.041*index;
  const taps=[...reply].map((ch,i)=>{
    const key={point:keys.get(ch),at};
    at+=.209+.072*Math.abs(Math.sin(i*3.9+2.32*index))+(ch===' '?.119:0);
    return key;
  });
  taps.push({point:sendPoint,at:at+.203});
  return {name,incoming,previous,question,reply,taps,answer,delay,smile};
});

const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
const conversation=(thread,state)=>2+32*(thread%2)+state;
export function readReply(thread){
  return {x:0,y:0,contact:0,panel:conversation(thread,27)};
}
export function typeReply(time,thread){
  const {taps,delay,smile}=messages[thread],last=taps.length-1;
  let n=0;
  while(n<last && time>taps[n].at+.09)n++;
  const key=taps[n],prev=taps[n-1];
  const slide=prev?ease((time-prev.at-.061)/(key.at-prev.at-.112)):1;
  const from=prev?.point??key.point;
  const x=from[0]+(key.point[0]-from[0])*slide;
  const y=from[1]+(key.point[1]-from[1])*slide;
  const dt=time-key.at;
  const contact=ease((dt+.065)/.052)-ease((dt-.029)/.06);
  const count=n+(dt>=0?1:0);
  // Values 0..1 remain scroll offsets. Higher values select one of the
  // two message columns per case and a state within that conversation.
  // The animation and shader share the sent, typing and received states.
  const age=time-taps[last].at,arrived=age-delay;
  let state=count;
  if(count>last){
    if(age<.56)state=20;
    else if(arrived<0)state=21+((age-.56)*3.6)%3;
    else state=25+ease(arrived/.16);
  }
  const panel=conversation(thread,state);
  return {x:(.5-x/352)*.0674,y:(.5-y/740)*.144,contact,panel,
    withdraw:ease((age-.18)/.51),
    smile:smile*ease((arrived-.17)/.37)*ease((2.32-arrived)/1.1)};
}
