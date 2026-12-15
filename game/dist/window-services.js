import {METAL,WOOD,LIGHT,TILE,LABELS,FRAME,walnut,oak,gilt,dark,ivory,fabric} from './window-materials.js';

const chrome=0xb8c3c4,porcelain=0xf7f2eb;

// Frames hang across the narrow side of the window. Keep an overhang
// at the top so the lit sign reads from well along the block.
function sidePanel(solid,side,z,tone){
  const at=t=>side<0?t:1-t;
  solid(at(.018),.411,z,.03,.327,.267,dark);
  solid(at(.034),.431,z,.012,.29,.242,ivory);
  solid(at(.041),.46,z,.01,.224,.197,tone,FRAME);
  solid(at(.043),.748,z,.086,.02,.284,dark);
  solid(at(.062),.739,z,.036,.012,.261,0xffedcd,LIGHT);
}

function stylingChair({solid,turned,oval},x,z,cover,barber){
  turned(x,0,z,.144,.014,.152,.91,dark);
  turned(x,.012,z,.139,.027,.148,.34,chrome,METAL);
  turned(x,.038,z,.034,.113,.036,.86,chrome,METAL);
  turned(x,.144,z,.163,.055,.153,1.16,cover);
  solid(x,.183,z-.077,.158,.167,.044,cover);
  if(barber){
    solid(x,.331,z-.082,.039,.078,.017,chrome,METAL);
    oval(x,.415,z-.086,.102,.067,.047,cover);
  }
  for(const s of [-1,1]){
    solid(x+s*.084,.161,z,.014,.096,.022,chrome,METAL);
    solid(x+s*.084,.254,z,.028,.025,.154,cover);
    solid(x+s*.056,.051,z+.102,.008,.101,.073,chrome,METAL);
  }
  solid(x,.049,z+.122,.135,.018,.061,dark);
}

export function salonWindow(model,barber=false){
  const {solid,oval,turned,plant,shelf}=model;
  sidePanel(solid,1,.508,barber?0x364454:0xa8726b);
  sidePanel(solid,-1,.272,barber?0x9e7146:0x833d37);
  const paint=barber?0x2b4144:0xe3b6a1,cover=barber?0x331d1e:0x99634a;
  solid(.5,.016,.973,.988,.799,.022,paint,barber?TILE:WOOD);
  const stations=barber?[.307,.694]:[.211,.501,.791];
  for(const x of stations){
    if(barber){
      solid(x,.29,.927,.314,.48,.029,walnut,WOOD);
      solid(x,.31,.909,.287,.433,.013,0x768896,METAL);
      for(const s of [-1,1]){
        const a=x+s*.139;
        for(let i=0;i<5;i++)oval(a,.347+i*.089,.887,.025,.042,.026,0xffd89d,LIGHT);
      }
    }else{
      oval(x,.533,.935,.221,.467,.053,0xffce94,LIGHT);
      oval(x,.532,.911,.208,.439,.027,0x817b81,METAL);
    }
    solid(x,.243,.841,.246,.039,.154,barber?walnut:ivory);
    for(let i=0;i<4;i++){
      const a=x-.083+.032*i;
      const h=.054+.013*(i%3);
      turned(a,.282,.793,.026,h,.028,.93,i%2?dark:ivory);
      turned(a,.282+h,.793,.014,.021,.014,1,gilt,METAL);
    }
    stylingChair(model,x,.496,cover,barber);
  }
  if(barber){
    const x=.085;
    for(const s of [-1,1])solid(x+s*.056,0,.548,.014,.51,.223,oak,WOOD);
    for(let i=0;i<4;i++)solid(x,.104+i*.129,.548,.129,.014,.256,oak,WOOD);
    for(let i=0;i<3;i++)solid(x,.118+i*.129,.539,.101,.094,.21,ivory);
    turned(.911,.009,.242,.122,.217,.136,.77,0x8a5a33,WOOD);
    oval(.911,.215,.221,.181,.089,.17,porcelain);
    oval(.911,.245,.221,.144,.045,.127,dark);
  }else{
    shelf(.067,.682,4,.442,LABELS);
    plant(.874,.187,.545);
  }
}

