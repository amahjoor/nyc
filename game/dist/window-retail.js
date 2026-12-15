import {METAL,WOOD,LIGHT,FRAME,LABELS,BOOKS,walnut,oak,gilt,dark,ivory,fabric} from './window-materials.js';

function records({solid,oval,turned,millwork,pendant,shelf}){
  for(const x of [.061,.939])shelf(x,.458,4,.691,BOOKS);
  for(let i=0;i<4;i++){
    const x=.189+i*.208;
    solid(x,.359,.953,.197,.334,.034,[0x943724,0xb4a243,0x446a69,0x644c60][i]);
    oval(x,.523,.926,.159,.292,.036,0x111216);
    oval(x,.523,.916,.136,.251,.022,0x282627);
    oval(x,.523,.906,.084,.147,.013,0x141724);
    oval(x,.523,.896,.055,.094,.011,i%2?0x8f3023:0xf5c663);
  }
  for(const x of [.28,.718]){
    // Flip bins with dividers and face-out sleeves.
    millwork(x,.368,.271,.349,.231,walnut);
    for(let i=0;i<2;i++){
      const a=x+(i?-.059:.059);
      for(let j=0;j<5;j++){
        const y=.23;
        solid(a,y,.229+.057*j,.112,.191,.022,fabric[(j+i)%fabric.length],j?0:FRAME);
        if(j===3)solid(a-.028,y+.191,.234+.057*j,.041,.029,.015,ivory);
      }
    }
    solid(x,.218,.214,.269,.047,.019,oak,WOOD);
    pendant(x,.29,.715,.098);
  }
  solid(.5,.25,.771,.846,.033,.238,oak,WOOD);
  for(const x of [.219,.781]){
    solid(x,.283,.799,.168,.039,.153,dark);
    turned(x,.322,.798,.129,.015,.128,1,0x151519,METAL);
    turned(x,.338,.793,.038,.009,.037,1,0xf65533);
  }
}

function stationery({solid,oval,turned,shelf,table,picture,pendant}){
  for(const x of [.056,.944])shelf(x,.533,5,.714,BOOKS);
  for(const x of [.247,.496,.747])picture(x,.381,.937,.234,.387,x<.4?0x2c565d:x>.6?0x9f5638:0xd6ac78);
  for(const x of [.273,.693]){
    table(x,.318,.303,.258,.232);
    pendant(x,.374,.734,.071);
    // Cards on easels, wrapped parcels and a ribbon crossing the lid.
    for(let i=0;i<3;i++){
      const a=x-.087+.094*i;
      solid(a,.233,.402,.081,.177,.018,i===1?0x25374b:0xe9dcc8);
      solid(a,.25,.387,.069,.141,.014,[0xa44533,0xc78b39,0x42636c][i],FRAME);
      solid(a,.23,.221,.072,.061,.069,i%2?0x7d2933:0xd69a5f);
      solid(a,.23,.221,.013,.063,.073,ivory);
      solid(a,.23,.221,.076,.065,.014,ivory);
      for(const s of [-1,1])oval(a+s*.012,.301,.223,.028,.016,.013,ivory);
    }
  }
  turned(.489,0,.685,.162,.019,.163,1,dark);
  turned(.489,.019,.685,.016,.386,.017,1,gilt,METAL);
  for(const y of [.133,.29,.405]){
    turned(.489,y,.685,.179,.019,.176,1,walnut,WOOD);
    for(let j=0;j<6;j++){
      const x=.489+.059*Math.sin(1.047*j),z=.685+.058*Math.cos(1.047*j);
      solid(x,y+.019,z,.047,.071,.05,fabric[j]);
    }
  }
}

function jewellery({solid,oval,turned,pendant,picture}){
  solid(.5,.025,.965,.972,.829,.057,0x203336,WOOD);
  for(const x of [.205,.50,.795]){
    const h=x===.50?.296:.216;
    turned(x,0,.345,.216,h,.223,.92,0x365659);
    turned(x,h,.345,.217,.021,.216,1,gilt,METAL);
    turned(x,h+.021,.345,.196,.019,.201,1,ivory);
    turned(x,h+.04,.345,.115,.145,.088,.32,dark);
    turned(x,h+.177,.345,.036,.032,.036,1,dark);
    for(let j=-5;j<=5;j++){
      oval(x+j*.0055,h+.09+j*j*.0026,.31+j*j*.00069,.009,.015,.011,0xf7cf6b,METAL);
    }
    oval(x,h+.081,.302,.017,.027,.014,0xcde3e2,METAL);
    pendant(x,.369,.685,.057);
    picture(x,.407,.875,.249,.336,0x5a715e);
  }
  for(const x of [.042,.958]){
    solid(x,.065,.532,.061,.666,.928,walnut,WOOD);
    for(const z of [.183,.444,.698,.932])solid(x,.076,z,.085,.633,.024,0xffda78,LIGHT);
  }
}

