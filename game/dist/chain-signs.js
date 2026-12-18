// Fictional enamel signs. All artwork is single-ink so the exterior, map
// preview and night pass use the same atlas cell and the same two paints.
// The keys are internal chain identifiers, never asset URLs.
const styles = new Map();
function paint(keys, paper, ink, face, symbol) {
  const style={background:'#'+paper,lettering:'#'+ink,tagline:'',wordmark:{face,symbol}};
  for(const key of keys.split(' '))styles.set(key,style);
}

paint('dunkin','ffcb72','69203c','speed','again');
paint('chase-bank','203656','a7e7ff','spaced','steps');
paint('mcdonald-s','9e2937','ffe8b1','script','snail');
paint('t-mobile-us','382251','ffd0d9','round','tea');
paint('starbucks','153b35','fae9bb','spaced','paw');
paint('cvs-pharmacy','143949','d3ffea','round','capsule');
paint('subway','f7cb51','203d34','speed','sub');
paint('chipotle-mexican-grill','622d23','ffe6a4','slab','chili');
paint('popeyes','f9d6a1','85331d','script','fries');
paint('bank-of-america','243e41','f7dfae','classic','fan');
paint('td-bank-n-a','103a31','e5f690','speed','steps');
paint('citibank','622434','fff2da','round','block');
paint('walgreens','eff0dc','164938','script','leaves');
paint('7-eleven','102e44','ffcc5a','slab','cup');
paint('domino-s','1c3654','fff3d3','speed','slice');
paint('duane-reade','fcdfa0','18212c','mono','roll');
paint('dollar-tree','104241','e4ffba','round','leaves');
paint('key-food','73252b','fff3ba','slab','key');
paint('taco-bell','622b59','ffdea0','speed','taco');
paint('verizon','211f28','ffcd91','mono','bars');
paint('at-t','bde7e5','153747','round','tea');
paint('burger-king','5d2135','ffdc7b','slab','gem');
paint('wendy-s','e4eedc','94303d','script','burger');
paint('citymd','284857','e1f9ee','classic','sprig');
paint('boost-mobile','faf0e5','402764','speed','bars');
paint('wingstop','263546','ffdfa6','speed','wing');
paint('carvel','b7eeed','74325e','script','cone');
paint('santander-bank','62223c','ffc4b8','classic','steps');
paint('target-corporation','ad3834','fff8e2','round','dart');
paint('capital-one','172936','cceaf0','classic','block');
paint('citizens-financial-group','d9f2d0','144630','classic','steps');
paint('the-ups-store','24274b','ffda8e','round','box');
paint('just-salad sweetgreen','dbeaae','1a4229','small','leaves');
paint('paris-baguette','29385d','fce7bf','classic','bagel');
paint('pret-a-manger','5d2433','ffe2ce','script','sprig');
paint('family-dollar','a43815','ffefbf','round','block');
paint('life-time-fitness','211d23','ffddaf','spaced','steps');
paint('planet-fitness','295d55','fff5da','speed','orbit');
paint('c-town-supermarkets','20445b','fff0da','classic','wave');
paint('charter-spectrum','1e2046','caf2fa','mono','bars');
paint('van-leeuwen-ice-cream','f7d4d0','532745','script','cone');
paint('fedex-office','ffe390','472d51','speed','box');
paint('shake-shack','162e36','b6efd5','spaced','shake');
paint('wells-fargo','752d29','ffe49e','slab','wing');
paint('golden-krust-caribbean-bakery-grill','2b3930','ffdb88','script','sprig');
paint('gong-cha','e6e3cc','702c1f','classic','tea');
paint('kfc','a92c29','fff3d6','speed','wing');
paint('papa-john-s','78312c','fff9e7','slab','slice');
paint('joe-the-juice','edcce8','2c2738','spaced','leaves');
paint('little-caesars','e89651','341c28','speed','slice');
paint('apple-bank-for-savings','4f3430','ffdfae','classic','sprig');
paint('european-wax-center','ffddda','753037','small','sprig');
paint('chick-fil-a','7b1939','fff2d3','script','wing');
paint('flagstar-bank','032c47','ffefd5','classic','fan');
paint('le-pain-quotidien','ede6d0','423220','classic','sprig');
paint('ihop','22436c','eef5ef','round','cup');
paint('pizza-hut','562325','ffd7a4','slab','slice');
paint('blink-fitness','193d52','bcf8e3','small','orbit');
paint('chopt playa-bowls','d8ebe4','123e31','spaced','leaves');
paint('kung-fu-tea','261b25','ffce6f','slab','shake');
paint('luckin-coffee','203e53','eaf2f9','classic','cup');
paint('panera-bread','f3eabc','263d2d','script','sprig');
paint('staples-inc','b6382a','fff1d3','round','roll');
paint('blank-street-coffee','cce7d8','262f2e','classic','cup');
paint('dollar-general','ffe39b','30283d','speed','block');
paint('sephora zara h-m gap-inc','171413','f7f0e3','editor');
paint('xi-an-famous-foods','f3d392','731e20','slab','bowl');
paint('cricket-wireless','3f553e','f0ffc0','round','bars');
paint('marshalls','264457','f0f1ed','slab');
paint('white-castle','193753','fbf7e7','slab','burger');
paint('insomnia-cookies','29223a','efceff','round','moon');
paint('orangetheory-fitness','312525','ffc792','speed','orbit');
paint('panda-express','9d3732','fdf3d8','slab','cup');
paint('blue-bottle-coffee','fbf5e6','1e4a5a','small','cup');
paint('equinox-fitness','2c302e','e6e3cf','spaced','orbit');
paint('gregorys-coffee','dfb575','2b231d','slab','cup');
paint('juice-generation','173c37','f5df96','spaced','leaves');
paint('petco','f2eddb','24516a','round','paw');
paint('whole-foods-market','163829','dfeaab','classic','leaves');
paint('trader-joe-s','f9e4bd','852725','slab','wave');
paint('nike-inc foot-locker','1b2027','c0f4e5','speed','wing');
paint('apple-store uniqlo','f3f2ec','151717','spaced');
paint('best-buy','2d2459','ffde7a','speed','box');
paint('the-home-depot','41423b','ffd7a5','slab','block');
paint('rite-aid','e1fff9','15485d','round','capsule');
paint('five-guys','862b31','fffcf2','slab','burger');
paint('baskin-robbins','642d52','ffc7de','script','cone');
paint('tim-hortons','741a29','fff5e2','script','cup');
paint('hsbc','211f22','f7dfce','classic','fan');
paint('united-states-postal-service','1f3758','e4edf5','speed','wing');

