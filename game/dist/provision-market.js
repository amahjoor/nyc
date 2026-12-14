import {placeName} from './places.js';
import {provisionStyle} from './market-lunch.js';
import {counterSheet} from './fresh-catch.js';

// Counter, glazed dado, sign, millwork, secondary display, pendant.
const fronts={
  village:['#831e25','#e2d9c6','#f3dfad','#964e29','pantry','school'],
  prime:['#223b2f','#c7bfae','#efcf83','#55311f','cuts','drum'],
  salumeria:['#27604c','#d4aa7d','#bf4438','#93522a','salami','globe'],
  farm:['#252e34','#e5e0d5','#f1b94d','#97643c','pantry','cone'],
  dock:['#132f50','#80a5a7','#e47929','#855b40','freight','drum'],
  fry:['#066768','#eee1c2','#dd4a29','#a66a3b','tins','school'],
  ice:['#035993','#d6e4e3','#d42529','#865331','freight','globe'],
  shore:['#12485b','#69969e','#f7cf65','#80522e','tins','cone'],
};
const meat=['steaks','poultry','sausages','sliced'];
const fish=['whole','fillets','shellfish','catch'];
const both=[-1,1];

function counter(r,prop,f,start,end,along,at){
  const {side,sea}=f,span=end-start;
  const face=along?[-side,0]:[0,-1];
  const register=Math.min(1.716,span*.43);
  const n=Math.max(1,Math.ceil((span-register)/2.026)),pitch=(span-register)/n;
  const till=f.provision==='village'||f.provision==='dock'?0:
    f.provision==='salumeria'||f.provision==='fry'?n:1+(f.shift%Math.max(1,n-1));
  let pos=start,index=0;
  for(let i=0;i<=n;i++){
    const span=i===till?register:pitch,mid=pos+span*.5;
    const [a,b,w,d]=along?[at,mid,.858,span]:[mid,at,span,.858];
    pos+=span;
    if(i===till){
      const desk=r.add(a,b,w,d,.923,f.wood,0,true,null,face);
      desk.counter='market';
      const off=Math.min(span/2-.348,.343);
      const x=a+(along?0:off),z=b+(along?off:0);
      prop('register',x,z,along?.391:.51,along?.51:.391,.331,f.feature,{face:[-face[0],-face[1]],y:desk.h,solid:false});
      r.staff(a-face[0]*.868,b-face[1]*.868,...face);
      f.desk={a,b,along};
      continue;
    }
    const stock=(sea?fish:meat)[(index+f.shift)%4];
    prop('showcase',a,b,w,d,1.257,f.feature,{face,items:sea?'fish':'meat',stock,index});
    index++;
  }
}

// A corner window stays open above waist height. The low shelves under
// it face the passing shopper. Tall cases begin beyond the glass.
function frontage(r,side,end,stock){
  const f=r.finish,glass=r.returns.find(q=>q.side===side)?.length||0;
  const from=.814,span=end-from;
  if(span<.97)return;
  const bays=Math.min(4,Math.max(1,Math.ceil(span/2.312)));
  const pitch=span/bays,face=[-side,0];
  for(let j=0;j<bays;j++){
    const b=from+pitch*(j+.5),width=Math.min(2.297,pitch-.109);
    if(width<.796)continue;
    const open=b-width/2<glass,edge=j===0;
    const kind=edge?(f.sea?'iceBin':'hamper'):j%2 && stock==='tins'?'iceBin':stock;
    const depth=kind==='iceBin'?.801:kind==='hamper'?.655:.527;
    const h=kind==='iceBin'?.934:kind==='hamper'?.916:open?1.135:1.806;
    const fixture=r.add(side*(r.half-.126-depth/2),b,depth,width,h,f.wood,0,true,'marketBay',face);
    fixture.stock=kind;
    fixture.batch=j+(side>0?4:0);
    if(!open && width>1.09){
      f.prints.push({side,a:side*r.half,b,up:1.959,h:Math.min(.818,width*.61),tile:(f.sea?14:12)+(j+f.shift+(side>0?1:0))%2,offset:.014});
    }
  }
}

export function provisionMarket(r,prop){
  const {width:w,half,depth:d,place,seed}=r;
  const provision=provisionStyle(place),sea=place.kind==='fishmarket';
  const [feature,second,accent,wood,stock,lamp]=fronts[provision];
  const side=seed&1?1:-1;
  const along=d>=6.841 && w>=4.465 && !['farm','fry','ice'].includes(provision);
  const plant=provision==='farm'||provision==='dock';
  const vintage=provision==='village'||provision==='salumeria';
  r.wall=sea?'#e4ece7':vintage?'#e6d2af':'#eae3d6';
  r.floor=sea?'#9faba9':vintage?'#aa8160':'#bfb6a3';
  r.light={color:sea?0xf2fcff:vintage?0xffe9cb:0xfff5e5,power:sea?75:68,height:2.693,recessed:true,ceiling:plant?'#959a96':'#e0dace'};
  const f=r.finish={feature,second,accent,wood,provision,sea,vintage,plant,seed,shift:seed>>>4&3,side,along,lamp,
    title:placeName(place),floor:vintage?'wood':plant?'stone':'tile',sheet:counterSheet,ink:'#fff2d4',prints:[]};
  if(along){
    const a=side*(half-1.889),start=1.717+(seed%3)*.139,end=d-1.768;
    counter(r,prop,f,start,end,true,a);
    const n=Math.ceil((end-start)/2.321),step=(end-start)/n;
    for(let j=0;j<n;j++){
      const b=start+step*(j+.5);
      const back=r.add(side*(half-.351),b,.647,step-.074,.931,wood,0,true,'marketPrep',[-side,0]);
      back.batch=j;
    }
    frontage(r,-side,d-1.331,stock);
    const cold=Math.min(2.769,w*.387);
    prop('cooler',-side*(half-.123-cold/2),d-.458,cold,.792,2.314,second,{face:[0,-1]});
    const span=w-cold-.49;
    const rear=r.add(side*(half-.143-span/2),d-.374,span,.593,1.576,feature,0,true,'marketBay',[0,-1]);
    rear.stock=sea?'freight':vintage?'salami':'cuts';rear.batch=3;
    f.header=rear.a;f.band=span;
  }else{
    const short=d<4.573,at=d-(short?1.558:2.044);
    const gap=w>=6.4?1.21:.977;
    const lo=-half+(side>0?gap:.124),hi=half-(side<0?gap:.124);
    counter(r,prop,f,lo,hi,false,at);
    const size=(hi-lo)*.481;
    for(const s of both){
      const depth=short?.156:.581;
      const t=r.add((lo+hi)/2+s*size*.521,d-depth/2-.037,size,depth,short?1.067:.931,wood,0,true,'marketPrep',[0,-1]);
      t.batch=s===1?1:0;
      // Leave room to turn into the staff passage at the open end.
      frontage(r,s,at-(s===-side?1.456:.71),s===side?stock:sea?'tins':vintage?'salami':'cuts');
    }
    f.header=(lo+hi)/2;f.band=hi-lo;
  }
}
