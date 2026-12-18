// Street-level design along the actual centre lines in roads/0_0.json.
// The streets overlap. Use the trade on the sign as well as the block.
const mulberry=[[393,332],[354,463],[301,593],[245,711]];
const mott=[[460,367],[423,494],[370,625],[315,743],[253,874],[222,945],[242,1110]];
const pell=[[222,945],[292,964],[365,985]];
const doyers=[[292,964],[290,1002],[317,1017],[331,1047]];
const eastBroadway=[[322,1119],[586,1091],[761,1071],[1025,1041]];
function along(x,z,points,limit){
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],dx=points[i][0]-a,dz=points[i][1]-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
    if((x-a-t*dx)**2+(z-b-t*dz)**2<limit*limit)return true;
  }
  return false;
}
export function localBlock(x,z){
  if(!(x>80 && x<1190 && z>280 && z<1210))return null;
  if(along(x,z,mulberry,38))return 'mulberry';
  if(along(x,z,doyers,19))return 'doyers';
  if(along(x,z,pell,21))return 'pell';
  if(along(x,z,mott,35))return 'mott';
  if(along(x,z,eastBroadway,63))return 'eastBroadway';
  if(z>Math.max(450,400+.41*(x-170)) && x>Math.max(109,515-.47*z) && x<807-.16*z && z<1140)return 'canal';
  return null;
}

const streets={
  'MOTT ST':'勿街','PELL ST':'披露街','DOYERS ST':'宰也街','BAYARD ST':'擺也街',
  'CANAL ST':'堅尼街','MULBERRY ST':'茂比利街','ELIZABETH ST':'伊利沙伯街',
  BOWERY:'包厘街','HESTER ST':'喜士打街','GRAND ST':'格蘭街','BAXTER ST':'巴士打街',
  'EAST BROADWAY':'東百老匯','E BROADWAY':'東百老匯','CHRYSTIE ST':'基士提街',
  'FORSYTH ST':'科士街','WORTH ST':'窩夫街','CENTRE ST':'中央街',
};
export function localStreetName(text,x,z){
  if(!text)return text;
  const street=streets[text.toUpperCase().replace(/\.$/,'').replace(/ STREET$/,' ST')];
  if(!street)return text;
  const block=localBlock(x,z);
  return block && (block!=='mulberry'||z>680)?text+'  '+street:text;
}

// Original companion names for licensed shops in the Chinatown blocks.
// Keep them short enough for a traditional projecting board. The English
// and Chinese jokes can play on different sounds (e.g. 鑊 / wok and Wo).
const companions={
  NOMWAH:'南花茶室', NOMWAHRESTAURANT:'南花茶室', NOMWAHTEAPARLOR:'南花茶室',
  WOHOP:'鑊合飯店', WOHOP17:'鑊合飯店', WOHOPNEXTDOOR:'隔籬鑊合', WOHOPKITCHEN:'鑊合小廚',
  MEILAIWAH:'美味華', MEILAIWAHWONTONNOODLE:'美味華麵',
  GONGCHA:'共茶', KUNGFUTEA:'茶出功夫', VIVIBUBBLETEA:'微微有茶',
  TAIPANBAKERY:'大包餅店', CHINATOWNTAIPANBAKERY:'大包餅店', FAYDABAKERY:'飛撻西餅',
  GREATNYNOODLETOWN:'麵麵俱到', NOODLEVILLAGE:'一麵之緣', WONTONNOODLE:'撈個麵',
  TASTYHANDPULLEDNOODLES:'拉麵高手', GRANDMASDUMPLINGHOUSE:'婆婆好餃', TASTYDUMPLING:'餃餃者',
  PEKINGDUCKHOUSE:'京城鴨韻', NORTHDUMPLING:'北餃之星', SHANDONGDUMPLING:'山東餃子',
  HOPKEE:'合記好味', DIMSUMGOGO:'點心快步', DIMSUMPALACE:'點心殿堂',
  MAXISNOODLE3:'滿麵春風', CHANGLAIFISHBALLSNOODLES:'常來魚蛋', BAONOODLEHOUSE:'包你滿意',
  EASYJOYHOTPOTDIMSUMBUFFET:'鍋得開心', GOLDENMANNABAKERY:'金滿包', WHITESWANBAKERY:'鵝有好餅',
};
export function companionName(raw,x,z){
  if(!raw||!localBlock(x,z))return '';
  return companions[raw.toUpperCase().replace(/[^A-Z0-9]/g,'')]||'';
}