function nailStudio({solid,turned,oval,plant,pendant,stool}){
  sidePanel(solid,-1,.382,0xac547c);
  sidePanel(solid,1,.581,0xce956c);
  solid(.5,.019,.973,.973,.872,.041,0xad857a);
  const polish=[0xc74853,0xe77a72,0xe9b89d,0x913c61,0x38475f,0x6e5f78,0x387269];
  for(let i=0;i<4;i++){
    const y=.314+i*.104;
    solid(.499,y,.899,.804,.021,.097,ivory);
    solid(.499,y+.015,.851,.796,.006,.008,gilt,METAL);
    solid(.499,y-.014,.908,.754,.009,.029,0xffe1b9,LIGHT);
    for(let j=0;j<13;j++){
      const x=.159+j*.056;
      turned(x,y+.021,.896,.029,.038,.027,1,polish[(j+i*3)%7]);
      turned(x,y+.058,.896,.018,.039,.018,.83,ivory,METAL);
    }
  }
  for(const x of [.279,.721]){
    for(const s of [-1,1])solid(x+s*.128,0,.415,.019,.26,.151,gilt,METAL);
    solid(x,.237,.419,.326,.031,.182,porcelain);
    turned(x-.088,.268,.42,.062,.012,.042,1,gilt,METAL);
    solid(x-.089,.279,.419,.007,.123,.008,gilt,METAL);
    solid(x-.027,.394,.419,.139,.013,.039,porcelain);
    solid(x-.023,.388,.419,.127,.008,.036,0xffecdd,LIGHT);
    oval(x+.068,.279,.435,.106,.092,.102,porcelain);
    oval(x+.068,.276,.405,.079,.067,.087,0x846771);
    stool(x,.185,.151,0xebbca6);
    oval(x,.247,.109,.177,.19,.043,0xd1927d);
    stool(x,.65,.154,0x87574c);
    pendant(x,.496,.752);
  }
  plant(.076,.42,.468);
}

function washer({solid,oval},x,y){
  solid(x,y,.872,.216,.34,.231,chrome,METAL);
  solid(x,y+.009,.751,.207,.324,.019,0xecede9);
  solid(x,y+.267,.734,.198,.057,.017,0x315a65);
  solid(x-.038,y+.287,.724,.076,.016,.003,0x89eef3,LIGHT);
  oval(x+.061,y+.293,.718,.03,.048,.02,chrome,METAL);
  for(const [i,col] of [dark,chrome,0x27343e,0x465d71].entries()){
    oval(x,y+.135,.734-i*.013,.159-i*.013,.238-i*.021,.034,col,i===1?METAL:0);
  }
  oval(x-.018,y+.19,.677,.069,.019,.008,0x91afc9);
}

