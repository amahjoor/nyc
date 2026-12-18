// Opening plates in a five-by-two frame. Coordinates are in printer's
// points, scaled up once on a new chapter. Both readers use this canvas.
const ink='#162e47',sea='#357f88',teal='#2b5c66',sky='#98c9c5',paper='#fff2d0',orange='#e9643c',
  green='#70925a',lime='#c4ce77',ochre='#d39442',gold='#ffce68',pink='#f79e77',cream='#fce6ab';

const plates={
  'Pip Pedals':['A small red bicycle parked beside a sunlit city street','bike'],
  'A House for Moss':['A snail with a spiral shell under a canopy of leaves','garden'],
  'Whale Moon':['A whale spraying stars under the moon','whale'],
  'Pickles!':['A jar of green pickles and a sprig of dill','jar'],
  'Two Wheels to the Sea':['A bicycle in the dunes near a lighthouse','shore'],
  'Woodland Friends':['A fox watching a little bird in the woods','wood'],
  'Lights at Sea':['A sailboat passing the light on a rocky point','light'],
  'Whose Soup?':['A bright red pot steaming on the kitchen table','pan'],
  'Fast Friends':['A pigeon in flight alongside a train','train'],
  'The Green Umbrella':['A green umbrella on a rainy street','rain'],
  'Moonlit Shoals':['A moon and a school of silvery fish','fish'],
  'Tofu the Cat':['An orange cat looking out above the city','cat']
};

export function picture(title){
  const [caption,scene]=plates[title];
  return {caption,illustrate:g=>draw(g,scene)};
}

