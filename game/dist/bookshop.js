import {placeName} from './places.js';
import {bookseller,frontTable} from './bookseller.js';
import {jacketSheet} from './book-model.js';

// Sign paint, wainscot, upholstery, timber and the sections stocked by
// that bookseller. The subject codes refer to the dividers on the atlas.
const sellers={
  corner:['#862c21','#3d5245','#9e392a','#83442a',[0,1,2,3,10,15]],
  gallery:['#15191b','#aaa699','#32415a','#d1a776',[8,9,11,2,14,15]],
  study:['#143731','#342016','#264e38','#583621',[4,5,7,6,4,15]],
  stacks:['#b72b24','#343636','#9b3827','#865638',[6,0,2,3,7,10,15]],
  picture:['#226963','#f4b67a','#e26b50','#d5934b',[12,13,10,12,15,13]],
  cafe:['#34241f','#62261f','#374e3d','#763720',[6,2,11,3,1,15]],
};

function readingTable(r,side,b){
  const a=side*(r.half-1.042);
  const desk=r.add(a,b,1.573,.915,.774,r.finish.wood,0,true,'readingDesk',[0,-1]);
  const glass=r.returns.find(q=>q.side===side)?.length||0;
  if(b>glass+1.04)desk.event=b<3.44?'reading':'club';
  for(const s of [-1,1]){
    r.seat(a-side*.16,b+s*.808,0,-s,0,r.finish.accent,.528,.523,.455);
    r.seats.at(-1).reading=desk;
  }
}

function wall(r,side,from,to){
  const f=r.finish,style=f.bookshop;
  const glass=r.returns.find(q=>q.side===side)?.length||0;
  const span=to-from;
  if(span<.88)return;
  const count=Math.max(1,Math.round(span/(style==='stacks'?1.264:1.597)));
  const step=span/count;
  for(let i=0;i<count;i++){
    const b=from+(i+.5)*step;
    const low=b-step/2<glass;
    const nook=!low && step>1.33 && style==='picture' && side===f.side && i===1;
    const ladder=!low && (style==='study'||style==='cafe'||style==='stacks') &&
      r.width>=5.687 && i===Math.floor((count-1)/2) && side===f.side && b<r.depth-3.8;
    const short=style==='gallery'||style==='picture';
    const d=ladder?.871:nook?.736:.377;
    const h=low?.948:nook?2.323:short?1.596:style==='stacks'||style==='study'?2.613:2.324;
    const t=r.add(side*(r.half-d*.5-.082),b,d,step-.008,h,f.wood,0,true,nook?'storyNook':'bookBay',[-side,0]);
    t.ladder=ladder;t.batch=i+(side>0?11:0);
    if(short&&!low&&!nook && step>1.019)t.poster=true;
  }
}

function register(r,prop){
  const {width:w,depth:d,half,finish:f}=r;
  const b=Math.max(2.011,d-1.715),a=w>=6.3?-f.side*.269:0;
  const wDesk=Math.min(2.438,w-2.118);
  const desk=r.add(a,b,wDesk,.783,.912,f.wood);
  desk.counter='books';
  const operator=a+f.side*Math.min(.431,wDesk*.192);
  prop('register',operator,b+.189,.499,.359,.331,f.feature,{y:desk.h,solid:false,face:[0,1]});
  r.staff(operator,b+.811,0,-1);
  // A back issue case beside the collection point and a matching bay
  // opposite it leave the inscription and the employee in view.
  const width=Math.min(1.428,Math.max(.792,(w-2.358)/2-.16));
  for(const side of [-1,1]){
    const x=side*(half-width/2-.122);
    if(side===f.side)prop('bookcase',x,d-.253,width,.316,1.891,f.wood);
    else {
      const t=r.add(x,d-.253,width,.316,2.281,f.wood,0,true,'bookBay',[0,-1]);
      t.batch=9;
    }
  }
  f.header=Math.min(4.52,w-2*width-.444);
  return b;
}

export function bookshop(r,prop){
  const {width:w,depth:d,place,seed}=r,bookshop=bookseller(place);
  const [feature,second,accent,wood,sections]=sellers[bookshop];
  const stacks=bookshop==='stacks',picture=bookshop==='picture',gallery=bookshop==='gallery';
  const cafe=bookshop==='cafe',classic=!gallery&&!picture&&!stacks;
  r.floor=gallery?'#a69e90':picture?'#cb9b6b':stacks?'#946c4b':'#88573c';
  r.wall=gallery?'#f2f1e9':picture?'#fbe0b0':bookshop==='study'?'#547264':stacks?'#c18353':'#edd2a4';
  r.light={color:gallery||stacks?0xfff8ed:0xffe5bb,power:gallery?81:picture?77:bookshop==='study'?59:69,
    height:2.628,recessed:true,ceiling:classic?'#d0b88f':'#eee9de'};
  const side=seed&1?1:-1;
  const f=r.finish={bookshop,feature,second,accent,wood,sections,classic,side,seed,brick:cafe||stacks,brickSide:cafe?side:0,
    featured:frontTable(place),title:placeName(place),floor:gallery?'stone':'wood',sheet:jacketSheet,prints:[]};
  const till=register(r,prop);
  const end=w>=5.935?d-.473:till-.558;
  const reading=!stacks && w>=5.399 && d>=5.5;
  const seats=reading?(cafe&&d>9.55?2:1):0;
  for(const sign of [-1,1]){
    let from=.698;
    if(sign===-side && reading){
      for(let i=0;i<seats;i++)readingTable(r,sign,from+1.213+2.666*i);
      from+=2.666*seats;
    }
    wall(r,sign,from,end);
  }
  const tableB=Math.min(2.815,till-1.662);
  const tableW=Math.min(stacks||gallery?2.131:1.716,w-(reading?4.367:3.033));
  if(tableB>=2.036 && tableW>1.049){
    const center=reading?side*.651:0;
    const table=r.add(center,tableB,tableW,.843,.803,wood,0,true,'bookTable',[0,-1]);
    table.selection=f.featured;
  }else{
    // Small shops keep their new editions in the window.
    const bays=r.things.filter(t=>t.shape==='bookBay');
    (bays.find(t=>t.face[0] && t.d>1.148)||bays[0]).selection=f.featured;
  }
  const start=4.486,finish=till-1.891;
  if(finish-start>1.23 && w>=5.042 && !cafe){
    if(stacks||bookshop==='study'){
      const n=Math.max(1,Math.floor((finish-start)/1.187)),pitch=(finish-start)/n;
      for(let i=0;i<n;i++)for(const sign of [-1,1]){
        const bay=r.add(sign*.174,start+pitch*(i+.5),.344,pitch-.009,stacks?1.824:1.36,wood,0,true,'bookBay',[sign,0]);
        bay.batch=22+i+(sign>0?3:0);
        if(sign>0){bay.entrance=i===0;bay.exit=i===n-1;}
      }
    }else{
      const cart=r.add(0,(start+finish)/2,.811,Math.min(1.596,finish-start),.835,wood,0,true,'bookTable',[side,0]);
      cart.selection=f.featured.map(n=>(n+16)%48);
      cart.wheels=!gallery;
    }
  }
}
