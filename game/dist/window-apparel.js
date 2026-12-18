import {METAL,WOOD,LIGHT,FRAME,BOOKS,walnut,oak,gilt,dark,ivory} from './window-materials.js';

// The same coordinates as apparel-plans: x=0 is the negative end of
// the shop tangent. Keep the door clear and the key displays near z=.16.
// At street distance the outline of a sleeve matters more than its trim.
function figure({solid,turned,oval},x,z,top,bottom,shoe,cut='straight'){
  const skin=0xeae2d5,skirt=cut==='skirt',short=cut==='short';
  solid(x,0,z,.097,.012,.073,0x625344,METAL);
  for(const s of [-1,1]){
    const a=x+s*.017;
    oval(a,.034,z-.013,.031,.046,.069,shoe);
    turned(a,.043,z,.033,.243,.053,1.31,skirt||short?skin:bottom);
    if(short)turned(a,.189,z,.039,.12,.061,1.16,bottom);
    const arm=x+s*.047;
    turned(arm,.219,z,.018,.21,.036,1.41,skin);
    oval(arm,.208,z,.016,.055,.023,skin);
    const hem=short||skirt?.36:.246;
    turned(arm,hem,z,.028,.452-hem,.055,1.29,top);
    oval(arm,.447,z,.026,.055,.05,top);
  }
  if(skirt)turned(x,.133,z,.119,.19,.115,.56,bottom);
  else turned(x,.261,z,.08,.055,.08,.93,bottom);
  turned(x,.281,z,.079,.178,.092,1.22,top);
  turned(x,.457,z,.092,.021,.092,.42,top);
  turned(x,.469,z,.028,.048,.036,.89,skin);
  oval(x,.536,z,.056,.093,.067,skin);
}

function rack({solid,turned},x,z,clothes,h=.526){
  solid(x,0,z,.218,.024,.099,walnut,WOOD);
  for(const s of [-1,1])solid(x+s*.099,.021,z,.006,h-.018,.008,gilt,METAL);
  solid(x,h,z,.214,.009,.011,gilt,METAL);
  for(let i=0;i<clothes.length;i++){
    const a=x+.167*((i+.5)/clothes.length-.5);
    solid(a,h-.038,z,.004,.04,.006,gilt,METAL);
    const length=.236+(i*3%5)*.012;
    turned(a,h-.037-length,z,.172/clothes.length,length,.092,.68,clothes[i]);
    turned(a,h-.055,z,.127/clothes.length,.024,.067,.23,clothes[i]);
  }
}

function wrap({solid,millwork},accent,side){
  solid(.5,0,.991,.998,.983,.018,accent);
  solid(.5,.566,.978,.984,.006,.007,gilt,METAL);
  const x=.5+side*.338;
  millwork(x,.808,.235,.106,.319,walnut);
  solid(x,.319,.803,.049,.079,.046,dark);
  solid(x,.365,.797,.071,.057,.016,0x4b4440);
  const fitting=1-x;
  solid(fitting,0,.924,.22,.77,.147,walnut,WOOD);
  for(let i=-3;i<=3;i++)
    solid(fitting+i*.026,0,.847,.025,.73,.028,i%2?0xb99b7e:0x95725a);
}

function island({solid,table,shoe},z,pair){
  table(.5,z,.257,.112,.235);
  for(let i=-1;i<=1;i++){
    solid(.476+i*.056,.235,z,.052,.028,.067,[0x353644,0x7b6048,0x464344][i+1]);
  }
  shoe(.591,.235,z,.055,pair);
}