function draw(g,scene){
  g.save();
  g.scale(g.canvas.width/500,g.canvas.height/200);
  let seed=scene.charCodeAt(0)+51;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const box=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  const oval=(x,y,w,h,c,a=0)=>{
    g.beginPath();g.ellipse(x,y,w,h,a,0,Math.PI*2);g.fillStyle=c;g.fill();
  };
  const dot=(x,y,r,c)=>oval(x,y,r,r,c);
  const mark=(c,d,w)=>{
    const path=new Path2D(d);
    if(w){g.lineWidth=w;g.strokeStyle=c;g.stroke(path);}
    else{g.fillStyle=c;g.fill(path);}
  };
  const repeat=(n,fn)=>{for(let i=0;i<n;i++)fn(i);};
  const within=(x,y,zoom,fn)=>{
    g.save();g.translate(x,y);g.scale(zoom,zoom);fn();g.restore();
  };
  g.lineCap='round';g.lineJoin='round';
  const night=['whale','light','fish','rain','cat'].includes(scene);
  box(0,0,500,200,night?ink:cream);
  const stars=()=>repeat(63,i=>{
    const x=500*random(),y=104*random();
    if(i%10===0){
      box(x,y,6,1,paper);box(x+2.5,y-3,1,7,paper);
    }else dot(x,y,.55+random(),paper);
  });
  const seaLine=()=>{
    box(0,103,500,97,sea);
    repeat(135,i=>box(random()*500,105+random()*95,3+random()*32,i%3?1:3,[teal,sky,sky,paper][i%4]));
    repeat(18,i=>box(334+random()*25-i*.3,105+i*5,4+random()*29,1.8,gold));
  };
  const skyline=()=>{
    for(let x=-8;x<500;){
      const w=Math.floor(15+random()*28),y=49+random()*55;
      const c=night?teal:random()>.55?pink:ochre;
      box(x,y,w,139-y,c);
      box(x-1,y,w+1,3,ink);
      if(random()>.52){
        box(x+4,y-16,10,14,ink);mark(ink,`M${x+2} ${y-16}l7 -6 7 6Z`);
      }
      for(let a=x+4;a<x+w-4;a+=8)for(let b=y+8;b<126;b+=12)
        box(a,b,3,6,random()>.73?gold:night?ink:paper);
      x+=w;
    }
  };
  const tower=()=>{
    mark(ink,'M0 118L45 89 84 101 111 98 145 117 130 122 0 127Z');
    mark(paper,'M47 100L57 42H78L88 105Z');
    mark(orange,'M50 85L54 62 80 57 83 80Z');
    box(54,30,27,17,ink);box(60,33,14,10,gold);
    mark(orange,'M49 30L67 16 86 30Z');
    box(67,9,1.8,12,ink);box(63,85,8,18,ink);
    mark(ink,'M49 47H87',4);
  };
  const bicycle=()=>{
    for(const x of [0,131]){
      dot(x,0,43,ink);dot(x,0,37,paper);
      repeat(8,i=>{
        g.save();g.translate(x,0);g.rotate(i*Math.PI/8);
        box(-.42,-38,.8,76,sea);g.restore();
      });
      dot(x,0,4,ink);
    }
    mark(orange,'M0 0L32 -49 90 -59 57 0H0M57 0L25 -64M131 0L113 -24 95 -75',6);
    mark(ink,'M13 -66H38M99 -74L88 -84 109 -86',7);
    dot(57,0,9,ink);dot(57,0,5,cream);
    mark(ink,'M57 0L54 14H43',3);
    mark(ochre,'M105 -69H148L139 -46H114Z');
    mark(ink,'M105 -69H148L139 -46H114Z',1.6);
    mark(paper,'M111 -62H144M114 -55H140',2);
    mark(ink,'M127 -67L156 -99M126 -69L135 -101',2);
    for(const [x,y] of [[155,-99],[135,-100],[141,-87]]){
      dot(x,y,7,pink);dot(x,y,3,orange);
    }
  };
  if(scene==='bike'||scene==='shore'){
    dot(361,55,44,orange);
    if(scene==='bike'){
      skyline();
      box(0,137,500,65,teal);
      box(0,138,500,5,paper);
      for(const x of [39,437]){
        box(x,42,5,113,ink);dot(x+3,39,11,ink);dot(x+3,39,8,gold);
      }
      repeat(12,i=>box(47*i,181,29,3,sky));
    }else{
      seaLine();tower();
      mark(gold,'M0 152Q92 110 219 152Q302 172 500 125V200H0Z');
      repeat(42,()=>{const x=random()*490;mark(ochre,`M${x} ${168+random()*34}l6 -15`,2);});
    }
    oval(253,182,153,5,scene==='bike'?ink:ochre);
    within(182,136,1.02,bicycle);
  }
  if(['light','whale','fish'].includes(scene)){
    stars();dot(355,51,36,gold);seaLine();
    if(scene==='whale'){
      mark(teal,'M16 168Q83 138 167 169T320 165T505 146V200H0Z');
      mark('#112239','M83 125C118 47 207 49 273 99C333 145 387 148 407 97Q375 100 365 73Q406 66 419 93Q432 63 467 67Q455 97 433 102C397 167 343 182 210 170Q110 165 83 125Z');
      mark(sky,'M84 126C118 47 207 49 273 99M407 97Q375 100 365 73Q406 66 419 93Q432 63 467 67L463 75',1.6);
      mark(paper,'M83 125Q116 159 241 171Q145 192 83 125Z');
      mark(sea,'M201 119Q238 125 257 166Q220 166 201 119Z');
      dot(147,114,6,cream);dot(148,115,3,ink);
      mark(sky,'M195 69Q181 4 129 29M195 69Q207 18 241 36M195 64Q189 19 200 11',4);
      repeat(20,()=>dot(112+random()*150,9+random()*34,random()*2.8,sky));
      repeat(14,i=>oval(32+34*i,177+random()*16,14,1.8,paper));
    }else if(scene==='light'){
      mark(cream,'M70 39L250 10 250 75Z');tower();
      mark(ink,'M205 132H335L311 156H228Z');
      mark(orange,'M210 133H329L322 140H219Z');
      box(264,44,3,88,paper);
      mark(cream,'M257 51Q247 88 209 124H258Z');
      mark(pink,'M273 72L318 124H273Z');
      mark(gold,'M266 44L296 51 266 58Z');
      mark(paper,'M402 86Q414 79 420 91Q426 81 436 83M182 62Q187 56 193 65Q199 56 205 60',2);
    }else{
      repeat(21,i=>{
        const x=42+(i%7)*69+random()*10,y=108+Math.floor(i/7)*32+10*Math.sin(i);
        within(x,y,.56+random()*.38,()=>{
          mark(i===10?gold:paper,'M-29 0Q-8 -24 19 -3L33 -14 31 13 19 3Q-12 21 -29 0Z');
          mark(teal,'M-1 0L10 -7V6Z');dot(-17,-1,2.6,ink);
        });
      });
    }
  }
  if(scene==='pan'||scene==='jar'){
    box(0,0,500,132,sky);box(0,132,500,68,paper);
    repeat(21,i=>box(i*25,132,8,68,pink));
    repeat(4,i=>box(0,132+i*23,500,6,pink));
    oval(254,168,163,9,ochre);
    repeat(2,i=>within(78+i*314,156-i*8,1,()=>{
      dot(0,0,15,orange);mark(green,'M0 -11L-14 -18 -4 -17 0 -25 3 -16 15 -21 7 -12Z');
    }));
    if(scene==='pan'){
      mark(ink,'M157 104H120Q108 85 147 91M326 102H368Q389 85 349 91',9);
      mark(orange,'M140 78H350L334 146Q330 166 307 166H183Q160 166 155 146Z');
      mark(paper,'M155 117H335M155 127H335',4);
      oval(245,79,105,16,ink);oval(245,78,97,12,gold);
      mark(ochre,'M289 76L356 22',11);
      for(const x of [173,225,264])mark(paper,`M${x} 58c-26 -16 23 -21 1 -43`,6);
      mark(ink,'M365 163Q381 131 451 139L481 155Z');
      oval(416,137,12,5,ink);
    }else{
      mark(paper,'M206 20H293V39Q315 47 315 64V157Q315 172 296 172H205Q185 172 185 158V65Q185 48 206 39Z');
      box(200,17,101,21,orange);box(199,33,104,7,ink);
      repeat(5,i=>within(212+i*19,111,.86,()=>{
        const c=i%2?green:teal;
        mark(c,'M0 44Q13 0 -7 -46',29);
        repeat(13,j=>dot(random()*19-8,6*j-40,1.65,lime));
      }));
      box(187,87,126,37,cream);box(188,89,124,2,ochre);box(188,120,124,2,ochre);
      g.fillStyle=ink;g.font='bold 18px Georgia';g.textAlign='center';g.fillText('D I L L',249,112);
      mark(teal,'M118 156Q148 80 128 66M120 151L88 81',3);
      for(const x of [91,136])repeat(13,()=>dot(x+30*random()-15,54+21*random(),4,green));
      oval(347,151,32,14,teal,-.3);oval(353,144,29,13,lime,-.3);
    }
  }
  if(scene==='garden'||scene==='wood'){
    box(0,0,500,200,lime);dot(341,42,24,paper);
    mark(green,'M0 25Q80 17 171 81T414 53L500 27V200H0Z');
    for(const x of [31,66,433,478]){
      mark(teal,`M${x} 0l12 169`,17);
      mark(teal,`M${x} 67l42 -36`,6);
    }
    mark(teal,'M0 101Q120 86 199 152T500 84V200H0Z');
    repeat(90,i=>{
      const x=random()*500,y=151+random()*62;
      oval(x,y,5,17,[lime,green,ink][i%3],random()*1.8-.9);
    });
    if(scene==='garden'){
      mark(paper,'M120 144Q210 168 301 126Q346 96 335 156Q250 181 120 144Z');
      mark(cream,'M314 133L307 92M329 129L351 86',6);
      dot(306,92,5,ink);dot(352,86,5,ink);
      dot(238,102,57,orange);
      mark(gold,'M209 147C137 78 255 10 278 94C296 163 192 152 212 95Q235 62 253 93Q260 122 232 111',7);
      dot(310,130,6,orange);
      repeat(16,()=>oval(200+random()*69,43+8*random(),10,6,teal));
    }else{
      mark(orange,'M262 151Q161 194 99 85Q146 119 174 103Q219 79 262 151Z');
      mark(paper,'M159 110Q132 111 99 85Q111 132 159 136Z');
      oval(270,125,34,58,orange,.38);
      mark(orange,'M241 39L293 64 344 25 339 91 287 116 243 93Z');
      mark(cream,'M242 78Q270 72 287 99Q302 73 341 79L291 121Z');
      dot(291,106,6,ink);dot(271,79,3,ink);dot(309,78,3,ink);
      oval(155,50,21,13,ink,-.4);dot(172,38,10,ink);mark(gold,'M179 36L195 40 179 43Z');
      oval(148,47,15,6,sky,.36);dot(174,36,2,cream);
    }
  }
  if(['train','rain','cat'].includes(scene)){
    if(night)stars();
    dot(163,46,34,night?gold:orange);
    skyline();
    box(0,134,500,66,ink);
    if(scene==='cat'){
      for(const x of [26,51,409,432,461])box(x,0,11,176,ink);
      box(0,165,500,35,ochre);box(0,169,500,2,ink);
      mark(orange,'M311 169Q365 171 342 127Q322 83 381 73',20);
      oval(262,134,61,51,orange);
      mark(orange,'M208 103L199 27 237 61Q261 55 283 62L320 23 313 108Q271 140 208 103Z');
      mark(pink,'M215 60L209 42 226 60ZM291 62L311 40 309 62Z');
      oval(260,148,33,32,cream);
      for(const x of [230,290]){dot(x,86,12,cream);oval(x+1,86,4,10,ink);}
      mark(ink,'M252 98H268L260 105Z');
      mark(ink,'M231 100L174 94M232 103L178 115M287 100L341 93M289 104L337 117',2);
    }else if(scene==='rain'){
      repeat(156,()=>mark(sky,`M${random()*500} ${random()*204}l-6 10`,1));
      repeat(28,()=>box(random()*500,140+random()*57,19+random()*20,1.8,sea));
      mark(paper,'M268 38L228 154Q221 171 205 156',6);
      mark(lime,'M103 74Q163 -29 296 36Q368 69 378 146Q341 104 304 128Q274 92 239 113Q204 67 164 91Q132 64 103 74Z');
      mark(green,'M164 91Q178 39 265 27Q230 42 239 113Q209 68 164 91ZM304 128Q320 66 265 27Q349 43 378 146Q344 111 304 128Z');
      dot(266,26,5,paper);oval(228,181,120,4,sea);
    }else{
      box(0,110,500,72,teal);box(0,114,500,61,ink);
      repeat(12,i=>box(7+i*45,119,30,32,sky));
      box(0,159,500,7,orange);
      mark(teal,'M146 83Q189 53 263 62L309 50 331 67Q312 72 301 86Q252 117 163 97L120 97Z');
      mark(ink,'M249 88Q175 51 192 1Q234 30 271 31Z');
      mark(cream,'M257 87Q245 154 167 157Q211 77 257 87Z');
      dot(307,59,18,ink);dot(312,53,4,paper);mark(gold,'M322 52L348 60 324 65Z');
    }
  }
  // A little grain in the printed inks. No work in the render loop.
  g.globalAlpha=.16;
  repeat(6200,i=>box(random()*500,random()*200,.55+random(),.8,i%2?ink:paper));
  g.restore();
}