function laundry(model){
  const {solid,turned,oval,table,shelf}=model;
  sidePanel(solid,1,.344,0x317483);
  for(const x of [.011,.989]){
    solid(x,.005,.481,.024,.336,.946,0x80aeb7,TILE);
    solid(x,.348,.481,.031,.035,.947,0x215b67);
  }
  for(let i=0;i<4;i++)for(let j=0;j<2;j++)washer(model,.167+i*.222,j*.34);
  solid(.5,.679,.823,.956,.044,.269,0x1a6875);
  solid(.5,.692,.682,.847,.022,.015,0xd5eff8,LIGHT);
  for(const x of [.225,.714])solid(x,.858,.448,.293,.022,.068,0xe1f9ff,LIGHT);
  table(.234,.278,.351,.213,.277);
  for(let i=0;i<6;i++)solid(.215,.279+i*.021,.27,.187,.019,.146,i%3?0xe4edec:0x95b7c6);
  shelf(.057,.516,4,.218,LABELS);
  // A wire basket suspended from the cart handle, above four casters.
  for(const x of [.535,.736])for(const z of [.225,.393]){
    oval(x,.033,z,.045,.061,.026,dark);
    solid(x,.04,z,.011,.247,.009,chrome,METAL);
  }
  for(const y of [.112,.17,.217,.268])for(const z of [.22,.391])solid(.635,y,z,.223,.011,.008,chrome,METAL);
  for(const x of [.53,.739])for(const y of [.112,.268])solid(x,y,.309,.009,.013,.18,chrome,METAL);
  for(let j=0;j<7;j++)solid(.56+.025*j,.11,.22,.005,.157,.005,chrome,METAL);
  for(let i=0;i<4;i++)oval(.639,.147+.038*i,.309,.189,.083,.143,fabric[i+1]);
  for(let i=0;i<3;i++){
    const z=.207+.131*i;
    solid(.911,.129,z,.134,.026,.114,0x22708c);
    solid(.967,.133,z,.024,.174,.117,0x22708c);
    turned(.916,0,z,.042,.129,.041,1,chrome,METAL);
  }
}

function dryClean({rail,solid,millwork,turned,plant}){
  sidePanel(solid,-1,.316,0xb35c38);
  sidePanel(solid,1,.493,0x237689);
  for(const x of [.272,.729])rail(x,.81,.072,.417,true);
  solid(.5,.694,.812,.96,.061,.126,0x608181,METAL);
  for(let i=0;i<5;i++)solid(.143+i*.179,.749,.808,.011,.239,.013,chrome,METAL);
  millwork(.36,.302,.634,.179,.322,0x699098);
  solid(.591,.322,.34,.124,.069,.098,dark);
  solid(.597,.387,.378,.134,.098,.013,dark);
  for(let i=0;i<5;i++){
    solid(.235,.322+i*.021,.269,.206,.019,.108,ivory);
    solid(.257,.322+i*.021,.211,.034,.017,.016,0xc0d9ea);
  }
  for(const x of [.115,.412,.789])solid(x,.865,.375,.246,.025,.062,0xfff5cf,LIGHT);
  turned(.821,0,.313,.12,.09,.136,.98,dark);
  turned(.821,.085,.313,.149,.191,.155,1,0x426882);
  turned(.821,.251,.313,.168,.021,.163,1,porcelain,METAL);
  plant(.098,.572,.491);
}

function workshop({solid,oval,turned}){
  for(const x of [.024,.976]){
    solid(x,.052,.53,.049,.55,.938,0x394745,METAL);
    for(let i=0;i<5;i++)solid(x,.082+.09*i,.53,.054,.018,.94,chrome,METAL);
    solid(x,.623,.514,.083,.091,.921,0x973428);
  }
  solid(.5,.034,.966,.97,.752,.035,0xd4d1c8,TILE);
  for(const y of [.18,.42,.661])solid(.25,y,.849,.439,.03,.189,dark,METAL);
  for(let j=0;j<2;j++)for(let i=0;i<3;i++){
    const x=.116+i*.136,y=.315+j*.24;
    oval(x,y,.841,.14,.213,.092,0x1f2329);
    oval(x,y,.812,.086,.135,.051,chrome,METAL);
    oval(x,y,.793,.058,.096,.021,dark);
    oval(x,y,.78,.036,.053,.019,chrome,METAL);
  }
  for(const x of [.55,.886]){
    solid(x,0,.58,.063,.837,.084,0x295782,METAL);
    solid(x,.094,.608,.091,.19,.121,0x385965,METAL);
    solid(x+(x>.7?-.054:.054),.108,.437,.127,.035,.31,0xe9b643);
    turned(x+(x>.7?-.106:.106),.144,.309,.067,.019,.066,1,dark);
  }
  solid(.718,.797,.584,.409,.073,.094,0x29456a,METAL);
  solid(.718,.791,.58,.316,.022,.039,0xf5f6fd,LIGHT);
  solid(.297,.043,.214,.255,.312,.15,0xa03629,METAL);
  for(let i=0;i<6;i++)solid(.297,.086+.044*i,.137,.223,.012,.016,chrome,METAL);
  solid(.297,.344,.216,.271,.019,.168,dark);
  for(const x of [.19,.408])for(const z of [.167,.267])oval(x,.032,z,.044,.062,.024,dark);
  for(let j=0;j<3;j++){
    const x=.201+j*.059;
    solid(x,.364,.212,.034,.082,.041,j===0?0xf7bd51:dark);
    solid(x,.445,.215,.023,.029,.024,ivory);
  }
}