function devices({solid,oval,table,plant}){
  for(const x of [.24,.505,.77]){
    solid(x,.297,.952,.242,.395,.062,0x293030,METAL);
    solid(x,.329,.911,.214,.342,.023,x<.4?0x6792af:x>.6?0x745c79:0x635d38,FRAME);
  }
  for(const x of [.267,.73]){
    table(x,.374,.328,.361,.274);
    solid(x,.841,.471,.307,.027,.148,0xfffeea,LIGHT);
    for(let j=0;j<2;j++)for(let i=0;i<4;i++){
      const a=x-.112+.076*i,z=.288+.168*j;
      solid(a,.276,z,.052,.018,.071,ivory);
      solid(a,.294,z,.045,.13,.018,dark,METAL);
      solid(a,.308,z-.012,.037,.098,.011,[0x5299c6,0x864561,0x647baa,0x42715e][i],LIGHT);
      oval(a,.299,z-.013,.008,.012,.011,ivory);
    }
  }
  plant(.108,.719,.535);
  plant(.905,.178,.377);
}

function cosmetics({solid,turned,oval,backRack,shelf}){
  for(const x of [.059,.941])shelf(x,.562,5,.739,LABELS);
  backRack(.5,.69,5,LABELS);
  for(const x of [.29,.712]){
    for(let i=0;i<3;i++){
      const z=.246+i*.109,h=.245+.075*i;
      solid(x,0,z,.309,h+.019,.111,i%2?ivory:dark);
      solid(x,h+.019,z,.313,.014,.113,0xfbdce3,LIGHT);
      for(let j=0;j<6;j++){
        const p=x-.118+j*.047;
        turned(p,h+.033,z,.027,.081,.029,.917,[0x943454,0xdf8c72,0x994232][(i+j)%3]);
        turned(p,h+.114,z,.023,.026,.023,1,j%2?dark:gilt,METAL);
      }
    }
    oval(x,.684,.602,.196,.27,.051,0xe3a078,METAL);
    oval(x,.683,.587,.159,.214,.044,0xa3635c,WOOD);
    solid(x,.785,.611,.006,.215,.011,dark);
  }
}

// Cooler doors and lights along the back wall, takeaway counter in front.
function grocery({solid,shelf,backRack,millwork,turned,oval}){
  shelf(.051,.492,5,.827,LABELS);
  shelf(.935,.534,4,.777,LABELS);
  for(let i=0;i<3;i++){
    const x=.245+.249*i;
    backRack(x,.231,5,LABELS);
    solid(x,.743,.902,.242,.099,.152,i===1?0xf1ce52:0xaa3426);
    solid(x-.105,.054,.852,.007,.634,.015,0xbae3ff,LIGHT);
    solid(x+.092,.261,.831,.008,.204,.016,ivory,METAL);
  }
  millwork(.316,.267,.376,.221,.287,0x862f25);
  solid(.312,.399,.262,.366,.016,.217,ivory);
  solid(.312,.517,.262,.366,.016,.217,0xb6b6ac,METAL);
  for(const x of [.134,.489])solid(x,.283,.152,.011,.238,.015,0xc8c5ae,METAL);
  for(let i=0;i<2;i++)for(let j=0;j<5;j++){
    const x=.172+j*.069,y=.328+i*.11;
    oval(x,y-.014,.228,.069,.055,.105,fabric[(j+i)%6]);
  }
  millwork(.627,.301,.247,.19,.316,oak);
  solid(.653,.317,.263,.131,.047,.093,dark);
  solid(.662,.352,.304,.091,.097,.022,0x24282c);
  for(let i=0;i<3;i++)turned(.549+i*.022,.316,.295,.019,.081,.021,1,0xc2471c);
}