// Trade descriptions remain the fallback. No machine translation of names.
const trade={
  chinese:'小菜飯店|中式餐館|美食小館',bakery:'麵包西餅|唐餅糕點',seafood:'海鮮酒家',
  fishmarket:'生猛海鮮',panasian:'亞洲美食',icecream:'手工雪糕',juice:'鮮榨果汁',coffee:'咖啡茶座',
  tea:'茶莊',cafe:'咖啡茶座',bubbletea:'珍珠奶茶',chicken:'香脆炸雞',
  bodega:'南北雜貨|新鮮果菜',supermarket:'超級市場',grocery:'食品雜貨|新鮮蔬果',butcher:'新鮮肉食',
  jewelry:'珠寶金行|金銀首飾',jeweler:'珠寶金行',florist:'鮮花花店',gifts:'精品禮品',books:'圖書文具',
  pharmacy:'西藥房',medical:'醫務中心',doctor:'醫務所',dentist:'牙科診所',optician:'眼鏡公司',optical:'眼鏡公司',
  salon:'美髮中心|美容髮廊',barber:'理髮店',massage:'推拿按摩',nails:'美甲中心',
  beauty:'美容護理',spa:'美容中心',laundromat:'自助洗衣',cleaners:'乾洗衣店',
  travel:'旅行社',electronics:'電器行',phones:'手機通訊',clothes:'時裝店',shoes:'鞋店',
  liquor:'酒行',hardware:'五金店',furniture:'傢俬店',restaurant:'中式餐廳',printing:'印刷公司',
};
const italian={
  italian:'TRATTORIA|RISTORANTE|OSTERIA|CUCINA ITALIANA',pizza:'PIZZERIA',bakery:'PASTICCERIA',
  coffee:'CAFFÈ',cafe:'CAFFÈ',icecream:'GELATERIA',bar:'VINI',liquor:'ENOTECA',
  butcher:'MACELLERIA',grocery:'ALIMENTARI',bodega:'ALIMENTARI',seafood:'FRUTTI DI MARE',
  gifts:'RICORDI',florist:'FIORI',sandwiches:'PANINI',
};
const paints={
  italy:[['#253e31','#fae6b0',0x213b30,0x96241b],['#772a1d','#f7e2c0',0x342019,0x7c1a14],
    ['#f2e0b7','#762511',0x173f34,0x194234],['#281d18','#f7d593',0x47281d,0x822219]],
  china:[['#912418','#ffe6a0',0x4f1c13,0x982922],['#e8debd','#a21a10',0x31504d,0x15544d],
    ['#154740','#ece0ae',0x183832,0x1c5752],['#f4b336','#701407',0x643327,0x8c2d16],
    ['#253661','#fff6d8',0x172849,0x233866],['#902a28','#fff3d8',0x6e2524,0xad2920]],
};

const cache=new WeakMap();
function makeSign(place){
  const {x,z,kind}=place,block=localBlock(x,z);
  if(!block)return null;
  const original=place.registeredName || place.name || '';
  const menu=kind==='italian'||kind==='pizza'||/PASTICCERIA|FERRARA|LITTLE ITALY|TRATTORIA|CANNOLI|GROTTA AZZURRA/i.test(original);
  const tea=/GONG CHA|BUBBLE TEA|BOBA|TEA HOUSE|MILK TEA|KUNG FU TEA|TIGER SUGAR/i.test(original);
  let seed=0;
  for(const c of String(place.id||original))seed=(seed*31+c.charCodeAt(0))>>>0;
  const it=menu && along(x,z,mulberry,102) || block==='mulberry' && !tea && kind!=='chinese';
  let options=it?italian[kind]:trade[kind];
  if(!it){
    if(menu || /\b(?:STARBUCKS|MCDONALD|SUBWAY|T-MOBILE|VERIZON|RITE AID|CVS|WALGREENS)\b/i.test(original))return null;
    if(tea)options='珍珠奶茶';
    else if(/NOODLES?|LAMIAN|LAN ZHOU|RAMEN|WONTON/i.test(original))options='雲吞麵食';
    else if(/DIM SUM|BAO|DUMPLING|NOM WAH/i.test(original))options='手工點心';
    else if(/BAKERY|CAKE SHOP|MEI LAI WAH/i.test(original))options='麵包西餅';
    else if(/HOT ?POT/i.test(original))options='火鍋專門';
    else if(/ROASTED|ROAST DUCK|BBQ/i.test(original))options='港式燒臘';
    else if(/HERBAL|GINSENG/i.test(original))options='中藥參茸';
  }
  if(!it&&place.registeredName)options=companionName(original,x,z)||options;
  if(!options)return null;
  const lines=options.split('|'),tagline=lines[seed%lines.length];
  const palette=paints[it?'italy':'china'];
  const [background,lettering,paint,cloth]=palette[(seed>>>5)%palette.length];
  const food=it ? !['gifts','florist'].includes(kind) :
    ['chinese','tea','bakery','seafood','coffee','cafe','icecream','bubbletea'].includes(kind) || tea;
  const lanterns=!it && food && (block==='pell' || block==='doyers' || seed%3!==0);
  const shade=it || (!lanterns && !!(seed&4)) || kind==='bodega' || kind==='fishmarket';
  return {background,lettering,tagline,
    style:{district:it?'italy':'china',block,food,paint,serif:it,flat:!it,lanterns,
      awning:shade?cloth:null,stripe:shade && (seed&8) ? 0xf2dfc0:null,
      piping:it?0xf0dfb1:0xf5c548,side:seed&16?1:-1,projecting:!it || !!(seed&128),
    }};
}

export function districtSign(place){
  if(!place || !Number.isFinite(place.x) || !Number.isFinite(place.z))return null;
  if(!cache.has(place))cache.set(place,makeSign(place));
  return cache.get(place);
}

export function districtLettering(ctx,sign,x,y,width,height){
  const {name,tagline,style}=sign;
  const line=(text,size,font,cx,cy,max)=>{
    ctx.font='bold '+Math.round(height*size)+'px '+font;
    ctx.fillText(text,x+width*cx,y+height*cy,width*max);
  };
  if(style.district==='china'){
    const east=style.side>0;
    line(tagline,.71,'"Canal TC", "Noto Sans CJK TC", "PingFang TC", sans-serif',east ? .766:.234,.54,.432);
    line(name,.427,'Arial, sans-serif',east ? .282:.718,.526,.488);
    ctx.fillRect(x+width*(east ? .545:.454),y+height*.182,width*.003,height*.62);
  }else{
    line(name,.56,'Georgia, "Times New Roman", serif',.5,.392,.895);
    line(tagline,.222,'Georgia, serif',.5,.823,.65);
    for(const a of [.089,.671])ctx.fillRect(x+width*a,y+height*.807,width*.24,height*.014);
  }
}
