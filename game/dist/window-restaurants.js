import {METAL,WOOD,LIGHT,FRAME,LABELS,TILE,walnut,oak,gilt,dark,ivory} from './window-materials.js';

// Normalised front-to-back models. The more distinctive pieces sit just
// behind the sill so they remain visible on a diagonal approach.
const steel=0xbac4c5, red=0xa62723;

// Passing the window often puts the side wall in the foreground.
function border(solid,y,height,tone,finish=WOOD){
  for(const x of [.012,.988])solid(x,y,.5,.025,height,.998,tone,finish);
}

function print(solid,side,z,w,h,tone,y=.432){
  const edge=u=>side<0?u:1-u;
  solid(edge(.016),y,z,.029,h,w,walnut);
  solid(edge(.032),y+.012,z,.006,h-.024,w-.016,ivory);
  solid(edge(.036),y+.042,z,.006,h-.084,w-.042,tone,FRAME);
}

function sconce({solid,turned},side,z){
  const x=side<0?.052:.948;
  solid(side<0?.027:.973,.592,z,.056,.024,.016,gilt,METAL);
  turned(x,.541,z,.012,.072,.014,.79,gilt,METAL);
  turned(x,.601,z,.066,.093,.073,.66,0xffdfa1,LIGHT);
}

function ledge({solid,turned},side,z){
  const x=side<0?.067:.933;
  solid(x,.279,z,.133,.029,.341,oak,WOOD);
  for(const s of [-1,1]){
    solid(x,.231,z+s*.136,.108,.046,.017,dark,METAL);
    turned(x,.308,z+s*.091,.034,.077,.042,.88,ivory);
    turned(x,.385,z+s*.091,.032,.013,.038,.98,steel,METAL);
  }
  solid(x,.308,z,.055,.084,.071,steel,METAL);
  solid(x,.385,z,.034,.031,.062,ivory);
}

function lunchCounter({solid,turned,oval,stool,bottle,pendant}){
  border(solid,.022,.354,0x9ed0c4,TILE);
  border(solid,.36,.024,steel,METAL);
  for(const side of [-1,1]){
    for(const z of [.209,.652])print(solid,side,z,.255,.317,z>.5?0xbc4737:0x255553);
    sconce({solid,turned},side,.426);
  }
  solid(.5,.038,.979,.99,.79,.033,0xd7ebd9,TILE);
  solid(.49,0,.885,.958,.306,.155,0x839792,METAL);
  for(const x of [.174,.826]){
    // Twin coffee urns with draw taps, and folded stacks of saucers.
    turned(x,.306,.861,.125,.194,.12,1,steel,METAL);
    turned(x,.499,.861,.138,.035,.129,.32,steel,METAL);
    solid(x,.358,.785,.018,.026,.062,dark);
    for(let i=0;i<4;i++)turned(x+(x<.5 ? .123 : -.123),.306+i*.013,.853,.09,.012,.092,1.31,ivory);
  }
  for(const x of [.25,.5,.75]){
    solid(x,.599,.945,.232,.143,.025,0x7b3027);
    solid(x,.612,.929,.216,.116,.009,0xfbdba6,LIGHT);
    for(let i=0;i<4;i++)solid(x,.624+i*.024,.921,.172,.007,.005,dark);
    pendant(x,.479,.716,.081);
  }
  solid(.48,0,.48,.856,.32,.192,0x317473,TILE);
  solid(.48,.29,.46,.896,.036,.252,steel,METAL);
  solid(.48,.326,.46,.892,.018,.25,ivory);
  solid(.48,.082,.317,.89,.012,.016,steel,METAL);
  for(const x of [.092,.864])solid(x,.082,.36,.013,.012,.093,steel,METAL);
  for(let i=0;i<5;i++){
    const x=.132+i*.172;
    stool(x,.22,.223,red);
    turned(x,.211,.22,.107,.018,.107,1,steel,METAL);
    if(i%2){
      turned(x,.344,.414,.082,.009,.078,1.22,ivory);
      turned(x,.354,.416,.044,.051,.046,1.16,ivory);
      oval(x+.026,.381,.417,.016,.024,.014,ivory);
    }else{
      solid(x,.344,.456,.052,.07,.054,steel,METAL);
      solid(x,.398,.455,.037,.032,.047,ivory);
      bottle(x+.048,.344,.409,.095,red);
    }
  }
}