function wine({solid,turned,bottle,millwork,shelf,pendant}){
  for(const x of [.069,.931])shelf(x,.576,4,.873,LABELS);
  for(let i=0;i<3;i++){
    const y=.091+.188*i;
    solid(.5,y,.904,.673,.029,.181,walnut,WOOD);
    for(let j=0;j<8;j++)bottle(.217+j*.079,y+.029,.845,.139,[0x3a4323,0x723324,0xcb7f37][(j+i)%3]);
  }
  for(const x of [.329,.673]){
    turned(x,0,.299,.239,.299,.244,.926,oak,WOOD);
    for(const h of [.036,.242])turned(x,h,.299,.243,.024,.245,1,dark,METAL);
    turned(x,.282,.299,.253,.021,.261,1,walnut,WOOD);
    for(const s of [-1,0,1])bottle(x+s*.057,.304,.293+Math.abs(s)*.043,.173,0x29412e);
    pendant(x,.344,.697);
  }
  millwork(.17,.604,.115,.166,.272);
}

function showroom({solid,oval,shoe,rail,coat,millwork,pendant}){
  // A fitting bench and duffel between the window and the shoe wall.
  for(const x of [.44,.677])solid(x,0,.556,.023,.136,.12,dark,METAL);
  solid(.557,.131,.556,.343,.026,.141,oak,WOOD);
  oval(.567,.216,.554,.218,.126,.127,0x364852);
  for(const x of [.514,.621])solid(x,.163,.495,.014,.105,.033,0xac7043);
  solid(.568,.269,.497,.112,.017,.029,0x945630);
  for(let i=0;i<4;i++){
    const y=.142+i*.143;
    solid(.745,y,.88,.379,.017,.133,ivory);
    for(let j=0;j<3;j++)shoe(.615+.129*j,y+.018,.872,.098,fabric[(i+j)%5]);
  }
  rail(.28,.824,0,.367,true);
  millwork(.27,.253,.201,.163,.097);
  coat(.27,.253,.097,0x376275,0xeccc9d,false);
  for(let i=0;i<3;i++){
    const x=.467+.154*i,h=.164+.069*i;
    solid(x,0,.244,.148,h,.134,i===2?0xc74229:0xb2aaa1);
    shoe(x,h,.238,.12,i===2?dark:0x924122);
    solid(x,.945,.217,.109,.025,.051,0xffebd4,LIGHT);
  }
  pendant(.332,.36,.771);
}

function fitness({solid,turned,oval}){
  for(const x of [.151,.364,.577,.79]){
    solid(x,.166,.975,.189,.562,.045,0x647381,METAL);
    solid(x,.073,.364,.161,.068,.438,dark);
    for(const s of [-1,1]){
      solid(x+s*.078,0,.364,.021,.15,.471,0x636b70,METAL);
      solid(x+s*.078,.145,.51,.019,.326,.029,0xb7bec6,METAL);
      solid(x+s*.078,.462,.449,.02,.029,.147,dark);
    }
    solid(x,.429,.51,.174,.063,.062,dark);
    solid(x,.483,.526,.129,.093,.016,dark);
    solid(x,.493,.514,.108,.073,.012,0x5b9775,LIGHT);
    solid(x,.878,.338,.082,.027,.327,0xcceeff,LIGHT);
  }
  for(const x of [.063,.928])for(const z of [.714,.862]){
    turned(x,0,z,.052,.564,.056,1,dark,METAL);
    for(let i=0;i<4;i++)oval(x,.089+i*.132,z,.122,.089,.128,i===2?0x93281c:0x353a3e);
  }
}

export const retailWindows=[
  {rooms:['music'],wall:0x87543a,floor:0x5a3a27,build:records},
  {rooms:['gifts'],wall:0xdfd3ac,floor:0x87634b,build:stationery},
  {rooms:['jewelry','optician','pawn','cases'],wall:0x445456,floor:0xbeab90,build:jewellery},
  {rooms:['electronics','tech','copyshop'],wall:0xa5acad,floor:0xae946b,build:devices},
  {rooms:['cosmetics'],wall:0xd9b4af,floor:-0xe1d7ce,build:cosmetics},
  {rooms:['bodega'],wall:0xd4b994,floor:-0xddc69e,build:grocery},
  {rooms:['liquor'],wall:0x8d6945,floor:0x815744,build:wine},
  {kinds:['sports','department'],wall:0xb6bcbd,floor:0xb7b2a1,build:showroom},
  {rooms:['gym'],wall:0x585f63,floor:0x595752,build:fitness}
];
