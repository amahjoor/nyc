// The octave starts on A. Coordinates are in metres measured from
// the centre of the case. Positive X is to the pianist's left.
export const FIRST_KEY=21, LAST_KEY=108;
export const BACK=.666, FRONT=.899, KEY_TOP=.744, TOUCH=.855;
const pitch=.0235;
const keyboard=[];
let white=0;
for(let key=FIRST_KEY;key<=LAST_KEY;key++){
  const black=[1,4,6,9,11].includes((key-FIRST_KEY)%12);
  const slot=white-(black?.5:0);
  // Sharps in the groups of two and three spread slightly apart.
  const offset=black?({1:.0016,3:-.0016,6:.0021,10:-.0021}[key%12]||0):0;
  keyboard[key]={key,black,x:(25.5-slot)*pitch+offset,
    width:black?.0132:pitch-.0011,front:black?.805:FRONT,
    top:KEY_TOP+(black?.034:0),travel:black?.008:.010};
  if(!black)white++;
}
export const pianoKey=key=>keyboard[key];
export const struckTop=(k,z,down)=>k.top-down*k.travel*(z-BACK)/(k.front-BACK);