function trattoria({solid,turned,oval,bottle,pendant,picture,plant}){
  border(solid,.019,.338,walnut);
  border(solid,.357,.028,oak);
  for(const side of [-1,1]){
    for(const z of [.185,.592])sconce({solid,turned},side,z);
    print(solid,side,.38,.241,.345,0x435949,.42);
  }
  const leather=0x782927;
  solid(.5,.064,.875,.87,.163,.217,leather);
  solid(.5,.154,.962,.873,.28,.065,leather);
  solid(.5,.438,.962,.886,.019,.073,walnut,WOOD);
  for(let i=0;i<14;i++)oval(.101+.061*i,.316,.93,.062,.229,.05,0x943e36);
  for(const x of [.22,.5,.78]){
    picture(x,.49,.969,.231,.258,x===.5?0x637c88:0xb36243);
    pendant(x,.567,.67,.101);
    for(const s of [-1,1])solid(x+s*.091,0,.625,.023,.262,.183,walnut,WOOD);
    solid(x,.156,.628,.241,.124,.248,ivory);
    solid(x,.248,.628,.247,.036,.253,ivory);
    for(const s of [-1,1]){
      turned(x+s*.071,.284,.579,.079,.008,.086,1.19,0xfdfbf1);
      turned(x+s*.071,.293,.579,.051,.036,.054,1.73,ivory);
    }
    turned(x,.284,.618,.026,.074,.028,1.12,0xffd783,LIGHT);
    bottle(x-.054,.284,.693,.13,0x234538);
    solid(x,0,.394,.135,.175,.109,walnut,WOOD);
    solid(x,.122,.34,.156,.235,.032,walnut,WOOD);
    solid(x,.142,.32,.131,.187,.008,leather);
  }
  for(const x of [.1,.898]){
    plant(x,.218,.574);
    solid(x,.008,.22,.184,.124,.171,0x763a25,TILE);
  }
}

// Deck ovens, two open tiers of pies, takeaway cartons and crushed pepper.
function sliceShop({solid,turned,oval,pendant,stool}){
  border(solid,.015,.367,0xe3c8a3,TILE);
  border(solid,.363,.028,red);
  for(const side of [-1,1]){
    ledge({solid,turned},side,.194);
    print(solid,side,.182,.227,.318,side<0?0x372a24:0xb14126);
    print(solid,side,.54,.264,.26,0x427061);
  }
  solid(.5,0,.969,.992,.744,.04,0xe7e0cb,TILE);
  for(let i=0;i<3;i++){
    const h=.093+.17*i;
    solid(.638,h,.81,.488,.165,.312,steel,METAL);
    solid(.615,h+.017,.651,.414,.095,.029,0x323435);
    solid(.615,h+.043,.634,.317,.038,.014,0xe78839,LIGHT);
    solid(.615,h+.126,.635,.354,.012,.044,dark);
    for(const y of [.041,.112])oval(.849,h+y,.646,.027,.038,.026,0x622b27);
  }
  solid(.638,.616,.797,.566,.109,.346,0x868a8c,METAL);
  solid(.21,.035,.811,.291,.284,.298,walnut,WOOD);
  for(let i=0;i<12;i++){
    const x=.21+.006*Math.sin(i*3);
    solid(x,.32+i*.023,.763,.235,.021,.221,i%3?ivory:0xeadab9);
    solid(x,.323+i*.023,.651,.158,.012,.008,0xaf382a);
  }
  solid(.432,.018,.385,.776,.296,.208,0x953627,TILE);
  solid(.432,.311,.383,.805,.024,.231,0xc0bdac,METAL);
  for(const x of [.057,.641])solid(x,.33,.284,.008,.257,.011,steel,METAL);
  for(const x of [.143,.414,.676])pendant(x,.401,.755,.08);
  for(let i=0;i<2;i++){
    const y=.336+i*.123;
    solid(.354,y,.386,.61,.012,.209,steel,METAL);
    for(let j=0;j<3;j++){
      const x=.151+j*.201;
      turned(x,y+.012,.383,.188,.012,.185,1.07,0xb46121);
      turned(x,y+.024,.381,.178,.014,.174,.91,i+j===2?0xe7bd6d:0xe29532);
      for(let k=0;k<6;k++){
        const a=k*2.4+j;
        oval(x+Math.cos(a)*.058,y+.037,.383+.057*Math.sin(a),.027,.012,.028,(i+j)%2?0x792816:0x44772d);
      }
    }
  }
  solid(.354,.584,.384,.609,.015,.218,0xf7e9c9);
  solid(.354,.571,.293,.59,.011,.012,0xffe2ad,LIGHT);
  for(const x of [.702,.753])turned(x,.335,.394,.041,.086,.044,.72,x>.74?ivory:0x863415);
  stool(.847,.196,.213,0xb42b1e);
}

