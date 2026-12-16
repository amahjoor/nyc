import {corners} from './handset-map-data.js';

// A label for the street leaving the pin to the left and another for
// the one heading south. The conversations and contacts are fictional.
export const meetings=[
  ["Spring St","Mercer St","Spring & Mercer","By the bookstore","Jamie","#c76a46","I’ll be there in five"],
  ["Bleecker St","MacDougal St","Bleecker & MacDougal","Outside the café","Ana","#377068","Save me a seat"],
  ["42nd St","5th Ave","42nd & Fifth","By the library","Theo","#4969a1","On the steps?"],
  ["125th St","Lenox Ave","125th & Lenox","I’ll wave","Ari","#946348","Got it, coming up"],
  ["N 7th St","Bedford Ave","N 7th & Bedford","Look for the red scarf","Ellis","#9d4462","I’ll look for you"],
  ["Atlantic Ave","Flatbush Ave","Atlantic & Flatbush","By the arena","Mika","#417884","See you at the doors"],
  ["Roosevelt Ave","74th St","Roosevelt & 74th","Under the tracks","Nico","#7760a0","Coming down now"],
  ["Roosevelt Ave","Main St","Main & Roosevelt","I’m on the corner","Mei","#b75a39","Which side?"],
  ["Fordham Rd","Jerome Ave","Fordham & Jerome","By the stairs","Sal","#3f6893","Just across the street"],
  ["Victory Blvd","Bay St","Bay & Victory","Under the awning","Ren","#41784c","Bringing coffee"],
];

// The base sheet has three columns of 352 x 944. Fit nine more
// location cards and ten contact headers below them on the slate
// handset. Even on a small GPU the whole sheet fits within 2048.
export const cardY=372,cardHeight=334,visibleHeight=424,headers=944+3*cardHeight;
export const mapHeight=headers+96;
export const firstCard=64;

export function closestMeetup(x,z){
  let best=0,nearest=Infinity;
  for(let i=0;i<corners.length;i++){
    const d=(corners[i].x-x)**2+(corners[i].z-z)**2;
    if(d<nearest){best=i;nearest=d;}
  }
  return best;
}

// Keep the choice fixed during a check, even on a moving train. A
// character may open a different conversation on the way home.
export function createMeetups(){
  const memory=new WeakMap();
  return (actor,cue,x,z,scroll)=>{
    if(!actor || cue.rose || scroll>1 || cue.call || cue.film)return scroll;
    let page=memory.get(actor);
    if(!page || page.rhythm!==cue.rhythm || cue.time<page.last){
      page={id:closestMeetup(x,z),rhythm:cue.rhythm};
      memory.set(actor,page);
    }
    page.last=cue.time;
    // Use a spare range of the existing fourth instance component.
    // A gap between pages keeps floating point rounding at 1 harmless.
    return firstCard+page.id*2+scroll;
  };
}

function drawCorner(c,{lines,crossing,stops,rails},street,avenue){
  c.save();
  c.beginPath();c.roundRect(16,438,289,184,15);c.clip();
  c.translate(161,530);
  c.fillStyle='#dae5e1';
  c.fillRect(-150,-100,300,200);
  c.lineJoin='round';c.lineCap='round';
  const trace=(points,start=0)=>{
    c.moveTo(points[start],points[start+1]);
    for(let j=start+2;j<points.length;j+=2)c.lineTo(points[j],points[j+1]);
  };
  for(const layer of [lines,crossing]){
    c.beginPath();
    for(const path of layer)trace(path);
    c.strokeStyle='#c4d0cc';c.lineWidth=layer===lines?9:14;c.stroke();
    c.strokeStyle=layer===lines?'#f7faf8':'#fffdf9';c.lineWidth-=2;c.stroke();
  }
  for(const path of rails){
    c.beginPath();trace(path,1);
    c.strokeStyle='#'+path[0]+'75';
    c.lineWidth=2.5;c.stroke();
  }
  for(const [x,y] of stops){
    c.fillStyle='#324e68';
    c.beginPath();c.arc(x,y,7,0,2*Math.PI);c.fill();
    c.strokeStyle='#fff';c.lineWidth=2;c.stroke();
    c.fillStyle='#fff';c.textAlign='center';c.font='bold 9px sans-serif';c.fillText('M',x,y+3);
  }
  const label=(text,angle,along)=>{
    c.save();
    c.rotate(angle);
    c.translate(along,0);
    if(Math.cos(angle)<0)c.rotate(Math.PI);
    c.textAlign='center';c.lineWidth=2.7;c.strokeStyle='#fffdf9';
    c.font='bold 12px sans-serif';c.fillStyle='#486272';
    c.strokeText(text,0,4);c.fillText(text,0,4);
    c.restore();
  };
  const angles=crossing.map(edge=>edge[0]===0 && edge[1]===0?
    Math.atan2(edge[3],edge[2]):Math.atan2(edge.at(-3),edge.at(-4)));
  const west=angles.reduce((a,b)=>Math.cos(a)<Math.cos(b)?a:b);
  const south=angles.reduce((a,b)=>Math.sin(a)>Math.sin(b)?a:b);
  label(street,west,74);
  label(avenue,south,54);
  c.fillStyle='#b838453f';c.beginPath();c.ellipse(1,1,10,4,0,0,2*Math.PI);c.fill();
  c.fillStyle='#e24451';c.strokeStyle='#fffefd';c.lineWidth=2;
  c.beginPath();c.moveTo(0,1);c.bezierCurveTo(-5,-5,-16,-15,-16,-24);
  c.arc(0,-24,16,Math.PI,2*Math.PI);
  c.bezierCurveTo(16,-15,5,-5,0,1);c.fill();c.stroke();
  c.fillStyle='#fff';c.beginPath();c.arc(0,-24,6,0,Math.PI*2);c.fill();
  c.restore();
}

export function meetingCards(c,rect,line,bubble,paper,ink){
  for(const [i,[street,avenue,where,hint,name,colour,reply]] of meetings.entries()){
    // One folded map sits in the original chat. The other nine
    // reuse the opening exchange and input bar. Store the middle
    // strip slightly shorter and restore it in the screen shader.
    function contact(x,y){
      rect(x,y,176,48,0,paper);
      rect(x+6,y+3,42,42,21,colour);
      line(x+27,y+32,name[0],'bold 22px','#fff','center');
      line(x+60,y+32,name,'bold 24px',ink);
    }
    if(!i)contact(44,21);
    contact((i%6)*176,headers+Math.floor(i/6)*48);
    c.save();
    if(i){
      c.translate((i-1)%3*352,944+Math.floor((i-1)/3)*cardHeight);
      c.scale(1,cardHeight/visibleHeight);
      c.translate(0,-cardY);
    }
    rect(0,cardY,352,visibleHeight,0,paper);
    bubble(375,where);
    drawCorner(c,corners[i],street,avenue);
    bubble(645,hint);
    bubble(728,reply,true);
    c.restore();
  }
}