export function chainSign(name,key,kind){
  if(!key||key==='best-buy'&&kind==='liquor')return null;
  const finish=styles.get(key);
  return finish?{name,...finish}:null;
}

// A 64 unit square. Counters and cutouts are holes, not white paint.
// Build a path only when its sign first comes into view.
const emblems={
  again:'M56 33a24 24 0 1 1-9-19l6-7v20H34l7-7a16 16 0 1 0 7 13Z M39 33a7 7 0 1 1-14 0a7 7 0 1 1 14 0Z',
  steps:'M5 49h15V35h15V21h15V7h9v50H5Z M5 37V8H34l-8 8H13v13Z',
  block:'M5 57V24h11v33Z M22 57V12h11V5h9v52Z M48 57V31h11v26Z',
  fan:'M5 53V26l23 27Z M12 16l17-9 8 42Z M38 6l20 10-14 33Z M58 29v24H49Z',
  snail:'M5 52Q4 43 21 41H41Q50 40 48 25l-6-8 4-3 6 7 5-10 4 3-5 11Q63 48 46 52Z M40 37H10a18 18 0 1 1 30 0Z M19 34c-11-16 12-24 16-11 2 6-4 12-10 8l1-5c4 2 7-4 1-5-8-1-7 8-2 13Z',
  paw:'M22 33Q32 23 42 33C61 51 49 62 38 57Q32 55 26 57C12 62 5 49 22 33Z M5 31C0 18 12 15 16 25S10 43 5 31Z M17 16C15 2 28 0 30 13S19 29 17 16Z M34 13C36 0 49 2 47 16S32 26 34 13Z M48 25C52 15 64 18 59 31S44 35 48 25Z',
  tea:'M7 21H53L47 58H13Z M15 28l2 8h26l2-8Z M5 11H31L43 2l4 5-6 4H56v6H5Z M19 47a4 4 0 1 0 8 0a4 4 0 1 0-8 0Z M32 45a4 4 0 1 0 8 0a4 4 0 1 0-8 0Z',
  cup:'M7 23H55c10 3 6 20-10 22Q32 60 14 47Z M46 39q13-6 4-11Z M5 55H51v4H5Z M17 18L13 7l5-4 5 15Z M29 18l4-15 6 4-4 11Z',
  shake:'M11 31h42l-7 27H18Z M7 22h49v6H7Z M13 18Q17 7 37 10L47 2l4 4-6 6 6 6Z M24 36h5v15h-5Z M35 36h5v15h-5Z',
  capsule:'M11 31l20-20a16 16 0 0 1 23 23L34 54a16 16 0 0 1-23-23Z M25 26l13 13 11-11c9-9-4-22-13-13Z',
  sub:'M6 32c0-18 50-18 51 0H6Z M5 36h53v6H5Z M8 46h47c-1 13-46 13-47 0Z M17 6h27v6H17Z',
  chili:'M4 52Q30 49 32 18l19 9Q49 62 4 52Z M32 12l12-3 9-7 5 5-8 6 6 10Z',
  fries:'M9 30l46-3-9 31H17Z M8 26L4 8l8-2 4 19Z M21 25L17 12l8-3 4 15Z M34 24V3h8v20Z M47 23l4-16 8 3-4 13Z',
  roll:'M9 6H51v52l-7-4-7 4-7-4-7 4-7-4-7 4Z M15 15H45v6H15Z M15 26h22v6H15Z M30 37h15v6H30Z',
  leaves:'M29 57Q6 57 5 27Q31 30 29 57Z M34 54Q21 16 57 6Q62 39 34 54Z M34 35l4 4 13-20Z',
  key:'M26 36a16 16 0 1 0-8 7l17 16h11v-8h9V40H42L28 28Z M12 24a7 7 0 1 0 14 0a7 7 0 1 0-14 0Z',
  taco:'M4 48a24 24 0 0 1 48 0Z M37 20Q60 21 60 48H56Q56 28 37 20Z M9 22l-1-8 12 1 9-8 6 8Q22 13 9 22Z M15 35a3 3 0 1 0 6 0a3 3 0 1 0-6 0Z M30 31a3 3 0 1 0 6 0a3 3 0 1 0-6 0Z',
  bars:'M5 57V41h9v16Z M20 57V31h9v26Z M35 57V20h9v37Z M50 57V8h9v49Z',
  sprig:'M27 59V27L32 5l5 22v32Z M23 51Q5 48 6 32Q23 31 23 51Z M23 28Q9 24 10 10Q23 12 23 28Z M41 51Q59 48 58 32Q41 31 41 51Z M41 28Q55 24 54 10Q41 12 41 28Z',
  gem:'M4 25l11-14h34l11 14-28 32Z M16 25l8-8h-6l-6 8Z M26 25h12l-6-9Z M21 30l11 17-5-17Z M43 30L32 47l5-17Z',
  burger:'M5 27C6 2 58 2 59 27Z M6 32h52v7H40l-8 6-8-6H6Z M7 45h15l10 6 10-6h15q-2 11-13 11H20Q9 56 7 45Z',
  wing:'M4 55L17 22Q21 11 34 11H60L48 22H31L28 28H50L39 38H24L21 44H36L24 55Z',
  cone:'M16 35h32L32 60Z M11 30Q0 20 15 16C13 2 45 0 44 14Q62 16 53 30Z',
  dart:'M3 31L58 6 40 59l-9-18 13-20-19 16Z M3 45H17v5H3Z M9 54h17v5H9Z',
  box:'M5 18L32 5l27 13-27 12Z M5 23l24 12v24L5 47Z M35 35l24-12v24L35 59Z M41 41l10-5v6l-10 5Z',
  bagel:'M4 32a28 25 0 1 0 56 0a28 25 0 1 0-56 0 M22 32a10 8 0 1 0 20 0a10 8 0 1 0-20 0 M12 23l7-5 2 4-7 5Z M38 12l9 4-2 4-9-4Z M43 42l6-5 2 4-6 5Z M18 41l9 5-2 4-9-5Z',
  orbit:'M32 10a22 22 0 1 1 0 44a22 22 0 1 1 0-44 M32 19a13 13 0 1 1 0 26a13 13 0 1 1 0-26 M6 40l-5-6 57-11 5 6Z',
  wave:'M4 24Q16 14 32 23T60 22v10q-14 10-28 1T4 34Z M4 40Q16 30 32 39T60 38v10q-14 10-28 1T4 50Z',
  slice:'M7 18Q32 1 57 18l-5 7Q32 12 12 25Z M14 29Q32 17 50 29L32 59Z M24 33a4 4 0 1 0 8 0a4 4 0 1 0-8 0Z M34 40a3 3 0 1 0 6 0a3 3 0 1 0-6 0Z',
  bowl:'M4 30h56Q49 58 16 48Z M20 53h24v5H20Z M18 26L51 4l4 6-28 16Z M36 26l22-13 3 6-14 7Z',
  moon:'M48 7A27 27 0 1 0 56 45Q44 45 43 35Q34 36 31 24Q44 22 40 13Z M15 30a4 4 0 1 1 8 0a4 4 0 1 1-8 0 M28 44a4 4 0 1 1 8 0a4 4 0 1 1-8 0 M49 24l4-9 5 9-5 5Z',
};
const paths=new Map();
function stamp(ctx,key,x,y,size){
  if(!paths.has(key))paths.set(key,new Path2D(emblems[key]));
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(size/64,size/64);
  ctx.fill(paths.get(key),'evenodd');
  ctx.restore();
}