function takeaway({solid,turned,oval,stool,plant,shelf},lanterns){
  const paint=lanterns?0x902127:0x1a614f;
  border(solid,.005,.367,lanterns?0x452320:0xefe0cd,lanterns?WOOD:TILE);
  border(solid,.372,.021,lanterns?gilt:paint);
  shelf(.065,.616,4,.383,LABELS);
  solid(.063,.705,.617,.128,.101,.403,lanterns?red:paint);
  solid(.129,.716,.616,.006,.075,.342,0xffecc2,LIGHT);
  print(solid,1,.27,.238,.368,paint);
  print(solid,1,.659,.228,.247,0x5c3221);
  for(const s of [-1,1])sconce({solid,turned},s,.463);
  solid(.5,.012,.979,.965,.769,.025,0xebe6cb,TILE);
  solid(.494,.247,.951,.658,.321,.026,0x3f4546,METAL);
  for(let j=0;j<3;j++){
    const x=.24+.26*j;
    solid(x,.582,.931,.251,.191,.046,paint);
    solid(x,.595,.899,.226,.165,.017,0xffdf9b,LIGHT);
    for(let k=0;k<4;k++){
      const y=.619+k*.035;
      solid(x-.044,y,.889,.102,.012,.008,0x643827);
      solid(x+.071,y,.889,.036,.012,.008,paint);
    }
  }
  solid(.522,0,.551,.755,.34,.178,paint,WOOD);
  solid(.521,.332,.551,.77,.022,.205,ivory);
  for(const y of [.076,.29])solid(.522,y,.458,.738,.012,.013,gilt,METAL);
  solid(.779,.354,.559,.094,.082,.071,dark);
  solid(.752,.412,.539,.124,.087,.022,0x202934);
  for(const x of [.264,.415,.566]){
    turned(x,.35,.561,.13,.057,.124,.84,lanterns?oak:steel,lanterns?WOOD:METAL);
    if(lanterns){
      for(const y of [.412,.454,.496])turned(x,y,.561,.118,.04,.118,1,oak,WOOD);
    }else for(let i=0;i<5;i++)oval(x+.016*(i-2),.402,.546,.042,.026,.052,x>.54?0xc08039:x<.34?0x578542:0x983e1e);
  }
  for(const x of [.174,.826]){
    if(lanterns){
      solid(x,.698,.288,.004,.302,.004,dark);
      turned(x,.693,.288,.061,.044,.063,1,gilt,METAL);
      oval(x,.61,.288,.127,.209,.128,0xdb2813,LIGHT);
      for(let i=-2;i<=2;i++){
        const w=.13-.0085*i*i;
        turned(x,.608+i*.034,.288,w,.005,w,1,red);
      }
      turned(x,.477,.288,.059,.046,.058,.75,gilt,METAL);
      turned(x,.412,.288,.019,.068,.02,.52,red);
    }else solid(x,.82,.438,.22,.022,.06,0xfff8d8,LIGHT);
  }
  solid(.157,.259,.182,.29,.021,.157,oak,WOOD);
  solid(.12,0,.181,.016,.26,.026,steel,METAL);
  stool(.238,.295,.167,paint);
  stool(.077,.301,.167,paint);
  plant(.905,.223,.487);
}

function sushiBar({solid,turned,oval,pendant,stool,picture}){
  border(solid,.016,.25,walnut);
  for(const side of [-1,1]){
    const edge=u=>side<0?u:1-u;
    solid(edge(.019),.266,.5,.033,.521,.976,0xffdf9f);
    for(const y of [.255,.502,.786])solid(edge(.032),y,.5,.025,.017,.994,walnut,WOOD);
    for(let j=0;j<8;j++)solid(edge(.033),.266,.033+j*.134,.023,.537,.013,walnut,WOOD);
  }
  solid(.5,.03,.988,.993,.806,.024,0x4b332a);
  for(let j=0;j<21;j++)solid(.036+.046*j,.087,.945,.014,.734,.031,oak,WOOD);
  picture(.5,.413,.891,.29,.319,0x426365);
  solid(.48,0,.551,.856,.32,.221,walnut,WOOD);
  solid(.48,.319,.551,.891,.033,.255,oak,WOOD);
  solid(.48,.341,.418,.882,.007,.004,gilt,METAL);
  for(let j=0;j<5;j++){
    const x=.144+j*.168;
    stool(x,.23,.224,dark);
    solid(x,.352,.497,.117,.009,.075,dark);
    for(let k=-1;k<=1;k++){
      oval(x+.032*k,.371,.498,.032,.028,.048,ivory);
      oval(x+.032*k,.385,.492,.031,.009,.047,k?0xef8e56:0xd47053);
    }
    turned(x+.045,.352,.581,.034,.066,.036,1.12,0x657f7d);
    if(j%2===0)pendant(x,.423,.651,.112);
  }
}

export const restaurantWindows=[
  {rooms:['diner'],wall:0xe7d9bf,floor:-0xe0ded3,build:lunchCounter},
  {rooms:['fine'],wall:0xaa774c,floor:0x894329,build:trattoria},
  {rooms:['pizza'],wall:0xce9c75,floor:-0xc9805b,build:sliceShop},
  {kinds:['chinese'],wall:0x9b483d,floor:0x71442e,build:m=>takeaway(m,true)},
  {rooms:['takeout','steamtable','halal'],wall:0xd4b067,floor:-0xd9ccc0,build:m=>takeaway(m,false)},
  {rooms:['sushi'],wall:0xb4926b,floor:0x754733,build:sushiBar}
];