const ink=0x25344b,clay=0xc05a37,sky=0x8da9c1,sage=0x718361,plum=0x682f3f;
const mix=[ivory,ink,sage,clay,plum,sky,dark],dress=[ivory,0xc7ad82,0x706555,dark,ink];
function basics(c){
  const {solid,table}=c;
  wrap(c,0xd7452b,1);
  figure(c,.121,.163,0x83947d,ink,ivory);
  figure(c,.268,.142,ivory,plum,ivory,'skirt');
  table(.833,.164,.262,.122,.265);
  const colors=[0x294874,0xc12f2c,0xe7b645,sage];
  for(let i=0;i<4;i++){
    const x=.833+(i-1.5)*.062;
    for(let j=0;j<5;j++)
      solid(x,.265+j*.032,.164,.057,.03,.106,colors[i]);
  }
  for(const x of [.048,.952]){
    solid(x,0,.556,.075,.823,.321,ivory);
    for(let i=0;i<4;i++)for(let j=0;j<6;j++)
      solid(x<.5?.074:.926,.055+j*.125,.441+i*.077,.052,.111,.072,colors[(i+Number(x<.5)*2)%4]);
  }
  island(c,.528,ivory);
  for(const x of [.188,.5,.812])solid(x,.971,.5,.008,.015,.946,ivory,LIGHT);
  for(const z of [.25,.5,.75])solid(.5,.971,z,.956,.015,.009,ivory,LIGHT);
}
function denim(c){
  const {solid,turned,table,pendant}=c;
  wrap(c,0x283342,-1);
  figure(c,.121,.159,0x324460,sky,walnut,'short');
  // A cast-iron sewing machine and the thread stand on the alterations bench.
  table(.842,.179,.252,.13,.291);
  solid(.842,.291,.177,.129,.01,.061,dark);
  solid(.883,.298,.175,.03,.098,.05,dark);
  solid(.844,.381,.175,.111,.038,.051,dark);
  solid(.801,.354,.175,.021,.054,.044,dark);
  solid(.801,.3,.175,.004,.056,.005,gilt,METAL);
  for(let i=0;i<3;i++)turned(.747,.291,.209-.033*i,.021,.046,.024,1,[ink,clay,ivory][i]);
  for(const x of [.071,.929]){
    solid(x,0,.548,.112,.826,.332,walnut,WOOD);
    for(let i=0;i<3;i++)for(let j=0;j<5;j++){
      const z=.441+i*.103,y=.044+j*.152;
      solid(x<.5?.124:.876,y,z,.04,.124,.093,[ink,0x3d506b,0x607892][i]);
      solid(x<.5?.146:.854,y+.062,z,.005,.032,.038,0xbf8452);
    }
  }
  island(c,.674,walnut);
  for(const z of [.326,.68]){
    solid(.5,.893,z,.985,.094,.043,dark,METAL);
    pendant(.5,z,.796,.067);
  }
}
function resale(c){
  const {solid,turned,oval,millwork,pendant,picture}=c;
  wrap(c,0x66303c,1);
  figure(c,.122,.163,0x373138,plum,dark,'skirt');
  millwork(.862,.181,.213,.096,.242,walnut);
  solid(.862,.042,.131,.187,.161,.012,plum,BOOKS);
  solid(.862,.242,.181,.121,.018,.082,dark);
  turned(.862,.26,.181,.086,.009,.08,1,0x181715);
  for(const x of [.781,.943]){
    solid(x,.242,.183,.043,.136,.061,walnut,WOOD);
    for(const y of [.284,.34])oval(x,y,.151,.036,.049,.013,dark);
  }
  island(c,.615,dark);
  for(const x of [.141,.859]){
    rack(c,x,.477,mix);
    rack(c,x,.711,[plum,ink,sage,ivory,clay]);
    picture(x,.481,.963,.18,.311,0xb97549);
  }
  for(const z of [.29,.673])pendant(.5,z,.819);
}
function trail(c){
  const {solid,turned,oval,pendant,shelf}=c;
  wrap(c,0x223f37,-1);
  figure(c,.121,.161,0x555f46,0x4d493f,walnut);
  solid(.845,0,.18,.243,.083,.125,oak,WOOD);
  for(let i=0;i<3;i++){
    const x=.845+.075*(i-1),color=[sage,0xd78f29,ink][i];
    oval(x,.196,.182,.081,.247,.115,color);
    solid(x,.133,.14,.06,.089,.029,color);
    solid(x,.215,.121,.063,.01,.01,dark);
    solid(x,.165,.121,.024,.023,.01,ivory);
    turned(x,.306,.182,.048,.018,.041,.85,walnut);
  }
  for(const x of [.071,.929]){
    solid(x,0,.564,.092,.041,.401,dark);
    shelf(x,.564,4,.398,0);
  }
  for(const z of [.31,.682]){
    solid(.5,.899,z,1,.098,.059,walnut,WOOD);
    pendant(.5,z,.792);
  }
  island(c,.68,walnut);
}
function track(c){
  const {solid,shoe}=c;
  wrap(c,0x282b30,-1);
  figure(c,.121,.167,clay,0x555948,ivory);
  figure(c,.267,.144,0xefe8dc,ink,plum,'short');
  rack(c,.855,.207,[clay,ivory,dark,sage,ink]);
  for(const x of [.033,.967]){
    solid(x,0,.575,.055,.811,.372,0x383c42);
    for(let j=0;j<5;j++){
      const y=.071+j*.148,a=x<.5?.091:.909;
      solid(a,y,.573,.096,.016,.359,0x878a8b,METAL);
      shoe(a,y+.016,.561,.087,mix[j]);
    }
    solid(x,.817,.575,.115,.015,.372,0xf05f31,LIGHT);
  }
  for(const x of [.332,.668]){
    solid(x,0,.524,.012,.002,.946,ivory);
    solid(x,.974,.524,.016,.018,.946,ivory,LIGHT);
  }
  island(c,.558,clay);
}
function gallery(c){
  const {solid,turned,oval}=c;
  wrap(c,0xeee3d2,-1);
  figure(c,.122,.164,0xd8c9b1,dark,dark);
  figure(c,.269,.144,0x232632,ink,dark);
  rack(c,.85,.207,dress);
  for(const x of [.028,.972])for(const z of [.426,.688]){
    solid(x,0,z,.042,.575,.182,0xb5a489);
    oval(x,.575,z,.042,.378,.182,0xb5a489);
    solid(x<.5?.052:.948,.26,z,.012,.423,.139,0xb7a18a,FRAME);
    solid(x<.5?.054:.946,.701,z,.018,.013,.162,ivory,LIGHT);
  }
  turned(.5,0,.643,.14,.221,.098,.81,0xafa089);
  turned(.5,.22,.643,.25,.026,.184,1,ivory);
  for(const z of [.259,.68]){
    turned(.5,.93,z,.142,.067,.142,1,gilt,METAL);
    turned(.5,.924,z,.131,.01,.131,1,ivory,LIGHT);
  }
}
function loft(c){
  const {solid,picture,pendant}=c;
  wrap(c,0x53635b,1);
  figure(c,.121,.166,0xc1a17f,ink,walnut);
  rack(c,.866,.207,dress);
  for(const x of [.156,.844]){
    rack(c,x,.54,mix);
    picture(x,.427,.97,.157,.37,0x4d554f);
    for(const z of [.301,.753])solid(x,.97,z,.248,.018,.014,gilt,METAL);
  }
  island(c,.369,ivory);
  for(const z of [.369,.699])pendant(.5,z,.816,.083);
}

export const apparelWindows=[
  {line:'basics',  wall:0xf3f0e9,floor:0xc6b9a5,build:basics},
  {line:'workroom',wall:0xab6949,floor:0x9a7252,build:denim},
  {line:'resale',  wall:0x984328,floor:0x875e40,build:resale},
  {line:'trail',   wall:0xd2cab7,floor:0x926f51,build:trail},
  {line:'track',   wall:0xd5d7d7,floor:0x888c90,build:track},
  {line:'gallery', wall:0xf3ebdd,floor:0xcbc2ae,build:gallery},
  {line:'loft',    wall:0xebe7dd,floor:0xba9e7d,build:loft},
];