const serif='Georgia, "Times New Roman", serif';
const sans='"Helvetica Neue", Arial, sans-serif';
const fonts={
  script:['italic 700',serif], classic:['700',serif], editor:['400',serif,.12],
  small:['700',sans], round:['800',sans], speed:['italic 900',sans,.005],
  spaced:['800',sans,.085], slab:['900',serif,.018], mono:['700','"Courier New", monospace'],
};

// Use natural word boundaries on a shared or unusually long fascia. No
// glyph can bleed into the adjacent address, even with a system font swap.
function balance(name){
  const words=name.split(' ');
  let best=name.length,lines=[name];
  for(let i=1;i<words.length;i++){
    const first=words.slice(0,i).join(' '),second=words.slice(i).join(' ');
    const cost=Math.max(first.length,second.length)+(second.startsWith('& ')?1:0);
    if(cost<best){best=cost;lines=[first,second];}
  }
  return lines;
}
export function drawWordmark(ctx,{name,wordmark},x,y,width,height){
  const {symbol,face}=wordmark;
  const [weight,family,track]=fonts[face];
  const text=face==='small'?name.toLowerCase():track?name.toUpperCase():name;
  const lines=text.length>=23?balance(text):[text];
  const emblem=!!symbol && typeof Path2D!=='undefined';
  const size=height*.86,gap=emblem?size+height*.14:0;
  const box=width*.925-gap;
  ctx.save();
  const setType=px=>{
    ctx.font=weight+' '+px+'px '+family;
    if(track&&'letterSpacing' in ctx)ctx.letterSpacing=(px*track)+'px';
    return Math.max(...lines.map(line=>ctx.measureText(line).width));
  };
  const px=height*(lines.length===2?.485:track?.77:.85);
  const natural=setType(px);
  const length=natural>box?Math.min(box,setType(Math.max(px*.69,px*box/natural))):natural;
  const left=x+(width-length-gap)*.5;
  if(emblem)stamp(ctx,symbol,left,y+(height-size)/2,size);
  for(let i=0;i<lines.length;i++){
    const cy=lines.length===2?.267+i*.472:.533;
    ctx.fillText(lines[i],left+gap+length*.5,y+height*cy,box);
  }
  ctx.restore();
}