function bank({solid,turned,plant}){
  sidePanel(solid,-1,.497,0x315782);
  sidePanel(solid,1,.778,0x5586a1);
  solid(.5,.012,.96,.962,.83,.064,0x1b3747);
  for(const x of [.234,.524]){
    solid(x,0,.731,.255,.331,.175,0xb8a488,WOOD);
    solid(x,.296,.72,.277,.038,.228,ivory);
    solid(x-.032,.332,.708,.026,.129,.034,dark);
    solid(x-.032,.398,.702,.158,.131,.019,dark);
    solid(x,.631,.929,.146,.043,.045,0xacd7ff,LIGHT);
    solid(x+.111,.332,.728,.01,.247,.135,0x7d9399,METAL);
  }
  for(const z of [.252,.491]){
    for(const x of [.254,.554]){
      turned(x,.007,z,.087,.017,.082,.89,chrome,METAL);
      turned(x,.017,z,.016,.281,.018,1,chrome,METAL);
      turned(x,.279,z,.027,.048,.027,1,dark);
    }
    solid(.405,.29,z,.294,.033,.005,0x305185);
  }
  solid(.839,0,.412,.193,.691,.21,0x193148,METAL);
  solid(.839,.309,.29,.168,.295,.044,chrome,METAL);
  solid(.839,.415,.257,.135,.119,.03,0x4376a2,LIGHT);
  solid(.839,.331,.239,.125,.03,.066,dark,METAL);
  solid(.84,.612,.309,.151,.029,.014,0xe7d2a0,LIGHT);
  plant(.067,.417,.457);
}

function pharmacy({solid,shelf,backRack,millwork}){
  for(const x of [.061,.939])shelf(x,.621,6,.719,LABELS);
  for(const x of [.259,.499,.739])backRack(x,.233,5,LABELS);
  solid(.5,.726,.903,.807,.114,.157,0x256953);
  solid(.5,.744,.821,.052,.084,.02,0xfffbeb,LIGHT);
  solid(.5,.767,.824,.123,.033,.018,0xfffbeb,LIGHT);
  for(const x of [.267,.733]){
    millwork(x,.331,.284,.238,.291,0xe1e0d5);
    solid(x,.29,.317,.261,.072,.086,0x356a5e);
    for(let i=0;i<6;i++){
      solid(x-.104+i*.041,.29,.262,.036,.062+.027*(i%2),.032,[ivory,0x6c9ac9,0x87964a][i%3]);
    }
    solid(x,.913,.53,.259,.033,.056,0xc9ecff,LIGHT);
  }
}

export const serviceWindows=[
  {rooms:['salon'],wall:0xeacdb1,floor:0xb98468,build:salonWindow},
  {rooms:['nails'],wall:0xdcbcbc,floor:0xb89b83,build:nailStudio},
  {rooms:['laundromat'],wall:0x91bcbc,floor:-0xdce5df,build:laundry},
  {rooms:['cleaners','tailor'],wall:0x91a59a,floor:-0xd7c3a1,build:dryClean},
  {rooms:['workshop'],wall:0x848b8c,floor:-0x939696,build:workshop},
  {rooms:['bank'],wall:0xe4dbcb,floor:-0xc3c5c1,build:bank},
  {rooms:['pharmacy'],wall:0xd2d8d5,floor:-0xd9e6db,build:pharmacy}
];
