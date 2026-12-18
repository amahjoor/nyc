// Implements are authored at the handle. Positive Z points toward the food.
import {looseLid} from './takeaway-cups.js';
import {orderTools} from './order-pad.js';
import {lacquerSticks,soupSpoon,spoonful} from './flatware.js';
import {BoxGeometry,CylinderGeometry,SphereGeometry,TorusGeometry,LatheGeometry,Vector2,Vector3,TubeGeometry,CatmullRomCurve3} from './vendor/three.module.min.js';
const steel=0xb5c3c5,dark=0x3e4341,wood=0x97704b;
const box=(w,h,d,x,y,z,color)=>[new BoxGeometry(w,h,d).translate(x,y,z),color];
const cylinder=(top,base,h,x,y,z,color)=>[new CylinderGeometry(top,base,h,16).translate(x,y,z),color];
const oval=(x,y,z,w,h,d,color)=>[new SphereGeometry(1,14,8).scale(w,h,d).translate(x,y,z),color];
// Loose coils at the tips with unequal tails. Build once per prop pool,
// then swing the hanging bundle with the hand's lift and withdrawal.
function noodleStrands(){
  return [-1,0,1].map(i=>{
    const path=[];
    for(let n=0;n<=12;n++){
      const a=n*.66+i*2.18;
      path.push(new Vector3(.007*Math.sin(a),.0032*Math.cos(a)-.00042*n,i*.0037+.0017*Math.sin(.6*a)));
    }
    for(let j=1;j<=9;j++){
      const t=j/9;
      path.push(new Vector3(.006*Math.sin(1.33+.67*j+2.18*i)+.005*i,
        -.006-t*(.069+.016*i),.005*Math.sin(t*8+i*1.2)+i*.0027));
    }
    const strand=new TubeGeometry(new CatmullRomCurve3(path),32,.00163,6,false);
    return [strand,i===1?0xd49648:i===0?0xf2bd69:0xffdb86];
  });
}
const grip=()=>box(.023,.026,.105,0,0,.016,dark);
const pin=(r,h)=>cylinder(r,r,h,0,-h*.32,0,steel);
const vessel=(r,base,h,x,y,color)=>[new LatheGeometry([[0,0],[base,0],[r,h],[r-.003,h],[base-.003,.004],[0,.004]].map(([a,b])=>new Vector2(a,b)),24).translate(x,y,0),color];
const bottle=color=>[cylinder(.035,.035,.15,0,0,0,color),cylinder(.014,.035,.036,0,.093,0,color),cylinder(.014,.014,.069,0,.145,0,color)];
const spoon=(radius,length)=>[pin(.006,length),oval(0,-length*.82,.008,radius,.012,radius*1.25,steel)];
// The lip is 18 cm above the serving hand. Foil, punt, label and neck
// share this origin, both in transit and during the tableside pour.
const wineBottle=(glass,foil)=>[
  [new LatheGeometry([[0,-.082],[.021,-.107],[.034,-.106],[.037,-.099],[.037,.055],
    [.036,.076],[.031,.089],[.021,.101],[.014,.112],[.013,.157],[.015,.16],[.015,.18],
    [.009,.18],[.009,.167]].map(([r,y])=>new Vector2(r,y)),24),glass],
  cylinder(.0375,.0375,.068,0,-.043,0,0xf6e6c4),
  cylinder(.0379,.0379,.006,0,-.061,0,foil),
  cylinder(.0138,.0144,.044,0,.142,0,foil),
  cylinder(.0156,.0156,.008,0,.172,0,0xc8a762),
  oval(0,-.036,.0373,.011,.013,.0016,foil),
];
// Short upright grips leave the business end at floor level while
// the employee reaches across the spill with the free hand.
// Gripped around the centre and held nozzle-down over a platter.
const condiment=(colour,cap)=>[
  cylinder(.033,.032,.154,0,0,0,colour),
  cylinder(.032,.021,.023,0,-.087,0,colour),
  cylinder(.023,.022,.013,0,-.104,0,cap),
  cylinder(.011,.003,.044,0,-.132,0,cap)
];
const tools={
  prepWhiteSauce:()=>condiment(0xf0e7c7,0xc92717),
  prepHotSauce:()=>condiment(0xc33012,0xc92717),
  prepGreenSauce:()=>condiment(0x648624,0xfdf2cd),
  prepWhiteSauceFlow:()=>[cylinder(.0036,.004,1,0,0,0,0xf9edce)],
  prepHotSauceFlow:()=>[cylinder(.0036,.004,1,0,0,0,0xd53810)],
  prepGreenSauceFlow:()=>[cylinder(.0036,.004,1,0,0,0,0x668d29)],
  serviceTray:()=>[
    [new CylinderGeometry(.231,.224,.013,20).translate(0,.0065,0),0x2d3132],
    [new TorusGeometry(.228,.004,6,40).rotateX(Math.PI/2).translate(0,.014,0),0x626767]
  ],
  prepBrush:()=>[
    box(.051,.019,.162,0,-.138,0,wood),cylinder(.019,.014,.19,0,-.049,0,0x376355),
    ...[-1,0,1].map(i=>box(.013,.038,.159,.016*i,-.166,0,i?0xb68252:0x895437))],
  prepDustpan:()=>[
    box(.181,.007,.268,.013,-.167,0,0x23535a),
    box(.012,.046,.268,.097,-.146,0,0x183e43),
    ...[-1,1].map(i=>box(.168,.027,.008,.016,-.153,.13*i,0x20474a)),
    cylinder(.017,.011,.216,.029,-.051,0,steel),
    cylinder(.02,.02,.11,.011,0,0,dark)],
  prepWiper:()=>[
    box(.137,.023,.111,0,-.186,0,0x78ada4),box(.107,.013,.083,0,-.172,0,0xb1d6c7),
    cylinder(.018,.012,.225,0,-.061,0,0x376355)],
  ...orderTools,
  prepClaret:()=>wineBottle(0x1e2e20,0x812439),
  prepChardonnay:()=>wineBottle(0x667848,0xd3ab5e),
  prepWhiteFlow:()=>[cylinder(.003,.003,1,0,0,0,0xe5bf61)],
  prepWaffle:()=>[
    cylinder(.044,.009,.137,0,-.012,0,0xd69243),
    cylinder(.046,.044,.011,0,.053,0,0xebae61),
    cylinder(.032,.011,.083,0,-.039,0,0xf2d99a),
    cylinder(.043,.043,.006,0,.06,0,0xb46930),
  ],
  prepIceCup:()=>[vessel(.052,.041,.073,0,-.036,0xf3dfbe),
    cylinder(.052,.05,.021,0,.014,0,0x4a7270)],
  prepDipper:()=>[
    cylinder(.016,.015,.109,0,.007,0,0x643624),
    cylinder(.009,.011,.095,0,-.074,0,steel),
    [new SphereGeometry(.038,16,8,0,Math.PI*2,0,Math.PI*.52).translate(0,-.123,0),steel],
    box(.017,.041,.007,.017,-.025,.007,steel)
  ],
  prepVanilla:()=>[oval(0,0,0,.037,.035,.038,0xffe5b0),oval(.019,-.015,-.008,.021,.017,.024,0xf7d7a5)],
  prepBerry:()=>[oval(0,0,0,.039,.035,.037,0xf29f9e),oval(-.015,-.016,.011,.022,.017,.024,0xe78283)],
  // The diner holds each handle at the origin. The two sticks are
  // independent instances so the tips can close on the picked-up bite.
  prepChopstick:()=>[lacquerSticks()],
  prepSoupSpoon:()=>[soupSpoon()],
  prepPorcelain:()=>[soupSpoon(true)],
  prepMaki:()=>[cylinder(.018,.018,.026,0,0,0,0x203024),cylinder(.016,.016,.027,0,0,0,0xffefd8),
    cylinder(.009,.008,.028,0,0,0,0xee8453),box(.005,.028,.009,-.01,0,0,0x8baa64)],
  prepBite:()=>[oval(0,0,0,.015,.012,.013,0xffffff)],
  prepBroth:()=>[spoonful()],
  prepNoodles:noodleStrands,
  // The grip is 12 cm above the sole. Both are measured from the
  // same point used by the presser's wrist solve.
  prepIron:()=>[
    oval(0,-.112,.012,.063,.008,.124,steel),
    box(.105,.017,.16,0,-.104,-.026,dark),
    oval(0,-.084,.009,.06,.031,.118,0x32798e),
    box(.089,.075,.037,0,-.06,-.082,0x405763),
    box(.039,.067,.028,0,-.028,-.068,0x1d2934),
    box(.035,.081,.033,0,-.033,.077,0x1d2934),
    box(.033,.028,.154,0,0,.005,0x1d2934),
    cylinder(.027,.029,.016,0,-.052,.016,0xede6d6),
    box(.024,.013,.019,0,.015,.054,0xdd4330),
  ],
  prepPolish:()=>[
    [new CylinderGeometry(.097,.094,.017,20).rotateX(Math.PI*.5).translate(0,0,.004),0xeda328],
    [new CylinderGeometry(.089,.091,.017,20).rotateX(Math.PI*.5).translate(0,0,-.011),0x264664],
    [new TorusGeometry(.089,.006,5,24),0xfcde69],
  ],
  prepCoffeeFlow:()=>[cylinder(.002,.002,1,0,0,0,0x503020)],
  prepMilkFlow:()=>[cylinder(.003,.003,1,0,0,0,0xe6dfc9)],
  prepWineFlow:()=>[cylinder(.003,.003,1,0,0,0,0x762c36)],
  prepPourFlow:()=>[cylinder(.003,.003,1,0,0,0,0xc5b78b)],
  prepBreadKnife:()=>[grip(),box(.032,.003,.148,0,-.008,.135,steel)],
  prepSchmear:()=>[grip(),oval(0,-.035,.103,.017,.003,.062,steel),oval(0,-.04,.112,.015,.007,.031,0xfff6de)],
  prepKnife:()=>[grip(),box(.006,.043,.116,0,-.01,.121,steel)],
  prepFork:()=>[pin(.007,.108),...[-1,0,1].map(i=>cylinder(.0025,.001,.057,i*.007,-.097,0,steel))],
  prepTongs:()=>[-1,1].flatMap(s=>[[new BoxGeometry(.009,.009,.145).rotateY(s*.095).translate(s*.012,-.005,.045),steel],oval(s*.019,-.012,.118,.009,.009,.027,steel)]),
  prepTurner:()=>[grip(),box(.019,.007,.073,0,-.014,.092,steel),box(.068,.005,.082,0,-.038,.145,steel)],
  prepSpreader:()=>[grip(),oval(0,-.035,.103,.017,.003,.062,steel)],
  prepBrush:()=>[grip(),box(.043,.038,.05,0,-.023,.092,0xd6b67c)],
  prepPeel:()=>[
    [new CylinderGeometry(.013,.018,.398,12).rotateX(Math.PI/2).translate(0,0,-.094),wood],
    [new CylinderGeometry(.013,.017,.073,12).rotateX(Math.PI/2).translate(0,0,.072),steel],
    box(.254,.007,.246,0,-.0175,.167,steel),
    ...[-1,1].map(s=>cylinder(.005,.005,.002,s*.02,-.013,.077,dark))
  ],
  prepLadle:()=>spoon(.039,.16),prepScoop:()=>spoon(.035,.13),prepSpoon:()=>spoon(.022,.14),prepBarSpoon:()=>spoon(.011,.18),
  prepWhisk:()=>[pin(.011,.105),...[-.7,.7,0].map(angle=>[new TorusGeometry(.027,.0024,5,16).scale(1,1.6,1).rotateY(angle).translate(0,-.089,0),steel])],
  prepGrater:()=>[box(.07,.125,.033,0,-.04,0,steel),...[-1,0,1].map(i=>box(.05,.004,.004,0,-.04+i*.025,-.018,dark))],
  prepPestle:()=>[cylinder(.015,.017,.115,0,-.019,0,wood),oval(0,-.081,0,.028,.035,.028,wood)],
  prepMallet:()=>[pin(.013,.13),box(.065,.039,.051,0,-.093,0,steel)],
  prepMuddler:()=>[cylinder(.013,.016,.156,0,-.044,0,wood),cylinder(.021,.021,.022,0,-.127,0,wood)],
  prepBag:()=>[cylinder(.043,.007,.14,0,-.033,0,0xf0e7d0),cylinder(.008,.003,.025,0,-.112,0,steel)],
  prepSqueeze:()=>[cylinder(.027,.029,.103,0,0,0,0xe2c292),cylinder(.018,.004,.042,0,-.07,0,0xf4e5c8)],
  prepTorch:()=>[cylinder(.023,.023,.108,0,-.01,0,dark),box(.018,.021,.073,0,.045,.032,steel)],
  prepFilter:()=>[grip(),[new CylinderGeometry(.034,.028,.032,18).translate(0,-.002,.097),steel]],
  prepTamper:()=>[pin(.014,.044),cylinder(.03,.03,.012,0,-.031,0,steel)],
  prepPitcher:()=>[vessel(.043,.033,.105,.049,-.049,steel),box(.05,.009,.012,.018,.027,0,steel),box(.05,.009,.012,.018,-.031,0,steel),box(.01,.06,.012,0,0,0,steel)],
  prepJug:()=>[vessel(.054,.049,.147,.046,-.065,0x879e9c),box(.059,.011,.016,.016,.043,0,dark),box(.012,.073,.016,-.008,.009,0,dark)],
  prepTin:()=>[vessel(.041,.028,.148,0,-.067,steel)],
  prepShaker:()=>[vessel(.043,.031,.142,0,-.068,steel),cylinder(.031,.043,.072,0,.106,0,0x87999d)],
  prepBottle:()=>bottle(0x9b7d4e),prepWineBottle:()=>bottle(0x425a42),
  prepJigger:()=>[vessel(.025,.009,.049,0,0,steel),cylinder(.009,.022,.041,0,-.019,0,steel)],
  prepMixGlass:()=>[vessel(.047,.038,.148,0,-.068,0x92aaa9)],
  prepStrainer:()=>[box(.016,.005,.079,0,0,-.015,steel),[new TorusGeometry(.03,.004,8,20).rotateX(Math.PI/2).translate(0,0,.042),steel],
    ...[-1,0,1].map(i=>box(.056,.003,.003,0,0,.042+i*.012,steel))],
  prepPeelZest:()=>[box(.048,.012,.004,.018,0,0,0xe9a039)],
  prepPusher:()=>[cylinder(.028,.026,.118,0,-.035,0,dark)],
};
export const prepTool=id=>id.startsWith('prepLid-')?looseLid(id.slice(8)):tools[id]?.();
